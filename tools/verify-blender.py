"""Offline Blender smoke test. Run with --background --factory-startup --python."""
import bpy
import addon_utils
import tempfile
import os
import json
import struct

print("Blender", bpy.app.version_string)
print("MCP add-ons visible", [m.__name__ for m in addon_utils.modules() if 'mcp' in m.__name__.lower()])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.object.armature_add()
rig = bpy.context.object
rig.name = "RetargetCheck"
bone = rig.pose.bones[0]
bone.name = "hips"
for frame, roll in [(1,0), (5,-0.22), (9,0.16), (22,0)]:
    bone.rotation_mode = 'XYZ'
    bone.rotation_euler[2] = roll
    bone.keyframe_insert('rotation_euler', frame=frame)
bpy.context.scene.frame_end=22
with tempfile.TemporaryDirectory() as dest:
    path=os.path.join(dest,'test.glb')
    bpy.ops.export_scene.gltf(filepath=path,export_format='GLB',export_animations=True,export_force_sampling=True)
    with open(path, 'rb') as f:
        assert f.read(4) == b'glTF'
        f.seek(12)
        length,kind=struct.unpack('<II',f.read(8))
        data=json.loads(f.read(length))
    assert any(c["target"]["path"]=="rotation" for a in data["animations"] for c in a["channels"])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    print("GLB roundtrip",os.path.getsize(path),"bytes",len(data["animations"]),"clips",len(bpy.data.actions),"actions")
    assert bpy.data.actions
