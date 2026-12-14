"""Sample the original WebP and transparent Three.js captures at shared sheet coordinates."""

from inventory import docs, root, Image, json, np

source = np.asarray(
    Image.open(root / "docs/references/serena/05_fullbody.webp").convert("RGB"),
    dtype=float,
)
Y, X = np.mgrid[0:668, -327:328]


def render(name, angle):
    f = docs / "three" / f"{name}-body{angle}.png"
    a = np.asarray(Image.open(f).getchannel("A"))
    assert a.shape == (852, 852)
    return (
        a[
            np.floor(426 + (Y - 334) * 1.2).astype(int),
            np.floor(426 + X * 1.2).astype(int),
        ]
        >= 128
    )


def spans(mask):
    # Median width over five adjacent rows suppresses single-line drafting guides.
    values = {}
    for k, y in [
        ("crown", 47),
        ("ornament", 67),
        ("hands", 145),
        ("waistAndHair", 227),
        ("hipDrapes", 339),
        ("drapes", 466),
        ("feet", 648),
    ]:
        widths = []
        for row in mask[y - 2 : y + 3]:
            ids = np.flatnonzero(row)
            if len(ids):
                widths.append(1 + int(ids[-1] - ids[0]))
        values[k] = int(np.median(widths)) if widths else 0
    return values


def iou(a, b):
    return round(np.count_nonzero(a & b) / np.count_nonzero(a | b), 4)


result = {}
for angle, x0 in [(0, 262), (30, 607), (45, 607), (90, 934), (180, 1286)]:
    # At 90 degrees omit the intrusion of the adjacent figures' fingertips.
    # Exclude the height scale, trim the tips of neighbouring hands, and
    # omit the overlapping hands from the 3/4 source beyond its drawing box.
    valid = np.abs(X) <= (225 if angle in (0,180) else 215)
    if angle == 0:
        valid &= (X > -188) | ((Y >= 135) & (Y <= 153))
    if angle == 90:
        valid = (X >= -89) & (X < 119)
    if angle in (30,45):
        valid &= (X >= -163)

    color = source[Y + 133, np.clip(x0 + X, 0, 1535)]
    ink = (
        (color.mean(axis=2) < 171)
        | ((np.ptp(color, axis=2) > 20) & (color.mean(axis=2) < 230))
    ) & valid
    silhouettes = {m: render(m, angle) for m in ("Legacy", "Master", "Game")}
    widths = {k: spans(s) for k, s in dict(draw=ink, **silhouettes).items()}
    # Indicative only. An ink mask can miss light areas and include guide lines.
    result[str(angle)] = dict(
        spans=widths,
        lodSilhouetteIoU=iou(silhouettes["Master"], silhouettes["Game"]),
        inkCoverage={
            k: round(float((v & ink).sum() / ink.sum()), 4)
            for k, v in silhouettes.items()
        },
    )
    print(angle, result[str(angle)])
(docs / "sections.json").write_text(json.dumps(result, indent=2) + "\n")
