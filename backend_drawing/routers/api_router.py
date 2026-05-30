from fastapi import APIRouter

from routers.admin import router as admin_router
from routers.artworks import router as artworks_router
from routers.models import router as models_router


api_router = APIRouter()
api_router.include_router(models_router, prefix="/models", tags=["models"])
api_router.include_router(artworks_router, prefix="/artworks", tags=["artworks"])
api_router.include_router(admin_router, prefix="/admin", tags=["admin"])


@api_router.get("/health", tags=["system"])
async def api_health() -> dict[str, str]:
    return {"status": "ok", "service": "deeping-backend"}
