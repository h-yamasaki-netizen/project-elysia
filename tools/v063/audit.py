"""Read the four saved .blend and .glb pairs, without running the sculpt script. Topology and driver checks adapted from v062."""

from pathlib import Path
import math, json, hashlib, struct
import numpy as np
import bpy, bmesh

root = Path(__file__).resolve().parents[2]
out = root / "docs/v063"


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
    edges = np.array([tuple(e.vertices) for e in head.data.edges])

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
        p.name: dict(
            bytes=p.stat().st_size, sha256=hashlib.sha256(p.read_bytes()).hexdigest()
        )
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
    )


models = {}
for label, s in zip(
    ("061", "A", "B", "C"),
    ("v061/SerenaHead", "v062/Serena-A", "v062/Serena-B", "v063/Serena-C"),
):
    data = run(root / "assets/characters" / s)
    models[label] = data
    assert data["topology"] == models["061"]["topology"]
    assert data["drivers"] == models["061"]["drivers"]
    print(label, data["triangles"], len(data["morphs"]), data["topology"]["digest"])
before = json.loads((root / "docs/v062/measurements.json").read_text())["editions"]
for name in before:
    assert models[name]["files"] == before[name]["files"]
(out / "audit.json").write_text(json.dumps(models, indent=2) + "\n")
