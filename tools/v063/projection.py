"""Fixed-axis camera survey and multiview outline residuals from actual GLB triangles."""

import json, struct, math, sys, hashlib
from pathlib import Path
import numpy as np

root = Path(__file__).resolve().parents[2]
out = root / "docs/v063"
prev = root / "docs/v062"
ref = json.loads((prev / "survey.json").read_text())["views"]
editions = {
    "061": "v061/SerenaHead",
    "A": "v062/Serena-A",
    "B": "v062/Serena-B",
    "C": "v063/Serena-C",
}
# Extra hand trace of the underside of the jaw. This side was omitted in v062
# owing to neck overlap. Report independently of the original sample set.
jaw = [
    [459, 661],
    [472, 652],
    [480, 646],
    [489, 637],
    [498, 625],
    [507, 612],
    [516, 594],
    [525, 575],
    [532, 560],
]


def glb(key):
    raw = (root / "assets/characters" / (editions[key] + ".glb")).read_bytes()
    length = struct.unpack_from("<I", raw, 12)[0]
    doc = json.loads(raw[20 : 20 + length])

    def read(k):
        a = doc["accessors"][k]
        v = doc["bufferViews"][a["bufferView"]]
        n = {"SCALAR": 1, "VEC3": 3}[a["type"]]
        return np.frombuffer(
            raw,
            dtype={5123: "<u2", 5125: "<u4", 5126: "<f4"}[a["componentType"]],
            offset=28 + length + v.get("byteOffset", 0) + a.get("byteOffset", 0),
            count=a["count"] * n,
        ).reshape(-1, 3)

    assert all(
        not ("matrix" in o or "translation" in o or "rotation" in o or "scale" in o)
        for o in doc["nodes"]
    )
    pts = []
    tri = []
    for p in next(m for m in doc["meshes"] if m["name"] == "Serena • Head")[
        "primitives"
    ]:
        tri.append(read(p["indices"]).astype(int) + sum(map(len, pts)))
        pts.append(read(p["attributes"]["POSITION"]))
    xyz = np.vstack(pts).astype(float) * 334 / 0.23
    faces = np.vstack(tri)
    edges = np.unique(
        np.sort(
            np.vstack([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [0, 2]]]), axis=1
        ),
        axis=0,
    )

    def center(eye):
        prim = next(m for m in doc["meshes"] if m["name"] == "Iris." + eye)[
            "primitives"
        ][0]
        iris = read(prim["attributes"]["POSITION"]).astype(float) * 334 / 0.23
        # The first vertex of the GLB fan may be reindexed. Use the
        # vertex most frequently referenced by the radial triangles.
        ix = read(prim["indices"])
        return iris[np.bincount(ix.ravel()).argmax()]

    ctr = np.array([center("R"), center("L")])
    assert ctr[0, 0] < 0 and ctr[1, 0] > 0
    return xyz, edges, ctr, hashlib.sha256(raw).hexdigest()


def project(points, angle, d):
    a = math.radians(angle)
    x, y, z = points.T
    fx = x * math.cos(a) - z * math.sin(a)
    depth = x * math.sin(a) + z * math.cos(a)
    k = (1 / (1 - depth / (d * 334))) if d else 1
    return fx * k, 371 - y * k


def intersections(points, edges, rows):
    a, b = edges.T
    # At 8 head heights the maximum vertical shift is less than 13 px.
    y = 371 - points[:, 1]
    low, high = np.minimum(y[a], y[b]), np.maximum(y[a], y[b])
    return [(v, edges[(low <= v + 14) & (high >= v - 14)].T) for v in rows]


def errview(uv, inter, t):
    u, v = uv
    ul = []
    ur = []
    jj = []
    for (y, (a, b)), (_, l, r) in zip(inter, t["contour"]):
        va, vb = v[a], v[b]
        use = (va < y) != (vb < y)
        x = (
            u[a[use]]
            + (u[b[use]] - u[a[use]]) * (y - va[use]) / (vb[use] - va[use])
            + t["origin"]
        )
        if l is not None:
            ul.append([y, l, float(x.min())])
        if r is not None:
            ur.append([y, r, float(x.max())])
        if t is ref["oblique"] and y in dict(jaw):
            jj.append([y, dict(jaw)[y], float(x.max())])
    return np.array(ul + ur), np.array(jj)


def distances(key, sweep=False, probes=None):
    xyz, edges, iris, sha = glb(key)
    chin = xyz[xyz[:, 1].argmin()]
    nose = xyz[xyz[:, 2].argmax()]
    tags = np.vstack([iris, nose, chin])
    result = []

    def rd(a):
        return round(float(a), 3)

    if sweep:
        probes = [(k / 2, d) for k in range(50, 101) for d in (0, 32, 16, 8)]
    for axis in ["oblique"] if sweep else ["front", "oblique", "profile"]:
        t = ref[axis]
        lines = intersections(xyz, edges, [r[0] for r in t["contour"]])
        for angle, d in probes:
            if (axis == "front") != (angle == 0) or (axis == "profile") != (
                angle == 90
            ):
                continue
            f, j = errview(project(xyz, angle, d), lines, t)
            diff = abs(f[:, 2] - f[:, 1])
            lower = diff[f[:, 0] >= 449]
            loc = np.column_stack(project(tags, angle, d)) + [t["origin"], 0]
            score = dict(
                angle=angle,
                distance=d,
                mae=rd(diff.mean()),
                max=rd(diff.max()),
                lowerMax=rd(max(lower)),
                lowerMAE=rd(lower.mean()),
                chinDelta=[rd(n) for n in loc[3] - t["chin"]],
                irisSpan=rd(loc[1, 0] - loc[0, 0]),
            )
            if axis == "oblique":
                jj = np.abs(j[:, 2] - j[:, 1])
                target = np.array(t["irises"] + [t["nose"], t["chin"]])
                dist = np.linalg.norm(loc - target, axis=1)
                # One vote per anatomical region. No translation or scale search.
                score.update(
                    upper=rd(diff[f[:, 0] < 380].mean()),
                    jawRightMAE=rd(jj.mean()),
                    jawRightMax=rd(jj.max()),
                    featureErrors=[rd(x) for x in dist],
                    cost=rd(
                        np.mean(
                            [
                                diff[f[:, 0] < 380].mean(),
                                diff[(f[:, 0] >= 380) & (f[:, 0] < 449)].mean(),
                                lower.mean(),
                                np.mean(jj),
                                dist[:2].mean(),
                                dist[2],
                                dist[3],
                            ]
                        )
                    ),
                )
            if not sweep:
                score.update(
                    points=loc.round(3).tolist(),
                    outline=f.round(3).tolist(),
                    jawRight=j.round(3).tolist(),
                )
            result.append(score)
    return sha, result


def run():
    log = {}
    for k in ["A", "061", "B"]:
        sha, rows = distances(k, True)
        summary = [
            min((r for r in rows if r["distance"] == d), key=lambda r: r["cost"])
            for d in (0, 32, 16, 8)
        ]
        log[k] = dict(sha=sha, minima=summary, scan=rows)
        print(
            k,
            [(s["angle"], s["distance"], s["cost"], s["mae"]) for s in summary],
            flush=True,
        )
    best = min(log["A"]["minima"], key=lambda s: s["cost"])
    (out / "camera.json").write_text(
        json.dumps(
            dict(fixed=best, additionalJaw=jaw, base=log),
            ensure_ascii=False,
            separators=(",", ":"),
        )
        + "\n"
    )


def compare():
    v = json.loads((out / "camera.json").read_text())["fixed"]
    tests = [
        (0, 0),
        (30, 0),
        (v["angle"], v["distance"]),
        (45, 0),
        (90, 0),
        (v["angle"], 0),
        (45, 16),
    ]
    result = {}
    for k in editions:
        sha, rows = distances(k, False, tests)
        print(
            k,
            [
                (
                    r["angle"],
                    r["mae"],
                    r["lowerMax"],
                    r["chinDelta"][0],
                    r.get("jawRightMAE"),
                )
                for r in rows
            ],
        )
        result[k] = dict(sha=sha, views=rows)
    (out / "shape.json").write_text(json.dumps(result, indent=1) + "\n")


if __name__ == "__main__":
    run() if "sweep" in sys.argv else compare()
