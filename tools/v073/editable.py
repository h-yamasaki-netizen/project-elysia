"""Blender 4.3, invoked from repository root. Preserve the GLB bind pose and actions."""
from pathlib import Path
import math
import hashlib
import json
import sys
import bpy
from mathutils import Vector, Euler

root=Path.cwd()
variant=sys.argv[sys.argv.index('--')+1]
assert variant in ('A','B')
path=root/f"assets/characters/v073/Serena073-{variant}-Master.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.name=f'Serena • 073 {variant}'
assert bpy.ops.import_scene.gltf(filepath=str(path),import_pack_images=True,bone_heuristic='BLENDER',merge_vertices=False)=={'FINISHED'}
arm=next(o for o in scene.objects if o.type=='ARMATURE')
arm.show_in_front=False
arm.hide_render=True
arm.data.display_type='STICK'
assert len(arm.data.bones)==71
for action in bpy.data.actions:
    action.use_fake_user=True
if arm.animation_data:
    arm.animation_data.action=None
    for track in arm.animation_data.nla_tracks:
        track.mute=True
for bone in arm.pose.bones:
    bone.matrix_basis.identity()
scene.frame_set(1)
# One slider on the armature for each morph name across all submeshes.
keys=sorted({k.name for shape in bpy.data.shape_keys for k in list(shape.key_blocks)[1:]})
assert len(keys)==11
for name in keys:
    arm[name]=0.
    arm.id_properties_ui(name).update(min=0., max=1.,default=0.,description='Serena / '+name)
for shape in bpy.data.shape_keys:
    for k in list(shape.key_blocks)[1:]:
        driver=k.driver_add('value').driver
        driver.type='SUM'
        var=driver.variables.new()
        var.name='expression'
        var.type='SINGLE_PROP'
        var.targets[0].id=arm
        var.targets[0].data_path='["'+k.name+'"]'

# Neutral lighting for inspection. Keep the vanilla glTF materials editable.
scene.view_settings.view_transform='Standard'
world=bpy.data.worlds.new('Soft ivory')
world.use_nodes=True
world.node_tree.nodes['Background'].inputs['Color'].default_value=(.936,.912,.965,1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value=.81
scene.world=world
scene.render.engine='BLENDER_EEVEE_NEXT'
scene.render.resolution_x=1200
scene.render.resolution_y=1200
scene.render.resolution_percentage=100
studio=bpy.data.collections.new("Studio  •  Orthographic")
scene.collection.children.link(studio)
def camera(name,deg,target,size):
    pos=Vector(target)
    a=math.radians(deg)
    cam=bpy.data.cameras.new(name)
    cam.type='ORTHO'
    cam.ortho_scale=size
    ob=bpy.data.objects.new(name,cam)
    studio.objects.link(ob)
    ob.location=pos+Vector((math.sin(a),-math.cos(a),0))*4
    ob.rotation_euler=(pos-ob.location).to_track_quat('-Z','Y').to_euler()
    ob.hide_set(True)
    return ob
scene.camera=camera("01  •  Body",0,(0,0,.936),2.02)
for i,angle in enumerate([0,-30,45,90],2):
    camera(f"{i:02d}  •  Head {angle}°",angle,(0,0,1.702),.415)
camera("06  •  Hair",180,(0,0,1.46),.895)
sun=bpy.data.lights.new('Key','SUN')
sun.energy=.83
sun.angle=.36
lamp=bpy.data.objects.new('Key',sun)
studio.objects.link(lamp)
lamp.rotation_euler=Vector((.48,1,-.84)).to_track_quat('-Z','Y').to_euler()
lamp.hide_set(True)
for o in scene.objects:
    if o.name.startswith('Twin'):
        o.hide_set(True)
        o.hide_render=True
for path in sorted((root/'docs/references/serena').glob('0[1-6]*.webp')):
    im=bpy.data.images.load(str(path))
    im.name="Sheet "+path.stem
    im.pack()
    im.use_fake_user=True
for im in bpy.data.images:
    if im.packed_file:
        im.filepath_raw="//references/"+bpy.path.clean_name(im.name)+('.webp' if im.name.startswith('Sheet ') else '.png')
        for packed in im.packed_files:
            packed.filepath=im.filepath
bpy.context.view_layer.objects.active=arm
bpy.ops.object.select_all(action='DESELECT')
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            sp=area.spaces.active
            sp.overlay.show_overlays=False
            sp.shading.type='SOLID'
            sp.shading.light='FLAT'
            sp.shading.color_type='TEXTURE'
            sp.shading.background_type='VIEWPORT'
            sp.shading.background_color=(.75,.72,.80)
            r=sp.region_3d
            r.view_location=Vector((0,0,.94))
            r.view_rotation=Euler((math.pi/2,0,0)).to_quaternion()
            r.view_distance=2.7
            r.view_perspective='ORTHO'
note=bpy.data.texts.new("READ ME  •  編集メモ")
note.write(f"""セレナ v0.7.3  {variant} / Master
このファイルは修正用です。Master GLBの書き出し結果から復元した3Dモデル、骨、表情と原画を含みます。
セレナのアーマチュア Serena071 を選択し、オブジェクトのカスタムプロパティで表情を動かせます。
初期表示はバインド姿勢です。オーバーレイを有効にすると骨を確認できます。Twinの小物は非表示にしています。
アクションは Grip、Relax、run、strike01。6枚の設計画は画像エディターの Sheet から参照できます。
ゲーム用の陰影、輪郭、揺れ、ポーズ調整は WebGL 側の処理です。仕上がりは比較室の同じ版でご確認ください。
""")
bpy.context.view_layer.update()
output=root/f"Serena-{variant}-Master.blend"
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(output),compress=True)
bpy.ops.wm.open_mainfile(filepath=str(output))
arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
assert len(arm.data.bones)==71
assert len(bpy.data.actions)==4
assert all(im.packed_file for im in bpy.data.images if im.type=='IMAGE')
assert all(min(im.size)>0 for im in bpy.data.images if im.type=="IMAGE")
arm['Smile']=.75
arm.update_tag()
bpy.context.scene.frame_set(3)
samples=[s.key_blocks['Smile'].value for s in bpy.data.shape_keys if 'Smile' in s.key_blocks]
assert samples and all(abs(x-.75)<1e-5 for x in samples), samples
asset=json.loads((root/'docs/v073/assets.json').read_text())
record=next(m for m in asset if m['file'].endswith(f'{variant}-Master.glb'))
checks={hashlib.sha256(im.packed_file.data).hexdigest() for im in bpy.data.images if im.packed_file}
assert all(m['sha256'] in checks for m in record['images'])
print("CHECK OK",variant,output.stat().st_size,keys,len(bpy.data.images))
