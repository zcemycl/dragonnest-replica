"""Phone versions of the game's GLBs: fewer triangles
(Blender's Decimate) and smaller textures.

    blender -b --factory-startup -P scripts/low_poly.py -- <in dir> <out dir>

Writes <out>/<name>-low.glb for every <in>/<name>.glb.

Characters and the effects kit: only mesh data and images are replaced; nodes, skins and
animations are copied as they are, so clip and bone names hold. Meshes with shape keys
(faces) keep their triangles.

Props (still scenery, with scattered UVs that collapsing would smear): decimated without
them, unwrapped anew, and the original's textures baked across.
"""

import json
import struct
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np

# file name (start of) -> (triangles to aim for, largest texture side)
BUDGETS = [
    ("cleric", 18000, 512),
    ("archer01", 22000, 512),
    ("goblin", 2500, 512),
    ("pig", 4000, 512),
    ("ox", 5000, 512),
    ("thornling", 2500, 512),
    ("sporecap", 2500, 512),
    ("mossback", 4000, 512),
    ("warden", 5000, 512),
    ("prop-village-cottage", 12000, 1024),
    ("prop-village-ruin", 12000, 1024),
    ("prop-village-windmill", 12000, 1024),
    ("prop-village-chapel", 12000, 1024),
    ("prop-village-cobble", 100, 512),
    ("prop-village-", 2500, 512),
    ("prop-", 3000, 512),
    ("kit", 0.5, 256),  # a share, not a count
]
MIN_PART = 120  # parts this small are left alone

DTYPE = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}
WIDTH = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT2": 4, "MAT3": 9, "MAT4": 16}


def read_glb(path):
    data = path.read_bytes()
    n = struct.unpack_from("<I", data, 12)[0]
    js = json.loads(data[20 : 20 + n])
    at = 20 + n
    size = struct.unpack_from("<I", data, at)[0]
    return js, data[at + 8 : at + 8 + size]


def read_accessor(js, blob, i):
    a = js["accessors"][i]
    assert "sparse" not in a, "sparse accessor on a mesh to be reduced"
    v = js["bufferViews"][a["bufferView"]]
    dt = np.dtype(DTYPE[a["componentType"]])
    w, count = WIDTH[a["type"]], a["count"]
    start = v.get("byteOffset", 0) + a.get("byteOffset", 0)
    stride = v.get("byteStride") or dt.itemsize * w
    raw = np.frombuffer(blob, np.uint8, stride * (count - 1) + dt.itemsize * w, start)
    rows = np.lib.stride_tricks.as_strided(raw, (count, dt.itemsize * w), (stride, 1))
    out = np.ascontiguousarray(rows).view(dt).reshape(count, w)
    if a.get("normalized"):
        out = out.astype(np.float32) / np.iinfo(dt).max
    return out


def decimate(pos, faces, uvs, colors, joints, weights, ratio):
    """One primitive through Blender's collapse decimator.

    UVs, colours and weights follow.
    """
    # weld the seams the file split, so that collapsing cannot tear them open
    _, first, weld = np.unique(
        pos.round(5), axis=0, return_index=True, return_inverse=True
    )
    weld = weld.reshape(-1)
    tris = weld[faces]
    keep = (
        (tris[:, 0] != tris[:, 1])
        & (tris[:, 1] != tris[:, 2])
        & (tris[:, 2] != tris[:, 0])
    )
    faces, tris = faces[keep], tris[keep]

    mesh = bpy.data.meshes.new("part")
    mesh.from_pydata(pos[first].tolist(), [], tris.tolist())
    obj = bpy.data.objects.new("part", mesh)
    bpy.context.collection.objects.link(obj)
    corners = faces.reshape(-1)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.faces.ensure_lookup_table()
    uv_layers = [bm.loops.layers.uv.new(f"uv{i}") for i in range(len(uvs))]
    col_layer = bm.loops.layers.float_color.new("col") if colors is not None else None
    at = 0
    for face in bm.faces:
        for loop in face.loops:
            src = corners[at]
            for layer, uv in zip(uv_layers, uvs):
                loop[layer].uv = uv[src].tolist()
            if col_layer:
                loop[col_layer] = colors[src].tolist()
            at += 1
    assert at == len(corners), "Blender dropped a face"
    bm.to_mesh(mesh)
    bm.free()

    groups = {}
    if joints is not None:
        for v, src in enumerate(first):
            for j, w in zip(joints[src], weights[src]):
                if w <= 0:
                    continue
                g = groups.get(int(j)) or groups.setdefault(
                    int(j), obj.vertex_groups.new(name=str(int(j)))
                )
                g.add([v], float(w), "ADD")

    mod = obj.modifiers.new("decimate", "DECIMATE")
    mod.ratio = ratio
    mod.use_collapse_triangulate = True
    done = bpy.data.meshes.new_from_object(
        obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    )
    index = {g.index: int(g.name) for g in obj.vertex_groups}
    obj.modifiers.clear()
    obj.data = done
    done.shade_smooth()
    done.set_sharp_from_angle(angle=np.radians(55))

    done.calc_loop_triangles()
    normals = [n.vector for n in done.corner_normals]
    uv_data = [done.uv_layers[f"uv{i}"].uv for i in range(len(uvs))]
    col_data = done.attributes["col"].data if colors is not None else None
    seen, out_faces = {}, []
    out = {
        "pos": [],
        "normal": [],
        "uv": [[] for _ in uvs],
        "color": [],
        "joints": [],
        "weights": [],
    }
    for tri in done.loop_triangles:
        corner = []
        for vert, loop in zip(tri.vertices, tri.loops):
            n = tuple(round(c, 3) for c in normals[loop])
            uv = tuple(
                tuple(round(c, 5) for c in layer[loop].vector) for layer in uv_data
            )
            col = tuple(col_data[loop].color) if col_data is not None else ()
            key = (vert, n, uv, col)
            if key not in seen:
                seen[key] = len(out["pos"])
                out["pos"].append(tuple(done.vertices[vert].co))
                out["normal"].append(tuple(normals[loop]))
                for i, pair in enumerate(uv):
                    out["uv"][i].append(pair)
                if col:
                    out["color"].append(col)
                if joints is not None:
                    top = sorted(done.vertices[vert].groups, key=lambda g: -g.weight)[
                        :4
                    ]
                    total = sum(g.weight for g in top) or 1
                    j = [index[g.group] for g in top] + [0] * (4 - len(top))
                    w = [g.weight / total for g in top] + [0] * (4 - len(top))
                    out["joints"].append(j)
                    out["weights"].append(w if top else [1, 0, 0, 0])
            corner.append(seen[key])
        out_faces.append(corner)
    bpy.data.objects.remove(obj)
    for m in (mesh, done):
        bpy.data.meshes.remove(m)
    return out, out_faces


def shrink_image(data, mime, side, tmp):
    ext = mime.split("/")[1]
    src = tmp / f"in.{ext}"
    src.write_bytes(data)
    img = bpy.data.images.load(str(src))
    w, h = img.size
    if max(w, h) <= side:
        bpy.data.images.remove(img)
        return data, mime
    k = side / max(w, h)
    img.scale(max(1, round(w * k)), max(1, round(h * k)))
    out = tmp / "out.webp"
    img.file_format = "WEBP"
    img.save(filepath=str(out), quality=85)
    bpy.data.images.remove(img)
    small = out.read_bytes()
    return (small, "image/webp") if len(small) < len(data) else (data, mime)


def budget(name):
    for start, tris, side in BUDGETS:
        if name.startswith(start):
            return tris, side
    return None


def reduce(src, dst, tris_goal, side, tmp):
    js, blob = read_glb(src)
    meshes = js.get("meshes", [])
    prims = [p for m in meshes for p in m["primitives"] if p.get("mode", 4) == 4]

    def count(p):
        return (
            js["accessors"][p.get("indices", p["attributes"]["POSITION"])]["count"] // 3
        )

    before = sum(map(count, prims))
    fixed = sum(count(p) for p in prims if "targets" in p or count(p) <= MIN_PART)
    if tris_goal <= 1:
        ratio = tris_goal
    else:
        ratio = min(1.0, max(0.04, (tris_goal - fixed) / max(1, before - fixed)))

    extra = []  # new data: accessor index -> bytes

    def add(array, kind, component, target=None, bounds=False, normalized=False):
        acc = {"componentType": component, "count": len(array), "type": kind}
        if bounds:
            acc["min"], acc["max"] = array.min(0).tolist(), array.max(0).tolist()
        if normalized:
            acc["normalized"] = True
        js["accessors"].append(acc)
        extra.append((len(js["accessors"]) - 1, array.tobytes(), target))
        return len(js["accessors"]) - 1

    after = 0
    for p in prims:
        if "targets" in p or count(p) <= MIN_PART or ratio >= 0.999:
            after += count(p)
            continue
        at = p["attributes"]

        def get(n):
            return read_accessor(js, blob, at[n]) if n in at else None

        pos = get("POSITION").astype(np.float64)
        index = (
            read_accessor(js, blob, p["indices"]).reshape(-1)
            if "indices" in p
            else np.arange(len(pos))
        )
        uvs = []
        while f"TEXCOORD_{len(uvs)}" in at:
            uvs.append(get(f"TEXCOORD_{len(uvs)}"))
        colors = get("COLOR_0")
        if colors is not None and colors.shape[1] == 3:
            colors = np.hstack([colors, np.ones((len(colors), 1))])
        joints = get("JOINTS_0")
        weights = get("WEIGHTS_0")
        out, faces = decimate(
            pos,
            index.astype(np.int64).reshape(-1, 3),
            uvs,
            colors,
            joints,
            weights,
            ratio,
        )
        after += len(faces)

        def f32(x):
            return np.asarray(x, "<f4")

        new = {
            "POSITION": add(f32(out["pos"]), "VEC3", 5126, 34962, bounds=True),
            "NORMAL": add(f32(out["normal"]), "VEC3", 5126, 34962),
        }
        for i, uv in enumerate(out["uv"]):
            new[f"TEXCOORD_{i}"] = add(f32(uv), "VEC2", 5126, 34962)
        if colors is not None:
            new["COLOR_0"] = add(f32(out["color"]), "VEC4", 5126, 34962)
        if joints is not None:
            new["JOINTS_0"] = add(np.asarray(out["joints"], "<u2"), "VEC4", 5123, 34962)
            new["WEIGHTS_0"] = add(f32(out["weights"]), "VEC4", 5126, 34962)
        p["attributes"] = new
        p["indices"] = add(np.asarray(faces, "<u4").reshape(-1), "SCALAR", 5125, 34963)

    images = {}
    for i, img in enumerate(js.get("images", [])):
        v = js["bufferViews"][img["bufferView"]]
        start = v.get("byteOffset", 0)
        data, img["mimeType"] = shrink_image(
            blob[start : start + v["byteLength"]], img["mimeType"], side, tmp
        )
        images[img["bufferView"]] = data
        if img["mimeType"] == "image/webp":
            for tex in js.get("textures", []):
                if tex.get("source") == i:
                    del tex["source"]
                    tex["extensions"] = {"EXT_texture_webp": {"source": i}}
            used = js.setdefault("extensionsUsed", [])
            if "EXT_texture_webp" not in used:
                used.append("EXT_texture_webp")

    write_glb(js, blob, extra, images, dst)
    return before, after


def write_glb(js, blob, extra, images, dst):
    """Rebuild the file from what is still referred to."""
    live = set()
    for m in js.get("meshes", []):
        for p in m["primitives"]:
            live.update(p["attributes"].values())
            live.add(p.get("indices"))
            for t in p.get("targets", []):
                live.update(t.values())
    live.update(s.get("inverseBindMatrices") for s in js.get("skins", []))
    for a in js.get("animations", []):
        for s in a["samplers"]:
            live.update((s["input"], s["output"]))
    live.discard(None)

    old_views, views, buf = js["bufferViews"], [], bytearray()
    moved = {}

    def put(data, view):
        buf.extend(b"\0" * (-len(buf) % 4))
        view = {**view, "buffer": 0, "byteOffset": len(buf), "byteLength": len(data)}
        buf.extend(data)
        views.append(view)
        return len(views) - 1

    def move(i):
        if i not in moved:
            v = old_views[i]
            start = v.get("byteOffset", 0)
            moved[i] = put(images.get(i, blob[start : start + v["byteLength"]]), v)
        return moved[i]

    new = {i: (data, target) for i, data, target in extra}
    remap, accessors = {}, []
    for i in sorted(live):
        a = js["accessors"][i]
        if i in new:
            data, target = new[i]
            a["bufferView"] = put(data, {"target": target} if target else {})
        else:
            if "bufferView" in a:
                a["bufferView"] = move(a["bufferView"])
            if "sparse" in a:
                for part in ("indices", "values"):
                    a["sparse"][part]["bufferView"] = move(
                        a["sparse"][part]["bufferView"]
                    )
        remap[i] = len(accessors)
        accessors.append(a)
    for img in js.get("images", []):
        img["bufferView"] = move(img["bufferView"])

    for m in js.get("meshes", []):
        for p in m["primitives"]:
            p["attributes"] = {k: remap[v] for k, v in p["attributes"].items()}
            if "indices" in p:
                p["indices"] = remap[p["indices"]]
            if "targets" in p:
                p["targets"] = [
                    {k: remap[v] for k, v in t.items()} for t in p["targets"]
                ]
    for s in js.get("skins", []):
        if "inverseBindMatrices" in s:
            s["inverseBindMatrices"] = remap[s["inverseBindMatrices"]]
    for a in js.get("animations", []):
        for s in a["samplers"]:
            s["input"], s["output"] = remap[s["input"]], remap[s["output"]]

    js["accessors"], js["bufferViews"] = accessors, views
    buf.extend(b"\0" * (-len(buf) % 4))
    js["buffers"] = [{"byteLength": len(buf)}]
    text = json.dumps(js, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    total = 12 + 8 + len(text) + 8 + len(buf)
    dst.write_bytes(
        struct.pack("<4sII", b"glTF", 2, total)
        + struct.pack("<I4s", len(text), b"JSON")
        + text
        + struct.pack("<I4s", len(buf), b"BIN\0")
        + bytes(buf)
    )


def activate(obj, *also):
    bpy.ops.object.select_all(action="DESELECT")
    for o in (obj, *also):
        o.select_set(True)
    bpy.context.view_layer.objects.active = obj


def weld(obj, share):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=share * max(obj.dimensions))
    bm.to_mesh(obj.data)
    bm.free()


def triangles(obj):
    obj.data.calc_loop_triangles()
    return len(obj.data.loop_triangles)


def bake_prop(src, dst, goal, side):
    """A still prop: a low copy with its own UVs.

    The original's colour and roughness baked on.
    """
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(src))
    high = next(o for o in bpy.context.scene.objects if o.type == "MESH")
    before = triangles(high)

    low = high.copy()
    low.data = high.data.copy()
    bpy.context.scene.collection.objects.link(low)
    while low.data.uv_layers:
        low.data.uv_layers.remove(low.data.uv_layers[0])
    low.data.materials.clear()
    activate(low)
    bpy.ops.mesh.customdata_custom_splitnormals_clear()
    # weld wider until the many loose shells let the triangles come down
    for share in (0.0001, 0.004, 0.008):
        weld(low, share)
        mod = low.modifiers.new("decimate", "DECIMATE")
        mod.ratio = min(1.0, goal / triangles(low))
        mod.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=mod.name)
        if triangles(low) <= goal * 1.4:
            break
    low.data.shade_smooth()
    low.data.set_sharp_from_angle(angle=np.radians(50))
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=np.radians(66), island_margin=0.004)
    bpy.ops.object.mode_set(mode="OBJECT")

    # the original's two maps, to be shown as plain light so that only they are baked
    tree = high.data.materials[0].node_tree
    shader = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")

    def source(socket):
        node = shader.inputs[socket]
        while node.is_linked:
            node = node.links[0].from_node
            if node.type == "TEX_IMAGE":
                return node
            node = next(i for i in node.inputs if i.is_linked)
        return None

    maps = {"color": source("Base Color"), "orm": source("Roughness")}
    out = next(n for n in tree.nodes if n.type == "OUTPUT_MATERIAL")
    emit = tree.nodes.new("ShaderNodeEmission")
    tree.links.new(emit.outputs[0], out.inputs["Surface"])

    material = bpy.data.materials.new("low")
    material.use_nodes = True
    material.use_backface_culling = True
    low.data.materials.append(material)
    nodes, links = material.node_tree.nodes, material.node_tree.links

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 4
    reach = max(high.dimensions)
    baked = {}
    for name, node in maps.items():
        if not node:
            continue
        image = bpy.data.images.new(name, side, side, alpha=False)
        if name != "color":
            image.colorspace_settings.name = "Non-Color"
        target = nodes.new("ShaderNodeTexImage")
        target.image = image
        nodes.active = target
        tree.links.new(node.outputs["Color"], emit.inputs["Color"])
        activate(low, high)
        bpy.ops.object.bake(
            type="EMIT",
            use_selected_to_active=True,
            cage_extrusion=0.03 * reach,
            max_ray_distance=0.12 * reach,
            margin=8,
        )
        image.pack()
        baked[name] = target

    bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    links.new(baked["color"].outputs["Color"], bsdf.inputs["Base Color"])
    if "orm" in baked:
        split = nodes.new("ShaderNodeSeparateColor")
        links.new(baked["orm"].outputs["Color"], split.inputs["Color"])
        links.new(split.outputs["Green"], bsdf.inputs["Roughness"])
        links.new(split.outputs["Blue"], bsdf.inputs["Metallic"])
    else:
        bsdf.inputs["Roughness"].default_value = 1

    after = triangles(low)
    activate(low)
    bpy.ops.export_scene.gltf(
        filepath=str(dst),
        export_format="GLB",
        use_selection=True,
        export_image_format="WEBP",
        export_image_quality=85,
        export_animations=False,
    )
    return before, after


def main():
    source, target = (Path(p) for p in sys.argv[sys.argv.index("--") + 1 :])
    target.mkdir(parents=True, exist_ok=True)
    tmp = Path(bpy.app.tempdir)
    for src in sorted(source.glob("*.glb")):
        name = src.stem
        found = budget(name)
        if name.endswith("-low") or not found:
            continue
        dst = target / f"{name}-low.glb"
        if name.startswith("prop-") and name != "prop-village-cobble":
            before, after = bake_prop(src, dst, *found)
        else:
            before, after = reduce(src, dst, *found, tmp)
        print(
            f"LOW {name}: {before} -> {after} triangles, "
            f"{src.stat().st_size // 1024} -> {dst.stat().st_size // 1024} KB",
            flush=True,
        )


main()
