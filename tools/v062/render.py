"""Fixed, independent Cycles reference renders. No overlay or retouching."""

from pathlib import Path
import math, os, bpy

root = Path(__file__).resolve().parents[2]
out = Path(os.getenv("OUTPUT", root / "docs/v062/cycles")).resolve()
out.mkdir(exist_ok=True, parents=True)
for name in os.getenv("EDITS", "061,A,B").split(","):
    path = "v061/SerenaHead" if name == "061" else "v062/Serena-" + name
    bpy.ops.wm.open_mainfile(
        filepath=str(root / "assets/characters" / (path + ".blend"))
    )
    sc = bpy.context.scene
    sc.render.resolution_x = sc.render.resolution_y = int(os.getenv("RES", 672))
    sc.cycles.samples = int(os.getenv("SAMPLES", 20))
    sc.render.resolution_percentage = 100
    sc.cycles.use_denoising = False
    sc.cycles.max_bounces = 2
    cam = sc.objects["Study 0"]
    sc.camera = cam
    cam.data.ortho_scale = 0.23 * 404 / 334
    for deg in os.getenv("ANGLES", "0,30,45,90").split(","):
        angle = math.radians(int(deg))
        cam.location = (math.sin(angle), -math.cos(angle), 0)
        cam.rotation_euler = (-cam.location).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = str(out / f"{name}-{deg}.png")
        bpy.ops.render.render(write_still=True)
