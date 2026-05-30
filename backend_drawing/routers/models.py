from typing import Annotated

from fastapi import APIRouter, Depends, Form, HTTPException, Query

from core.auth import AuthContext, get_auth_context
from core.logging import log_event
from schemas.models import Axis, ModelProject, ModelSource, ProcessResult, ProcessingJob, ProjectionRenderer, ResetResult, SaveResult
from services.model_service import ModelCatalogService
from services.projection_service import ProjectionService


router = APIRouter()
catalog_service = ModelCatalogService()
projection_service = ProjectionService()


@router.get("", response_model=list[ModelProject | ModelSource], summary="List models")
async def list_models() -> list[ModelProject | ModelSource]:
    models = catalog_service.list_models()
    log_event("model_list_loaded", count=len(models))
    return models


@router.get("/jobs/{job_id}", response_model=ProcessingJob, summary="Get model processing job")
async def get_processing_job(job_id: str) -> ProcessingJob:
    job = projection_service.get_job(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail=f"Job not found: {job_id}")
    return ProcessingJob(**job)


@router.get("/{name}", response_model=ModelProject, summary="Get processed model")
async def get_model(
    name: str,
    axis: Axis | None = Query(default=None),
) -> ModelProject:
    project = catalog_service.get_project(name, axis=axis)
    log_event("model_detail_loaded", model=name, axis=project.axis, ready=project.processed)
    return project


@router.post("/process", response_model=ProcessResult, summary="Process GLB/GLTF model")
async def process_model(
    source_path: Annotated[str, Form(...)],
    axis: Annotated[Axis, Form()] = "front",
    renderer: Annotated[ProjectionRenderer | None, Form()] = None,
) -> ProcessResult:
    log_event("model_processing_requested", source_path=source_path, axis=axis, renderer=renderer)
    result = await projection_service.process_model(source_path=source_path, axis=axis, renderer=renderer)
    log_event(
        "model_processing_completed",
        source_path=source_path,
        axis=axis,
        status=result.status,
        renderer=result.renderer,
        requested_renderer=result.requested_renderer,
        model=result.project.name if result.project else None,
        error=result.error,
    )
    return result


@router.post("/{name}/save_paint", response_model=SaveResult, summary="Save painted texture")
async def save_paint(
    name: str,
    image: Annotated[str, Form(...)],
    auth: Annotated[AuthContext, Depends(get_auth_context)],
    canvas_state: Annotated[str | None, Form()] = None,
    axis: Annotated[Axis, Form()] = "front",
) -> SaveResult:
    result = catalog_service.save_paint(
        name=name,
        image_data_url=image,
        canvas_state_data_url=canvas_state,
        axis=axis,
        owner_user_id=auth.user_id,
    )
    log_event("paint_saved", model=name, axis=axis, painted_url=result.painted_url)
    return result


@router.post("/{name}/reset_paint", response_model=ResetResult, summary="Reset painted texture")
async def reset_paint(
    name: str,
    axis: Annotated[Axis, Form()] = "front",
) -> ResetResult:
    result = catalog_service.reset_paint(name=name, axis=axis)
    log_event("paint_reset", model=name, axis=axis)
    return result
