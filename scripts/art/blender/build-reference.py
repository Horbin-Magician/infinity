"""Pack four locked reference planes and a separate copy of the actual game rig."""

import argparse
import json
import sys
from pathlib import Path

import bpy
from mathutils import Vector

if not bpy.app.background or "--" not in sys.argv:
    raise RuntimeError("Run through npm run model:build in a separate background process")
parser = argparse.ArgumentParser()
parser.add_argument("views", type=Path)
mode = parser.add_mutually_exclusive_group()
mode.add_argument("--game", type=Path)
mode.add_argument("--high", type=Path, action="append")
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
spec = args.views.resolve(strict=True)
plan = json.loads(spec.read_text(encoding="utf-8"))
height_m = plan["heightM"]
asset = plan["asset"]
if not asset.isascii() or not asset.replace("-", "").replace("_", "").isalnum():
    raise ValueError("Invalid asset ID")
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.length_unit = "METERS"
scene.unit_settings.scale_length = 1
scene.render.fps = 30
scene.frame_set(0)
scene.frame_start = 0
scene.frame_end = 108


def collection(title):
    c = bpy.data.collections.new(title)
    scene.collection.children.link(c)
    return c


refs = collection("01  四向参照  ·  正交可见")
high = collection("02  高模  ·  HIGH")
low = collection("03  布线与烘焙  ·  LOW")
gear = collection("04  独立配件  ·  PARTS")
angles = {
    "front": ("正面 · Front", (0, -1, 0)),
    "back": ("背面 · Back", (0, 1, 0)),
    "left": ("角色左侧 · Left", (1, 0, 0)),
    "right": ("角色右侧 · Right", (-1, 0, 0)),
}
for view in plan["views"]:
    title, direction = angles[view["direction"]]
    filename = view["file"]
    x, top, bottom = view["centerX"], view["topY"], view["soleY"]
    image = bpy.data.images.load(str(spec.parent / "images" / filename), check_existing=True)
    w, h = image.size
    if (w, h) != (view["width"], view["height"]):
        raise ValueError(f"Image could not be decoded: {filename}")
    image.pack()
    if not image.packed_file:
        raise ValueError(f"Missing packed image: {filename}")
    image.filepath = f"//images/{filename}"
    ob = bpy.data.objects.new(title, None)
    refs.objects.link(ob)
    ob.empty_display_type = "IMAGE"
    ob.data = image
    ob.rotation_mode = "QUATERNION"
    ob.rotation_quaternion = Vector(direction).to_track_quat("Z", "Y")
    ob.location = Vector(direction) * (-0.35 * height_m)
    ob.empty_display_size = height_m * max(h, w) / (bottom - top)
    ob.empty_image_offset = (-x / w, -(h - bottom) / h)
    ob.empty_image_depth = "BACK"
    ob.empty_image_side = "FRONT"
    ob.use_empty_image_alpha = True
    ob.color = (1.0, 1.0, 1.0, 0.84)
    ob.show_empty_image_orthographic = True
    ob.show_empty_image_perspective = False
    ob.show_empty_image_only_axis_aligned = True
    ob.hide_render = True
    ob.hide_select = True
    ob["source"] = view["original"]
    ob["source_sha256"] = view["sha256"]
    ob["nominal_height_m"] = height_m
notes = bpy.data.texts.new("先读我 · " + asset)
notes.write(f"""《无限》 {asset} · 四视图标尺
四张参考图已打包。小键盘 1 / Ctrl+1 切正背，3 / Ctrl+3 看角色左侧和右侧。
角色面对 Blender 的 −Y，站高以 {height_m} m 为参照，脚底落在 Z=0。
01 用于轮廓对照。02 导入高模，03 保留新拓扑，04 单独安排配件。
参考图不可选且不渲染。开启 X 光或线框以便比对体块。
工程由脚本重新生成，修改前先另存。生产流程见 docs/09-MODEL-PIPELINE.md。
批次 SHA-256  {plan["sha256"]}
""")


def viewport(rotation, ortho):
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type != "VIEW_3D":
                continue
            space = area.spaces.active
            rv = space.region_3d
            rv.view_location = (0, 0, height_m * 0.51)
            rv.view_distance = height_m * 1.2
            rv.view_rotation = rotation
            rv.view_perspective = "ORTHO" if ortho else "PERSP"
            space.clip_start = 0.01
            space.clip_end = 100.0
            space.shading.type = "SOLID"
            space.shading.color_type = "VERTEX"
            space.shading.light = "STUDIO"
            space.overlay.show_floor = False
            space.overlay.show_relationship_lines = False
            space.overlay.show_cursor = False
            space.overlay.show_axis_x = False
            space.overlay.show_axis_y = False
            space.overlay.show_axis_z = False
            space.overlay.show_ortho_grid = False
            space.overlay.show_bones = False
            space.shading.show_specular_highlight = False
            space.shading.show_cavity = False
            space.shading.show_object_outline = False


def activate(c):
    bpy.context.view_layer.update()
    layer = bpy.context.view_layer
    layer.active_layer_collection = layer.layer_collection.children[c.name]


def save(filename):
    result = bpy.ops.wm.save_as_mainfile(filepath=str(spec.parent / filename), compress=True)
    if "FINISHED" not in result:
        raise RuntimeError(f"Cannot save {filename}")


activate(high)
viewport(Vector((0, -1, 0)).to_track_quat("Z", "Y"), True)
save(f"{asset}-reference.blend")


def import_traveller(model):
    notes.write("""
05 包含三块游戏网格、37 个关节和 20 段动作。用实体 / 顶点色或材质预览看颜色。
选中骨架，在动作编辑器切换 Idle、Walk、Run 等动作。01 集合已隐藏，可手动开启。
装备、姿态修正与柔和分色在 Three.js 叠加。导入后索引可能重排，已清除阴影范围。
""")
    trial = collection("05  旅人游戏模型  ·  INK")
    activate(trial)
    bpy.ops.import_scene.gltf(
        filepath=str(model), import_shading="NORMALS", merge_vertices=True, disable_bone_shape=True
    )
    for ob in list(scene.objects):
        if ob.type not in {"ARMATURE", "MESH"}:
            continue
        for c in list(ob.users_collection):
            if c != trial:
                c.objects.unlink(ob)
        if trial not in ob.users_collection:
            trial.objects.link(ob)
        if ob.type == "ARMATURE":
            ob.data.display_type = "STICK"
            ob.show_in_front = False
        elif ob.type == "MESH":
            # Blender can reorder geometry when editing. Do not carry over the GLB shadow ranges.
            for data in (ob, ob.data):
                if "shadowIndexCount" in data:
                    del data["shadowIndexCount"]
            if ob.data.color_attributes:
                ob.data.color_attributes.active_color_index = 0
            print("MESH", ob.name, len(ob.data.polygons), list(ob.data.color_attributes.keys()))
    for a in bpy.data.actions:
        a.use_fake_user = True
    print("ACTIONS", list(bpy.data.actions.keys()))
    bpy.context.view_layer.layer_collection.children[refs.name].hide_viewport = True
    scene.frame_set(0)
    viewport(Vector((0.31, -0.94, 0.086)).to_track_quat("Z", "Y"), True)
    bpy.ops.object.select_all(action="DESELECT")
    scene.view_settings.view_transform = "Standard"
    # Read the saved file back before publishing the build report. This catches
    # unreferenced actions or packed sheets lost during serialization.
    save("traveller-game.blend")
    bpy.ops.wm.open_mainfile(filepath=str(spec.parent / "traveller-game.blend"), use_scripts=False)
    objects = bpy.context.scene.objects
    rigs = [o for o in objects if o.type == "ARMATURE"]
    meshes = [o for o in objects if o.type == "MESH"]
    images = [o for o in objects if o.type == "EMPTY" and o.empty_display_type == "IMAGE"]
    if len(rigs) != 1 or len(rigs[0].data.bones) != 37:
        raise ValueError("Expected one shared 37-joint rig")
    if len(meshes) != 3 or len(bpy.data.actions) != 20:
        raise ValueError("Expected 3 traveller meshes and 20 clips")
    if len(images) != 4 or not all(o.data.packed_file for o in images):
        raise ValueError("Expected four packed reference images")
    if not all(o.data.color_attributes and o.find_armature() == rigs[0] for o in meshes):
        raise ValueError("Lost vertex colours or rig bindings")
    result = {
        "version": bpy.app.version_string,
        "packedReferences": len(images),
        "skinnedMeshes": len(meshes),
        "joints": len(rigs[0].data.bones),
        "actions": len(bpy.data.actions),
    }
    (spec.parent / "blender.json").write_text(json.dumps(result), encoding="utf-8")


def import_comparison(files):
    """Parent imported roots to a uniform scale without changing the source meshes."""
    sources = json.loads((spec.parent / "incoming.json").read_text(encoding="utf-8"))
    notes.write("""
打开 02 集合，只显示 A 或 B。用实体单色看轮廓，用材质预览检查贴图。
外层空物体按网格包围盒等比缩放并对齐地面。发饰、底座或异常碎片可能影响高度。
先手动校正朝向、肩宽和足底，保留一份原件，再另存工作副本开始修形。
""")
    for file, source in zip(files, sources, strict=True):
        name = source["slot"] + " · " + source["file"]
        group = bpy.data.collections.new(name)
        high.children.link(group)
        before = set(scene.objects)
        bpy.ops.import_scene.gltf(
            filepath=str(file), import_shading="NORMALS", merge_vertices=False, disable_bone_shape=True
        )
        # Exclude out-of-scene helper meshes such as bone display shapes.
        objects = set(scene.objects) - before
        bpy.context.view_layer.update()
        points = [
            ob.matrix_world @ Vector(corner)
            for ob in objects
            if ob.type == "MESH"
            for corner in ob.bound_box
        ]
        if not points:
            raise ValueError(f"No mesh for {name}")
        lower = Vector([min(p[i] for p in points) for i in range(3)])
        upper = Vector([max(p[i] for p in points) for i in range(3)])
        if upper.z - lower.z <= 1e-6:
            raise ValueError(f"Zero model height for {name}")
        root = bpy.data.objects.new(name, None)
        group.objects.link(root)
        for ob in objects:
            for old in list(ob.users_collection):
                old.objects.unlink(ob)
            group.objects.link(ob)
            if ob.parent is None:
                ob.parent = root
        factor = height_m / (upper.z - lower.z)
        center = (lower + upper) * 0.5
        root.scale = (factor,) * 3
        root.location = -factor * Vector((center.x, center.y, lower.z))
        root["source_sha256"] = source["sha256"]
        root["source_height_m"] = upper.z - lower.z
        bpy.context.view_layer.update()
        group.hide_viewport = source["slot"] != "A"
        group.hide_render = source["slot"] != "A"
        notes.write(f"{name} · {source['sha256']}\n")
    bpy.ops.object.select_all(action="DESELECT")
    bpy.ops.file.pack_all()
    save(f"{asset}-comparison.blend")


if args.game:
    import_traveller(args.game.resolve(strict=True))
elif args.high:
    import_comparison(args.high)
