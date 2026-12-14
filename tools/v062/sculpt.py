"""Two small non-destructive sculpt passes on the actual v0.6.1 blend.

The displacement is defined in face space. There is no view parameter.
Every shape key and its basis receive the same deformation.
"""

from pathlib import Path
import sys, math, hashlib, json
import numpy as np
import bpy

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / "tools/v061"))
# Import before opening the saved mesh. Legacy atelier sets up a clean scene.
from atelier import skin_map, iris_map, rgb, over, ramp, srgb

folder = root / "assets/characters/v062"
folder.mkdir(exist_ok=True)
source = root / "assets/characters/v061/SerenaHead.blend"
assert (
    hashlib.sha256(source.read_bytes()).hexdigest()
    == json.loads((root / "docs/v061/measurements.json").read_text())["files"][
        source.name
    ]["sha256"]
)
unit = 0.23 / 279
survey = json.loads((root / "docs/v062/survey.json").read_text())
front = survey["views"]["front"]
profile = survey["views"]["profile"]
ratio = survey["height"] / 279
eye_dx = front["spacing"] / ratio / 2 - 47.96
target_z = (profile["origin"] - profile["irises"][0][0]) / ratio
recess = 92.92 - target_z


def bell(x, w):
    return np.exp(-np.square(x / w))


def displace(p, name, relief):
    x, y, z = p[:, 0].copy(), p[:, 1].copy(), p[:, 2].copy()
    u = np.abs(x)
    sign = np.sign(x)
    # Full silhouette: soften the jaw and widen the very narrow taper.
    width = (
        1.37 * bell(y - 189, 20)
        - 1.8 * bell(y - 242, 23)
        + 1.36 * bell(y - 300, 19)
        + 1.92 * bell(y - 360, 28)
        + 1.14 * bell(y - 397, 29)
        + 2.99 * bell(y - 435, 20)
    )
    edgeWeight = ramp(29, 77, u)
    jaw = ramp(384, 420, y)
    width *= (1 - jaw) * edgeWeight + jaw * np.tanh(
        u / (3.36 + 0.32 * np.maximum(0, 437 - y))
    )
    width *= ramp(170, 177, y) * ramp(449, 445, y)
    xx = x + sign * width * (1 - 0.13 * relief)
    yy = y.copy()
    zz = z.copy()
    # Round the upper skull, preserve its height and the hairline axis.
    zz -= (
        (2.22 * ramp(-25, -96, z) + 1.38 * ramp(24, 86, z))
        * bell(y - 211, 38)
        * ramp(170, 189, y)
    )
    if name.startswith("Pinna"):
        # The helix sits a little closer to the temple in the drawing.
        xx = x - sign * (1.15 + 0.45 * relief)
        zz += 1.25
        yy += 1.47
        return np.c_[xx, yy, zz]
    mask = ramp(15, 48, z)
    nose = bell(x, 18)
    zz += mask * bell(u - 84, 16) * bell(y - 345, 57) * 2.4
    zz += mask * (
        1.41 * bell(y - 381, 93) + 0.94 * bell(y - 309, 30) + 0.68 * bell(y - 434, 14)
    )
    # Move the orbit as one pocket, including the sclera, iris, lashes and socket.
    # A follows the profile. B eases that setback slightly to keep the far eye clear.
    orbit = ramp(0, 32, u) * ramp(94, 62, u)
    pocket = (0.39 + 0.61 * bell(u - 48, 32)) * orbit
    band = np.exp(-(((y - 326.5) / 34.5) ** 2))
    zz -= mask * (recess + 0.86 - 3.1 * relief) * pocket * band
    zz -= mask * (1.32 - 0.38 * relief) * bell(u - 45, 28) * bell(y - 354, 25)
    # Fair the bridge / alar transition, keeping a defined tip in silhouette.
    zz += mask * (
        0.94 * bell(x, 14) * bell(y - 356, 26)
        + 0.98 * bell(x, 3.3) * bell(y - 393, 6.2)
        - 1.27 * bell(u - 10, 6) * bell(y - 377, 5.3)
        + 1.22 * bell(u - 5.8, 4.1) * bell(y - 382, 3.35)
        - 0.65 * bell(x, 15) * bell(y - 381, 5)
        - 0.83 * bell(u - 2, 9) * bell(y - 367.9, 4)
        + 0.85 * bell(x, 12) * bell(y - 382, 9)
        - 0.84 * bell(x, 14) * bell(y - 433, 7.5)
    )
    # Restore a thin highlight on top and a more level, slightly narrower lid.
    gaze = mask * ramp(10, 23, u) * ramp(90, 69, u) * np.exp(-(((y - 327) / 22) ** 4))
    xx += (
        sign * gaze * (eye_dx - 0.19 + 0.45 * bell(u - 24, 9) - 2.55 * bell(u - 74, 10))
    )
    yy += gaze * (
        0.41
        + 0.49 * bell(u - 49, 20)
        + (1.54 - 0.66 * relief) * bell(y - 317, 8.8) * bell(u - 46, 25)
        - 0.52 * bell(y - 339, 5.7) * bell(u - 47, 15)
    )
    # Bring the outer brow down at the tail, with a softer peak.
    yy += (
        mask
        * orbit
        * bell(y - 300, 12)
        * (1.46 * bell(u - 40, 27) - 1.14 * bell(u - 75, 16))
    )
    # Preserve the anatomical width of the commissures as the jaw changes.
    lip = mask * bell(x, 26) * bell(y - 403, 14)
    xx += -1.88 * np.tanh(x / 14) * lip
    yy += lip * (0.28 - 0.32 * ramp(11, 19, u))
    zz -= mask * (3.70 - 0.66 * relief) * bell(u - 22, 11) * bell(y - 403, 13)
    zz += lip * (0.33 * bell(y - 402.8, 3.6) - 0.39 * bell(y - 407, 3.7))
    zz -= relief * 0.83 * nose * mask * bell(y - 371, 18)
    # Scale the physical reflection islands about their own centres.
    if name.startswith("Reflections"):
        start = 0
        for size, scale in [
            (41, 0.74),
            (41, 0.81),
            (81, 0.71),
            (81, 0.66),
            (81, 0.79),
            (41, 0.83),
        ]:
            s = slice(start, start + size)
            for v in (xx, yy, zz):
                v[s] = v[start] + scale * (v[s] - v[start])
            start += size
        assert start == len(p)
    if name.startswith("Brows"):
        yy += 0.50 * bell(u - 32, 21) + 0.57 * bell(u - 73, 13)
        zz += 0.42 * bell(u - 73, 17)
    if name.startswith("Upper lid"):
        # 65 columns x 5 rows in the first ribbon.
        row = np.repeat(np.linspace(0, 1, 5), 65)
        t = np.tile(np.linspace(0, 1, 65), 5)
        yy[:325] -= 1.19 * row * np.sin(np.pi * t) ** 0.72
        zz[:325] += 0.26 * row
    if name.startswith("Lashes"):
        # Thicker roots and a gentle outward sweep, tips stay thin.
        for start in range(0, len(xx), 64):
            s = slice(start, start + 64)
            t = np.tile(np.linspace(0, 1, 16), 4)
            v = np.repeat(np.linspace(-1, 1, 4), 16)
            xx[s] += np.sign(xx[s]) * (0.48 * t + v * 0.38 * (1 - t) ** 1.6)
            yy[s] += 0.40 * t + v * 0.49 * (1 - t) ** 1.8
            zz[s] += 1.27 * t
    return np.c_[xx, yy, zz]


def retouch(name, u, v):
    if name == "Porcelain":
        x = np.abs(u - 0.5) * 256
        y = 150 + (1 - v) * 320
        c = skin_map(u, v)
        c = over(c, "ffece0", 0.52 * bell(x - 50, 39) * bell(y - 357, 21))
        c = over(c, "ffe8db", 0.66 * bell(x, 14) * bell(y - 378, 11))
        c = over(c, "bf8170", 0.49 * bell(x, 0.76) * bell(y - 376, 4.15))
        c = over(c, "ad735f", 0.22 * bell(x, 0.74) * bell(y - 356, 7.1))
        c = over(c, "f8bea5", 0.18 * bell(x - 40, 29) * bell(y - 317, 10))
        return over(c, "ffece1", 0.45 * bell(x, 21) * bell(y - 402, 3.9))
    # The upper third is shaded. The iris has a dark rim, radial fibres, and
    # a warmer reflected lobe in the lower crescent, as in sheet 04.
    x = (u - 0.5) * 2
    y = (v - 0.5) * 2
    r = np.hypot(x, y)
    col = iris_map(u, v)
    col = over(col, "44648b", 0.24 * ramp(-0.28, 0.65, y))
    col = over(col, "7572a5", 0.41 * bell(x, 0.26) * bell(y + 0.12, 0.30))
    col = over(col, "a2e4e6", 0.32 * ramp(-0.08, -0.71, y) * ramp(0.99, 0.74, r))
    col = over(col, "fff2c8", 0.58 * bell(x, 0.35) * bell(y + 0.72, 0.14))
    col = over(col, "222041", 0.85 * ramp(0.875, 1, r))
    return col


def bake():
    for name in ["Porcelain", "Lagoon"]:
        tex = next(
            n for n in bpy.data.materials[name].node_tree.nodes if n.type == "TEX_IMAGE"
        )
        old = tex.image
        w, h = old.size
        v, u = np.mgrid[:h, :w]
        arr = np.ones((h, w, 4), np.float32)
        arr[:, :, :3] = np.clip(retouch(name, u / (w - 1), v / (h - 1)), 0, 1)
        img = bpy.data.images.new(name + " • 062", w, h, alpha=False)
        img.pixels.foreach_set(arr.ravel())
        img.pack()
        tex.image = img
        if not old.users:
            bpy.data.images.remove(old)
    for name, color in {
        "Aubergine": "442532",
        "Amethyst": "a186b0",
        "Filament": "d4bbd7",
        "Vermilion": "854546",
        "Prism": "78e2f4",
        "Catchlight": "e8f8ff",
        "Sepia": "864e46",
    }.items():
        mat = bpy.data.materials[name]
        value = (*srgb(rgb(color)), 1)
        mat.diffuse_color = value
        mat.node_tree.nodes["Principled BSDF"].inputs[
            "Base Color"
        ].default_value = value


def edit(obj, relief):
    count = len(obj.data.vertices)

    def deform(vertices):
        v = np.empty(count * 3, dtype=np.float32)
        vertices.foreach_get("co", v)
        v = v.reshape(-1, 3).astype(float) / unit
        p = displace(np.c_[v[:, 0], 309.5 - v[:, 2], -v[:, 1]], obj.name, relief)
        q = np.c_[p[:, 0], -p[:, 2], 309.5 - p[:, 1]] * unit
        assert np.all(np.isfinite(q))
        vertices.foreach_set("co", q.astype("f").ravel())

    if obj.data.shape_keys:
        for key in obj.data.shape_keys.key_blocks:
            deform(key.data)
    deform(obj.data.vertices)
    obj.data.update()


def prepare(label):
    bpy.ops.wm.open_mainfile(filepath=str(source))
    sc = bpy.context.scene
    bpy.context.preferences.filepaths.save_version = 0
    objs = [o for o in sc.objects if o.type == "MESH"]
    for o in objs:
        edit(o, float(label == "B"))
    bake()
    base = sc.objects["Study 0"]
    cam = base.copy()
    cam.data = base.data.copy()
    cam.data.name = cam.name = "Study 30"
    base.users_collection[0].objects.link(cam)
    cam.location = (0.5, -math.sqrt(0.75), 0)
    cam.rotation_euler = (-cam.location).to_track_quat("-Z", "Y").to_euler()
    bpy.context.view_layer.update()
    name = str(folder / ("Serena-" + label))
    bpy.ops.wm.save_as_mainfile(filepath=name + ".blend", compress=True)
    # Export with plain relative morphs. Driver links stay in the saved .blend.
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
        if o.data.shape_keys:
            o.data.shape_keys.animation_data_clear()
    bpy.context.view_layer.objects.active = sc.objects["Serena • Head"]
    bpy.ops.export_scene.gltf(
        filepath=name + ".glb",
        export_format="GLB",
        export_yup=True,
        use_selection=True,
        export_morph=True,
        export_morph_normal=True,
        export_animations=False,
        export_attributes=True,
    )
    print("SAVED", label, len(objs))


for label in ("A", "B"):
    prepare(label)
