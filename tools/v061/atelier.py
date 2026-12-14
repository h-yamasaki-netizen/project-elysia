"""Phase A only. Coordinates from the 1,280 × 720 study, in design pixels."""

from math import pi, sin, cos, sqrt, exp, floor
import json
from pathlib import Path
import numpy as np
import bpy, bmesh
from mathutils import Euler

ROOT = Path.cwd()
DIR = ROOT / "assets/characters/v061"
DOC = ROOT / "docs/v061"
ref = json.loads((DOC / "landmarks.json").read_text())
S = 0.230 / 279
MID = 309.5


def world(p):
    x, y, z = p
    return S * x, -S * z, S * (MID - y)


def clamp(t):
    return min(1, max(0, t))


def smooth(a, b, t):
    q = clamp((t - a) / (b - a))
    return q * q * (3 - 2 * q)


def mix(a, b, t):
    return a + (b - a) * t


def bell(x, r):
    return exp(-((x / r) ** 2))


def rail(data):
    """Monotone cubic Hermite spline. Preserve extrema at the bridge, lips and chin."""
    from bisect import bisect_right

    t, v = zip(*data)
    d = [(b - a) / (j - i) for a, b, i, j in zip(v, v[1:], t, t[1:])]
    slopes = (
        [d[0]]
        + [0 if a * b <= 0 else 2 * a * b / (a + b) for a, b in zip(d, d[1:])]
        + [d[-1]]
    )

    def sample(x):
        i = max(0, min(len(t) - 2, bisect_right(t, x) - 1))
        span = t[i + 1] - t[i]
        u = clamp((x - t[i]) / span)
        return mix(v[i], v[i + 1], u * u * (3 - 2 * u)) + span * u * (1 - u) * (
            (1 - u) * slopes[i] - u * slopes[i + 1]
        )

    return sample


def rgb(h):
    return np.array([int(h[i : i + 2], 16) for i in (0, 2, 4)]) / 255


def srgb(a):
    return tuple(np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4))


def ramp(a, b, x):
    r = np.clip((x - a) / (b - a), 0, 1)
    return r * r * (3 - 2 * r)


def over(col, c, opacity):
    v = np.asarray(opacity)[..., None]
    return (1 - v) * col + v * rgb(c)


def skin_map(u, v):
    x = np.abs(u - 0.5) * 256
    y = 150 + (1 - v) * 320

    def g(a, b, c, d):
        return np.exp(-(((x - a) / c) ** 2 + ((y - b) / d) ** 2))

    p = rgb("ffece1") * np.ones((*u.shape, 1))
    for h, q in [
        ("f4c1b6", 0.27 * g(76, 346, 25, 32)),
        ("ff8e96", 0.15 * g(54, 355, 27, 14)),
        ("fbc3a8", 0.19 * g(15, 339, 13, 17)),
        ("cd827b", 0.23 * g(35, 319, 34, 14)),
        ("ad696b", 0.15 * g(66, 320, 17, 13)),
        ("f09188", 0.16 * g(9, 371, 11, 8)),
        ("ffe8df", 0.62 * g(0, 374, 5.5, 9)),
        ("b87468", 0.40 * g(0.2, 376, 1.15, 4.1)),
        ("e19a89", 0.44 * g(0, 352, 1.4, 7.3)),
        ("c77368", 0.28 * g(0, 376, 3.6, 3.6)),
        ("ffffff", 0.68 * g(1.2, 364, 1.6, 3.8)),
        ("ee8b91", 0.35 * g(0, 403, 15, 5.4)),
        ("cd7765", 0.4 * g(0, 413, 8, 1.43)),
        ("fff9eb", 0.8 * g(1.2, 406.7, 5, 0.95)),
        ("ffd2c2", 0.19 * g(74, 235, 34, 55)),
        ("ffffff", 0.32 * g(39, 216, 28, 20)),
    ]:
        p = over(p, h, q)
    return p


def iris_map(u, v):
    x = (u - 0.5) * 2
    y = (v - 0.5) * 2
    r = np.hypot(x, y)
    a = np.arctan2(y, x)
    p = over(rgb("57ecf9"), "185081", ramp(-0.66, 0.38, y))
    p = over(p, "121b40", ramp(0.05, 1, y) * 0.93)
    p = over(
        p,
        "d4ffff",
        0.81 * np.exp(-(((y + 0.68) / 0.24) ** 2)) * np.maximum(0, -np.sin(a)) ** 3,
    )
    # Uneven radial fibre lengths, split glints, caustic rim. No sampled reference pixels.
    rays = (
        np.sin(a * 93 + np.sin(a * 17) * 4 + r * 0.3) * 0.5
        + np.cos(a * 147 - r * 2.3) * 0.21
        + np.sin(a * 47 + 0.58) * 0.52
    )
    p += (
        (rays * 0.11 + 0.055)
        * ramp(0.22, 0.52, r)
        * ramp(0.99, 0.62, r)
        * (1 - 0.59 * ramp(0.02, 0.58, y))
    )[..., None]
    p = over(p, "18619c", 0.47 * np.exp(-(((r - 0.58) / 0.024) ** 2)))
    p = over(
        p, "72f5ff", 0.5 * np.exp(-(((r - 0.642) / 0.032) ** 2)) * ramp(0.5, -0.2, y)
    )
    p = over(p, "111738", 0.94 * ramp(0.85, 0.975, r))
    p = over(p, "1d1536", 0.82 * ramp(0.27, 0.89, y))
    pupil = np.hypot(x * 1.25, (y - 0.044) * 0.842)
    p = over(p, "111536", 0.96 * ramp(0.38, 0.294, pupil))
    p = over(p, "2479ae", 0.64 * ramp(0.348, 0.236, pupil) * ramp(0.18, -0.39, y))
    p = over(p, "c5ffff", 0.4 * np.exp(-((x / 0.16) ** 2 + ((y + 0.56) / 0.26) ** 2)))
    p = over(
        p,
        "ffffff",
        0.58 * np.exp(-(((r - 0.735) / 0.052) ** 2)) * ramp(-0.28, -0.64, y),
    )
    for k, l, w in [(0.54, -0.54, 0.047), (-0.61, -0.49, 0.019), (0.335, -0.72, 0.023)]:
        p = over(
            p,
            "fff4db",
            0.94 * ramp(w, 0, np.hypot((x - k) * 0.51, (y - l + 0.64 * (x - k)))),
        )
    return p


def material(name, col, texture=None, n=768, rough=0.8):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    paint = nodes.get("Principled BSDF")
    paint.inputs["Roughness"].default_value = rough
    paint.inputs["Specular IOR Level"].default_value = 0.08
    paint.inputs["Base Color"].default_value = (*srgb(rgb(col)), 1)
    mat.diffuse_color = (*srgb(rgb(col)), 1)
    if texture:
        v, u = np.mgrid[0:n, 0:n] / (n - 1)
        data = np.ones((n, n, 4), "f")
        data[:, :, :3] = texture(u, v).clip(0, 1)
        pic = bpy.data.images.new(name + " • baked", n, n, alpha=False)
        pic.pixels.foreach_set(data.flatten())
        pic.pack()
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = pic
        tex.location = (-480, 300)
        mat.node_tree.links.new(tex.outputs[0], paint.inputs["Base Color"])
    return mat


def start():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.view_settings.view_transform = "Standard"
    sc.render.film_transparent = False
    sc.unit_settings.system = "METRIC"
    sc.unit_settings.length_unit = "MILLIMETERS"
    return sc


sc = start()


def collection(name):
    group = bpy.data.collections.new(name)
    sc.collection.children.link(group)
    return group


dermis = collection("01  •  Facial topology")
eyes = collection("02  •  Cornea and iris")
lines = collection("03  •  Lids, lashes and brows")
oral = collection("04  •  Oral cavity")
rig = collection("05  •  Orthographic inspection")
skin = material("Porcelain", "ffece1", skin_map, 1024)
iris = material("Lagoon", "49defc", iris_map, 512)
ink = material("Aubergine", "331d30")
brown = material("Sepia", "784950")
lash = material("Mulberry", "45243a")
brow = material("Amethyst", "a38ab9")
spec = material("Catchlight", "fffeff")
cyan = material("Prism", "98faff")
soft = material("Filament", "dcc5e5")


def concha(u, v):
    x = 65 + 53 * u
    y = 301 + 90 * (1 - v)

    def g(a, b, c, d):
        return np.exp(-(((x - a) / c) ** 2 + ((y - b) / d) ** 2))

    crest = (
        92.5
        + 4.32 * np.exp(-(((y - 353) / 9.53) ** 2))
        - 1.56 * np.exp(-(((y - 340) / 5.28) ** 2))
    )
    p = over(rgb("ffdbca"), "d6877e", 0.62 * g(94, 342, 14, 26))
    p = over(p, "954e53", 0.807 * g(90, 352, 5.75, 9.72) + 0.56 * g(98, 331, 7, 6.1))
    p = over(p, "9f5664", 0.56 * g(crest + 3.41, 347, 2.42, 12.1))
    p = over(p, "fff0e4", 0.983 * g(crest + 1, 348, 3.83, 14.75))
    p = over(p, "ffe9d9", 0.83 * g(94 - (y - 335) * 0.68, 335, 2.37, 6.4))
    return p


ear = material("Anthelix", "f4c1b3", concha, 256)
shadow = material("Contour", "b57267")
rim = material("Wetline", "ffc9bc")
rose = material("Lip", "e28c8a")
seam = material("Vermilion", "8b474a")
mouth = material("Mouth", "763644")
teeth = material("Enamel", "fff1df")
tongue = material("Tongue", "ee9590")
white = material(
    "Sclera",
    "fef7f3",
    lambda u, v: over(
        rgb("fffaf8"), "b39ca8", 0.86 * ramp(0.54, 0.91, v) + 0.19 * (u * 2 - 1) ** 6
    ),
    256,
)


def xyuv(x, y, z):
    return (0.5 + x / 256, 1 - (y - 150) / 320)


ALL = []


class Mesh:
    def __init__(self, name, group):
        self.name = name
        self.group = group
        self.vertices = []
        self.uv = []
        self.quads = []
        self.materials = []
        self.polym = []
        self.shapes = {}
        self.sections = {}

    def pt(self, p, uv=None, morph=None, section=None):
        index = len(self.vertices)
        self.vertices.append(world(p))
        self.uv.append(uv or xyuv(*p))
        if morph:
            for name, q in morph.items():
                self.shapes.setdefault(name, {})[index] = world(q)
        if section:
            self.sections.setdefault(section, []).append(index)
        return index

    def face(self, indices, m):
        if m not in self.materials:
            self.materials.append(m)
        self.polym.append(self.materials.index(m))
        self.quads.append(tuple(indices))

    def strip(self, prev, now, m, flip=False, loop=False):
        for j in range(0 if loop else 1, len(now)):
            q = [prev[j - 1], prev[j], now[j], now[j - 1]]
            self.face(q[::-1] if flip else q, m)

    def grid(self, u, v, fn, m, flip=False):
        prev = []
        for j in range(v + 1):
            row = [fn(i / u, j / v) for i in range(u + 1)]
            if j:
                self.strip(prev, row, m, flip)
            prev = row

    def finish(self, orient=False):
        g = bpy.data.meshes.new(self.name)
        g.from_pydata(self.vertices, [], self.quads)
        for m in self.materials:
            g.materials.append(m)
        g.polygons.foreach_set("material_index", self.polym)
        for f in g.polygons:
            f.use_smooth = True
        layer = g.uv_layers.new(name="UVMap")
        layer.data.foreach_set(
            "uv",
            np.asarray(self.uv, dtype="f")[
                np.asarray([i for f in self.quads for i in f])
            ].flatten(),
        )
        if orient:
            bm = bmesh.new()
            bm.from_mesh(g)
            bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
            if bm.calc_volume(signed=True) < 0:
                bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
            bm.to_mesh(g)
            bm.free()
        g.update()
        obj = bpy.data.objects.new(self.name, g)
        self.group.objects.link(obj)
        for name, ids in self.sections.items():
            obj.vertex_groups.new(name=name).add(ids, 1.0, "REPLACE")
        if self.shapes:
            obj.shape_key_add(name="Basis")
            for name, change in self.shapes.items():
                key = obj.shape_key_add(name=name)
                for idx, p in change.items():
                    key.data[idx].co = p
        ALL.append(obj)
        print("MODEL", self.name, len(g.vertices), len(g.polygons), list(self.shapes))
        return obj


def suffix(s):
    return ".L" if s == 1 else ".R"


def circle(mesh, count, steps, point, mat, flip=False):
    center = point(0, 0)
    prev = None
    for k in range(1, steps + 1):
        row = [point(2 * pi * j / count, k / steps) for j in range(count)]
        if prev:
            mesh.strip(prev, row, mat, flip, True)
        else:
            for j in range(count):
                f = [center, row[j - 1], row[j]]
                mesh.face(f[::-1] if flip else f, mat)
        prev = row
    return prev
