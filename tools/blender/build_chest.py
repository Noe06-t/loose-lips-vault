"""
Builds the LOOSE LIPS vault chest as a stylized sci-fi hard-surface model
and exports it to chest.glb, using the game's exact color palette
(src/client/index.css @theme) instead of gemstones: the "jewel" spots are
flat emissive panels (halos), not gem shapes.

How to run:
  1. Open Blender (4.0 or newer; download at blender.org, it is a desktop
     app, not a website).
  2. Go to the "Scripting" tab.
  3. Open this file (or paste its contents) and click "Run Script".
  4. The model is exported straight to OUTPUT_PATH below, which already
     points inside this project's public/models/ folder.

Running headless instead (no UI) works the same way:
  blender --background --python tools/blender/build_chest.py

This script clears the whole scene first, so run it in a throwaway/blank
.blend file, not one with other work in it.

Produces four named objects, each centered at its own local origin so the
game's existing Three.js code (src/client/three/Chest.tsx) can position and
animate them with the exact same offsets it used for the old hand-coded
box primitives:
  - ChestBody        the lower body, feet, handles and front frame
  - ChestGlowFront    the front halo panel (no gem, just light)
  - ChestLid          the hinged lid and its trim
  - ChestGlowLidTop   the lid's top halo strip
"""

import math
import os

import bpy

OUTPUT_PATH = "C:/Users/HP/Desktop/ProjectsByMe/loose-lips-vault/public/models/chest.glb"

# --- palette, copied from src/client/index.css @theme ---
COLOR_BG = "#1C0730"
COLOR_SURFACE = "#3E0B5E"
COLOR_ACCENT = "#AF95E2"
COLOR_HIGHLIGHT = "#FACC15"


def srgb_to_linear(value):
    if value <= 0.04045:
        return value / 12.92
    return ((value + 0.055) / 1.055) ** 2.4


def hex_to_rgba(hex_color, alpha=1.0):
    hex_color = hex_color.lstrip("#")
    r = int(hex_color[0:2], 16) / 255
    g = int(hex_color[2:4], 16) / 255
    b = int(hex_color[4:6], 16) / 255
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b), alpha)


def set_bsdf_input(bsdf, names, value):
    for name in names:
        if name in bsdf.inputs:
            bsdf.inputs[name].default_value = value
            return


def get_principled_bsdf(material):
    # Looked up by node type, not by its default name "Principled BSDF":
    # that name is localized when Blender's UI language isn't English (with
    # "Translate New Data" on), which made a plain nodes.get(...) return None.
    for node in material.node_tree.nodes:
        if node.type == 'BSDF_PRINCIPLED':
            return node
    raise RuntimeError(f'No Principled BSDF node found in material "{material.name}"')


def make_material(name, base_hex, metallic, roughness, emission_hex=None, emission_strength=0.0):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    bsdf = get_principled_bsdf(material)
    set_bsdf_input(bsdf, ["Base Color"], hex_to_rgba(base_hex))
    set_bsdf_input(bsdf, ["Metallic"], metallic)
    set_bsdf_input(bsdf, ["Roughness"], roughness)
    if emission_hex is not None:
        set_bsdf_input(bsdf, ["Emission Color", "Emission"], hex_to_rgba(emission_hex))
        set_bsdf_input(bsdf, ["Emission Strength"], emission_strength)
    return material


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for block in list(bpy.data.meshes):
        if block.users == 0:
            bpy.data.meshes.remove(block)
    for block in list(bpy.data.materials):
        if block.users == 0:
            bpy.data.materials.remove(block)


def add_box(name, size, location, material):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(material)
    return obj


def bevel_and_flatten(obj, width=0.006, segments=2):
    modifier = obj.modifiers.new("Bevel", "BEVEL")
    modifier.width = width
    modifier.segments = segments
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    bpy.ops.object.shade_flat()


def reorient_to_blender_up(obj):
    """
    Every size/location above was authored with Y as "up" and Z as "front",
    to match this game's existing Three.js coordinates (Chest.tsx) directly.
    Blender's own viewport is Z-up, which is why the raw shapes looked
    tipped over on their side before this ran. Rotating +90 degrees around
    X here makes the object sit upright in Blender's own view, and the
    glTF exporter's standard Y-up conversion then converts it right back to
    the original Y-up numbers on export, so three.js ends up seeing exactly
    the positions this script's numbers describe.
    """
    obj.rotation_euler[0] += math.radians(90)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)


def join(objects, name):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    joined = bpy.context.active_object
    joined.name = name
    return joined


clear_scene()

mat_body = make_material("ChestBodyMaterial", COLOR_BG, metallic=0.4, roughness=0.55)
mat_trim = make_material("ChestTrimMaterial", COLOR_ACCENT, metallic=0.75, roughness=0.3)
mat_glow = make_material(
    "ChestGlowMaterial",
    COLOR_SURFACE,
    metallic=0.1,
    roughness=0.4,
    emission_hex=COLOR_HIGHLIGHT,
    emission_strength=5.0,
)

# ----- body: a 1.2 x 0.55 x 0.7 box (matches the old hand-coded geometry),
# with feet, side handles and a front frame merged in. Offset down on the Y
# axis to match the old code's body mesh position ([0, -0.1, 0]) exactly, so
# the game's Chest.tsx can place this whole merged object with no further
# position prop, keeping every sibling (halo, pips, lid hinge) at its old
# untouched coordinates. -----
BODY_Y_OFFSET = -0.1

body_parts = [add_box("body_main", (1.2, 0.55, 0.7), (0, BODY_Y_OFFSET, 0), mat_body)]

foot_positions = [
    (-0.5, BODY_Y_OFFSET - 0.335, 0.27),
    (0.5, BODY_Y_OFFSET - 0.335, 0.27),
    (-0.5, BODY_Y_OFFSET - 0.335, -0.27),
    (0.5, BODY_Y_OFFSET - 0.335, -0.27),
]
for index, location in enumerate(foot_positions):
    body_parts.append(add_box(f"foot_{index}", (0.1, 0.12, 0.12), location, mat_trim))

handle_positions = [(-0.64, BODY_Y_OFFSET + 0.05, 0), (0.64, BODY_Y_OFFSET + 0.05, 0)]
for index, location in enumerate(handle_positions):
    body_parts.append(add_box(f"handle_{index}", (0.08, 0.2, 0.4), location, mat_trim))

frame_parts = [
    ("frame_top", (0.9, 0.04, 0.02), (0, BODY_Y_OFFSET + 0.21, 0.36)),
    ("frame_bottom", (0.9, 0.04, 0.02), (0, BODY_Y_OFFSET - 0.21, 0.36)),
    ("frame_left", (0.04, 0.46, 0.02), (-0.46, BODY_Y_OFFSET, 0.36)),
    ("frame_right", (0.04, 0.46, 0.02), (0.46, BODY_Y_OFFSET, 0.36)),
]
for name, size, location in frame_parts:
    body_parts.append(add_box(name, size, location, mat_trim))

chest_body = join(body_parts, "ChestBody")
bevel_and_flatten(chest_body)

# The front halo: a flat glowing panel instead of a gem, kept as its own
# object (not merged into the body) so the game can recolor it at runtime.
glow_front = add_box("ChestGlowFront", (0.32, 0.16, 0.02), (0, 0, 0), mat_glow)

# ----- lid: a 1.22 x 0.3 x 0.72 box (matches the old hand-coded geometry),
# with a front trim strap and corner guards merged in -----
lid_parts = [add_box("lid_main", (1.22, 0.3, 0.72), (0, 0, 0), mat_body)]

lid_parts.append(add_box("lid_trim_front", (1.24, 0.08, 0.02), (0, -0.08, 0.37), mat_trim))
for index, x in enumerate((-0.59, 0.59)):
    lid_parts.append(add_box(f"lid_trim_corner_{index}", (0.04, 0.26, 0.02), (x, 0.02, 0.37), mat_trim))

chest_lid = join(lid_parts, "ChestLid")
bevel_and_flatten(chest_lid)

# The lid's halo: a flat glowing strip instead of a gem, on its own object.
glow_lid_top = add_box("ChestGlowLidTop", (0.5, 0.05, 0.02), (0, 0, 0), mat_glow)

for part in (chest_body, glow_front, chest_lid, glow_lid_top):
    reorient_to_blender_up(part)

os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=OUTPUT_PATH,
    export_format="GLB",
    export_apply=True,
    export_yup=True,
    export_materials="EXPORT",
)

print(f"Exported chest to {OUTPUT_PATH}")
