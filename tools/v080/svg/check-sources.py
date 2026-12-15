"""Check that the editable guides survive round trips and match the model."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
from xml.etree import ElementTree as ET

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
ART = ROOT / "assets/characters/v080/svg"
DOC = ROOT / "docs/v080/svg"


def read(file):
    return json.loads(file.read_text(encoding="utf-8"))


def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def check():
    model, blend = read(DOC / "assets.json"), read(DOC / "blender.json")
    assert model["sha256"] == blend["glbSHA256"] == digest(ROOT / model["file"])
    assert blend["blendSHA256"] == digest(ART / "Serena080-SVG.blend")
    assert blend["faceSVG"] and blend["hairRoundTrip"]
    for name in ("face", "locks", "jewel-cut"):
        root = ET.parse(ART / (name + ".svg"))
        ids = [n.attrib["id"] for n in root.iter() if "id" in n.attrib]
        assert len(ids) == len(set(ids)), name
        for ref in root.iter():
            target = ref.get("{http://www.w3.org/1999/xlink}href")
            if target:
                assert target.startswith("#") and target[1:] in ids, target

    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        face = ART / "face.svg"
        profile = lambda f: json.loads(subprocess.check_output(
            [sys.executable, HERE / "outline-profile.py", f]))
        radii = profile(face)
        assert len(radii) == 13 and all(r > 0 for _, r in radii)
        controls = read(ART / "locks.json")
        assert len(controls["curves"]) == blend["hairCurves"]
        assert sum(len(c["points"]) for c in controls["curves"]) == blend["hairKnots"]
        plain = work / "plain.svg"
        subprocess.run(["inkscape", ART / "locks.svg", "--export-plain-svg",
                        "--export-filename=" + str(plain)], check=True,
                       env=dict(os.environ, XDG_CONFIG_HOME=tmp, XDG_CACHE_HOME=tmp))

        def convert(file):
            result = file.with_suffix(".json")
            subprocess.run([sys.executable, HERE / "locks-import.py", file, result],
                           check=True)
            return read(result)

        assert convert(plain) == controls
        # Move one guide's first anchor right by 10 drawing units. The same
        # edit must leave the depth, widths and every other anchor untouched.
        sheet = ET.parse(ART / "locks.svg")
        path = sheet.find(".//{http://www.w3.org/2000/svg}path")
        x = re.match(r"M([-0-9.]+),", path.get("d")).group(1)
        path.set("d", path.get("d").replace("M" + x + ",", f"M{float(x)+10},", 1))
        new = work / "edited.svg"
        sheet.write(new, encoding="utf-8")
        edited = convert(new)
        find = lambda d: next(c for c in d["curves"] if c["name"] == path.get("id"))
        a, b = find(controls)["points"][0], find(edited)["points"][0]
        assert abs(b[0] - a[0] - .00565) < .000003
        b[0] = a[0]
        assert edited == controls
    print("Verified GLB, Blender, SVG links, contour and Inkscape hair edits.")


if __name__ == "__main__":
    check()
