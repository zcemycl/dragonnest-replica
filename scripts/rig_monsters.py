"""Rig and animate the Mistwood monsters in Blender.

    blender -b -P scripts/rig_monsters.py -- [--views DIR] [monster ...]

Reads .cache/mist/<name>.glb (scripts/gen-mist-assets.py) and writes
public/local-models/<name>.glb with the clips the game plays, under the names and
frame counts of its goblin, pig and ox (30 fps). --views renders front and side
pictures with the joints marked, to place them by, and writes no model.
"""

import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Matrix, Quaternion, Vector

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / ".cache" / "mist"
OUT = ROOT / "public" / "local-models"
FPS = 30

# Joints as (x, z) on the front view of a model 1 unit tall:
# its left side (+x), mirrored. Depth is read off the mesh.
JOINTS = {
    "thornling": dict(
        hips=(0, 0.36),
        chest=(0, 0.48),
        neck=(0, 0.60),
        head=(0, 0.95),
        shoulder=(0.12, 0.57),
        elbow=(0.26, 0.46),
        wrist=(0.33, 0.35),
        hand=(0.39, 0.19),
        thigh=(0.08, 0.35),
        knee=(0.12, 0.19),
        ankle=(0.14, 0.06),
    ),
    "sporecap": dict(
        hips=(0, 0.26),
        chest=(0, 0.38),
        neck=(0, 0.52),
        head=(0, 0.96),
        shoulder=(0.13, 0.47),
        elbow=(0.25, 0.39),
        wrist=(0.32, 0.28),
        hand=(0.36, 0.17),
        thigh=(0.08, 0.25),
        knee=(0.12, 0.14),
        ankle=(0.14, 0.05),
    ),
    "mossback": dict(
        hips=(0, 0.42),
        chest=(0, 0.60),
        neck=(0, 0.76),
        head=(0, 0.93),
        shoulder=(0.25, 0.73),
        elbow=(0.36, 0.52),
        wrist=(0.39, 0.34),
        hand=(0.38, 0.19),
        thigh=(0.13, 0.40),
        knee=(0.17, 0.23),
        ankle=(0.20, 0.08),
    ),
    "warden": dict(
        hips=(0, 0.45),
        chest=(0, 0.58),
        neck=(0, 0.73),
        head=(0, 0.92),
        shoulder=(0.12, 0.66),
        elbow=(0.22, 0.50),
        wrist=(0.29, 0.35),
        hand=(0.31, 0.26),
        thigh=(0.07, 0.43),
        knee=(0.11, 0.24),
        ankle=(0.14, 0.06),
    ),
}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS


def load(name):
    """The raw model as one mesh, 1 unit tall, on the ground, facing -Y."""
    bpy.ops.import_scene.gltf(filepath=str(RAW / f"{name}.glb"))
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    if len(meshes) > 1:
        bpy.ops.object.join()
    mesh = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for o in list(bpy.context.scene.objects):
        if o is not mesh:
            bpy.data.objects.remove(o)
    co = [v.co for v in mesh.data.vertices]
    lo = Vector(min(c[i] for c in co) for i in range(3))
    hi = Vector(max(c[i] for c in co) for i in range(3))
    mid = (lo + hi) / 2
    s = 1 / (hi.z - lo.z)
    mesh.data.transform(
        Matrix.Scale(s, 4) @ Matrix.Translation((-mid.x, -mid.y, -lo.z))
    )
    mesh.name = mesh.data.name = name.capitalize()
    return mesh


def depth(mesh, x, z):
    """The middle of the body, front to back, behind a point of the front view."""
    for r in (0.035, 0.07, 0.14, 1):
        ys = [
            v.co.y
            for v in mesh.data.vertices
            if (v.co.x - x) ** 2 + (v.co.z - z) ** 2 < r * r
        ]
        if ys:
            return (min(ys) + max(ys)) / 2


def points(mesh, name):
    out = {}
    for key, (x, z) in JOINTS[name].items():
        if x == 0:
            out[key] = Vector((0, depth(mesh, x, z), z))
        else:
            for side, s in (("L", 1), ("R", -1)):
                out[f"{key}.{side}"] = Vector((s * x, depth(mesh, s * x, z), z))
    # the middle line stays near the middle, whatever a cape or antlers do
    for key in ("chest", "neck", "head"):
        out[key].y = out["hips"].y + max(-0.08, min(0.08, out[key].y - out["hips"].y))
    return out


def armature(p, throws):
    data = bpy.data.armatures.new("Armature")
    arm = bpy.data.objects.new("Armature", data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")

    def bone(name, head, tail, parent=None, deform=True):
        b = data.edit_bones.new(name)
        b.head, b.tail = head, tail
        b.use_deform = deform
        if parent:
            b.parent = data.edit_bones[parent]

    bone("Root", Vector((0, 0, 0)), Vector((0, 0.15, 0)), deform=False)
    spine = (p["hips"] + p["chest"]) / 2
    bone("Hips", p["hips"], spine, "Root")
    bone("Spine", spine, p["chest"], "Hips")
    bone("Chest", p["chest"], p["neck"], "Spine")
    bone("Head", p["neck"], p["head"], "Chest")
    for s in ("L", "R"):
        bone(f"UpperArm.{s}", p[f"shoulder.{s}"], p[f"elbow.{s}"], "Chest")
        bone(f"LowerArm.{s}", p[f"elbow.{s}"], p[f"wrist.{s}"], f"UpperArm.{s}")
        bone(f"Hand.{s}", p[f"wrist.{s}"], p[f"hand.{s}"], f"LowerArm.{s}")
        bone(f"Thigh.{s}", p[f"thigh.{s}"], p[f"knee.{s}"], "Hips")
        bone(f"Shin.{s}", p[f"knee.{s}"], p[f"ankle.{s}"], f"Thigh.{s}")
        toe = p[f"ankle.{s}"] + Vector((0, -0.1, -0.04))
        bone(f"Foot.{s}", p[f"ankle.{s}"], toe, f"Shin.{s}")
    if throws:
        h = p["hand.R"]
        bone("Rock", h, h + Vector((0, 0, 0.05)), "Hand.R")
    bpy.ops.object.mode_set(mode="OBJECT")
    return arm


def outer_shell(o):
    """Keeps the largest piece: inner walls and floating scraps stop the heat solver."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    left, pieces = set(bm.verts), []
    while left:
        piece, edge = [], [left.pop()]
        while edge:
            v = edge.pop()
            piece.append(v)
            for e in v.link_edges:
                w = e.other_vert(v)
                if w in left:
                    left.remove(w)
                    edge.append(w)
        pieces.append(piece)
    keep = max(pieces, key=len)
    bmesh.ops.delete(
        bm, geom=[v for p in pieces if p is not keep for v in p], context="VERTS"
    )
    bm.to_mesh(o.data)
    bm.free()


def skin(mesh, arm):
    """Weights worked out on a watertight copy, then copied over."""
    proxy = mesh.copy()
    proxy.data = mesh.data.copy()
    bpy.context.collection.objects.link(proxy)
    remesh = proxy.modifiers.new("Remesh", "REMESH")
    remesh.mode = "VOXEL"
    remesh.voxel_size = 0.014
    bpy.ops.object.select_all(action="DESELECT")
    proxy.select_set(True)
    bpy.context.view_layer.objects.active = proxy
    bpy.ops.object.modifier_apply(modifier=remesh.name)
    outer_shell(proxy)
    # the solver gives up at this size, so it weighs both ten times as big
    big = arm.copy()
    big.data = arm.data.copy()
    bpy.context.collection.objects.link(big)
    big.data.transform(Matrix.Scale(10, 4))
    proxy.data.transform(Matrix.Scale(10, 4))
    big.select_set(True)
    bpy.context.view_layer.objects.active = big
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    weighed = sum(1 for v in proxy.data.vertices if v.groups)
    if weighed < 0.98 * len(proxy.data.vertices):
        raise RuntimeError(
            f"heat weighting reached {weighed}/{len(proxy.data.vertices)}"
        )
    proxy.parent = None
    proxy.modifiers.clear()
    proxy.data.transform(Matrix.Scale(0.1, 4))
    bpy.data.objects.remove(big)

    bpy.ops.object.select_all(action="DESELECT")
    mesh.select_set(True)
    bpy.context.view_layer.objects.active = mesh
    for g in proxy.vertex_groups:
        mesh.vertex_groups.new(name=g.name)
    move = mesh.modifiers.new("Weights", "DATA_TRANSFER")
    move.object = proxy
    move.use_vert_data = True
    move.data_types_verts = {"VGROUP_WEIGHTS"}
    move.vert_mapping = "POLYINTERP_NEAREST"
    bpy.ops.object.modifier_apply(modifier=move.name)
    bpy.data.objects.remove(proxy)
    bpy.ops.object.vertex_group_limit_total(group_select_mode="ALL", limit=4)
    bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    mesh.parent = arm
    mesh.modifiers.new("Armature", "ARMATURE").object = arm


def pod(arm, at):
    """The spore pod the thrower hurls, riding the Rock bone."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.085, location=at)
    o = bpy.context.object
    o.name = o.data.name = "Pod"
    bpy.ops.object.transform_apply(location=True)
    m = bpy.data.materials.new("Spore")
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.25, 0.55, 0.08, 1)
    b.inputs["Emission Color"].default_value = (0.35, 0.9, 0.1, 1)
    b.inputs["Emission Strength"].default_value = 1.2
    o.data.materials.append(m)
    o.vertex_groups.new(name="Rock").add(range(len(o.data.vertices)), 1, "REPLACE")
    o.parent = arm
    o.modifiers.new("Armature", "ARMATURE").object = arm


# --- animation ---------------------------------------------------------------
# A pose is {bone: (x, y, z) degrees about the armature's own axes}. Facing -Y:
# +x leans the trunk forward, swings a hanging limb back, bends a knee;
# -x raises an arm forward and up; +y lowers the left arm (-y the right).


def both(upper=(0, 0, 0), lower=(0, 0, 0), bone=("UpperArm", "LowerArm")):
    """The same move on both sides, mirrored across the body."""
    out = {}
    for b, (x, y, z) in zip(bone, (upper, lower)):
        out[f"{b}.L"] = (x, y, z)
        out[f"{b}.R"] = (x, -y, -z)
    return out


def arms(x=0, y=0, z=0, elbow=0):
    return both((x, y, z), (elbow, 0, 0))


def legs(thigh=0, shin=0, spread=0):
    out = both((thigh, -spread, 0), (shin, 0, 0), ("Thigh", "Shin"))
    out.update(both((-thigh - shin, 0, 0), (0, 0, 0), ("Foot", "Toe")))
    return out


def pose(*parts, **bones):
    out = {}
    for part in parts:
        out.update(part)
    for k, v in bones.items():
        out[k.replace("_", ".")] = v
    return out


def gait(t, swing, bend, arm, lean, hunch):
    """One stride (t 0..1): the left leg leads, the arms answer."""
    a = t * math.tau
    out = {
        "Spine": (lean, 0, 5 * math.sin(a)),
        "Chest": (hunch + 2 * math.cos(2 * a), 0, 6 * math.sin(a)),
        "Head": (-(lean + hunch) * 0.7, 0, -7 * math.sin(a)),
        "Hips": (0, 3 * math.sin(a), -5 * math.sin(a)),
    }
    for side, ph, y in (("L", 0, 1), ("R", math.pi, -1)):
        thigh = -swing * math.cos(a + ph)
        knee = bend * max(0, -math.sin(a + ph)) + 8
        out[f"Thigh.{side}"] = (thigh, 0, 0)
        out[f"Shin.{side}"] = (knee, 0, 0)
        out[f"Foot.{side}"] = (-(thigh + knee) * 0.8, 0, 0)
        out[f"UpperArm.{side}"] = (arm * math.cos(a + ph), 8 * y, 0)
        out[f"LowerArm.{side}"] = (-18 - arm * 0.4, 0, 0)
    return out


def clips(kind):
    """{clip: (frames, [(frame, pose, hips_forward, hips_lift)] or a function of t)}"""
    big = kind in ("mossback", "warden")
    walk = dict(swing=22 if big else 26, bend=38, arm=18, lean=5, hunch=6)
    run = dict(swing=38 if big else 46, bend=75, arm=40, lean=16, hunch=10)
    rest = pose(arms(elbow=-12), legs())

    def idle(t):
        b = math.sin(t * math.tau)
        return pose(
            arms(x=-2 * b, y=4 + 3 * b, elbow=-14 - 4 * b),
            legs(thigh=-4 - b, shin=8 + 2 * b),
            Spine=(3 + 1.5 * b, 0, 0),
            Chest=(2 + 2.5 * b, 0, 0),
            Head=(-3 - 2 * b, 0, 7 * math.sin(t * math.tau + 1)),
        )

    stagger = pose(
        arms(x=30, y=-20, elbow=-30),
        legs(thigh=-12, shin=30),
        Spine=(-18, 0, 8),
        Chest=(-16, 0, 10),
        Head=(-22, 0, -14),
    )
    lying = pose(
        arms(x=-15, y=-30, elbow=-20),
        legs(thigh=-10, shin=18, spread=8),
        Hips=(-88, 0, 0),
        Head=(14, 0, 8),
    )
    half = pose(
        arms(x=40, y=-25, elbow=-40),
        legs(thigh=-55, shin=70),
        Hips=(-45, 0, 0),
        Spine=(10, 0, 0),
    )
    sitting = pose(
        arms(x=30, y=-10, elbow=-20),
        legs(thigh=-95, shin=55, spread=10),
        Hips=(-25, 0, 0),
        Spine=(30, 0, 0),
    )
    crouch = pose(
        arms(x=25, y=-10, elbow=-35),
        legs(thigh=-55, shin=100),
        Spine=(22, 0, 0),
        Chest=(12, 0, 0),
        Head=(-22, 0, 0),
    )
    tuck = pose(
        arms(x=-70, y=-35, elbow=-45),
        legs(thigh=-70, shin=95, spread=6),
        Spine=(14, 0, 0),
        Head=(-10, 0, 0),
    )
    # claws: drawn back over the right shoulder, raked across
    cocked = pose(
        legs(thigh=-18, shin=34),
        Spine=(-6, 0, -18),
        Chest=(-8, 0, -24),
        Head=(4, 0, 30),
        UpperArm_R=(-135, -25, 0),
        LowerArm_R=(-65, 0, 0),
        UpperArm_L=(-45, -10, 0),
        LowerArm_L=(-40, 0, 0),
    )
    raked = pose(
        legs(thigh=-30, shin=50),
        Spine=(24, 0, 18),
        Chest=(14, 0, 26),
        Head=(-24, 0, -30),
        UpperArm_R=(-55, 25, 45),
        LowerArm_R=(-25, 0, 0),
        UpperArm_L=(25, 10, 0),
        LowerArm_L=(-30, 0, 0),
    )
    wound = pose(
        legs(thigh=-8, shin=18),
        Spine=(-12, 0, -22),
        Chest=(-14, 0, -28),
        Head=(14, 0, 36),
        UpperArm_R=(-165, -15, 0),
        LowerArm_R=(-70, 0, 0),
        UpperArm_L=(-75, 10, 0),
        LowerArm_L=(-20, 0, 0),
    )
    released = pose(
        legs(thigh=-25, shin=42),
        Spine=(22, 0, 14),
        Chest=(16, 0, 22),
        Head=(-24, 0, -24),
        UpperArm_R=(-75, 10, 15),
        LowerArm_R=(-8, 0, 0),
        UpperArm_L=(20, 5, 0),
        LowerArm_L=(-30, 0, 0),
    )
    raised = pose(
        arms(x=-165, y=8, elbow=-35),
        legs(thigh=-8, shin=16),
        Spine=(-14, 0, 0),
        Chest=(-18, 0, 0),
        Head=(16, 0, 0),
    )
    smashed = pose(
        arms(x=-55, y=14, elbow=-6),
        legs(thigh=-62, shin=105, spread=8),
        Spine=(42, 0, 0),
        Chest=(26, 0, 0),
        Head=(-46, 0, 0),
    )
    roaring = pose(
        arms(x=-20, y=-45, elbow=-55),
        legs(thigh=-20, shin=36, spread=10),
        Spine=(-12, 0, 0),
        Chest=(-20, 0, 0),
        Head=(-28, 0, 0),
    )

    def roar(t):
        k = min(1, t / 0.25, (1 - t) / 0.2)
        shake = math.sin(t * 90) * 4 * k
        out = {n: tuple(v * k for v in e) for n, e in roaring.items()}
        out["Head"] = (-28 * k, shake, shake)
        return out

    def charge(t):
        out = gait((t * 2) % 1, **run)
        out.update(arms(x=45, y=-18, elbow=-35))
        out["Spine"] = (30, 0, 0)
        out["Chest"] = (18, 0, 0)
        out["Head"] = (-18, 0, 0)
        return out

    return {
        "Idle": (60, idle),
        "WalkForward": (30, lambda t: gait(t, **walk)),
        "Run": (18, lambda t: gait(t, **run)),
        "Stagger": (27, [(0, rest), (6, stagger), (13, stagger), (27, rest)]),
        "LieDown": (30, [(0, rest), (5, stagger), (9, half), (14, lying), (30, lying)]),
        "GetUp": (39, [(0, lying), (12, sitting), (25, crouch), (39, rest)]),
        "Hit": (32, [(0, rest), (8, cocked), (13, raked), (19, raked), (32, rest)]),
        "Throw": (
            44,
            [
                (0, rest),
                (14, wound),
                (19, wound),
                (24, released),
                (30, released),
                (44, rest),
            ],
        ),
        "Slam": (
            48,
            [
                (0, rest),
                (16, raised),
                (24, raised),
                (28, smashed),
                (36, smashed),
                (48, rest),
            ],
        ),
        "Leap": (34, [(0, crouch), (8, tuck), (24, tuck), (34, crouch)]),
        "Roar": (45, roar),
        "Charge": (25, charge),
        "Death": (
            53,
            [(0, rest), (10, stagger), (22, half), (34, lying), (53, lying)],
        ),
    }


def at_frame(keys, f):
    for (a, p), (b, q) in zip(keys, keys[1:]):
        if a <= f <= b:
            k = (f - a) / (b - a)
            k = k * k * (3 - 2 * k)
            return {
                n: tuple(
                    u + (v - u) * k
                    for u, v in zip(p.get(n, (0, 0, 0)), q.get(n, (0, 0, 0)))
                )
                for n in {*p, *q}
            }
    return keys[-1][1]


def apply(arm, angles):
    for b in arm.pose.bones:
        rest = b.bone.matrix_local.to_quaternion()
        e = angles.get(b.name, (0, 0, 0))
        turn = Euler([math.radians(a) for a in e], "XYZ").to_quaternion()
        b.rotation_mode = "QUATERNION"
        b.rotation_quaternion = rest.inverted() @ turn @ rest
        b.location = (0, 0, 0)
        b.scale = (1, 1, 1)


def lowest(meshes):
    deps = bpy.context.evaluated_depsgraph_get()
    deps.update()
    low = math.inf
    for o in meshes:
        ev = o.evaluated_get(deps)
        me = ev.to_mesh()
        low = min(low, min(v.co.z for v in me.vertices))
        ev.to_mesh_clear()
    return low


def animate(arm, body, name):
    throws = "Rock" in arm.pose.bones
    arm.animation_data_create()
    hips = arm.pose.bones["Hips"]
    to_local = hips.bone.matrix_local.to_quaternion().inverted()
    last = {}
    for clip, (frames, source) in clips(name).items():
        if clip == "Throw" and not throws:
            continue
        action = bpy.data.actions.new(clip)
        arm.animation_data.action = action
        last.clear()
        for f in range(frames + 1):
            apply(
                arm,
                source(f / frames) if callable(source) else at_frame(source, f),
            )
            if throws:
                held = clip == "Throw" and 4 <= f < 24
                arm.pose.bones["Rock"].scale = (1, 1, 1) if held else (0, 0, 0)
            # whatever is lowest stands on the ground (a leap is in the air anyway)
            if clip != "Leap":
                hips.location = to_local @ Vector((0, 0, -lowest([body])))
            for b in arm.pose.bones:
                q = b.rotation_quaternion
                if b.name in last:
                    q.make_compatible(last[b.name])
                last[b.name] = Quaternion(q)
                b.keyframe_insert("rotation_quaternion", frame=f)
            hips.keyframe_insert("location", frame=f)
            if throws:
                arm.pose.bones["Rock"].keyframe_insert("scale", frame=f)
        track = arm.animation_data.nla_tracks.new()
        track.name = clip
        track.strips.new(clip, 0, action)
        track.mute = True
        arm.animation_data.action = None
    apply(arm, {})


def strides(p, name):
    """Model units covered by one cycle of each gait, for foe-profiles.ts."""
    leg = p["thigh.L"].z - p["ankle.L"].z + 0.03
    big = name in ("mossback", "warden")
    walk, run = (22, 38) if big else (26, 46)

    def four(deg):
        return round(4 * leg * math.sin(math.radians(deg)), 2)

    # a run also covers ground in the air
    return {"WalkForward": four(walk), "Run": round(four(run) * 1.3, 2)}


def views(mesh, p, name, folder):
    """Front and side pictures, a dot on each joint and a line every 0.1."""
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "TEXTURE"
    scene.display.shading.show_xray = False
    scene.render.resolution_x = scene.render.resolution_y = 900
    scene.render.film_transparent = True
    cam = bpy.data.cameras.new("cam")
    cam.type, cam.ortho_scale = "ORTHO", 1.2
    eye = bpy.data.objects.new("cam", cam)
    scene.collection.objects.link(eye)
    scene.camera = eye
    for side, loc, rot in (
        ("front", (0, -4, 0.5), (90, 0, 0)),
        ("side", (4, 0, 0.5), (90, 0, 90)),
    ):
        eye.location = loc
        eye.rotation_euler = [math.radians(a) for a in rot]
        scene.render.filepath = str(Path(folder) / f"{name}-{side}.png")
        bpy.ops.render.render(write_still=True)


def make(name, folder=None):
    reset()
    mesh = load(name)
    p = points(mesh, name)
    if folder:
        return views(mesh, p, name, folder)
    throws = name == "sporecap"
    arm = armature(p, throws)
    skin(mesh, arm)
    if throws:
        pod(arm, p["hand.R"])
    animate(arm, mesh, name)
    OUT.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(OUT / f"{name}.glb"),
        export_format="GLB",
        export_animation_mode="NLA_TRACKS",
        export_image_format="AUTO",
        export_yup=True,
        export_force_sampling=True,
        export_optimize_animation_size=True,
    )
    print(f"STRIDE {name} {strides(p, name)}", flush=True)


def main():
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    folder = None
    if args[:1] == ["--views"]:
        folder, args = args[1], args[2:]
    for name in args or JOINTS:
        make(name, folder)


main()
