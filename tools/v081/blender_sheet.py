"""python tools/v081/blender_sheet.py

Render the saved file with Blender Cycles. Pillow and Noto Sans CJK JP are
needed only in the calling Python process. The .blend is never modified.
"""
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

HERE = Path(__file__).resolve()
ROOT = HERE.parents[2]
SOURCE = ROOT / 'assets/characters/v081/Serena081.blend'
OUTPUT = ROOT / 'docs/v081/blender.jpg'
SIZE = 600


def capture(folder):
    import bpy
    from bpy_extras.object_utils import world_to_camera_view

    scene = bpy.context.scene
    scene.render.resolution_percentage = 50
    scene.cycles.samples = 7

    def shoot(key, camera):
        scene.camera = bpy.data.objects[camera]
        scene.render.filepath = str(folder / (key + '.png'))
        bpy.ops.render.render(write_still=True)

    for key, view in [('front', '01  Head +0°'), ('oblique', '05  Head +45°'),
                      ('profile', '11  Head +90°'), ('rear', '12  Head +180°'),
                      ('full', '16  Full'), ('top', '17  Crown')]:
        shoot(key, view)
    # Bind-space design splines before the thickness reduction. Evaluate
    # the skull modifiers so the guide panel shows the actual saved sections.
    for label in ['02  Hair', '03  Aster']:
        bpy.data.collections[label].hide_render = True
    mat = bpy.data.materials['Porcelain']
    shadow = next(n for n in mat.node_tree.nodes if n.label == 'Fringe shadow')
    shadow.inputs[0].default_value = 0.
    shoot('base', '13  Up 15°')
    curves = []
    hair = json.loads(bpy.data.texts['locks.json'].as_string())
    for label in ['06  Hair controls', '08  Skull sections']:
        layer = bpy.context.view_layer.layer_collection.children[label]
        layer.hide_viewport = False
        bpy.context.view_layer.update()
        graph = bpy.context.evaluated_depsgraph_get()
        for obj in layer.collection.all_objects:
            curve = obj.evaluated_get(graph)
            geo = curve.to_mesh()
            try:
                ring = label.startswith('08')
                camera = bpy.data.objects['13  Up 15°' if ring else '05  Head +45°']
                points = []
                for point in geo.vertices:
                    coord = world_to_camera_view(scene, camera, curve.matrix_world @ point.co)
                    points.append((coord.x, 1 - coord.y))
                if ring:
                    points.append(points[0])
                group = 'ring' if ring else hair['curves'][obj['index']]['group']
                curves.append([group, points])
            finally:
                curve.to_mesh_clear()
    (folder / 'curves.json').write_text(json.dumps(curves))


def sheet(folder):
    from PIL import Image, ImageDraw, ImageFont

    def font(size, weight='Regular'):
        name = f'Noto Sans CJK JP:style={weight}'
        path = subprocess.check_output(['fc-match', '-f', '%{file}', name], text=True)
        return ImageFont.truetype(path, size)

    title, sub, bold = font(43, 'Bold'), font(26), font(28, 'Bold')
    paper, ink = '#F1EFF6', '#262343'
    page = Image.new('RGB', (2540, 1570), paper)
    draw = ImageDraw.Draw(page)
    draw.text((44, 24), 'セレナ　／　Blender 制作データ', font=title, fill=ink)
    draw.text((2496, 43), 'V0.8.1    •    CYCLES', font=bold, fill='#6C508D', anchor='ra')
    draw.text((46, 97), '編集用の目と口を使った立体描画です。検証室の SVG 投影・視点補正は含みません。',
              font=sub, fill=ink)

    def overlay(key, rings):
        colors = {'Fringe': '#84285E', 'Wisps': '#286E89', 'Temples': '#86377A',
                  'Crown': '#4E2E92', 'Mantle': '#4C4187', 'ring': '#175B7A'}
        base = Image.open(folder / (key + '.png')).convert('RGB')
        base = Image.blend(base, Image.new('RGB', base.size, 'white'), .55 if rings else .76)
        layer = Image.new('RGBA', (3 * SIZE, 3 * SIZE))
        pen = ImageDraw.Draw(layer)
        for group, points in json.loads((folder / 'curves.json').read_text()):
            if (group == 'ring') == rings:
                pen.line([(x * 3 * SIZE, y * 3 * SIZE) for x, y in points],
                         fill=colors[group], width=4 if rings else 3)
        base.paste(layer.resize(base.size, Image.Resampling.LANCZOS), mask=layer.getchannel('A').resize(
            base.size, Image.Resampling.LANCZOS))
        return base

    labels = [('front', '正面'), ('oblique', '斜め 45°'), ('profile', '側面 90°'), ('rear', '背面'),
              ('top', '頭頂'), ('rings', '頭部の断面'), ('locks', '毛束の設計線'), ('full', '自然立ち')]
    for i, (key, text) in enumerate(labels):
        x, y = 40 + i % 4 * 620, 165 + i // 4 * 690
        if key == 'rings':
            im = overlay('base', True)
        elif key == 'locks':
            im = overlay('oblique', False)
        else:
            im = Image.open(folder / (key + '.png')).convert('RGB')
        assert im.size == (SIZE, SIZE)
        page.paste(im, (x, y))
        draw.text((x + SIZE // 2, y + SIZE + 11), text, font=bold, fill=ink, anchor='ma')
    page.save(OUTPUT, quality=96, subsampling=0)


if '--' in sys.argv:
    capture(Path(sys.argv[-1]))
else:
    with TemporaryDirectory() as directory:
        subprocess.run(['blender', '-b', str(SOURCE), '--disable-autoexec', '-t', '2',
                        '--python-exit-code', '1', '--python', str(HERE), '--', directory], check=True)
        sheet(Path(directory))
