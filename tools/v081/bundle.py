"""Package editable models, maps and regeneration inputs separately from the static site."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib
import json
import struct
import sys

root = Path(__file__).resolve().parents[2]
out = Path(sys.argv[1]).resolve()
out.mkdir(parents=True, exist_ok=True)
art = root / 'assets/characters/v081'
records = {}
for tier in ('Master','Game'):
    src = art / f'Serena081-{tier}.glb'
    with src.open('rb') as fp:
        fp.seek(12)
        size, code = struct.unpack('<II',fp.read(8))
        model = json.loads(fp.read(size))
        base = fp.tell()+8
        for name,image in zip(('woven','lagoon','sclera','ear','skin'),model['images'],strict=True):
            view = model['bufferViews'][image['bufferView']]
            fp.seek(base+view.get('byteOffset',0))
            data = fp.read(view['byteLength'])
            assert data.startswith(b'\x89PNG')
            key = 'textures/'+name+'.png'
            if key in records and records[key] != data:
                key = 'textures/'+name+'-'+tier+'.png'
            records[key] = data

def add(z,pattern):
    files = [p for p in sorted(root.glob(pattern)) if p.is_file()
             and not set(p.parts).intersection({'node_modules','__pycache__','dist','.git'})]
    assert files,pattern
    for f in files:
        z.write(f,f.relative_to(root))

def verify(file):
    with ZipFile(file) as z:
        assert z.testzip() is None
        assert len(z.namelist()) == len(set(z.namelist()))
    print(file,file.stat().st_size,hashlib.sha256(file.read_bytes()).hexdigest())

file = out/'Serena-v0.8.1-editable.zip'
with ZipFile(file,'w',compression=ZIP_DEFLATED,compresslevel=4) as z:
    for pattern in [
        'package*.json', 'assets/characters/v081/*','assets/characters/v071/Serena071-Master.glb',
        'assets/characters/v080/parts/*.png', 'assets/characters/v080/guide.webp',
        'assets/characters/v080/svg/*.svg', 'assets/characters/v080/svg/locks.json',
        'assets/characters/v080/svg/Serena080-SVG.glb',
        'assets/animations/motion.ts','assets/animations/steps.ts',
        'src/actorContext.ts','src/combat.ts',
        'studies/serena081/*','studies/serena080/*.js',
        'studies/atelier/*.js','studies/body/figure.js','studies/fit/figure.js',
        'tools/v073/package*.json','tools/v073/glb.mjs','tools/v073/faceB.mjs',
        'tools/v073/costume.mjs','tools/v073/silk.mjs','tools/v074/sculpt.mjs',
        'tools/v080/browser.mjs','tools/v080/sculpt.mjs','tools/v080/boards.py',
        'tools/v080/editable.py','tools/v080/svg/*.py','tools/v080/svg/jewel-design.json',
        'tools/v080/svg/outline.mjs', 'tools/v081/*',
        'docs/v080/ASSET_LICENSES.md','docs/v080/SHA256SUMS','docs/v081/*.json',
        'docs/v081/*.md','docs/ASSET_LICENSES.md',
    ]:
        add(z,pattern)
    for k,data in records.items():
        z.writestr(k,data)
    z.writestr('README.txt','セレナ 0.8.1 制作データ\nassets/characters/v081/Serena081.blend を開いてください。\n編集・再生成手順は docs/v081/README.md を参照してください。比較画像・動画は別の検証室とリポジトリに収録しています。\n')
verify(file)
file=out/'Serena-v0.8.1-viewer.zip'
dist=root/'studies/serena081/dist'
with ZipFile(file,'w',compression=ZIP_DEFLATED,compresslevel=2) as z:
    for p in sorted(dist.rglob('*')):
        if p.is_file():
            z.write(p,p.relative_to(dist))
verify(file)
