"""Sculpt the original layered mesh, then fit paired temple settings."""

from workshop import *
import hair

ANGLE = 64
MOUNT = (39.65, 46, 10.7)


def sculpt(name, x, y, z, lift):
    side = 1 if x >= 0 else -1
    a = abs(x)
    if name == "Hair_Crown":
        # Fit the part on the frontal and parietal arcs without flattening the skull.
        x *= 1 - 0.035 * gauss(y - 52, 29)
        z -= 0.9 * gauss(y - 64, 17) * smooth(5, 34, z)
        y += 1.0 * gauss(y - 14, 17)
    if name == "Hair_Fringe":
        centre = gauss(x - 3, 15) * smooth(20, 37, z)
        z -= 1.25 * centre * gauss(y - 65, 20)
        y -= 2.15 * centre * smooth(48, 75, y)
        x -= side * 2.05 * gauss(y - 49, 19) * smooth(24, 39, a)
        # Short swept fringe and a finer kick beyond the temple.
        x -= side * 5.65 * smooth(34, 52, a) * gauss(y - 73, 15)
        y -= 1.75 * smooth(21, 39, a) * gauss(y - 70, 9)
        z += 1.75 * gauss(a - 30, 8) * gauss(y - 75, 17)
    if name == "Hair_Temples" or (name == "Hair_Wisps" and z > 8):
        x += side * (2.4 * gauss(y - 122, 26) - 2.2 * gauss(y - 72, 11))
        z -= 1.2 * gauss(y - 94, 13)
        y += 3.4 * smooth(109, 167, y)
    if name in ("Hair_Mantle", "Hair_Wisps") and z <= 8:
        # Reduce the outer fan at waist height only, and push lower tiers into
        # different depth planes. Keep the shoulder volume of the smaller locks.
        x -= side * (
            7.8 * gauss(y - 227, 35) * smooth(55, 92, a)
            + 2.9 * gauss(y - 159, 25) * smooth(48, 83, a)
        )
        x -= side * 3.15 * gauss(y - 102, 29) * smooth(38, 63, a)
        z += smooth(48, 93, -z) * (6.1 * gauss(y - 208, 54) + 3.1 * gauss(y - 148, 36))
        y += (4.3 * sin(0.098 * x + 0.05 * z) + 2.8 * cos(0.12 * z + side)) * smooth(
            164, 249, y
        )
        y += 4.6 * gauss(x, 32) * smooth(182, 267, y)
        x += 1.34 * sin(z * 0.17 + side) * gauss(y - 207, 47) * gauss(x, 53)
    return x, y - lift * (1 - smooth(76, 174, y)), z


def accessories(rig, mat, lift):
    o = Patch("Aster_Wings")
    for s, h in [(-1, "right"), (1, "left")]:
        angle = radians(ANGLE)
        n = V((s * sin(angle), 0, cos(angle)))
        tangent = V((cos(angle), 0, -s * sin(angle)))
        center = V((s * MOUNT[0], MOUNT[1] - lift, MOUNT[2]))

        def plane(u, v, w):
            return tuple(center + tangent * u + V((0, v, 0)) + n * w)

        def append(local):
            start = len(o.pos)
            local()
            for i in range(start, len(o.pos)):
                x, y, z = o.pos[i]
                u, v = x / U, FLOOR - z / U
                # A narrower waist between the four points, including the gold rim.
                f = 0.85 if abs(u) > 0.0001 and abs(v) > 0.0001 else 1
                o.pos[i] = b(plane(u * f, v * f, -y / U))

        # Countersunk base contacts the temple braid under the bezel.
        o.strand(
            [
                (*plane(0, 1, -9), 3.8, 3.3),
                (*plane(0, 0, -4), 6, 5),
                (*plane(0, 0, -0.2), 5, 4.4),
            ],
            midnight,
            "head",
            6,
            10,
            hard=True,
        )
        append(lambda: o.jewel(0, 0, -0.42, 12.9, 17.1, "head", tone=gilt))
        append(lambda: o.jewel(0, 0, 0, 12.35, 16.65, "head"))
        # Vanes radiate behind the jewellery. Their tips turn progressively
        # toward the nape, not the camera.
        for j, (ex, ey, ez, w) in enumerate(
            (
                (47.7, 10, -9, 4.7),
                (60, 11, -24, 5.55),
                (62, 27, -35, 4.7),
                (58, 43.5, -37, 3.96),
                (51.5, 55, -29, 3.3),
            )
        ):
            root = V(plane(2.6 * s, j * 1.4 - 3, -3.5))
            tip = V((s * ex, ey - lift, ez))
            path = []
            for k in range(9):
                t = k / 8
                p = root.lerp(tip, t) + V((-s * 1.65, 4.25 - j * 0.52, 1.7)) * sin(
                    pi * t
                )
                r = w * sin(pi * t) ** 0.82 * (1.15 - 0.41 * t) + 0.04
                path.append((*p, r, 0.52 * r, -s * (43 + j * 6)))
            o.strand(path, wing if j in [0, 3] else indigo, "head", 13, 10, lock=True)
            o.trim(
                [
                    (x + s * d * 0.43, y, z + d * 0.85, max(0.035, d * 0.132))
                    for x, y, z, _, d, _ in path
                ],
                fade,
                "head",
                steps=15,
            )
        # Joined chain, two lengths, gravity hangs parallel to Y in rest pose.
        for j in [0, 1]:
            name = h + "Tassel"
            x = (44.6 + j * 1.85) * s
            z = 13.8 - j * 6.1
            start = 58.8 - lift + j * 1.75
            end = 85 - lift + j * 5.5
            o.trim(
                [
                    plane(-s * 2.4, 9.5, -1),
                    (s * 42.4, start, z),
                    (x, start + 5, z),
                    (x, end, z),
                ],
                gilt,
                name,
                0.78,
                11,
            )
            for k in range(5):
                y = start + 4 + (end - 4 - start) * k / 4
                o.ring(
                    [
                        (y - 1.8, 0.27, 0.27, z, x),
                        (y, 1.26, 1.26, z, x),
                        (y + 1.7, 0.26, 0.26, z, x),
                    ],
                    gilt if k != 3 else cyan,
                    name,
                    8,
                    hard=True,
                )
            if j == 0:
                o.tassel(x, end - 1.1, z, 19.8, 2.02, name)
            else:
                o.strand(
                    [
                        (x, end, z, 0.24, 0.24),
                        (x, end + 3, z, 1.62, 1.65),
                        (x, end + 6, z, 0.04, 0.04),
                    ],
                    cyan,
                    name,
                    6,
                    7,
                    hard=True,
                )
    return o.done(rig, mat)


def restyle(rig, mat, lift):
    # Original pattern source is read-only. Swap the complete accessory group
    # before export, never shear the old stones or transform the approved face.
    group = hair.coiffure(rig, mat)
    old = next(o for o in group if o.name == "Aster_Wings")
    group.remove(old)
    mesh = old.data
    bpy.data.objects.remove(old, do_unlink=True)
    bpy.data.meshes.remove(mesh)
    for o in group:
        for v in o.data.vertices:
            x, y, z = v.co
            v.co = b(sculpt(o.name, x / U, FLOOR - z / U, -y / U, lift))
        o.data.update()
    group.append(accessories(rig, mat, lift))
    return group
