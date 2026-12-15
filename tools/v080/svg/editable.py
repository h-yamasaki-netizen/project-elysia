"""Blender 4.3.2. Run after build.mjs, in background with --python-exit-code 1.

Optionally supply -- <source.glb> <guide-folder> <out-folder> for fixture tests.
"""
import hashlib
import json
import os
from pathlib import Path
import runpy
import struct
import sys
from tempfile import TemporaryDirectory

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
FOLDER = ROOT / 'assets/characters/v080/svg'
MODEL = FOLDER / 'Serena080-SVG.glb'
OUTPUT = MODEL.with_suffix('.blend')
REPORT = ROOT / 'docs/v080/svg/blender.json'
if '--' in sys.argv:
    model, guides, folder = sys.argv[sys.argv.index('--') + 1:]
    MODEL, FOLDER = Path(model).resolve(), Path(guides).resolve()
    OUTPUT = Path(folder).resolve() / 'Serena080-SVG.blend'
    REPORT = OUTPUT.with_suffix('.json')
OUTPUT.parent.mkdir(parents=True, exist_ok=True)
REPORT.parent.mkdir(parents=True, exist_ok=True)


def load_base():
    # Use the original importer, validation and action preservation. Its
    # fixture mode never writes the old release. Reopen the neutral pose.
    argv = sys.argv
    with TemporaryDirectory() as temp:
        try:
            sys.argv = [str(HERE.parent / 'editable.py'), '--', str(MODEL), temp]
            runpy.run_path(sys.argv[0])
        finally:
            sys.argv = argv
        bpy.ops.wm.open_mainfile(filepath=str(Path(temp) / (MODEL.stem + '.blend')))
        return json.loads((Path(temp) / (MODEL.stem + '.json')).read_text())


def point(v):
    return Vector((v[0], -v[2], v[1]))


def add_curves(file, label, hair):
    text = file.read_text(encoding='utf-8')
    key = 'locks.json' if hair else 'jewel-guides.json'
    bpy.data.texts.new(key).write(text)
    doc = json.loads(text)
    group = bpy.data.collections.new(label)
    bpy.context.scene.collection.children.link(group)
    group.hide_render = True
    layers = {}
    if hair:
        for name in sorted({c.get('group', 'Hair') for c in doc['curves']}):
            layers[name] = bpy.data.collections.new('Locks • ' + name)
            group.children.link(layers[name])
    for i, src in enumerate(doc['curves']):
        coords = [point(p) for p in src['points']]
        n = len(coords)
        assert n >= 2
        data = bpy.data.curves.new(src['name'], 'CURVE')
        data.dimensions = '3D'
        data.resolution_u = 12
        spline = data.splines.new('BEZIER' if hair else 'POLY')
        spline.use_cyclic_u = bool(src.get('cyclic', False))
        knots = spline.bezier_points if hair else spline.points
        knots.add(n-1)
        for j, p in enumerate(knots):
            v = coords[j]
            if hair:
                # Convert the generator's uniform Catmull-Rom exactly. The
                # endpoint is repeated at each end of the open chain.
                delta = (coords[min(j+1, n-1)] - coords[max(j-1, 0)]) / 6
                p.co = v
                p.handle_left_type = p.handle_right_type = 'FREE'
                p.handle_left, p.handle_right = v - delta, v + delta
            else:
                p.co = (*v, 1.)
            if len(src['points'][j]) > 3:
                p.radius = src['points'][j][3] * 1000
        obj = bpy.data.objects.new(('Lock' if hair else 'Aster') + f" {i:03} • " + src['name'], data)
        obj['source'] = key
        obj['index'] = i
        obj.hide_render = True
        obj.show_in_front = True
        layer = layers[src.get('group', 'Hair')] if hair else group
        layer.objects.link(obj)
    bpy.context.view_layer.layer_collection.children[group.name].hide_viewport = True
    return doc


def check_aster_vertices(obj):
    # Blender normally preserves source vertex order for this indexed primitive.
    # Check all actual points before assigning non-deforming selection groups.
    data = MODEL.read_bytes()
    length = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:length+20])
    prim, = next(m for m in doc['meshes'] if m['name'] == obj.name)['primitives']
    pos = doc['accessors'][prim['attributes']['POSITION']]
    view = doc['bufferViews'][pos['bufferView']]
    assert pos['componentType'] == 5126 and len(obj.data.vertices) == pos['count']
    offset = length + 28 + view.get('byteOffset', 0) + pos.get('byteOffset', 0)
    for i, v in enumerate(obj.data.vertices):
        xyz = struct.unpack_from('<3f', data, offset + i * view.get('byteStride', 12))
        assert (obj.matrix_world @ v.co - point(xyz)).length < 1e-6, i


record = load_base()
bpy.context.scene.name = 'Serena • v0.8.0 SVG'
hair = add_curves(Path(os.environ.get('SERENA_LOCKS', FOLDER / 'locks.json')), '06  Hair controls', True)
jewels = add_curves(FOLDER / 'jewel-guides.json', '07  Aster guides', False)
bpy.data.texts.new('jewel-design.json').write((HERE / 'jewel-design.json').read_text(encoding='utf-8'))
for label in ['jewel-cut.svg', 'locks.svg']:
    bpy.data.texts.new(label).write((FOLDER / label).read_text(encoding='utf-8'))
if (FOLDER / 'face.svg').is_file():
    bpy.data.texts.new('face.svg').write((FOLDER / 'face.svg').read_text(encoding='utf-8'))
piece = bpy.data.objects['Aster_Wings']
check_aster_vertices(piece)
groups = {}
for section in jewels['groups']:
    start, count = section['start'], section['count']
    assert start >= 0 and count > 0 and start + count <= len(piece.data.vertices)
    group = piece.vertex_groups.new(name='Select • ' + section['name'])
    group.add(list(range(start, start + count)), 1., 'REPLACE')
    groups[group.name] = count

bpy.data.texts['READ ME  •  編集メモ'].write("""
v0.8.0 SVG  ／  立体設計線と再編集
アウトライナーで 06 または 07 の目を開き、ビューポートのオーバーレイを有効にします。
設計線は静止状態の参照です。レンダーから除外しており、スキンには追従しません。
06  毛束の中心線と前髪の両縁。制御点の位置と半幅（半径欄、mm）を編集します。
ハンドルだけの調整、制御点数の変更、傾きの編集には対応しません。
別名で保存し、tools/v080/svg/blend_export.py で書き出した JSON を SERENA_LOCKS に指定して再構築します。
毛束の曲面は再構築時に更新されます。前髪の両縁は幅を両縁の位置から決めます。
07  髪飾りの立体ガイド。形状の直接編集には 03 の Aster_Wings にある Select • 頂点グループを使用します。
髪飾りの寸法は tools/v080/svg/jewel-design.json で定義しています。単位は mm です。
顔のパーツは face.svg から編集し、ファイルに書き戻して検証室を再構築します。
元座標はテキストの locks.json と jewel-guides.json に収録。glTF の Y 軸上向き、単位は m です。
""")
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT), compress=True, relative_remap=False)
bpy.ops.wm.open_mainfile(filepath=str(OUTPUT))
export = runpy.run_path(str(HERE / 'blend_export.py'))['export_locks']
assert export() == hair
# Verify an actual control edit on the reloaded file without saving the change.
test = next(o for o in bpy.context.scene.objects if o.get('source') == 'locks.json')
knot = test.data.splines[0].bezier_points[0]
backup = knot.co.copy()
knot.co.x += 0.001
edited = export()['curves'][test['index']]['points'][0]
start_x = hair['curves'][test['index']]['points'][0][0]
assert abs(edited[0] - start_x - .001) < 1e-7
knot.co = backup
assert export() == hair
assert all(i.packed_file and i.filepath.startswith('//textures/') for i in bpy.data.images)
assert len(bpy.data.images) == record['packed']
assert len(next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE').data.bones) == record['bones']
assert sorted(a.name for a in bpy.data.actions) == record['actions']
for key, measures in record['topology'].items():
    mesh = bpy.data.objects[key].data
    assert len(mesh.polygons) == measures['triangles'] and len(mesh.vertices) == measures['vertices']
for label, source in (('06  Hair controls', hair), ('07  Aster guides', jewels)):
    coll = bpy.context.view_layer.layer_collection.children[label]
    assert coll.hide_viewport and coll.collection.hide_render
    assert len(coll.collection.all_objects) == len(source['curves'])
    for obj in coll.collection.all_objects:
        spline = obj.data.splines[0]
        knots = spline.bezier_points if spline.type == 'BEZIER' else spline.points
        src = source['curves'][obj['index']]
        assert len(knots) == len(src['points'])
        for p, q in zip(knots, src['points']):
            assert (p.co.to_3d() - point(q)).length < 1.e-6
piece = bpy.data.objects['Aster_Wings']
check_aster_vertices(piece)
counts = dict.fromkeys(groups, 0)
names = [g.name for g in piece.vertex_groups]
for vertex in piece.data.vertices:
    for g in vertex.groups:
        if names[g.group] in counts:
            counts[names[g.group]] += 1
assert counts == groups
for name in ['jewel-design.json', 'jewel-guides.json', 'locks.json', 'jewel-cut.svg', 'locks.svg', 'face.svg']:
    if name == 'face.svg' and not (FOLDER / name).is_file():
        continue
    path = (HERE if name == 'jewel-design.json' else FOLDER) / name
    if name == 'locks.json':
        path = Path(os.environ.get('SERENA_LOCKS', path))
    assert bpy.data.texts[name].as_string().strip() == path.read_text(encoding='utf-8').strip()

record.update(bytes=OUTPUT.stat().st_size, blendSHA256=hashlib.sha256(OUTPUT.read_bytes()).hexdigest(),
              hairCurves=len(hair['curves']), hairKnots=sum(len(c['points']) for c in hair['curves']),
              hairRoundTrip=True, hairTestOffsetMM=1, faceSVG='face.svg' in bpy.data.texts,
              jewelGuides=len(jewels['curves']), asterSelectionGroups=groups)
REPORT.write_text(json.dumps(record, ensure_ascii=False, indent=2) + '\n')
print('Checked', OUTPUT, record['hairCurves'], 'locks and', record['jewelGuides'], 'ornament guides')
