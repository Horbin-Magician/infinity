"""Cycles high to low transfer for an aligned opaque mesh pair, run in background only.
This never saves the input .blend or overwrites a previous bake. Use one job per part/UV set.
blender --disable-autoexec -b aligned.blend --python-exit-code 1 -P scripts/art/blender/bake-pair.py -- \
       --high Coat_HI --low Coat_LO --out ./coat-pass-a --size 2048 --ray 0.018 --extrude 0.004
"""

import argparse
import sys
from pathlib import Path

import bpy

parser = argparse.ArgumentParser()
parser.add_argument("--high", required=True, nargs="+")
parser.add_argument("--low", required=True)
parser.add_argument("--out", required=True)
parser.add_argument("--size", type=int, default=2048, choices=[128, 256, 512, 1024, 2048, 4096])
parser.add_argument("--ray", type=float, default=0.018)
parser.add_argument("--extrude", type=float, default=0.004)
parser.add_argument("--normal-only", action="store_true")
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])
if not bpy.app.background:
    raise RuntimeError("Use a separate Blender background process. No interactive editing.")
if not 0 <= args.extrude < args.ray:
    raise ValueError("Require 0 <= extrude < ray")
scene = bpy.context.scene
view = bpy.context.view_layer
out = Path(args.out).expanduser().resolve()


def mesh(name):
    ob = view.objects.get(name)
    if ob is None or ob.type != "MESH" or not ob.data.polygons:
        raise ValueError(f"Expected visible mesh {name!r} in current view layer")
    if not ob.visible_get() or ob.hide_render:
        raise ValueError(f"Unhide {name!r} in viewport and render first")
    return ob


lo = mesh(args.low)
hi = [mesh(n) for n in dict.fromkeys(args.high)]
if lo in hi:
    raise ValueError("Source must differ from target")
if not lo.data.uv_layers.active:
    raise ValueError("The low mesh needs a unique UV unwrap first")
if not any(uv.active_render for uv in lo.data.uv_layers):
    raise ValueError("No render UV on low mesh")


# Work only on copies of material datablocks. We do not change the input file.
def source_color(mat):
    if not mat or not mat.node_tree:
        raise ValueError("High mesh needs node materials or --normal-only")
    temp = mat.copy()
    nodes = temp.node_tree.nodes
    links = temp.node_tree.links
    output = next(n for n in nodes if n.type == "OUTPUT_MATERIAL" and n.is_active_output)
    shaders = output.inputs["Surface"].links
    if not shaders:
        raise ValueError("No surface for " + mat.name)
    shader = shaders[0].from_node
    if shader.type == "EMISSION":
        return temp
    if shader.type != "BSDF_PRINCIPLED":
        raise ValueError("High surface must be Principled BSDF or Emission: " + mat.name)
    col = shader.inputs["Base Color"]
    unlit = nodes.new("ShaderNodeEmission")
    if col.is_linked:
        links.new(col.links[0].from_socket, unlit.inputs["Color"])
    else:
        unlit.inputs["Color"].default_value = col.default_value
    links.new(unlit.outputs["Emission"], output.inputs["Surface"])
    return temp


if not args.normal_only and any(not ob.material_slots for ob in hi):
    raise ValueError("No high mesh material. Use --normal-only for clay sources.")
lo.data = lo.data.copy()
lo.data.materials.clear()
mat = bpy.data.materials.new("Transfer target")
if not mat.node_tree:
    mat.use_nodes = True
lo.data.materials.append(mat)
for f in lo.data.polygons:
    f.material_index = 0
nodes = mat.node_tree.nodes
target = nodes.new("ShaderNodeTexImage")
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 1
scene.render.bake.target = "IMAGE_TEXTURES"
bpy.ops.object.select_all(action="DESELECT")
for ob in hi + [lo]:
    ob.select_set(True)
view.objects.active = lo
if len(bpy.context.selected_objects) != len(hi) + 1:
    raise ValueError("Unlock object selection first")
out.mkdir(parents=True, exist_ok=False)


def bake(name, kind):
    image = bpy.data.images.new(name, args.size, args.size, alpha=False, float_buffer=False)
    image.colorspace_settings.name = "Non-Color" if kind == "NORMAL" else "sRGB"
    target.image = image
    for n in nodes:
        n.select = n == target
    nodes.active = target
    result = bpy.ops.object.bake(
        type=kind,
        use_selected_to_active=True,
        use_cage=False,
        max_ray_distance=args.ray,
        cage_extrusion=args.extrude,
        normal_space="TANGENT",
        normal_r="POS_X",
        normal_g="POS_Y",
        normal_b="POS_Z",
        margin=max(2, args.size // 128),
        margin_type="EXTEND",
        use_clear=True,
        uv_layer=lo.data.uv_layers.active.name,
    )
    if "FINISHED" not in result:
        raise RuntimeError("Bake failed")
    image.filepath_raw = str(out / (name + ".png"))
    image.file_format = "PNG"
    image.save()
    print(kind, image.filepath_raw)


bake("normal_opengl", "NORMAL")
if not args.normal_only:
    for ob in hi:
        for slot in ob.material_slots:
            original = slot.material
            slot.link = "OBJECT"
            slot.material = source_color(original)
    bake("base_color", "EMIT")
print("Baked", len(hi), "source(s) onto", lo.name, "at", args.size)
