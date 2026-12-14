"""Reopen saved editable files and verify the approved mesh, drivers and rig."""

from pathlib import Path
import os, sys

sys.path.insert(0, os.getcwd() + "/tools/v071")
from build import *

scene = bpy.context.scene
refs = json.loads((ROOT / "docs/v062/references.json").read_text())["images"]
for item in refs:
    f = ROOT / item["path"]
    im = bpy.data.images.load(str(f))
    assert list(im.size) == [1536, 864] and sha(f) == item["sha256"]
    print("reference", item["sheet"], list(im.size))
bpy.ops.wm.open_mainfile(filepath=str(OUT.parent / "v063/Serena-C.blend"))
original = {o.name: digest(o) for o in bpy.context.scene.objects if o.type == "MESH"}
report = {"sources": [r["sha256"] for r in refs], "base": SOURCE}
for key in ["Master", "Game"]:
    f = OUT / ("Serena071-" + key + ".blend")
    bpy.ops.wm.open_mainfile(filepath=str(f))
    scene = bpy.context.scene
    assert original == json.loads((DOC / ("locked-" + key + ".json")).read_text())
    rig = scene.objects["Serena071"]
    head = scene.objects["Serena • Head"]
    face = scene.objects["Face Controls"]
    for n, value in original.items():
        ob = scene.objects[n]
        assert digest(ob) == value and ob.parent_bone == "head"
        assert (ob.matrix_world.translation - V(b((0, Y, 0)))).length < 0.00001
    for name in face.keys():
        face[name] = 0.75
        face.update_tag()
        bpy.context.view_layer.update()
        driven = [
            k
            for n in original
            if (data := scene.objects[n].data).shape_keys
            for k in data.shape_keys.key_blocks[1:]
            if k.value > 0.001
        ]
        assert driven and all(
            k.name == name and abs(k.value - 0.75) < 0.0001 for k in driven
        )
        face[name] = 0
    assert len(face.keys()) == 11
    motions = sorted(a.name for a in bpy.data.actions)
    assert set(("strike01", "run")) <= set(motions)
    groups = {}
    for ob in scene.objects:
        if ob.type != "MESH" or ob.name in original:
            continue
        assert ob.modifiers[0].object == rig
        assert ob.data.uv_layers.active
        count = 0
        for v in ob.data.vertices:
            assert 1 <= len(v.groups) <= 4
            assert abs(sum(w.weight for w in v.groups) - 1) < 1e-5
            count += len(v.groups) > 1
        groups[ob.name] = dict(vertices=len(ob.data.vertices), multiJoint=count)
    report[key] = dict(
        sha=sha(f),
        bytes=f.stat().st_size,
        matchingFaceParts=len(original),
        morphs=sorted(face.keys()),
        joints=len(rig.data.bones),
        actions=motions,
        geometry=groups,
    )
    print(key, len(original), len(rig.data.bones), motions)
(DOC / "editable.json").write_text(json.dumps(report, indent=2) + "\n")
