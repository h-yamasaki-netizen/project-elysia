"""blender --background --factory-startup --python-exit-code 1 --python tools/v080/editable.py

Pass -- path/to/fixture.glb /tmp/out for an isolated import and topology check.
"""
import hashlib
import json
import math
from pathlib import Path
import struct
import sys

import bmesh
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
MODEL = ROOT / 'assets/characters/v080/Serena080.glb'
OUTPUT = MODEL.with_suffix('.blend')
REPORT = ROOT / 'docs/v080/blender.json'
if '--' in sys.argv:
    source, folder = sys.argv[sys.argv.index('--') + 1:]
    MODEL = Path(source).resolve()
    OUTPUT = Path(folder).resolve() / (MODEL.stem + '.blend')
    REPORT = OUTPUT.with_suffix('.json')
OUTPUT.parent.mkdir(parents=True, exist_ok=True)
REPORT.parent.mkdir(parents=True, exist_ok=True)

CENTER = Vector((0, 0, 1.6592168))
APERTURE = 0.43505
FRAMES = 240
PRESETS = json.loads((ROOT / 'studies/serena080/expressions.json').read_text())
LABELS = '通常 微笑 笑顔 閉眼 真剣 怒り 驚き 悲しみ 苦痛'.split()
LEGEND = '　'.join(f'{i} {text}' for i, text in enumerate(LABELS))
assert len(PRESETS) == len(LABELS)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def preset_weights(name):
    channel = 'Blink' if name in ('Blink.L', 'Blink.R') else name
    return [p.get(channel, 0) for p in PRESETS]


def read_glb(data):
    n = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:n+20])
    binary = memoryview(data)[n+28:]
    images = set()
    for image in doc['images']:
        view = doc['bufferViews'][image['bufferView']]
        offset = view.get('byteOffset', 0)
        images.add(sha(binary[offset:offset + view['byteLength']]))
    return doc, images


def prepare_model(scene, rig, controls):
    """Keep source actions on muted tracks and wire sliders without baking poses."""
    rig.data.display_type = 'STICK'
    rig.hide_render = True
    for action in bpy.data.actions:
        action.use_fake_user = True
    if rig.animation_data:
        rig.animation_data.action = None
        for track in rig.animation_data.nla_tracks:
            track.mute = True
    for pose_bone in rig.pose.bones:
        pose_bone.matrix_basis.identity()

    rig['Expression'] = 0
    rig.id_properties_ui('Expression').update(min=0, max=len(PRESETS)-1, default=0, description=LEGEND)
    for name in controls:
        rig[name] = 0.0
        rig.id_properties_ui(name).update(min=min(preset_weights(name)), max=1., default=0.,
                                          description='Serena / ' + name)
    for shape in bpy.data.shape_keys:
        for key in list(shape.key_blocks)[1:]:
            weights = preset_weights(key.name)
            key.slider_min = min(weights)
            driver = key.driver_add('value').driver
            for variable, prop in [('bias', key.name), ('pose', 'Expression')]:
                var = driver.variables.new()
                var.name = variable
                var.type = 'SINGLE_PROP'
                var.targets[0].id = rig
                var.targets[0].data_path = '["' + prop + '"]'
            terms = ''.join(f'+({value})*(pose=={n})' for n, value in enumerate(weights) if value)
            driver.expression = f'min(1,max({min(weights)},bias{terms}))'

    groups = {}
    for name in ('01  Face', '02  Hair', '03  Aster', '04  Body'):
        groups[name[:2]] = bpy.data.collections.new(name)
        scene.collection.children.link(groups[name[:2]])
    for obj in list(scene.objects):
        # Ignore the importer's custom drawing shape for the bones.
        if obj.type != 'MESH' or obj.name not in meshes:
            continue
        if obj.name.startswith('Hair_'):
            group = '02'
        elif obj.name == 'Aster_Wings':
            group = '03'
        elif obj.parent_type == 'BONE':
            group = '01'
        else:
            group = '04'
        original = list(obj.users_collection)
        groups[group].objects.link(obj)
        for group in original:
            group.objects.unlink(obj)
        if obj.name.startswith('Twin'):
            obj.hide_set(True)
            obj.hide_render = True
    assert 'Serena • Head' in groups['01'].objects
    for image in bpy.data.images:
        if image.packed_file:
            image.filepath_raw = '//textures/' + bpy.path.clean_name(image.name) + '.png'
            for packed in image.packed_files:
                packed.filepath = image.filepath


def studio(scene):
    """Orthographic views use the same physical framing as the web study."""
    scene.view_settings.view_transform = 'Standard'
    scene.world = bpy.data.worlds.new('Ivory')
    scene.world.use_nodes = True
    sky = scene.world.node_tree.nodes['Background']
    sky.inputs['Color'].default_value = (1., .99, 1., 1)
    sky.inputs['Strength'].default_value = .83
    scene.render.engine = 'BLENDER_EEVEE_NEXT'
    scene.render.resolution_x = scene.render.resolution_y = 1200
    scene.render.resolution_percentage = 100
    scene.render.fps = 30
    scene.frame_start, scene.frame_end = 1, FRAMES
    room = bpy.data.collections.new('05  Orthographic')
    scene.collection.children.link(room)

    def add(name, data=None):
        obj = bpy.data.objects.new(name, data)
        room.objects.link(obj)
        obj.hide_set(True)
        return obj

    def camera(name, yaw, pitch=0, center=CENTER, size=APERTURE):
        cam = add(name, bpy.data.cameras.new(name))
        cam.data.type = 'ORTHO'
        cam.data.ortho_scale = size
        a, p = map(math.radians, (yaw, pitch))
        cam.location = center + Vector((math.sin(a)*math.cos(p), -math.cos(a)*math.cos(p), math.sin(p))) * 4
        cam.rotation_euler = (center - cam.location).to_track_quat('-Z', 'Y').to_euler()
        return cam

    # Simple-expression camera driver. The armature contains no new action.
    orbit = add('Orbit axis')
    orbit.driver_add('rotation_euler', 2).driver.expression = f'(frame-1)*2*pi/{FRAMES}'
    scene.camera = camera('00  Orbit', 0)
    scene.camera.parent = orbit
    for i, yaw in enumerate((0, -30, 30, -45, 45, -60, 60, -70, 70, -90, 90, 180), 1):
        camera(f'{i:02d}  Head {yaw:+}°', yaw)
    camera('13  Up 15°', 0, 15)
    camera('14  Down 15°', 0, -15)
    camera('15  Hair', 180, center=Vector((0, 0, 1.46)), size=.895)
    camera('16  Full', 0, center=Vector((0, 0, .92)), size=1.96)

    sun = add('Key', bpy.data.lights.new('Key', 'SUN'))
    sun.data.energy = .83
    sun.data.angle = .36
    sun.rotation_euler = Vector((.48, 1, -.84)).to_track_quat('-Z', 'Y').to_euler()
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type != 'VIEW_3D':
                continue
            v = area.spaces.active
            v.overlay.show_overlays = False
            v.shading.type = 'SOLID'
            v.shading.light = 'FLAT'
            v.shading.color_type = 'TEXTURE'
            v.region_3d.view_location = CENTER
            v.region_3d.view_rotation = scene.camera.rotation_euler.to_quaternion()
            v.region_3d.view_distance = .62
            v.region_3d.view_perspective = 'CAMERA'
    scene.frame_set(1)


def topology(mesh):
    """Measure the imported index topology. Never weld UV/normal seams."""
    bm = bmesh.new()
    bm.from_mesh(mesh)
    try:
        for point in bm.verts:
            point.tag = False
        islands = 0
        for point in bm.verts:
            if point.tag:
                continue
            islands += 1
            stack = [point]
            point.tag = True
            while stack:
                current = stack.pop()
                for edge in current.link_edges:
                    neighbor = edge.other_vert(current)
                    if not neighbor.tag:
                        neighbor.tag = True
                        stack.append(neighbor)
        return dict(vertices=len(bm.verts), triangles=len(bm.faces), islands=islands,
                    isolated=sum(not v.link_faces for v in bm.verts),
                    zeroArea=sum(f.calc_area() == 0 for f in bm.faces),
                    boundary=sum(e.is_boundary for e in bm.edges),
                    overShared=sum(len(e.link_faces) > 2 for e in bm.edges),
                    windingConflicts=sum(e.is_manifold and not e.is_contiguous for e in bm.edges))
    finally:
        bm.free()


def verify():
    """Reopen the actual output and test the driver graph, mesh and packed assets."""
    bpy.ops.wm.open_mainfile(filepath=str(OUTPUT))
    scene = bpy.context.scene
    rig = next(o for o in scene.objects if o.type == 'ARMATURE')
    assert {b.name for b in rig.data.bones} == bones
    assert len(bpy.data.actions) == len(doc['animations'])
    assert all(any(a.name.startswith(clip['name']) for a in bpy.data.actions) for clip in doc['animations'])
    images = [i for i in bpy.data.images if i.type == 'IMAGE']
    assert all(i.packed_file and min(i.size) > 0 for i in images)
    assert {sha(i.packed_file.data) for i in images} == textures
    assert set(controls) == {k.name for s in bpy.data.shape_keys for k in list(s.key_blocks)[1:]}

    sweep = {}
    for frame in (1, 61, 121, 181, 241):
        scene.frame_set(frame)
        position = scene.camera.matrix_world.translation
        theta = math.tau*(frame - 1)/FRAMES
        expected = CENTER + Vector((math.sin(theta)*4, -math.cos(theta)*4, 0))
        assert (position - expected).length < 1e-5
        sweep[frame] = [round(x, 5) for x in position]

    result = {}
    for name, source in meshes.items():
        obj = scene.objects[name]
        checks = topology(obj.data)
        expected = sum(doc['accessors'][p['indices']]['count']//3 for p in source['primitives'])
        assert checks['triangles'] == expected, (name, checks, expected)
        result[name] = checks

    # Check every authored preset, including the negative brow and lid values.
    for index in range(len(PRESETS)):
        rig['Expression'] = index
        rig.update_tag()
        scene.frame_set(index + 1)
        for shape in bpy.data.shape_keys:
            for key in list(shape.key_blocks)[1:]:
                expected = preset_weights(key.name)[index]
                assert abs(key.value - expected) < 1e-5, (index, key.name, key.value, expected)
    rig['Expression'] = 0
    driven = {}
    for i, name in enumerate(controls, 1):
        rig[name] = i / (len(controls)+1)
    rig.update_tag()
    scene.frame_set(2)
    for name in controls:
        samples = [s.key_blocks[name].value for s in bpy.data.shape_keys if name in s.key_blocks]
        assert samples and all(abs(x - rig[name]) < 1e-5 for x in samples), name
        driven[name] = len(samples)
    return dict(blender=bpy.app.version_string, source=MODEL.name, glbSHA256=sha(data),
                bytes=OUTPUT.stat().st_size, blendSHA256=sha(OUTPUT.read_bytes()), bones=len(bones),
                actions=sorted(a.name for a in bpy.data.actions), drivenParts=driven, packed=len(images),
                presets=LABELS, orbitSamples=sweep, topology=result)


data = MODEL.read_bytes()
doc, textures = read_glb(data)
meshes = {m['name']: m for m in doc['meshes']}
bones = {doc['nodes'][i]['name'] for i in doc['skins'][0]['joints']}
controls = sorted({k for m in meshes.values() for k in m.get('extras', {}).get('targetNames', [])})
assert len(bones) == 71 and len(controls) == 11

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = 'Serena • v0.8.0 A'
assert bpy.ops.import_scene.gltf(filepath=str(MODEL), import_pack_images=True, bone_heuristic='BLENDER',
                                 merge_vertices=False) == {'FINISHED'}
arm = next(o for o in scene.objects if o.type == 'ARMATURE')
prepare_model(scene, arm, controls)
studio(scene)
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active = arm
bpy.data.texts.new('READ ME  •  編集メモ').write(f"""セレナ v0.8.0  ／  A 精密3D

再生でカメラを1周します。30 fps、8秒。モデルは静止したままです。
シーンのカメラを 01〜14 にすると頭部を定点観察できます。15 は背面の髪、16 は全身です。
髪と飾りはコレクション 02 と 03 で別々に隠せます。顔のメッシュは 01 にあります。
表情は {arm.name} のオブジェクトのカスタムプロパティで動かします。
Expression で以下の表情を選べます。
{LEGEND}
各チャンネルの値で選択中の表情に補正を加えます。
{', '.join(controls)}
ボーンの確認にはオーバーレイを有効にしてください。既存アクションはミュートしています。
検証室の輪郭・陰影・B/C の投影と補正には Three.js ランタイムが必要です。原画は同梱していません。
""")
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT), compress=True)
record = verify()
REPORT.write_text(json.dumps(record, ensure_ascii=False, indent=2) + '\n')
print('Verified:', OUTPUT, record['bytes'], 'bytes.', REPORT)
