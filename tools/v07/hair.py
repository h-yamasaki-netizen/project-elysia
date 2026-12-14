"""Crown, fringe, temple braids and curling layers. Knots in 05 front and side space."""

from workshop import *


def coiffure(rig, mat):
    pieces = []
    H = "head"

    def save(mesh):
        pieces.append(mesh.done(rig, mat))

    cap = Patch("Hair_Crown")

    # The cap stops above the brows. Its back falls below the ear.
    def skull(u, v):
        a = u * 2 * pi
        stop = 1.26 + 1.15 * smooth(0.74, -1, cos(a))
        f = 0.003 + stop * v
        return (36.4 * sin(f) * sin(a), 61 - 43.8 * cos(f), -4 + 43.6 * sin(f) * cos(a))

    cap.grid(
        amount(72, 24),
        amount(24, 10),
        skull,
        iris,
        H,
        uv=lambda u, v: (0.21 + 0.48 * u, v),
    )
    # Crown blades spread from the part across the curve of the skull.
    for s in [-1, 1]:
        for j in range(10):
            start = (0.06 + j * 0.105) * pi
            path = []
            for k in range(9):
                t = k / 8
                angle = start + 0.09 * sin(pi * t) + 0.047 * sin(t * 5 + j)
                end = 1.23 + 1.27 * smooth(0.9, -0.77, cos(start))
                f = 0.026 + end * t
                path.append(
                    (
                        s * (0.9 + 37.2 * sin(f) * sin(angle)),
                        60.6 - 44.7 * cos(f),
                        -4 + 45.6 * sin(f) * cos(angle),
                        (0.24 + 8.25 * sin(f)) * (1 - 0.77 * smooth(0.72, 1, t)),
                        1.1 + 1.7 * sin(f),
                        -s * angle * 180 / pi,
                    )
                )
            cap.strand(
                path, [silk, iris, silk, lavender, silk][j % 5], H, 24, 10, lock=True
            )
    save(cap)
    front = Patch("Hair_Fringe")

    def curl(o, s, p, c=silk, w=H, n=12, m=None):
        line = []
        for x, y, z, r, d, a in p:
            if REV >= 2:
                if o == front:
                    z -= (
                        smooth(25, 40, z)
                        * (3.4 + 3.8 * smooth(42, 68, y))
                        * smooth(85, 63, y)
                    )
                    z += gauss(x, 7) * gauss(y - 73, 7) * 3.2
                    if x > 19 and y > 50:
                        y -= 1.7 * gauss(y - 64, 7)
                if o.name == "Hair_Temples":
                    z -= 4.7 * gauss(y - 103, 15) * smooth(4, 20, z)
                    x += 3.2 * gauss(y - 112, 18)
                if o.name in ("Hair_Mantle", "Hair_Wisps"):
                    f = smooth(67, 168, y)
                    g = sin(p[1][0] * 1.49 + s)
                    # Different phases and turn directions between sheets.
                    x += f * (6.8 * sin(0.046 * y + 3 * g + 1.1 * s) + 0.6 * g)
                    y += f * (6.2 * g + 1.8 * s)
                    z += f * 4 * sin(0.049 * y + 2.5 * g) - 2.65 * gauss(y - 126, 27)
                    r *= 1 - 0.23 * f
                    d *= 1 - 0.14 * f
                    a += 24 * sin(0.06 * y + g) * f
                    if z < 0 and y < 74:
                        z += 4.2 * (1 - f)
            if REV >= 3:
                if o == front:
                    if p[0][0] in [-4, -3, -5]:
                        x += s * 1.45 * gauss(y - 64, 8)
                    if x > 9 and 47 < y < 69:
                        y += 0.8 * gauss(x - 26, 7)
                if o.name == "Hair_Mantle":
                    if z < 0 and 65 < y < 185:
                        x += gauss(y - 126, 28) * 6 * sin(p[0][0] * 0.6)
                    if y > 170 and p[0][0] != 7:
                        z += gauss(y - 185, 31) * 7
                    if y > 226:
                        f = smooth(226, 273, y)
                        x += f * 8 * sin(p[1][0] + s * 0.2)
                        y -= f * 5
                if o.name == "Hair_Temples" and y > 82:
                    z += smooth(90, 144, y) * 3
            line.append((s * x, y, z, r, d, s * a))
        o.strand(line, c, w, m or (len(p) - 1) * 6, n, lock=True)

    # Forelock with an asymmetric crossing point in the gap between the eyes.
    curl(
        front,
        1,
        [
            (-4, 20, 12, 0.6, 0.6, -9),
            (-6, 30, 32, 7.3, 3, 8),
            (-6, 44, 42, 10.1, 3.5, 7),
            (-3, 61, 45, 8.7, 3.4, 1),
            (3, 71, 43, 4.3, 2, 0),
            (10, 78, 38, 0.02, 0.06, 0),
        ],
        silk,
    )
    curl(
        front,
        1,
        [
            (-5, 27, 28, 0.2, 0.2, 0),
            (-10, 41, 42, 3.5, 2, 9),
            (-9, 58, 45, 2, 1, 7),
            (-3, 72, 41, 0.1, 0.1, 0),
        ],
        iris,
    )
    curl(
        front,
        1,
        [
            (-7, 31, 36, 0.05, 0.1, 4),
            (-9, 46, 46, 1.2, 0.6, 4),
            (-3, 64, 48, 1, 0.54, 8),
            (5, 78, 44, 0.025, 0.03, 0),
        ],
        pearl,
        n=8,
    )
    curl(
        front,
        1,
        [
            (-3, 22, 19, 0.48, 0.2, 0),
            (2, 35, 40, 6, 3, 0),
            (5, 53, 43, 6, 2, 0),
            (5.8, 65, 43, 3, 1.8, 0),
            (7.5, 75, 40, 0.05, 0.05, 0),
        ],
        silk,
    )
    # Side swept S bends and paired finer tips. Negative bank turns into temples.
    for s in [-1, 1]:
        d = 2.4 * s
        curl(
            front,
            s,
            [
                (-1, 19, 12, 0.8, 0.6, 0),
                (11, 22, 23, 7.5, 3, -14),
                (22, 33, 30, 9.7, 4, -22),
                (28, 49, 29, 8.6, 3, -34),
                (33, 62, 23, 6, 2.4, -41),
                (43, 66 + d, 18, 2, 1.6, -42),
                (51, 64 + d, 14, 0.04, 0.08, -39),
            ],
            iris,
        )
        curl(
            front,
            s,
            [
                (0, 21, 17, 0.6, 0.6, 0),
                (8, 28, 35, 7, 4, -7),
                (13, 43, 42, 9.2, 4, -16),
                (22, 56, 39, 7, 3.3, -24),
                (31, 62 + d, 31, 4.6, 2, -45),
                (41, 62 + d, 23, 0.03, 0.12, -45),
            ],
            silk if s > 0 else pearl,
        )
        curl(
            front,
            s,
            [
                (10, 31, 37, 0.1, 0.1, -10),
                (13, 48, 43, 5, 2, -33),
                (20, 59, 41, 5, 1.9, -24),
                (31, 67, 31, 3.1, 1.6, -30),
                (42, 68, 25, 0.05, 0.1, -32),
            ],
            silk,
        )
        curl(
            front,
            s,
            [
                (7, 30, 38, 0.1, 0.22, 0),
                (10, 44, 46, 1.15, 0.62, -20),
                (16, 56, 43, 0.83, 0.41, -15),
                (29, 65, 33, 0.04, 0.03, -10),
            ],
            pearl,
            n=8,
        )
        curl(
            front,
            s,
            [
                (27, 41, 24, 1, 2, -24),
                (32, 58, 18, 7, 4.6, -56),
                (29, 73, 15, 6, 4.5, -48),
                (26, 80, 18, 4.4, 2, -40),
                (20, 84, 24, 0.025, 0.14, -26),
            ],
            iris,
        )
        curl(
            front,
            s,
            [
                (30, 53, 22, 0.2, 0.3, -39),
                (35, 69, 14, 5, 4.3, -50),
                (32, 81, 16, 4, 3, -42),
                (24, 90, 17, 0.03, 0.03, -12),
            ],
            silk,
        )
        curl(
            front,
            s,
            [
                (34, 41, 14, 0.02, 0.08, -51),
                (39, 61, 6, 5, 3.3, -72),
                (45, 75, -1, 5, 2.6, -53),
                (54, 83, -15, 0.03, 0.08, -67),
            ],
            silk,
        )
        curl(
            front,
            s,
            [
                (3, 23, 15, 0.05, 0.08, 0),
                (15, 16, 2, 1.5, 0.81, 2),
                (27, 22, -1, 1, 0.56, 5),
                (39, 40, -5, 0.018, 0.035, 0),
            ],
            pearl,
            n=6,
        )
    curl(
        front,
        1,
        [
            (-4, 25, 25, 0.1, 0.1, 0),
            (-4, 15, 14, 2.5, 1.6, 0),
            (-1, 11, 1, 1.4, 1.4, 0),
            (6, 15, -12, 0.12, 0.17, 0),
        ],
        silk,
    )
    save(front)
    sides = Patch("Hair_Temples")

    back = Patch("Hair_Mantle")
    light = Patch("Hair_Wisps")
    plum = Patch("Aster_Wings")
    for s, h in [(-1, "right"), (1, "left")]:

        def pend(p, u, v):
            return blend(H, h + "Temple", smooth(75, 124, p[1]) * 0.84)

        def swing(p, u, v):
            x, y, z = p
            m = smooth(77, 156, y)
            end = smooth(150, 237, y) * m
            return {H: 1 - m, h + "Locks": m - end, h + "Ends": end}

        # The two locks fall forward over the white shoulder cape.
        a = 3 * s
        curl(
            sides,
            s,
            [
                (28, 63, 9, 1, 1, -64),
                (31, 84, 12, 7.8, 4, -50),
                (28, 108, 25, 8.1, 4, -36),
                (22, 130, 39, 6.2, 4, -34),
                (19, 144, 47, 4.2, 2.8, 5),
                (25, 158 + a, 48, 2.7, 1, 14),
                (21, 170 + a, 50, 0.1, 0.03, -5),
            ],
            silk,
            pend,
        )
        curl(
            sides,
            s,
            [
                (29, 68, 18, 0.1, 0.1, -20),
                (25, 94, 25, 2.6, 2, -52),
                (23, 117, 40, 4.7, 2.2, -14),
                (14, 139, 49, 2, 1.4, 3),
                (15, 151, 51, 0.01, 0.04, 2),
            ],
            iris,
            pend,
            10,
        )
        curl(
            light,
            s,
            [
                (27, 69, 16, 0.11, 0.1, -14),
                (29, 84, 18, 1.15, 0.7, -32),
                (30, 105, 26, 1.5, 0.64, -40),
                (24, 134, 45, 1.31, 0.7, -35),
                (27, 147, 46, 0.06, 0.03, 12),
            ],
            pearl,
            pend,
            8,
        )
        # Braid that returns from the barrette over the ear.
        for j in range(2):
            path = []
            for k in range(19):
                t = k / 18
                curve = t * 2.8 * pi + j * pi
                path.append(
                    (
                        37.3 - 9 * t**2 + 1.74 * cos(curve),
                        52 + 24 * t + 1.87 * sin(curve),
                        11 - 50 * t,
                        2.26 - 0.57 * t,
                        1.65,
                        -85,
                    )
                )
            curl(sides, s, path, [iris, silk][j], H, 8, 38)
        # Inner volume and S-shaped parting. Offset the left and right
        # waves longitudinally to avoid repeating identical highlights.
        for j in range(4):
            q = j / 3
            path = []
            for k in range(11):
                t = k / 10
                phase = q * 2 + 0.43 * s
                wave = sin(2.87 * pi * t + phase)
                path.append(
                    (
                        9 + q * (22 + 42 * t) + t * (8 + 13 * wave),
                        54 + t * (208 - 17 * q + 7 * sin(j * 2 + s)),
                        -34 + q * 12 - 41 * t - 11 * t * sin(8 * t + phase),
                        (0.24 + sin(t * pi) ** 0.58)
                        * (14 + q * 2)
                        * (1 - smooth(0.76, 1, t)),
                        13 * (1 - smooth(0.74, 1, t)),
                        s * 10 + 31 * wave,
                    )
                )
            curl(back, s, path, [lavender, iris, lavender, silk][j], swing, 12, 40)
        # Individual tapered locks in back silhouette, from shoulder to hip.
        for j, path in enumerate(
            [
                [
                    (24, 42, -24, 2, 2, 36),
                    (34, 83, -26, 11, 8, 38),
                    (47, 125, -39, 13, 6, 31),
                    (82, 159, -46, 10, 5, 34),
                    (93, 186, -60, 8, 4, -12),
                    (74, 216, -68, 6, 3, -40),
                    (65, 237, -60, 3.8, 2, 4),
                    (72, 249, -54, 0.1, 0.1, 34),
                ],
                [
                    (23, 59, -19, 3, 1, 90),
                    (42, 104, -23, 8, 7, 47),
                    (56, 145, -40, 10, 6, 36),
                    (76, 181, -53, 13, 7, -14),
                    (92, 214, -66, 10, 5, -38),
                    (86, 241, -67, 5, 4, -1),
                    (68, 256, -55, 0.1, 0.1, 29),
                ],
                [
                    (34, 57, -11, 2.4, 1, 65),
                    (36, 96, -18, 9, 5, 70),
                    (47, 126, -34, 7, 6, 50),
                    (73, 154, -51, 8, 6, -3),
                    (81, 177, -60, 5.9, 3, 19),
                    (69, 200, -63, 0.01, 0.08, 47),
                ],
                [
                    (27, 56, -37, 0.32, 0.2, 49),
                    (25, 92, -49, 10, 7, 29),
                    (33, 125, -58, 13, 8, 14),
                    (57, 164, -81, 9, 5, 14),
                    (55, 192, -87, 11, 6, -13),
                    (37, 222, -81, 8, 3, -35),
                    (39, 249, -66, 4, 3, 7),
                    (55, 257, -63, 0.01, 0.1, 45),
                ],
                [
                    (7, 28, -34, 0.2, 1, 34),
                    (11, 66, -46, 14, 10, 18),
                    (25, 115, -55, 14, 7, 11),
                    (49, 156, -70, 9, 6, -3),
                    (45, 184, -85, 10, 4, -35),
                    (20, 219, -92, 12, 6, -7),
                    (20, 247, -87, 9, 5, 45),
                    (41, 263, -73, 3.8, 3, 35),
                    (51, 252, -70, 0.03, 0.1, 9),
                ],
                [
                    (17, 38, -21, 0.3, 0.4, 41),
                    (31, 78, -33, 12, 7, 16),
                    (38, 119, -42, 11, 9, 47),
                    (61, 144, -60, 12, 6, -3),
                    (72, 185, -82, 10, 5, -25),
                    (53, 220, -97, 13, 5, 22),
                    (50, 246, -100, 8, 5, 49),
                    (66, 270, -96, 2.4, 2, 33),
                    (77, 269, -91, 0.15, 0.1, 12),
                ],
                [
                    (4, 32, -30, 1, 1, -10),
                    (-6, 65, -49, 14, 9, 3),
                    (6, 126, -63, 11, 8, 28),
                    (30, 165, -84, 15, 10, 4),
                    (22, 205, -96, 14, 6, -37),
                    (6, 231, -97, 8, 7, 22),
                    (6, 256, -92, 5.9, 6, 33),
                    (24, 276, -81, 0.01, 0.09, 37),
                ],
            ]
        ):
            path = [
                (
                    x,
                    y + sin(j * 1.24 + 1) * a * 1.84 * smooth(73, 171, y),
                    z - 2 * a * smooth(60, 180, y),
                    w,
                    d,
                    r,
                )
                for x, y, z, w, d, r in path
            ]
            curl(
                back, s, path, [iris, silk, silk, pearl, silk, iris, silk][j], swing, 12
            )
            if j in [0, 3, 5, 6]:
                curl(
                    light,
                    s,
                    [
                        (
                            x + w * 0.85 + 4 * sin(y * 0.056),
                            y + 2,
                            z - d * 0.94,
                            w * 0.18,
                            d * 0.30,
                            r,
                        )
                        for x, y, z, w, d, r in path
                    ],
                    pearl,
                    swing,
                    8,
                )
        # Independent gravity arcs and loose hairs in the silhouette.
        for j, p in enumerate(
            [
                [
                    (32, 45, 18, 0.1, 0.1, 20),
                    (41, 68, 18, 1.7, 1, 0),
                    (62, 84, 9, 1.85, 0.8, -34),
                    (66, 99, 4, 1, 0.6, -45),
                    (53, 108, -4, 0.08, 0.1, -30),
                ],
                [
                    (31, 58, -12, 0.05, 0.12, 12),
                    (47, 89, -25, 2, 2, 35),
                    (66, 102, -45, 4, 2, 46),
                    (68, 120, -60, 2, 2, 50),
                    (47, 135, -66, 0.14, 0.02, 0),
                ],
                [
                    (35, 72, -22, 0.2, 0.11, 16),
                    (49, 116, -38, 4, 2, 55),
                    (87, 160, -54, 3, 2, 25),
                    (106, 197, -51, 2, 1, -45),
                    (100, 223, -41, 1.5, 1, -3),
                    (85, 229, -36, 0.24, 0.14, 3),
                ],
                [
                    (48, 131, -39, 0.2, 0.1, 15),
                    (74, 177, -31, 3, 2, 0),
                    (95, 212, -39, 3, 1, -33),
                    (98, 239, -58, 2, 1, -46),
                    (78, 261, -77, 0.1, 0.1, -30),
                ],
                [
                    (22, 74, -34, 0.15, 0.1, 13),
                    (38, 121, -59, 6, 3, 64),
                    (56, 145, -80, 5, 2, 45),
                    (72, 168, -94, 4, 3, -5),
                    (71, 192, -105, 2, 1, -48),
                    (59, 204, -99, 0.06, 0.15, -35),
                ],
            ]
        ):
            curl(light, s, p, [silk, iris, silk, iris, pearl][j], swing, 8)
        if REV >= 2:
            # Long descending overlays bridge the occipital seam and curl
            # over the locks beneath them. Ends turn back toward the body.
            curl(
                back,
                s,
                [
                    (2, 16, -9, 0.7, 0.36, 14),
                    (5, 23, -34, 7, 2, 4),
                    (16, 51, -50, 13, 4, 7),
                    (21, 81, -55, 13, 5, 27),
                    (14, 119, -64, 12, 5, 44),
                    (-9, 167, -89, 7, 5, 24),
                    (-12, 196, -98, 0.14, 0.11, 39),
                ],
                silk,
                swing,
            )
            curl(
                back,
                s,
                [
                    (13, 29, -26, 0.18, 0.2, 43),
                    (25, 49, -39, 10, 5, 31),
                    (33, 83, -43, 9, 4, 22),
                    (46, 117, -51, 8, 4, 42),
                    (65, 155, -56, 6, 3, 24),
                    (74, 166, -59, 0.11, 0.32, 20),
                ],
                iris,
                swing,
            )
            curl(
                light,
                s,
                [
                    (22, 42, -38, 0.4, 0.2, 4),
                    (31, 76, -45, 2, 1.1, 4),
                    (40, 107, -49, 3, 1.5, 10),
                    (56, 132, -69, 3, 1.36, 6),
                    (64, 158, -74, 0.2, 0.24, 11),
                ],
                pearl,
                swing,
                8,
            )
            curl(
                light,
                s,
                [
                    (39, 82, 4, 0.21, 0.13, 61),
                    (43, 107, -17, 2, 2, 48),
                    (51, 146, -37, 4, 2, 56),
                    (64, 185, -35, 3.2, 2.4, 61),
                    (56, 210, -29, 3.8, 1.3, 24),
                    (58, 232, -22, 0.06, 0.08, 30),
                ],
                silk,
                swing,
                8,
            )
        if REV >= 3:
            # A second return below each outer S, and fine fibres over the main mass.
            curl(
                back,
                s,
                [
                    (15, 51, -41, 0.1, 0.17, 21),
                    (22, 97, -54, 8, 4, 42),
                    (36, 138, -68, 8, 5, 30),
                    (72, 177, -69, 7, 4, 40),
                    (90, 206, -64, 9, 5, 18),
                    (89, 230, -59, 6, 3, -34),
                    (73, 244, -48, 3, 2, -17),
                    (69, 237, -42, 0.09, 0.14, 51),
                ],
                silk,
                swing,
            )
            curl(
                back,
                s,
                [
                    (17, 70, -36, 0.3, 0.4, -12),
                    (28, 116, -49, 11, 7, 31),
                    (35, 147, -73, 10, 6, 24),
                    (41, 194, -88, 8, 4, -19),
                    (32, 227, -101, 8, 4, -29),
                    (30, 249, -92, 5, 3, 12),
                    (44, 263, -75, 1.6, 1, 33),
                    (50, 259, -73, 0.1, 0.1, 15),
                ],
                iris,
                swing,
            )
            curl(
                light,
                s,
                [
                    (6, 42, -42, 0.03, 0.04, 7),
                    (13, 70, -55, 1.6, 1, 11),
                    (-5, 139, -78, 3, 1.7, -9),
                    (-26, 167, -95, 2, 1.6, -15),
                    (-39, 206, -100, 0.1, 0.1, 15),
                ],
                pearl,
                swing,
                8,
            )
            curl(
                light,
                s,
                [
                    (53, 132, -36, 0.23, 0.2, -15),
                    (74, 148, -43, 1.3, 1, 8),
                    (92, 169, -55, 2.1, 1.3, -44),
                    (101, 204, -58, 1.8, 1.2, -27),
                    (87, 229, -51, 0.9, 1, -31),
                    (74, 231, -43, 0.04, 0.08, -4),
                ],
                pearl,
                swing,
                8,
            )
        # Five sculpted vanes, pointed mounting and dangling star chain.
        for j, (ex, ey, bend) in enumerate(
            [(49, 6, 4), (61, 9, 4), (62, 26, 4), (59, 46, 2), (52, 57, 2)]
        ):
            y0 = 46 + j
            x0 = 38
            z0 = 13 - j * 3.1 if REV >= 2 else 11 - j * 0.9
            path = []
            for k in range(8):
                t = k / 7
                path.append(
                    (
                        mix(x0, ex, t) - bend * sin(pi * t),
                        mix(y0, ey, t) + sin(pi * t) * (5 if j < 3 else 2),
                        z0 - (16 + j * 4 if REV >= 2 else 15) * t,
                        (5.1 - j * 0.31) * sin(pi * t) ** 0.69 + 0.04,
                        2.8 * sin(t * pi) + 0.08,
                        -32,
                    )
                )
            curl(plum, s, path, wing if j in [0, 3] else indigo, H, 10, 15)
            plum.trim(
                [
                    (s * x, y, z + 1.9, 0.12 + min(0.43, w * 0.18))
                    for x, y, z, w, d, r in path
                ],
                fade,
                H,
            )
        x = s * (37.5 if REV >= 4 else 36.7)
        # Wrap the mount around the side of the head.
        if REV >= 4:
            plum.strand(
                [(x, 44, 12, 3, 3), (x, 46, 23, 6, 5), (x, 46, 32, 3.5, 4)],
                wing,
                H,
                6,
                10,
                hard=True,
            )
            plum.trim(
                [
                    (s * 33, 55, 25),
                    (s * 35, 52, 30),
                    (x, 46, 33),
                    (s * 43, 42, 24),
                    (s * 48, 38, 6),
                ],
                gilt,
                H,
                1.12,
            )
        start = len(plum.pos)
        plum.jewel(x, 46, 32 if REV >= 4 else 21, 11.65, 17.6, H)
        for i in range(start, len(plum.pos)):
            px, py, pz = plum.pos[i]
            plum.pos[i] = (
                px,
                py + (s * px - abs(x) * U) * (0.93 if REV >= 4 else 0.68),
                pz,
            )
        for j in [0, 1]:
            cx = (42.3 + 1.8 * j) * s
            top = 53 + j * 2
            bot = 82 + j * 6
            bone = h + "Tassel"
            plum.trim(
                [
                    (x, 53, 28 if REV >= 4 else 15),
                    (cx, 60, 15 - j * 4),
                    (cx, bot, 12 - j * 3),
                ],
                gilt,
                bone,
                0.71,
            )
            for k in range(5):
                y = 60 + (bot - 60) * k / 4
                plum.ring(
                    [
                        (y - 1.9, 0.2, 0.18, 19 - j * 4, cx),
                        (y, 1.36, 1.36, 19 - j * 4, cx),
                        (y + 1.8, 0.25, 0.35, 19 - j * 4, cx),
                    ],
                    gilt if k != 3 else cyan,
                    bone,
                    8,
                    hard=True,
                )
            if j == 0:
                plum.tassel(cx, bot - 1, 19, 23, 2.15, bone)
            else:
                plum.jewel(cx, bot + 3, 13, 1.6, 3.7, bone)
    for o in (sides, back, light, plum):
        save(o)
    return pieces
