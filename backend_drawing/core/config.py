from dataclasses import dataclass
from functools import lru_cache
import os
from pathlib import Path


@dataclass(frozen=True)
class Settings:
    base_dir: Path
    static_dir: Path
    templates_dir: Path
    models_dir: Path
    data_dir: Path
    registry_path: Path
    static_url: str = "/static"
    api_prefix: str = "/api"
    projection_workers: int = 2
    default_image_size: int = 512
    allowed_axes: tuple[str, ...] = ("front", "side", "top")
    allowed_model_extensions: tuple[str, ...] = (".glb", ".gltf")
    projection_renderer: str = "trimesh"
    blender_executable: str | None = None
    blender_render_engine: str = "BLENDER_EEVEE_NEXT"
    blender_render_timeout_sec: int = 180
    blender_projection_required: bool = False
    app_env: str = "local"
    app_version: str = "0.1.0"
    database_url: str | None = None
    aws_region: str = "ap-northeast-2"
    sqs_projection_queue_url: str | None = None
    cognito_user_pool_id: str | None = None
    cognito_app_client_id: str | None = None
    cognito_issuer: str | None = None
    auth_required: bool = False


@lru_cache
def get_settings() -> Settings:
    base_dir = Path(__file__).resolve().parents[1]
    static_dir = base_dir / "algorithm"
    return Settings(
        base_dir=base_dir,
        static_dir=static_dir,
        templates_dir=base_dir / "templates",
        models_dir=static_dir / "target_models",
        data_dir=base_dir / "data",
        registry_path=base_dir / "data" / "registry.json",
        app_env=os.getenv("APP_ENV", "local"),
        database_url=os.getenv("DATABASE_URL"),
        aws_region=os.getenv("AWS_REGION", "ap-northeast-2"),
        sqs_projection_queue_url=os.getenv("SQS_PROJECTION_QUEUE_URL"),
        projection_renderer=os.getenv("PROJECTION_RENDERER", "trimesh").lower(),
        blender_executable=os.getenv("BLENDER_EXECUTABLE"),
        blender_render_engine=os.getenv("BLENDER_RENDER_ENGINE", "BLENDER_EEVEE_NEXT"),
        blender_render_timeout_sec=int(os.getenv("BLENDER_RENDER_TIMEOUT_SEC", "180")),
        blender_projection_required=os.getenv("BLENDER_PROJECTION_REQUIRED", "").lower() in {"1", "true", "yes"},
        app_version=os.getenv("APP_VERSION", "0.1.0"),
        cognito_user_pool_id=os.getenv("COGNITO_USER_POOL_ID"),
        cognito_app_client_id=os.getenv("COGNITO_APP_CLIENT_ID"),
        cognito_issuer=os.getenv("COGNITO_ISSUER"),
        auth_required=os.getenv("AUTH_REQUIRED", "").lower() in {"1", "true", "yes"},
    )
