"""Measurements and print plates for the Serena 080 viewer.
Run from the repo root after viewer captures:
python tools/v080/measure.py /path/to/kit/refs --stills /tmp/stills080
Requires Pillow, numpy and Noto Sans/Serif CJK. --grids saves inspection grids
outside the repo for checking the manual landmarks after any model revision.
"""
from argparse import ArgumentParser
from functools import lru_cache
import json
from math import atan2, degrees, acos
from pathlib import Path
import statistics as stats

import numpy as np
from PIL import Image, ImageDraw

from boards import (COLS, font, front, pairs, proportions, strip, tpose, landmarks, hair, iterations)

# Inspection grid in design coordinates (x right, y down). "Left" means screen
# left. These are hand-read capture landmarks, not the model control points.
# Eyes ordered: pupil L, pupil R, outer L, inner L, inner R, outer R;
# cheek on the bare head, other face marks on the normal haired frame.
def face(eyes, cheek, lip, chin):
    return dict(eyes=eyes, cheek=cheek, lip=lip, chin=chin)


MARKS = {
    '07': face([(317.5,347.5),(455.5,347.5),(280,340),(354,355),(419,355),(493,340)],
               (272,499,400), (385,455), (385,516.5)),
    'old': face([(313,335),(457,335),(274,328),(348,349),(422,349),(496,328)],
                (271,499,400), (385,450), (385,516.5)),
    'A': face([(317,347),(453,347),(277,341),(351,355),(419,355),(493,341)],
              (270.5,499.5,400), (385,456), (385,517)),
    'B': face([(316,347.5),(454,347.5),(278.5,339.5),(351,355.5),(419,355.5),(491.5,339.5)],
              (270.5,499.5,400), (385,455.5), (385,517)),
    'C': face([(316,347.5),(454,347.5),(278.5,339.5),(351,355.5),(419,355.5),(491.5,339.5)],
              (270.5,499.5,400), (385,455.5), (385,517)),
}
BARE = dict(crown=(385,110), temples=[(234,270),(536,270)],
            brows=[(263,311),(296,304),(355,323),(416,323),(476,304),(507,311)],
            eyes=MARKS['07']['eyes'], nose=(386,405), noseInk=[(386,413),(386,427)],
            mouth=[(359,453),(385,456),(412,453)],
            ears=[(222,352),(248,332),(272,419),(499,419),(522,332),(547,352)],
            chin=(385,516.5))
TURN = {
    '13': [(276.5,347),(396,340),(329,508)],
    '14': [(224,362),(276,344),(259,515)]
}


# Pixel measurements of the T pose. Head height excludes star/feather tips.
def torso(top, sole, chin, collar, cheek, hair, cape):
    return dict(top=top, sole=sole, chin=chin, collar=collar,
                cheek=cheek, hair=hair, cape=cape)


FULL = {
    '05': torso(144, 802, 239, 249, (240,282,219), (192,330,219), (172,350,260)),
    'old-full': torso(55, 1938, 322, 346, (938,1061,260), (829,1170,260), (751,1249,425)),
    'old-97': torso(62, 1938, 321, 346, (939,1060,260), (834,1164,260), (751,1249,425)),
    'old-95': torso(66, 1938, 320, 346, (940,1059,260), (838,1161,260), (751,1249,425)),
    'C-full': torso(60, 1938, 321, 346, (939,1060,260), (829,1170,260), (751,1249,425)),
}


def measures(mark):
    l, r, outer_l, inner_l, inner_r, outer_r = mark['eyes']
    def side(o, i):
        dx = abs(o[0]-i[0])
        return dx, degrees(atan2(i[1]-o[1], dx))
    left = side(outer_l,inner_l)
    right = side(outer_r,inner_r)
    return dict(ipd=r[0]-l[0], eyeSpan=round((left[0]+right[0])/2,1),
                tilt=round((left[1]+right[1])/2,1),
                cheeks=mark['cheek'][1]-mark['cheek'][0],
                lipToChin=mark['chin'][1]-mark['lip'][1])


def full_metrics(mark):
    h = mark['sole']-mark['top']
    delta = {'headHeight': mark['chin']-mark['top'],
             'neck': mark['collar']-mark['chin']}
    for key in ('cheek', 'hair', 'cape'):
        a, b, _ = mark[key]
        delta[key+'Width'] = b-a
    scale = (FULL['05']['sole']-FULL['05']['top']) / h
    return {**mark, 'heads': round(h / delta['headHeight'], 2),
            **{name: round(x*scale,1) for name,x in delta.items()}}


def estimated_yaw():
    # Ortho foreshortening of pupil spacing; second estimate compensates
    # for a slightly different projected scale using eye-to-chin distance.
    a, b = MARKS['07']['eyes'][:2]
    c = MARKS['07']['chin']
    def gap(l,r,chin):
        return chin[1]-(l[1]+r[1])/2
    def yaw(ratio):
        return round(degrees(acos(min(1,max(0,ratio)))),1)
    result = {}
    for key, (l,r,chin) in TURN.items():
        ipd = r[0]-l[0]
        ratio = ipd/(b[0]-a[0])
        normalized = yaw(ratio*gap(a,b,c)/gap(l,r,chin))
        result[key] = dict(ipd=ipd, estimateRaw=yaw(ratio), estimate=normalized,
                           nearest=min((0,30,45,60,70,90),key=lambda angle: abs(normalized-angle)))
    return result


def spans(im):
    # A scan measures occupied silhouette and negative space, including
    # tassels, outline and small flying hairs. Ignore single-pixel pinholes.
    pixels = np.array(im.resize((770,770),Image.Resampling.LANCZOS))
    foreground = np.min(pixels, axis=2) < 234
    assert not foreground[:8].any(), 'Expected white paper above the hair'
    result = {}
    for y in (214,335,420,481,530,580):
        widths, holes = [], []
        for row in foreground[y-2:y+3]:
            xx = np.flatnonzero(row)
            assert len(xx) and xx[0]>0 and xx[-1]<769, f'Clipped edges at y={y}'
            widths.append(int(xx[-1]-xx[0])+1)
            gap = np.diff(xx)-1
            holes.append(int(gap[gap>=3].sum()))
        result[y] = [stats.median(widths),stats.median(holes)]
    return result


def visible_features(im, view):
    """Secondary checks against actual captured pixels, independent of mesh controls.

    The near-profile nose and jaw can be screened by bangs and mouth ink. This
    measures the visible peach edge, not the underlying unoccluded skull.
    """
    pixels = np.array(im.resize((770, 770), Image.Resampling.LANCZOS), dtype=np.int16)
    r, g, b = np.moveaxis(pixels, 2, 0)
    skin = (r > 202) & (r-g > 6) & (r-b > 13) & (g >= b) & (g > 145) & (b > 133)
    start = 223 if view == 30 else 140
    edges = []
    for y in (378, 396, 420, 450, 482):
        first = []
        for row in skin[y-2:y+3, start:452]:
            xx = np.flatnonzero(row) + start
            for group in np.split(xx, np.flatnonzero(np.diff(xx)>8)+1):
                if len(group)>16:
                    first.append(int(group.min()))
                    break
        edges.append(stats.median(first) if first else None)

    # Restrict the search to the eye band and exclude the cyan star ornaments.
    x0, x1 = (220, 425) if view == 30 else (193, 350)
    cyan = (g-r > 22) & (b-r > 50) & (g > 65)
    y, x = np.nonzero(cyan[315:378, x0:x1])
    y += 315
    x += x0
    cols = np.unique(x)
    eyes = {}
    # The dark pupil splits the coloured iris into two clusters in 30° C.
    # Bridge gaps of <= 2 columns; count only actual blue pixels for area.
    for pos in np.split(cols, np.flatnonzero(np.diff(cols)>3)+1):
        if not len(pos):
            continue
        hit = (x>=pos[0]) & (x<=pos[-1])
        if np.sum(hit)<10:
            continue
        side = 'far' if pos.mean() < (312 if view == 30 else 243) else 'near'
        assert side not in eyes, f'Inspect separated cyan domains at {view}°'
        eyes[side] = dict(bounds=[int(pos.min()),int(pos.max()),int(y[hit].min()),int(y[hit].max())],
                          width=int(pos.max()-pos.min()+1), area=int(np.sum(hit)))
    return dict(visibleSkinX=edges, iris=eyes)


def grid(src, name, path):
    # Use grids to re-read the points after changing the silhouette or eyes.
    im = src(name)
    body = name in FULL
    if body:
        box = (150,100,370,320) if name=='05' else (720,20,1280,500)
        step, unit = (10,5) if name=='05' else (20,2)
    else:
        box = (180,270,580,540)
        step, unit = 10, 3
    x0,y0,x1,y1=box
    region = box if body else tuple(x*im.width/770 for x in box)
    canvas = im.resize(((x1-x0)*unit,(y1-y0)*unit),Image.Resampling.LANCZOS,region)
    ctx = ImageDraw.Draw(canvas,'RGBA')
    for x in range(x0,x1,step):
        xx=(x-x0)*unit
        ctx.line((xx,0,xx,canvas.height),fill=(0,90,244,75 if x%(5*step) else 155))
        for yy in (0,canvas.height-18):
            ctx.text((xx+2,yy),str(x),font=font(12),fill='#102164')
    for y in range(y0,y1,step):
        yy=(y-y0)*unit
        ctx.line((0,yy,canvas.width,yy),fill=(10,0,12,55 if y%(5*step) else 130))
        for xx in (1,canvas.width-28):
            ctx.text((xx,yy),str(y),font=font(12),fill='#102164')
    canvas.save(path/(name+'.png'))


def sheets(out, src, m):
    front(out, src, m['face'])
    labels = {'old':'旧版', 'A':'A', 'B':'B', 'C':'C'}
    pairs(out, src, 'angles', 2, '斜めの顔と横顔の手前',
          '上段は原画。下4段は瞳の間隔から推定した向きに近いカメラで撮影。', ['13　／　30°', '14　／　70°'],
          [('原画','13','14')] + [(l,k+'-30',k+'-70') for k,l in labels.items()],
          (0,0,770,620))
    pairs(out, src, 'base', 3, '素顔の輪郭と陰影',
          '上段は原画15と10の正面。下4段は髪と飾りを外した検証用の描画。',
          ['15　／　通常色', '10　／　3Dは無彩色'], [('原画','15','10')] +
          [(l,k+'-bald',k+'-clay') for k,l in labels.items()], (141,60,629,564))
    angles = ['0','30','45','60','70','90','180','-90','-70','-60','-45','-30','up','down']
    def title(k):
        return {'up': '上15°', 'down': '下15°'}.get(k,k+'°')
    strip(out,src,'orbit',4,'左右の回転と上下の視点',
          '正面から側面、背面を通り反対側へ。上下は正面からカメラを15°ずつ移動。', COLS.values(),
          [(title(k),[f'{x}-{k}' for x in labels]) for k in angles], (0,0,770,686))
    expressions = ['通常','微笑','笑顔','閉眼','真剣','怒り','驚き','悲しみ','苦痛']
    strip(out,src,'expression',5,'九つの表情',
          '左列は原画12から順に抜粋。右3列は同じ表情指定で描画。眉の向き、まぶた、口角を比較。',
          ['原画 12',*list(COLS.values())[1:]],
          [(name,[f'12:{n}',*[f'{k}-expr{n}' for k in 'ABC']]) for n,name in enumerate(expressions)],
          (75,10,695,630))
    proportions(out, src, m['full'])
    tpose(out, src, m['full'])
    landmarks(out, src, BARE, MARKS)
    hair(out, src, m['hair'])


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('refs',type=Path)
    parser.add_argument('--stills',type=Path,default=Path('/tmp/stills080'))
    parser.add_argument('--out',type=Path,default=Path('docs/v080/svg'))
    parser.add_argument('--grids',type=Path)
    parser.add_argument('--before', type=Path, help='Optional directory of first C captures')
    opts = parser.parse_args()

    @lru_cache(maxsize=5)
    def src(name):
        key = name.split(':')[0]
        path = (next(opts.refs.glob(key+'_*')) if key.isdigit() else opts.stills/(key+'.png'))
        with Image.open(path) as im:
            if 'A' in im.getbands():
                base = Image.new('RGB',im.size,'white')
                base.paste(im,(0,0),im.getchannel('A'))
            else:
                base = im.convert('RGB')
            if key=='10':
                # Same relative hairless crown/chin height and centre as 15.
                scale=(538-204)/(516.5-110)
                return base.resize((976,1008), Image.Resampling.LANCZOS,
                                   (236.5-244*scale,204-50*scale,236.5+244*scale,204+454*scale))
            if not key.isdigit():
                width = 2000 if key in FULL or key.endswith('-full') else 900
                assert im.size == (width,width), (key,im.size)
            return base

    if opts.grids:
        opts.grids.mkdir(parents=True,exist_ok=True)
        for key in ['07','13','14','15',*FULL,
                    *[f'{k}-{view}' for k in COLS for view in ('0','bald')]]:
            grid(src,key,opts.grids)

    results = dict(face={}, hair={}, full={}, yaw=estimated_yaw(), landmarks=MARKS,
                   landmarks15=BARE, oblique=TURN)
    for key, pts in MARKS.items():
        name = key if key=='07' else key+'-0'
        label = '旧版' if key=='old' else key
        results['face'][label] = measures(pts)
        results['hair'][label] = spans(src(name))
    results['visible'] = {}
    for ref, angle in [('13',30),('14',70)]:
        keys = [ref, *[f'{k}-{angle}' for k in COLS]]
        for name in keys:
            results['visible'][name] = visible_features(src(name), angle)
    for key, pts in FULL.items():
        results['full'][key] = full_metrics(pts)
    opts.out.mkdir(parents=True, exist_ok=True)
    (opts.out/'metrics.json').write_text(json.dumps(results,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
    sheets(opts.out,src,results)
    if opts.before:
        iterations(opts.out,src,opts.before)


if __name__ == '__main__':
    main()
