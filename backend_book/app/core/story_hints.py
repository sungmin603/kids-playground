from __future__ import annotations

from functools import lru_cache

import yaml

from app.core.config import resolve_backend_book_path


@lru_cache
def load_story_element_hints(path: str = "config/story_element_hints.yaml") -> dict[str, list[str]]:
    config_path = resolve_backend_book_path(path)
    with config_path.open("r", encoding="utf-8") as file:
        payload = yaml.safe_load(file) or {}
    return payload.get("story_element_hints", {})
