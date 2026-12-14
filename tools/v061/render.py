"""Render the editable .blend in Cycles CPU. Use the stored cameras and native shaders."""

import bpy, os
from pathlib import Path

sc = bpy.context.scene
out = Path(os.getenv("DEST", "docs/v061/blender")).resolve()
out.mkdir(exist_ok=True, parents=True)
sc.render.resolution_x = sc.render.resolution_y = int(os.environ.get("RES", "900"))
sc.cycles.samples = int(os.getenv("SAMPLES", "64"))
sc.cycles.use_denoising = os.getenv("DENOISE", "0") == "1"
sc.cycles.max_bounces = 2
for label in os.getenv("VIEWS", "front,three,side,back").split(","):
    shot = label.split("_")
    angle = dict(front=0, three=45, side=90, back=180)[shot[0]]
    sc.camera = bpy.data.objects["Study " + str(angle)]
    expression = shot[1] if len(shot) > 1 else "Neutral"
    controls = sc.objects["Face Controls"]
    for name in controls.keys():
        controls[name] = float(name.startswith(expression))
    controls.update_tag()
    bpy.context.view_layer.update()
    if expression != "Neutral":
        assert any(
            k.value > 0.99
            for o in sc.objects
            if o.type == "MESH" and o.data.shape_keys
            for k in o.data.shape_keys.key_blocks[1:]
            if k.name.startswith(expression)
        )
    sc.render.filepath = str(out / (label + ".png"))
    bpy.ops.render.render(write_still=True)
