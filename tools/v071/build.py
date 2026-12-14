"""Rebuild either complete skinned asset from the locked v0.6.3 file."""

import sys, os

sys.path.insert(0, os.getcwd() + "/tools/v071")
sys.path.insert(1, os.getcwd() + "/tools/v07")
from workshop import *
import hands, coiffure, costume

NECK = int(os.environ.get("NECK", 15))
assert NECK in [5, 10, 15]
LIFT = 27 * NECK / 100
Y = 66 - LIFT
OUT = ROOT / "assets/characters/v071"
DOC = ROOT / "docs/v071"
if NECK != 15:
    OUT = Path(os.environ.get("TRIAL_PATH", "/tmp/b71")) / str(NECK)
    DOC = OUT
OUT.mkdir(parents=True, exist_ok=True)
DOC.mkdir(parents=True, exist_ok=True)
BASE = ROOT / "assets/characters/v063"

import forge as F
from moves import actorClips


def rigging():
    # Same neutral local basis and all 59 joint names as v0.6.
    # Additional chains separate the two sides of the train and front curls.
    bones = {}

    def bone(key, parent, x, y, z, h):
        bones[key] = (parent, b((x, y, z)), h * U)

    bone("hips", None, 0, 310, 0, 45)
    bone("spine", "hips", 0, 244, -1, 51)
    bone("chest", "spine", 0, 194, 0, 43)
    bone("neck", "chest", 0, 123, -3, 18)
    bone("head", "neck", 0, 96 - LIFT, -4, 50)
    for s, h in [(-1, "right"), (1, "left")]:

        def joint(n, parent, x, y, z, l):
            bone(
                h + n,
                parent if parent in ("chest", "hips", "head") else h + parent,
                x * s,
                y,
                z,
                l,
            )

        joint("UpperLeg", "hips", 25, 310, 0, 143)
        joint("LowerLeg", "UpperLeg", 18, 453, 2, 167)
        joint("Foot", "LowerLeg", 15, 620, 0, 18)
        joint("Shoulder", "chest", 20, 142, 0, 20)
        joint("UpperArm", "Shoulder", hands.SHOULDER, 143, 0, 32)
        joint("LowerArm", "UpperArm", hands.ELBOW, 143, -1, 22)
        joint("Hand", "LowerArm", hands.WRIST, 144, 0, 10)
        hands.bind_pose(s, h, joint)
        joint("Locks", "head", 26, 91 - LIFT, -23, 32)
        joint("Ends", "Locks", 49, 173, -45, 42)
        joint("Temple", "head", 29, 93 - LIFT, 21, 36)
        joint("Tassel", "head", 41, 58 - LIFT, 12, 20)
        joint("Ribbon", "hips", 39, 248, -21, 76)
        joint("Train", "Ribbon", 70, 382, -34, 84)
        joint("Pleat", "hips", 25, 251, 22, 52)
        joint("Counter", "hips", 25, 251, -22, 52)
    rig = bpy.data.objects.new("Serena071", bpy.data.armatures.new("Serena • 07.1"))
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    for k, (parent, pos, l) in bones.items():
        j = rig.data.edit_bones.new(k)
        j.head = pos
        j.tail = V(pos) + V((0, 0, l))
        j.align_roll((0, -1, 0))
        if parent:
            j.parent = rig.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    rig.data.display_type = "STICK"
    return rig


def digest(o):
    h = hashlib.sha256()

    def vertices(data):
        a = np.empty(len(data) * 3, "f")
        data.foreach_get("co", a)
        h.update(a.tobytes())

    vertices(o.data.vertices)
    if o.data.shape_keys:
        for key in o.data.shape_keys.key_blocks:
            h.update(key.name.encode())
            vertices(key.data)
    for col, key, w in [
        (o.data.edges, "vertices", 2),
        (o.data.loops, "vertex_index", 1),
        (o.data.polygons, "loop_total", 1),
    ]:
        a = np.empty(len(col) * w, "i")
        col.foreach_get(key, a)
        h.update(a.tobytes())
    return h.hexdigest()


def make():

    bpy.ops.wm.open_mainfile(filepath=str(BASE / "Serena-C.blend"))
    scene = bpy.context.scene
    source = [o for o in scene.objects if o.type == "MESH"]
    basis = {o.name: digest(o) for o in source}
    rig = rigging()
    rig["NeckExtensionPercent"] = NECK
    for o in source:
        o.parent = rig
        o.parent_type = "BONE"
        o.parent_bone = "head"
        o.matrix_world = Matrix.Translation(b((0, Y, 0)))
        o["source"] = "Serena-C"
    bpy.context.view_layer.update()
    for o in source:
        assert (
            o.matrix_world.translation - V(b((0, Y, 0)))
        ).length < 1e-5, o.matrix_world
    mat = costume.atlas()
    objects = coiffure.restyle(rig, mat, LIFT)
    objects += costume.dress(rig, mat, LIFT)
    scene.render.fps = 60
    F.rig = rig
    clips = actorClips()
    hold, relax = hands.articulation()
    # Adjust swing for the extended forearm, using the forearm roll
    # instead of orbiting the socket independently of the fingers.
    for name, sequence in clips.items():
        for frame, pose in sequence:
            pose.update(hold)
            for sign, side in hands.SIDES:
                upper, lower, hand = (
                    side + suffix for suffix in ("UpperArm", "LowerArm", "Hand")
                )
                ax, ay, az = pose[upper]
                bx, by, bz = pose[lower]
                wx, wy, wz = pose[hand]
                if name == "run":
                    pose[upper] = (ax * 0.86, ay * 0.86, az)
                    pose[lower] = (bx + 0.22, by * 0.95, bz)
                    pose[hand] = (0.18, -0.19 * sign, -0.064 * sign)
                else:
                    active = sin(pi * min(1, frame / 65)) ** 2 if sign < 0 else 0
                    pose[lower] = (bx + 0.12 - 0.20 * active, by * 0.96, bz)
                    pose[hand] = (
                        0.16 + 0.52 * wx - 0.13 * active,
                        wy - 0.04 * sign,
                        wz * 0.68,
                    )
    clips["Grip"] = [(0, hold), (1, hold)]
    clips["Relax"] = [(0, relax), (1, relax)]
    F.actions(clips)
    rig["articulation"] = json.dumps({"Grip": hold, "Relax": relax})
    scene.frame_set(0)
    stem = OUT / ("Serena071-" + TAG)
    assert {o.name: digest(o) for o in source} == basis
    (DOC / ("locked-" + TAG + ".json")).write_text(json.dumps(basis, indent=1) + "\n")
    for o in list(scene.objects):
        if o.type in ("CAMERA", "LIGHT"):
            o.location.z += b((0, Y, 0))[2]
        if o.type == "CAMERA":
            o.name = "Face " + o.name
    cam = bpy.data.objects.new("Full • Front", bpy.data.cameras.new("Full height"))
    scene.collection.objects.link(cam)
    cam.location = (0, -5, 334 * U)
    cam.rotation_euler = (pi / 2, 0, 0)
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 710 * U
    scene.camera = cam
    for a in bpy.context.screen.areas:
        if a.type == "VIEW_3D":
            space = a.spaces.active
            space.region_3d.view_location = (0, 0, 334 * U)
            space.region_3d.view_distance = 1.65
            space.region_3d.view_rotation = (0.7071068, 0.7071068, 0, 0)
            space.region_3d.view_perspective = "ORTHO"
            space.shading.type = "SOLID"
            space.shading.color_type = "TEXTURE"
            space.shading.light = "STUDIO"
            space.overlay.show_overlays = False
    for o in scene.objects:
        o.select_set(o.type in ("MESH", "ARMATURE"))
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(stem) + ".blend", compress=True)
    for o in source:
        if o.data.shape_keys:
            o.data.shape_keys.animation_data_clear()
    if LOW:
        import batch

        batch.batch(source, objects, rig)
    bpy.ops.export_scene.gltf(
        filepath=str(stem) + ".glb",
        export_format="GLB",
        export_yup=True,
        export_extras=True,
        use_selection=True,
        export_morph=True,
        export_morph_normal=not LOW,
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_force_sampling=True,
        export_frame_range=False,
        export_optimize_animation_size=True,
        export_anim_single_armature=True,
    )
    print("SAVED", stem, flush=True)


if __name__ == "__main__":
    make()
