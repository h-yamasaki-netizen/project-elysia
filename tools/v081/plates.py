"""Register the design plates to orthographic stills in the v081 reviewer.
Example: python tools/v081/plates.py ../kit080/refs /tmp/shot081 --before
Omit --before for the final set. Keep the baseline outputs in before/.
The kit stays outside the repo. No per-axis scaling or local deformation.
"""
from argparse import ArgumentParser
from functools import lru_cache
from pathlib import Path
import json
import sys

import numpy as np
from PIL import Image, ImageOps, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'v080'))
from boards import Board, NAVY, MUTED, LILAC, RULE, GOLD, PAPER, BLUE
from measure import estimated_yaw, spans

RS = Image.Resampling.LANCZOS
GRID = 770
# Eye x midline, mean eye height, chin height for old captures and designs.
# Square plates at 770 units. The sides from turnaround sheets use native px.
# Apply the same translation and isotropic scale to the new render as to the old.
MODEL = {'0': (385,347.5,517), '30': (326,342,517), '45': (291,345,517),
         '70': (250,351,517), '90': (241,346,517)}
GUIDES = {'07': (385,347.5,516.5), '15': (385,347.5,516.5),
          '13': (336.25,343.5,508), '14': (250,353,515),
          '01': (866,359,454), '02': (864,395,538),
          '11': (1195,166,236)}
ANGLE = {'07':'0','15':'0','13':'30','14':'70','01':'90','02':'90','11':'90'}
LABEL = {'old':'v0.8.0   C', 'new':'v0.8.1'}

class Page(Board):
    def __init__(self, number, title, note, height, width=1608):
        super().__init__(number, title, note, width, height)
        self.d.rectangle((width-290,5,width,67),PAPER)
        self.text(width - 36, 34, f'SERENA     0.8.1    /    {number:02}', 22, MUTED, 'rm')

    def row(self, y, title, cells, w=500, h=500, gap=18):
        self.text(36,y,title,30,NAVY,bold=True)
        left = (self.w - len(cells)*w - (len(cells)-1)*gap)//2
        for i, (label, im) in enumerate(cells):
            x = left+i*(w+gap)
            self.text(x+w/2, y+56, label, 28, GOLD if '原画' in label else LILAC, 'mm', True)
            self.tile(x, y+90, w, h, im)
        return y+h+144

def crop(im, region, width=1000):
    """Uniform crop with paper padding at the boundary."""
    a,b,c,d = region
    height = round(width*(d-b)/(c-a))
    pad = int(max(0, -a, -b, c-im.width, d-im.height)+.99999)
    if pad:
        im = ImageOps.expand(im, pad, fill='white')
    return im.resize((width,height),RS,tuple(v+pad for v in region))


def take(im,region,w=1000):
    return crop(im, tuple(im.width*v/GRID for v in region), w)


def fit(guide, view=None):
    x, y, chin = MODEL[view or ANGLE[guide]]
    a, b, tip = GUIDES[guide]
    f = (tip-b)/(chin-y)
    return [a-x*f,b-y*f,f]


@lru_cache(40)
def shot(key):
    f=stills/(key+'.png')
    with Image.open(f) as p:
        assert p.width==p.height, (f,p.size)
        if p.mode=='RGBA':
            return Image.alpha_composite(Image.new('RGBA',p.size,'white'),p).convert('RGB')
        return p.convert('RGB')


def check_camera():
    """Reject mismatched conditions before producing side-by-side plates.

    Face and rear crops use absolute heights. T and standing use the viewer's
    automatic fit, which is allowed to change with the model's bounding box.
    """
    keys = ['yaw','pitch','pose','light','width','height','quality','shade','outline',
            'hair','gems','gray','dark','blink','time','expression','panX','panY','zoom']
    frame = {}
    for tag in [*MODEL, '-30', '-45', '-70', '-90', '135', '-135', '180', 'top',
                'bald', 'bald90', 'plain90', 'T', 'body', 'rear']:
        for p in phases:
            state=json.loads((stills/f'{p}-{tag}.json').read_text())
            assert state['version'] == p, (p, tag)
            if tag not in ('T','body'):
                span,center=(.96,1.39) if tag=='rear' else (.43505,1.6592168)
                assert abs(state['span']-span)<1e-6 and abs(state['y']-center)<1e-6, (p, tag)
            if tag in frame:
                for key in keys:
                    assert frame[tag][key] == state[key], (p,tag,key)
            else:
                frame[tag]=state


@lru_cache(20)
def original(key):
    with Image.open(next(refs.glob(key+'_*.?*'))) as src:
        return src.convert('RGB')


@lru_cache(12)
def design(key, view=None):
    im=original(key)
    a,b,f=fit(key,view)
    k=im.width/GRID if im.width==im.height else 1
    # Avoid showing neighbouring heads in the turnarounds.
    if key in ['01','02','11']:
        im=im.copy()
        d=ImageDraw.Draw(im)
        x0,y0,x1,y1={'01':(806,165,1126,643),'02':(781,194,1125,669),
                     '11':(1115,15,1441,436)}[key]
        bg=im.getpixel((x0+3,y0+3))
        d.rectangle((0,0,x0,im.height),bg)
        d.rectangle((x1,0,im.width,im.height),bg)
        d.rectangle((0,0,im.width,y0),bg)
        d.rectangle((0,y1,im.width,im.height),bg)
    return crop(im, tuple(k*v for v in (a,b,a+GRID*f,b+GRID*f)), 1540)


def combine(x,y):
    return Image.blend(x,y,.5)


def triplet(design_key, view, box=(0,0,770,770)):
    ref=take(design(design_key,view if view in MODEL else None),box)
    cells=[('原画 '+design_key,ref)]
    for phase in phases:
        cells.append((LABEL[phase],take(shot(phase+'-'+view),box)))
    if before:
        cells.append(('50% 重ね合わせ',combine(ref,cells[1][1])))
    return cells


def crown(im):
    a=np.array(im.resize((770,770),RS),dtype=np.int16)
    return (np.min(a,axis=2)<206).argmax(axis=0)


def summary():
    result={'anchors':{'notes':'eye midpoint x,y and chin y; square inputs at 770, sheets native',
                       'reference':GUIDES,'render':MODEL},
            'registration':{n:fit(n) for n in GUIDES},
            'angle':{},'crown':{},'bare':{}}
    result['registration']['13at45']=fit('13','45')
    # Keep the measurements of 07, 13 and 14 reproducible across releases.
    for key, value in estimated_yaw().items():
        assert str(value['nearest']) == ANGLE[key]
        result['angle'][key]={'ipd':value['ipd'],'raw':value['estimateRaw'],
                              'estimated':value['estimate'],'nearest':value['nearest']}
    for key, tag, target in [('07','0','crown'),('15','bald','bare')]:
        traces={'design':crown(design(key)), **{p:crown(shot(p+'-'+tag)) for p in phases}}
        for name,y in traces.items():
            sub=y[245:526]
            delta=sub-traces['design'][245:526]
            result[target][name]=dict(meanAbsError=round(float(np.abs(delta).mean()),2),
                                       midY=int(y[385]),minY=int(sub.min()),
                                       shoulders=[int(y[245]),int(y[525])],
                                       curveY_245_to_525_every_10=sub[::10].tolist())
    return result


def fronts(data):
    page=Page(1,'正面の印象と目もと','07の瞳の中心と顎先を基準に位置合わせ。髪の生え際や星の位置は独立に動かしていません。',1965)
    y=page.row(232,'正面　／　通常表情',triplet('07','0'))
    y=page.row(y,'瞳とまつ毛',triplet('07','0',(235,272,535,422)),h=250)
    page.row(y,'素顔　／　髪と飾りを外した状態',triplet('15','bald',(161,85,609,533)))
    page.save(out/'front.jpg')

    page=Page(2,'斜めから横顔へ','13・14は瞳の間隔と顎までの高さで向きを推定。13は約27°、14は約67°です。',2180)
    y=page.row(232,'原画13に最も近い撮影角　／　30°',triplet('13','30',(55,5,755,705)),w=500,h=500)
    y=page.row(y,'原画13の指定角　／　45°',triplet('13','45',(55,5,755,705)),w=500,h=500)
    page.row(y,'原画14と撮影角　／　70°',triplet('14','70',(75,0,755,680)),w=500,h=500)
    page.save(out/'angles.jpg')

    page=Page(3,'横顔と後ろ髪の張り出し','目の高さと顎をそろえ、01と11の横顔から外形を比較。横幅の個別調整は行っていません。',1552)
    y=page.row(232,'顔の輪郭と側頭部　／　90°',triplet('01','90'))
    page.row(y,'髪の分け目と編み込み　／　90°',triplet('11','90'))
    page.save(out/'profile.jpg')

    page=Page(4,'頭頂の立ち上がり','770 px換算で正中から左右140 pxの線を検出。飾りを避けて髪と頭部を分けました。',1680)
    y=page.row(232,'分け目から左右の毛束へ',triplet('07','0',(205,28,565,244)),h=300)
    y=page.row(y,'無髪の頭頂',triplet('15','bald',(205,28,565,244)),h=300)
    page.text(36,y,'上側の輪郭を重ねた図　／　左は髪、右は頭部',30,NAVY,bold=True)
    y+=60
    for i,(key,tag) in enumerate([('07','0'),('15','bald')]):
        offset=54+i*790
        page.d.rectangle((offset,y,offset+709,y+436),'white',RULE)
        for value in (0,50,100,150):
            page.d.line((offset+5,y+value*2.5,offset+705,y+value*2.5),RULE,1)
        contours={'原画':crown(design(key)),**{LABEL[p]:crown(shot(p+'-'+tag)) for p in phases}}
        for j,((name,contour),color) in enumerate(zip(contours.items(),['#9f3265','#c29129','#047778'])):
            xx=offset+54+242*j
            page.d.line((xx-40,y+25,xx-10,y+25),color,6)
            page.text(xx,y+25,name,24,color,bold=True)
            points=[(offset+5+(x-245)*2.5,y+(int(contour[x])-40)*2.5) for x in range(245,526)]
            page.d.line(points,color,width=5-j,joint='curve')
    page.save(out/'crown.jpg')


def rowFit(headtop,sole,cx,im):
    """Scale to 05 head/sole without individual adjustments to body parts."""
    scale=(sole-headtop)/658.
    # Equal-height 1000 by 1200 tiles including longer arms.
    return crop(im,(cx-300*scale,headtop-31*scale,cx+300*scale,sole+31*scale),1000)


def bodydata(im):
    y,x=im.height,im.width
    a=np.array(im).astype(np.int16)
    mask=a.min(axis=2)<185
    left,right=round(.48*x),round(.52*x)
    top=int(np.where(mask[:,left:right].any(axis=1))[0][0])
    sole=int(np.where(mask.any(axis=1))[0][-1])
    size=sole-top
    mid=x//2
    area=a[:,mid-1:mid+2].mean(axis=1)
    def level(f): return round(top+size*f)
    # Ink at tip of the jaw. The collar stays dark for at least 3 rows.
    # A gold V can extend above the dark fabric at centre. Count it as collar.
    y0,y1=level(.130),level(.144)
    chin=y0+int(np.argmin(area[y0:y1,1]))
    starts=area[chin+2:level(.172),0]<128
    sustained=np.flatnonzero(starts[:-2]&starts[1:-1]&starts[2:])
    dark=chin+2+int(sustained[0])
    red,green,blue=area[dark-5:dark].T
    gold=np.flatnonzero((green-blue>24)&(red>145))
    collar=dark-5+int(gold[0]) if len(gold) else dark
    assert top<chin<collar<sole
    return dict(top=top,sole=sole,chin=chin,collar=collar,darkFabric=dark)


def body(page_data):
    metrics={'05':dict(top=144,sole=802,chin=239,collar=249)}
    copies=original('05').copy()
    d=ImageDraw.Draw(copies)
    # Keep the hands. The designs of 05 overlap slightly at the fingertips.
    bg=copies.getpixel((4,3))
    d.rectangle((0,0,34,864),bg)
    d.rectangle((488,0,1536,864),bg)
    d.rectangle((34,300,80,640),bg)
    d.rectangle((34,0,488,120),bg)
    d.rectangle((34,809,488,864),bg)
    ref=rowFit(144,802,261,copies)
    poses=[]
    for p in phases:
        im=shot(p+'-T')
        metrics[p]=m=bodydata(im)
        poses.append((LABEL[p],rowFit(m['top'],m['sole'],im.width/2,im)))
    cells=[('原画 05',ref)]+poses
    if before: cells.append(('50% 重ね合わせ',combine(ref,poses[0][1])))
    standing=all((stills/(p+'-body.png')).is_file() for p in phases)
    page=Page(6,'全身の比率と首の見え方','頭頂から靴底までを同じ高さにそろえました。頭頂は中央の髪の上端で、羽根は除きます。',
              (2340 if standing else 1410)+(0 if before else 750))
    y=page.row(232,'正面Tポーズ　／　原画05の前面図と照合',cells,h=600)
    for j,(key,v) in enumerate(metrics.items()):
        h=v['sole']-v['top']
        v.update(heads=round(h/(v['chin']-v['top']),2),
                 neck=round((v['collar']-v['chin'])*658/h,1))
        page.text(268+519*j,y-16,f"{v['heads']:.2f} 頭身   /   顎から襟 {v['neck']:.1f} px",28,NAVY,'mm',True)
    page_data['body']=metrics
    detail=[(name,crop(im,(250,16,750,316))) for name,im in cells]
    y=page.row(y+68,'肩と襟の接続　／　原画の頭頂から足元までを658 pxとして換算',detail,h=300)
    if standing:
        vals=[(LABEL[p],take(shot(p+'-body'),(184,0,586,770),804))for p in phases]
        y=page.row(y-16,'自然な立ち姿　／　正面の全身表示',vals,w=402,h=770,gap=25)
    if not before:
        page.row(y,'原画05との重ね合わせ　／　50%',cells[:1]+[
            (name+' と重ねる',combine(ref,im)) for name,im in poses],h=600)
    page.save(out/'body.jpg')


def rear(data):
    # The back has no facial landmarks. Apply the front sheet scale and align
    # the hair part to the 3D character centre line. Reuse front height guides.
    def guide(reverse):
        im=original('01' if reverse else '11')
        x,y,eye,chin= (1319,211,362,454) if reverse else (768,454,168,236)
        f=(chin-eye)/169.5
        # 11 front hair apex is y=53; back is y=454 on same sheet.
        cy=eye-347.5*f+(0 if reverse else 401)
        if reverse:
            im=im.copy()
            ImageDraw.Draw(im).rectangle((0,0,1127,im.height),im.getpixel((1128,204)))
        return crop(im,(x-385*f,cy,x+385*f,cy+770*f),1540)
    wide=all((stills/(p+'-rear.png')).is_file() for p in phases)
    page=Page(5,'編み込みと後ろ髪','01・11は同じ原画の正面と同じ縮尺。05は全身比に合わせ、毛先の位置を比較します。',
              (2950 if before else 3590) if wide else 1544)
    y=232
    for label,ref in [('原画 01',guide(True)),('原画 11',guide(False))]:
        cells=[(label,ref)]+[(LABEL[p],shot(p+'-180'))for p in phases]
        if before: cells.append(('50% 重ね合わせ',combine(ref,take(cells[1][1],(0,0,770,770),1540))))
        y=page.row(y,'正面と共通の縮尺　／　背面180°',cells)
    if wide:
        ref=crop(original('11'),(546,438,990,1030),888)
        cells=[('原画 11　毛先まで',ref)]
        for p in phases:
            im=shot(p+'-rear')
            a=np.array(im)
            # Fit the design's 11 front eye–chin height to the model's 169.5 units.
            # Auto-detect the centre crown for this longer crop.
            top=int(np.where((a[:,int(im.width*.47):int(im.width*.53)].min(axis=2)<175).any(axis=1))[0][0])
            factor=im.width*(.000565*169.5/.96)/68
            cx=im.width*.5
            cells.append((LABEL[p],crop(im,(cx-222*factor,top-16*factor,cx+222*factor,top+576*factor),888)))
        if before: cells.append(('50% 重ね合わせ',combine(ref,cells[1][1])))
        y=page.row(y,'後ろ髪の流れ　／　頭頂と正面の顔の高さを基準に拡大',cells,w=474,h=632)
        ref=crop(original('05'),(1119,127,1451,459),996)
        cells=[('原画 05　背面',ref)]
        for p in phases:
            im=shot(p+'-rear')
            src=np.asarray(im)
            top=int(np.where((src[:,int(im.width*.47):int(im.width*.53)].min(axis=2)<175).any(axis=1))[0][0])
            cx=im.width*.5
            t_info=json.loads((stills/(p+'-T.json')).read_text())
            height=data['body'][p]['sole']-data['body'][p]['top']
            scale=(height*t_info['span']/t_info['width'])/658*im.width/.96
            cells.append((LABEL[p],crop(im,(cx-166*scale,top-18*scale,cx+166*scale,top+314*scale),996)))
        if before:
            cells.append(('50% 重ね合わせ',combine(ref,cells[1][1])))
        y=page.row(y,'全身図との照合　／　05の身長を基準にした後ろ髪の長さ',cells)
        if not before:
            page.row(y,'原画05との重ね合わせ　／　50%',cells[:1]+[
                (name+' と重ねる',combine(ref,im)) for name,im in cells[1:]])
    page.save(out/'back.jpg')


def edge_profile(im,limit=216):
    """Projected contour, keeping flyaway hair and braids."""
    mask=np.array(im.resize((770,770),RS)).min(axis=2)<limit
    right=np.where(mask.any(axis=1),769-mask[:,::-1].argmax(axis=1),-1)
    left=np.where(mask.any(axis=1),mask.argmax(axis=1),770)
    return left,right


def exterior(data):
    profile={}
    rows=(160,200,240,280,320,340,360,400)
    comparisons=[]
    for key, im in [('02',design('02')),('01',design('01')),('11',design('11'))]:
        left,right=edge_profile(im,151)
        nose=int(np.min(left[380:435]))
        profile[key]=dict(nose=nose,rear=right[list(rows)].tolist(),
                          relativeToNose=(right[list(rows)]-nose).tolist())

    for p in phases:
        bald=shot(p+'-bald90')
        locks=shot(p+'-plain90')
        a,b=edge_profile(bald)
        _,d=edge_profile(locks)
        nose=int(np.min(a[380:435]))
        profile[p]=dict(nose=nose,bare=b[list(rows)].tolist(),hair=d[list(rows)].tolist(),
                        bareRelativeToNose=(b[list(rows)]-nose).tolist(),
                        hairRelativeToNose=(d[list(rows)]-nose).tolist(),
                        gap=(d[list(rows)]-b[list(rows)]).tolist(),
                        gapMM=(np.round((d[list(rows)]-b[list(rows)])*.565,1)).tolist())
        layer=combine(take(bald,(0,0,770,770),1540),take(locks,(0,0,770,770),1540))
        trace=ImageDraw.Draw(layer)
        for path,color in [(b,'#185970'),(d,'#9c3762')]:
            points=[(int(path[y])*2,y*2) for y in range(125,421)]
            trace.line(points,color,width=6,joint='curve')
        for row in [200,280,340]:
            start,end=int(b[row])*2,int(d[row])*2
            trace.line((start,row*2,end,row*2),'#65363c',width=4)
            for x in (start,end):
                trace.ellipse((x-6,row*2-6,x+6,row*2+6),fill='#ffffff',outline='#65363c',width=3)
        comparisons.append([('髪なし',bald),('髪あり',locks),('50% 重ね合わせ',layer)])
    data['depth']=dict(y=rows,profiles=profile)
    page=Page(7,'頭部と髪を分けて見る','横顔90°で髪飾りを外し、青は頭部、赤紫は髪の外側を示します。目の位置とカメラを固定。',
              1300+644*len(phases))
    y=page.row(232,'無髪の頭部　／　原画02の横顔と照合',triplet('02','bald90'))
    for p,cells in zip(phases,comparisons):
        y=page.row(y,LABEL[p]+'　／　後方の輪郭',cells)
    page.text(36,y,'後頭部と髪の外周の水平距離　／　撮影画像からの換算値',30,NAVY,bold=True)
    for j,row in enumerate([200,280,340]):
        x=36+j*518
        page.d.rectangle((x,y+48,x+500,y+204),'white',RULE)
        page.text(x+18,y+88,f'y = {row} px',28,MUTED,bold=True)
        vals=[f"{profile[p]['gapMM'][rows.index(row)]:.1f}" for p in phases]
        page.text(x+18,y+158,'  →  '.join(vals)+' mm',37,BLUE,bold=True)
    page.text(36,y+265,'編み込みなど最も外側に見える毛までを含みます。頭皮から毛根までの距離はこの測定と異なります。',25,MUTED)
    page.save(out/'base.jpg')


def overlay():
    page=Page(8,'原画とモデルの半透明比較','原画とモデルの比率は1対1。原画の各部は同じ倍率で拡大しています。',3220)
    y=232
    for key,view,title in [('07','0','正面'),('13','30','斜め30°'),('13','45','斜め45°'),
                           ('14','70','斜め70°'),('01','90','横顔90°')]:
        side=view in ('70','90')
        # Cropping keeps the eyes, chin and crown in view.
        left=64 if side else 79
        box=(left,5,left+620,563)
        ref=take(design(key,view),box)
        cells=[('原画 '+key,ref)]
        for p in phases:
            im=take(shot(p+'-'+view),box)
            cells.append((LABEL[p]+' と重ねる',combine(ref,im)))
        if before:
            cells.insert(1,(LABEL['old'],im))
        y=page.row(y,title,cells,h=450)
    page.save(out/'overlay.jpg')


def details(data):
    # Segment only the coloured centre of the stone and the two visible irises.
    # Bounds are a colour measurement. The iris may be partly covered by hair.
    def marks(im, view):
        r,g,b=np.array(im.resize((770,770),RS),dtype=np.int16).transpose(2,0,1)
        def feature(x0,x1,y0,y1,green):
            y,x=np.nonzero(((g-r>22)&(b-r>50)&(g>green))[y0:y1,x0:x1])
            if len(x)<3:
                return None
            return dict(x=round(float(x.mean()+x0+.5),1),
                        y=round(float(y.mean()+y0+.5),1),
                        width=int(np.ptp(x)+1),height=int(np.ptp(y)+1),pixels=len(x))
        mid=MODEL[view][0]
        return dict(star=feature({'0':410,'30':336,'45':295,'70':240,'90':135}[view],688,130,284,120),
                    far=None if view=='90' else feature(mid-93,mid,324,376,65),
                    near=feature(mid-35 if view=='90' else mid,mid+92,324,376,65))
    result={}
    for angle,source in [('0','07'),('30','13'),('45','13'),('70','14'),('90','01')]:
        result[angle]={source:marks(design(source,angle),angle),
                       **{p:marks(shot(p+'-'+angle),angle) for p in phases}}
    result['90']['11']=marks(design('11'),'90')
    data['features']=result

    # Five-row medians as used in v080. Include visible braids, jewellery and
    # separated locks. Ignore gaps of at most two columns.
    rows={}
    for key,im in [('07',design('07'))]+[(p,shot(p+'-0')) for p in phases]:
        rows[key]={y:dict(width=w,space=s) for y,(w,s) in spans(im).items()}
    data['frontWidth']=rows


def views():
    # All rows compare the same signed yaw in the old and new fixed captures.
    if before:
        return
    page=Page(9,'左右の角度と真上からの確認','正投影で撮影。角度はカメラの水平回転値です。最下段右のみ上から見下ろしています。',2810)
    y=232
    for view in ['30','45','70','90','135','180']:
        left,right=('-'+view,view) if view!='180' else ('180','top')
        a,b=('−'+view+'°',view+'°') if view!='180' else ('背面','真上')
        cells=[(LABEL[p]+'   '+label,shot(p+'-'+key)) for key,label in ((left,a),(right,b)) for p in phases]
        for i,(name,im) in enumerate(cells):
            x=36+i*389
            page.text(x+182,y,name,24,LILAC,'mm',True)
            page.tile(x,y+25,365,365,im)
        y+=428
    page.save(out/'views.jpg')


def revisions(data, earlier):
    """Earlier PNGs are historical captures, not recreated with the new code."""
    page=Page(11,'毛束と編み込みの修正過程',
              'v0.8.1の試作を同一カメラで撮影。斜め光・標準表情で、頭部の向きだけを変えています。',2545)
    stages=('初回','再調整','再撮影')
    states={}
    y=232
    rows=[
        ('0','正面　／　頭頂の丸みと光沢の位置',(86,16,686,496)),
        ('45','斜め45°　／　髪飾りの下に見えた地肌を毛束で覆う',(303,94,628,354)),
        ('180','背面　／　外側の髪に埋もれた編み込みを表へ出す',(110,155,660,485)),
        ('top','上面　／　中央の接合部と左右の毛流れ',(160,208,610,478)),
    ]
    for view,title,box in rows:
        cells=[]
        for i,path in enumerate([*earlier,stills]):
            key='new-'+view
            a=json.loads((path/(key+'.json')).read_text())
            if view not in states:
                states[view]=a
            for field in ('yaw','pitch','pose','light','width','height','span','y','expression','time'):
                assert a[field]==states[view][field], (field,view,i)
            with Image.open(path/(key+'.png')) as raw:
                im=raw.convert('RGB')
            if view=='0':
                dy=crown(im)[245:526]-crown(design('07'))[245:526]
                data[stages[i]]=dict(mae=round(float(np.abs(dy).mean()),2))
            if view=='45':
                # A small window under the clasp in the 770px head grid.
                r,g,b=np.asarray(im.resize((770,770),RS),dtype=np.int16).transpose(2,0,1)
                skin=(r>220)&(r-g>7)&(r-b>17)&(g>b)&(g>170)&(b>145)
                data[stages[i]]['templeSkinPixels']=int(skin[244:302,425:468].sum())
            cells.append((stages[i],take(im,box)))
        y=page.row(y,title,cells,h=500*(box[3]-box[1])//(box[2]-box[0]))
    for j,(name,metric) in enumerate(data.items()):
        x=36+518*j
        page.d.rectangle((x,y-4,x+500,y+214),'white',RULE)
        page.text(x+18,y+41,name,28,LILAC,bold=True)
        page.text(x+18,y+103,f"原画07との頭頂差　{metric['mae']:.2f} px",28,BLUE,bold=True)
        page.text(x+18,y+165,f"星の下の肌色　{metric['templeSkinPixels']} 画素",28,NAVY)
    page.text(36,y+277,'正面の頭頂差は縦方向の平均絶対差。肌色はこめかみの43 × 58 pxに限り計測。いずれも770 px換算。',25,MUTED)
    page.save(out/'revision.jpg')


def main():
    global refs,stills,before,out,phases
    ap=ArgumentParser()
    ap.add_argument('refs',type=Path)
    ap.add_argument('stills',type=Path)
    ap.add_argument('--before',action='store_true')
    ap.add_argument('--history',type=Path,nargs=2,metavar=('FIRST','SECOND'),
                    help='Two directories containing intermediate viewer captures')
    ap.add_argument('--out',type=Path,default=Path('docs/v081'))
    arg=ap.parse_args()
    refs,stills,before=arg.refs,arg.stills,arg.before
    phases=['old'] if before else ['old','new']
    out=arg.out/'before' if before else arg.out
    out.mkdir(parents=True,exist_ok=True)
    check_camera()
    data=summary()
    fronts(data)
    body(data)
    rear(data)
    exterior(data)
    overlay()
    details(data)
    views()
    if not before and arg.history:
        data['revision']={}
        revisions(data['revision'],arg.history)
    (out/'measurements.json').write_text(json.dumps(data,indent=2)+'\n')


if __name__ == '__main__':
    main()
