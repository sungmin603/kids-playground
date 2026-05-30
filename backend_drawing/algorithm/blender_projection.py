#!/usr/bin/env python3
"""Blender background renderer for GLB/GLTF projection quality validation.

Run through Blender:
    blender --background --python backend_drawing/algorithm/blender_projection.py -- --model-path model.gltf --axis top
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

import bpy
from mathutils import Matrix, Vector


AXIS_CAMERA = {
    "front": {
        "direction": Vector((0.0, 0.0, 1.0)),
        "local_x": Vector((1.0, 0.0, 0.0)),
        "local_y": Vector((0.0, 1.0, 0.0)),
        "mirror_x": False,
    },
    "side": {
        "direction": Vector((1.0, 0.0, 0.0)),
        "local_x": Vector((0.0, 0.0, -1.0)),
        "local_y": Vector((0.0, 1.0, 0.0)),
        "mirror_x": True,
    },
    "top": {
        "direction": Vector((0.0, 1.0, 0.0)),
        "local_x": Vector((-1.0, 0.0, 0.0)),
        "local_y": Vector((0.0, 0.0, 1.0)),
        "mirror_x": True,
    },
}

BLENDER_TO_GLTF_AXIS = Matrix(
    (
        (1.0, 0.0, 0.0, 0.0),
        (0.0, 0.0, 1.0, 0.0),
        (0.0, -1.0, 0.0, 0.0),
        (0.0, 0.0, 0.0, 1.0),
    )
)

AXIS_PROJECT_DIMS = {
    "front": (0, 1),
    "side": (2, 1),
    "top": (0, 2),
}


def parse_args() -> argparse.Namespace:
    args = sys.argv
    if "--" in args:
        args = args[args.index("--") + 1 :]
    else:
        args = []

    parser = argparse.ArgumentParser(description="Render material-aware orthographic GLB/GLTF projections with Blender.")
    parser.add_argument("--model-path", required=True)
    parser.add_argument("--axis", choices=("front", "side", "top"), default="front")
    parser.add_argument("--size", type=int, default=512)
    parser.add_argument("--output-dir")
    parser.add_argument("--engine", default="BLENDER_EEVEE_NEXT")
    return parser.parse_args(args)


def clear_scene() -> None:
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()


def configure_render(size: int, engine: str) -> None:
    scene = bpy.context.scene
    scene.render.engine = engine
    scene.render.resolution_x = size
    scene.render.resolution_y = size
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.world = scene.world or bpy.data.worlds.new("World")
    scene.world.color = (1.0, 1.0, 1.0)

    try:
        scene.view_settings.view_transform = "Standard"
        scene.view_settings.look = "Medium High Contrast"
        scene.view_settings.exposure = 0.0
        scene.view_settings.gamma = 1.0
    except TypeError:
        pass

    if hasattr(scene, "eevee"):
        with suppress_attribute_errors():
            scene.eevee.use_gtao = False
        with suppress_attribute_errors():
            scene.eevee.use_shadow = False


def flatten_materials_for_projection() -> None:
    for material in bpy.data.materials:
        material.use_nodes = True
        material.diffuse_color = tuple(material.diffuse_color[:3]) + (1.0,)
        material.blend_method = "OPAQUE"
        material.use_screen_refraction = False
        nodes = material.node_tree.nodes
        links = material.node_tree.links
        output = next((node for node in nodes if node.bl_idname == "ShaderNodeOutputMaterial"), None)
        if output is None:
            output = nodes.new(type="ShaderNodeOutputMaterial")

        principled = next((node for node in nodes if node.bl_idname == "ShaderNodeBsdfPrincipled"), None)
        emission = nodes.new(type="ShaderNodeEmission")
        emission.inputs["Strength"].default_value = 1.0

        if principled and "Base Color" in principled.inputs:
            base_color = principled.inputs["Base Color"]
            emission.inputs["Color"].default_value = base_color.default_value
            base_link = next((link for link in links if link.to_socket == base_color), None)
            if base_link:
                links.new(base_link.from_socket, emission.inputs["Color"])
        else:
            emission.inputs["Color"].default_value = material.diffuse_color

        links.new(emission.outputs["Emission"], output.inputs["Surface"])

        if "Alpha" in emission.inputs:
            emission.inputs["Alpha"].default_value = 1.0
        with suppress_attribute_errors():
            material.show_transparent_back = True


def import_model(model_path: Path) -> list[bpy.types.Object]:
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(model_path))
    imported = [obj for obj in bpy.data.objects if obj not in before]
    normalize_imported_axes(imported)
    meshes = [obj for obj in imported if obj.type == "MESH"]
    if not meshes:
        raise RuntimeError(f"No mesh objects imported from {model_path}")
    return meshes


def normalize_imported_axes(imported: list[bpy.types.Object]) -> None:
    imported_set = set(imported)
    roots = [obj for obj in imported if obj.parent not in imported_set]
    for obj in roots:
        obj.matrix_world = BLENDER_TO_GLTF_AXIS @ obj.matrix_world
    bpy.context.view_layer.update()


class suppress_attribute_errors:
    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, _traceback):
        return exc_type is AttributeError


def scene_bounds(meshes: list[bpy.types.Object]) -> tuple[Vector, Vector, Vector]:
    points: list[Vector] = []
    for obj in meshes:
        matrix = obj.matrix_world
        points.extend(matrix @ Vector(corner) for corner in obj.bound_box)
    min_corner = Vector(tuple(min(p[i] for p in points) for i in range(3)))
    max_corner = Vector(tuple(max(p[i] for p in points) for i in range(3)))
    center = (min_corner + max_corner) * 0.5
    return min_corner, max_corner, center


def add_lighting(center: Vector, span: float) -> None:
    sun_data = bpy.data.lights.new("Projection Sun", type="SUN")
    sun_data.energy = 2.2
    sun = bpy.data.objects.new("Projection Sun", sun_data)
    bpy.context.collection.objects.link(sun)
    sun.rotation_euler = (0.9, 0.0, 0.55)

    area_data = bpy.data.lights.new("Projection Softbox", type="AREA")
    area_data.energy = 350
    area_data.size = max(span, 1.0)
    area = bpy.data.objects.new("Projection Softbox", area_data)
    bpy.context.collection.objects.link(area)
    area.location = center + Vector((span * 0.35, -span * 0.35, span * 0.6))


def add_camera(axis: str, center: Vector, dims: Vector) -> bpy.types.Object:
    camera_config = AXIS_CAMERA[axis]
    direction = camera_config["direction"]
    projected = AXIS_PROJECT_DIMS[axis]
    projected_span = max(float(dims[projected[0]]), float(dims[projected[1]]), 1.0)
    depth_span = max(float(dims[0]), float(dims[1]), float(dims[2]), 1.0)

    camera_data = bpy.data.cameras.new("Projection Camera")
    camera_data.type = "ORTHO"
    camera_data.ortho_scale = projected_span * 1.08
    camera_data.clip_start = max(depth_span * 0.001, 0.001)
    camera_data.clip_end = max(depth_span * 10.0, 1000.0)
    camera = bpy.data.objects.new("Projection Camera", camera_data)
    bpy.context.collection.objects.link(camera)
    camera.location = center + direction * depth_span * 2.5
    rotation = Matrix(
        (
            (
                camera_config["local_x"].x,
                camera_config["local_y"].x,
                direction.x,
            ),
            (
                camera_config["local_x"].y,
                camera_config["local_y"].y,
                direction.y,
            ),
            (
                camera_config["local_x"].z,
                camera_config["local_y"].z,
                direction.z,
            ),
        )
    ).to_4x4()
    rotation.translation = camera.location
    camera.matrix_world = rotation
    bpy.context.scene.camera = camera
    return camera


def image_texture_report() -> list[dict]:
    rows = []
    for image in bpy.data.images:
        filepath = bpy.path.abspath(image.filepath) if image.filepath else ""
        rows.append(
            {
                "name": image.name,
                "filepath": filepath,
                "exists": bool(filepath and Path(filepath).exists()),
                "packed": bool(image.packed_file),
                "source": image.source,
                "size": [int(image.size[0]), int(image.size[1])],
            }
        )
    return rows


def render_projection(model_path: Path, axis: str, size: int, output_dir: Path, engine: str) -> dict:
    clear_scene()
    configure_render(size, engine)
    meshes = import_model(model_path)
    flatten_materials_for_projection()
    min_corner, max_corner, center = scene_bounds(meshes)
    dims = max_corner - min_corner
    span = max(float(dims.x), float(dims.y), float(dims.z), 1.0)
    add_camera(axis, center, dims)

    output_dir.mkdir(parents=True, exist_ok=True)
    diffuse_path = output_dir / f"projection_diffuse_{axis}.png"
    report_path = output_dir / "blender_projection_report.json"

    bpy.context.scene.render.filepath = str(diffuse_path)
    started = time.time()
    bpy.ops.render.render(write_still=True)
    render_seconds = round(time.time() - started, 3)

    report = {
        "status": "ok",
        "renderer": "blender",
        "model_path": str(model_path),
        "axis": axis,
        "size": size,
        "engine": bpy.context.scene.render.engine,
        "reference_image": diffuse_path.name,
        "shadowless": True,
        "camera_direction": list(AXIS_CAMERA[axis]["direction"]),
        "camera_local_x": list(AXIS_CAMERA[axis]["local_x"]),
        "camera_local_y": list(AXIS_CAMERA[axis]["local_y"]),
        "axis_normalized_to_gltf": True,
        "postprocess": {"mirror_x": AXIS_CAMERA[axis]["mirror_x"]},
        "render_seconds": render_seconds,
        "object_count": len(bpy.data.objects),
        "mesh_count": len(meshes),
        "material_count": len(bpy.data.materials),
        "image_textures": image_texture_report(),
    }
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    return report


def main() -> None:
    args = parse_args()
    model_path = Path(args.model_path).resolve()
    output_dir = Path(args.output_dir).resolve() if args.output_dir else model_path.parent / model_path.stem
    report = render_projection(model_path, args.axis, args.size, output_dir, args.engine)
    print(json.dumps(report, ensure_ascii=False))


if __name__ == "__main__":
    main()
