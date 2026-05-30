from fastapi import HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from core.logging import get_request_id, log_event, log_exception


def error_response(
    *,
    request: Request,
    status_code: int,
    code: str,
    message: str,
    details: object | None = None,
) -> JSONResponse:
    request_id = get_request_id()
    return JSONResponse(
        status_code=status_code,
        content={
            "status": "error",
            "code": code,
            "message": message,
            "details": details,
            "request_id": request_id,
            "path": request.url.path,
        },
        headers={"x-request-id": request_id or ""},
    )


async def http_exception_handler(request: Request, exc: HTTPException) -> JSONResponse:
    message = str(exc.detail) if exc.detail else "Request failed."
    code = classify_http_error(exc.status_code, message)
    log_event(
        "http_exception",
        path=request.url.path,
        status_code=exc.status_code,
        code=code,
        message=message,
    )
    return error_response(
        request=request,
        status_code=exc.status_code,
        code=code,
        message=message,
    )


async def validation_exception_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    log_event(
        "request_validation_failed",
        path=request.url.path,
        status_code=422,
        code="VALIDATION_FAILED",
    )
    return error_response(
        request=request,
        status_code=422,
        code="VALIDATION_FAILED",
        message="Request validation failed.",
        details=exc.errors(),
    )


async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    log_exception("unhandled_exception", exc, path=request.url.path, status_code=500)
    return error_response(
        request=request,
        status_code=500,
        code="INTERNAL_SERVER_ERROR",
        message="Internal server error.",
    )


def classify_http_error(status_code: int, message: str) -> str:
    lower_message = message.lower()
    if "project not found" in lower_message:
        return "MODEL_NOT_FOUND"
    if "not found for axis" in lower_message:
        return "MODEL_NOT_READY"
    if "invalid image payload" in lower_message:
        return "SAVE_INPUT_INVALID"
    if "invalid source path" in lower_message or "only glb and gltf" in lower_message:
        return "MODEL_PACKAGE_INVALID"
    if "artwork not found" in lower_message:
        return "ARTWORK_NOT_FOUND"
    if "job not found" in lower_message:
        return "JOB_NOT_FOUND"
    if status_code == 404:
        return "NOT_FOUND"
    if status_code == 400:
        return "BAD_REQUEST"
    return "REQUEST_FAILED"
