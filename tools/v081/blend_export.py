"""Export editable v081 guides with Blender (an unused folder, never overwrite).

blender -b edited.blend --disable-autoexec --python-exit-code 1 \
  --python tools/v081/blend_export.py -- /tmp/new-guides
"""
import json
import math
from pathlib import Path
import runpy
import sys

import bpy

ORIGINAL = Path(__file__).resolve().parents[1] / 'v080/svg/blend_export.py'
PARAMS = {
    'profile': (0.2, 2., 'Section exponent'),
    'roll': (-2., 2., 'Twist in radians'),
    'tip': (0.4, 2., 'Tip taper exponent'),
    'curl': (-10., 10., 'Tip deflection in mm'),
    'highlight': (0., 1., 'Highlight position'),
    'thickness': (0.1, 0.7, 'Ratio to half-width'),
}
SECTION_FIELDS = ('Width (mm)', 'Depth (mm)', 'Front', 'Rear', 'Left', 'Right')


def export_locks():
    # Preserve 080 SVG's exact edit semantics for anchors and half-widths.
    data = runpy.run_path(str(ORIGINAL))['export_locks']()
    for obj in bpy.context.scene.objects:
        if obj.get('source') != 'locks.json':
            continue
        src = data['curves'][obj['index']]
        for key in PARAMS:
            if key in obj:
                value = float(obj[key])
                if not math.isfinite(value):
                    raise ValueError(f'Invalid value on {obj.name} ({key})')
                if abs(value - src[key]) > 1e-7:
                    src[key] = round(value, 7)
    return data


def section_socket(modifier, field):
    return modifier.node_group.interface.items_tree[field].identifier


def export_sections():
    data = json.loads(bpy.data.texts['sections.json'].as_string())
    rows = data['rows']
    missing = set(range(len(rows)))
    for obj in bpy.context.scene.objects:
        if obj.get('source') != 'sections.json':
            continue
        ix = obj['index']
        if ix not in missing:
            raise ValueError(f'Duplicate profile {obj.name}')
        missing.remove(ix)
        mod = obj.modifiers['Cross section']
        width, depth, *powers = [mod[section_socket(mod, k)] for k in SECTION_FIELDS]
        x, y, z = obj.matrix_world.translation
        scales = obj.matrix_world.to_scale()
        if abs(x) > 1e-7 or abs(obj.matrix_world.to_quaternion().angle) > 1e-6 or min(obj.scale) <= 0:
            raise ValueError(f'Use Y/Z translation and positive scale only on {obj.name}')
        values = [z * 1000, width * scales.x, depth * scales.y, -y * 1000, *powers]
        if not all(math.isfinite(v) for v in values) or min(values[1:3]) < 0 or min(powers) <= 0:
            raise ValueError(f'Invalid dimensions in {obj.name}')
        for k, value in enumerate(values):
            # Blender's world transforms are float32 metres, our table mm.
            if abs(rows[ix][k] - value) > (1.e-4 if k < 4 else 1.e-6):
                rows[ix][k] = round(value, 5 if k < 4 else 7)
    if missing:
        raise ValueError(f'Missing profiles {missing}')
    if any(a[0] >= b[0] for a, b in zip(rows, rows[1:])):
        raise ValueError('Section heights must stay in ascending order')
    return data


if __name__ == '__main__':
    folder, = sys.argv[sys.argv.index('--') + 1:]
    target = Path(folder)
    controls = {'locks.json': export_locks(), 'sections.json': export_sections()}
    target.mkdir(parents=True, exist_ok=False)
    for name, data in controls.items():
        (target / name).write_text(json.dumps(data, indent=2, ensure_ascii=False, allow_nan=False) + '\n',
                                   encoding='utf-8')
    print('Saved editable guides to', target)
