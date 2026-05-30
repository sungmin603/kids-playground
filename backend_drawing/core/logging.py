import json
import logging
import time
from contextvars import ContextVar
from typing import Any


request_id_context: ContextVar[str | None] = ContextVar("request_id", default=None)
guest_session_context: ContextVar[str | None] = ContextVar("guest_session_id", default=None)


def configure_logging() -> None:
    logging.basicConfig(level=logging.INFO, format="%(message)s")


def set_request_context(request_id: str, guest_session_id: str | None = None) -> None:
    request_id_context.set(request_id)
    guest_session_context.set(guest_session_id)


def get_request_id() -> str | None:
    return request_id_context.get()


def get_guest_session_id() -> str | None:
    return guest_session_context.get()


def log_event(event: str, **payload: Any) -> None:
    record = {
        "ts": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "event": event,
        "request_id": request_id_context.get(),
        "guest_session_id": guest_session_context.get(),
        **payload,
    }
    logging.getLogger("deeping").info(json.dumps(record, ensure_ascii=False, default=str))


def log_exception(event: str, error: BaseException, **payload: Any) -> None:
    record = {
        "ts": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "event": event,
        "request_id": request_id_context.get(),
        "guest_session_id": guest_session_context.get(),
        "error_type": error.__class__.__name__,
        "error_message": str(error),
        **payload,
    }
    logging.getLogger("deeping").exception(json.dumps(record, ensure_ascii=False, default=str))
