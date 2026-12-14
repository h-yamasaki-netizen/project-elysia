"""Static measurements from the shipped GLBs, not from the generator settings."""

from pathlib import Path
import json, struct, hashlib, io
from PIL import Image
import numpy as np

root = Path(__file__).resolve().parents[2]
folder = root / "assets/characters"
docs = root / "docs/v071"
paths = {
    "Legacy": folder / "v07/Serena07-Game.glb",
    "Before": folder / "v07/Serena07-Master.glb",
    "Master": folder / "v071/Serena071-Master.glb",
    "Game": folder / "v071/Serena071-Game.glb",
}


def read(p):
    data = p.read_bytes()
    size = struct.unpack_from("<I", data, 12)[0]
    g = json.loads(data[20 : 20 + size])

    def view(i):
        v = g["bufferViews"][i]
        k = 28 + size + v.get("byteOffset", 0)
        return memoryview(data)[k : k + v["byteLength"]]

    def array(index):
        a = g["accessors"][index]
        d = {5126: "f", 5125: "I", 5123: "H", 5121: "B"}[a["componentType"]]
        n = {"SCALAR": 1, "VEC3": 3, "VEC4": 4, "VEC2": 2}[a["type"]]
        vals = np.zeros((a["count"], n), dtype=d)
        if "bufferView" in a:
            vals[:] = np.frombuffer(
                view(a["bufferView"]),
                d,
                count=a["count"] * n,
                offset=a.get("byteOffset", 0),
            ).reshape(-1, n)
        if "sparse" in a:
            s = a["sparse"]
            j = s["indices"]
            v = s["values"]
            ix = np.frombuffer(
                view(j["bufferView"]),
                {5125: "I", 5123: "H", 5121: "B"}[j["componentType"]],
                count=s["count"],
                offset=j.get("byteOffset", 0),
            )
            vals[ix] = np.frombuffer(
                view(v["bufferView"]),
                d,
                count=s["count"] * n,
                offset=v.get("byteOffset", 0),
            ).reshape(-1, n)
        return vals

    return g, view, array


def triangles(doc, arr):
    # Fingerprint each triangle on the locked head by positions and key displacements.
    # Ignores accessor order and the grouping of objects into draws.
    ids = {}
    for m in doc["meshes"]:
        keys = m.get("extras", {}).get("targetNames", [])
        for p in m["primitives"]:
            if "JOINTS_0" in p["attributes"]:
                continue
            ix = arr(p["indices"]).reshape(-1, 3)

            def collect(k, a):
                a = np.round(a * 1000000).astype("<i4")
                pts = a[ix]
                if k != "Basis":
                    pts = pts[np.any(pts != 0, axis=(1, 2))]
                if len(pts):
                    ids.setdefault(k, []).extend(
                        pts.reshape(len(pts), 9).view("V36").ravel().tolist()
                    )

            collect("Basis", arr(p["attributes"]["POSITION"]))
            for k, t in zip(keys, p.get("targets", [])):
                collect(k, arr(t["POSITION"]))
    return {k: hashlib.sha256(b"".join(sorted(v))).hexdigest() for k, v in ids.items()}


def describe(p):
    g, view, array = read(p)
    tex = [
        list(Image.open(io.BytesIO(view(im["bufferView"]))).size) for im in g["images"]
    ]
    mem = sum(w * h * 4 for w, h in tex)
    materials = len(g["materials"])
    clips = {a["name"]: len(a["channels"]) for a in g["animations"]}
    bones = [g["nodes"][i]["name"] for i in g["skins"][0]["joints"]]
    tri = draws = 0
    weightCount = 0
    for m in g["meshes"]:
        for part in m["primitives"]:
            draws += 1
            tri += len(array(part["indices"])) // 3
            a = part["attributes"]
            if "WEIGHTS_0" in a:
                q = array(a["WEIGHTS_0"])
                assert np.max(abs(q.sum(axis=1) - 1)) < 0.0001
                assert np.min(q) >= 0 and np.max(array(a["JOINTS_0"])) < len(bones)
                assert "TEXCOORD_0" in a
                weightCount += len(q)
    result = dict(
        file=p.name,
        sha256=hashlib.sha256(p.read_bytes()).hexdigest(),
        bytes=p.stat().st_size,
        bufferBytes=g["buffers"][0]["byteLength"]
        - sum(len(view(i["bufferView"])) for i in g["images"]),
        images=tex,
        rgbaBytes=mem,
        triangles=tri,
        primitives=draws,
        materials=materials,
        actions=clips,
        weightedVertices=weightCount,
        bones=bones,
    )
    return result


if __name__ == "__main__":
    report = {}
    face, _, a = read(folder / "v063/Serena-C.glb")
    origin = triangles(face, a)
    for k, p in paths.items():
        m = describe(p)
        report[k] = m
        if k != "Legacy":
            assert set(report["Legacy"]["bones"]) <= set(m["bones"])
            assert "run" in m["actions"] and "strike01" in m["actions"]
            g, _, arr = read(p)
            dig = triangles(g, arr)
            m["rigidFace"] = dig
            print("Face", len(origin), [a for a in origin if dig.get(a) != origin[a]])
            assert origin == dig and len(dig) == 12
        print(
            k,
            {
                key: v
                for key, v in m.items()
                if key not in ["sha256", "bones", "rigidFace"]
            },
        )
    report["baselineFace"] = origin
    (docs / "assets.json").write_text(json.dumps(report, indent=1) + "\n")
