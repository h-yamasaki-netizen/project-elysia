"""Side silhouettes from the saved meshes under orthographic and perspective views.

Reads this project's tightly packed GLBs directly. The head mesh is in the
rigid skull node space. The skinned strands are in the model's bind frame.
No new model is baked. Run from the repository root after generating master.
"""
from argparse import ArgumentParser
from hashlib import sha256
from math import radians, tan
from pathlib import Path
import json
import struct

import numpy as np
from PIL import Image, ImageDraw
from plates import Page, MUTED, NAVY, RULE, BLUE, GOLD

SOURCES = {
    'old': 'assets/characters/v080/svg/Serena080-SVG.glb',
    'new': 'assets/characters/v081/Serena081-Master.glb',
}
FOCUS = 1.6592168
SPAN = 0.43505
ROWS = [200, 240, 280, 320, 340, 360]
GRID = 770
CENTER = GRID / 2
HEIGHT = 540
VIOLET = '#593c86'


def profile_mesh(name):
    data = Path(name).read_bytes()
    assert data.startswith(b'glTF')
    end = 20 + struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:end])

    def read(i):
        a = doc['accessors'][i]
        v = doc['bufferViews'][a['bufferView']]
        assert 'sparse' not in a and 'byteStride' not in v
        at = end + 8 + v.get('byteOffset', 0) + a.get('byteOffset', 0)
        width = {'VEC3': 3, 'SCALAR': 1}[a['type']]
        dtype = {5126: '<f4', 5123: '<u2', 5125: '<u4'}[a['componentType']]
        return np.frombuffer(data, dtype, width*a['count'], at).reshape(-1, 3)

    shapes = {'head': [], 'hair': []}
    for m in doc['meshes']:
        hair = m['name'].startswith('Hair_')
        if not hair and m['name'] != 'Serena • Head':
            continue
        for p in m['primitives']:
            if not hair and doc['materials'][p['material']]['name'] != 'Porcelain':
                continue
            points = read(p['attributes']['POSITION']).astype(float)
            if not hair:
                points[:, 1] += 1.69989679
            faces = read(p['indices'])
            shapes['hair' if hair else 'head'].append(points[faces])
    return sha256(data).hexdigest(), {
        group: np.concatenate(parts, axis=0) for group, parts in shapes.items()
    }


def silhouette(triangles, distance):
    # View from the character's +X side, projecting -Z to the image right.
    # Place the x=0 plane at the same mm/px for each perspective distance.
    x, y, z = np.moveaxis(triangles, 2, 0)
    factor = GRID / SPAN
    if distance:
        assert x.max() < distance
        factor = factor * distance / (distance - x)
    screen = np.stack([CENTER-z*factor, CENTER+(FOCUS-y)*factor], axis=2)
    indices = (screen[:, :, 1].min(axis=1) < HEIGHT) & (screen[:, :, 1].max(axis=1) > 0)
    screen = screen[indices]
    # Exact intersections with all projected triangle edges at pixel centres.
    # Keep only the furthest point at each row, even on the rear braid.
    first, last = screen.reshape(-1, 2), np.roll(screen, 1, axis=1).reshape(-1, 2)
    a, b = np.minimum(first[:, 1], last[:, 1]), np.maximum(first[:, 1], last[:, 1])
    start = np.maximum(0, np.ceil(a-.5).astype(int))
    stop = np.minimum(HEIGHT, np.ceil(b-.5).astype(int))
    take = np.nonzero(stop > start)[0]
    counts = stop[take] - start[take]
    edge = np.repeat(take, counts)
    row = np.arange(int(counts.sum())) + np.repeat(start[take] + counts - counts.cumsum(), counts)
    t = (row+.5 - first[edge, 1]) / (last[edge, 1] - first[edge, 1])
    values = first[edge, 0] + (last[edge, 0] - first[edge, 0])*t
    rear = np.full(HEIGHT, -np.inf)
    np.maximum.at(rear, row, values)
    # Rasterize the triangles themselves for the explanatory diagram,
    # leaving the actual gaps between visible strands open.
    layer = Image.new('1', (GRID*2, HEIGHT*2), 0)
    brush = ImageDraw.Draw(layer)
    for points in (screen*2).reshape(-1, 6).tolist():
        brush.polygon(points, 1)
    return rear, np.asarray(layer)


def graphic(path):
    path.mkdir(parents=True, exist_ok=True)
    page = Page(10, '横顔の奥行きと投影方式', '同じGLBの三角形を投影した検証図。顔の中心を通る面で画角ごとの表示倍率をそろえました。', 1900, 1680)
    info = dict(focusHeightM=FOCUS, centerPlaneSpanM=SPAN, rows=ROWS,
                units='px at 770 square', sources={})
    models = {}
    for label, path_name in SOURCES.items():
        digest, models[label] = profile_mesh(path_name)
        info['sources'][label] = {'file': path_name, 'sha256': digest, 'cameras': {}}

    for i, fov in enumerate([0, 20, 35, 50]):
        x = 44 + 820*(i%2)
        y = 230 + 750*(i//2)
        distance = SPAN/2/tan(radians(fov/2)) if fov else None
        title = '正投影　／　比較室' if not fov else f'透視投影　／　垂直画角 {fov}°'
        page.text(x, y, title, 30, NAVY, bold=True)
        if distance:
            page.text(x+770,y,f'距離 {distance*1000:.0f} mm',24,MUTED,'rm')
        panel = Image.new('RGB', (GRID*2, HEIGHT*2), 'white')
        masks = {}
        gaps = {}
        for label, model in models.items():
            head, face = silhouette(model['head'], distance)
            hair, style = silhouette(model['hair'], distance)
            masks[label] = style
            gap = hair[ROWS] - head[ROWS]
            assert np.isfinite(gap).all()
            gaps[label] = gap[2]
            info['sources'][label]['cameras'][str(fov)] = dict(
                distanceM=distance, rearHead=np.round(head[ROWS], 2).tolist(),
                rearHair=np.round(hair[ROWS], 2).tolist(), gap=np.round(gap, 2).tolist())
        a, b = masks['old'], masks['new']
        for mask, tint in [(a & b, '#d1c5e2'), (a & ~b, '#e6bc73'),
                           (b & ~a, '#69bdd0'), (face, '#ffe6dc')]:
            panel.paste(tint, (0,0,GRID*2,HEIGHT*2), Image.fromarray(mask))
        trace = ImageDraw.Draw(panel)
        trace.line([(float(head[r])*2,2*r+1) for r in range(150,391)], '#935147', 4)
        trace.line((0,560,GRID*2,560), '#6c5376',2)
        for val in (head[280],hair[280]):
            c=float(val)*2
            trace.ellipse((c-8,552,c+8,568), fill='white',outline=VIOLET,width=4)
        page.tile(x,y+42,GRID,HEIGHT,panel)
        page.text(x+20,y+618,'y = 280　頭部から後ろ髪までの見かけの水平距離',25,MUTED)
        page.text(x+20,y+666,f"v0.8.0   {gaps['old']:.1f} px",30,GOLD,bold=True)
        page.text(x+410,y+666,f"v0.8.1   {gaps['new']:.1f} px",30,BLUE,bold=True)

    for i,(name, color) in enumerate([('旧版の髪だけ', '#e6bc73'),('新版の髪だけ', '#69bdd0'),
                                     ('両方で重なる髪', '#d1c5e2'),('新版の頭部', '#ffe6dc')]):
        x=60+i*404
        page.d.rectangle((x,1736,x+44,1776), color, RULE)
        page.text(x+58,1756,name,28,NAVY,bold=True)
    page.text(55,1818,'頭部は重なりが読めるよう手前に表示。髪飾り・衣装・輪郭線や実行時の顔補正は除いています。',26,MUTED)
    page.text(55,1861,'透視投影の画角を広げると、同じ画面内の手前と奥で拡大率の差が大きくなります。',26,MUTED)
    page.save(path/'camera.jpg')
    (path/'camera.json').write_text(json.dumps(info, indent=2)+'\n')


if __name__ == '__main__':
    ap = ArgumentParser()
    ap.add_argument('--out', type=Path, default=Path('docs/v081'))
    graphic(ap.parse_args().out)
