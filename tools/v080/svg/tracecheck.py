"""Measure the *rendered* C face against 07 (front) and 15 (no hair).
python tools/v080/svg/tracecheck.py ../kit080/refs docs/v080/svg/baseline /tmp/svg080
See trace.md for definitions and limitations. Requires Pillow and NumPy.
"""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
import json
import sys
import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from boards import Board, NAVY, MUTED, LILAC, RULE, GOLD, face_box

# All scans are in 770-square illustration units (0.5 px sampling).
M, T = 770, 2
L, R = 'left', 'right'  # from the viewer's perspective
INK, SEA = '#9a2961', '#05627b'


def sample(im):
    assert im.width == im.height
    return np.asarray(im.resize((M*T, M*T), Image.Resampling.LANCZOS), dtype=np.int16)


def median3(values):
    y = np.pad(values, 1, mode='edge')
    return np.median([y[2:], y[:-2], y[1:-1]], axis=0)


def scan(mask, x0, x1, y0, y1):
    """Extract top and bottom of regions occupying at least two adjacent pixels."""
    a = mask[y0*T:y1*T, x0*T:x1*T]
    a = a[1:] & a[:-1]
    found = a.any(axis=0)
    assert found.mean() > .85, (x0, y0, found.mean())
    x = np.arange(x0*T, x1*T)/T + .25
    def cleaned(lines):
        # A pupil or dark iris rim may leave a 1–2 pixel notch in one column.
        # Use a five-pixel median for the boundary without stretching the image.
        y = np.interp(x, x[found], lines[found])
        windows = np.lib.stride_tricks.sliding_window_view(np.pad(y, 5, mode='edge'), 11)
        return np.median(windows, axis=1)
    return x, cleaned(y0+a.argmax(axis=0)/T), cleaned(y1-a[::-1].argmax(axis=0)/T)


def measure(front, bare, side):
    if side == L:
        front, bare = front[:, ::-1], bare[:, ::-1]
    r, g, b = front.transpose(2, 0, 1)
    # Luminous whites, the cooler upper sclera and iris detections combined.
    # Follow their outer envelope. Internal pupil and reflection edges are ignored.
    aperture = ((g > 104) & (b > r-8) & (g > r-21)) | ((b > r+18) & (g > 13))
    x, hi, lo = scan(aperture, 430, 487, 334, 375)
    assert np.all(hi < lo)
    slope = np.polyfit(x, hi, 1)[0]
    # Narrow exposed brow segment on screen right, before the hair crosses it.
    if side == R:
        bx, up, down = scan((b > r+9) & (b > g+20) & (g < 175) & (b > 78),
                            433, 452, 300, 325)
    # Eyeliner samples, restricted to the upper lash to suppress the iris.
    rx = np.arange(432*T, 487*T)
    yy = (.25+np.arange(320*T, 352*T)/T)[:, None]
    height = hi[rx-430*T][None, :]
    liner = (g[640:704, rx] < 88) & (r[640:704, rx] > g[640:704, rx]+8)
    thick = np.sum(liner & (yy <= height) & (yy >= height-12), axis=0)/T
    # Do not count hair and gold glints in the iris.
    roi = np.s_[335*T:372*T, 430*T:481*T]
    blue = ((g[roi] > r[roi]+22) & (b[roi] > r[roi]+50) & (g[roi] > 65))
    cyan_y, cyan_x = np.nonzero(blue)
    assert len(cyan_x) > 100
    # Lip ending and dark red seam on each side of the mouth. No infilling.
    strip = g[448*T:459*T, 390*T:421*T]
    good = strip.min(axis=0) < 175
    lx = np.arange(390*T,421*T)[good]/T + .25
    ly = 448 + strip[:, good].argmin(axis=0)/T + .25
    assert len(ly) > 25
    # On hairless renders follow the first dark line from the inside out.
    # At the level of the mouth use the gap between lip and cheek to start.
    cheek_y = np.arange(380*T, 510*T)/T + .25
    channel = bare[380*T:510*T, 385*T:542*T, 1]
    start = np.where(cheek_y < 468, 427, 390)
    line = (channel < 128) & (385+np.arange(channel.shape[1])/T > start[:, None])
    assert line.any(axis=1).all()
    cheek_x = median3(385 + line.argmax(axis=1)/T + .25)
    def screen(value):
        return M - value if side == L else value
    def path(x, y):
        return np.array([screen(x), y]).T
    curves = dict(upper=path(x, hi), lower=path(x, lo),
                  cheek=path(cheek_x, cheek_y), lip=path(lx, ly))
    metrics = dict(openArea=np.sum(lo-hi)/T, meanHeight=np.mean(lo-hi),
                   upperTilt=np.degrees(np.arctan(-slope)), linerDepth=np.mean(thick),
                   irisCyanArea=blue.sum()/T**2,
                   cyanX=screen(430 + np.mean(cyan_x)/T + .25),
                   cyanY=335 + np.mean(cyan_y)/T + .25,
                   lipEndX=screen(lx[-1]), lipY=np.median(ly))
    if side == R:
        metrics.update(browY=np.mean((up+down)/2), browDepth=np.mean(down-up))
        curves['brow'] = path(bx, (up+down)/2)
    return curves, metrics


def summary(sides, base):
    a, b = (sides[side][1] for side in [L, R])
    stats = {k: (a[k]+b[k])/2 for k in ('openArea', 'meanHeight', 'upperTilt',
                                         'linerDepth', 'irisCyanArea', 'lipY')}
    stats.update(cyanGap=b['cyanX']-a['cyanX'], lipSpan=b['lipEndX']-a['lipEndX'],
                 browY=b['browY'], browDepth=b['browDepth'])
    for k, j in [('upper',1), ('lower',1), ('cheek',0), ('brow',1)]:
        keys = (R,) if k == 'brow' else (L,R)
        stats[k+'MAE'] = np.mean([abs(sides[side][0][k][:,j]-base[side][0][k][:,j])
                                 for side in keys])
    return stats


def board(where, data, stats):
    b = Board(11, 'まぶたの弧と頬の線を見比べる',
              '原画と、同一画角で撮影したC案の通常表情。髪を外した下段の輪郭は15を基準に測定。', 1656, 1980)
    tile = 516
    labels = ['原画  07・15', '改修前  v0.8.0  C', '改修後  SVG  C']
    def section(y, title, text):
        b.text(36, y, title, 28, NAVY, bold=True)
        b.text(1619, y, text, 23, MUTED, 'rm')
    section(500, '画面右の目と眉', '青緑の実線は各画像の検出線。赤紫の点は原画07の同じ位置。')
    section(910, '口角と唇の線', '通常表情、原画07と同じ範囲を拡大。')
    section(1110, '頬から顎へ', '髪なし。赤紫の点は原画15の輪郭。耳や首との境界を含む。')
    for j, (lab, entry) in enumerate(zip(labels, data)):
        left = 36+j*534
        front, bald, cur = entry
        b.text(left, 222, lab, 29, GOLD if not j else LILAC, bold=True)
        b.text(left+tile, 222, 'REFERENCE' if not j else 'WEBGL', 19, MUTED, 'rm')
        def crop(im, top, x, y, w, h, lines=()):
            scale = tile/w
            b.tile(left, top, tile, round(h*scale), im, face_box(im, (x,y,x+w,y+h)))
            def mapped(points):
                return [(round(left+(a-x)*scale),round(top+(z-y)*scale)) for a,z in points]
            for side, name in lines:
                path = mapped(cur[side][0][name])
                b.d.line(path, 'white', 5, joint='curve')
                b.d.line(path, SEA, 3, joint='curve')
                if j:
                    ref = mapped(data[0][2][side][0][name])
                    for u,v in ref[::6 if name == 'cheek' else 5]:
                        b.d.ellipse((u-4,v-4,u+4,v+4), INK, 'white')
        crop(front, 248, 256, 284, 258, 104)
        crop(front, 532, 400, 297, 129, 85, [(R,k) for k in ('upper','lower','brow')])
        crop(front, 944, 342, 442, 86, 21)
        crop(bald, 1140, 256, 377, 258, 146, [(L,'cheek'),(R,'cheek')])
    section(1470, '正面の画像から抽出した値', '一辺770 px換算。開口面積は中央57 px幅に限った値。')
    fields = [('openArea','開口面積'),('upperTilt','上縁傾斜'),('linerDepth','上まつ毛厚'),
              ('cyanGap','青の間隔'), ('browDepth','右眉厚'), ('lipSpan','口幅'), ('cheekMAE','頬・顎の差')]
    b.d.rectangle((36,1503,1619,1775), 'white', RULE)
    for i, title in enumerate(['対象']+[f[1] for f in fields]):
        b.text(135+197.75*i, 1539, title, 24, MUTED, 'mm', True)
    for i, row in enumerate(stats):
        y = 1602 + 68*i
        b.d.line((55, y-33, 1601, y-33), RULE, 2)
        b.text(135, y, ['07・15', '改修前', '改修後'][i], 25, GOLD if not i else LILAC, 'mm', True)
        for j, (key, _) in enumerate(fields):
            value = f'{row[key]:.1f}'
            if key == 'upperTilt':
                value += '°'
            if key == 'openArea':
                value = f'{row[key]:.0f} px²'
            if key == 'cheekMAE' and not i:
                value = '—'
            b.text(135+197.75*(j+1),y,value,26,NAVY,'mm')
    for k, note in enumerate([
        '左右の眼の平均。上縁傾斜は中央区間の近似直線、青の間隔は見えている青色の重心間距離。瞳孔間距離とは異なる。',
        '右眉厚は前髪と重なりにくい19 px幅で測定。頬・顎の差は高さ380～510で測った輪郭の水平方向の平均絶対誤差。',
        '単位は面積と角度以外すべてpx。圧縮や陰影で境界が変わるため、色をわずかに変えた再測定値を別紙に記録。']):
        b.text(36, 1818+46*k, note, 23, MUTED)
    b.save(where/'trace.jpg')


def main():
    args = ArgumentParser(description=__doc__)
    for name in ['refs','before','after']:
        args.add_argument(name,type=Path)
    args.add_argument('--out',type=Path,default=Path('docs/v080/svg'))
    opt = args.parse_args()
    opt.out.mkdir(parents=True,exist_ok=True)
    entries = {
        'design': (next(opt.refs.glob('07_*')), next(opt.refs.glob('15_*'))),
        'before': (opt.before/'C-0.png',opt.before/'C-bald.png'),
        'after': (opt.after/'C-0.png',opt.after/'C-bald.png'),
    }
    result = {}
    data, stats = [], []
    def rounded(values):
        return {k: round(float(v),2) for k,v in values.items()}
    for label,(front,bald) in entries.items():
        a,b = (Image.open(p).convert('RGB') for p in (front,bald))
        u,v = sample(a),sample(b)
        sides = {side: measure(u,v,side) for side in (L,R)}
        data.append((a,b,sides))
        row = rounded(summary(sides, data[0][2]))
        stats.append(row)
        result[label] = dict(sha256={p.name:sha256(p.read_bytes()).hexdigest() for p in (front,bald)},
                             summary=row, screens={k:rounded(v[1]) for k,v in sides.items()})
        # Perturb only the in-memory measurement arrays to bound sensitivity
        # to small color shifts. Never replace the source or displayed crops.
        sensitivity = {}
        for delta in (-2, 2):
            tint = np.array([0, -delta, delta], dtype=np.int16)
            shifted_front, shifted_bare = np.clip(u+tint,0,255), np.clip(v+tint,0,255)
            shifted = {side: measure(shifted_front, shifted_bare, side)
                       for side in (L,R)}
            sensitivity[f'B{delta:+} G{-delta:+}'] = rounded(summary(shifted, data[0][2]))
        result[label]['colorChecks'] = sensitivity
        print(label, row)
    board(opt.out,data,stats)
    (opt.out/'trace.json').write_text(json.dumps(result,indent=2)+'\n')
    lines = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 770 770" fill="none" stroke-width="0.7">',
             '<title>Serena • detected image contours. Eye windows and lip seams are partial.</title>']
    for idx,label in enumerate(entries):
        lines.append(f'<g id="{label}" stroke="{[INK,"#be8e16",SEA][idx]}">')
        for side, (paths, _) in data[idx][2].items():
            for k,points in paths.items():
                segments = ' '.join(f'{x:g},{y:g}' for x,y in points)
                lines.append(f'<polyline id="{label}-{side}-{k}" points="{segments}"/>')
        lines.append('</g>')
    (opt.out/'trace.svg').write_text('\n'.join(lines+['</svg>','']))


if __name__ == '__main__':
    main()
