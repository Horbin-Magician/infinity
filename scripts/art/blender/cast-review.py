"""Offline orthographic review of the actual GLB, with no image processing."""

import argparse
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

if not bpy.app.background or "--" not in sys.argv:
    raise RuntimeError("Background Blender is required")

parser = argparse.ArgumentParser()
parser.add_argument("models", type=Path, nargs="+")
parser.add_argument("--quick", action="store_true")
parser.add_argument("--size", type=int, default=1024)
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])


def diffuse_preview(mesh):
    # A simple studio wash for checking volume, normals and baked pigment.
    # Shader changes are made AFTER saving the editable rig.
    mat = mesh.data.materials[0]
    nt = mat.node_tree
    nt.nodes.clear()

    def new(kind):
        return nt.nodes.new("ShaderNode" + kind)

    link = nt.links.new
    color = new("VertexColor")
    color.layer_name = mesh.data.color_attributes[0].name
    geometry = new("NewGeometry")
    dot = new("VectorMath")
    dot.operation = "DOT_PRODUCT"
    dot.inputs[1].default_value = Vector((-0.37, -0.75, 0.58)).normalized()
    link(geometry.outputs["Normal"], dot.inputs[0])
    wrap = new("Math")
    wrap.operation = "MULTIPLY_ADD"
    wrap.inputs[1].default_value = 0.5
    wrap.inputs[2].default_value = 0.5
    link(dot.outputs["Value"], wrap.inputs[0])
    ramp = new("ValToRGB")
    steps = ramp.color_ramp
    steps.interpolation = "EASE"
    steps.elements[0].color = (0.28, 0.31, 0.42, 1)
    steps.elements[1].color = (1.46, 1.29, 1.1, 1)
    for v, pigment in [
        (0.32, (0.45, 0.51, 0.63, 1)),
        (0.50, (0.58, 0.62, 0.76, 1)),
        (0.65, (0.96, 0.98, 0.99, 1)),
        (0.84, (1.14, 1.11, 1.06, 1)),
    ]:
        steps.elements.new(v).color = pigment
    link(wrap.outputs[0], ramp.inputs[0])
    paint = new("MixRGB")
    paint.blend_type = "MULTIPLY"
    paint.inputs[0].default_value = 1
    link(color.outputs[0], paint.inputs[1])
    link(ramp.outputs[0], paint.inputs[2])
    emitter = new("Emission")
    link(paint.outputs[0], emitter.inputs[0])
    link(emitter.outputs[0], new("OutputMaterial").inputs["Surface"])


def generate(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.render.fps = 30
    scene.frame_start = 0
    scene.frame_end = 90
    scene.frame_set(0)
    scene.view_settings.view_transform = "Standard"
    # Keep the GLB's split vertices, including coincident ornament seams.
    # Merging them changes the vertex count on the conductor's uniform.
    bpy.ops.import_scene.gltf(
        filepath=str(path), import_shading="NORMALS", merge_vertices=False, disable_bone_shape=True
    )
    [rig] = [o for o in scene.objects if o.type == "ARMATURE"]
    [mesh] = [o for o in scene.objects if o.type == "MESH"]
    # A later manual export can change triangle order. Never transfer stale
    # draw ranges from the packed runtime mesh into the editable project.
    for ob in (mesh, mesh.data):
        for prop in ("shadowIndexCount", "fieldIndexCount"):
            if prop in ob:
                del ob[prop]
    for action in bpy.data.actions:
        action.use_fake_user = True
    mesh.data.color_attributes.active_color_index = 0
    rig.data.display_type = "STICK"
    size = args.size
    out = path.parent / path.stem
    out.mkdir(exist_ok=True)
    # The imported bounding box already includes the first animation pose.
    # Measure the exact rest vertices used for the four orthographic plates.
    extents = [mesh.matrix_world @ v.co for v in mesh.data.vertices]
    top = max(v.z for v in extents)
    bottom = min(v.z for v in extents)
    height = top - bottom
    middle = (top + bottom) / 2
    width = max(abs(co) for v in extents for co in (v.x, v.y)) * 2
    scale = max(width, height) * 1.10
    if not args.quick:
        for screen in bpy.data.screens:
            for area in screen.areas:
                if area.type != "VIEW_3D":
                    continue
                space = area.spaces.active
                view = space.region_3d
                view.view_location = (0, 0, middle)
                view.view_distance = scale * 1.22
                view.view_rotation = Vector((0.28, -0.94, 0.1)).to_track_quat("Z", "Y")
                view.view_perspective = "ORTHO"
                space.shading.type = "SOLID"
                space.shading.color_type = "VERTEX"
                space.shading.show_specular_highlight = False
                space.overlay.show_overlays = False
        bpy.ops.object.select_all(action="DESELECT")
        bpy.ops.wm.save_as_mainfile(filepath=str(out / "rig.blend"), compress=True)
        # Catch missing actions, broken skin links and stripped colour sets
        # before the local review package replaces the last successful one.
        bpy.ops.wm.open_mainfile(filepath=str(out / "rig.blend"), use_scripts=False)
        scene = bpy.context.scene
        [rig] = [o for o in scene.objects if o.type == "ARMATURE"]
        [mesh] = [o for o in scene.objects if o.type == "MESH"]
        if not mesh.data.color_attributes or mesh.find_armature() != rig:
            raise ValueError("Lost vertex colours or armature in " + path.name)
        report = {
            "version": bpy.app.version_string,
            "actions": len(bpy.data.actions),
            "joints": len(rig.data.bones),
            "vertices": len(mesh.data.vertices),
            "triangles": len(mesh.data.loop_triangles),
            "restHeightM": height,
        }
        (out / "blender.json").write_text(json.dumps(report, indent=2) + "\n")
    rig.data.pose_position = "REST"
    bpy.context.view_layer.update()
    diffuse_preview(mesh)
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 2 if args.quick else 5
    scene.cycles.max_bounces = 0
    scene.cycles.use_denoising = False
    scene.world = bpy.data.worlds.new("Parchment")
    if not scene.world.node_tree:
        scene.world.use_nodes = True
    scene.world.node_tree.nodes.get("Background").inputs["Color"].default_value = (0.87, 0.82, 0.716, 1)
    scene.render.resolution_x = size
    scene.render.resolution_y = size
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.compression = 20
    camera = bpy.data.objects.new("Studio", bpy.data.cameras.new("Lens"))
    scene.collection.objects.link(camera)
    scene.camera = camera
    camera.data.type = "ORTHO"

    def render(filename, direction, span):
        camera.data.ortho_scale = span
        camera.location = Vector(direction) * 6 + Vector((0, 0, middle))
        camera.rotation_euler = Vector(direction).to_track_quat("Z", "Y").to_euler()
        scene.render.filepath = str(out / filename)
        bpy.ops.render.render(write_still=True)

    if not args.quick:
        sheet = {"asset": path.stem, "heightM": height, "views": {}}
        for name, dir in {
            "front": (0, -1, 0),
            "left": (1, 0, 0),
            "back": (0, 1, 0),
            "right": (-1, 0, 0),
        }.items():
            filename = name + ".png"
            render(filename, dir, scale)
            sheet["views"][name] = {
                "file": filename,
                "centerX": size / 2,
                "topY": (1 - height / scale) * size / 2,
                "soleY": (1 + height / scale) * size / 2,
            }
        (out / "turnaround.json").write_text(json.dumps(sheet, indent=2) + "\n")
    # Three poses in one camera, all lit identically. The originals remain
    # editable and skinned in rig.blend. The duplicates exist for one render.
    mat = mesh.matrix_world.copy()
    for i, angle in [(-1, 0), (0, math.radians(42)), (1, math.pi)]:
        body = bpy.data.objects.new("Study", mesh.data)
        scene.collection.objects.link(body)
        body.matrix_world = mat
        body.rotation_euler.z += angle
        body.location.x += i * width * 1.06
    mesh.hide_render = True
    scene.render.resolution_x = round(size * width * 3.23 / scale)
    render("study.png", (0, -1, 0.054), width * 3.23)


for p in args.models:
    generate(p.resolve(strict=True))
