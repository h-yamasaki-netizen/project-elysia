"""Hand-local landmark rig, finger surfaces and authored poses.
Drawing axes are outward X, down Y, thumb-side Z. All dimensional controls
are in pixels of sheet 05. A unit rotation acts in the glTF frame (Y up)."""

from workshop import *
from mathutils import Quaternion

SHOULDER = 57
ELBOW = 145
WRIST = 222
ARM_Y = 143
HAND_Y = 144
DIGITS = ("Index", "Middle", "Ring", "Little", "Thumb")
SEGMENTS = ("Proximal", "Intermediate", "Distal")
SIDES = ((-1, "right"), (1, "left"))


# The index and little finger sit on different stations of the palm.
# Signed axial offsets avoid an identical fan of four straight tubes.
def layout(s):
    reach = 22.8 if s < 0 else 22.5
    depth = 9.85 if s < 0 else 9.95
    center = V((reach, depth, -0.45 if s < 0 else 0.1))
    values = (
        # xoff, yoff, zoff, first, second, third, radius
        (3.30, -7.55, 7.65, 10.05, 7.23, 6.8, 2.46),
        (3.78, -7.42, 2.55, 10.75, 7.6, 7.6, 2.53),
        (3.39, -7.35, -2.61, 10.35, 7.05, 7.02, 2.40),
        (2.48, -7.36, -7.28, 9.22, 6.84, 5.98, 2.12),
    )
    for i, (x, y, z, l1, l2, l3, r) in enumerate(values):
        # Adjust the ulnar grip of the support hand independently.
        p = center + V((x - (0.32, 0.42, 0.36, 0.43)[i], y, z))
        rest = [p]
        for length in (l1, l2, l3):
            rest.append(rest[-1] + V((length, 0, 0)))
        angles = (
            ([63, 124, 182], [65, 128, 188], [62, 124, 186], [54, 118, 181])[i]
            if s < 0
            else ([61, 121, 179], [64, 127, 186], [63, 126, 188], [55, 119, 183])[i]
        )
        target = [p]
        for deg, l in zip(angles, (l1, l2, l3)):
            a = radians(deg)
            target.append(target[-1] + V((l * cos(a), l * sin(a), 0)))
        yield DIGITS[i], rest, target, r, center
    # The thumb originates over the thenar pad, not on the far row of knuckles.
    target = [
        V((9.1, 2.85, 7.6)),
        center + V((-8.6, 3.0, 10.55)),
        center + V((-6.15, 9.84, 7.98)),
        center + V((1.95, 11.81, 3.51)),
    ]
    if s > 0:
        target[1].z += 0.6
        target[2].x -= 0.55
        target[3] += V((-0.74, -0.18, 1.18))
    rest = [target[0]]
    for i, axis in enumerate([(1, 0.22, 0.73), (1, 0.1, 0.42), (1, 0.05, 0.14)]):
        rest.append(
            rest[-1] + V(axis).normalized() * (target[i + 1] - target[i]).length
        )
    yield "Thumb", rest, target, 2.85, center


def local(s, p):
    return (s * (WRIST + p[0]), HAND_Y + p[1], p[2])


def bind_pose(s, h, joint):
    for name, rest, target, r, c in layout(s):
        for j, part in enumerate(SEGMENTS):
            x, y, z = local(1, rest[j])
            joint(
                name + part,
                "Hand" if j == 0 else name + SEGMENTS[j - 1],
                x,
                y,
                z,
                (rest[j + 1] - rest[j]).length,
            )
    x, y, z = local(1, c)
    joint("Socket", "Hand", x, y, z, 6)
    joint("TrailBase", "Socket", x, y, z + 24, 4)
    joint("TrailTip", "Socket", x, y, z + 324, 4)


def articulation():
    grip = {}
    loose = {}
    for s, h in SIDES:

        def direction(p):
            return V((p.x * s, -p.y, p.z)).normalized()

        for i, (name, rest, target, r, c) in enumerate(layout(s)):
            parent = Quaternion()
            for j, part in enumerate(SEGMENTS):
                # Solve the joint in the parent frame, so pose data are also usable by Blender.
                a = direction(rest[j + 1] - rest[j])
                b = direction(target[j + 1] - target[j])
                q = a.rotation_difference(parent.inverted() @ b)
                parent = parent @ q
                k = h + name + part
                # Release the thumb pad slightly. A 2° change at the first
                # joint clears the index and middle glove surfaces in both LODs.
                if name == "Thumb" and j == 0:
                    q = Quaternion((0, 0, 1), -s * radians(2)) @ q
                grip[k] = tuple(q.to_euler("ZXY"))
                loose[k] = (
                    (0, 0, -s * (0.13 + 0.047 * i) * [1, 1.25, 0.62][j])
                    if i < 4
                    else (0, 0.11 * s, -s * [0.21, 0.18, 0.10][j])
                )
    return grip, loose


def fingers(body, s, h):
    for i, (name, rest, target, r, c) in enumerate(layout(s)):
        parts = [h + "Hand"] + [h + name + j for j in SEGMENTS]

        def bind(p, u, v):
            # Blend only near knuckles. This keeps the glove pads round in flexion.
            x = abs(p[0]) - WRIST
            for j, knot in enumerate(rest[:3]):
                d = x - knot[0]
                a = 2.36 if j > 0 else 2.92
                if d <= a:
                    return blend(parts[j], parts[j + 1], smooth(-a, a, d))
            return parts[3]

        def section(u, v):
            j = math.floor(v * 3)
            if j >= 3:
                j = 2
            t = v * 3 - j
            d = rest[j + 1] - rest[j]
            p = rest[j] + t * d
            if j == 0:
                p -= d.normalized() * 2.35 * (1 - t) ** 4
            # Round finger tip and curved knuckle. The thinning zones are off the joints.
            w = r * (1 - 0.16 * v + 0.034 * cos(6 * pi * v))
            if i == 4:
                w *= 1.02
            if j == 2 and t > 0.65:
                w *= max(0.035, sqrt(max(0, 1 - ((t - 0.65) / 0.35) ** 2)))
            a = 2 * pi * u
            side = V((0, 1, 0))
            breadth = d.normalized().cross(side).normalized()
            p += side * (w * sin(a)) + breadth * (w * 0.97 * cos(a))
            return local(s, p)

        body.grid(
            8 if LOW else 14, 12 if LOW else 24, section, leather, bind, flip=s > 0
        )


def sleeve(body, trim, s, h):
    def bind(p, u, v):
        x = abs(p[0])
        if x < 92:
            return blend(h + "Shoulder", h + "UpperArm", smooth(36, 69, x))
        if x < 180:
            return blend(
                h + "UpperArm", h + "LowerArm", smooth(ELBOW - 13, ELBOW + 12, x)
            )
        return blend(h + "LowerArm", h + "Hand", smooth(WRIST - 7, WRIST + 7, x))

    # station, radii, axial offset, height
    rows = [
        (38, 10, 9, 0, 144),
        (48, 15, 13, 0, 143),
        (57, 15, 15, 0, 143),
        (67, 13.4, 13.1, -0.4, 143),
        (87, 11.85, 11.4, -0.4, 143),
        (112, 10.45, 10.4, 0, 143),
        (123, 11.45, 10.9, 0, 143),
        (130, 10.45, 10.2, 0, 143),
        (140, 9.14, 8.6, -1, 143),
        (145, 8.57, 8.02, -1, 143),
        (153, 9.62, 8.83, -0.71, 143),
        (165, 10, 9.2, -0.5, 143),
        (181, 8.47, 8.34, -0.2, 143),
        (199, 6.92, 7.15, -0.1, 143),
        (213, 5.85, 6.27, 0, 144),
        (221, 5.14, 6.35, 0, 144),
        (226, 5.4, 7.55, 0.7, 144.45),
        (233, 5.37, 10.14, 1.15, 145),
        (241, 4.66, 10.64, 0, 145.9),
        (246, 4.14, 10.27, 0, 146),
        (248.1, 3.22, 9.71, 0, 146),
        (249.15, 1.42, 7.8, 0, 146),
        (249.4, 0.08, 0.12, 0, 146),
    ]
    body.ring(
        rows,
        lambda u, v: twill if v < 0.283 else leather,
        bind,
        26,
        0,
        s,
        div=1 if LOW else 2,
    )
    for x, r in [(122, 11.95), (126, 11.75), (215, 6.65), (219, 6.55)]:
        trim.ring(
            [
                (x, r, r, -0.23, 143 if x < WRIST - 10 else 144),
                (x + 1.45, r, r, -0.23, 143 if x < WRIST - 10 else 144),
            ],
            gilt,
            bind,
            18,
            0,
            s,
        )
    for j in (-1, 1):
        trim.trim(
            [
                (s * x, 143 + j * y, z)
                for x, y, z in [
                    (126, 10.5, 2),
                    (139, 7.7, 5.1),
                    (161, 4.86, 8.62),
                    (181, -0.15, 8.76),
                    (205, -4.15, 5.62),
                    (216, -5.82, 1.84),
                ]
            ],
            gilt,
            bind,
            0.7,
            27,
        )
    trim.jewel(s * 161, 143, 9.07, 9.4, 4.27, bind, tone=shimmer)
    trim.trim(
        [
            (s * 222, 141, 5.6),
            (s * 230, 140.5, 6.3),
            (s * 239, 141.6, 5.3),
            (s * 245, 142.5, 0.5),
        ],
        shimmer,
        bind,
        0.48,
        13,
    )
    fingers(body, s, h)


def props(o, s, h, shape):
    # Reorient the existing fictional prop as a rigid whole. Its longitudinal axis
    # follows the row of knuckles. Preserve positive handedness on both sides.
    k = len(o.pos)
    shape(o, s, h)
    c = next(layout(s))[-1]
    x, y, z = local(s, c)
    for i in range(k, len(o.pos)):
        xx, yy, zz = o.pos[i]
        dx, dy, dz = xx / U - 192 * s, -yy / U, zz / U - (FLOOR - 150)
        # Flatten the embossed thread under the glove. Keep its colour in the
        # gaps between fingers, with full relief beyond the palm.
        r = sqrt(dx * dx + dy * dy)
        relief = smooth(10.7, 14.6, abs(dz))
        if r > 3.57 and abs(dz) < 14.6:
            ratio = mix(3.57 / r, 1.0, relief)
            dx, dy = dx * ratio, dy * ratio
        o.pos[i] = b((x + dx, y + dy, z + dz))
