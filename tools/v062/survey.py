"""Read the untouched 1536 × 864 head sheet. No image files are written."""

from pathlib import Path
import json, hashlib, math
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[2]
dest = root / "docs/v062"
refs = json.loads((dest / "references.json").read_text())
sheet = refs["images"][1]
f = root / sheet["path"]
assert hashlib.sha256(f.read_bytes()).hexdigest() == sheet["sha256"]
im = Image.open(f)
assert im.size == (1536, 864)
a = np.asarray(im, dtype=float)
r, g, b = a.transpose(2, 0, 1)
intensity = a.mean(axis=2)


def iris(x, y):
    # Only blue pixels of the visible iris within a small window.
    win = np.s_[y - 17 : y + 19, x - 19 : x + 20]
    dy, dx = np.nonzero((b[win] - r[win] > 36) & (b[win] > 95))
    assert len(dx) > 100
    return [round(x - 19 + float(dx.mean()), 2), round(y - 17 + float(dy.mean()), 2)]


def sample(y, lo, hi, side):
    # Midpoint of first continuous dark run, excluding dashed guides.
    xx = np.where(intensity[y, lo:hi] < 150)[0] + lo
    assert len(xx) > 0, (y, lo)
    return float(np.split(xx, np.where(np.diff(xx) > 1)[0] + 1)[side].mean())


def trace(rows, l, r, excludeL=(), excludeR=()):
    return [
        [
            y,
            None if y in excludeL else sample(y, *l, 0),
            None if y in excludeR else sample(y, *r, -1),
        ]
        for y in rows
    ]


upper = [
    210,
    217,
    223,
    230,
    236,
    245,
    260,
    270,
    280,
    291,
    300,
    310,
    320,
    330,
    340,
    351,
    359,
    369,
]
front = trace(upper, [100, 237], [237, 381])
# From temple to cheek the ear passes behind the facial contour.
for y, L, R in [
    (390, 125, 346),
    (405, 128, 342),
    (420, 136, 336),
    (437, 142, 331),
    (449, 147, 326),
    (453, 148, 325),
    (458, 151, 323),
    (464, 153, 321),
    (470, 156, 317),
    (480, 162, 312),
    (490, 170, 304),
    (496, 176, 297),
    (500, 181, 294),
    (505, 187, 287),
    (510, 193, 281),
    (515, 200, 275),
    (520, 206, 268),
    (525, 213, 261),
    (530, 221, 254),
    (534, 227, 248),
]:
    front.append([y, sample(y, L - 3, L + 4, -1), sample(y, R - 3, R + 4, 0)])
slant = trace(upper, [437, 591], [591, 739])
slant += trace(
    [391, 402, 413, 421, 431, 440, 449, 459, 472, 480, 489, 498, 507, 516, 525, 532],
    [455, 554],
    [604, 739],
    excludeR=range(380, 540),
)
side = trace(upper, [790, 961], [961, 1119])
side += trace(
    [
        375,
        381,
        390,
        397,
        405,
        410,
        416,
        421,
        429,
        434,
        440,
        447,
        455,
        463,
        470,
        477,
        482,
        485,
        490,
        496,
        501,
        508,
        516,
        524,
        530,
        534,
    ],
    [790, 864],
    [996, 1119],
    excludeR=range(453, 540),
)

# Feature tips and the corners of the visible opening were read at native
# resolution using row/column dark runs and the coloured iris boundaries.
pts = {
    "front": dict(
        origin=237,
        irises=[iris(180, 392), iris(294, 392)],
        inner=[266, 399],
        outer=[328, 382],
        eyeTop=[295, 383],
        eyeBottom=[295, 408],
        browRoot=[258, 378],
        browTip=[342, 352],
        lipL=[214, 481],
        lipR=[261, 481],
        lipCenter=[237, 484],
        chin=[237, 538],
        contour=front,
    ),
    "oblique": dict(
        origin=591,
        irises=[iris(497, 397), iris(596, 393)],
        inner=[565, 399],
        outer=[632, 381],
        nose=[512, 444],
        lipL=[524, 483],
        lipR=[562, 483],
        chin=[545, 537],
        contour=slant,
    ),
    "profile": dict(
        origin=961,
        irises=[iris(864, 399)],
        outer=[890, 382],
        nose=[801, 440],
        lipR=[849, 486],
        chin=[851, 538],
        contour=side,
    ),
}
for key in ("front", "oblique"):
    x, y = pts[key]["irises"]
    pts[key]["spacing"] = round(y[0] - x[0], 2)
angle = math.degrees(math.acos(pts["oblique"]["spacing"] / pts["front"]["spacing"]))
log = dict(
    source=sheet["path"],
    sha256=sheet["sha256"],
    height=334,
    centerY=371,
    irisDefinition="Blue pixel centroid, B-R > 36 and B > 95 in fixed windows",
    sampleColumns=["v", "left u", "right u"],
    equivalentYaw=round(angle, 2),
    views=pts,
)
(dest / "survey.json").write_text(json.dumps(log, indent=2) + "\n")
for key, view in pts.items():
    print(key, view["irises"], view.get("spacing"), len(view["contour"]))
print("Equivalent yaw", angle)
