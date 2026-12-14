"""Refit the v07 patterns at the collar, shoulders, sleeves and gloves."""

from workshop import *
import wardrobe as pattern
import hands


def fit(patch, fn):
    for i, (x, y, z) in enumerate(patch.pos):
        q = (x / U, FLOOR - z / U, -y / U)
        patch.pos[i] = b(fn(*q))


def atlas():
    mat = textile()
    img = next(node.image for node in mat.node_tree.nodes if node.type == "TEX_IMAGE")
    w, h = img.size[0] // 8, img.size[1] // 4
    a = np.empty((4 * h, 8 * w, 4), "f")
    img.pixels.foreach_get(a.ravel())
    patch = a[h : 2 * h, 2 * w : 3 * w, :3]
    t = np.linspace(0, 1, h)[:, None, None]
    shadow = np.clip((0.77 - t) / 0.55, 0, 1) ** 0.85
    patch[:] = np.clip(
        patch
        * np.array([0.995, 0.977, 0.979])
        * (1 - shadow * np.array([0.065, 0.225, 0.226])),
        0,
        1,
    )
    img.pixels.foreach_set(a.ravel())
    img.update()
    img.pack()
    mat.name = "Serena071 • Woven silks"
    return mat


def dress(rig, mat, lift):
    body = Patch("Anatomy")
    corset = Patch("Corset")
    trim = Patch("Filigree")
    cape = Patch("Capelet")
    cloth = Patch("Taffeta")
    props = Patch("Twin_Stars")
    pattern.make_torso(body, corset, trim)

    # A continuous neck. Redistribute the throat profile and surface weights
    # across the head joint and clavicles. The face itself remains rigid.
    def throat(x, y, z):
        t = smooth(125, 95, y)
        w = 1 - 0.056 * gauss(y - 110, 13)
        return (
            x * w,
            y - lift * t + 2 * gauss(y - 138, 12) * smooth(18, 46, abs(x)),
            (z + 2) * w - 2,
        )

    fit(body, throat)
    for i, (_, _, z) in enumerate(body.pos):
        y = FLOOR - z / U
        if y < 124:
            u, v = body.uv[i]
            # Map the shadow band from the chin down into the hollow of the collar.
            depth = smooth(93 - lift, 121, y + abs(body.pos[i][0] / U) * 0.5)
            body.uv[i] = (
                (skin % 8 + (u * 8) % 1) / 8,
                (skin // 8 + 0.055 + 0.89 * depth) / 4,
            )
            anchor = smooth(117, 95 - lift, y)
            body.skin[i] = weights(
                crossfade(blend("neck", "chest", smooth(111, 125, y)), "head", anchor)
            )

    def collar(x, y, z):
        # Lower the front V and taper its gold trim into the side wall.
        d = 6.4 * (1 - smooth(112, 135, y))
        return (
            x * (1 - 0.034 * d / 6.4),
            y + d + 0.8 * gauss(x, 7) * max(0, z / 20) * smooth(134, 110, y),
            z,
        )

    fit(corset, collar)
    fit(trim, collar)
    braid = Patch("Braid")
    pattern.cape(cape, braid)

    def drape(x, y, z):
        # The shoulder line is lower than v07. Thin the layers near the neck.
        w = 1 - smooth(114, 153, y)
        return x, y + 4.35 * w + 1.15 * smooth(25, 61, abs(x)) * w, z * (1 - 0.052 * w)

    for part in (cape, braid):
        fit(part, drape)
    # Keep the trim in a single draw, as on the original.
    start = len(trim.pos)
    trim.sharp.update(i + len(trim.indices) for i in braid.sharp)
    trim.indices.extend(tuple(start + i for i in f) for f in braid.indices)
    trim.pos += braid.pos
    trim.uv += braid.uv
    trim.skin += braid.skin
    pattern.pleats(cloth, trim)
    for s, h in hands.SIDES:
        hands.sleeve(body, trim, s, h)
        pattern.limb(body, trim, s, h)
        pattern.train(cloth, trim, s, h)
        hands.props(props, s, h, pattern.sabers)
    return [p.done(rig, mat) for p in [body, corset, cape, cloth, trim, props]]
