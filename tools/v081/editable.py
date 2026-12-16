"""Author the v081 Blender source after both GLBs and the guides are built.

blender -b --factory-startup --disable-autoexec -t 2 --python-exit-code 1 \
  --python tools/v081/editable.py

Append -- model.glb guide-folder output-folder for isolated tests.
"""
import hashlib
import json
import math
import os
from pathlib import Path
import runpy
import shutil
import struct
import sys
from tempfile import TemporaryDirectory

import bpy
import numpy as np
from mathutils import Quaternion, Vector

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
FOLDER = ROOT / 'assets/characters/v081'
SVG = ROOT / 'assets/characters/v080/svg'
MODEL = FOLDER / 'Serena081-Master.glb'
OUTPUT = FOLDER / 'Serena081.blend'
REPORT = ROOT / 'docs/v081/blender.json'
if '--' in sys.argv:
    model, guides, folder = sys.argv[sys.argv.index('--') + 1:]
    MODEL, FOLDER = Path(model).resolve(), Path(guides).resolve()
    OUTPUT = Path(folder).resolve() / 'Serena081.blend'
    REPORT = OUTPUT.with_suffix('.json')
OUTPUT.parent.mkdir(parents=True, exist_ok=True)
REPORT.parent.mkdir(parents=True, exist_ok=True)
guides = runpy.run_path(str(HERE / 'blend_export.py'))
RING = 128
DEPTH_CTRL = 'Rear hair reduction (%)'
DEPTH_KEY = 'Depth • no reduction'
DEPTH_METRES = .128
BAKED = .2


def import_base():
    """Inherit the validated rig, shape drivers, textures, splines and jewel groups.
    Stage inputs to run the original importer without writing any prior release.
    """
    argv = sys.argv
    importer = HERE.parent / 'v080/svg/editable.py'
    with TemporaryDirectory() as temp:
        folder = Path(temp)
        for name in ['locks.json', 'jewel-guides.json', 'locks.svg', 'jewel-cut.svg', 'face.svg']:
            source = FOLDER / name
            if not source.exists() and name in ('jewel-cut.svg', 'face.svg'):
                source = SVG / name
            shutil.copyfile(source, folder / name)
        try:
            sys.argv = [str(importer), '--', str(MODEL), temp, temp]
            runpy.run_path(str(importer))
        finally:
            sys.argv = argv
        bpy.ops.wm.open_mainfile(filepath=str(folder / 'Serena080-SVG.blend'))
        return json.loads((folder / 'Serena080-SVG.json').read_text(encoding='utf-8'))


def hair_editor(data):
    parts = bpy.data.collections['06  Hair controls']
    old = list(parts.children)
    groups = {}
    for part in sorted({curve['part'] for curve in data['curves']}):
        groups[part] = bpy.data.collections.new(f"{part:02d}  {data['parts'][part]}")
        parts.children.link(groups[part])
    for obj in list(bpy.context.scene.objects):
        if obj.get('source') != 'locks.json':
            continue
        src = data['curves'][obj['index']]
        groups[src['part']].objects.link(obj)
        if src.get('rail') == 'b':
            continue
        for name, (low, high, hint) in guides['PARAMS'].items():
            value = src.get(name)
            if isinstance(value, (float, int)):
                obj[name] = float(value)
                obj.id_properties_ui(name).update(min=min(low, value), max=max(high, value),
                                                  default=float(value), description=hint)

    for layer in old:
        bpy.data.collections.remove(layer)
    return {k: len(v.objects) for k, v in groups.items()}


def section_nodes():
    """Editable superellipse. Axis exponents are independent in each quadrant.
    The wire mesh has no faces, never affects the final silhouette or skin.
    """
    tree = bpy.data.node_groups.new('Serena • skull section', 'GeometryNodeTree')
    tree.is_modifier = True
    tree.interface.new_socket(name='Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    tree.interface.new_socket(name='Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    for i, field in enumerate(guides['SECTION_FIELDS']):
        socket = tree.interface.new_socket(name=field, in_out='INPUT', socket_type='NodeSocketFloat')
        socket.default_value = 100. if i < 2 else 1.
        socket.min_value = 0. if i < 2 else .04
        socket.max_value = 500. if i < 2 else 5.
        socket.force_non_field = True

    def node(kind, x, y):
        instance = tree.nodes.new(kind)
        instance.location = (x, y)
        return instance

    def op(name, a, b, x, y):
        m = node('ShaderNodeMath', x, y)
        m.operation = name
        tree.links.new(a, m.inputs[0])
        if b is not None:
            if isinstance(b, float):
                m.inputs[1].default_value = b
            else:
                tree.links.new(b, m.inputs[1])
        return m.outputs[0]

    inputs = node('NodeGroupInput', -1100, 360).outputs
    position = node('GeometryNodeInputPosition', -1100, 20)
    axes = node('ShaderNodeSeparateXYZ', -910, 20)
    tree.links.new(position.outputs['Position'], axes.inputs[0])
    compose = node('ShaderNodeCombineXYZ', 460, 90)
    for axis, plus, minus, y in [('X', 'Left', 'Right', 280), ('Y', 'Rear', 'Front', -500)]:
        src = axes.outputs[axis]
        mask = op('GREATER_THAN', src, 0., -700, y)
        exponent = node('GeometryNodeSwitch', -500, y)
        exponent.input_type = 'FLOAT'
        tree.links.new(mask, exponent.inputs['Switch'])
        tree.links.new(inputs[plus], exponent.inputs['True'])
        tree.links.new(inputs[minus], exponent.inputs['False'])
        unsigned = op('ABSOLUTE', src, None, -500, y-200)
        powered = op('POWER', unsigned, exponent.outputs[0], -300, y)
        signed = op('SIGN', src, None, -300, y-220)
        side = op('MULTIPLY', powered, signed, -100, y)
        diameter = inputs['Width (mm)' if axis == 'X' else 'Depth (mm)']
        radius = op('MULTIPLY', diameter, .0005, -100, y-220)
        tree.links.new(op('MULTIPLY', side, radius, 110, y), compose.inputs[axis])
    apply = node('GeometryNodeSetPosition', 680, 330)
    tree.links.new(inputs['Geometry'], apply.inputs['Geometry'])
    tree.links.new(compose.outputs[0], apply.inputs['Position'])
    tree.links.new(apply.outputs[0], node('NodeGroupOutput', 890, 330).inputs['Geometry'])
    return tree


def circle_point(i):
    a = math.tau * i / RING
    return round(math.cos(a), 12), round(math.sin(a), 12)


def skull_editor(data):
    tree = section_nodes()
    group = bpy.data.collections.new('08  Skull sections')
    group.hide_render = True
    bpy.context.scene.collection.children.link(group)
    circle = bpy.data.meshes.new('Unit section • 128')
    circle.from_pydata([(*circle_point(i), 0.) for i in range(RING)],
                       [(i, (i+1) % RING) for i in range(RING)], [])
    for index, row in enumerate(data['rows']):
        h, width, depth, center, *powers = row
        obj = bpy.data.objects.new(f'Section {index+1:02d} • {h:g} mm', circle)
        group.objects.link(obj)
        obj.hide_render = obj.show_in_front = True
        obj.location = (0, -center * .001, h * .001)
        obj.lock_location = (True, False, False)
        obj.lock_rotation = (True, True, True)
        obj.lock_scale = (False, False, True)
        obj['source'] = 'sections.json'
        obj['index'] = index
        mod = obj.modifiers.new(name='Cross section', type='NODES')
        mod.node_group = tree
        for field, value in zip(guides['SECTION_FIELDS'], [width, depth, *powers], strict=True):
            mod[guides['section_socket'](mod, field)] = float(value)
    bpy.context.view_layer.layer_collection.children[group.name].hide_viewport = True


def camera_presets():
    room = bpy.data.collections['05  Orthographic']
    for name, direction in [('17  Crown', (0, 0, 1)),
                            ('18  Back 135°', (1, 1, 0)),
                            ('19  Back -135°', (-1, 1, 0))]:
        cam = bpy.data.objects.new(name, bpy.data.cameras.new(name))
        room.objects.link(cam)
        cam.hide_set(True)
        cam.data.type = 'ORTHO'
        cam.data.ortho_scale = .43505
        cam.location = Vector((0, 0, 1.6592168)) + Vector(direction).normalized() * 4
        if direction[2] == 0:
            cam.rotation_euler = (-Vector(direction)).to_track_quat('-Z', 'Y').to_euler()


def armature():
    return next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')


def hair_arrays():
    binary = MODEL.read_bytes()
    end = 20 + struct.unpack_from('<I', binary, 12)[0]
    doc = json.loads(binary[20:end])

    def read(ix):
        accessor = doc['accessors'][ix]
        view = doc['bufferViews'][accessor['bufferView']]
        assert not view.get('byteStride') and not accessor.get('sparse')
        offset = end + 8 + view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
        bits = accessor['componentType']
        k = {'VEC3': 3, 'VEC4': 4}[accessor['type']]
        array = np.frombuffer(binary, dtype={5121: 'u1', 5126: '<f4'}[bits],
                              count=k * accessor['count'], offset=offset).reshape(-1, k)
        if bits == 5121:
            assert accessor['normalized']
            return array.astype('f') / 255
        return array

    for mesh in doc['meshes']:
        if not mesh['name'].startswith('Hair_'):
            continue
        primitive, = mesh['primitives']
        attrs = primitive['attributes']
        pos = read(attrs['POSITION'])[:, [0, 2, 1]]
        pos[:, 1] *= -1
        yield bpy.data.objects[mesh['name']], pos, {k: read(v) for k, v in attrs.items() if k.startswith('_')}


def shape_editor():
    arm = armature()
    arm[DEPTH_CTRL] = 20.
    arm.id_properties_ui(DEPTH_CTRL).update(min=0., max=20., default=20.,
                                            description='A = 0%, B = 10%, C = 20%')
    selections = {}
    for obj, pos, attrs in hair_arrays():
        # WebGL reads all packed channels linearly. glTF import maps UNORM8
        # into sRGB byte colors and can round RGB to a different byte. Store
        # exact linear values in float color attributes for subsequent edits.
        for name, values in attrs.items():
            old = obj.data.attributes[name]
            actual = np.empty(values.size, dtype='f')
            old.data.foreach_get('color', actual)
            assert np.max(np.abs(values.flatten() - actual)) < .005, (obj.name, name)
            obj.data.attributes.remove(old)
            restored = obj.data.attributes.new(name, 'FLOAT_COLOR', 'POINT')
            restored.data.foreach_set('color', values.flatten())
        xyz = np.empty(pos.size, dtype='f')
        obj.data.vertices.foreach_get('co', xyz)
        assert np.max(np.abs(pos.flatten() - xyz)) < 1e-6, obj.name
        parts = np.rint(attrs['_SILK'][:, 2] * 255).astype('u1') & 15
        for value in np.unique(parts):
            part = int(value)
            assert 1 <= part <= 13, (obj.name, part)
            indices = np.flatnonzero(parts == part)
            group = obj.vertex_groups.new(name=f"Select • {part:02d} {hair['parts'][part]}")
            group.add(indices.tolist(), 1., 'REPLACE')
            selections[part] = selections.get(part, 0) + len(indices)
        pos[:, 1] += attrs['_SILK'][:, 3] * DEPTH_METRES * BAKED
        obj.shape_key_add(name='Basis', from_mix=False)
        key = obj.shape_key_add(name=DEPTH_KEY, from_mix=False)
        key.data.foreach_set('co', pos.flatten())
        driver = key.driver_add('value').driver
        var = driver.variables.new()
        var.name = 'reduction'
        var.type = 'SINGLE_PROP'
        var.targets[0].id = arm
        var.targets[0].data_path = f'["{DEPTH_CTRL}"]'
        driver.expression = '1-reduction/20'
    assert set(selections) == set(range(1, 14))
    return selections


def stand():
    """The study's neutral stand as a resettable pose. No rest or Action edits."""
    rig = armature()
    data = MODEL.read_bytes()
    doc = json.loads(data[20:20 + struct.unpack_from('<I', data, 12)[0]])
    extras = next(n['extras'] for n in doc['nodes'] if n['name'] == 'Serena071')
    rotations = json.loads(extras['articulation'])['Relax']
    fingers = set(rotations)
    for sign, side in [(-1, 'right'), (1, 'left')]:
        rotations[side + 'UpperArm'] = [-.04, 0, -sign * 1.34]
        rotations[side + 'LowerArm'] = [.01, -sign * .14, -sign * .16]
        rotations[side + 'Hand'] = [.06, -sign * .05, sign * .025]
        rotations[side + 'UpperLeg'] = [.01, -sign * .083, sign * .106]
        rotations[side + 'Foot'] = [-.01, 0, -sign * .106]
    for name, xyz in rotations.items():
        # All these local joint frames were preserved by bone_heuristic BLENDER.
        bone = rig.pose.bones[name]
        bone.rotation_mode = 'QUATERNION'
        q = Quaternion()
        for axis in ('YXZ' if name in fingers else 'XYZ'):
            i = 'XYZ'.index(axis)
            q = q @ Quaternion([(1, 0, 0), (0, 1, 0), (0, 0, 1)][i], xyz[i])
        bone.rotation_quaternion = q
    bpy.context.scene.frame_set(1)


def note():
    doc = bpy.data.texts['READ ME  •  編集メモ']
    base = doc.as_string().split('v0.8.0 SVG')[0]
    base = base.replace('v0.8.0  ／  A 精密3D', 'v0.8.1  ／  頭部・毛束の編集用モデル')
    base = base.replace('B/C の投影と補正', '顔の投影と補正')
    doc.clear()
    doc.write(base + """
自然立ちで開きます。ポーズモードで全ボーンを選択し Alt+R で T ポーズに戻せます。
F12 の Cycles 描画では編集用のマテリアルと彩色輪郭を使います。
検証室のカメラ連動の SVG 表情とは別に、Blender では実体のある目と口を表示します。
各マテリアルの「0 · GLB     1 · Illustration」ミックスを 0 にすると、元の Principled を確認できます。
色属性 Brush • 07 には毛束の影、光沢、内縁を、Brush • 15 には鼻筋と光を収めました。
髪を非表示にして頭部を調べる場合は、Porcelain の Fringe shadow の 1 番目の値も 0 にします。
輪郭の色・幅は部位ごとの Contour モディファイアで設定します。F12 専用でメッシュには未適用です。
17 は上面、18 と 19 は左右の斜め後方です。カメラはすべて平行投影です。
リグの Rear hair reduction (%) で後頭部の髪の厚みを比較します。
A は 0、B は 10、C は 20。頭蓋や顔の拡大縮小は行いません。
_SILK は WebGL 用の係数です。色として使わないでください。
02 の各メッシュに設計図の部位別に Select • 頂点グループを設けました。

06〜08 はアウトライナーで目を開き、オーバーレイを有効にして編集します。
ガイドは静止状態の設計線です。ポーズや深度補正には追従しません。
06  Hair controls
中心線の制御点と半幅（半径欄、mm）を編集できます。両縁型は両縁の間隔で幅を定義します。
断面、ねじれ、先細り、反り、光の位置、厚みは対象オブジェクトのカスタムプロパティで調整します。
ベジェの接線は再構築時に再計算します。点数や順序は維持してください。
07  Aster guides
飾りの配置確認用です。直接編集には 03 の Aster_Wings の Select • 頂点グループを使います。
08  Skull sections
断面の高さは Z、前後中心は Y（前がマイナス）で変更します。単位は m です。
各断面の Cross section モディファイアで全幅と奥行き（mm）および前後左右の指数を設定します。
Left はキャラクターの左側を示します。正面から見ると画面右側です。
頭頂方向に断面の順序を保ち、水平移動は Y のみにしてください。
断面は原形の設計ガイドです。顔・表情の保護のため、頭蓋には 1708 mm 超からなじませ、
1744 mm より上で全面的に反映します。後頭部の髪の厚みは同じ高さの断面を参照します。

別名で保存し、tools/v081/blend_export.py で 06 と 08 の制御値を JSON に戻します。
出力した locks.json と sections.json は SERENA_LOCKS と SERENA_SECTIONS に指定して再構築します。
モディファイアはガイドの形状を更新します。最終メッシュへの反映は再構築時です。
メッシュを直接編集した場合は JSON に逆変換されません。作業用 .blend を別途保存してください。
""")


def verify_sections(table):
    group = bpy.context.view_layer.layer_collection.children['08  Skull sections']
    assert group.hide_viewport and group.collection.hide_render
    group.hide_viewport = False
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()
    assert len(group.collection.objects) == len(table['rows'])
    for obj in group.collection.objects:
        h, width, depth, center, front, rear, left, right = table['rows'][obj['index']]
        edit = obj.evaluated_get(graph)
        assert len(edit.data.vertices) == RING
        for i, vertex in enumerate(edit.data.vertices):
            x, y = circle_point(i)
            px = math.copysign(width / 2 * abs(x) ** (left if x > 0 else right), x)
            py = math.copysign(depth / 2 * abs(y) ** (rear if y > 0 else front), y)
            expected = Vector((px, py-center, h)) * .001
            assert (expected - edit.matrix_world @ vertex.co).length < 1.e-6, (obj.name, i)
    # Test an actual independent edit and don't save the changed scene.
    test = group.collection.objects[-3]
    index = test['index']
    mod = test.modifiers['Cross section']
    mod[guides['section_socket'](mod, 'Front')] += .01
    test.location.y -= .001
    bpy.context.view_layer.update()
    changed = guides['export_sections']()['rows'][index]
    assert abs(changed[3] - table['rows'][index][3] - 1) < .0002
    assert abs(changed[4] - table['rows'][index][4] - .01) < 2.e-6
    group.hide_viewport = True


def verify():
    bpy.ops.wm.open_mainfile(filepath=str(OUTPUT))
    assert guides['export_locks']() == hair
    assert guides['export_sections']() == sections
    assert bpy.data.texts['jewel-design.json'].as_string().strip() == (HERE / 'jewel-design.json').read_text().strip()
    assert len(bpy.data.collections['06  Hair controls'].all_objects) == len(hair['curves'])
    lock = next(o for o in bpy.context.scene.objects if o.get('source') == 'locks.json' and 'curl' in o)
    lock['curl'] += .1
    assert abs(guides['export_locks']()['curves'][lock['index']]['curl'] -
               hair['curves'][lock['index']]['curl'] - .1) < 1e-6
    assert len(armature().data.bones) == record['bones']
    assert len(bpy.data.images) == record['packed'] and all(i.packed_file for i in bpy.data.images)
    assert sorted(a.name for a in bpy.data.actions) == record['actions']
    for name, measures in record['topology'].items():
        mesh = bpy.data.objects[name].data
        assert len(mesh.polygons) == measures['triangles'] and len(mesh.vertices) == measures['vertices']
    assert len(bpy.data.cameras) == 20
    for side in ('left', 'right'):
        assert armature().pose.bones[side + 'Hand'].head.z < 1.1
    assert 'Brush • 15' in bpy.data.objects['Serena • Head'].data.attributes
    for obj in bpy.data.collections['02  Hair'].objects:
        assert 'Brush • 07' in obj.data.attributes and obj.modifiers['Contour'].show_render
        assert not obj.modifiers['Contour'].show_viewport
    count = 0
    maximum = 0
    for obj, pos, attrs in hair_arrays():
        for name, values in attrs.items():
            actual = np.empty(values.size, dtype='f')
            obj.data.attributes[name].data.foreach_get('color', actual)
            assert np.array_equal(values.flatten(), actual)
        result = np.empty(pos.size, dtype='f')
        key = obj.data.shape_keys.key_blocks[DEPTH_KEY]
        key.data.foreach_get('co', result)
        delta = attrs['_SILK'][:, 3] * DEPTH_METRES * BAKED
        count += np.count_nonzero(delta)
        maximum = max(maximum, float(delta.max()))
        pos[:, 1] += delta
        assert np.max(np.abs(result - pos.flatten())) < 1.e-6
    assert count > 0
    for percent in [0., 10., 20.]:
        arm = armature()
        arm[DEPTH_CTRL] = percent
        arm.update_tag()
        bpy.context.scene.frame_set(1)
        for obj in bpy.data.collections['02  Hair'].objects:
            value = obj.data.shape_keys.key_blocks[DEPTH_KEY].value
            assert abs(value - (1-percent/20)) < 1.e-6
    verify_sections(sections)
    record.update(bytes=OUTPUT.stat().st_size, blendSHA256=hashlib.sha256(OUTPUT.read_bytes()).hexdigest(),
                  sections=len(sections['rows']), sectionSamples=RING, sectionRoundTrip=True,
                  depthPresets=[0, 10, 20], depthVertices=int(count), maxDepthDeltaMM=round(maximum*1000, 4),
                  cameras=len(bpy.data.cameras), hairAttributeRoundTrip=True)
    REPORT.write_text(json.dumps(record, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print('Verified', OUTPUT, record['sections'], 'profiles and', count, 'depth vertices')


record = import_base()
bpy.context.scene.name = 'Serena • v0.8.1'
hair = json.loads(bpy.data.texts['locks.json'].as_string())
path = Path(os.environ.get('SERENA_SECTIONS', FOLDER / 'sections.json'))
bpy.data.texts.new('sections.json').write(path.read_text(encoding='utf-8'))
sections = json.loads(path.read_text(encoding='utf-8'))
jewel = bpy.data.texts['jewel-design.json']
jewel.clear()
jewel.write((HERE / 'jewel-design.json').read_text(encoding='utf-8'))
record['hairGroups'] = hair_editor(hair)
skull_editor(sections)
camera_presets()
record['hairVertexGroups'] = shape_editor()
runpy.run_path(str(HERE / 'paint.py'))['install']()
stand()
if os.environ.get('SERENA_LOCKS'):
    # Overrides do not regenerate the frontal SVG. Don't embed a stale guide.
    bpy.data.texts.remove(bpy.data.texts['locks.svg'])
note()
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT), compress=True, relative_remap=False)
verify()
