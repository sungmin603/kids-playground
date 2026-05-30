import asyncio
from pathlib import Path

from fastapi import HTTPException

from algorithm.blender_projection_runner import BlenderProjectionError, run_blender_projection
from algorithm.glb_projection import run_projection
from core.config import Settings, get_settings
from core.executor import projection_executor
from core.logging import log_event, log_exception
from schemas.models import Axis, ProcessResult, ProjectionRenderer
from services.model_service import ModelCatalogService
from services.registry_service import RegistryService


class ProjectionService:
    def __init__(self, settings: Settings | None = None) -> None:
        self.settings = settings or get_settings()
        self.catalog = ModelCatalogService(self.settings)
        self.registry = RegistryService(self.settings)

    async def process_model(
        self,
        source_path: str,
        axis: Axis,
        renderer: ProjectionRenderer | None = None,
    ) -> ProcessResult:
        selected_renderer = self._resolve_renderer(renderer)
        job = self.registry.create_job(
            job_type="projection",
            source_path=source_path,
            axis=axis,
            renderer=selected_renderer,
        )
        absolute_path = self._resolve_source_path(source_path)
        self._validate_model_file(absolute_path, axis)
        self.registry.update_job(job["id"], status="running", event_type="started")
        log_event(
            "projection_started",
            source_path=source_path,
            resolved_path=str(absolute_path),
            source_format=absolute_path.suffix.lower(),
            axis=axis,
            renderer=selected_renderer,
        )

        loop = asyncio.get_running_loop()
        try:
            metadata = await loop.run_in_executor(
                projection_executor.instance,
                self._run_projection_sync,
                absolute_path,
                axis,
                selected_renderer,
            )
        except Exception as exc:  # noqa: BLE001 - surface processing failure to the API
            self.registry.update_job(job["id"], status="failed", event_type="failed", error=str(exc))
            log_exception(
                "projection_failed",
                exc,
                source_path=source_path,
                resolved_path=str(absolute_path),
                axis=axis,
                renderer=selected_renderer,
            )
            return ProcessResult(status="error", error=str(exc), job_id=job["id"], renderer=selected_renderer)

        project_name = metadata.get("name", absolute_path.stem)
        project = self.catalog.get_project(project_name, axis=axis)
        self.registry.set_model_status(project_name, "ready", axis=axis, source_path=source_path)
        self.registry.update_job(
            job["id"],
            status="succeeded",
            event_type="succeeded",
            model=project_name,
            renderer=metadata.get("renderer", selected_renderer),
            requested_renderer=metadata.get("requested_renderer", selected_renderer),
        )
        log_event(
            "projection_succeeded",
            source_path=source_path,
            resolved_path=str(absolute_path),
            axis=axis,
            project=project_name,
            renderer=metadata.get("renderer", selected_renderer),
            requested_renderer=metadata.get("requested_renderer", selected_renderer),
            generated_files=[
                metadata.get("projection_image"),
                metadata.get("reference_image"),
                metadata.get("projection_mapping_data"),
                metadata.get("blender_projection_report"),
            ],
        )
        return ProcessResult(
            status="ok",
            project=project,
            job_id=job["id"],
            renderer=metadata.get("renderer", selected_renderer),
            requested_renderer=metadata.get("requested_renderer", selected_renderer),
        )

    def submit_process_job(
        self,
        source_path: str,
        axis: Axis,
        renderer: ProjectionRenderer | None = None,
    ) -> dict:
        selected_renderer = self._resolve_renderer(renderer)
        absolute_path = self._resolve_source_path(source_path)
        self._validate_model_file(absolute_path, axis)
        job = self.registry.create_job(
            job_type="projection",
            source_path=source_path,
            axis=axis,
            model=absolute_path.stem,
            renderer=selected_renderer,
        )
        log_event(
            "projection_job_submitted",
            job_id=job["id"],
            source_path=source_path,
            axis=axis,
            renderer=selected_renderer,
        )
        return job

    def run_submitted_job(self, job_id: str) -> None:
        job = self.registry.get_job(job_id)
        if not job:
            log_event("projection_job_missing", job_id=job_id)
            return

        source_path = job.get("source_path")
        axis = job.get("axis") or "front"
        renderer = self._resolve_renderer(job.get("renderer") if isinstance(job.get("renderer"), str) else None)
        if not isinstance(source_path, str):
            self.registry.update_job(job_id, status="failed", event_type="failed", error="Missing source path.")
            return

        self.registry.update_job(job_id, status="running", event_type="started")
        try:
            absolute_path = self._resolve_source_path(source_path)
            self._validate_model_file(absolute_path, axis)
            metadata = self._run_projection_sync(absolute_path, axis, renderer)
            project_name = metadata.get("name", absolute_path.stem)
            self.catalog.get_project(project_name, axis=axis)
            self.registry.set_model_status(project_name, "ready", axis=axis, source_path=source_path)
            self.registry.update_job(
                job_id,
                status="succeeded",
                event_type="succeeded",
                model=project_name,
                renderer=metadata.get("renderer", renderer),
                requested_renderer=metadata.get("requested_renderer", renderer),
            )
            log_event(
                "projection_job_succeeded",
                job_id=job_id,
                model=project_name,
                axis=axis,
                renderer=metadata.get("renderer", renderer),
                requested_renderer=metadata.get("requested_renderer", renderer),
            )
        except Exception as exc:  # noqa: BLE001 - background job should record all failures
            self.registry.update_job(job_id, status="failed", event_type="failed", error=str(exc))
            log_exception("projection_job_failed", exc, job_id=job_id, source_path=source_path, axis=axis)

    def get_job(self, job_id: str) -> dict | None:
        return self.registry.get_job(job_id)

    def list_jobs(self) -> list[dict]:
        return self.registry.list_jobs()

    def _resolve_source_path(self, source_path: str) -> Path:
        relative = source_path.lstrip("/").replace("\\", "/")
        public_parts = Path(relative).parts
        if len(public_parts) < 2 or public_parts[0] != "static":
            log_event("projection_source_path_invalid", source_path=source_path, reason="missing_static_prefix")
            raise HTTPException(status_code=400, detail="Invalid source path.")

        absolute_path = (self.settings.static_dir / Path(*public_parts[1:])).resolve()

        try:
            absolute_path.relative_to(self.settings.models_dir.resolve())
        except ValueError as exc:
            log_event("projection_source_path_invalid", source_path=source_path, reason="outside_models_dir")
            raise HTTPException(status_code=400, detail="Invalid source path.") from exc

        return absolute_path

    def _validate_model_file(self, absolute_path: Path, axis: Axis) -> None:
        if not absolute_path.exists():
            log_event("projection_source_file_missing", path=str(absolute_path), axis=axis)
            raise HTTPException(status_code=400, detail=f"File not found: {absolute_path}")

        if absolute_path.suffix.lower() not in self.settings.allowed_model_extensions:
            log_event("projection_source_extension_invalid", path=str(absolute_path), axis=axis)
            raise HTTPException(
                status_code=400,
                detail="Only GLB and GLTF files are supported.",
            )

        if axis not in self.settings.allowed_axes:
            raise HTTPException(
                status_code=400,
                detail="axis must be one of: front, side, top.",
            )

    def _resolve_renderer(self, renderer: str | None) -> ProjectionRenderer:
        selected = (renderer or self.settings.projection_renderer or "trimesh").lower()
        if selected not in {"trimesh", "blender"}:
            raise HTTPException(status_code=400, detail="renderer must be one of: trimesh, blender.")
        return selected  # type: ignore[return-value]

    def _run_projection_sync(self, absolute_path: Path, axis: Axis, renderer: ProjectionRenderer) -> dict:
        metadata = run_projection(str(absolute_path), axis=axis)
        metadata["renderer"] = "trimesh"
        metadata["requested_renderer"] = renderer
        if renderer != "blender":
            return metadata

        output_dir = self.settings.models_dir / absolute_path.stem
        try:
            blender_report = run_blender_projection(
                absolute_path,
                axis=axis,
                size=int(metadata.get("image_size") or self.settings.default_image_size),
                output_dir=output_dir,
                blender_executable=self.settings.blender_executable,
                engine=self.settings.blender_render_engine,
                timeout_sec=self.settings.blender_render_timeout_sec,
            )
        except BlenderProjectionError as exc:
            metadata["blender_projection_error"] = str(exc)
            log_exception("blender_projection_failed", exc, source_path=str(absolute_path), axis=axis)
            if self.settings.blender_projection_required:
                raise
            return metadata

        metadata.update(
            {
                "renderer": "blender",
                "reference_image": blender_report.get("reference_image") or metadata.get("reference_image"),
                "blender_projection_report": "blender_projection_report.json",
            }
        )
        return metadata
