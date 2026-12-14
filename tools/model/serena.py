"""Serena • three-view sculpt, joints, cloth and hair. Source dimensions in docs/v06/design."""

import sys, os

sys.path.insert(0, os.getcwd() + "/tools/model")
import forge as F
from forge import *

# projected y using 742px from head to floor, model height 1.57m at scale 1.14
bones = {
    "hips": (None, (0, 0.86, 0), 0.12),
    "spine": ("hips", (0, 0.957, 0), 0.13),
    "chest": ("spine", (0, 1.095, 0), 0.145),
    "neck": ("chest", (0, 1.277, 0), 0.062),
    "head": ("neck", (0, 1.34, 0), 0.176),
}
for s, h in [(-1, "right"), (1, "left")]:

    def joint(n, parent, x, y, z, l):
        bones[h + n] = (
            parent if parent in ["hips", "chest", "head"] else h + parent,
            (s * x, y, z),
            l,
        )

    joint("UpperLeg", "hips", 0.0772, 0.86, 0, 0.353)
    joint("LowerLeg", "UpperLeg", 0.0772, 0.507, 0, 0.4155)
    joint("Foot", "LowerLeg", 0.0772, 0.0915, 0, 0.04)
    joint("Shoulder", "chest", 0.057, 1.245, 0, 0.05)
    joint("UpperArm", "Shoulder", 0.155, 1.253, 0, 0.076)
    joint("LowerArm", "UpperArm", 0.421, 1.253, 0, 0.054)
    joint("Hand", "LowerArm", 0.636, 1.253, 0, 0.027)
    for j, f in enumerate(["Index", "Middle", "Ring", "Little", "Thumb"]):
        for k, suf in enumerate(["Proximal", "Intermediate", "Distal"]):
            joint(
                f + suf,
                "Hand" if k == 0 else f + ["Proximal", "Intermediate"][k - 1],
                (0.704 if j != 4 else 0.66) + [0, 0.031, 0.052][k],
                1.253,
                (1.5 - j) * 0.017 if j != 4 else 0.031,
                0.016,
            )
    joint("Socket", "Hand", 0.7, 1.235, 0, 0.027)
    joint("Locks", "head", 0.065, 1.427, -0.058, 0.069)
    joint("Ends", "Locks", 0.117, 1.222, -0.145, 0.094)
    joint("Ribbon", "hips", 0.15, 0.976, -0.035, 0.106)
    joint("Pleat", "hips", 0.083, 0.948, 0.02, 0.09)
begin("Serena", bones, ["serena", "head", "parts"])
# Skull sampled from bald view, with flattened orbit, upper cheek, tapered chin, projecting lip and nose bridge.
profile = [
    (1.339, 0.002, 0.066, 0.072),
    (1.344, 0.013, 0.049, 0.081),
    (1.355, 0.032, 0.008, 0.082),
    (1.37, 0.05, -0.037, 0.0835),
    (1.389, 0.064, -0.071, 0.085),
    (1.408, 0.073, -0.094, 0.086),
    (1.425, 0.077, -0.103, 0.086),
    (1.438, 0.079, -0.106, 0.086),
    (1.452, 0.08, -0.106, 0.089),
    (1.468, 0.081, -0.104, 0.089),
    (1.492, 0.079, -0.099, 0.082),
    (1.521, 0.068, -0.082, 0.065),
    (1.543, 0.042, -0.058, 0.038),
    (1.556, 0.003, -0.023, -0.007),
]


def surface(x, y):
    r, rear, z = grad(profile, y)
    a = abs(x) / r
    g = lambda w, h, c: exp(-((x / w) ** 2) - ((y - c) / h) ** 2)
    z -= 0.030 * a * a + 0.005 * a**4
    z -= 0.004 * exp(-(((abs(x) - 0.034) / 0.021) ** 2) - ((y - 1.425) / 0.012) ** 2)
    return (
        z
        + 0.0128 * g(0.010, 0.007, 1.396)
        + 0.0045 * g(0.008, 0.018, 1.409)
        + 0.0018 * g(0.015, 0.004, 1.373)
    )


def head():
    def skull(u, v):
        a = (u - 0.5) * 2 * pi
        y = 1.339 + 0.217 * v
        r, rear, front = grad(profile, y)
        x = sin(a) * r
        f = surface(x, y)
        mid = front - 0.046
        z = (
            mix(rear, mid, 1 + cos(a))
            if cos(a) < 0
            else mix(mid, f, smooth(0, 0.47, cos(a)))
        )
        return x, y, z

    grid(40 if F.lo else 78, 27 if F.lo else 53, skull, skin, "head")
    for s in [-1, 1]:
        band(
            [
                (1.383, 0.002, 0.004, -0.002, s * 0.072),
                (1.396, 0.009, 0.009, 0.003, s * 0.078),
                (1.419, 0.012, 0.013, 0.0, s * 0.079),
                (1.43, 0.006, 0.008, -0.001, s * 0.08),
                (1.431, 0.001, 0.002, -0.001, s * 0.08),
            ],
            blush,
            "head",
            12,
        )

        def eye(u, v):
            x = 0.0125 + 0.047 * u
            cy = 1.419 + 0.0065 * u
            a = max(0.01, sin(pi * u)) ** 0.68
            y = cy + a * mix(-0.0077, 0.0107, v)
            return s * x, y, surface(x, y) + 0.00125 + 0.0016 * a * sin(v * pi)

        def blink(p, u, v):
            x, y, z = p
            yc = 1.4175 + 0.007 * u - 0.0035 * sin(pi * u)
            return {
                "Blink": (
                    x,
                    yc + (y - (1.419 + 0.008 * u)) * 0.015,
                    surface(x, yc) + 0.0014,
                )
            }

        grid(
            20 if F.lo else 32, 7 if F.lo else 12, eye, iris, "head", s < 0, shape=blink
        )

        def lid(u, v):
            t = min(u * 1.24, 1)
            x = 0.012 + 0.06 * u
            a = max(0.006, sin(pi * t)) ** 0.68
            y = 1.419 + 0.0065 * t + 0.0107 * a
            if u > 0.55:
                y = max(y, 1.4306 + 0.009 * (u - 0.87))
            y += (v - 0.38) * (0.00065 + 0.0038 * sin(pi * u) ** 0.76)
            return s * x, y, surface(x, y) + 0.0029

        def shut(p, u, v):
            x, y, z = p
            t = min(1, u * 1.24)
            yc = (
                1.4175
                + 0.007 * t
                - 0.0035 * sin(pi * t)
                + max(0, u - 0.806) * 0.033
                + (v - 0.4) * 0.0027
            )
            return {"Blink": (x, yc, surface(x, yc) + 0.0031)}

        grid(28, 2, lid, lash, "head", s < 0, shape=shut)
        for j in range(4):

            def flick(u, v):
                x = 0.044 + j * 0.0048 + 0.009 * u
                y = (
                    1.4305
                    + 0.002 * j * 0.16
                    + (0.004 + j * 0.0008) * u
                    + (v - 0.5) * 0.003 * (1 - u)
                )
                return s * x, y, surface(x, y) + 0.0033

            grid(
                4,
                1,
                flick,
                lash,
                "head",
                s < 0,
                shape=lambda p, u, v: {"Blink": (p[0], p[1] - 0.0105, p[2])},
            )

        def lower(u, v):
            x, y, z = eye(u, 0)
            return x, y + (v - 0.4) * (0.00042 + 0.0007 * u), z + 0.00032

        grid(22, 1, lower, lip, "head", s < 0, shape=blink)

        def browArc(u, v):
            x = 0.012 + 0.051 * u
            y = (
                1.444
                + 0.008 * u
                + 0.0048 * sin(pi * u)
                + (v - 0.5) * (0.0027 * sin(pi * u) ** 0.6 + 0.0007)
            )
            return s * x, y, surface(x, y) + 0.0028

        grid(
            15,
            2,
            browArc,
            line,
            "head",
            s < 0,
            shape=lambda p, u, v: {"Focus": (p[0], p[1] - 0.004 * (1 - u), p[2])},
        )

    def mouth(u, v):
        x = (u - 0.5) * 0.025
        y = 1.372 + 0.00087 * (2 * u - 1) ** 2 + 0.00114 * (v - 0.5) * sin(pi * u)
        return x, y, surface(x, y) + 0.001

    grid(
        18,
        2,
        mouth,
        lip,
        "head",
        shape=lambda p, u, v: {
            "Breath": (p[0], p[1] - 0.006 * sin(pi * u) * (1 - v), p[2] + 0.0003),
            "Smile": (p[0], p[1] + 0.0027 * (u * 2 - 1) ** 2, p[2]),
        },
    )


def coiffure():
    def cap(u, v):
        a = 2 * pi * u
        q = 0.018 + v * (1.93 - 0.56 * cos(a))
        return (
            0.096 * sin(q) * sin(a),
            1.451 + 0.113 * cos(q),
            -0.009 + 0.109 * sin(q) * cos(a),
        )

    grid(size(56), size(24), cap, hair, "head", True)
    bangs = [
        [
            (-0.009, 1.558, 0.017, 0.005),
            (-0.016, 1.53, 0.081, 0.025),
            (-0.01, 1.482, 0.103, 0.025),
            (0.003, 1.443, 0.103, 0.016),
            (0.026, 1.404, 0.099, 0.0001),
        ],
        [
            (-0.003, 1.556, 0.018, 0.005),
            (0.022, 1.525, 0.088, 0.022),
            (0.045, 1.477, 0.093, 0.025),
            (0.069, 1.45, 0.074, 0.015),
            (0.114, 1.438, 0.046, 0.0001),
        ],
        [
            (-0.008, 1.557, 0.016, 0.009),
            (-0.034, 1.529, 0.075, 0.023),
            (-0.051, 1.477, 0.09, 0.023),
            (-0.071, 1.448, 0.077, 0.013),
            (-0.109, 1.431, 0.063, 0.0001),
        ],
        [
            (0.003, 1.55, 0.064, 0.004),
            (0.011, 1.508, 0.105, 0.013),
            (0.013, 1.47, 0.11, 0.012),
            (0.002, 1.432, 0.111, 0.0001),
        ],
        [
            (-0.025, 1.546, 0.051, 0.005),
            (-0.03, 1.507, 0.102, 0.011),
            (-0.047, 1.472, 0.103, 0.011),
            (-0.088, 1.446, 0.095, 0.0001),
        ],
    ]
    for j, path in enumerate(bangs):
        strand(
            [(x, y, z, w, w * 0.42) for x, y, z, w in path],
            hair if j != 3 else pearl,
            "head",
            steps=23,
        )
    for s, h in [(-1, "right"), (1, "left")]:
        for j in range(3):
            strand(
                [
                    (s * 0.04, 1.532, 0.071, 0.0001, 0.0001),
                    (s * (0.052 + j * 0.008), 1.48, 0.098, 0.009, 0.005),
                    (s * (0.081 + j * 0.005), 1.442, 0.081, 0.007, 0.005),
                    (s * (0.121 + 0.012 * j), 1.425 + 0.022 * j, 0.072, 0.0001, 0.0001),
                ],
                hair if j != 1 else pearl,
                "head",
                steps=16,
            )
        strand(
            [
                (s * 0.089, 1.474, 0.036, 0.001, 0.002),
                (s * 0.118, 1.393, 0.045, 0.004, 0.004),
                (s * 0.156, 1.35, 0.052, 0.003, 0.002),
                (s * 0.162, 1.39, 0.053, 0.001, 0.001),
                (s * 0.143, 1.401, 0.052, 0.0001, 0.0001),
            ],
            hair,
            "head",
            steps=20,
        )
        for i in range(4):
            x = 0.077 + 0.005 * i
            strand(
                [
                    (s * 0.032, 1.54, 0.026, 0.013, 0.009),
                    (s * x, 1.495, 0.042, 0.019, 0.013),
                    (s * x, 1.423, 0.051 - i * 0.014, 0.023, 0.012),
                    (s * (x - 0.011), 1.39 - i * 0.02, 0.07 - 0.011 * i, 0.012, 0.007),
                    (
                        s * (x - 0.032 + 0.006 * i),
                        1.375 - 0.021 * i,
                        0.085 - 0.011 * i,
                        0.0001,
                        0.0001,
                    ),
                ],
                lilac if i == 3 else hair,
                "head",
            )
        for j in range(2):
            strand(
                [
                    (s * 0.08, 1.451, 0.015, 0.011, 0.014),
                    (s * 0.088, 1.387, 0.056, 0.021, 0.013),
                    (s * 0.085, 1.311, 0.102, 0.015, 0.01),
                    (s * (0.116 - 0.032 * j), 1.255 - 0.018 * j, 0.132, 0.012, 0.008),
                    (s * (0.109 - 0.06 * j), 1.208 - 0.029 * j, 0.161, 0.0001, 0.0001),
                ],
                hair if j == 0 else lilac,
                "head",
                steps=20,
            )

        def bind(p, u, v):
            if v < 0.52:
                return blend("head", h + "Locks", smooth(0.14, 0.52, v))
            return blend(h + "Locks", h + "Ends", smooth(0.52, 0.89, v))

        for j in range(8 if F.lo else 13):
            w = (j % 8) / 7
            outer = j > 7
            x = 0.004 + w * 0.143
            y = 0.916 + 0.105 * (sin(4 * j + s) * 0.5 + 0.5) + 0.054 * w + outer * 0.068
            z = -0.212 + w * 0.156 - outer * 0.081
            path = [
                (0.012 + 0.019 * w, 1.557 - 0.016 * w, -0.013, 0.007, 0.005),
                (
                    0.016 + 0.069 * w,
                    1.505,
                    -0.109 + 0.061 * w - outer * 0.014,
                    0.026,
                    0.017,
                ),
                (
                    0.016 + w * 0.091,
                    1.389,
                    -0.136 + 0.104 * w - outer * 0.027,
                    0.039,
                    0.022,
                ),
                (0.042 + w * 0.103, 1.285, z + 0.061, 0.041, 0.022),
                (-0.006 + x + sin(j) * 0.036, 1.196, z - 0.011, 0.037, 0.019),
                (
                    x * 1.34 + 0.044 * sin(j - 0.62),
                    y + 0.125,
                    z - 0.042 + 0.047 * sin(j),
                    0.028,
                    0.017,
                ),
                (x * 1.37 + 0.047 * cos(j + 0.41), y + 0.043, z - 0.067, 0.016, 0.009),
                (x * 1.38 - 0.014, y - 0.041 * (1 - w), z - 0.028, 0.00012, 0.00012),
            ]
            strand(
                [(s * a, b, c, d, e) for a, b, c, d, e in path],
                [hair, hair, lilac, hair, pearl][j % 5],
                bind,
                steps=23,
            )
        for i in range(4):
            strand(
                [
                    (s * 0.082, 1.463, 0.031, 0.008, 0.009),
                    (s * 0.111, 1.497 - i * 0.012, 0.024, 0.015, 0.009),
                    (s * (0.124 + i * 0.011), 1.54 - i * 0.023, 0.011, 0.010, 0.008),
                    (
                        s * (0.138 + i * 0.014),
                        1.576 - i * 0.033,
                        -0.003,
                        0.00012,
                        0.00012,
                    ),
                ],
                feather if i % 2 else purple,
                "head",
            )
        star(s * 0.093, 1.48, 0.072, 0.022, 0.036, "head")
        for j in range(2):
            x = s * (0.113 + j * 0.006)
            y = 1.352 + j * 0.031
            trim(
                [(x, 1.473, 0.069), (x, 1.416, 0.087), (x + s * 0.006, y, 0.086)],
                gold,
                "head",
                0.0014,
            )
            strand(
                [
                    (x + s * 0.006, y, 0.086, 0.003, 0.003),
                    (x + s * 0.008, y - 0.041, 0.086, 0.005, 0.004),
                    (x + s * 0.01, y - 0.046, 0.086, 0.0001, 0.0001),
                ],
                gold,
                "head",
            )
    strand(
        [
            (-0.043, 1.537, 0.052, 0.001, 0.001),
            (-0.01, 1.571, 0.028, 0.006, 0.005),
            (0.006, 1.585, 0.014, 0.003, 0.002),
            (0.042, 1.559, 0.037, 0.0001, 0.0001),
        ],
        pearl,
        "head",
        steps=16,
    )


def outfit():
    def torso(p, u, v):
        if p[1] < 1.05:
            return blend("hips", "spine", smooth(0.9, 1.05, p[1]))
        return blend("spine", "chest", smooth(1.05, 1.165, p[1]))

    main = [
        (0.8, 0.115, 0.084, 0, 0),
        (0.85, 0.159, 0.099, 0, 0),
        (0.92, 0.145, 0.095, 0, 0),
        (0.998, 0.107, 0.076, 0, 0),
        (1.045, 0.103, 0.076, 0.003, 0),
        (1.1, 0.118, 0.084, 0.008, 0),
        (1.144, 0.138, 0.102, 0.013, 0),
        (1.177, 0.144, 0.115, 0.016, 0),
        (1.209, 0.151, 0.101, 0.011, 0),
        (1.251, 0.16, 0.078, 0.0, 0),
        (1.277, 0.097, 0.059, 0, 0),
        (1.295, 0.046, 0.044, 0, 0),
    ]

    def front(x, y):
        w, d, z, o = grad(main, y)
        return z + d * sqrt(max(0.001, 1 - (x / w) ** 2)) + 0.003

    band(main, navy, torso, 36)
    band(
        [
            (1.256, 0.043, 0.042, 0, 0),
            (1.327, 0.036, 0.038, 0, 0),
            (1.366, 0.038, 0.04, 0.003, 0),
        ],
        skin,
        "neck",
    )
    band(
        [
            (1.244, 0.096, 0.096, 0, 0),
            (1.285, 0.056, 0.057, 0, 0),
            (1.325, 0.049, 0.049, 0, 0),
        ],
        boot,
        "chest",
    )
    for y, r in [(1.324, 0.05), (1.311, 0.0515)]:
        band([(y - 0.002, r, 0.052, 0, 0), (y + 0.002, r, 0.052, 0, 0)], gold, "chest")
    for s in [-1, 1]:

        def panel(u, v):
            y = 1.015 + v * 0.237
            x = (0.084 + 0.026 * v - 0.018 * sin(pi * v) + u * (0.016 + 0.018 * v)) * s
            return x, y, front(x, y)

        grid(9, 24, panel, white, torso)
        for u in [0, 1]:
            trim([panel(u, j / 18) for j in range(19)], gold, torso, 0.0022)
        for a in [1, 0.52]:
            linepath = [
                (0.008, 1.009),
                (0.019, 1.082),
                (0.064, 1.141),
                (0.053, 1.201),
                (0.01, 1.237),
            ]
            trim(
                [(s * x * a, y, front(x * a, y) + 0.003) for x, y in linepath],
                gold,
                torso,
                0.0016,
            )
        trim(
            [
                (s * 0.011, 1.32, 0.052),
                (s * 0.019, 1.294, 0.055),
                (s * 0.01, 1.257, 0.087),
            ],
            gold,
            "chest",
        )
        h = "right" if s < 0 else "left"

        def shawl(u, v):
            a = (u - 0.5) * 4.13
            r = 0.018 + 0.204 * v
            return (
                s * (0.064 + r * cos(a)),
                1.295
                - 0.035 * v**1.7
                - 0.033 * u
                + 0.03 * sin(pi * v)
                + 0.018 * cos(2 * a),
                (0.059 + r * 0.46) * sin(a),
            )

        grid(
            size(27),
            size(10),
            shawl,
            white,
            lambda p, u, v: blend("chest", h + "UpperArm", 0.37 * v * v),
        )
        for t in [0.79, 0.97]:
            grid(
                size(28),
                2,
                lambda u, v: V(shawl(u, t + 0.027 * v)) + V((0, 0.001, 0)),
                gold,
                lambda p, u, v: blend(
                    "chest", h + "UpperArm", 0.37 * (t + 0.027 * v) ** 2
                ),
            )
        star(s * 0.145, 1.238, 0.124, 0.011, 0.016, "chest", gold)
        star(s * 0.095, 1.172, front(0.095, 1.172) + 0.002, 0.009, 0.018, "chest", gold)
    star(0, 1.243, 0.103, 0.046, 0.053, "chest")
    star(0, 1.134, 0.126, 0.014, 0.025, "chest", gold)

    def pleat(x, y, z, a, v):
        k = 0.967 + 0.042 * cos(16 * a)
        return x * k, y + 0.012 * cos(2 * a) * v, z * k

    def skirtW(p, u, v):
        return blend(
            "hips",
            ("left" if p[0] > 0 else "right") + "Pleat",
            (1 - smooth(0.746, 0.935, p[1])) * min(1, 0.18 + abs(p[0]) * 24),
        )

    for y1, y2, tone in [
        (0.735, 1, indigo),
        (0.751, 0.758, gold),
        (0.733, 0.739, boot),
    ]:
        rows = []
        for i in range(8 if tone == indigo else 2):
            y = mix(y1, y2, i / (7 if tone == indigo else 1))
            r = (1 - y) * 0.38 + 0.125 + 0.002 * (tone != indigo)
            rows.append((y, r, r * 0.778, -0.003, 0))
        band(
            rows,
            tone,
            skirtW,
            96,
            lambda x, y, z, a, v: pleat(x, y, z, a, (1 - y) / 0.26),
            True,
        )
    for y1, y2, tone in [
        (0.943, 1.007, navy),
        (0.946, 0.954, gold),
        (0.974, 0.978, bronze),
        (1.001, 1.008, gold),
    ]:
        band(
            [
                (y, 0.139 + (1 - y) * 0.28, 0.098 + (1 - y) * 0.22, 0, 0)
                for y in [y1, y2]
            ],
            tone if tone == navy else gold,
            "hips",
            32,
            lambda x, y, z, a, v: (
                x * (1.014 if tone != navy else 1),
                y - 0.033 * cos(a) ** 6,
                z * (1.02 if tone != navy else 1),
            ),
        )
    star(0, 0.937, 0.124, 0.045, 0.05, "hips")
    for s, h in [(-1, "right"), (1, "left")]:

        def cape(u, v):
            a = 0.34 + 1.59 * u
            r = 0.165 + 0.132 * v + 0.018 * sin(2 * pi * v + u * 3)
            return (
                s * r * sin(a),
                0.974 - 0.615 * v - 0.102 * v * (1 - u) + 0.046 * sin(u * 5) * v,
                -r * cos(a) - 0.038 - 0.156 * v + 0.034 * sin(2 * pi * u + 5 * v) * v,
            )

        def pin(p, u, v):
            return blend("hips", h + "Ribbon", smooth(0.94, 0.83, p[1]))

        grid(
            size(23),
            size(22),
            cape,
            lambda u, v: white if u < 0.094 or u > 0.915 else blue,
            pin,
        )
        for u in [0.02, 0.104, 0.8, 0.975]:
            trim([cape(u, j / 18) for j in range(19)], gold, pin, 0.0027)
        for v in [0.88, 0.99]:
            trim([cape(j / 18, v) for j in range(19)], gold, pin, 0.003)
        for offset in [-1, 1]:
            trim(
                [
                    V(cape(0.37 + offset * t, 0.69 - 0.67 * t))
                    + V((0.003 * s, 0, -0.006))
                    for t in [0, 0.077, 0.12, 0.21, 0.26]
                ],
                gold,
                pin,
                0.0021,
            )
        x, y, z = cape(0.37, 0.69)
        star(x, y, z - 0.027, 0.034, 0.071, h + "Ribbon", gold)
        star(s * 0.119, 0.901, 0.097, 0.022, 0.038, "hips")
        strand(
            [
                (s * 0.119, 0.87, 0.107, 0.003, 0.003),
                (s * 0.138, 0.848, 0.121, 0.005, 0.005),
                (s * 0.146, 0.76, 0.141, 0.011, 0.011),
            ],
            gold,
            h + "Pleat",
        )

        def leg(p, u, v):
            y = p[1]
            if y < 0.24:
                return blend(h + "Foot", h + "LowerLeg", smooth(0.061, 0.14, y))
            if y < 0.8:
                return blend(h + "LowerLeg", h + "UpperLeg", smooth(0.443, 0.57, y))
            return blend(h + "UpperLeg", "hips", smooth(0.827, 0.918, y))

        def limb(table, tone):
            band([(y, w, d, z, s * 0.0772) for y, w, d, z in table], tone, leg, 26)

        limb(
            [
                (0.106, 0.034, 0.036, 0.002),
                (0.21, 0.034, 0.042, 0),
                (0.304, 0.048, 0.058, -0.009),
                (0.36, 0.051, 0.063, -0.012),
                (0.43, 0.042, 0.052, 0),
                (0.487, 0.046, 0.05, 0.004),
                (0.51, 0.048, 0.053, 0.003),
                (0.55, 0.049, 0.058, 0.002),
                (0.624, 0.061, 0.068, 0.003),
                (0.72, 0.072, 0.078, 0),
                (0.789, 0.077, 0.086, 0),
                (0.868, 0.072, 0.085, 0),
                (0.919, 0.045, 0.06, 0),
            ],
            sock,
        )
        limb(
            [
                (0.001, 0.046, 0.116, 0.061),
                (0.013, 0.048, 0.116, 0.061),
                (0.046, 0.049, 0.111, 0.059),
                (0.068, 0.044, 0.084, 0.034),
                (0.106, 0.042, 0.049, 0.001),
                (0.133, 0.038, 0.043, 0.0),
                (0.18, 0.04, 0.05, -0.001),
                (0.244, 0.048, 0.06, -0.003),
                (0.255, 0.054, 0.061, -0.005),
            ],
            boot,
        )
        for y, d, r, z in [
            (0.017, 0.116, 0.048, 0.06),
            (0.091, 0.064, 0.046, 0.013),
            (0.244, 0.063, 0.053, -0.005),
            (0.255, 0.063, 0.055, -0.005),
            (0.673, 0.077, 0.068, 0),
        ]:
            limb([(y - 0.003, r, d, z), (y + 0.003, r, d, z)], gold)
        star(s * 0.0772, 0.193, 0.053, 0.017, 0.033, h + "LowerLeg")
        for side in [-1, 1]:
            trim(
                [
                    (s * 0.0772 + side * x, y, z)
                    for x, y, z in [
                        (0.035, 0.252, 0.046),
                        (0.014, 0.193, 0.051),
                        (0.022, 0.11, 0.046),
                        (0.036, 0.059, 0.123),
                    ]
                ],
                gold,
                leg,
                0.0025,
            )
            trim(
                [
                    (s * 0.0772 + side * x, y, z)
                    for x, y, z in [
                        (0.05, 0.681, 0.048),
                        (0.039, 0.615, 0.058),
                        (0.006, 0.554, 0.061),
                    ]
                ],
                bronze,
                leg,
                0.0018,
            )

        def arm(p, u, v):
            x = abs(p[0])
            if x < 0.25:
                return blend(h + "Shoulder", h + "UpperArm", smooth(0.092, 0.202, x))
            if x < 0.58:
                return blend(h + "UpperArm", h + "LowerArm", smooth(0.38, 0.462, x))
            return blend(h + "LowerArm", h + "Hand", smooth(0.603, 0.669, x))

        def sleeve(values, tone):
            band([(x * s, w, d, 1.253, 0) for x, w, d in values], tone, arm, 20, axis=0)

        sleeve(
            [
                (0.094, 0.028, 0.032),
                (0.153, 0.054, 0.057),
                (0.208, 0.054, 0.052),
                (0.259, 0.048, 0.046),
                (0.329, 0.04, 0.044),
                (0.406, 0.036, 0.036),
                (0.43, 0.035, 0.034),
                (0.473, 0.042, 0.041),
                (0.529, 0.036, 0.037),
                (0.602, 0.026, 0.026),
                (0.649, 0.024, 0.021),
                (0.689, 0.037, 0.021),
                (0.711, 0.034, 0.015),
            ],
            navy,
        )
        for x, w in [
            (0.278, 0.05),
            (0.29, 0.048),
            (0.536, 0.037),
            (0.617, 0.029),
            (0.631, 0.029),
        ]:
            sleeve([(x - 0.004, w, w), (x + 0.004, w, w)], gold)
        for j, digit in enumerate(["Index", "Middle", "Ring", "Little", "Thumb"]):
            k = h + digit
            origin = bones[k + "Proximal"][1]
            length = 0.062 if j == 3 else 0.074

            def fingers(p, u, v):
                if v < 0.47:
                    return blend(
                        k + "Proximal", k + "Intermediate", smooth(0.32, 0.47, v)
                    )
                return blend(k + "Intermediate", k + "Distal", smooth(0.59, 0.78, v))

            strand(
                [
                    (
                        origin[0] + s * length * t,
                        origin[1],
                        origin[2] + (0.012 * t if j == 4 else 0),
                        r,
                        r,
                    )
                    for t, r in [
                        (0, 0.01),
                        (0.42, 0.009),
                        (0.73, 0.008),
                        (0.95, 0.006),
                        (1, 0.0003),
                    ]
                ],
                navy,
                fingers,
                steps=9,
                sides=7,
            )
        # Fictional crystal sabers and grip geometry share the hand socket's local frame.
        k = h + "Socket"
        x, y, z = bones[k][1]

        def hilt(table, tone):
            band([(y + q, w, d, z, x) for q, w, d in table], tone, k, 12)

        hilt(
            [
                (-0.15, 0.009, 0.009),
                (-0.135, 0.017, 0.017),
                (-0.106, 0.011, 0.011),
                (0.062, 0.011, 0.011),
                (0.092, 0.022, 0.022),
            ],
            boot,
        )
        for t in [-0.136, -0.095, 0.041, 0.069]:
            hilt([(t, 0.015, 0.015), (t + 0.009, 0.015, 0.015)], gold)
        for a in [-1, 1]:
            strand(
                [
                    (x, y + 0.083, z, 0.028, 0.025),
                    (x + a * 0.053, y + 0.077, z, 0.014, 0.014),
                    (x + a * 0.099, y + 0.102, z, 0.008, 0.009),
                    (x + a * 0.119, y + 0.142, z, 0.0001, 0.0001),
                ],
                gold,
                k,
                steps=9,
                facets=True,
            )
        star(x, y + 0.094, z + 0.023, 0.036, 0.053, k)

        def cut(u, v):
            w = 0.031 * (1 - 0.55 * v) * min(1, 10 * (1 - v))
            return (
                x + s * 0.093 * v * v + w * (2 * u - 1),
                y + 0.092 + v * 0.826,
                z + 0.012 * (1 - abs(2 * u - 1)) * (1 - v),
            )

        grid(
            12,
            14,
            cut,
            lambda u, v: white if u < 0.095 or u > 0.9 else ice if u < 0.45 else gem,
            k,
            hard=True,
        )
        trim([cut(0.5, i / 9) for i in range(10)], white, k, 0.002)


for cheap in [False, True]:
    init(cheap)
    outfit()
    finish("Regalia")
    init(cheap)
    coiffure()
    finish("Cascade")
    init(cheap)
    head()
    finish("Visage")
from moves import actorClips

actions(actorClips())
save(folder / "Serena06.glb")
