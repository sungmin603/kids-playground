from typing import Literal

from pydantic import BaseModel, Field


Axis = Literal["front", "side", "top"]
ProjectionRenderer = Literal["trimesh", "blender"]


class ModelProject(BaseModel):
    name: str
    processed: bool = True
    axis: Axis
    symmetry_axis: str | None = None
    image_size: int
    texture_size: int
    source_path: str | None = None
    model_path: str
    projection_image: str
    reference_image: str | None = None
    projmap_image: str
    projection_mapping_data: str | None = None
    diffuse_texture_image: str | None = None
    painted_url: str | None = None
    canvas_state_url: str | None = None
    uv_mirror_pairs: list[dict] = Field(default_factory=list)


class ModelSource(BaseModel):
    name: str
    processed: bool = False
    source_path: str
    ext: str


class ProcessResult(BaseModel):
    status: str
    project: ModelProject | None = None
    error: str | None = None
    job_id: str | None = None
    renderer: ProjectionRenderer | None = None
    requested_renderer: ProjectionRenderer | None = None


class SaveResult(BaseModel):
    status: str
    painted_url: str
    timestamp: int
    artwork_id: str | None = None


class ResetResult(BaseModel):
    status: str
    timestamp: int


class ProcessingJob(BaseModel):
    id: str
    job_type: str
    status: str
    source_path: str | None = None
    axis: Axis | None = None
    renderer: ProjectionRenderer | None = None
    model: str | None = None
    attempts: int = 0
    error: str | None = None
    created_at: str
    queued_at: str | None = None
    started_at: str | None = None
    finished_at: str | None = None
    events: list[dict] = Field(default_factory=list)


class ArtworkSummary(BaseModel):
    id: str
    title: str
    model: str
    axis: Axis
    status: str
    visibility: str
    painted_url: str
    canvas_state_url: str | None = None
    owner_user_id: str | None = None
    guest_session_id: str | None = None
    created_at: str
    updated_at: str


class ModelRegistrationResult(BaseModel):
    status: str
    model: dict
    validation: dict
