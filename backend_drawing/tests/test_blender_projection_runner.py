import shutil
import unittest
import uuid
from pathlib import Path

from algorithm.blender_projection_runner import validate_model_package


class BlenderProjectionRunnerTest(unittest.TestCase):
    def test_gltf_sidecar_validation_reports_exact_extension_mismatch(self) -> None:
        base_dir = Path.cwd() / "tmp" / f"blender-runner-test-{uuid.uuid4().hex}"
        try:
            base_dir.mkdir(parents=True, exist_ok=True)
            model_path = base_dir / "Car.gltf"
            model_path.write_text(
                """
                {
                  "asset": {"version": "2.0"},
                  "images": [
                    {"name": "diffuse", "uri": "Car_diffuse.jpg"},
                    {"name": "spec", "uri": "Car_spec.png"}
                  ]
                }
                """,
                encoding="utf-8",
            )
            (base_dir / "Car_diffuse.jpeg").write_bytes(b"not-a-real-image")
            (base_dir / "Car_spec.png").write_bytes(b"not-a-real-image")

            report = validate_model_package(model_path)

            self.assertFalse(report["valid"])
            self.assertEqual(len(report["missing_sidecars"]), 1)
            self.assertEqual(report["missing_sidecars"][0]["expected"], "Car_diffuse.jpg")
            self.assertEqual(report["missing_sidecars"][0]["alternates"], ["Car_diffuse.jpeg"])
        finally:
            shutil.rmtree(base_dir, ignore_errors=True)

    def test_gltf_sidecar_validation_accepts_matching_references(self) -> None:
        base_dir = Path.cwd() / "tmp" / f"blender-runner-test-{uuid.uuid4().hex}"
        try:
            base_dir.mkdir(parents=True, exist_ok=True)
            model_path = base_dir / "Car.gltf"
            model_path.write_text(
                """
                {
                  "asset": {"version": "2.0"},
                  "images": [{"name": "diffuse", "uri": "Car_diffuse.jpg"}]
                }
                """,
                encoding="utf-8",
            )
            (base_dir / "Car_diffuse.jpg").write_bytes(b"not-a-real-image")

            report = validate_model_package(model_path)

            self.assertTrue(report["valid"])
            self.assertEqual(report["missing_sidecars"], [])
        finally:
            shutil.rmtree(base_dir, ignore_errors=True)


if __name__ == "__main__":
    unittest.main()
