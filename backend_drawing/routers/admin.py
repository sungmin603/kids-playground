from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, Form, HTTPException

from core.auth import require_admin
from core.logging import log_event
from schemas.models import Axis, ModelRegistrationResult, ProcessingJob, ProjectionRenderer
from services.projection_service import ProjectionService
from services.registry_service import RegistryService


router = APIRouter()
projection_service = ProjectionService()
registry_service = RegistryService()


@router.post("/models/register", response_model=ModelRegistrationResult, summary="Register source model metadata")
async def register_model(
    source_path: Annotated[str, Form(...)],
    _: Annotated[object, Depends(require_admin)],
) -> ModelRegistrationResult:
    validation = validate_source_model(source_path)
    if not validation["valid"]:
        raise HTTPException(status_code=400, detail=validation["message"])

    name = source_path.rsplit("/", 1)[-1].rsplit(".", 1)[0]
    ext = "." + source_path.rsplit(".", 1)[-1].lower()
    model = registry_service.register_model(name=name, source_path=source_path, ext=ext, status="draft")
    return ModelRegistrationResult(status="ok", model=model, validation=validation)


@router.post("/models/process_jobs", response_model=ProcessingJob, summary="Submit projection processing job")
async def submit_process_job(
    background_tasks: BackgroundTasks,
    source_path: Annotated[str, Form(...)],
    _: Annotated[object, Depends(require_admin)],
    axis: Annotated[Axis, Form()] = "front",
    renderer: Annotated[ProjectionRenderer | None, Form()] = None,
) -> ProcessingJob:
    job = projection_service.submit_process_job(source_path=source_path, axis=axis, renderer=renderer)
    from core.queue import ProjectionQueue

    queued = ProjectionQueue().send_job(job)
    if not queued:
        background_tasks.add_task(projection_service.run_submitted_job, job["id"])
    log_event(
        "admin_projection_job_submitted",
        job_id=job["id"],
        source_path=source_path,
        axis=axis,
        renderer=job.get("renderer"),
    )
    return ProcessingJob(**job)


@router.get("/jobs", response_model=list[ProcessingJob], summary="List processing jobs")
async def list_jobs(_: Annotated[object, Depends(require_admin)]) -> list[ProcessingJob]:
    return [ProcessingJob(**job) for job in projection_service.list_jobs()]


@router.get("/jobs/{job_id}", response_model=ProcessingJob, summary="Get processing job")
async def get_job(job_id: str, _: Annotated[object, Depends(require_admin)]) -> ProcessingJob:
    job = projection_service.get_job(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail=f"Job not found: {job_id}")
    return ProcessingJob(**job)


def validate_source_model(source_path: str) -> dict:
    if not source_path.startswith("/static/target_models/"):
        return {"valid": False, "message": "Source model must be under /static/target_models/."}

    ext = "." + source_path.rsplit(".", 1)[-1].lower() if "." in source_path else ""
    if ext not in {".glb", ".gltf"}:
        return {"valid": False, "message": "Only GLB and GLTF files are supported."}

    return {
        "valid": True,
        "message": "Source model path is accepted.",
        "checks": {
            "supported_extension": True,
            "static_target_models_path": True,
            "deep_mesh_validation": "deferred_to_processing_job",
        },
    }
