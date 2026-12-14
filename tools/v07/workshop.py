"""Serena studio. Coordinates on sheet 05, top row cropped by 133 px.
X right, Y down on the drawing, Z towards the viewer. All distances in sheet px.
"""

import bpy, math, os, sys, json, hashlib
import numpy as np
from math import pi, sin, cos, sqrt, exp, atan2, radians
from mathutils import Vector as V, Matrix
from pathlib import Path

ROOT = Path.cwd()
sys.path.insert(0, str(ROOT / "tools/model"))
from forge import spline, sat, mix, smooth, grad

U = 0.23 / 82
FLOOR = 668
OUT = ROOT / "assets/characters/v07"
DOC = ROOT / "docs/v07"
LOW = os.environ.get("LOD") == "1"
TAG = "Game" if LOW else "Master"
REV = int(os.environ.get("REV", 4))
SOURCE = json.loads((ROOT / "docs/v063/audit.json").read_text())["C"]["files"]


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


for n, src in SOURCE.items():
    assert sha(OUT.parent / "v063" / n) == src["sha256"]


def b(p):
    return (p[0] * U, -p[2] * U, (FLOOR - p[1]) * U)


def gauss(t, w):
    return exp(-((t / w) ** 2))


def amount(n, minimum=3, ratio=0.54):
    return max(minimum, round(n * ratio)) if LOW else n


# Dedicated UV tiles. Strands use U across and V down the part.
(
    silk,
    lavender,
    pearl,
    iris,
    indigo,
    ink,
    gilt,
    cyan,
    navy,
    ivory,
    skin,
    legs,
    leather,
    azure,
    lining,
    flax,
    hem,
    brocade,
    blade,
    ice,
    velvet,
    white,
    deep,
    steel,
    wing,
    fade,
    sole,
    shimmer,
    belt,
    twill,
    midnight,
    crystal,
) = range(32)
colors = "c8b6e2 9b82c0 e6deff b29bd6 514381 3b2c50 eec281 34cce6 25203e fdf4ef ffe7db 40354d 2b2540 373678 e4deef e8ba84 343055 f7eeee 87ddfa ddffff 312846 fffcf9 19152e ba8794 342658 7162ae 422b34 ffe7b3 201633 3a335f 2b2447 2172a5".split()


def textile():
    # Packed procedural atlas, authored in display space. Written in Blender.
    w, h = (128, 256) if LOW else (256, 512)
    a = np.ones((4 * h, 8 * w, 4), "f")
    v, u = np.mgrid[0:h, 0:w]
    u = np.clip((u / w - 0.02) / 0.96, 0, 1)
    v = np.clip((v / h - 0.02) / 0.96, 0, 1)

    def g(x, r):
        return np.exp(-((x / r) ** 2))

    for i, hexcode in enumerate(colors):
        base = np.array(list(bytes.fromhex(hexcode)), dtype=float) / 255
        c = np.ones((h, w, 3)) * base

        def tint(rgb, alpha):
            k = np.clip(alpha, 0, 1)[..., None]
            c[:] = c * (1 - k) + np.array(rgb) * k

        x = u - 0.5
        if i in [silk, lavender, pearl, iris, indigo, wing, fade]:
            flow = u + 0.023 * np.sin(v * 5 + i) * np.sin(u * np.pi)
            fiber = (
                0.019 * np.sin(28 * flow + i)
                + 0.017 * np.cos(46 * flow)
                + 0.012 * np.sin(flow * 120 + i)
            )
            c *= (1.03 + fiber - 0.12 * (2 * x) ** 2 + 0.034 * np.sin(flow * 11))[
                :, :, None
            ]
            tint(
                [0.20, 0.13, 0.37],
                0.24 * g(x - 0.38, 0.086)
                + 0.15 * g(x + 0.42, 0.09)
                + 0.11 * g(v - 0.97, 0.21),
            )
            for j in [1, 2, 3]:
                q = 0.12 + j * 0.19 + 0.09 * np.sin(i * 2 + j * 0.43 + v * 3)
                tint([0.37, 0.23, 0.56], 0.3 * g(u - q, 0.009) * g(v - j * 0.23, 0.26))
                tint(
                    [1, 0.97, 1], 0.49 * g(u - q - 0.021, 0.011) * g(v - j * 0.23, 0.19)
                )
            # Thin tapering ink along the two silhouette edges.
            tint([0.19, 0.12, 0.298], 0.96 * g(np.minimum(u, 1 - u), 0.038))
            flare = 0.3 + 0.25 * np.sin(36 * u) + 0.27 * np.sin(84 * u)
            tint(
                [1, 0.989, 1],
                ((0.105 if REV >= 3 else 0.17 if REV >= 2 else 0.32) + flare * 0.55)
                * g(
                    v - 0.244 - 0.044 * np.sin(4 * flow + i),
                    0.035 + 0.02 * np.sin(flow * 60),
                )
                * g(x, 0.34),
            )
        elif i in [gilt, flax, shimmer, steel]:
            c *= (
                0.7
                + 0.34 * g(u - 0.39, 0.3)
                + 0.10 * np.sin(u * 13)
                + 0.09 * np.cos(39 * v)
            )[:, :, None]
            tint(
                [1, 0.963, 0.798], 0.88 * g(u - 0.25, 0.086) + 0.52 * g(u - 0.63, 0.128)
            )
            tint([0.35, 0.17, 0.18], 0.76 * g(abs(x) - 0.5, 0.11))
        elif i in [cyan, crystal, ice, blade]:
            tint([0.10, 0.24, 0.51], 0.68 * g(v, 0.43) + 0.17 * np.cos(30 * u + v * 21))
            tint(
                [0.89, 1, 1],
                0.64 * g(v - 0.86, 0.35)
                + 0.45 * g(u - 0.38, 0.05)
                + 0.26 * g(u - 0.21 + 0.14 * v, 0.06),
            )
        else:
            weave = 0.011 * np.cos(211 * u) * np.sin(396 * v)
            c *= (0.987 + weave + 0.034 * np.sin(u * pi) - 0.04 * np.cos(v * 6))[
                :, :, None
            ]
            if i == legs:
                tint([0.48, 0.32, 0.44], 0.29 * g(v - 0.22, 0.21))
                tint([0.15, 0.09, 0.20], 0.44 * g(v, 0.12))
            if i == ivory or i == brocade:
                tint([0.62, 0.49, 0.69], 0.19 * g(v - 0.97, 0.2) + 0.14 * g(v, 0.19))
            if i == azure:
                tint([0.43, 0.52, 0.84], 0.85 * v**1.7)
                tint([0.13, 0.11, 0.29], 0.55 * g(v, 0.21))
            if i == hem:
                tint([0.53, 0.39, 0.66], 0.32 * v**2)
                tint([0.06, 0.04, 0.13], 0.7 * g(abs(x) - 0.5, 0.053))
                tint([1, 0.79, 0.48], 0.98 * g(v - 0.892, 0.009))
            if i == belt:
                tint([0.94, 0.74, 0.49], 0.88 * g(np.abs(v - 0.5) - 0.424, 0.04))
                tint(
                    [0.97, 0.81, 0.51],
                    np.clip((0.073 - abs(x) - abs(v - 0.5) * 0.32) * 130, 0, 1),
                )
            if i == brocade:
                # Paired gold scrolls and four point stars are woven into the cape.
                star = abs(x) + 0.5 * abs(v - 0.65)
                wave = 0.72 + 0.075 * np.cos(u * pi * 2)
                tint(
                    [0.81, 0.6, 0.35],
                    0.90 * g(v - wave, 0.009)
                    + 0.65 * g(v - 0.89, 0.013)
                    + np.clip((0.073 - star) * 90, 0, 1),
                )
                for t in [-1, 1]:
                    for j in range(3):
                        leaf = x * t - 0.135 - j * 0.091
                        tint(
                            [0.86, 0.63, 0.37],
                            0.87
                            * g(v - 0.66 - 0.037 * j - 1.7 * leaf, 0.023)
                            * g(leaf, 0.033),
                        )
        a[i // 8 * h : (i // 8 + 1) * h, i % 8 * w : (i % 8 + 1) * w, :3] = np.clip(
            c, 0, 1
        )
    img = bpy.data.images.new("Serena • Woven Light", 8 * w, 4 * h, alpha=False)
    img.pixels.foreach_set(a.ravel())
    img.pack()
    mat = bpy.data.materials.new("Serena07 • Silks and gilding")
    mat.use_nodes = True
    tex = mat.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.location = (-380, 250)
    mat.node_tree.links.new(
        tex.outputs["Color"],
        mat.node_tree.nodes.get("Principled BSDF").inputs["Base Color"],
    )
    return mat


def blend(a, c, t):
    return {a: 1 - sat(t), c: sat(t)}


def weights(w):
    if isinstance(w, str):
        return {w: 1.0}
    top = sorted(((v, k) for k, v in w.items() if v > 1e-5), reverse=True)[:4]
    total = sum(v for v, _ in top)
    assert total > 0
    return {k: v / total for v, k in top}


def crossfade(a, c, t):
    d = {}
    for name, f in [(a, 1 - t), (c, t)]:
        for k, v in weights(name).items():
            d[k] = d.get(k, 0) + v * f
    return d


class Patch:
    def __init__(self, name):
        self.name = name
        self.pos = []
        self.uv = []
        self.indices = []
        self.skin = []
        self.sharp = set()

    def grid(self, n, m, fn, tone, bind, flip=False, hard=False, uv=None):
        for j in range(m + 1):
            v = j / m
            for i in range(n + 1):
                u = i / n
                p = fn(u, v)
                idx = len(self.pos)
                self.pos.append(b(p))
                self.skin.append(weights(bind(p, u, v) if callable(bind) else bind))
                tile = tone(u, v) if callable(tone) else tone
                r, t = uv(u, v) if uv else (u, v)
                self.uv.append(
                    (
                        (tile % 8 + 0.021 + 0.958 * sat(r)) / 8,
                        (tile // 8 + 0.021 + 0.958 * sat(t)) / 4,
                    )
                )
                if i and j:
                    f = (idx - n - 2, idx - 1, idx, idx - n - 1)
                    if hard:
                        self.sharp.add(len(self.indices))
                    self.indices.append(f[::-1] if flip else f)

    def done(self, rig, mat):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.pos, [], self.indices)
        mesh.materials.append(mat)
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        obj.parent = rig
        mesh.update()
        mesh.polygons.foreach_set(
            "use_smooth",
            np.array([i not in self.sharp for i in range(len(mesh.polygons))], bool),
        )
        layer = mesh.uv_layers.new()
        vi = np.empty(len(mesh.loops), np.int32)
        mesh.loops.foreach_get("vertex_index", vi)
        layer.data.foreach_set("uv", np.array(self.uv, "f")[vi].ravel())
        groups = {}
        for i, w in enumerate(self.skin):
            for k, v in w.items():
                if k not in groups:
                    assert k in rig.data.bones, k
                    groups[k] = obj.vertex_groups.new(name=k)
                groups[k].add([i], v, "REPLACE")
        obj.modifiers.new("Body • Deform", "ARMATURE").object = rig
        print(self.name, len(self.pos), len(self.indices) * 4 // 2, flush=True)
        return obj

    def strand(
        self, path, tone, bind, steps=None, n=10, bank=0, hard=False, lock=False
    ):
        # A swept lenticular cross section. The bank controls the visible
        # ribbon width independently of the twist and thickness at each knot.
        m = amount(steps or (len(path) - 1) * 4, 2, 0.59 if lock else 0.37)
        n = amount(n, 4, 0.52)
        if n % 2:
            n += 1
        rows = []
        for j in range(m + 1):
            t = j / m
            a = spline(path, t)
            p = V(a[:3])
            w = max(0.014, a[3])
            d = max(0.014, a[4] if len(a) > 4 else w)
            theta = radians(a[5] if len(a) > 5 else bank)
            T = (
                V(spline(path, t + 0.0001)[:3]) - V(spline(path, t - 0.0001)[:3])
            ).normalized()
            N = V((-sin(theta), 0, cos(theta)))
            if abs(T.dot(N)) > 0.985 and not lock:
                N = V((1, 0, 0))
            W = T.cross(N).normalized()
            if W.length < 0.001:
                W = V((1, 0, 0))
            D = W.cross(T).normalized()
            if j and rows[-1][1].dot(W) < 0:
                W = -W
                D = -D
            rows.append((p, W, D, w, d))

        def pt(u, t):
            c, W, D, w, d = rows[round(t * m)]
            f = 2 * pi * u
            x = -cos(f)
            ridge = (
                (0.86 + 0.23 * (1 - abs(x)) - 0.08 * cos(5 * pi * x) * sin(t * pi))
                if lock
                else 1
            )
            return c + W * w * x + D * d * sin(f) * ridge

        self.grid(
            n,
            m,
            pt,
            tone,
            bind,
            hard=hard,
            uv=lambda u, v: ((1 - cos(2 * pi * u)) / 2, v),
        )

    def trim(self, pts, tone, bind, r=0.74, steps=None, n=6):
        if LOW and r < 0.78:
            # Narrow raised embroidery retains width but needs no back seam.
            path = [(*p[:3], p[3] if len(p) > 3 else r) for p in pts]
            m = max(2, round((steps or (len(pts) - 1) * 3) * 0.44))

            def pt(u, t):
                x, y, z, w = spline(path, t)
                T = V(spline(path, t + 0.001)[:3]) - V(spline(path, t - 0.001)[:3])
                N = V((0, 0, 1)) if abs(T.normalized().z) < 0.89 else V((1, 0, 0))
                return V((x, y, z)) + T.cross(N).normalized() * ((2 * u - 1) * w)

            self.grid(1, m, pt, tone, bind, uv=lambda u, v: (0.2 + 0.48 * u, v))
        else:
            self.strand(
                [(*p[:3], p[3] if len(p) > 3 else r) for p in pts],
                tone,
                bind,
                steps or (len(pts) - 1) * 3,
                n,
            )

    def ring(
        self, rows, tone, bind, n=32, axis=1, side=1, modify=None, hard=False, div=1
    ):
        # station, horizontal radius, depth, z, centre (X for vertical axes).
        def pt(u, v):
            y, r, d, z, x = spline(rows, v)
            a = 2 * pi * u
            p = (x + r * sin(a), y, z + d * cos(a))
            if axis == 0:
                p = (side * y, x + r * sin(a), z + d * cos(a))
            return modify(p, a, v) if modify else p

        self.grid(
            amount(n, 7),
            max(1, (len(rows) - 1) * div),
            pt,
            tone,
            bind,
            flip=axis == 0 and side > 0,
            hard=hard,
        )

    def jewel(self, x, y, z, w, h, bind, sign=1, tone=cyan):
        # Concave four-point silhouette, bevelled gold bezel, faceted heart.
        for r1, r2, d1, d2, c in [
            (1, 0.90, 0, 0.7, steel),
            (0.91, 0.70, 0.7, 1.5, gilt),
            (0.70, 0.60, 1.5, 1.1, deep),
            (0.61, 0.005, 1.2, 3.9, tone),
        ]:

            def q(u, t):
                j = round(8 * u)
                a = j * pi / 4
                r = (0.5 if j % 2 else 1) * mix(r1, r2, t)
                return (
                    x + w * sin(a) * r,
                    y - h * cos(a) * r,
                    z + sign * mix(d1, d2, t) * min(1, w / 9),
                )

            self.grid(
                8,
                1,
                q,
                c,
                bind,
                hard=True,
                uv=lambda u, v: (
                    0.5 + 0.46 * sin(u * 2 * pi) * (1 - v),
                    0.5 - 0.45 * cos(u * 2 * pi) * (1 - v),
                ),
            )

    def tassel(self, x, y, z, h, w, bind):
        self.ring(
            [
                (y + t * h, w * a, w * a, z, x)
                for t, a in [
                    (0, 0.14),
                    (0.05, 0.62),
                    (0.1, 0.53),
                    (0.16, 0.81),
                    (0.24, 0.66),
                    (0.83, 1),
                    (0.98, 1.05),
                    (1, 0.1),
                ]
            ],
            flax,
            bind,
            16,
            modify=lambda p, a, t: (
                p[0],
                p[1] + 0.22 * cos(6 * a),
                p[2] + 0.33 * sin(a * 6),
            ),
        )
        for v in [0.14, 0.93]:
            self.ring(
                [
                    (y + h * v, w * 0.98, w * 0.98, z, x),
                    (y + h * v + 0.64, w * 1.03, w * 1.03, z, x),
                ],
                gilt,
                bind,
                12,
            )
