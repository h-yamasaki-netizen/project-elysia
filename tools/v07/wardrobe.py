"""Fitted tailoring, embroidered borders, textile layers and faceted stage props.
Body units are those of workshop.py, with profile station heights from 05.
"""

from workshop import *


def trunk(p, u, v):
    y = p[1]
    if y < 126:
        return blend("neck", "chest", smooth(108, 126, y))
    if y < 233:
        return blend("chest", "spine", smooth(184, 232, y))
    return blend("spine", "hips", smooth(232, 278, y))


# Horizontal sections of the fitted body. Front, back, lateral extent and
# the centre seam of the bodice are independent functions of height.
profile = [
    (86, 9, 7, -10),
    (94, 12, 11, -16),
    (107, 14, 12, -18),
    (115, 15, 14, -19),
    (126, 22, 16, -24),
    (132, 42, 18, -26),
    (139, 53, 22, -28),
    (148, 49, 30, -30),
    (160, 43, 43, -30),
    (170, 42, 49, -29),
    (177, 41, 48, -28),
    (187, 38, 38, -26),
    (196, 34, 30, -24),
    (209, 31, 25, -23),
    (221, 30, 24, -24),
    (234, 32, 25, -27),
    (249, 40, 29, -32),
    (264, 46, 32, -37),
    (281, 50, 33, -39),
    (300, 49, 31, -38),
    (314, 45, 28, -32),
    (323, 34, 22, -25),
    (328, 21, 13, -19),
    (330, 9, 4, -11),
]


def section(y):
    i = 0
    while i + 2 < len(profile) and profile[i + 1][0] < y:
        i += 1
    a, c = profile[i], profile[i + 1]
    return spline(profile, (i + sat((y - a[0]) / (c[0] - a[0]))) / (len(profile) - 1))[
        1:
    ]


def bust(x, y):
    return (2.8 * gauss(abs(x) - 15, 11) - 6.4 * gauss(x, 6)) * gauss(y - 171, 17)


def front(x, y, pad=0):
    r, f, d = section(y)
    return (
        x,
        y,
        (f + d) * 0.5
        + (f - d) * 0.5 * sqrt(max(0.005, 1 - (x / r) ** 2))
        + bust(x, y)
        + pad,
    )


def make_torso(body, regalia, trim):
    def skinpt(u, v):
        a = 2 * pi * u
        y = spline(profile, v)[0]
        r, f, d = section(y)
        x = r * sin(a)
        return (
            x,
            y,
            (f + d) * 0.5 + (f - d) * 0.5 * cos(a) + bust(x, y) * max(0, cos(a)),
        )

    body.grid(
        amount(60, 28),
        amount(74, 42, 0.68),
        skinpt,
        lambda u, v: skin if v < 0.115 else navy,
        trunk,
    )

    # High collar curves into a V at the clavicle.
    def collar(u, v):
        a = 2 * pi * u
        r = 16 + 3 * v + 9 * v**4
        y = 102 + 29 * v + 10 * gauss(min(a, 2 * pi - a), 0.32) * (1 + 0.32 * v)
        return (r * sin(a), y, -2 + (18 + 8 * v) * cos(a))

    regalia.grid(amount(64), 10, collar, navy, trunk)
    for t in [0, 0.105, 0.84]:
        trim.trim(
            [
                (x * 1.026, y, z * 1.031)
                for x, y, z in [collar(k / 48, t) for k in range(49)]
            ],
            gilt,
            trunk,
            0.8,
            76,
        )
    # Corset, high white bib, cup seams, lacing and crest on the back.
    for s in [1, -1]:
        for off in [0, 0.5]:
            trim.trim(
                [
                    front(x * s, y, pad)
                    for x, y, pad in [
                        (6 + off, 139, 8),
                        (13 + off, 153, 3),
                        (4, 167, 2.8),
                        (0.3, 186, 2.6),
                        (13, 202, 1.5),
                        (16, 224, 2),
                        (15, 236, 2),
                    ]
                ],
                gilt,
                trunk,
                0.48,
            )
        for j, pts in enumerate(
            [
                [(46, 139), (38, 154), (31, 172), (25, 193), (23, 211), (22, 229)],
                [(2, 139), (12, 149), (22, 161), (23, 176), (21, 196)],
                [(2, 130), (11, 124), (17, 128), (22, 137)],
            ]
        ):
            trim.trim([front(s * x, y, 2.3) for x, y in pts], gilt, trunk, 0.59)

        def lapel(u, v):
            y = 132 + 66 * v + 2 * sin(u * pi)
            x = s * mix(14 + 16 * sin(pi * 0.7 * v) + v**2, 40 - v * 9, u * (1 - v**4))
            if REV >= 2:
                x = s * mix(
                    11 + 13 * sin(pi * 0.68 * v) + v**3, 39 - 12 * v, u * (1 - v**5)
                )
            return front(x, y, 3.4 + 1.7 * sin(pi * u))

        regalia.grid(amount(18), amount(24), lapel, ivory, trunk, flip=s < 0)
        for t in [0, 1]:
            trim.trim([lapel(t, k / 12) for k in range(13)], gilt, trunk, 0.78)
        x, y, z = lapel(0.48, 0.53)
        trim.jewel(x, y, z + 1.5, 3.9, 7, trunk, tone=shimmer)
        regalia.trim(
            [(s * 8, 109, 14), (s * 4, 116, 16), (0.02, 128, 21)], gilt, trunk, 0.6
        )
        # Princess seams continue around the back even under the long hair.
        trim.trim(
            [
                (s * r * 0.66, y, (d + f) * 0.5 - (f - d) * 0.39 - 1.4)
                for y, r, f, d in profile[5:17]
            ],
            gilt,
            trunk,
            0.6,
        )
        for y in [161, 174, 187, 200, 213, 226]:
            x = 3.6 * gauss(y - 190, 28) + 0.9
            trim.trim(
                [front(x * s, y - 5, 2.3), front(0, y, 3.6), front(-x * s, y + 5, 2.3)],
                gilt,
                trunk,
                0.44,
                6,
            )
    if REV >= 3:
        for s in [-1, 1]:
            trim.trim(
                [
                    (s * x, y, z)
                    for x, y, z in [
                        (1, 179, 48),
                        (7, 193, 34),
                        (11, 211, 24),
                        (14, 231, 24),
                    ]
                ],
                gilt,
                trunk,
                0.62,
            )
    for y in [158, 178, 196, 218]:
        trim.jewel(*front(0, y, 3.5), 2.9, 5.3, trunk, tone=gilt)
    trim.jewel(0, 148, -34, 10, 20, trunk, sign=-1, tone=shimmer)


def cape(cloth, braid):
    # Three circumferential layers with physical hems and a shadow lining.
    for s, h in [(-1, "right"), (1, "left")]:

        def bind(p, u, v):
            return blend("chest", h + "Shoulder", smooth(18, 64, abs(p[0])) * 0.65)

        for tier in (2, 1, 0):

            def at(a, v, underside=0):
                # Front, shoulder crest, back. At rest the arch clears the arm.
                sa = sin(a)
                ca = cos(a)
                edge = 86 + 2 * tier
                wide = 24 + v * (edge - 24)
                x = (wide * sa + max(0, ca) * (3 + 7 * v)) * s
                bottom = 153 + 12 * sin(2 * a) - 26 * sa**4 + 5.5 * sin(3 * a)
                if ca < 0:
                    bottom = 157 - 30 * sa**3 + 6 * abs(ca) ** 4
                if REV >= 2:
                    bottom = (
                        145 + 14 * sin(2 * a) - 16 * sa**4
                        if ca >= 0
                        else 168 - 39 * sa**2
                    )
                    if tier:
                        bottom += 7.4 * tier + 4 * abs(ca)
                elif tier:
                    bottom += tier * (12 + 7 * (ca < 0)) * sin(a * pi / pi) ** 0.86
                y = mix(114 + 6 * ca, bottom, v**0.79) - 4.5 * sin(v * pi) + underside
                z = (
                    ca * (24 + v * (17 + 6 * sa) + sin(v * pi) * 6)
                    + 3 * sin(a * 6.5) * v * v
                )
                z += max(0, ca) * v * 4 - 4 * (1 - v)
                if REV >= 2:
                    y += 0.5 + 6 * sa * gauss(v - 0.63, 0.21) - 6.7 * sin(2 * a) * v
                    z -= 3 * ca * v * sa
                    if tier:
                        x *= 1 - 0.070 * tier
                        z *= 1 + 0.041 * tier
                        y += 3 * tier
                elif tier:
                    x *= 1 - 0.072 * tier
                    z *= 1 - 0.045 * tier
                    y += 5 * tier
                if REV >= 3:
                    # Pleated shoulder arc, shallower front return and
                    # a short lining high enough to leave the arm free.
                    y -= max(0, -ca) * 6.2 * v
                    y -= max(0, ca) * tier * 4.2
                    y += 4.5 * sa**3 * v - 4.7 * sin(pi * v) * sa
                    if tier:
                        y -= 5.8 * gauss(sa - 0.89, 0.14) * v
                        z += ca * 2
                if REV >= 4 and tier:
                    y -= max(0.0, -ca) * 7.2 * v
                return x, y, z

            start = 0 if not tier else 0.76
            end = pi if not tier else pi - 0.32

            def panel(u, v):
                return at(mix(start, end, u), v)

            cloth.grid(
                amount(72),
                amount(12),
                panel,
                brocade if tier == 0 else (ivory if tier == 1 else lining),
                bind,
                flip=s < 0,
                uv=lambda u, v: (u, v),
            )
            if tier == 0:
                cloth.grid(
                    amount(56),
                    amount(9),
                    lambda u, v: at(pi * u, v, 1.5),
                    lining,
                    bind,
                    flip=s > 0,
                )
            for j in [0, 0.1] if not tier else [0]:
                braid.trim(
                    [panel(k / 50, 1 - j) for k in range(51)],
                    gilt if tier < 2 else twill,
                    bind,
                    1.07 if not j else 0.51,
                    65,
                )
            if tier == 0:
                # Small stars and vine along the front edge.
                for a in [0.26, 0.51, 0.79, 1.03]:
                    x, y, z = at(a, 0.67)
                    braid.jewel(x, y, z + 2.7, 3.2, 4.75, bind, tone=gilt)
                braid.trim(
                    [
                        (x, y - 1, z + 2)
                        for x, y, z in [
                            at(0.13 + k * 0.07, 0.67 + 0.084 * sin(k * 0.9))
                            for k in range(16)
                        ]
                    ],
                    gilt,
                    bind,
                    0.45,
                )
                braid.trim([panel(k / 48, 0) for k in range(49)], ivory, bind, 1.76, 58)
    braid.jewel(0, 143, 49, 14.4, 18.9, "chest")
    braid.jewel(0, 154, -47, 15, 21, "chest", sign=-1, tone=gilt)


def sleeves(body, trim, s, h):
    upper = h + "UpperArm"
    lower = h + "LowerArm"
    hand = h + "Hand"

    def bind(p, u, v):
        x = abs(p[0])
        if x < 85:
            return blend(h + "Shoulder", upper, smooth(38, 68, x))
        if x > 151:
            return blend(lower, hand, smooth(163, 179, x))
        return blend(upper, lower, smooth(115, 139, x))

    # Deltoid, fitted sleeve, forearm and glove. The palm flattens towards
    # the metacarpals. Each gloved digit flexes at three phalanges.
    body.ring(
        [
            (38, 10, 9, 0, 143),
            (48, 15, 13, 0, 142),
            (57, 15, 15, 0, 141),
            (65, 13.6, 13.4, -0.4, 141),
            (79, 11.2, 11, -0.4, 141),
            (97, 10.5, 10.2, 0, 141),
            (109, 11.5, 10.7, 0, 141),
            (120, 9.6, 9, -1, 141),
            (126, 8.9, 8.3, -1, 141),
            (130, 8.9, 8, -0.8, 141),
            (138, 9.1, 8.1, -0.6, 141),
            (147, 7.7, 7.6, -0.4, 141),
            (160, 6, 6.7, 0, 141),
            (169, 5, 6, 0, 142),
            (175, 5, 7.5, 0, 142),
            (182, 5.7, 10, 0, 143),
            (191, 5.4, 10.7, 0.2, 144),
            (196, 4.3, 10, 0.2, 144),
            (199, 2, 8, 0, 144),
        ],
        lambda u, v: twill if v < 0.35 else leather,
        bind,
        24,
        0,
        s,
        div=2 if not LOW else 1,
    )
    for x, r in [(113, 11.5), (116, 10.6), (166, 6.5), (170, 5.9)]:
        trim.ring(
            [(x, r, r, -0.35, 141), (x + 1.35, r, r, -0.35, 141)], gilt, bind, 18, 0, s
        )
    for j in [-1, 1]:
        trim.trim(
            [
                (s * 112, 141 + j * 11, 0),
                (s * 119, 141 + j * 8, 6),
                (s * 132, 141 + j * 3, 8),
                (s * 147, 141 - j * 3, 8.3),
                (s * 166, 142 - j * 6, 1),
            ],
            gilt,
            bind,
            0.68,
            16,
        )
    trim.jewel(s * 130, 141, 8.9, 7, 4, bind, tone=shimmer)
    for j, f in enumerate(["Index", "Middle", "Ring", "Little", "Thumb"]):
        t0 = 178 if j == 4 else 195
        length = [26, 29, 25, 20, 20][j]

        def skin(p, u, v):
            d = abs(p[0]) - t0
            prox = h + f + "Proximal"
            middle = h + f + "Intermediate"
            if d < 6:
                return blend(hand, prox, smooth(-1, 4, d))
            if d < 13:
                return blend(prox, middle, smooth(7, 12, d))
            return blend(middle, h + f + "Distal", smooth(14, 18, d))

        path = []
        for i in range(7):
            t = i / 6
            z = (
                (1.5 - j) * 5.03 * (1 + 0.27 * t)
                if j != 4
                else 8.2 + 8.6 * sin(t * pi * 0.59)
            )
            r = (
                (2.6 if j != 4 else 3.24)
                * (1 - 0.4 * t)
                * (1 - 0.88 * smooth(0.8, 1, t))
            )
            path.append(
                (
                    s * (t0 + t * length),
                    144 + 1.3 * t + 2 * t * t + (2 if j == 4 else 0),
                    z,
                    r,
                    r * 0.91,
                )
            )
        body.strand(path, leather, skin, 12, 9)


def limb(body, trim, s, h):
    def bind(p, u, v):
        y = p[1]
        if y < 365:
            return blend("hips", h + "UpperLeg", smooth(285, 329, y))
        if y < 575:
            return blend(h + "UpperLeg", h + "LowerLeg", smooth(426, 478, y))
        return blend(h + "LowerLeg", h + "Foot", smooth(597, 625, y))

    # Inner radius, tibial ridge and posterior calf taper on separate sections.
    rows = [
        (276, 18, 22, -1, 24),
        (291, 23.6, 29, -2, 25),
        (310, 27, 32, -1.7, 26),
        (329, 27, 31, 0, 26),
        (348, 25.6, 30, 1, 26),
        (368, 23.8, 28, 2, 25),
        (389, 21, 25, 2, 23),
        (414, 18, 22, 2, 20),
        (435, 15.6, 19, 3, 17.5),
        (446, 15, 18.4, 3.8, 17),
        (453, 14.7, 18, 3.5, 17),
        (460, 14.6, 17, 1, 17),
        (471, 14.3, 16, -1.6, 17),
        (486, 16.4, 18, -3.7, 18.4),
        (508, 17.2, 19.1, -4.2, 19),
        (526, 16.1, 17.7, -3, 18.6),
        (549, 12.95, 14.2, -1.74, 16.9),
        (567, 10.96, 12.8, -1.1, 15.4),
        (590, 9.27, 10.7, -0.76, 14.4),
        (619, 8.3, 10, 0, 14.3),
        (627, 7.5, 8, 3, 14.2),
    ]
    body.ring(
        [(y, r, d, z, x * s) for y, r, d, z, x in rows],
        legs,
        bind,
        32,
        div=2 if not LOW else 1,
        modify=lambda p, a, v: (
            p[0],
            p[1],
            p[2] + 2.12 * gauss(p[1] - 448, 11) * max(0, cos(a)) ** 6,
        ),
    )
    for path in [
        [
            (35, 322, 32),
            (37, 341, 30),
            (34, 359, 30.4),
            (39, 370, 26),
            (35, 391, 23),
            (29, 416, 20),
        ],
        [
            (51, 343, 10),
            (46, 355, 23),
            (36, 362, 30),
            (29, 374, 30),
            (19, 401, 26),
            (16, 411, 25),
        ],
        [(52, 344, -2), (49, 362, 9), (38, 386, 23), (29, 417, 20)],
    ]:
        trim.trim([(s * x, y, z) for x, y, z in path], gilt, bind, 0.6)
    trim.jewel(s * 39, 360, 29, 4.65, 8, bind, tone=gilt)
    foot = h + "Foot"

    # Raised boot, stepped cuff, fitted instep, toe cap, outsole and heel.
    def boot(p, a, v):
        return p[0], p[1] + 3.1 * cos(a * 4) * gauss(p[1] - 565, 8), p[2]

    body.ring(
        [
            (y, r, d, z, x * s)
            for y, r, d, z, x in [
                (565, 13, 15, -0.8, 15.6),
                (572, 13, 14, -1, 15.6),
                (588, 11, 12.9, -2, 14.7),
                (606, 10, 12.2, -1, 14.2),
                (612, 10.5, 13, -1, 14.3),
                (617, 10, 12, 0, 14.4),
                (624, 11, 16, 1, 14.4),
                (631, 12.1, 18.5, 1.7, 14.4),
                (639, 12.9, 21, 2.5, 14.4),
                (648, 11, 21, 4, 14.4),
            ]
        ],
        leather,
        bind,
        28,
        modify=boot,
        div=2,
    )
    trim.ring(
        [
            (565, 14, 15.9, -0.8, 15.6 * s),
            (566.4, 14, 15.9, -0.8, 15.6 * s),
            (569, 13.8, 15.3, -0.8, 15.6 * s),
        ],
        gilt,
        bind,
        30,
        modify=boot,
    )

    # Loft the toe in depth, receding to the arch.
    def toe(u, v):
        z, ry, rx, cy = spline(
            [
                (-16, 4, 6, 639),
                (-12, 9.4, 11, 637),
                (1, 15, 13, 633),
                (14, 15.2, 12, 637),
                (24, 11.3, 11.4, 646),
                (36, 8.9, 12.6, 655),
                (47, 7, 13.5, 658),
                (55, 5.4, 10.2, 659),
                (59, 1.3, 4, 661),
            ],
            v,
        )
        a = u * 2 * pi
        return (s * (14.4 + 0.027 * z) + rx * sin(a), min(664, cy + ry * cos(a)), z)

    body.grid(amount(28), amount(26), toe, leather, foot)

    def bottom(u, v):
        z, w, y = spline(
            [
                (-16, 5, 646),
                (-12, 11, 645),
                (4, 12, 645),
                (12, 11, 648),
                (23, 11, 655),
                (30, 11.5, 662),
                (41, 14, 664),
                (53, 12.3, 664),
                (58, 7.9, 664),
                (60, 2, 663),
            ],
            v,
        )
        a = 2 * pi * u
        return (s * (14.4 + 0.027 * z) + w * sin(a), y + 3.98 * cos(a), z)

    body.grid(
        amount(23),
        amount(25),
        bottom,
        lambda u, v: gilt if 0.064 < min(u, 1 - u) < 0.227 else sole,
        foot,
    )
    body.ring(
        [
            (641, 11, 10, -6, s * 14.4),
            (649, 8.8, 8, -6, s * 14.4),
            (665, 6, 6, -7.1, s * 14.4),
            (668, 6.4, 6, -7, s * 14.4),
            (668, 0.4, 0.5, -7, s * 14.4),
        ],
        sole,
        foot,
        17,
    )
    for sign in [1, -1]:
        trim.trim(
            [
                (s * (15 + sign * w), y, z + (0.9 if y > 623 else 0.25))
                for w, y, z in [
                    (9.5, 565, 10),
                    (5, 581, 12.1),
                    (3.3, 590, 11.3),
                    (6.8, 604, 9.6),
                    (4.4, 613, 12),
                    (2.4, 622, 17),
                    (9, 635, 19),
                    (12.4, 644, 26),
                    (12, 654, 43),
                    (6, 654, 51),
                    (0, 650, 45),
                ]
            ],
            gilt,
            bind,
            0.84,
            30,
        )
        trim.trim(
            [
                (s * (14.3 + sign * w), y, z)
                for w, y, z in [
                    (10, 603, -3),
                    (11, 618, -1),
                    (12.5, 630, 4),
                    (13.5, 637, 8),
                    (12, 647, 23),
                    (11, 657, 32),
                    (10, 659, 44),
                ]
            ],
            gilt,
            bind,
            0.76,
        )
    trim.jewel(15 * s, 590, 13.5, 6.3, 13, bind)
    trim.jewel(14 * s, 618, 16.7, 4, 7, bind, tone=gilt)
    trim.jewel(15 * s, 652, 52, 4, 6, foot, tone=gilt)


def pleats(cloth, trim):
    def bind(p, u, v):
        x, y, z = p
        side = smooth(-14, 14, x)
        m = smooth(247, 300 if REV >= 2 else 316, y)
        a = smooth(-17, 12, z)
        d = {
            "hips": 1 - m,
            "leftPleat": m * a * side,
            "rightPleat": m * a * (1 - side),
            "leftCounter": m * (1 - a) * side,
            "rightCounter": m * (1 - a) * (1 - side),
        }
        return d

    N = 20
    for k in range(N):

        def panel(u, v, lining=False):
            a = (k + u - 0.5) * 2 * pi / N
            # Pleated knife fold. Recess one side of every panel under its neighbour.
            d = (
                -2.4
                if lining
                else (0.7 + v**0.7)
                * (1.4 - 2.8 * smooth(0.68, 0.94, u) - 1.28 * smooth(0.19, 0.014, u))
            )
            y = 237 + v * (95 - 11 * sin(a) ** 2) + 1.78 * v**2 * cos(4 * a)
            r = 36 + (25 if REV >= 2 else 29) * sin(v * pi * 0.46) + d
            return r * sin(a), y, -2 + (33 + 17 * sin(v * pi * 0.58) + d) * cos(a)

        cloth.grid(4 if LOW else 8, 8 if LOW else 13, panel, hem, bind)
        cloth.grid(3, 5, lambda u, v: panel(u, v, True), midnight, bind, flip=True)
        cloth.grid(4, 1, lambda u, v: panel(u, 1, v > 0.5), midnight, bind)
        if k % 2 == 0:
            x, y, z = panel(0.5, 0.88)
            if abs(z) > 19:
                trim.jewel(
                    x,
                    y,
                    z + (2.6 if z > 0 else -4.2),
                    3,
                    5,
                    bind,
                    sign=1 if z > 0 else -1,
                    tone=shimmer,
                )
    # V-shaped belt, central clasp and paired side plates.
    for s in [-1, 1]:

        def girdle(u, v):
            a = u * pi
            return (
                s * (36 + 6 * v) * sin(a),
                218 + 15 * v + 14 * (abs(cos(a)) ** 5),
                -2 + (30 + 6 * v) * cos(a),
            )

        cloth.grid(
            amount(58),
            8,
            girdle,
            belt,
            "hips",
            flip=s < 0,
            uv=lambda u, v: (u * 7 % 1, v),
        )
        for v in [0, 1]:
            trim.trim([girdle(i / 28, v) for i in range(29)], gilt, "hips", 0.97)
        for i in range(4):
            x, y, z = girdle(0.081 + i * 0.11, 0.52)
            trim.jewel(x, y, z + 0.85, 2, 3, "hips", tone=gilt)

        def guard(u, v):
            x, y, z = spline([(25, 242, 32), (36, 235, 24), (49, 244, 14)], u)
            tip = 11 + 24 * (1 - abs(2 * u - 1))
            return s * (x + v * 6), y + tip * v, z + v * 12 + 3.5 * sin(pi * u)

        cloth.grid(16, 7, guard, navy, "hips", flip=s < 0)
        for u in [0, 0.5, 1]:
            trim.trim([guard(u, t / 5) for t in range(6)], gilt, "hips", 0.68)
        trim.trim([guard(t / 12, 1) for t in range(13)], gilt, "hips", 1)
        if REV >= 4:
            trim.trim(
                [(s * 36, 256, 40), (s * 38, 262, 47), (s * 40, 266, 55)],
                gilt,
                "hips",
                1.32,
            )
        trim.jewel(36 * s, 257, 43, 7, 11, "hips")
        trim.tassel(s * 40, 265, 55, 49, 5.1, bind)
    for sign in [1, -1]:
        trim.jewel(0, 239, sign * 36, 14, 18, "hips", sign)
    for i in range(3):
        trim.jewel(0, 268 + 20 * i, -56, 8, 13, bind, -1, gilt if i != 1 else cyan)


def train(cloth, trim, s, h):
    def bind(p, u, v):
        x, y, z = p
        a = smooth(244, 316, y)
        d = smooth(327, 480, y)
        return {"hips": 1 - a, h + "Ribbon": a * (1 - d), h + "Train": a * d}

    # Cross-sections of an open satin panel, from anterior fold to centre back.
    # The turned-over white edge, underside and gold piping share the same rim.
    def tail(u, v, under=0):
        x0, y0, z0 = spline(
            [
                (37, 244, 36),
                (49, 250, 19),
                (48, 251, -6),
                (41, 249, -29),
                (25, 249, -41),
                (6, 244, -40),
            ],
            u,
        )
        xe, ye, ze = spline(
            [
                (68, 573, -4),
                (116, 502, -54),
                (107, 470, -72),
                (77, 443, -83),
                (32, 420, -69),
                (12, 377, -57),
            ],
            u,
        )
        if REV >= 2:
            ye += 29 * sin(pi * u) ** 2 + (
                18 * gauss(u - 0.76, 0.13) if REV >= 3 else 0
            )
            xe += 22 * gauss(u - 0.72, 0.16)
            if REV >= 3:
                xe += 12 * gauss(u - 0.62, 0.26)
            ze += 9 * sin(pi * u)
        x = (
            mix(x0, xe, v**0.77)
            + 9 * sin(pi * v) * sin(pi * u)
            + 2.28 * sin(4 * pi * u + 0.76 * v) * v
        )
        y = mix(y0, ye, v)
        z = (
            mix(z0, ze, v**0.8)
            + 11 * sin(pi * v) * cos(pi * u)
            - 7 * sin(3 * pi * u) * v
        )
        if REV >= 2:
            z += 6.5 * gauss(u, 0.1) + 1.9 * sin(u * 29) * sin(pi * v)
        return (s * (x - under * sin(pi * u)), y - 0.5 * under, z - under * cos(pi * u))

    def silkpanel(u, v):
        return ivory if min(u, 1 - u) < 0.047 or v > 0.925 else azure

    cloth.grid(amount(40), amount(26), tail, silkpanel, bind, flip=s < 0)
    cloth.grid(
        amount(22), amount(16), lambda u, v: tail(u, v, 1.65), lining, bind, flip=s > 0
    )
    for u in [0, 1]:
        cloth.grid(1, 18, lambda i, v: tail(u, v, i * 1.65), ivory, bind)
    cloth.grid(26, 1, lambda u, v: tail(u, 1, v * 1.65), ivory, bind)

    def goldline(coords, r):
        trim.trim(
            [tail(u, v, -1.18) for u, v in coords],
            gilt,
            bind,
            r,
            max(13, len(coords) * 2),
        )

    for a in [0, 0.05, 0.242, 0.57, 0.95, 1]:
        goldline([(a, i / 14) for i in range(15)], 1.12 if a == 0 else 0.72)
    for a in [0.91, 0.94, 1]:
        goldline([(i / 22, a) for i in range(23)], 0.92)
    for j in range(2 if REV >= 2 else 3):
        goldline(
            [
                (0.08 + i * 0.028, 0.92 - 0.14 * j - 0.45 * sin(pi * i / 28))
                for i in range(29)
            ],
            0.56,
        )

    def emblem(u0, v0, w, h):
        for r, t in [(1, gilt), (0.55, shimmer)]:

            def q(u, v):
                a = u * 2 * pi
                f = (0.32 if round(u * 8) % 2 else 1) * r * (1 - v * 0.998)
                return tail(
                    u0 + w * f * sin(a),
                    v0 - h * f * cos(a),
                    -2 - v * 0.9 - (1 - r) * 2.6,
                )

            trim.grid(8, 1, q, t, bind, hard=True)

    emblem(0.152, 0.729, 0.086, 0.104)
    emblem(0.414, 0.762, 0.143, 0.139)
    emblem(0.67, 0.694, 0.082, 0.073)
    emblem(0.163, 0.39, 0.047, 0.042)
    emblem(0.084, 0.876, 0.029, 0.04)

    def fin(u, v):
        x, y, z = spline(
            [(38, 246, 29), (52, 246, 4), (47, 251, -29), (24, 252, -41)], u
        )
        return (
            s * (x + v * (44 - 27 * u)),
            y + v * (100 - 8 * sin(u * pi) - 45 * u),
            z + 11 * v * cos(pi * u),
        )

    cloth.grid(20, 10, fin, azure, bind)
    trim.trim([fin(i / 19, 1) for i in range(20)], gilt, bind, 0.91)
    trim.trim([fin(0, i / 7) for i in range(8)], gilt, bind, 0.86)
    x, y, z = fin(0.097, 0.78)
    trim.jewel(x, y, z + 3, 5, 9, bind, tone=shimmer)


def sabers(o, s, h):
    k = h + "Socket"
    x, y, z = s * 192, 150, 0

    def handle(rows, color):
        o.ring([(y - d, w, w, 0, x) for d, w in rows], color, k, 12, hard=True)

    handle(
        [(-47, 0.05), (-43, 5.5), (-38, 4.3), (-36, 3.6), (21, 3.6), (26, 6.5)], leather
    )
    for q in [-42, -37, 17, 21, 23]:
        handle([(q, 4.8), (q + 1, 5.4), (q + 2, 4.88)], gilt)
    for q in range(-33, 15, 9):
        o.trim(
            [
                (x + 3.9 * sin(i * pi / 4), y - q - i * 0.96, 3.9 * cos(i * pi / 4))
                for i in range(9)
            ],
            gilt,
            k,
            0.51,
            11,
        )
    # Narrow, four-facet crystal blade converging to a single point.
    for side in [-1, 1]:
        for face in [-1, 1]:

            def facet(u, v):
                t, w = spline(
                    [
                        (24, 8),
                        (44, 10),
                        (65, 8.6),
                        (111, 7.8),
                        (218, 6.7),
                        (279, 6),
                        (302, 4),
                        (324, 0.06),
                    ],
                    v,
                )
                return (x + side * u * w, y - t, face * (0.05 + (1 - u) * w * 0.56))

            o.grid(
                6,
                amount(21),
                facet,
                lambda u, v: ice if u > 0.79 else blade if face * side == 1 else cyan,
                k,
                hard=True,
            )
            o.trim([facet(0.98, i / 12) for i in range(13)], ice, k, 0.46)
        o.strand(
            [
                (x, y - 28, 0, 7, 6),
                (x + side * 14, y - 25, 0, 4, 4),
                (x + side * 25, y - 27, 0, 2, 2),
                (x + side * 36, y - 35, 0, 0.05, 0.08),
            ],
            gilt,
            k,
            16,
            8,
            hard=True,
        )
        o.strand(
            [
                (x + side * 9, y - 20, 0, 4, 4),
                (x + side * 26, y - 23, 0, 2.2, 2),
                (x + side * 33, y - 18, 0, 0.03, 0.03),
            ],
            gilt,
            k,
            9,
            6,
        )
        o.trim(
            [
                (x + side * 20, y - 27, 4),
                (x + side * 11, y - 32, 5),
                (x + side * 7, y - 49, 6),
                (x, y - 65, 6),
            ],
            gilt,
            k,
            1.5,
        )
        o.jewel(x, y - 30, 6 * side, 12, 18, k, side)
        o.jewel(x, y + 43, 4 * side, 7.8, 10, k, side)
        o.jewel(x, y - 54, 6 * side, 4, 12, k, side, shimmer)


def dress(rig, mat):
    body = Patch("Anatomy")
    regalia = Patch("Corset")
    trim = Patch("Filigree")
    cloth = Patch("Taffeta")
    mantle = Patch("Capelet")
    swords = Patch("Twin_Stars")
    make_torso(body, regalia, trim)
    cape(mantle, trim)
    pleats(cloth, trim)
    for s, h in [(-1, "right"), (1, "left")]:
        sleeves(body, trim, s, h)
        limb(body, trim, s, h)
        train(cloth, trim, s, h)
        sabers(swords, s, h)
    return [p.done(rig, mat) for p in [body, regalia, mantle, cloth, trim, swords]]
