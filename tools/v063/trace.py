"""Native 02 sheet. Semi-manual eye paths, including independent left/right readings.
Only write analytic masks. Coordinates are pixel centres in the original file.
"""

import hashlib, json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import binary_fill_holes
from projection import root, out, prev

# Outward distance from u=237. The faint inner lower line is interpreted as
# the skin/sclera colour transition. Do not include the overhanging eyeliner.
stations = [29, 32, 35, 38, 42, 46, 50, 55, 60, 65, 70, 75, 80, 84, 87, 89]
browX = [21, 24, 28, 32, 38, 46, 54, 62, 70, 78, 86, 94, 100, 105]
paths = {
    "right": dict(
        upper=[
            399.7,
            397.5,
            394.9,
            392.6,
            390,
            387.7,
            386.3,
            384.8,
            383.5,
            382.6,
            382.2,
            381.9,
            382.1,
            382.5,
            383.0,
            383.7,
        ],
        lower=[
            399.7,
            400.2,
            401.8,
            403.4,
            405.1,
            406.3,
            406.8,
            407.3,
            407.6,
            407.9,
            407.4,
            405.9,
            402.1,
            396.7,
            390.7,
            383.7,
        ],
        browTop=[
            378,
            374.4,
            370.2,
            367.6,
            364.4,
            361.6,
            359.1,
            357,
            355,
            353.3,
            352.2,
            351.7,
            352.0,
            352.8,
        ],
        browBottom=[
            378,
            376.5,
            375,
            373.7,
            371.5,
            367.6,
            364.9,
            361.7,
            358.5,
            356.3,
            354.4,
            353.2,
            352.9,
            352.8,
        ],
        disc=[57.7, 388.4, 16.25, 19.0, -0.095],
    ),
    "left": dict(
        upper=[
            398.7,
            396.5,
            394.4,
            391.9,
            389.1,
            387,
            385.7,
            384.2,
            383.1,
            382.1,
            381.8,
            381.8,
            381.9,
            382.1,
            382.6,
            383.5,
        ],
        lower=[
            398.7,
            399.5,
            401.1,
            402.8,
            404.6,
            405.7,
            406.5,
            407,
            407.5,
            407.9,
            407.4,
            405.7,
            402,
            396,
            389.9,
            383.5,
        ],
        browTop=[
            377,
            373.7,
            369.5,
            367.4,
            364.3,
            361.8,
            358.9,
            356.7,
            354.8,
            353,
            351.9,
            351.5,
            351.6,
            352.2,
        ],
        browBottom=[
            377,
            376.0,
            374.3,
            372.6,
            370.8,
            367.3,
            364.6,
            361.8,
            358.3,
            355.7,
            353.9,
            352.8,
            352.4,
            352.2,
        ],
        disc=[57.45, 388.1, 16.2, 19.2, -0.083],
    ),
}
# A native pixel can straddle both ink and cast shadow. Cap the lash
# search between two manually inspected traces on either side of the ink.
lx = [28, 31, 34, 38, 42, 48, 54, 60, 65, 70, 74, 81, 86, 91, 96, 101, 106, 112]
ly = [
    398.9,
    393.9,
    390,
    385,
    382,
    379,
    377.3,
    375.9,
    375,
    374,
    369,
    367,
    370,
    369,
    370,
    372,
    374,
    373,
]
lb = [
    400,
    399,
    397,
    394,
    391,
    388.8,
    386.4,
    385,
    384,
    383,
    383,
    383,
    384,
    388,
    388,
    384,
    380,
    375,
]
scale = 4
U = (np.arange(1008) + 0.5) / scale + 111
V = (np.arange(320) + 0.5) / scale + 341


def trace():
    write = out / "reference"
    write.mkdir(exist_ok=True)
    sources = json.loads((prev / "references.json").read_text())["images"]
    for i in [0, 1, 3]:
        f = root / sources[i]["path"]
        assert hashlib.sha256(f.read_bytes()).hexdigest() == sources[i]["sha256"]
        with Image.open(f) as im:
            im.load()
            if i == 1:
                light = np.asarray(im, dtype=float).mean(-1)
    from scipy.ndimage import map_coordinates

    x, y = np.meshgrid(U, V)
    l = map_coordinates(light, [y, x], order=1)
    labels = np.zeros(x.shape, dtype=np.uint8)
    full = np.zeros_like(labels)
    for side in ["left", "right"]:
        t = paths[side]
        u = (x - 237) * (1 if side == "right" else -1)

        def band(xx, top, bot):
            return (
                (u >= min(xx))
                & (u <= max(xx))
                & (y >= PchipInterpolator(xx, top)(u))
                & (y <= PchipInterpolator(xx, bot)(u))
            )

        op = band(stations, t["upper"], t["lower"])
        cx, cy, rx, ry, slant = t["disc"]
        disc = ((u - cx - slant * (y - cy)) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1
        # Use the drawn rim of the visible disc as primary evidence,
        # infer the hidden extent by continuing its curvature.
        visible = disc & op
        brow = band(browX, t["browTop"], t["browBottom"])
        lash = (
            (l < 139)
            & band(lx, ly if side == "right" else np.array(ly) - 0.5, lb)
            & ~op
        )
        labels[op] = 1
        labels[visible] = 2
        labels[lash] = 3
        labels[brow] = 4
        full[disc] = 2
    Image.fromarray(labels).save(write / "labels.png")
    Image.fromarray(full).save(write / "disc.png")
    (write / "trace.json").write_text(
        json.dumps(
            dict(
                source=sources[1],
                uCenter=237,
                columns=stations,
                browX=browX,
                paths=paths,
                lashes=dict(x=lx, upper=ly, lower=lb, threshold=139),
                renderWindow=[111, 341, 252, 80],
                samplesPerPixel=scale,
            ),
            indent=2,
        )
        + "\n"
    )
    return labels, full


if __name__ == "__main__":
    trace()
