"""Vesper, four-legged guardian of the ford. Profile and elevations from beast.png."""

import sys, os

sys.path.insert(0, os.getcwd() + "/tools/model")
import forge as F
from forge import *

bones = {
    "hips": (None, (0, 0.59, -0.24), 0.17),
    "withers": ("hips", (0, 0.629, 0.02), 0.17),
    "ruff": ("withers", (0, 0.71, 0.278), 0.145),
    "mask": ("ruff", (0, 0.921, 0.477), 0.149),
    "brush": ("hips", (0, 0.71, -0.465), 0.144),
    "tip": ("brush", (0, 0.518, -0.953), 0.144),
}
for s in [-1, 1]:
    for z, h in [(-0.345, "Hind"), (0.25, "Fore")]:
        leg = ("L" if s > 0 else "R") + h
        bones[leg] = ("hips" if z < 0 else "withers", (s * 0.143, 0.592, z), 0.16)
        bones[leg + "Knee"] = (
            leg,
            (s * 0.159, 0.348, z + (0.107 if z < 0 else -0.061)),
            0.108,
        )
        bones[leg + "Paw"] = (
            leg + "Knee",
            (s * 0.18, 0.106, z + (-0.046 if z < 0 else 0.063)),
            0.06,
        )
begin("Vesper", bones, ["beast"])


def crystal(path, bind):
    strand(
        path,
        lambda u, v: ruby if 0.35 < u < 0.85 else red,
        bind,
        (0, 0, 1),
        6,
        5,
        hard=True,
    )
    if not F.lo:
        trim([(x, y, z + d) for x, y, z, r, d in path], ruby, bind, 0.005)


def body():
    def weight(p, u, v):
        return blend("hips", "withers", smooth(-0.28, 0.145, p[2]))

    strand(
        [
            (0, 0.634, -0.536, 0.023, 0.054),
            (0, 0.622, -0.403, 0.163, 0.178),
            (0, 0.638, -0.261, 0.183, 0.172),
            (0, 0.643, -0.052, 0.132, 0.141),
            (0, 0.635, 0.17, 0.189, 0.229),
            (0, 0.652, 0.282, 0.186, 0.198),
            (0, 0.693, 0.405, 0.054, 0.098),
        ],
        fur,
        weight,
        (0, 1, 0),
        19,
        27,
    )
    strand(
        [
            (0, 0.571, 0.094, 0.064, 0.103),
            (0, 0.692, 0.242, 0.188, 0.187),
            (0, 0.83, 0.345, 0.191, 0.174),
            (0, 0.918, 0.469, 0.134, 0.151),
        ],
        mane,
        "ruff",
        (0, 0, 1),
        19,
        19,
    )
    strand(
        [
            (0, 0.925, 0.353, 0.041, 0.063),
            (0, 0.97, 0.497, 0.178, 0.155),
            (0, 0.944, 0.603, 0.137, 0.121),
            (0, 0.867, 0.727, 0.054, 0.064),
            (0, 0.86, 0.781, 0.043, 0.023),
        ],
        fur,
        "mask",
        (0, 1, 0),
        21,
        19,
    )
    strand(
        [
            (0, 0.88, 0.47, 0.085, 0.068),
            (0, 0.872, 0.619, 0.125, 0.08),
            (0, 0.832, 0.73, 0.061, 0.04),
            (0, 0.856, 0.787, 0.036, 0.018),
        ],
        cream,
        "mask",
        (0, 1, 0),
        17,
        15,
    )
    strand(
        [
            (0, 0.858, 0.777, 0.027, 0.025),
            (0, 0.864, 0.79, 0.041, 0.023),
            (0, 0.875, 0.798, 0.028, 0.007),
        ],
        ink,
        "mask",
        (0, 1, 0),
        10,
        7,
        facets=True,
    )
    # Fit lids to the snout instead of a flat plane. Raycast the rest mesh along the depth axis.
    from mathutils.bvhtree import BVHTree

    mask = BVHTree.FromPolygons(F.points, F.faces)

    def depth(x, y):
        v = mask.ray_cast((x, -1.8, y), (0, 1, 0))[0]
        return -v.y if v else 0.61

    star(0, 1.039, depth(0, 1.022) + 0.009, 0.031, 0.043, "mask", amber)
    for s in [-1, 1]:

        def tuft(points, c, joint):
            strand(
                [(s * x, y, z, r, d) for x, y, z, r, d in points],
                c,
                joint,
                steps=9,
                sides=8,
                facets=True,
            )

        tuft(
            [
                (0.084, 1.013, 0.485, 0.064, 0.051),
                (0.143, 1.099, 0.467, 0.086, 0.061),
                (0.211, 1.184, 0.411, 0.048, 0.036),
                (0.272, 1.255, 0.359, 0.0001, 0.0001),
            ],
            fur,
            "mask",
        )
        tuft(
            [
                (0.104, 1.068, 0.548, 0.036, 0.018),
                (0.152, 1.114, 0.526, 0.047, 0.02),
                (0.233, 1.216, 0.416, 0.0001, 0.0001),
            ],
            violet,
            "mask",
        )
        crystal(
            [
                (s * 0.049, 1.017, 0.606, 0.021, 0.023),
                (s * 0.068, 1.087, 0.587, 0.046, 0.041),
                (s * 0.103, 1.257, 0.526, 0.0001, 0.0001),
            ],
            "mask",
        )
        for k, c in enumerate([ink, amber]):

            def eye(u, v):
                t = 0.026 + 0.104 * u
                y = (
                    0.931
                    + 0.065 * u
                    + (0.064 - 0.024 * k) * (v - 0.5) * sin(u * pi) ** 0.78
                )
                return s * t, y, depth(s * t, y) + 0.006 + k * 0.005

            grid(16, 6, eye, c, "mask", s < 0)
        trim(
            [(s * 0.071, y, depth(s * 0.071, y) + 0.016) for y in [0.949, 0.971]],
            ink,
            "mask",
            0.0039,
        )
        trim(
            [(s * 0.079, y, depth(s * 0.079, y) + 0.018) for y in [0.964, 0.974]],
            white,
            "mask",
            0.0039,
        )
        for i in range(3):
            y = 0.905 - i * 0.043
            tuft(
                [
                    (0.045, y, 0.679, 0.014, 0.014),
                    (0.119, y, 0.626, 0.031, 0.033),
                    (0.183, y + 0.034, 0.568, 0.031, 0.034),
                    (0.298 - 0.009 * i, y + 0.087 - 0.036 * i, 0.474, 0.0001, 0.0001),
                ],
                cream if i < 2 else mane,
                "mask",
            )
            tuft(
                [
                    (0.076, 0.961 - i * 0.08, 0.377, 0.088, 0.057),
                    (0.144, 0.966 - i * 0.081, 0.229, 0.074, 0.057),
                    (0.213, 1.019 - i * 0.116, 0.052 - i * 0.027, 0.0001, 0.0001),
                ],
                mane,
                "ruff",
            )
            tuft(
                [
                    (0.08, 0.782 - i * 0.036, 0.366, 0.073, 0.058),
                    (0.098, 0.645 - i * 0.049, 0.426, 0.075, 0.051),
                    (0.109 - i * 0.051, 0.496 - i * 0.061, 0.42, 0.0001, 0.0001),
                ],
                cream,
                "ruff",
            )
            x = 0.142 + i * 0.013
            z = 0.234 - 0.067 * i
            crystal(
                [
                    (s * x, 0.588, z, 0.025, 0.024),
                    (s * (x + 0.064), 0.712, z - 0.013, 0.086, 0.064),
                    (s * (x + 0.172), 0.993 - i * 0.084, z - 0.123, 0.0001, 0.0001),
                ],
                "withers",
            )
        trim(
            [
                (s * 0.16, 0.869, 0.273),
                (s * 0.197, 0.783, 0.406),
                (s * 0.139, 0.703, 0.467),
                (0, 0.676, 0.485),
            ],
            gold,
            "ruff",
            0.017,
        )
        for front in [True, False]:
            z = 0.25 if front else -0.345
            leg = ("L" if s > 0 else "R") + ("Fore" if front else "Hind")
            a = leg + "Knee"
            paw = leg + "Paw"
            k = z + (-0.061 if front else 0.107)
            foot = z + (0.063 if front else -0.046)

            def binds(p, u, v):
                if p[1] > 0.22:
                    return blend(leg, a, 1 - smooth(0.273, 0.405, p[1]))
                return blend(a, paw, 1 - smooth(0.086, 0.154, p[1]))

            tuft(
                [
                    (0.116, 0.732, z, 0.042, 0.068),
                    (0.163, 0.607, z, 0.099, 0.136),
                    (0.173, 0.49, (z + k) * 0.5, 0.089, 0.103),
                    (0.159, 0.351, k, 0.067, 0.079),
                    (0.169, 0.24, foot - 0.048, 0.047, 0.065),
                    (0.181, 0.104, foot, 0.044, 0.048),
                    (0.178, 0.043, foot, 0.056, 0.048),
                ],
                fur,
                binds,
            )
            tuft(
                [
                    (0.179, 0.119, foot - 0.021, 0.045, 0.043),
                    (0.182, 0.062, foot + 0.019, 0.071, 0.098),
                    (0.181, 0.016, foot + 0.041, 0.072, 0.102),
                    (0.182, 0.005, foot + 0.045, 0.051, 0.064),
                ],
                mane,
                paw,
            )
            for j in [-1, 0, 1]:
                tuft(
                    [
                        (0.18 + j * 0.039, 0.046, foot + 0.082, 0.021, 0.038),
                        (0.18 + j * 0.039, 0.026, foot + 0.136, 0.019, 0.029),
                        (0.18 + j * 0.047, 0.002, foot + 0.168, 0.0001, 0.0001),
                    ],
                    cream,
                    paw,
                )
            for y in [0.15, 0.248]:
                dz = foot - (y - 0.105) * 0.326
                band(
                    [
                        (y - 0.009, 0.063, 0.088, dz, s * 0.18),
                        (y + 0.011, 0.066, 0.088, dz, s * 0.18),
                    ],
                    gold,
                    a,
                    12,
                )
            star(s * 0.18, 0.194, foot + 0.048, 0.035, 0.081, a, bronze)
    star(0, 0.648, 0.493, 0.061, 0.096, "ruff", amber)
    for i in range(5):
        z = 0.172 - i * 0.138
        crystal(
            [
                (0, 0.768, z, 0.026, 0.027),
                (0, 0.832, z - 0.034, 0.055, 0.061),
                (0, 1.031 - i * 0.036, z - 0.174, 0.0001, 0.0001),
            ],
            "withers" if i < 2 else "hips",
        )
    strand(
        [
            (0, 0.698, -0.415, 0.067, 0.077),
            (0, 0.667, -0.619, 0.085, 0.082),
            (0, 0.526, -0.864, 0.081, 0.105),
            (0, 0.492, -1.044, 0.051, 0.082),
            (0, 0.603, -1.204, 0.027, 0.046),
            (0, 0.761, -1.212, 0.005, 0.006),
        ],
        fur,
        lambda p, u, v: blend("brush", "tip", smooth(0.34, 0.65, v)),
        (1, 0, 0),
        13,
        20,
    )
    crystal(
        [
            (0, 0.602, -1.194, 0.019, 0.025),
            (0, 0.699, -1.211, 0.068, 0.092),
            (0, 0.859, -1.129, 0.001, 0.001),
        ],
        "tip",
    )


for cheap in [False, True]:
    init(cheap)
    body()
    finish("VesperBody")


def frame(t, state):
    # Pounce lowers the shoulders, then unfolds on the AI's impact beat.
    dash = state == "Bound"
    lift, pitch, reach, weight = grad(
        {
            "Watch": [
                (0, 0, 0, 0, 0),
                (0.42, 0.014, -0.056, 0.008, 0.02),
                (1, 0, 0, 0, 0),
            ],
            "Bound": [
                (0, -0.035, 0.04, 0, 0.27),
                (0.28, 0.034, -0.08, 0, 0.031),
                (0.5, -0.035, 0.04, 0, -0.27),
                (0.78, 0.034, -0.08, 0, -0.031),
                (1, -0.035, 0.04, 0, 0.27),
            ],
            "Stalk": [
                (0, 0, 0, 0, 0),
                (0.22, -0.024, 0.12, -0.05, 0.18),
                (0.64, -0.118, 0.236, -0.173, 0.44),
                (1, -0.135, 0.202, -0.196, 0.51),
            ],
            "Pounce": [
                (0, -0.135, 0.202, -0.196, 0.51),
                (0.34, 0.094, -0.14, 0.142, -0.57),
                (0.65, -0.07, 0.126, 0.061, -0.27),
                (1, 0, 0, 0, 0),
            ],
            "Flinch": [
                (0, 0, 0, 0, 0),
                (0.28, 0.011, -0.287, -0.126, 0.27),
                (1, 0, 0, 0, 0),
            ],
            "Fall": [
                (0, 0, 0, 0, 0),
                (0.24, 0.057, -0.17, -0.09, 0.073),
                (0.75, -0.283, 0.095, 0, 0.693),
                (1, -0.306, 0.108, 0, 0.9),
            ],
        }[state],
        t,
    )
    p = dict(
        offset=(0, lift, reach),
        hips=(0, 0, weight * 1.51 if state == "Fall" else 0.019 * weight),
        withers=(pitch, 0, 0),
        ruff=(-pitch * 0.62, 0, 0),
        mask=(-pitch * 0.34, 0.086 * sin(t * 2 * pi), 0),
        brush=(0.125 * sin(t * 2 * pi), 0.274 * cos(t * 2 * pi), 0),
        tip=(0.216 * cos(2 * pi * t), 0.24 * sin(t * 2 * pi), 0),
    )
    for s in [-1, 1]:
        for fore in [0, 1]:
            leg = ("L" if s > 0 else "R") + ("Fore" if fore else "Hind")
            bend = weight * (
                s * (1 if fore else -1) * 1.71 if dash else (-0.36 if fore else -0.83)
            )
            k = (abs(weight) * 0.6 if dash else weight) * (-1 if fore else 1)
            p[leg] = (bend, 0, 0.034 * s)
            p[leg + "Knee"] = (k, 0, 0)
            p[leg + "Paw"] = (-bend - k, 0, 0)
    return p


actions(
    {
        name: [(i, frame(i / 24, name)) for i in range(25)]
        for name in ["Watch", "Bound", "Stalk", "Pounce", "Flinch", "Fall"]
    }
)
save(root / "assets/enemies/Vesper.glb")
