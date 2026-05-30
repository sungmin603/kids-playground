import os
from contextlib import asynccontextmanager
from collections.abc import AsyncIterator

from fastapi import FastAPI
from fastapi import HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

from core.config import get_settings
from core.errors import http_exception_handler, unhandled_exception_handler, validation_exception_handler
from core.executor import projection_executor
from core.logging import configure_logging
from core.middleware import RequestContextMiddleware
from routers.api_router import api_router
from routers.pages import router as pages_router


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    try:
        yield
    finally:
        projection_executor.shutdown()


def create_app() -> FastAPI:
    configure_logging()
    settings = get_settings()

    application = FastAPI(
        title="Deeping Projection API",
        description="2D projection coloring workflow for 3D models.",
        version=settings.app_version,
        lifespan=lifespan,
    )
    application.add_middleware(RequestContextMiddleware)
    application.add_exception_handler(HTTPException, http_exception_handler)
    application.add_exception_handler(RequestValidationError, validation_exception_handler)
    application.add_exception_handler(Exception, unhandled_exception_handler)

    application.mount(
        settings.static_url,
        StaticFiles(directory=str(settings.static_dir)),
        name="static",
    )
    application.state.templates = Jinja2Templates(directory=str(settings.templates_dir))

    application.include_router(pages_router)
    application.include_router(api_router, prefix=settings.api_prefix)

    @application.get("/health", tags=["system"])
    async def health() -> dict[str, str]:
        return {"status": "ok", "service": "deeping-backend", "version": settings.app_version}

    return application


app = create_app()


if __name__ == "__main__":
    import uvicorn

    reload_enabled = os.getenv("UVICORN_RELOAD", "").lower() in {"1", "true", "yes"}
    uvicorn.run(app, host="127.0.0.1", port=8000, reload=reload_enabled)
    # uvicorn main:app --reload
