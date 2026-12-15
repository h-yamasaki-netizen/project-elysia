"""Record the render calls and compare decoded stills, excluding PNG metadata."""
from hashlib import sha256
import json
from pathlib import Path
import sys
from PIL import Image

folder = Path(sys.argv[1])
out = {}
for var in ('old', 'A', 'B', 'C'):
    data = json.loads((folder / (var + '.json')).read_text())
    out[var] = {}
    for name, shot in data.items():
        with Image.open(folder / (var + '-' + name + '.png')) as im:
            digest = sha256(im.convert('RGB').tobytes()).hexdigest()
        out[var][name] = [shot[key] for key in ('yaw', 'pitch', 'expression', 'scale', 'calls', 'triangles')] + [digest]
    if var != 'old':
        assert len({r[-1] for k, r in out[var].items() if k.startswith('expr')}) == 9
    print(var, len(out[var]), out[var]['0'][4:6])
for key in ('0', 'bald', 'clay', 'full', '180'):
    assert out['B'][key][-1] == out['C'][key][-1], key
for key in ('-30', '30', '45', '60', '70'):
    assert out['B'][key][-1] != out['C'][key][-1], key
columns = ['yaw', 'pitch', 'expression', 'scale', 'calls', 'triangles', 'sha256_RGB']
Path('docs/v080/svg/stills.json').write_text(json.dumps(dict(columns=columns, samples=out), indent=2)+'\n')
