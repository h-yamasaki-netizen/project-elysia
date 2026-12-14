"""Measure the final skinned glove in the local coordinate system of each prop."""

import os, sys, re

sys.path.insert(0, os.getcwd() + "/tools/v071")
from build import *


def evaluate(key):
    bpy.ops.wm.open_mainfile(filepath=str(OUT / ("Serena071-" + key + ".blend")))
    scene = bpy.context.scene
    rig = scene.objects["Serena071"]
    obj = scene.objects["Anatomy"]
    labels = {
        group.index: re.sub("Proximal|Intermediate|Distal", "", group.name)
        for group in obj.vertex_groups
    }
    which = {side + d: [] for _, side in hands.SIDES for d in ("Hand", *hands.DIGITS)}
    for v in obj.data.vertices:
        label = labels[max(v.groups, key=lambda g: g.weight).group]
        if label in which:
            which[label].append(v.index)
    report = {}
    for action in ["Grip", "run", "strike01"]:
        rig.animation_data_create().action = bpy.data.actions[action]
        end = int(rig.animation_data.action.frame_range[1])
        for fr in (
            [0]
            if action == "Grip"
            else [0, int(0.19 * end), int(0.35 * end), int(0.68 * end), end]
        ):
            scene.frame_set(fr)
            dg = bpy.context.evaluated_depsgraph_get()
            glove = obj.evaluated_get(dg)
            arm = rig.evaluated_get(dg)
            row = {}
            for s, h in hands.SIDES:
                socket = arm.matrix_world @ arm.pose.bones[h + "Socket"].matrix
                transform = socket.inverted() @ glove.matrix_world
                diag = {}
                for d in ("Hand", *hands.DIGITS):
                    pts = (
                        np.array(
                            [
                                list(transform @ glove.data.vertices[i].co)
                                for i in which[h + d]
                            ]
                        )
                        / U
                    )
                    radius = np.linalg.norm(pts[:, :2], axis=1)
                    diag[d] = [
                        round(float(radius.min()), 3),
                        round(float(pts[:, 2].max()), 3),
                    ]
                for mark in ["Base", "Tip"]:
                    t = (
                        arm.matrix_world @ arm.pose.bones[h + "Trail" + mark].matrix
                    ).translation
                    diag[mark] = [round(c, 6) for c in t]
                    assert (
                        abs(
                            (socket.inverted() @ t).z / U
                            - (24 if mark == "Base" else 324)
                        )
                        < 0.001
                    )
                row[h] = diag
            report[action + "-" + str(fr)] = row
            if action == "Grip":
                print(key, row, flush=True)
    return report


result = {k: evaluate(k) for k in ("Master", "Game")}
(DOC / "contacts.json").write_text(json.dumps(result, indent=1) + "\n")
