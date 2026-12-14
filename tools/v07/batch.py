"""Export-only batching. Keep all source vertices and all relative keys. Do not save
these joins into the editable .blend. No face decimation or remeshing."""

from workshop import *


def batch(source, parts, rig):
    def join(objects):
        for obj in bpy.context.scene.objects:
            obj.select_set(obj in objects)
        bpy.context.view_layer.objects.active = objects[0]
        bpy.ops.object.join()

    # The different inks of the same expression layers share a vertex colour slot.
    layers = [
        o
        for o in source
        if not o.name.startswith(("Pinna", "Serena", "Iris", "Ocular"))
    ]
    eyes = [o for o in source if o.name.startswith("Iris")]
    whites = [o for o in source if o.name.startswith("Ocular")]
    ears = [o for o in source if o.name.startswith("Pinna")]
    pigment = bpy.data.materials.new("Painted lines")
    pigment.use_nodes = True
    tree = pigment.node_tree
    vc = tree.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Pigment"
    tree.links.new(
        vc.outputs["Color"], tree.nodes.get("Principled BSDF").inputs["Base Color"]
    )
    for o in layers:
        mesh = o.data
        colors = [
            m.node_tree.nodes.get("Principled BSDF")
            .inputs["Base Color"]
            .default_value[:]
            for m in mesh.materials
        ]
        ch = mesh.color_attributes.new(
            name="Pigment", type="FLOAT_COLOR", domain="CORNER"
        )
        for poly in mesh.polygons:
            for j in poly.loop_indices:
                ch.data[j].color = colors[poly.material_index]
        mesh.materials.clear()
        mesh.materials.append(pigment)
    for group in (layers, eyes, whites, ears):
        join(group)
    hairs = [
        o for o in parts if o.name.startswith("Hair_") or o.name.startswith("Aster")
    ]
    tailoring = [o for o in parts if o not in hairs and not o.name.startswith("Twin_")]
    join(hairs)
    join(tailoring)
    for o in bpy.context.scene.objects:
        o.select_set(o.type in ("MESH", "ARMATURE"))
    bpy.context.view_layer.objects.active = rig
