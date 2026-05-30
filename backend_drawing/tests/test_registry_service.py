import shutil
import unittest
import uuid
from pathlib import Path

from core.config import Settings
from services.registry_service import RegistryService


class RegistryServiceTest(unittest.TestCase):
    def test_persists_artwork_and_jobs(self) -> None:
        base_dir = Path.cwd() / "tmp" / f"registry-test-{uuid.uuid4().hex}"
        try:
            base_dir.mkdir(parents=True, exist_ok=True)
            settings = Settings(
                base_dir=base_dir,
                static_dir=base_dir / "algorithm",
                templates_dir=base_dir / "templates",
                models_dir=base_dir / "algorithm" / "target_models",
                data_dir=base_dir / "data",
                registry_path=base_dir / "data" / "registry.json",
            )
            registry = RegistryService(settings)

            artwork = registry.create_artwork(
                model="Fox",
                axis="front",
                painted_url="/static/target_models/Fox/painted_front.png",
                canvas_state_url="/static/target_models/Fox/canvas_state_front.png",
                guest_session_id="guest-1",
            )
            job = registry.create_job(
                job_type="projection",
                source_path="/static/target_models/Fox.glb",
                axis="front",
                renderer="blender",
            )
            registry.update_job(job["id"], status="succeeded", event_type="succeeded", model="Fox")

            reloaded = RegistryService(settings)
            self.assertEqual(reloaded.get_artwork(artwork["id"])["model"], "Fox")
            self.assertEqual(len(reloaded.list_artworks(guest_session_id="guest-1")), 1)
            self.assertEqual(reloaded.get_job(job["id"])["status"], "succeeded")
            self.assertEqual(reloaded.get_job(job["id"])["renderer"], "blender")
        finally:
            shutil.rmtree(base_dir, ignore_errors=True)


if __name__ == "__main__":
    unittest.main()
