"""Check the original files with CPython/Pillow or Blender, without saving images."""

import hashlib
import json
import sys
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[2]
manifest = json.loads((root / "docs/v062/references.json").read_text())
is_blender = "bpy" in sys.modules
if is_blender:
    import bpy

    print("Blender", bpy.app.version_string)
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
else:
    from PIL import Image
    import PIL

    print("Python", sys.version.split()[0], "Pillow", PIL.__version__)
    args = sys.argv[1:]


def digest(data):
    return hashlib.sha256(data).hexdigest()


if args:
    source = Path(args[0])
    assert digest(source.read_bytes()) == manifest["sha256"]
    with zipfile.ZipFile(source) as z:
        assert z.testzip() is None
        assert sorted(z.namelist()) == sorted(
            Path(item["path"]).name for item in manifest["images"]
        )
        for item in manifest["images"]:
            path = root / item["path"]
            assert z.read(path.name) == path.read_bytes(), path
    print("ZIP byte comparison OK")

assert len(manifest["images"]) == 6
for item in manifest["images"]:
    path = root / item["path"]
    assert path.stat().st_size == item["bytes"]
    assert digest(path.read_bytes()) == item["sha256"], path
    size = (item["width"], item["height"])
    if is_blender:
        img = bpy.data.images.load(str(path), check_existing=False)
        assert tuple(img.size) == size and img.file_format == "WEBP"
        assert len(img.pixels) == size[0] * size[1] * 4
        assert img.has_data and max(img.pixels[:3]) > 0
        bpy.data.images.remove(img)
    else:
        with Image.open(path) as im:
            im.load()
            assert im.size == size and im.format == "WEBP"
            assert im.getextrema()[0][0] < im.getextrema()[0][1]
    print(path.name, *size, "OK")
