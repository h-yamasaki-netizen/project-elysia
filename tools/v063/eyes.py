"""Segment the actual visible WebGL surface IDs and compare in sheet space."""

from pathlib import Path
import sys, json
import numpy as np
from PIL import Image
from scipy.ndimage import binary_erosion, distance_transform_edt
from projection import out
from trace import trace, U, V, scale

palette = np.array(
    [[0, 0, 0], [255, 255, 255], [0, 255, 255], [255, 0, 102], [255, 204, 0]]
)
names = ["aperture", "iris", "sclera", "lashes", "brow"]


def ids(png):
    # Classify antialiased edge samples by the nearest display colour.
    a = np.asarray(Image.open(png).convert("RGB"), dtype=float)
    assert a.shape == (320, 1008, 3)
    return np.argmin(np.stack([np.sum((a - r) ** 2, 2) for r in palette]), axis=0)


def channels(a):
    return [np.isin(a, [1, 2]), a == 2, a == 1, a == 3, a == 4]


def rd(x):
    return round(float(x), 3)


def measure(a, b):
    assert a.any() and b.any()
    pa = a ^ binary_erosion(a)
    pb = b ^ binary_erosion(b)
    ad = distance_transform_edt(~pa)[pb] / scale
    bd = distance_transform_edt(~pb)[pa] / scale
    return dict(
        area=rd(b.sum() / scale**2),
        ratio=rd(b.sum() / a.sum()),
        iou=rd((a & b).sum() / (a | b).sum()),
        meanDistance=rd((ad.mean() + bd.mean()) / 2),
        p95=rd(np.percentile(np.r_[ad, bd], 95)),
    )


def info(a, disc):
    op, iris = a[:2]

    def size(bin):
        y, x = np.nonzero(bin)
        return [(x.max() - x.min() + 1) / scale, (y.max() - y.min() + 1) / scale]

    d = size(disc)
    v = size(iris)
    yy, xx = np.nonzero(iris)
    curve = []
    for i in np.flatnonzero(op.any(0)):
        cols = np.where(op[:, i])[0]
        curve.append([U[i], V[min(cols)] - 0.5 / scale, V[max(cols)] + 0.5 / scale])
    p = np.array(curve)
    if p[:, 0].mean() < 237:
        p = p[::-1]
    inner, outer = p[:4].mean(axis=0), p[-4:].mean(axis=0)
    angle = np.rad2deg(
        np.arctan2((inner[1:].mean() - outer[1:].mean()), abs(inner[0] - outer[0]))
    )
    return (
        dict(
            diameter=list(map(rd, d)),
            visible=list(map(rd, v)),
            visibleRatio=rd(v[0] / v[1]),
            discRatio=rd(d[0] / d[1]),
            covered=rd(1 - iris.sum() / disc.sum()),
            center=[rd(U[xx].mean()), rd(V[yy].mean())],
            angle=rd(angle),
            size=list(map(rd, size(op))),
        ),
        curve,
    )


def analyze(folder, keys):
    ref, full = trace()
    metrics = {}
    lines = {}
    for v in ["drawing"] + keys:
        if v == "drawing":
            a, b = ref, full
        else:
            a = ids(folder / (v + "-eye-parts.png"))
            b = ids(folder / (v + "-eye-disc.png"))
        metrics[v] = {}
        lines[v] = {}
        closed = folder / (v + "-shut-parts.png")
        if v != "drawing" and closed.exists():
            blink = ids(closed)
            metrics[v]["fullyClosed"] = {
                "exposedArea": rd(np.isin(blink, [1, 2]).sum() / scale**2),
                "browArea": rd((blink == 4).sum() / scale**2),
            }
        diff = []
        masks = []
        for tag, s in [("left", slice(0, 504)), ("right", slice(504, 1008))]:
            side = (U[None, :] < 237) if tag == "left" else (U[None, :] >= 237)
            truth = channels(ref * side)
            actual = channels(a * side)
            m, c = info(actual, (b == 2) & side)
            metrics[v][tag] = m
            brow = actual[-1]
            edges = []
            for i in np.flatnonzero(brow.any(0)):
                ys = np.where(brow[:, i])[0]
                edges.append([U[i], V[ys[0]] - 0.5 / scale, V[ys[-1]] + 0.5 / scale])
            lines[v][tag] = dict(lids=c, brows=edges)
            for i, (t, r) in enumerate(zip(truth, actual)):
                m[names[i]] = measure(t[:, s], r[:, s])
                if tag == "left":
                    diff.append(np.zeros((*r.shape, 3), dtype=np.uint8))
                diff[i][t & r] = [75, 65, 96]
                diff[i][t & ~r] = [215, 90, 75]
                diff[i][r & ~t] = [10, 174, 177]
        # A diagnostic chart. Only classifications are written, no source pixels.
        for i, img in enumerate(diff):
            img[(img == 0).all(axis=2)] = [250, 248, 242]
            masks.append(img[24:305, 34:974])
        Image.fromarray(np.vstack(masks)).save(folder / (v + "-difference.png"))
        print(
            v,
            "R",
            m["size"],
            m["angle"],
            "covered",
            m["covered"],
            "IoU",
            [m[n]["iou"] for n in names],
            "areas",
            [m[n]["area"] for n in names],
        )
    (folder / "metrics.json").write_text(json.dumps(metrics, indent=2) + "\n")
    (folder / "curves.json").write_text(json.dumps(lines, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    analyze(
        Path(sys.argv[1]) if len(sys.argv) > 1 else out / "three",
        sys.argv[2:] or ["061", "A", "B", "C"],
    )
