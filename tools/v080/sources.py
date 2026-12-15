"""Verify an extracted kit and prepare only the small viewer guide and 09 materials."""
import csv
import hashlib
from pathlib import Path
import subprocess
import sys
from PIL import Image

root = Path(__file__).resolve().parents[2]
kit = Path(sys.argv[1]).resolve()
rows = list(csv.DictReader((kit / 'manifest.csv').open(encoding='utf-8-sig')))
assert [int(row['id']) for row in rows] == list(range(1, 16))
subprocess.run(['sha256sum', '-c', 'SHA256SUMS'], cwd=kit, check=True)
for row in rows:
    path = kit / row['path']
    data = path.read_bytes()
    assert len(data) == int(row['bytes'])
    assert hashlib.sha256(data).hexdigest() == row['sha256']
    with Image.open(path) as source:
        source.load()
        assert source.size == (int(row['width']), int(row['height']))
    if int(row['id']) <= 6:
        assert (root / 'docs/references/serena' / path.name).read_bytes() == data
out = root / 'assets/characters/v080'
out.mkdir(parents=True, exist_ok=True)
subprocess.run(['convert', str(kit / rows[6]['path']), '-resize', '960x960', '-quality', '94',
                str(out / 'guide.webp')], check=True)
subprocess.run([sys.executable, str(root / 'tools/v080/parts.py'), str(kit / 'refs')], check=True)
