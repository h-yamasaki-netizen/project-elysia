"""Independent geometric checks on the saved file. No procedural model imports."""

import bpy, bmesh, json, math, hashlib, struct
import numpy as np
from pathlib import Path

out = Path("docs/v061")
library = Path("assets/characters/v061")
data = json.loads((out / "landmarks.json").read_text())
front = data["front"]
profile = data["profile"]
objects = bpy.context.scene.objects
head = objects["Serena • Head"]
unit = 230 / 279 / 1000


def coords(o):
    v = np.array([tuple(v.co) for v in o.data.vertices]) / unit
    return np.c_[v[:, 0], 309.5 - v[:, 2], -v[:, 1]]


xyz = coords(head)
edges = np.array([tuple(e.vertices) for e in head.data.edges])


def norm2(arr, cx):
    if not isinstance(arr[0], list):
        return [round((arr[0] - cx) / 279, 5), round((309.5 - arr[1]) / 279, 5)]
    return [norm2(p, cx) for p in arr]


norm = {}
for key in ("front", "profile", "threeQuarter", "back"):
    part = data[key]
    norm[key] = {
        name: norm2(arr, part["center"])
        for name, arr in part.items()
        if isinstance(arr, list) and name != "shellHalfWidth"
    }
norm["front"]["shellRight"] = norm2(
    [[197 + x, y] for y, x in front["shellHalfWidth"]], 197
)


# Silhouette of actual polygon edges cut by horizontal planes, excluding the pinnae.
def limits(y):
    a, b = xyz[edges[:, 0]], xyz[edges[:, 1]]
    d = b[:, 1] - a[:, 1]
    mask = (
        (abs(d) > 1e-8)
        & (y >= np.minimum(a[:, 1], b[:, 1]) - 1e-4)
        & (y <= np.maximum(a[:, 1], b[:, 1]) + 1e-4)
    )
    a, b, d = a[mask], b[mask], d[mask]
    pts = a + (b - a) * ((y - a[:, 1]) / d)[:, None]
    return (
        float(pts[:, 0].max()),
        800 - float(pts[:, 2].max()),
        800 - float(pts[:, 2].min()),
    )


def compare(seq, i):
    rows = []
    for ref, y in seq:
        x = limits(y)[i]
        rows.append([y, ref, round(x, 2), round(x - ref, 2)])
    error = np.array(rows)[:, 3]
    return dict(
        meanAbs=round(float(abs(error).mean()), 2),
        maxAbs=round(float(abs(error).max()), 2),
        samples=rows,
    )


stats = dict(
    front=compare([(x, y) for y, x in front["shellHalfWidth"]], 0),
    profile=compare(profile["profileEdge"][1:31], 1),
    rear=compare(profile["backEdge"][1:], 2),
)
assert stats["front"]["maxAbs"] < 1.5


def projections(p):
    x, y, z = p
    return dict(
        front=[round(197 + x, 2), round(y, 2)],
        profile=[round(800 - z, 2), round(y, 2)],
        threeQuarter=[round(492 + (x - z) / math.sqrt(2), 2), round(y, 2)],
    )


def points(label):
    group = head.vertex_groups[label]
    return xyz[
        [
            v.index
            for v in head.data.vertices
            if any(g.group == group.index for g in v.groups)
        ]
    ]


def boundarypts(label):
    group = points(label)
    n = len(group) // 14
    return group[-2 * n : -n]


eye = boundarypts("UpperLid.L")
lip = boundarypts("UpperLip")
ear = coords(objects["Pinna.L"])
markers = dict(
    eyeRight=projections(coords(objects["Iris.L"])[0]),
    eyeLeft=projections(coords(objects["Iris.R"])[0]),
    inside=projections(eye[0]),
    outside=projections(boundarypts("LowerLid.L")[0]),
    nose=projections(xyz[xyz[:, 2].argmax()]),
    chin=projections(xyz[xyz[:, 1].argmax()]),
    mouthLeft=projections(lip[0]),
    mouthRight=projections(boundarypts("LowerLip")[0]),
    earTop=projections(ear[ear[:, 1].argmin()]),
    earOuter=projections(ear[ear[:, 0].argmax()]),
)


def groups(lines):
    adj = {}
    for i, j in lines:
        adj.setdefault(i, set()).add(j)
        adj.setdefault(j, set()).add(i)
    parts = []
    while adj:
        pending = [next(iter(adj))]
        n = 0
        while pending:
            hit = pending.pop()
            if hit in adj:
                n += 1
                pending.extend(adj.pop(hit))
        parts.append(n)
    return sorted(parts)


bm = bmesh.new()
bm.from_mesh(head.data)
bm.normal_update()
boundary = groups(
    [(e.verts[0].index, e.verts[1].index) for e in bm.edges if e.is_boundary]
)
shell = groups(edges.tolist())
bad = sum(not e.is_manifold and not e.is_boundary for e in bm.edges)
assert len(shell) == 1 and bad == 0 and len(boundary) == 3, (bad, boundary, shell)
topo = dict(
    shell=shell,
    boundaryCycles=boundary,
    otherNonManifoldEdges=bad,
    polygons=len(bm.faces),
    quads=sum(len(f.verts) == 4 for f in bm.faces),
)
# Front-facing editable edges in the .blend, prior to triangulation. No diagonals from GLB triangulation.
paths = [[], []]
for e in bm.edges:
    if not any(f.normal.y < -0.025 for f in e.link_faces):
        continue
    a, b = [xyz[v.index] for v in e.verts]
    paths[
        int(e.is_boundary or any(head.data.vertices[w.index].groups for w in e.verts))
    ].append("M%.3f,%.3fL%.3f,%.3f" % (a[0], a[1], b[0], b[1]))
bm.free()
(out / "cage.svg").write_text(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-118 161 236 296" fill="none">'
    + "".join(
        '<path d="' + "".join(part) + '" stroke="' + color + '" stroke-width=".135"/>'
        for part, color in zip(paths, ["#544860", "#0a7881"])
    )
    + "</svg>\n"
)
raw = (library / "SerenaHead.glb").read_bytes()
doc = json.loads(raw[20 : 20 + struct.unpack_from("<I", raw, 12)[0]])
meshes = doc["meshes"]
tri = sum(
    doc["accessors"][p["indices"]]["count"] // 3
    for m in meshes
    for p in m["primitives"]
)
num = sum(
    sum(len(f.vertices) - 2 for f in o.data.polygons)
    for o in objects
    if o.type == "MESH"
)
assert tri == num
assert all(not i.get("uri") and "bufferView" in i for i in doc["images"])
assert all(
    o.data.type == "ORTHO" and abs(o.data.ortho_scale - 330 * unit) < 1e-6
    for o in objects
    if o.type == "CAMERA"
)
assert all(
    i.packed_file is not None for i in bpy.data.images if i.source == "FILE" and i.users
)


# Check the saved drivers, and the decomposition of a blink into its two lids.
controls = objects["Face Controls"]
driven = {}


def coordinates(key):
    array = np.empty(len(key.data) * 3, dtype=np.float32)
    key.data.foreach_get("co", array)
    return array


for actor in objects:
    if actor.type != "MESH" or not actor.data.shape_keys:
        continue
    keys = actor.data.shape_keys.key_blocks
    for side in (".L", ".R"):
        if "Blink" + side not in keys:
            continue
        base = coordinates(keys[0])
        parts = sum(
            coordinates(keys[n + side]) - base
            for n in ("Upper", "Lower")
            if n + side in keys
        )
        assert np.allclose(
            parts, coordinates(keys["Blink" + side]) - base, atol=1e-7
        ), actor.name
for channel in controls.keys():
    controls[channel] = 0.75
    controls.update_tag()
    bpy.context.view_layer.update()
    changed = [
        (o.name, k)
        for o in objects
        if o.type == "MESH" and o.data.shape_keys
        for k in o.data.shape_keys.key_blocks[1:]
        if k.value > 1e-5
    ]
    assert changed and all(
        k.name == channel and abs(k.value - 0.75) < 1e-5 for _, k in changed
    ), channel
    driven[channel] = sorted(n for n, k in changed)
    controls[channel] = 0.0
controls.update_tag()
bpy.context.view_layer.update()


def summarize(p):
    return dict(
        bytes=p.stat().st_size, sha256=hashlib.sha256(p.read_bytes()).hexdigest()
    )


result = dict(
    source="SerenaHead.blend / direct section of base mesh, x and y in drawing pixels",
    version=bpy.app.version_string,
    normalized=norm,
    measured=markers,
    columns=["y", "drawingX", "sectionX", "sectionX − drawingX"],
    error=stats,
    topology=topo,
    drivers=driven,
    glb=dict(
        triangles=tri,
        objects=len(meshes),
        materials=len(doc["materials"]),
        images=len(doc["images"]),
        morphs=sorted(
            set(k for m in meshes for k in m.get("extras", {}).get("targetNames", []))
        ),
    ),
    files={p.name: summarize(p) for p in sorted(library.glob("SerenaHead.*"))},
)
(out / "measurements.json").write_text(
    json.dumps(result, ensure_ascii=False, indent=2) + "\n"
)
print(
    "METRICS",
    topo,
    result["glb"],
    {key: (v["meanAbs"], v["maxAbs"]) for key, v in stats.items()},
)
print("DRIVERS", len(driven))
