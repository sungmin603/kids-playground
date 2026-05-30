from __future__ import annotations

import time
from uuid import uuid4

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

from app.routers.ops import router as ops_router
from app.routers.story import router as story_router


class RequestContextMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        request_id = request.headers.get("X-Request-ID", uuid4().hex[:8])
        request.state.request_id = request_id
        started_at = time.perf_counter()
        response: Response = await call_next(request)
        process_time = time.perf_counter() - started_at
        response.headers["X-Request-ID"] = request_id
        response.headers["X-Process-Time"] = f"{process_time:.6f}"
        return response


app = FastAPI(title="AI Fairytale Platform", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(RequestContextMiddleware)
app.include_router(story_router)
app.include_router(ops_router)


# uvicorn main:app --reload --host 0.0.0.0 --port 8001
