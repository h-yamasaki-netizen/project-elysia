"""Native Blender inspection materials, independent of the WebGL projection.

Keep glTF's Principled graph as input zero on each mix. The brush mask is a
paintable point-domain layer in the bind pose. It follows the actual hair,
including the slider and armature, without a camera-locked reflection.
"""
import bpy
import numpy as np


def paint_locks(mesh):
    xyz = np.empty(len(mesh.vertices) * 3, np.float32)
    mesh.vertices.foreach_get('co', xyz)
    x, _, height = xyz.reshape(-1, 3).T
    packed = np.empty(len(mesh.vertices) * 4, np.float32)
    mesh.attributes['_SILK'].data.foreach_get('color', packed)
    cover, seed, code, _ = packed.reshape(-1, 4).T
    shift = (np.floor(code * 255 / 16 + .001) - 8.) / 15.
    index = np.empty(len(mesh.loops), np.int32)
    mesh.loops.foreach_get('vertex_index', index)
    uv = np.empty(len(mesh.loops) * 2, np.float32)
    mesh.uv_layers.active.data.foreach_get('uv', uv)
    u = np.full_like(x, .5)
    u[index] = ((uv[::2] * 8) % 1 - .021) / .958

    def smooth(a, b, v):
        t = np.clip((v - a) / (b - a), 0., 1.)
        return t * t * (3 - 2 * t)

    # Height and variable width of the brushed pearl band from plate 07.
    lift = 1.759 + .023 * smooth(.009, .104, abs(x)) + .004 * seed
    arc = height - lift + .032 * shift + .003 * np.sin(10.8 * u + 17 * seed)
    width = .006 + .004 * np.cos(12.5 * u + 7 * seed)
    pearl = smooth(width + .004, width - .003, abs(arc))
    dark = smooth(.38, .82, cover)
    color = np.empty_like(packed).reshape(-1, 4)
    color[:, 0] = .78 * dark + .18 * smooth(.23, .46, abs(u - .5))
    color[:, 1] = .78 * pearl * (1. - dark)
    color[:, 2] = smooth(.015, .001, np.minimum(u, 1 - u))
    color[:, 3] = 1.
    layer = mesh.attributes.new('Brush • 07', 'FLOAT_COLOR', 'POINT')
    layer.data.foreach_set('color', color.flatten())


def paint_face(mesh):
    # A short wash, a glint and a tapered tip above the philtrum. Keep
    # their intensities separate and confine the paint to the front surface.
    xyz = np.empty(len(mesh.vertices) * 3, np.float32)
    mesh.vertices.foreach_get('co', xyz)
    x, y, z = xyz.reshape(-1, 3).T * 1000.
    front = np.clip((-y - 70.) / 15., 0, 1)
    narrow = np.exp(-((x / .62) ** 2)) * front
    color = np.zeros((len(x), 4), np.float32)
    color[:, 0] = narrow * (.36 * np.exp(-((z+42.)/6.)**2) + .62 * np.exp(-((z+60.)/3.)**2))
    color[:, 1] = narrow * .93 * np.exp(-((z + 51.)/2.4)**2)
    color[:, 3] = 1.
    layer = mesh.attributes.new('Brush • 15', 'FLOAT_COLOR', 'POINT')
    layer.data.foreach_set('color', color.flatten())


def add_paint(material, hair):
    tree = material.node_tree
    bsdf = tree.nodes['Principled BSDF']
    out = tree.nodes['Material Output']

    def node(kind, x, y, name):
        n = tree.nodes.new('ShaderNode' + kind)
        n.location = (x, y)
        n.label = name
        return n

    def set_value(key, value):
        if isinstance(value, bpy.types.NodeSocket):
            tree.links.new(value, key)
        else:
            key.default_value = value

    def mix(x, y, mode, weight, base, tint, title):
        n = node('MixRGB', x, y, title)
        n.blend_type = mode
        for i, v in enumerate([weight, base, tint]):
            set_value(n.inputs[i], v)
        return n.outputs[0]

    src = bsdf.inputs['Base Color']
    base = src.links[0].from_socket if src.is_linked else tuple(src.default_value)
    if hair:
        attr = node('VertexColor', -250, -540, 'Shadow • Pearl • Edge')
        attr.layer_name = 'Brush • 07'
        split = node('SeparateColor', -40, -540, 'Paint masks')
        set_value(split.inputs[0], attr.outputs['Color'])
        base = mix(180, -520, 'MULTIPLY', split.outputs[0], base, (.24, .16, .44, 1), 'Fold')
        base = mix(390, -520, 'MIX', split.outputs[1], base, (1., .92, 1., 1), 'Pearl')
        base = mix(600, -520, 'MIX', split.outputs[2], base, (.036, .019, .084, 1), 'Lock line')
    porcelain = material.name == 'Porcelain'
    if porcelain:
        # The texture alpha carries the cast-shadow mask. Its RGB is
        # straight, so use channel-packed to avoid dimming the whole face.
        image = tree.nodes['Image Texture']
        image.image.alpha_mode = 'CHANNEL_PACKED'
        shadow = node('Math', -40, -770, 'Fringe shadow')
        shadow.operation = 'SUBTRACT'
        shadow.inputs[0].default_value = 1.
        set_value(shadow.inputs[1], image.outputs['Alpha'])
        attr = node('VertexColor', -250, -540, 'Bridge • glint')
        attr.layer_name = 'Brush • 15'
        split = node('SeparateColor', -40, -540, 'Nose masks')
        set_value(split.inputs[0], attr.outputs['Color'])
        base = mix(180, -520, 'MULTIPLY', shadow.outputs[0], base, (.86, .45, .44, 1), 'Fringe')
        base = mix(390, -520, 'MIX', split.outputs[0], base, (.085, .011, .016, 1), 'Bridge')
        base = mix(600, -520, 'MIX', split.outputs[1], base, (1., 1., 1., 1), 'Glint')
    face = porcelain or material.name == 'Anthelix'
    if hair or face or 'Woven' in material.name:
        x = 790 if (hair or porcelain) else 20
        facing = node('LayerWeight', x, -730, 'Grazing angles')
        line = node('MapRange', x + 195, -745, 'Edge width')
        line.inputs['From Min'].default_value = .78 if hair else .86
        line.inputs['From Max'].default_value = .95
        set_value(line.inputs[0], facing.outputs['Facing'])
        tint = (.23, .079, .07, 1) if face else (.035, .018, .074, 1)
        base = mix(x + 400, -530, 'MIX', line.outputs[0], base, tint, 'Contour')
    end = 1430 if (hair or porcelain) else 680
    painted = node('Emission', end, -520, 'Painted value')
    set_value(painted.inputs[0], base)
    mix_node = node('MixShader', end + 200, -140, '0 · GLB     1 · Illustration')
    mix_node.inputs[0].default_value = 1.
    set_value(mix_node.inputs[1], bsdf.outputs[0])
    set_value(mix_node.inputs[2], painted.outputs[0])
    out.location = (end + 420, -140)
    set_value(out.inputs['Surface'], mix_node.outputs[0])
    if 'Image Texture' in tree.nodes:
        tree.nodes.active = tree.nodes['Image Texture']


def stroke(name, color):
    edge = bpy.data.materials.new(name)
    edge.use_nodes = True
    graph = edge.node_tree
    graph.nodes.clear()

    def node(kind, x, y):
        n = graph.nodes.new('ShaderNode' + kind)
        n.location = (x, y)
        return n

    out = node('OutputMaterial', 400, 120)
    mix = node('MixShader', 180, 120)
    front = node('BsdfTransparent', -50, 0)
    back = node('Emission', -50, -160)
    back.inputs[0].default_value = (*color, 1)
    geometry = node('NewGeometry', -300, 320)
    graph.links.new(geometry.outputs['Backfacing'], mix.inputs[0])
    graph.links.new(front.outputs[0], mix.inputs[1])
    graph.links.new(back.outputs[0], mix.inputs[2])
    graph.links.new(mix.outputs[0], out.inputs[0])
    return edge


def ink():
    # Reusable non-destructive rear-face contour. Render-only: the working
    # meshes, UVs, shape keys, weights and original material slots stay intact.
    tree = bpy.data.node_groups.new('Serena • ink', 'GeometryNodeTree')
    tree.is_modifier = True
    tree.interface.new_socket(name='Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    tree.interface.new_socket(name='Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    width = tree.interface.new_socket(name='Width', in_out='INPUT', socket_type='NodeSocketFloat')
    width.subtype = 'DISTANCE'
    width.min_value, width.max_value = 0., .005
    tint = tree.interface.new_socket(name='Ink', in_out='INPUT', socket_type='NodeSocketMaterial')

    def node(kind, x, y):
        n = tree.nodes.new(kind)
        n.location = (x, y)
        return n

    src = node('NodeGroupInput', -750, 150).outputs
    normal = node('GeometryNodeInputNormal', -750, -150).outputs[0]
    scale = node('ShaderNodeVectorMath', -530, -180)
    scale.operation = 'SCALE'
    tree.links.new(normal, scale.inputs[0])
    tree.links.new(src['Width'], scale.inputs['Scale'])
    move = node('GeometryNodeSetPosition', -310, -30)
    tree.links.new(src['Geometry'], move.inputs[0])
    tree.links.new(scale.outputs['Vector'], move.inputs['Offset'])
    material = node('GeometryNodeSetMaterial', -90, -30)
    tree.links.new(src['Ink'], material.inputs['Material'])
    tree.links.new(move.outputs[0], material.inputs[0])
    join = node('GeometryNodeJoinGeometry', 150, 120)
    tree.links.new(src['Geometry'], join.inputs[0])
    tree.links.new(material.outputs[0], join.inputs[0])
    tree.links.new(join.outputs[0], node('NodeGroupOutput', 330, 120).inputs[0])
    palettes = [
        ('Apricot', (.127, .034, .038), {'Serena • Head': .67, 'Pinna.L': .43, 'Pinna.R': .43}),
        ('Wisteria', (.043, .011, .066), {'Hair_Fringe': .38, 'Hair_Temples': .38, 'Hair_Wisps': .25,
                                          'Hair_Mantle': .49, 'Hair_Crown': .43}),
        ('Aster', (.115, .038, .021), {'Aster_Wings': .34}),
        ('Indigo', (.025, .013, .038), {'Capelet': .32, 'Corset': .38, 'Taffeta': .41}),
    ]
    for key, rgb, parts in palettes:
        mat = stroke('Ink • ' + key, rgb)
        for name, mm in parts.items():
            obj = bpy.data.objects[name]
            mod = obj.modifiers.new('Contour', 'NODES')
            mod.node_group = tree
            mod[width.identifier] = .001 * mm
            mod[tint.identifier] = mat
            mod.show_viewport = False


def install():
    scene = bpy.context.scene
    paint_face(bpy.data.objects['Serena • Head'].data)
    locks = bpy.data.collections['02  Hair'].objects
    dye = locks[0].data.materials[0].copy()
    dye.name = 'Serena081 • Lavender'
    for obj in locks:
        paint_locks(obj.data)
        obj.data.materials[0] = dye
    for material in bpy.data.materials:
        if material.use_nodes and 'Principled BSDF' in material.node_tree.nodes:
            add_paint(material, material == dye)
    scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 12
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 1
    scene.cycles.transparent_max_bounces = 32
    ink()
