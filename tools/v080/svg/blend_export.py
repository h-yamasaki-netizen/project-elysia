"""Export an edited set of Blender lock centres and radii; see editable.py."""
import json
import math
from pathlib import Path
import sys

import bpy


def export_locks():
    source = json.loads(bpy.data.texts['locks.json'].as_string())
    curves = source['curves']
    seen = set()
    for obj in bpy.context.scene.objects:
        if obj.get('source') != 'locks.json':
            continue
        key = obj['index']
        if key in seen:
            raise ValueError(f'Duplicate guide {key}')
        seen.add(key)
        original = curves[key]['points']
        spline = obj.data.splines[0]
        if len(obj.data.splines) != 1 or len(spline.bezier_points) != len(original):
            raise ValueError(f'Keep the original knots in {obj.name}')
        for p, src in zip(spline.bezier_points, original):
            x, y, z = obj.matrix_world @ p.co
            # Blender Z-up to glTF Y-up. Radius is the half width in mm.
            for i, v in enumerate((x, z, -y, p.radius * .001)[:min(4, len(src))]):
                if not math.isfinite(v):
                    raise ValueError(f'Nonfinite knot in {obj.name}')
                if abs(v - src[i]) > 1e-7:
                    src[i] = round(v, 8)
    if seen != set(range(len(curves))):
        raise ValueError('Missing guide objects')
    return source


if __name__ == '__main__':
    target, = sys.argv[sys.argv.index('--')+1:]
    data = export_locks()
    with Path(target).open('x', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2, allow_nan=False)
        f.write('\n')
    print('Saved hair controls to', target)
