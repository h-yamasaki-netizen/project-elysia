"""Edit the saved A basis and eleven relative keys. All coordinates are fixed in
head space, in the pixel unit of the 334 px drawing. Camera is never sampled.
"""

from pathlib import Path
import json, os, hashlib, math
import bpy
import numpy as np

root = Path(__file__).resolve().parents[2]
file = root / "assets/characters/v062/Serena-A.blend"
base = json.loads((root / "docs/v062/measurements.json").read_text())["editions"]["A"]
assert (
    hashlib.sha256(file.read_bytes()).hexdigest() == base["files"][file.name]["sha256"]
)
trace = json.loads((root / "docs/v063/reference/trace.json").read_text())
stage = int(os.environ.get("PASS", 5))
unit = 0.23 / 334
pi = np.pi


def ease(a, b, x):
    u = np.clip((x - a) / (b - a), 0, 1)
    return u * u * (3 - 2 * u)


def g(x, w):
    return np.exp(-((x / w) ** 2))


def curve(x, xx, yy):
    # C1 Hermite interpolation between non-uniform contour knots.
    xs, ys = np.asarray(xx, float), np.asarray(yy, float)
    slope = np.diff(ys) / np.diff(xs)
    m = np.r_[slope[0], 0.5 * (slope[:-1] + slope[1:]), slope[-1]]
    m[1:-1][slope[:-1] * slope[1:] <= 0] = 0
    i = np.clip(np.searchsorted(xs, x) - 1, 0, len(xs) - 2)
    h = xs[i + 1] - xs[i]
    r = np.clip((x - xs[i]) / h, 0, 1)
    return (1 - r) ** 2 * ((1 + 2 * r) * ys[i] + r * h * m[i]) + r * r * (
        (3 - 2 * r) * ys[i + 1] - (1 - r) * h * m[i + 1]
    )


def read(v):
    a = np.empty(3 * len(v), dtype="f")
    v.foreach_get("co", a)
    x, z, y = (a.reshape((-1, 3)).astype(float) / unit).T
    return np.c_[x, 371 - y, -z]


def write(v, xyz):
    x, y, z = xyz.T
    assert np.isfinite(xyz).all()
    v.foreach_set("co", (np.c_[x, -z, 371 - y] * unit).astype("f").ravel())


def skull(p, name):
    x, y, z = p.T
    u = np.abs(x)
    # Axial contour controls. Increase the diagonal radius at the temple
    # and zygoma, reduce it at the chin without inflating axis widths.
    yy = [
        204,
        211,
        230,
        265,
        312,
        350,
        370,
        390,
        415,
        437,
        455,
        472,
        482,
        492,
        503,
        516,
        525,
        533,
        538,
    ]
    half = curve(
        y,
        yy,
        [
            1,
            43,
            76,
            105,
            122,
            123,
            118,
            112,
            102,
            95,
            88,
            80,
            73,
            64,
            52,
            36,
            24,
            12,
            1,
        ],
    )
    equator = curve(
        y, yy, [-3, 0, 0, -1, -1, 0, 4, 10, 17, 25, 32, 40, 47, 55, 65, 77, 87, 98, 110]
    )
    radius = curve(
        y,
        yy,
        [
            1,
            46,
            85,
            120,
            140,
            145,
            142,
            134,
            124,
            118,
            110,
            89,
            78,
            65,
            51,
            36,
            25,
            14,
            1,
        ],
    )
    zz = (z - equator) / np.maximum(radius, 8)
    xx = np.clip(u / np.maximum(half, 6), 0, 1)
    strength = curve(
        y,
        yy,
        [
            0,
            0.03,
            0.036,
            0.042,
            0.049,
            0.05,
            0.059,
            0.06,
            0.068,
            0.065,
            0.045,
            0.026,
            0.012,
            -0.022,
            -0.057,
            -0.082,
            -0.085,
            -0.06,
            0,
        ],
    )
    side = np.where(
        zz >= 0,
        1.0,
        curve(
            y,
            [204, 337, 382, 460, 472, 491, 513, 533, 538],
            [0.8, 0.97, 0.73, -0.95, 0.18, 4, 1.5, 0.65, 0],
        ),
    )
    if name.startswith("Pinna"):
        return np.c_[x * 0.983, y + 2.0, z + 5.0]
    factor = strength * side
    w = np.minimum(2, (zz / 0.57) ** 2)
    dx = half * factor * xx * w * np.exp(1 - w)
    dz = factor * (z - equator) * xx**3 * 0.92
    # Retract the mandibular plane near the chin and roll the jaw angle
    # back. Smoothly blend into the mentolabial transition and cheek.
    dz -= g(y - 514, 17) * 4.2 * ease(0, 26, u)
    dz -= 1.14 * g(y - 536, 5.3)
    dz -= g(y - 481, 21) * g(u - 30, 15) * ease(45, 86, z) * 1.93
    dz += ease(10, 65, z) * g(y - 445, 28) * g(u - 75, 25) * 2
    if stage >= 2:
        # Round the transition to the temporal fossa. Keep the support
        # radius close to the original in the anterior nasal quadrant.
        taper = 1 - ease(362, 424, y) * 0.68
        wgt = 1 - taper * ease(0.44, 0.79, abs(zz)) * 0.91
        dx *= wgt
        dz -= factor * (z - equator) * xx**3 * 0.92 * (1 - wgt)
        # Move the mandibular angle and the lateral chin together while
        # preserving the centre crest and front width.
        dz -= g(y - 501, 22) * 11.8 * g(xx - 0.78, 0.38) * ease(3, 19, u)
        dz -= g(y - 523, 16) * 4.2 * ease(1, 12, u)
        dz += g(y - 460, 13) * 5.0 * ease(0.44, 0.9, xx) * ease(0.15, -0.29, zz)
        dz -= g(y - 453, 23) * g(xx - 0.65, 0.22) * ease(0, 0.59, zz) * 4.9
        dz -= g(y - 531, 9) * 1.06
        dx += g(y - 417, 27) * ease(0.92, 0.75, xx) * ease(0.6, 0.82, xx) * 1.5
    if stage >= 3:
        # Keep the lower cheek convex in the estimated camera too, while
        # holding the receding jaw angle and the centre of the chin.
        dz += g(y - 498, 21) * 10.8 * g(xx - 0.81, 0.34) * ease(-0.12, 0.5, zz)
        dz += g(y - 517, 14) * 2.7 * ease(0, 16, u) * ease(0.1, 0.75, zz)
        dz += g(y - 529, 13) * 3.5 * ease(0, 13, u) * ease(0.4, -0.27, zz)
        dz -= g(y - 465, 15) * 2.15 * g(xx - 0.67, 0.24) * ease(0.01, 0.7, zz)
        # Slightly fuller temples at the far cheek, fade before the orbit.
        dx += g(y - 394, 33) * g(xx - 0.89, 0.095) * ease(0.05, 0.39, zz) * 1.28
        dz += g(y - 377, 19) * g(x, 11) * 1.55
        dz -= g(y - 500, 8) * g(x, 9) * 0.8
        dz += g(y - 486, 2.94) * g(x, 7) * 1.41
    return np.c_[x + np.sign(x) * dx, y, z + dz]


def bed(x, y):
    # Asymmetric corneal arc, steeper towards the outer canthus.
    d = x - 57.5
    return (
        96.7
        - 0.337 * d
        - 0.0102 * d * d
        - 0.0077 * (y - 390.5) ** 2
        - 0.0069 * d * d * ease(0, 36, d)
        + (1.92 * g(d - 30, 12) if stage >= 3 else 0.0)
    )


def sidekey(k, s, top):
    side = ".L" if s == 1 else ".R"
    if k in ["Blink" + side, ("Upper" if top else "Lower") + side]:
        return "shut"
    return k if k in ("Smile", "Resolve") else "rest"


def margin(t, top, k, s):
    f = sidekey(k, s, top)
    paths = trace["paths"]["right" if s > 0 else "left"]
    a = np.maximum(0, np.sin(pi * t))
    # More length along the steep outer return of the inferior margin.
    X = 29 + 61.45 * t + 2.85 * a * t
    u = 29 + (X - 29) * (60 / 61.45)
    Y = curve(u, trace["columns"], paths["upper" if top else "lower"])
    if stage >= 3:
        if top:
            Y -= 0.53 * g(t - 0.14, 0.21) + 0.18 * g(t - 0.58, 0.4)
        else:
            Y += 0.19 * g(t - 0.32, 0.28) - 0.85 * g(t - 0.86, 0.17)
        X -= 0.65 * g(t - 0.86, 0.26)
    if f == "shut":
        Y = 399.4 - 16.1 * t + 12.85 * a + 0.15 * (1 - 2 * int(top)) * a
    else:
        Y += (-0.60 if top else 0.26) * a
        if f == "Smile":
            Y += (0.6 if top else -3.4) * a - 1.08 * t
        if f == "Resolve":
            Y += (3.72 - 1.41 * t if top else -1.15) * a
    return X, Y


def socket(obj, p, k):
    for s in [1, -1]:
        for high in [True, False]:
            label = ("Upper" if high else "Lower") + "Lid" + (".L" if s == 1 else ".R")
            ids = groups[label].reshape(14, 54)
            u = (np.arange(54) if high else 54 - np.arange(54)) / 54
            t = u * 0.22 + 0.78 * (0.5 - 0.5 * np.cos(pi * u))
            x, y = margin(t, high, k, s)
            old = p[ids[-2]]
            offsets = np.c_[s * x, y, bed(x, y) + 2.06] - old
            for row, r in enumerate(
                [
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
                    0,
                ]
            ):
                j = ids[row]
                p[j] += offsets * (1 - ease(0, 0.88, r))
                X, Y, Z = p[j].T
                if row == 13:
                    Z[:] = bed(abs(X), Y) - 1.3
                elif row == 12:
                    Z[:] = bed(abs(X), Y) + 2.06
                else:
                    # Turn the margin into the orbit, maintaining clearance
                    # on the sclera through aperture and expression changes.
                    surface = bed(abs(X), Y)
                    exposed = (
                        ease(17, 26, abs(X))
                        * ease(100, 89, abs(X))
                        * ease(29, 19, abs(Y - 393))
                    )
                    Z[:] += (
                        np.maximum(0, surface + 1.16 - Z) * exposed * ease(0.87, 0.4, r)
                    )
                p[j, 2] = Z
    if stage >= 3:
        # Fair the superior orbital rim into the bridge and forehead.
        # This band lies below the brow and above the mobile upper margin.
        X, Y, Z = p.T
        u = abs(X)
        bridge = 138 - 0.00438 * u**2 - 0.000000055 * u**4
        fall = curve(
            Y, [340, 350, 362, 370, 375, 379, 385, 391], [0, 0, 1, 3, 5, 9, 16, 23]
        )
        target = bridge - fall
        zone = (
            ease(0, 20, u)
            * ease(94, 63, u)
            * ease(332, 360, Y)
            * ease(386, 376, Y)
            * ease(58, 95, Z)
        )
        Z += zone * np.maximum(0, target - Z)
    return p


def uvMap(obj):
    result = np.zeros((len(obj.data.vertices), 2))
    for j, l in enumerate(obj.data.loops):
        result[l.vertex_index] = obj.data.uv_layers.active.data[j].uv
    return result


def orb(obj, p, k, s):
    kind = obj.name.split(".")[0]
    gaze = {"GazeLeft": -5, "GazeRight": 5}.get(k, 0)
    if kind == "Ocular":
        a, b = (mapped - 0.5).T * 2
        if stage >= 2:
            b = -b
        x = 59.8 + 37.5 * a
        y = 394.8 + 26 * b - 6 * a
        z = bed(x, y) - 5 * ease(0.87, 1, np.hypot(a, b))
    else:
        cx, cy, rx, ry, skew = trace["paths"]["right" if s > 0 else "left"]["disc"]
        if stage >= 2:
            cy += 0.23
        if kind == "Iris":
            a, b = (mapped - 0.5).T / 0.499
            if stage >= 2:
                b = -b
            y = cy + ry * b
            x = cx + s * (rx * a + gaze) + skew * (y - cy)
            z = bed(x, y) + 0.40 + 0.30 * (1 - a * a - b * b)
        else:
            # Smaller highlight and a vertical pupil. Move the physical
            # corneal glints as a group with the gaze keys.
            start = 0
            for n, dx, dy, size, h in [
                (41, -0.8, -1.85, 0.84, 0.93),
                (41, 1.45, -0.65, 0.82, 1.0),
                (81, 0.2, 0.54, 0.87, 0.95),
                (81, 0.2, 0.54, 0.84, 0.95),
                (81, 9.7, -1, 0.95, 0.90),
                (41, -7, 8, 0.82, 0.88),
            ]:
                region = slice(start, start + n)
                a, b, _ = p[region].T - p[start, :, None]
                y = cy + dy + size * b
                x = cx + s * (dx + gaze + size * a) + skew * (y - cy)
                p[region] = np.c_[s * x, y, bed(x, y) + h]
                start += n
            return p
    return np.c_[s * x, y, z]


def grid(n, m):
    return np.tile(np.linspace(0, 1, n), m), np.repeat(np.linspace(0, 1, m), n)


def lidMesh(p, k, s, top):
    closed = sidekey(k, s, top) == "shut"
    t, v = grid(65, 5) if top else grid(57, 3)
    x, y = margin(t, top, k, s)
    if top:
        w = curve(
            t,
            [0, 0.075, 0.17, 0.31, 0.49, 0.7, 0.85, 1],
            [0.18, 2.62, 5.25, 6.02, 6.15, 7.3, 7.2, 5.9],
        )
        if stage >= 2:
            w = curve(
                t,
                [0, 0.08, 0.16, 0.32, 0.51, 0.73, 0.9, 1],
                [0.24, 3.5, 6.4, 7.6, 7.4, 8.15, 7.85, 6.8],
            )
            if stage >= 3:
                w += 0.8 * g(t - 0.33, 0.29) + 1.8 * g(t - 0.85, 0.22)
            if stage >= 4:
                w += (
                    0.92 * g(t - 0.13, 0.08)
                    - 1.1 * g(t - 0.43, 0.23)
                    - 1.3 * g(t - 0.82, 0.13)
                )
                w += 0.92 * ease(0.935, 0.997, t)
        if closed:
            w = w * 0.61
        Y = y + 0.78 - v * w
    else:
        w = 0.15 + 1.54 * t**3
        Y = y - 0.26 + v * w
    z = bed(x, Y) + 3.3 + 0.45 * np.sin(v * pi)
    if top and stage >= 2:
        z += 3.8 * v
    p[: len(t)] = np.c_[s * x, Y, z]
    if top:
        t, v = grid(49, 3)
        x, y = margin(0.04 + 0.91 * t, top, k, s)
        y -= (3.8 + 8.6 * np.sin(t * pi) ** 0.86) * (0.54 if closed else 1) + v * (
            0.12 + 1.32 * np.sin(pi * t)
        )
        if stage >= 3:
            y += 1.44 * np.sin(pi * t) * v + 0.8 * (1 - t)
        if stage >= 4:
            # Separate the fine crease from the solid lash band in depth
            # and follow the inner rise of the eyelid in the drawing.
            y0 = margin(0.04 + 0.91 * t, top, k, s)[1]
            y = y0 - (
                (5.7 + 10.9 * np.sin(t * pi) ** 0.9 - 4 * t) * (0.48 if closed else 1)
                + v * (0.1 + 1.04 * np.sin(pi * t))
            )
        if stage >= 5 and not closed:
            # The crease follows the roof of the orbit. At 02 the gap
            # shrinks from ~13 near the nose to 10 above the outer rim.
            crease = curve(
                x,
                [31, 35, 40, 45, 52, 60, 67, 73, 80, 87],
                [385.8, 382.0, 377.8, 375.6, 373.8, 372.1, 371.7, 371.74, 372.2, 374.4],
            )
            y = (
                crease
                + (y0 - margin(0.04 + 0.91 * t, top, "Basis", s)[1]) * 0.5
                - v * (0.08 + 1.22 * np.sin(pi * t) ** 0.85)
            )
        p[325:] = np.c_[s * x, y, bed(x, y) + (5.65 if stage >= 2 else 4.4)]
    else:
        t, v = grid(23, 3)
        x, y = margin(0.68 + 0.32 * t, top, k, s)
        x += 3.25 * v * t * t
        y += v * 1.16 * t - 0.3
        p[171:] = np.c_[s * x, y, bed(x, y) + 4.04]
    return p


def lashes(p, k, s, top):
    closed = sidekey(k, s, top) == "shut"
    u, v = grid(16, 4)
    data = (
        [
            (0.085, -3.2, 1.8, 0.62),
            (0.29, 5.4, -5.3, 0.74),
            (0.59, 7.4, -6.3, 1.4),
            (0.67, 9.6, -9.5, 2.5),
            (0.78, 12.5, -7.8, 2.8),
            (0.87, 13.9, -6.4, 3.5),
            (0.953, 23, -6.4, 6.9),
            (0.99, 8, 3.6, 2.4),
        ]
        if top
        else [
            (0.21, -1.3, 1.5, 0.26),
            (0.33, -0.35, 1.8, 0.35),
            (0.45, 0.42, 2, 0.38),
            (0.56, 1.1, 3.4, 0.58),
            (0.64, 2, 3.9, 0.95),
            (0.731, 3, 3.2, 0.89),
            (0.8, 3.9, 3.3, 1.36),
            (0.86, 4.2, 1.9, 1.18),
            (0.925, 4.9, 1.3, 1.53),
        ]
    )
    if stage >= 2 and top:
        data = [
            (0.08, -2, -1, 0.52),
            (0.28, 5.2, -3, 0.6),
            (0.46, 5.9, -4.5, 1.42),
            (0.62, 10.2, -9.86, 2.63),
            (0.75, 11.81, -8.25, 3.51),
            (0.84, 13.85, -7.1, 4.0),
            (0.92, 25.1, -4.75, 9.4),
            (0.986, 9.1, 5.05, 3.12),
        ]
    if stage >= 4 and top:
        data = [
            (0.05, -1.4, -1.9, 0.44),
            (0.28, 6.4, -3, 0.5),
            (0.50, 5.8, -4.6, 1.16),
            (0.624, 11.7, -8.2, 2.65),
            (0.78, 13.2, -6.0, 3.65),
            (0.864, 15.9, -5.2, 3.7),
            (0.93, 25.6, -1.2, 10.6),
            (0.978, 10.6, 5.03, 5.43),
        ]
    for j, (a, dx, dy, w) in enumerate(data):
        x, y = margin(np.array([a]), top, k, s)
        width = (v - 0.5) * w * ((1 - u) ** 1.34 + 0.012)
        if closed and top:
            dy = 3.55 if j < 6 else 1.5
        x0 = x[0]
        y0 = y[0] + (-3.6 if top and not closed else -1.9 if top else 0.2)
        X = x0 + u * dx + width * (0.40 if top else 1)
        Y = y0 + dy * (0.42 * u + 0.58 * u * u) + width * (1 if top else -0.37)
        if top and j == 6:
            Y += 2.2 * np.sin(u * pi)
        if stage >= 5 and top and closed:
            # Keep the tips on the descending side of a closed lid.
            # Distribute each root along the outer third, with a short
            # return rather than a spike where the outer corners meet.
            if 1 <= j <= 5 or j == 7:
                X = x0 + 0.7 * u * dx + 0.3 * width
                Y = (
                    y[0]
                    - 0.45
                    + (2.2 + 0.51 * j) * (0.89 * u + 0.11 * u * u)
                    + 0.6 * width
                )
            if j == 6:
                Y += 1.48 * (1 - u)
        Z = (
            bed(x0, y0)
            + 3.58
            + (6.6 if top else 1.7) * np.sin(u * pi * 0.69)
            - u * dx * 0.15
        )
        if top and stage >= 2:
            Z += 1.6 + 1.1 * (1 - u)
            if not closed:
                Y += 1.45 * (1 - u)
                if j == 6:
                    Y -= 0.7
                if stage >= 3:
                    Y -= 0.52 + u * 1.28
                    if j == 7:
                        Y += 1.82
                    if stage >= 4:
                        if j == 7:
                            Y += 0.6 * (1 - u)
                        if j == 6:
                            Y -= 0.68 * np.sin(pi * u)
                        if j in (3, 4, 5):
                            Y -= 1.7 * np.sin(pi * u)
        p[j * 64 : (j + 1) * 64] = np.c_[s * X, Y, Z]
    return p


def brow(p, orig, s):
    # Reprofile the arch and its four filament strips. Keep the old
    # expression offsets and contact depth against the brow bone.
    data = trace["paths"]["right" if s > 0 else "left"]
    x = np.abs(orig[:, 0])
    t, v = grid(58, 5)
    weights = [v]
    for j in range(4):
        weights.append(0.12 + j * 0.186 + grid(43, 2)[1] * 0.087)
    v = np.concatenate(weights)
    u = 21 + (x - x[0]) * (84 / (x[57] - x[0]))
    target = v * curve(u, trace["browX"], data["browTop"]) + (1 - v) * curve(
        u, trace["browX"], data["browBottom"]
    )
    shift = p[:, 1] - orig[:, 1]
    if stage >= 2:
        p[:, 0] = s * u
    else:
        p[:, 0] += s * (u - x)
    p[:, 2] += 0.84 + (x - u) * (0.44 + 1.08 * (x / 106) ** 3)
    p[:, 1] = target + shift
    return p


def change(o, xyz, k, orig):
    group = o.name.split(".")[0]
    s = 1 if o.name.endswith(".L") else -1
    if group in ["Iris", "Reflections", "Ocular"]:
        return orb(o, xyz, k, s)
    if group in ["Upper lid", "Lower lid"]:
        return lidMesh(xyz, k, s, group == "Upper lid")
    if group in ["Lashes", "Silks"]:
        return lashes(xyz, k, s, group == "Lashes")
    p = skull(xyz, o.name)
    if group == "Brows":
        return brow(p, orig, s)
    if group == "Serena • Head":
        return socket(o, p, k)
    return p


def seat(obj, coords, key):
    # Depth of contact is evaluated on the actual local skin at authoring
    # time for each shape key. This does not depend on any render camera.
    from mathutils.bvhtree import BVHTree

    if obj.name.split(".")[0] not in ["Upper lid", "Brows", "Lashes"]:
        return coords
    k = key
    if k.startswith("Upper"):
        k = k.replace("Upper", "Blink")
    if k not in skinTrees:
        skin = read(head.data.shape_keys.key_blocks[k].data)
        skinTrees[k] = BVHTree.FromPolygons(skin.tolist(), faces, all_triangles=False)
    tree = skinTrees[k]
    if is_brow := (obj.name.startswith("Brows") and key == "Basis" and stage >= 3):
        blink = "Blink" + obj.name[-2:]
        if blink not in skinTrees:
            skinTrees[blink] = BVHTree.FromPolygons(
                read(head.data.shape_keys.key_blocks[blink].data).tolist(), faces
            )
        shut = skinTrees[blink]
    isBrow = obj.name.startswith("Brows")
    for i, (x, y, z) in enumerate(coords):
        pt = tree.ray_cast((x, y, 200), (0, 0, -1), 180)[0]
        if pt is None:
            continue
        if isBrow:
            depth = pt.z
            if is_brow:
                q = shut.ray_cast((x, y, 200), (0, 0, -1), 180)[0]
                if q:
                    depth = max(depth, q.z)
            coords[i, 2] = depth + 1.48 + (0.19 if i >= 290 else 0)
        else:
            clearance = 0.92 if obj.name.startswith("Lashes") else 0.53
            if stage >= 4 and obj.name.startswith("Upper lid"):
                clearance = 1.85 if i < 325 else 1.0
            coords[i, 2] = max(z, pt.z + clearance)
    if stage >= 3 and isBrow:
        # Do not reproduce small individual facets in the eyebrow silhouette.
        i = 0
        for count in [58] * 5 + [43] * 8:
            strip = coords[i : i + count, 2]
            v = np.pad(strip, 3, mode="edge")
            strip[:] = np.maximum(
                strip - 0.34,
                np.convolve(
                    v, [0.07, 0.11, 0.17, 0.30, 0.17, 0.11, 0.07], mode="valid"
                ),
            )
            i += count
    return coords


bpy.ops.wm.open_mainfile(filepath=str(file))
scene = bpy.context.scene
head = scene.objects["Serena • Head"]
groups = {
    g.name: np.array(
        [
            v.index
            for v in head.data.vertices
            if any(a.group == g.index for a in v.groups)
        ]
    )
    for g in head.vertex_groups
}
objs = [o for o in scene.objects if o.type == "MESH"]
faces = [list(poly.vertices) for poly in head.data.polygons]
skinTrees = {}
for o in sorted(objs, key=lambda a: a != head):
    orig = read(o.data.vertices)
    if o.name.startswith(("Iris", "Ocular")):
        mapped = uvMap(o)
    if o.data.shape_keys:
        for k in o.data.shape_keys.key_blocks:
            pt = change(o, read(k.data), k.name, orig)
            write(k.data, seat(o, pt, k.name) if stage >= 2 else pt)
    pt = change(o, orig.copy(), "Basis", orig)
    write(o.data.vertices, seat(o, pt, "Basis") if stage >= 2 else pt)
    o.data.update()


def toneEyes():
    # Author a paler lower arc, a short lilac pupil and an umber lash
    # shadow across the sclera in UV space. No source pixels sampled.
    for n in ["Lagoon", "Sclera"]:
        tex = next(
            q for q in bpy.data.materials[n].node_tree.nodes if q.type == "TEX_IMAGE"
        )
        old = tex.image
        w, h = old.size
        data = np.empty(w * h * 4, "f")
        old.pixels.foreach_get(data)
        data = data.reshape((h, w, 4))
        y, x = np.mgrid[-1 : 1 : h * 1j, -1 : 1 : w * 1j]
        c = data[:, :, :3]

        def tint(rgb, t):
            a = t[..., None]
            c[:] = c * (1 - a) + np.array(rgb)[None, None, :] * a

        if n == "Lagoon":
            r = np.hypot(x, y)
            tint([0.5, 0.89, 0.89], 0.4 * g(r - 0.67, 0.39) * ease(0.24, -0.52, y))
            tint([1, 0.997, 0.85], 0.82 * g(y + 0.81, 0.16) * g(x, 0.44))
            tint([0.45, 0.35, 0.52], 0.54 * g(x, 0.26) * g(y, 0.36))
            if stage >= 4:
                tint([0.32, 0.22, 0.41], 0.67 * ease(0.33, 0.24, np.hypot(x, y * 0.61)))
                tint([0.82, 0.95, 0.955], 0.34 * g(r - 0.7, 0.29) * ease(0.3, -0.52, y))
            tint([0.11, 0.12, 0.26], 0.22 * ease(-0.11, 0.41, y))
            tint([0.32, 0.45, 0.63], 0.35 * ease(0.85, 1, r) * ease(0.1, -0.7, y))
        else:
            tint([0.68, 0.59, 0.68], 0.66 * ease(0.06, 0.23, y))
        img = bpy.data.images.new(n + " • 063", w, h, alpha=False)
        img.pixels.foreach_set(data.ravel())
        img.pack()
        tex.image = img
        if not old.users:
            bpy.data.images.remove(old)


if stage >= 3:
    toneEyes()
bpy.context.preferences.filepaths.save_version = 0
camera = scene.objects["Study 0"]
cam = camera.copy()
cam.data = camera.data.copy()
cam.data.name = cam.name = "Study 28 weak perspective"
camera.users_collection[0].objects.link(cam)
angle = math.radians(28)
cam.location = (math.sin(angle) * 3.68, -math.cos(angle) * 3.68, 0)
cam.rotation_euler = (-cam.location).to_track_quat("-Z", "Y").to_euler()
cam.data.type = "PERSP"
cam.data.lens = cam.data.sensor_width * 3.68 / (404 * unit)
for camera in scene.objects:
    if camera.type == "CAMERA" and camera.data.type == "ORTHO":
        camera.data.ortho_scale = 404 * unit
bpy.context.view_layer.update()
name = str(root / "assets/characters/v063/Serena-C")
bpy.ops.wm.save_as_mainfile(filepath=name + ".blend", compress=True)
bpy.ops.object.select_all(action="DESELECT")
for o in objs:
    o.select_set(True)
    if o.data.shape_keys:
        o.data.shape_keys.animation_data_clear()
bpy.context.view_layer.objects.active = head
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
print("SAVED", name, "sculpt", stage)
