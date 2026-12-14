"""Offline bespoke character workshop. Run from repo root with Blender 4.3.2 -b -P.
Design coordinates are Y-up, looking along +Z. No input geometry or motion files.
"""

import bpy, os, sys, math, json, struct
from math import sin, cos, pi, sqrt, atan2, acos, exp
from mathutils import Vector as V, Euler
from pathlib import Path
import numpy as np

root = Path.cwd()
sys.path.insert(0, str(root / "tools/model"))
folder = root / "assets/characters"
db = root / "docs/v06"


def b(p):
    return (p[0], -p[2], p[1])


def sat(v):
    return max(0, min(1, v))


def mix(a, b, t):
    return a + (b - a) * t


def smooth(a, b, x):
    t = sat((x - a) / (b - a))
    return t * t * (3 - 2 * t)


def grad(points, t):
    for a, c in zip(points, points[1:]):
        if t <= c[0]:
            return [
                mix(x, y, sat((t - a[0]) / (c[0] - a[0]))) for x, y in zip(a[1:], c[1:])
            ]
    return list(points[-1][1:])


def spline(pts, t):
    d = sat(t) * (len(pts) - 1)
    i = int(min(len(pts) - 2, d))
    u = d - i
    return [
        mix(v, w, u * u * (3 - 2 * u))
        + 0.5 * u * (1 - u) * ((1 - u) * (w - a) - u * (e - v))
        for a, v, w, e in zip(
            pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
        )
    ]


# One packed UV atlas per character. Color bands have inset gutters and are
# sampled in local patch coordinates so hair glints follow individual locks.
palette = [
    "ffebdf",
    "ffe2da",
    "c5b7f4",
    "a491dc",
    "e2d8ff",
    "232041",
    "342352",
    "20162d",
    "292346",
    "243377",
    "4d58b0",
    "1b1936",
    "ffd497",
    "e29d50",
    "fffbf1",
    "08a0ec",
    "e9faff",
    "5ce7ff",
    "8d463e",
    "ffffff",
    "cc9be3",
    "4d3359",
    "35304e",
    "bc7b64",
    "302745",
    "453653",
    "ffeacb",
    "fa1759",
    "a50445",
    "ffb541",
    "19122c",
    "87648a",
]
(
    skin,
    blush,
    hair,
    lilac,
    pearl,
    feather,
    purple,
    lash,
    navy,
    indigo,
    blue,
    boot,
    gold,
    bronze,
    white,
    gem,
    sclera,
    ice,
    lip,
    iris,
    brow,
    line,
    sock,
    rouge,
    fur,
    mane,
    cream,
    ruby,
    red,
    amber,
    ink,
    violet,
) = range(32)


def paint(name):
    n = 128
    Y, X = np.mgrid[0:n, 0:n] / (n - 1)
    t = np.empty((4 * n, 8 * n, 4), "f")
    t[:, :, 3] = 1
    for i, code in enumerate(palette):
        rgb = np.array([int(code[j : j + 2], 16) / 255 for j in [0, 2, 4]])
        v = rgb * (0.92 + 0.08 * Y[:, :, None])
        if i in (hair, lilac, pearl, feather):
            r = (
                0.73
                + 0.27 * np.sin(pi * X) ** 0.5
                + 0.067 * np.cos(29 * X + 0.64 * np.sin(Y * 7)) ** 5
            )
            r += 0.125 * np.exp(-(((Y - 0.29 - 0.035 * np.sin(X * 9)) / 0.052) ** 2))
            v = r[:, :, None] * rgb
        if i in (indigo, blue, navy, boot, white):
            v *= (
                0.94 + 0.06 * np.sin(2 * pi * X) ** 2 + 0.05 * np.cos(X * 36 + Y * 3)
            )[:, :, None]
        if i in (gold, bronze, ice, gem, amber, ruby):
            v *= (0.82 + 0.17 * np.cos(17 * X + 4 * Y) + 0.32 * Y)[:, :, None]
        if i == sclera:
            v *= 1 - 0.28 * smoothbin(0.52, 0.8, Y)[:, :, None] * np.array(
                [1.2, 1, 0.75]
            )
        if i == iris:
            # UVs of the eyelid interpolate from the inner corner to the outer corner
            x = (X - 0.479) * 3.09
            y = (Y - 0.56) * 1.37 + 0.07 * x
            r = np.hypot(x, y)
            a = np.arctan2(x, y)
            v = np.ones((n, n, 3)) * [1, 0.985, 0.995] - smoothbin(0.55, 0.91, Y)[
                :, :, None
            ] * [0.28, 0.31, 0.27]
            core = np.ones_like(v) * [0.05, 0.045, 0.17] + (
                np.clip(0.72 - y, 0, 1)
                * (0.66 + 0.1 * np.sin(a * 28) + 0.09 * np.sin(a * 43))
            )[:, :, None] * [0.034, 0.84, 1.04]
            core += np.exp(-(((r - 0.52) / 0.063) ** 2))[:, :, None] * [
                0.22,
                0.25,
                0.34,
            ]
            core += np.exp(-(((y + 0.48) / 0.23) ** 2))[:, :, None] * [0.08, 0.27, 0.22]
            core *= 1 - 0.85 * smoothbin(0.656, 0.753, r)[:, :, None]
            core *= smoothbin(0.22, 0.315, np.hypot(x * 1.23, y - 0.067))[:, :, None]
            v = np.where((r < 0.75)[:, :, None], core, v)
            for u, w, d in [
                (-0.265, 0.292, 0.143),
                (-0.46, 0.18, 0.064),
                (0.355, -0.355, 0.071),
            ]:
                v[np.hypot(x - u, y - w) < d] = [1, 1, 1]
            v[(abs(x) * 1.76 + abs(y + 0.07)) < 0.143] = [0.7, 1, 1]
        if i == skin:
            v = rgb * (1 - 0.06 * Y[:, :, None])
        t[i // 8 * n : (i // 8 + 1) * n, i % 8 * n : (i % 8 + 1) * n, :3] = v.clip(0, 1)
    im = bpy.data.images.new(name, 8 * n, 4 * n, alpha=False)
    im.pixels.foreach_set(t.flatten())
    im.pack()
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    bsdf = tree.nodes.get("Principled BSDF")
    tex = tree.nodes.new("ShaderNodeTexImage")
    tex.image = im
    tree.links.new(tex.outputs[0], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.7
    return mat


def smoothbin(a, b, v):
    k = np.clip((v - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def begin(name, bones, refs):
    global rig, material, model, sc
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.fps = 30
    model = name
    for ref in refs:
        im = bpy.data.images.load(str(db / "design" / f"{ref}.png"))
        im.pack()
        obj = bpy.data.objects.new("Blueprint_" + ref, None)
        sc.collection.objects.link(obj)
        obj.empty_display_type = "IMAGE"
        obj.data = im
        obj.empty_display_size = 3.23
        obj.location = ((refs.index(ref)) * 3.5, 1, 0.76)
        obj.rotation_euler = (pi / 2, 0, 0)
        obj.hide_render = True
        obj.color[3] = 0.48
        obj.empty_image_depth = "BACK"
        obj.hide_set(True)
        print("design", ref, list(im.size))
    material = paint(name + "_Loom")
    rig = bpy.data.objects.new(name, bpy.data.armatures.new(name + "_rig"))
    sc.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    for key, (parent, point, length) in bones.items():
        joint = rig.data.edit_bones.new(key)
        joint.head = b(point)
        joint.tail = V(joint.head) + V((0, 0, length))
        joint.align_roll((0, -1, 0))
        if parent:
            joint.parent = rig.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    rig.data.display_type = "STICK"


def init(cheap):
    global lo, points, faces, uv, weights, morphs, flat
    lo = cheap
    points = []
    faces = []
    uv = []
    weights = []
    morphs = {}
    flat = set()


def finish(tag):
    mesh = bpy.data.meshes.new(tag)
    mesh.from_pydata(points, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(("L_" if lo else "H_") + tag, mesh)
    sc.collection.objects.link(obj)
    obj.parent = rig
    obj.data.materials.append(material)
    layer = mesh.uv_layers.new()
    for poly in mesh.polygons:
        poly.use_smooth = poly.index not in flat
        for j in poly.loop_indices:
            layer.data[j].uv = uv[mesh.loops[j].vertex_index]
    groups = {
        bone.name: obj.vertex_groups.new(name=bone.name) for bone in rig.data.bones
    }
    for i, w in enumerate(weights):
        if isinstance(w, str):
            groups[w].add([i], 1, "REPLACE")
        else:
            for key, v in w.items():
                if v > 0:
                    groups[key].add([i], v, "REPLACE")
    mod = obj.modifiers.new("Skin", "ARMATURE")
    mod.object = rig
    if morphs:
        obj.shape_key_add(name="Basis")
        for key, changes in morphs.items():
            shape = obj.shape_key_add(name=key)
            for index, target in changes.items():
                shape.data[index].co = b(target)
    print(
        obj.name, len(points), "vertices", sum(len(f) - 2 for f in faces), "triangles"
    )
    return obj


def grid(n, m, func, mat, bind, flip=False, hard=False, shape=None):
    start = len(points)
    for j in range(m + 1):
        v = j / m
        for i in range(n + 1):
            u = i / n
            p = func(u, v)
            idx = len(points)
            if shape:
                for key, tar in shape(p, u, v).items():
                    morphs.setdefault(key, {})[idx] = tar
            points.append(b(p))
            weights.append(bind(p, u, v) if callable(bind) else bind)
            color = mat(u, v) if callable(mat) else mat
            uv.append(
                (
                    (color % 8 + 0.024 + 0.952 * u) / 8,
                    (color // 8 + 0.024 + 0.952 * v) / 4,
                )
            )
            if i and j:
                if hard:
                    flat.add(len(faces))
                f = (idx - n - 2, idx - n - 1, idx, idx - 1)
                faces.append(f[::-1] if flip else f)


def size(n):
    return max(4, round(n * 0.54)) if lo else n


def band(rows, mat, bone, n=24, modifier=None, hard=False, axis=1):
    # Rows: altitude, x radius, depth, center z, center x
    def surface(u, v):
        y, rx, rz, z, x = rows[round(v * (len(rows) - 1))]
        a = 2 * pi * u
        p = (x + rx * sin(a), y, z + rz * cos(a))
        if modifier:
            p = modifier(*p, a, v)
        return [(p[1], p[2], p[0]), p, (p[0], -p[2], p[1])][axis]

    grid(size(n), len(rows) - 1, surface, mat, bone, hard=hard)


def strand(
    path, mat, bone, normal=(0, 0, 1), sides=9, steps=13, hard=False, facets=False
):
    # Catmull-Rom spine with elliptical or diamond sections; width and depth authored per knot.
    n = size(sides) if not hard else sides
    rows = []
    norm = V(normal)
    for j in range(size(steps) + 1):
        t = j / size(steps)
        c = spline(path, t)
        direction = (
            V(spline(path, t + 0.001)[:3]) - V(spline(path, t - 0.001)[:3])
        ).normalized()
        side = direction.cross(norm).normalized()
        up = side.cross(direction).normalized()
        rows.append((V(c[:3]), side, up, max(0.00008, c[3]), max(0.00008, c[4])))

    def loc(u, v):
        p, w, d, a, b = rows[round(v * (len(rows) - 1))]
        return p + w * (a * sin(u * 2 * pi)) + d * (b * cos(u * 2 * pi))

    grid(n, len(rows) - 1, loc, mat, bone, hard=hard or facets)


def trim(path, color, bind, r=0.002):
    d = V(path[-1]) - V(path[0])
    q = (0, 0, 1) if abs(d.normalized().z) < 0.9 else (1, 0, 0)
    strand([tuple(p) + (r, r) for p in path], color, bind, q, 4, len(path) * 2, True)


def star(x, y, z, w, h, bind, color=gem):
    for k, (scale, level, tone) in enumerate([(1, 0, gold), (0.71, 0.004, color)]):

        def point(u, v):
            a = 2 * pi * u
            f = 1 if round(u * 8) % 2 == 0 else 0.408
            return (
                x + w * scale * v * f * sin(a),
                y + h * scale * v * f * cos(a),
                z + level + 0.009 * (1 - v),
            )

        grid(8, 1, point, tone, bind, hard=True)


def blend(a, c, t):
    return {a: 1 - sat(t), c: sat(t)}


def actions(clips):
    # Key native, independently editable actions. Forward travel belongs to Rapier.
    for name, frames in clips.items():
        rig.animation_data_create()
        act = bpy.data.actions.new(name)
        rig.animation_data.action = act
        for instant, pose in frames:
            for key, angles in pose.items():
                if key == "offset":
                    joint = rig.pose.bones["hips"]
                    joint.location = angles
                    joint.keyframe_insert("location", frame=instant)
                else:
                    joint = rig.pose.bones[key]
                    joint.rotation_mode = "QUATERNION"
                    joint.rotation_quaternion = Euler(
                        angles, "ZXY"
                    ).to_quaternion()  # Three intrinsic YXZ
                    joint.keyframe_insert("rotation_quaternion", frame=instant)
        act.use_fake_user = True
        rig.animation_data.action = None
        for j in rig.pose.bones:
            j.matrix_basis.identity()
            j.location = (0, 0, 0)
            j.rotation_quaternion = (1, 0, 0, 0)


def save(path):
    for obj in sc.objects:
        obj.select_set(obj.type in ("MESH", "ARMATURE"))
    sc.frame_set(0)
    # Prevent the common Blender .001 suffix when inspecting both LODs.
    path = Path(path)
    path.parent.mkdir(exist_ok=True, parents=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.export_scene.gltf(
        filepath=str(path.with_suffix(".glb")),
        export_format="GLB",
        export_yup=True,
        use_selection=True,
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_force_sampling=True,
        export_frame_range=False,
        export_optimize_animation_size=True,
        export_morph_normal=False,
        export_anim_single_armature=True,
    )
    # Keep the low LOD in the source, hidden on first open so the surfaces never overlap.
    for o in sc.objects:
        if o.name.startswith("L_"):
            o.hide_set(True)
            o.hide_render = True
        o.select_set(False)
    for space in (
        a.spaces.active for a in bpy.context.screen.areas if a.type == "VIEW_3D"
    ):
        space.shading.color_type = "TEXTURE"
        space.overlay.show_overlays = False
        space.region_3d.view_location = (0, 0, 0.89)
        space.region_3d.view_rotation = Euler((pi / 2, 0, 0.16)).to_quaternion()
        space.region_3d.view_distance = 3.48
        space.region_3d.view_perspective = "ORTHO"
    bpy.ops.wm.save_as_mainfile(filepath=str(path.with_suffix(".blend")), compress=True)
    info = path.with_suffix(".glb").read_bytes()
    num = struct.unpack_from("<I", info, 12)[0]
    js = json.loads(info[20 : 20 + num])
    clips = [a["name"] for a in js["animations"]]
    print(
        "ASSET",
        model,
        len(info),
        clips,
        len(js["skins"][0]["joints"]),
        js["nodes"][js["skins"][0]["joints"][0]],
    )
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path.with_suffix(".glb")))
    assert bpy.data.actions and any(
        o.type == "ARMATURE" for o in bpy.context.scene.objects
    )
    print("ROUNDTRIP", len(bpy.data.actions))
