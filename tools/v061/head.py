"""Run from the project root using Blender 4.3.2. No input meshes."""

import os, sys

sys.path.insert(0, os.getcwd() + "/tools/v061")
from atelier import (
    ALL,
    DIR,
    S,
    MID,
    Euler,
    bpy,
    bmesh,
    ref,
    cos,
    sin,
    exp,
    pi,
    floor,
    sqrt,
    Mesh,
    skin,
    iris,
    ink,
    brown,
    lash,
    brow,
    spec,
    cyan,
    soft,
    ear,
    shadow,
    rim,
    rose,
    seam,
    mouth,
    teeth,
    tongue,
    white,
    rail,
    smooth,
    mix,
    clamp,
    bell,
    circle,
    suffix,
    sc,
    dermis,
    eyes,
    lines,
    oral,
    rig,
)
from functools import lru_cache

width = rail(ref["front"]["shellHalfWidth"])
fore = rail(
    [(170, 0), (171, 17), (174, 31)]
    + [(y, 800 - x) for x, y in ref["profile"]["profileEdge"][1:31]]
    + [(449, 91)]
)
rear = rail(
    [(170, 0), (171, 17), (174, 30)]
    + [(y, x - 800) for x, y in ref["profile"]["backEdge"][1:]]
    + [
        (389, 62),
        (398, 29),
        (407, 2),
        (420, -22),
        (434, -44),
        (444, -69),
        (447, -77),
        (448, -81),
        (449, -91),
    ]
)
# The widest point migrates toward the chin below the cheekbones.
equator = rail(
    [
        (170, 0),
        (240, -1),
        (290, 0),
        (320, 7),
        (345, 14),
        (370, 23),
        (384, 29),
        (400, 36),
        (420, 53),
        (434, 66),
        (444, 79),
        (448.2, 88.8),
        (449, 91),
    ]
)
baseProfile = rail(
    [
        (170, 0),
        (240, 112),
        (280, 120),
        (296, 120),
        (306, 118),
        (320, 111.5),
        (336, 105),
        (349, 104),
        (367, 104.6),
        (382, 104),
        (396, 102.8),
        (412, 100.9),
        (426, 98.3),
        (439, 95.5),
        (448, 92),
        (449, 91),
    ]
)


@lru_cache(None)
def section(y):
    return (
        width(y),
        fore(y),
        rear(y),
        equator(y),
        fore(y) - mix(fore(y), baseProfile(y), smooth(295, 325, y)),
    )


def surface(x, y, back=False):
    r, f, b, c, n = section(y)
    u = clamp(abs(x) / max(0.00001, r))
    a = sqrt(1 - u * u)
    if back:
        return c - (c + b) * a
    # Nasal bridge, alae, philtrum and malar plane share the skull's control cage.
    z = (
        c
        + (f - n - c) * a
        + n
        * bell(
            x,
            8.6
            + 6.7 * bell(y - 378, 19)
            + 5.2 * bell(y - 337, 21)
            + 4.6 * bell(y - 403, 13),
        )
    )
    z += a * (
        1.62 * bell(abs(x) - 10, 5) * bell(y - 377, 5.1)
        - 1.27 * bell(abs(x) - 5.8, 3.7) * bell(y - 382, 2.95)
        + 3.95 * bell(abs(x) - 50, 28) * bell(y - 356, 21)
        - 3.41 * bell(abs(x) - 46, 30) * bell(y - 330, 11.9)
        + 1.72 * bell(abs(x) - 51, 34) * bell(y - 306, 9.5)
        - 1.22 * bell(x, 3.2) * bell(y - 392, 6.3)
        - 1.82 * bell(abs(x) - 21, 6.4) * bell(y - 402, 5)
        + 1.26 * bell(x, 13) * bell(y - 433, 7.2)
    )
    return z


def bed(x, y):
    dx = abs(x) - 48
    return (
        92.5
        - 0.346 * dx
        - 0.01342 * dx**2
        - 0.0093 * (y - 329) ** 2
        - 0.0085 * dx**2 * max(0, dx / 28)
    )


def lid(t, top, expr=""):
    x = 23.3 + 53.1 * t
    a = sin(pi * t)
    base = mix(332.8, 318.1, t)
    if top:
        y = base - (9.38 - 1.7 * t) * a**0.76
    else:
        y = base + (11.65 + 5.57 * t) * a**0.86
    if expr.startswith("Blink"):
        y = base + 11.53 * a + (-0.15 if top else 0.15) * a
    if expr == "Resolve":
        y += a * (4.4 - 2.5 * t if top else -1.3)
    if expr == "Smile":
        y += a * (0.42 if top else -2.88) - 0.94 * t
    return x, y


def lip(t, top, expr=""):
    a = max(0, sin(pi * t))
    u = 2 * t - 1
    x = 20.1 * u
    y = 401.5 + 2.18 * a**0.82
    if expr == "Smile":
        y -= 3.65 * abs(u) ** 1.7 + 0.9
        x *= 1.12
    if expr == "Resolve":
        y += 3.7 * u * u - 1.42
    dy = 0.50 * a**0.7
    if expr == "Open":
        x *= 0.96
        y += 3.65 * a
        dy += 11.75 * a**0.65
    return x, y + (-dy if top else dy)


def init_head():
    m = Mesh("Serena • Head", dermis)
    rows = (
        [170.14, 170.54, 171, 172, 173.4, 175, 177, 179, 182, 185]
        + list(range(188, 446, 3))
        + [446, 447, 448, 448.76]
    )
    assert 296 in rows and 356 in rows and 383 in rows and 422 in rows
    holes = [(4, 38, 296, 356, 1), (-38, -4, 296, 356, -1), (-21, 21, 383, 422, 0)]
    count = 192
    points = {}
    coords = {}

    def opening(i, y, inside):
        return any(
            (a < i < b and lo < y < hi) if inside else (a <= i < b and lo <= y < hi)
            for a, b, lo, hi, s in holes
        )

    for j, y in enumerate(rows):
        for i in range(-96, 96):
            if opening(i, y, True):
                continue
            angle = 2 * pi * i / count
            x = width(y) * sin(angle)
            p = x, y, surface(x, y, abs(i) > 48)
            morph = {}
            if y > 404:
                q = smooth(404, 432, y)
                morph["Open"] = (x, y + q * 9, p[2] - q * 5.2)
            points[i, y] = m.pt(
                p,
                uv=(
                    (0.982 if i > 0 else 0.018, 0.712)
                    if abs(i) >= 48
                    else (
                        mix(
                            0.5 + x / 256,
                            0.982 if i > 0 else 0.018,
                            smooth(41, 48, abs(i)),
                        ),
                        1 - (y - 150) / 320,
                    )
                ),
                morph=morph,
            )
            coords[i, y] = p
    for y, ny in zip(rows, rows[1:]):
        for i in range(-96, 96):
            if opening(i, y, False):
                continue
            k = i + 1 if i < 95 else -96
            m.face([points[i, y], points[i, ny], points[k, ny], points[k, y]], skin)
    for top in (True, False):
        y = rows[0 if top else -1]
        p = (0, 170, 0) if top else (0, 449, 91)
        v = m.pt(p, morph={} if top else {"Open": (0, 458, 85.8)})
        for i in range(-96, 96):
            k = i + 1 if i < 95 else -96
            m.face([v, points[i, y], points[k, y]], skin)
    for a, b, low, high, s in holes:
        mid = 326 if s else 404

        def edge(top):
            side = low if top else high
            d = -3 if top else 3
            first, last = (b, a) if s < 0 else (a, b)
            step = 1 if s >= 0 else -1
            return (
                [(first, y) for y in range(mid, side, d)]
                + [(i, side) for i in range(first, last, step)]
                + [(last, y) for y in range(side, mid - d, -d)]
            )

        hi = edge(True)
        lo = edge(False)
        hull = hi[:-1] + lo[::-1][:-1]
        prev = [points[k] for k in hull]

        def between(key, t, top, r, expr):
            X, Y, Z = coords[key]
            if s:
                xi, yi = lid(t, top, expr)
                xi *= s
            else:
                xi, yi = lip(t, top, expr)
            x, y = mix(xi, X, r), mix(yi, Y, r)
            if s:
                # Tarsal plate, crease, recessed socket and transition to the cheek.
                fold = (
                    (1.05 * bell(r - 0.092, 0.089) - 0.75 * bell(r - 0.235, 0.06))
                    * sin(t * pi)
                    if top
                    else 1.15 * bell(r - 0.105, 0.098)
                )
                shell = surface(x, y)
                ocular = bed(x, y) + 1.43 + fold
                z = mix(ocular, shell, smooth(0.075, 0.92, r))
                if 17 < abs(x) < 84 and 302 < y < 354:
                    floorZ = bed(x, y) + 0.97
                    blend = (
                        smooth(17, 26, abs(x))
                        * (1 - smooth(66, 81, abs(x)))
                        * (1 - smooth(13, 24, abs(y - 327)))
                    )
                    z += blend * 0.5 * ((floorZ - z) + sqrt((floorZ - z) ** 2 + 0.47))
            else:
                z = surface(x, y) + sin(pi * t) * (
                    1.37 * bell(r - 0.13, 0.10) - 1.22 * bell(r, 0.06)
                )
                if expr == "Open":
                    q = smooth(404, 432, Y) * r
                    y += 9 * q
                    z -= q * 5.2 + (1 - r) * 2.6
            return x, y, z

        expressions = (
            ["Smile", "Resolve", "Blink" + suffix(s)]
            if s
            else ["Smile", "Resolve", "Open"]
        )
        # Bridge a rectangular opening in the latitude grid to concentric continuous edge loops.
        for r in [
            0.87,
            0.73,
            0.58,
            0.45,
            0.34,
            0.269,
            0.215,
            0.17,
            0.125,
            0.085,
            0.051,
            0.024,
            0,
        ]:
            ring = []
            for top, edgeList in [(True, hi), (False, lo)]:
                for j in range(len(edgeList) - 1):
                    k = j if top else len(edgeList) - 1 - j
                    u = k / (len(edgeList) - 1)
                    t = mix(u, 0.5 - 0.5 * cos(pi * u), 0.78)
                    params = edgeList[k], t, top, r
                    p = between(*params, "")
                    changes = {exp: between(*params, exp) for exp in expressions}
                    side = "Upper" if top else "Lower"
                    part = side + "Lid" + suffix(s) if s else side + "Lip"
                    ring.append(m.pt(p, morph=changes, section=part))
            m.strip(prev, ring, skin, loop=True)
            prev = ring
        # A turned inner margin makes the eye socket readable in profile.
        inner = []
        for v in prev:

            def inset(p):
                return (p[0] / S, MID - p[2] / S, -p[1] / S - (2.5 if s else 3.3))

            inner.append(
                m.pt(
                    inset(m.vertices[v]),
                    section=("Upper" if len(inner) < len(hi) - 1 else "Lower")
                    + ("Lid" + suffix(s) if s else "Lip"),
                    morph={k: inset(ch[v]) for k, ch in m.shapes.items() if v in ch},
                )
            )
        m.strip(prev, inner, rim if s else seam, loop=True)
    obj = m.finish(orient=True)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    boundary = [e for e in bm.edges if e.is_boundary]
    print(
        "FACIAL MESH",
        len(bm.verts),
        len(bm.faces),
        "open edges",
        len(boundary),
        "nonmanifold",
        sum(not e.is_manifold and not e.is_boundary for e in bm.edges),
    )
    assert all(e.is_boundary or e.is_manifold for e in bm.edges)
    assert len(boundary) == 326, "The two orbits and one mouth are the only apertures"
    bm.free()
    return obj


def eye(s):
    side = suffix(s)
    globe = Mesh("Ocular" + side, eyes)

    def scl(a, r):
        u = cos(a) * r
        v = sin(a) * r
        x = s * (50.12 + 32 * u)
        y = 326 + 22 * v - 5 * u
        z = bed(x, y) - 4 * smooth(0.87, 1, r)
        return globe.pt((x, y, z), (0.5 + 0.5 * u, 0.5 - 0.5 * v))

    circle(globe, 72, 18, scl, white, s < 0)
    globe.finish()

    def pupil(m, x, y, d, uv=None):
        def q(dx):
            xx = x + dx
            return xx, y, bed(xx, y) + d

        return m.pt(q(0), uv, morph={"GazeLeft": q(-4.2), "GazeRight": q(4.2)})

    irisPart = Mesh("Iris" + side, eyes)

    def disk(a, r):
        c = cos(a) * r
        v = sin(a) * r
        return pupil(
            irisPart,
            s * 47.96 + 12.96 * c,
            326.27 + 13.76 * v,
            0.31 + 0.17 * (1 - r * r),
            (0.5 + 0.499 * c, 0.5 - 0.499 * v),
        )

    circle(irisPart, 88, 14, disk, iris)
    irisPart.finish()
    shine = Mesh("Reflections" + side, eyes)

    def glint(cx, cy, w, h, star, m, d):
        def p(a, r):
            f = 1 / (1 + 0.81 * abs(sin(2 * a)) ** 1.03) if star else 1
            return pupil(
                shine,
                47.96 * s + cx + w * r * cos(a) * f,
                326.27 + cy + h * r * sin(a) * f,
                d,
            )

        circle(shine, 40 if star else 20, 2, p, m)

    glint(-5.1, -4.1, 2.76, 2.49, False, spec, 0.671)
    glint(-2.11, -2.15, 0.97, 0.91, False, spec, 0.667)
    glint(0.07, 0.01, 3.31, 4.17, True, cyan, 0.63)
    glint(0.07, 0.01, 1.81, 2.82, True, spec, 0.69)
    glint(7.97, -2.4, 1.36, 1.71, True, cyan, 0.61)
    glint(-6.4, 6.7, 0.65, 0.82, False, spec, 0.611)
    shine.finish()

    # Animated lid margins have their own geometry. The facial loops move with them.
    def ribbon(mesh, fn, mat, steps=48, layers=2, modifier=True):
        def pt(t, v):
            def p(expr):
                x, y, d = fn(t, v, expr)
                return s * x, y, d

            morph = {
                k: p(k)
                for k in ("Blink" + side, "Smile", "Resolve")
                if modifier or k != "Blink" + side
            }
            return mesh.pt(p(""), morph=morph)

        mesh.grid(steps, layers, pt, mat, s < 0)

    upper = Mesh("Upper lid" + side, lines)
    lower = Mesh("Lower lid" + side, lines)

    def trace(t, v, e, isTop=True):
        x, y = lid(t, isTop, e)
        w = (
            (0.11 + 4.17 * sin(pi * t * 0.785) ** 0.82)
            if isTop
            else (0.23 + 1.25 * t * t)
        )
        val = y + (0.84 - v * w if isTop else -0.12 + v * w)
        if not isTop and e.startswith("Blink"):
            val -= 0.45
        return x, val, bed(x, val) + 2.55 + sin(pi * v) * 0.75

    ribbon(upper, trace, ink, 64, 4)
    ribbon(lower, lambda t, v, e: trace(t, v, e, False), brown, 56)

    # Thin second crease follows the upper edge rather than the eyebrow.
    def crease(t, v, e):
        x, y = lid(0.032 + 0.928 * t, True, e)
        val = (
            y
            - (2.5 + 5 * sin(t * pi)) * (0.45 if e.startswith("Blink") else 1)
            + (0.06 + 0.89 * sin(pi * t) ** 0.64) * v
        )
        return x, val, bed(x, val) + 2.9

    ribbon(upper, crease, shadow)

    def canthus(t, v, e):
        x, y = lid(0.64 + 0.36 * t, False, e)
        y += v * 2.52 * t - 0.73
        return x, y, bed(x, y) + 2.99

    ribbon(lower, canthus, lash, 22)
    upper.finish()
    lower.finish()
    for top in (True, False):
        spikes = Mesh(("Lashes" + side if top else "Silks" + side), lines)
        data = (
            [
                (0.295, 6.6, -6.1, 1.12),
                (0.54, 6.2, -7.2, 1.44),
                (0.623, 5.69, -5.51, 1.32),
                (0.69, 9.02, -8.58, 1.87),
                (0.809, 11.35, -8.3, 2.59),
                (0.901, 13.51, -7.1, 3.64),
                (0.947, 16.2, -4.64, 4.75),
                (0.991, 7.4, 0.36, 2.34),
            ]
            if top
            else [
                (0.182, -1.3, 2.47, 0.49),
                (0.309, -0.54, 3.27, 0.48),
                (0.448, 0.21, 3.27, 0.59),
                (0.552, 0.89, 3.4, 0.61),
                (0.637, 1.12, 3.5, 0.79),
                (0.711, 2.17, 3.52, 0.71),
                (0.785, 3.05, 3.53, 0.88),
                (0.853, 3.41, 3.66, 0.76),
                (0.931, 4.22, 2.58, 1.24),
            ]
        )
        for f, dx, dy, thickness in data:

            def flick(t, v, e):
                x, y = lid(f, top, e)
                y -= 1.08 if top else -0.1
                w = thickness * ((1 - t) ** 1.62 + 0.018) * (v - 0.5)
                endY = dy if not (top and e.startswith("Blink")) else 5.2
                X = x + t * dx + w * (0.62 if top else 1.22)
                Y = (
                    y
                    + endY * (t * 0.29 + 0.71 * t * t)
                    + (0.36 * t if top else 0)
                    + w * (1 if top else -0.3)
                )
                Z = (
                    bed(x, y)
                    + 2.88
                    + sin(t * pi * 0.69) * (4.75 if top else 1.42)
                    - dx * t * 0.21
                )
                return X, Y, Z

            ribbon(spikes, flick, ink if top else brown, 15, 3)
        spikes.finish()
    brows = Mesh("Brows" + side, lines)

    def browarch(t, v, e):
        x = 18.35 + 69.3 * t
        y = 314.95 - 21.48 * t**0.72 - 1.82 * sin(pi * t) + 1.39 * t**8
        if e == "Resolve":
            y += 7.51 * (1 - t) ** 2 - 3.52 * t
        if e == "Smile":
            y -= 4.8 * (1 - t) ** 2 - 1.5 * t
        width = (0.09 + 6.12 * (1 - t) ** 0.56) * (1 - exp(-t * 37))
        Y = y - v * (0.04 + width)
        return x, Y, surface(x, Y) + 1.28

    ribbon(brows, browarch, brow, 57, 4, False)
    for i in [0, 1, 2, 3]:

        def fibre(t, v, e):
            x, y, z = browarch(t, 0.12 + 0.186 * i + v * 0.087, e)
            return x, y, z + 0.18

        ribbon(brows, fibre, brown if i == 0 else soft, 42, 1, False)
    brows.finish()


def oral_cavity():
    pocket = Mesh("Oral lining", oral)
    # Join the inner edge to the dark lining at depth, so the far cheek
    # cannot show through the mouth at oblique angles.
    for top in (True, False):

        def wall(t, v):
            def p(e):
                x, y = lip(t, top, e)
                inset = 2.6 if e == "Open" else 0
                z = surface(x, y) - 2.03 - inset
                return (
                    x * (1 + 0.05 * v),
                    y + (-2 if top else 2) * v * max(0, sin(pi * t)),
                    mix(z, 82, v),
                )

            return pocket.pt(
                p(""), morph={e: p(e) for e in ("Smile", "Resolve", "Open")}
            )

        pocket.grid(64, 7, wall, mouth)

    def fill(upper, lower, depth, mat):
        def pt(u, v):
            x = (u - 0.5) * 49

            def p(expr):
                # Inside the lips, projected only through the actual mouth opening.
                y = mix(upper, lower, v)
                if expr == "Open":
                    y += (
                        -8.9 + (y - 403) * 0.14
                        if mat == teeth
                        else 8.47 if mat == tongue else 0.0
                    )
                if mat == tongue:
                    y += 3.1 * (2 * u - 1) ** 2
                if mat == teeth:
                    y -= 2.4 * (2 * u - 1) ** 2
                return x, y, depth - 7.2 * (2 * u - 1) ** 2

            return pocket.pt(p(""), morph={"Open": p("Open")})

        pocket.grid(38, 4, pt, mat, True)

    fill(385, 424, 85, mouth)
    fill(394, 407.5, 94, teeth)
    fill(401.4, 416, 93, tongue)
    pocket.finish()
    edge = Mesh("Lip edges", oral)
    for top in (True, False):

        def pt(u, v):
            def p(e):
                x, y = lip(u, top, e)
                z = surface(x, y) - 0.48
                w = 0.21 + (1.12 if top else 0.56) * sin(pi * u) ** 0.57
                return x, y + (v - 0.53) * w, z + 0.27 - (2.6 if e == "Open" else 0)

            return edge.pt(p(""), morph={e: p(e) for e in ("Smile", "Resolve", "Open")})

        edge.grid(58, 2, pt, seam if top else rose)
    edge.finish()


def pinna(s):
    m = Mesh("Pinna" + suffix(s), dermis)
    # Helix, scapha, antihelix and concha. The contour flares away from the skull.
    helix = [
        (79, 340, -12),
        (85, 323, -13),
        (94, 315, -22),
        (103, 310.8, -33),
        (108, 315, -42),
        (110.5, 326, -48),
        (110, 343, -53),
        (106, 354, -46),
        (99, 362, -38),
        (91, 370, -30),
        (85, 378, -21),
        (78, 381, -13),
        (72, 377, -9),
        (71, 368, -13),
        (77, 359, -18),
        (81, 350, -17),
    ]
    center = (93, 345, -33)

    def at(u):
        t = u * len(helix)
        k = floor(t)
        t -= k
        pts = [helix[q % len(helix)] for q in (k - 1, k, k + 1, k + 2)]
        return [
            b
            + 0.5
            * t
            * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (-a + 3 * b - 3 * c + d)))
            for a, b, c, d in zip(*pts)
        ]

    def surfacept(t, r, h):
        x, y, z = [mix(p, k, r) for p, k in zip(center, at(t))]
        # Blend a forked ridge and the lobe into the bowl of the ear.
        if h > 0 and r < 0.69:
            h *= 0.09 + 0.91 * bell(t - 0.34, 0.179)
        if r < 0.99 and h >= -4:
            crest = 92.5 + 4.32 * bell(y - 353, 9.53) - 1.56 * bell(y - 340, 5.28)
            h += (
                7.96 * bell(x - crest, 3.24) * bell(y - 348, 15.6)
                + 5.22 * bell(x - 94 + (y - 335) * 0.68, 3.02) * bell(y - 334, 6.5)
                - 2.63 * bell(x - 89, 4.42) * bell(y - 353, 7.8)
                + 5.42 * bell(x - 84.8, 3.5) * bell(y - 349, 8.33)
            ) * (1 - smooth(0.62, 0.88, r))
        return s * (x + h * 0.6), y, z + h * 0.8

    prev = None
    for r, h, tone in [
        (0.009, -2, ear),
        (0.075, -1.96, ear),
        (0.13, -1.87, ear),
        (0.19, -1.74, ear),
        (0.25, -1.55, ear),
        (0.30, -1.39, ear),
        (0.35, -1.05, ear),
        (0.4, -0.33, ear),
        (0.44, 0.47, ear),
        (0.49, 1.42, ear),
        (0.55, 1.83, ear),
        (0.6, 1.68, ear),
        (0.645, 0.85, ear),
        (0.69, -0.24, ear),
        (0.756, 1.3, ear),
        (0.789, 2.94, ear),
        (0.836, 4.28, skin),
        (0.91, 4.85, skin),
        (0.974, 3.16, skin),
        (1, 0, skin),
        (0.95, -4.05, skin),
        (0.78, -5.48, skin),
        (0.52, -7, skin),
        (0.22, -8.5, skin),
        (0.015, -9, skin),
    ]:
        row = []
        for j in range(96):
            x, y, z = surfacept(j / 96, r, h)
            # Local map is used only in the bowl, bounded to avoid UV jumps.
            uv = ((abs(x) - 65) / 53, 1 - (y - 301) / 90)
            row.append(
                m.pt((x, y, z), uv=uv if r <= 0.789 and h >= -4 else (0.979, 0.74))
            )
        if prev:
            m.strip(prev, row, tone, loop=True)
        else:
            m.face(row, ear)
        prev = row
    m.face(prev[::-1], skin)
    # The antihelix and tragus are folds in the pinna itself.
    obj = m.finish(orient=True)
    uv = obj.data.uv_layers.active.data
    for face in obj.data.polygons:
        if obj.data.materials[face.material_index] == skin:
            for i in face.loop_indices:
                uv[i].uv = (0.979, 0.74)


def save():
    # Keep the paired blink, and expose its lid components separately for fine edits.
    # These channels operate on the same margin loops, not just on the lashes.
    for o in ALL:
        o.select_set(True)
        if not o.data.shape_keys:
            continue
        for side in (".L", ".R"):
            blink = o.data.shape_keys.key_blocks.get("Blink" + side)
            if not blink:
                continue
            for lid, segments in (
                ("Upper", ("Upper lid", "Lashes")),
                ("Lower", ("Lower lid", "Silks")),
            ):
                if o is ALL[0]:
                    group = o.vertex_groups[lid + "Lid" + side]
                    ids = {
                        v.index
                        for v in o.data.vertices
                        if any(g.group == group.index for g in v.groups)
                    }
                elif o.name.startswith(segments):
                    ids = range(len(o.data.vertices))
                else:
                    continue
                part = o.shape_key_add(name=lid + side, from_mix=False)
                for i in ids:
                    part.data[i].co = blink.data[i].co
    bpy.context.view_layer.objects.active = ALL[0]
    bpy.context.preferences.filepaths.save_version = 0
    path = str(DIR / "SerenaHead")
    bpy.ops.export_scene.gltf(
        filepath=path + ".glb",
        export_format="GLB",
        export_yup=True,
        use_selection=True,
        export_morph=True,
        export_morph_normal=True,
        export_animations=False,
        export_attributes=True,
    )
    for o in ALL:
        o.select_set(False)
    # Drivers are authored only in the editable file. The GLB has plain morphs.
    controls = bpy.data.objects.new("Face Controls", None)
    rig.objects.link(controls)
    controls.empty_display_size = 0.018
    controls.location = (0, 0, -0.135)
    for o in ALL:
        if not o.data.shape_keys:
            continue
        for k in o.data.shape_keys.key_blocks[1:]:
            if k.name not in controls:
                controls[k.name] = 0.0
                controls.id_properties_ui(k.name).update(min=0.0, max=1.0, default=0.0)
            dr = k.driver_add("value").driver
            dr.type = "AVERAGE"
            v = dr.variables.new()
            v.name = "amount"
            v.type = "SINGLE_PROP"
            v.targets[0].id = controls
            v.targets[0].data_path = '["' + k.name + '"]'
    controls.select_set(True)
    bpy.context.view_layer.objects.active = controls
    for area in bpy.context.screen.areas:
        if area.type == "PROPERTIES":
            area.spaces.active.context = "OBJECT"
    for sp in (
        a.spaces.active for a in bpy.context.screen.areas if a.type == "VIEW_3D"
    ):
        sp.shading.color_type = "TEXTURE"
        sp.shading.light = "FLAT"
        sp.overlay.show_overlays = False
        sp.region_3d.view_location = (0, 0, 0)
        sp.region_3d.view_rotation = Euler((pi / 2, 0, 0)).to_quaternion()
        sp.region_3d.view_distance = 0.429
        sp.region_3d.view_perspective = "ORTHO"

    # Cameras use a common optical centre, matching a 330 design pixel span.
    def track(o):
        o.rotation_euler = (-o.location).to_track_quat("-Z", "Y").to_euler()

    for deg in (0, 45, 90, 180):
        data = bpy.data.cameras.new("Study " + str(deg))
        data.type = "ORTHO"
        data.ortho_scale = 330 * S
        data.clip_start = 0.01
        o = bpy.data.objects.new(data.name, data)
        rig.objects.link(o)
        a = pi * deg / 180
        o.location = (sin(a), -cos(a), 0)
        track(o)
        if not deg:
            sc.camera = o
    for name, xyz, strength, color in [
        ("Key", (-0.5, -0.68, 0.92), 5.4, (1, 0.92, 0.86)),
        ("Fill", (0.75, -0.46, 0.16), 2.8, (0.88, 0.92, 1)),
        ("Halo", (0.35, 0.35, 0.62), 3.2, (1, 0.88, 0.82)),
    ]:
        lamp = bpy.data.lights.new(name, "AREA")
        lamp.energy = strength
        lamp.color = color
        lamp.shape = "DISK"
        lamp.size = 1.12
        o = bpy.data.objects.new(name, lamp)
        rig.objects.link(o)
        o.location = xyz
        track(o)
    worldmat = bpy.data.worlds.new("Paper studio")
    sc.world = worldmat
    worldmat.use_nodes = True
    bg = worldmat.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.92, 0.94, 1, 1)
    bg.inputs[1].default_value = 0.655
    sc.render.resolution_x = sc.render.resolution_y = 900
    sc.render.resolution_percentage = 100
    sc.cycles.samples = 64
    sc.cycles.use_denoising = False
    sc.cycles.max_bounces = 2
    bpy.ops.wm.save_as_mainfile(filepath=path + ".blend", compress=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path + ".glb")
    imported = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    names = set(
        k.name
        for o in imported
        if o.data.shape_keys
        for k in o.data.shape_keys.key_blocks
    )
    assert {
        "Smile",
        "Open",
        "Resolve",
        "Blink.L",
        "Blink.R",
        "GazeLeft",
        "GazeRight",
    } <= names, names
    assert len(imported) == len(ALL)
    print("ROUNDTRIP", len(imported), sorted(names))


if __name__ == "__main__":
    init_head()
    for s in (-1, 1):
        eye(s)
        pinna(s)
    oral_cavity()
    save()
