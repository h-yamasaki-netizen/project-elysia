"""Read the three saved .blend and .glb pairs, without running sculpt.py."""

from pathlib import Path
import math, json, hashlib, struct
import numpy as np
import bpy, bmesh

root = Path(__file__).resolve().parents[2]
out = root / "docs/v062"
survey = json.loads((out / "survey.json").read_text())
unit = 0.23 / survey["height"]
cy = survey["centerY"]


def coords(o):
    v = np.array([tuple(v.co) for v in o.data.vertices]) / unit
    return np.c_[v[:, 0], cy - v[:, 2], -v[:, 1]]


def digest(obj):
    return hashlib.sha256(obj).hexdigest()


def connectivity(objects):
    topo = hashlib.sha256()
    for o in sorted(objects, key=lambda ob: ob.name):
        if o.type != "MESH":
            continue
        topo.update(o.name.encode())
        topo.update(struct.pack("<I", len(o.data.vertices)))
        for collection, key, width in [
            (o.data.edges, "vertices", 2),
            (o.data.polygons, "loop_total", 1),
            (o.data.loops, "vertex_index", 1),
        ]:
            a = np.empty((len(collection) * width,), dtype="<i4")
            collection.foreach_get(key, a)
            topo.update(a.tobytes())
    return topo.hexdigest()


def compare(angle, markers, xyz, edges):
    name = {0: "front", 30: "oblique", 45: "oblique", 90: "profile"}[angle]
    ref = survey["views"][name]
    c, s = math.cos(math.radians(angle)), math.sin(math.radians(angle))

    def project(p):
        x, y, z = p
        return [round(ref["origin"] + float(x * c - z * s), 2), round(float(y), 2)]

    points = {k: project(p) for k, p in markers.items()}
    targets = {k: p for k, p in ref.items() if k in markers}
    targets["irisR"] = ref["irises"][-1]
    if angle != 90:
        targets["irisL"] = ref["irises"][0]
    delta = {
        k: [round(q - p, 2) for q, p in zip(points[k], pt)] for k, pt in targets.items()
    }
    a, b = xyz[edges[:, 0]], xyz[edges[:, 1]]
    d = b[:, 1] - a[:, 1]
    samples = []
    for y, left, right in ref["contour"]:
        mask = (
            (abs(d) > 1e-8)
            & (y >= np.minimum(a[:, 1], b[:, 1]) - 1e-4)
            & (y <= np.maximum(a[:, 1], b[:, 1]) + 1e-4)
        )
        pts = a[mask] + (b[mask] - a[mask]) * ((y - a[mask, 1]) / d[mask])[:, None]
        u = ref["origin"] + c * pts[:, 0] - s * pts[:, 2]
        for edge, x, val in [("L", left, u.min()), ("R", right, u.max())]:
            if x is not None:
                samples.append(
                    [y, edge, x, round(float(val), 2), round(float(val) - x, 2)]
                )
    diff = np.abs([row[-1] for row in samples])
    return dict(
        markers=points,
        delta=delta,
        spacing=round(points["irisR"][0] - points["irisL"][0], 2),
        outlineMAE=round(float(diff.mean()), 2),
        outlineMax=round(float(diff.max()), 2),
        samples=samples,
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


def run(stem):
    bpy.ops.wm.open_mainfile(filepath=str(stem.with_suffix(".blend")))
    objects = bpy.context.scene.objects
    head = objects["Serena • Head"]
    xyz = coords(head)
    edges = np.array([tuple(e.vertices) for e in head.data.edges])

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

    brow = coords(objects["Brows.L"])
    lower = boundarypts("LowerLid.L")

    def at(v, x):
        return v[np.argmin(abs(v[:, 0] - x))]

    markers = dict(
        irisR=coords(objects["Iris.L"])[0],
        irisL=coords(objects["Iris.R"])[0],
        inner=eye[0],
        outer=lower[0],
        eyeTop=at(eye, 58),
        eyeBottom=at(lower, 58),
        browRoot=brow[0],
        browTip=brow[57],
        lipL=lip[0],
        lipR=boundarypts("LowerLip")[0],
        lipCenter=at(lip, 0),
        nose=xyz[xyz[:, 2].argmax()],
        chin=xyz[xyz[:, 1].argmax()],
        earTop=ear[ear[:, 1].argmin()],
    )
    views = {deg: compare(deg, markers, xyz, edges) for deg in [0, 30, 45, 90]}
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

    bm.free()
    topo["digest"] = connectivity(objects)
    assert boundary == [108, 108, 110], boundary
    raw = stem.with_suffix(".glb").read_bytes()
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
        i.packed_file is not None
        for i in bpy.data.images
        if i.source == "FILE" and i.users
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

    glb_keys = sorted(
        {k for m in meshes for k in m.get("extras", {}).get("targetNames", [])}
    )
    assert glb_keys == sorted(driven) and len(driven) == 11, (glb_keys, sorted(driven))
    assert tri == 74024 and len(meshes) == 21
    paths = [stem.with_suffix(ext) for ext in (".blend", ".glb")]
    files = {
        p.name: dict(bytes=p.stat().st_size, sha256=digest(p.read_bytes()))
        for p in paths
    }
    return dict(
        files=files,
        topology=topo,
        triangles=tri,
        meshes=len(meshes),
        materials=len(doc["materials"]),
        textures=len(doc["images"]),
        morphs=glb_keys,
        drivers=driven,
        views=views,
    )


models = {}
for label, s in zip(
    ("061", "A", "B"), ("v061/SerenaHead", "v062/Serena-A", "v062/Serena-B")
):
    data = run(root / "assets/characters" / s)
    models[label] = data
    assert data["topology"] == models["061"]["topology"]
    assert data["drivers"] == models["061"]["drivers"]
    for deg, d in data["views"].items():
        print(label, deg, d["spacing"], d["outlineMAE"], d["outlineMax"], d["delta"])
(out / "measurements.json").write_text(
    json.dumps(
        dict(
            columns=["v", "edge", "reference", "mesh", "mesh minus reference"],
            editions=models,
        ),
        indent=2,
    )
    + "\n"
)
