"""Read the symmetric cheek and skull radii of the editable contour.

face.svg is centered at (385,348) on a 770-unit plate. Measure both halves
in the local path coordinates, keeping the midline and the neck fixed.
"""
import json
import math
import sys
from xml.etree import ElementTree

from svgelements import Move, Path


def radii(filename):
    root = ElementTree.parse(filename)
    node = root.find('.//*[@id="contour"]')
    if node is None or node.get('transform'):
        raise ValueError('Keep the contour path in the original head coordinate system')
    contour = Path(node.attrib['d'])
    if contour.first_point != contour.current_point:
        raise ValueError('Open contour')
    edges = []
    for segment in contour:
        if isinstance(segment, Move):
            continue
        last = segment.start
        for i in range(1, 257):
            pt = segment.point(i / 256)
            if pt.y != last.y:
                edges.append((last, pt) if last.y < pt.y else (pt, last))
            last = pt
    values = []
    for y in (164, 222, 276, 316, 356, 399, 416, 438, 454, 465, 480, 495, 507):
        level = y - 348
        hits = sorted(a.x + (b.x-a.x)*(level-a.y)/(b.y-a.y)
                      for a,b in edges if a.y <= level < b.y)
        if len(hits) != 2 or not hits[0] < 0 < hits[1]:
            raise ValueError('Expected one contour across the face at y=%s' % y)
        r = (hits[1] - hits[0])/2
        if not math.isfinite(r):
            raise ValueError('Invalid contour radius')
        values.append([y,round(r,3)])
    return values


if __name__ == '__main__':
    print(json.dumps(radii(sys.argv[1]), allow_nan=False))
