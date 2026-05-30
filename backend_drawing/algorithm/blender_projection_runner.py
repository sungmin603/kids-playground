from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path
from typing import Any
from urllib.parse import unquote

from PIL import Image, ImageOps


class BlenderProjectionError(RuntimeError):
    pass


def find_blender_executable(configured: str | None = None) -> str:
    if configured:
        path = Path(configured)
        if path.exists():
            return str(path)
        found = shutil.which(configured)
        if found:
            return found
        raise BlenderProjectionError(f"Configured Blender executable was not found: {configured}")

    found = shutil.which("blender")
    if found:
        return found

    windows_root = Path("C:/Program Files/Blender Foundation")
    candidates = sorted(windows_root.glob("Blender */blender.exe"), reverse=True)
    if candidates:
        return str(candidates[0])

    raise BlenderProjectionError("Blender executable was not found. Set BLENDER_EXECUTABLE.")


def validate_model_package(model_path: Path) -> dict[str, Any]:
    report: dict[str, Any] = {
        "model_path": str(model_path),
        "extension": model_path.suffix.lower(),
        "exists": model_path.exists(),
        "valid": model_path.exists(),
        "missing_sidecars": [],
        "image_sidecars": [],
    }
    if model_path.suffix.lower() != ".gltf" or not model_path.exists():
        return report

    try:
        data = json.loads(model_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        report["valid"] = False
        report["error"] = f"Failed to parse glTF JSON: {exc}"
        return report

    for image in data.get("images", []):
        uri = image.get("uri")
        if not isinstance(uri, str) or uri.startswith("data:"):
            continue
        expected_name = unquote(uri)
        expected_path = model_path.parent / expected_name
        row = {
            "name": image.get("name"),
            "uri": uri,
            "expected": expected_name,
            "exists": expected_path.exists(),
            "alternates": _alternate_sidecars(expected_path),
        }
        report["image_sidecars"].append(row)
        if not row["exists"]:
            report["missing_sidecars"].append(row)

    report["valid"] = report["valid"] and not report["missing_sidecars"]
    return report


def run_blender_projection(
    model_path: Path,
    *,
    axis: str,
    size: int,
    output_dir: Path,
    blender_executable: str | None = None,
    engine: str = "BLENDER_EEVEE_NEXT",
    timeout_sec: int = 180,
) -> dict[str, Any]:
    blender = find_blender_executable(blender_executable)
    script_path = Path(__file__).with_name("blender_projection.py")
    output_dir.mkdir(parents=True, exist_ok=True)
    package_report = validate_model_package(model_path)
    before_reference = _image_stats(output_dir / f"projection_diffuse_{axis}.png")
    command = [
        blender,
        "--background",
        "--factory-startup",
        "--python",
        str(script_path),
        "--",
        "--model-path",
        str(model_path),
        "--axis",
        axis,
        "--size",
        str(size),
        "--output-dir",
        str(output_dir),
        "--engine",
        engine,
    ]

    try:
        completed = subprocess.run(
            command,
            check=False,
            capture_output=True,
            text=True,
            timeout=timeout_sec,
        )
    except subprocess.TimeoutExpired as exc:
        raise BlenderProjectionError(f"Blender projection timed out after {timeout_sec}s.") from exc

    report_path = output_dir / "blender_projection_report.json"
    report: dict[str, Any] = {}
    if report_path.exists():
        try:
            report = json.loads(report_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            report = {}

    if completed.returncode == 0:
        _postprocess_axis_image(output_dir / f"projection_diffuse_{axis}.png", axis)

    report.update(
        {
            "renderer": "blender",
            "status": "ok" if completed.returncode == 0 else "error",
            "returncode": completed.returncode,
            "model_package": package_report,
            "comparison": compare_projection_outputs(output_dir, axis, before_reference),
            "stdout_tail": _tail(completed.stdout),
            "stderr_tail": _tail(completed.stderr),
        }
    )
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")

    if completed.returncode != 0:
        raise BlenderProjectionError(f"Blender projection failed with exit code {completed.returncode}: {_tail(completed.stderr)}")

    return report


def compare_projection_outputs(output_dir: Path, axis: str, before_reference: dict[str, Any] | None = None) -> dict[str, Any]:
    reference = output_dir / f"projection_diffuse_{axis}.png"
    return {
        "reference_before": before_reference or {"exists": False},
        "reference_after": _image_stats(reference),
    }


def _image_stats(path: Path) -> dict[str, Any]:
    if not path.exists():
        return {"exists": False}
    with Image.open(path) as image:
        rgba = image.convert("RGBA")
        pixels = list(rgba.getdata())
    total = len(pixels) or 1
    opaque = [pixel for pixel in pixels if pixel[3] > 0]
    sample = opaque or pixels
    channels = list(zip(*sample))
    return {
        "exists": True,
        "size": list(rgba.size),
        "alpha_coverage_ratio": round(len(opaque) / total, 6),
        "mean_rgba": [round(sum(channel) / len(channel), 3) for channel in channels],
    }


def _alternate_sidecars(expected_path: Path) -> list[str]:
    candidates: list[str] = []
    suffixes = {expected_path.suffix.lower(), ".jpg", ".jpeg", ".png"}
    for suffix in suffixes:
        candidate = expected_path.with_suffix(suffix)
        if candidate != expected_path and candidate.exists():
            candidates.append(candidate.name)
    return sorted(candidates)


def _postprocess_axis_image(path: Path, axis: str) -> None:
    if axis not in {"side", "top"} or not path.exists():
        return
    with Image.open(path) as image:
        ImageOps.mirror(image).save(path)


def _tail(value: str, limit: int = 4000) -> str:
    return value[-limit:] if len(value) > limit else value
