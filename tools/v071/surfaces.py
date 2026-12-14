"""Narrow-phase surface checks on Blender's deformed meshes.
A crossing is not a volume, a penetration depth, or a disjoint-object test.
"""

import os, sys, re

sys.path.insert(0, os.getcwd() + "/tools/v071")
from build import *
from mathutils.bvhtree import BVHTree


def check(key):
    bpy.ops.wm.open_mainfile(filepath=str(OUT / ("Serena071-" + key + ".blend")))
    scene = bpy.context.scene
    rig = scene.objects["Serena071"]
    parts = {}
    for name in ("Anatomy", "Twin_Stars", "Capelet", "Hair_Temples", "Hair_Mantle"):
        obj = scene.objects[name]
        labels = [
            re.sub(r"Proximal|Intermediate|Distal", "", g.name)
            for g in obj.vertex_groups
        ]
        tags = [
            labels[max(v.groups, key=lambda g: g.weight).group]
            for v in obj.data.vertices
        ]
        for p in obj.data.polygons:
            tag = tags[p.vertices[0]] if name in ("Twin_Stars", "Anatomy") else name
            if name == "Anatomy" and not re.match(
                r"(left|right)(Hand|UpperArm|LowerArm|Index|Middle|Ring|Little|Thumb)",
                tag,
            ):
                continue
            parts.setdefault((name, tag), []).append(list(p.vertices))
    checks = {}
    for action, fr in [
        ("Grip", 0),
        ("run", 11),
        ("run", 35),
        ("strike01", 2),
        ("strike01", 17),
        ("strike01", 31),
        ("strike01", 47),
    ]:
        rig.animation_data_create().action = bpy.data.actions[action]
        scene.frame_set(fr)
        graph = bpy.context.evaluated_depsgraph_get()
        points = {}
        trees = {}
        for (name, tag), faces in parts.items():
            if name not in points:
                obj = scene.objects[name].evaluated_get(graph)
                points[name] = [obj.matrix_world @ v.co for v in obj.data.vertices]
            trees[tag] = BVHTree.FromPolygons(points[name], faces)
        out = {}
        for h in ("right", "left"):

            def overlaps(a, b):
                return len(trees[a].overlap(trees[b]))

            glove = {d: overlaps(h + d, h + "Socket") for d in ("Hand", *hands.DIGITS)}
            digits = {
                a + "-" + b: overlaps(h + a, h + b)
                for i, a in enumerate(hands.DIGITS)
                for b in hands.DIGITS[i + 1 :]
            }
            fabric = {
                t + "-" + c: overlaps(h + t, c)
                for t in ("UpperArm", "LowerArm", "Hand")
                for c in ("Capelet", "Hair_Temples", "Hair_Mantle")
            }
            out[h] = dict(glove=glove, digits=digits, fabric=fabric)
        checks[action + "-" + str(fr)] = out
        print(
            key,
            action,
            fr,
            [(k, v) for group in out["right"].values() for k, v in group.items() if v],
            flush=True,
        )
    return checks


measurements = {k: check(k) for k in ["Game", "Master"]}
(DOC / "surfaces.json").write_text(json.dumps(measurements, indent=1) + "\n")
