from __future__ import annotations

import json
import re
from typing import TypeVar

from pydantic import BaseModel, TypeAdapter, ValidationError

ModelType = TypeVar("ModelType", bound=BaseModel)

JSON_BLOCK_PATTERN = re.compile(r"```(?:json)?\s*(\{.*?\}|\[.*?\])\s*```", re.DOTALL)


def extract_json_payload(text: str) -> str | None:
    stripped = text.strip()
    if not stripped:
        return None

    match = JSON_BLOCK_PATTERN.search(stripped)
    if match:
        return match.group(1).strip()

    object_start = stripped.find("{")
    object_end = stripped.rfind("}")
    if object_start != -1 and object_end != -1 and object_start < object_end:
        return stripped[object_start : object_end + 1]

    array_start = stripped.find("[")
    array_end = stripped.rfind("]")
    if array_start != -1 and array_end != -1 and array_start < array_end:
        return stripped[array_start : array_end + 1]

    return None


def parse_json_model(text: str, model_cls: type[ModelType]) -> ModelType:
    payload = extract_json_payload(text)
    if payload is None:
        raise ValueError("LLM 응답에서 JSON payload를 찾지 못했습니다.")
    return model_cls.model_validate_json(payload)


def parse_json_type(text: str, adapter: TypeAdapter):
    payload = extract_json_payload(text)
    if payload is None:
        raise ValueError("LLM 응답에서 JSON payload를 찾지 못했습니다.")
    return adapter.validate_json(payload)


def dump_json_schema(model_cls: type[BaseModel]) -> str:
    return json.dumps(model_cls.model_json_schema(), ensure_ascii=False, indent=2)


def is_validation_error(error: Exception) -> bool:
    return isinstance(error, (ValueError, ValidationError, json.JSONDecodeError))
