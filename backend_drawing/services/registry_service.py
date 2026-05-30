import json
import time
import uuid
from copy import deepcopy
from pathlib import Path
from threading import Lock
from typing import Any

from core.config import Settings, get_settings
from core.logging import log_event
from core.storage import LocalStorage


class RegistryService:
    _lock = Lock()

    def __init__(self, settings: Settings | None = None, storage: LocalStorage | None = None) -> None:
        self.settings = settings or get_settings()
        self.storage = storage or LocalStorage()

    def read_state(self) -> dict[str, Any]:
        with self._lock:
            return self._read_unlocked()

    def register_model(self, *, name: str, source_path: str, ext: str, status: str = "draft") -> dict[str, Any]:
        now = now_ts()
        with self._lock:
            state = self._read_unlocked()
            record = state["models"].get(name, {})
            record.update(
                {
                    "id": record.get("id") or str(uuid.uuid4()),
                    "name": name,
                    "source_path": source_path,
                    "ext": ext,
                    "status": status,
                    "updated_at": now,
                    "created_at": record.get("created_at") or now,
                }
            )
            state["models"][name] = record
            self._write_unlocked(state)
            log_event("registry_model_registered", model=name, status=status)
            return deepcopy(record)

    def set_model_status(self, name: str, status: str, **extra: Any) -> dict[str, Any]:
        now = now_ts()
        with self._lock:
            state = self._read_unlocked()
            record = state["models"].get(name, {"id": str(uuid.uuid4()), "name": name, "created_at": now})
            record.update({"status": status, "updated_at": now, **extra})
            state["models"][name] = record
            self._write_unlocked(state)
            return deepcopy(record)

    def create_job(
        self,
        *,
        job_type: str,
        source_path: str | None = None,
        axis: str | None = None,
        model: str | None = None,
        renderer: str | None = None,
    ) -> dict[str, Any]:
        now = now_ts()
        job = {
            "id": str(uuid.uuid4()),
            "job_type": job_type,
            "status": "queued",
            "source_path": source_path,
            "axis": axis,
            "renderer": renderer,
            "model": model,
            "attempts": 0,
            "error": None,
            "created_at": now,
            "queued_at": now,
            "started_at": None,
            "finished_at": None,
            "events": [{"type": "queued", "created_at": now}],
        }
        with self._lock:
            state = self._read_unlocked()
            state["jobs"][job["id"]] = job
            self._write_unlocked(state)
            return deepcopy(job)

    def update_job(self, job_id: str, *, status: str, event_type: str | None = None, **extra: Any) -> dict[str, Any] | None:
        now = now_ts()
        with self._lock:
            state = self._read_unlocked()
            job = state["jobs"].get(job_id)
            if not job:
                return None
            job.update({"status": status, **extra})
            if status == "running" and not job.get("started_at"):
                job["started_at"] = now
            if status in {"succeeded", "failed", "cancelled", "superseded"}:
                job["finished_at"] = now
            if event_type:
                job.setdefault("events", []).append({"type": event_type, "created_at": now, **extra})
            state["jobs"][job_id] = job
            self._write_unlocked(state)
            return deepcopy(job)

    def get_job(self, job_id: str) -> dict[str, Any] | None:
        return deepcopy(self.read_state()["jobs"].get(job_id))

    def list_jobs(self) -> list[dict[str, Any]]:
        return sorted(deepcopy(list(self.read_state()["jobs"].values())), key=lambda row: row.get("created_at", ""), reverse=True)

    def create_artwork(
        self,
        *,
        model: str,
        axis: str,
        painted_url: str,
        canvas_state_url: str | None,
        guest_session_id: str | None,
        owner_user_id: str | None = None,
    ) -> dict[str, Any]:
        now = now_ts()
        artwork_id = str(uuid.uuid4())
        artwork = {
            "id": artwork_id,
            "title": f"{model} painting",
            "model": model,
            "axis": axis,
            "status": "saved",
            "visibility": "private",
            "painted_url": painted_url,
            "canvas_state_url": canvas_state_url,
            "owner_user_id": owner_user_id,
            "guest_session_id": guest_session_id,
            "created_at": now,
            "updated_at": now,
        }
        with self._lock:
            state = self._read_unlocked()
            state["artworks"][artwork_id] = artwork
            self._write_unlocked(state)
            log_event("artwork_saved_to_registry", artwork_id=artwork_id, model=model, axis=axis)
            return deepcopy(artwork)

    def list_artworks(self, guest_session_id: str | None = None, owner_user_id: str | None = None) -> list[dict[str, Any]]:
        artworks = list(self.read_state()["artworks"].values())
        if owner_user_id:
            artworks = [artwork for artwork in artworks if artwork.get("owner_user_id") == owner_user_id]
        elif guest_session_id:
            artworks = [artwork for artwork in artworks if artwork.get("guest_session_id") == guest_session_id]
        return sorted(deepcopy(artworks), key=lambda row: row.get("updated_at", ""), reverse=True)

    def get_artwork(self, artwork_id: str) -> dict[str, Any] | None:
        return deepcopy(self.read_state()["artworks"].get(artwork_id))

    def _read_unlocked(self) -> dict[str, Any]:
        if not self.settings.registry_path.exists():
            return empty_state()
        try:
            state = json.loads(self.storage.read_text(self.settings.registry_path))
        except (OSError, json.JSONDecodeError):
            return empty_state()
        merged = empty_state()
        merged.update({key: state.get(key, merged[key]) for key in merged})
        return merged

    def _write_unlocked(self, state: dict[str, Any]) -> None:
        self.storage.write_text(self.settings.registry_path, json.dumps(state, ensure_ascii=False, indent=2))


def empty_state() -> dict[str, Any]:
    return {
        "schema_version": 1,
        "models": {},
        "artworks": {},
        "jobs": {},
    }


def now_ts() -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
