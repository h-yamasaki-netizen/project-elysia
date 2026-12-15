"""Import XY anchors edited with the Inkscape node tool, retaining depth and width.

Work on a copy of locks.svg. Keep the original layers, IDs, coordinate system,
path direction and knot counts. Edit nodes, not just handles: the 3D generator
recomputes smooth tangents from neighbouring anchors and ignores manual handles.
Example from the repository root:
    python tools/v080/svg/locks-import.py /tmp/edited.svg /tmp/edited.json
    SERENA_LOCKS=/tmp/edited.json node tools/v080/svg/build.mjs
"""
from argparse import ArgumentParser
import json
import math
from pathlib import Path
import re
import xml.etree.ElementTree as ET


BASE = Path(__file__).resolve().parents[3] / 'assets/characters/v080/svg/locks.json'
NUMBER = r'[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?'


def anchors(d):
    # Cubic paths from locks-svg.mjs or Inkscape, absolute and relative.
    tokens = re.findall(NUMBER + r'|[^\s,]', d)
    if not tokens or tokens[0] not in ('M', 'm'):
        raise ValueError('Missing initial move')
    x = y = 0
    i = 0
    while i < len(tokens):
        if tokens[i].isalpha():
            cmd = tokens[i]
            i += 1
        if cmd.lower() == 'm' and i != 1:
            raise ValueError('Each strand must be one continuous path')
        count = {'m': 2, 'c': 6, 's': 4}.get(cmd.lower())
        if not count or i + count > len(tokens):
            raise ValueError('Only M/C/S commands and relative forms supported')
        data = list(map(float, tokens[i:i + count]))
        a, b = data[-2:]
        x, y = (x + a, y + b) if cmd.islower() else (a, b)
        if not math.isfinite(x + y):
            raise ValueError('Invalid coordinate')
        yield x, y
        i += count


def import_locks(args):
    design = json.loads(args.base.read_text(encoding='utf-8'))
    source = {c['name']: c['points'] for c in design['curves']}
    svg = ET.parse(args.svg)
    changed = 0
    for element in svg.iter():
        if 'transform' in element.attrib:
            raise ValueError('Apply all object transforms before export')
        if element.tag != '{http://www.w3.org/2000/svg}path':
            continue
        name = element.get('id')
        if name not in source:
            raise ValueError(f'Unknown or repeated path {name}')
        controls = source.pop(name)
        for (x, y), point in zip(anchors(element.get('d')), controls, strict=True):
            # Ignore quantization from the 0.01-unit SVG precision.
            for axis, value in enumerate(((x - 385) * .000565, 1.6592168 - (y - 385) * .000565)):
                if abs(value - point[axis]) > .000003:
                    point[axis] = round(value, 8)
                    changed += 1
    if source:
        raise ValueError('Missing strands: ' + ', '.join(source.keys()))
    with args.output.open('x', encoding='utf-8') as f:
        json.dump(design, f, indent=2, allow_nan=False)
        f.write('\n')
    print(f'{changed} XY coordinates updated in {args.output}')


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('svg', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--base', type=Path, default=BASE)
    import_locks(parser.parse_args())
