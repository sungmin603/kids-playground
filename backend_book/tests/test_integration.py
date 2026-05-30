import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from main import app


client = TestClient(app)


@pytest.fixture(autouse=True)
def force_mock_mode_for_tests(monkeypatch) -> None:
    monkeypatch.setattr(settings, "llm_provider_fallback_to_mock", True)
    monkeypatch.setattr(settings, "anthropic_api_key", "")
    monkeypatch.setattr(settings, "openai_api_key", "")
    monkeypatch.setattr(settings, "gemini_api_key", "")


def test_generate_story_returns_toddler_story() -> None:
    response = client.post(
        "/story/generate",
        json={
            "child_name": "지우",
            "child_age": 3,
            "page_count": 6,
            "moral": "가족 사랑",
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert data["age_group"] == "toddler"
    assert len(data["pages"]) == 6
    assert data["retry_count"] == 0


def test_generate_story_returns_preschool_story() -> None:
    response = client.post(
        "/story/generate",
        json={
            "child_name": "하린",
            "child_age": 6,
            "page_count": 8,
            "moral": "용기",
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert data["age_group"] == "preschool"
    assert len(data["pages"]) == 8
    assert data["blueprint"]["moral_category"] == "courage"


def test_generate_story_rejects_age_out_of_range() -> None:
    response = client.post(
        "/story/generate",
        json={"child_name": "지우", "child_age": 10, "page_count": 6},
    )

    assert response.status_code == 422


def test_get_story_options_returns_defaults() -> None:
    response = client.get("/story/options")

    assert response.status_code == 200
    data = response.json()
    assert data["page_count"]["default"] == 8
    assert "courage" in data["moral_categories"]
    assert data["moral_categories"]["courage"]["label"] == "용기"
    assert "world_examples" in data["story_element_hints"]
    assert "character_examples" in data["story_element_hints"]
    assert "mock_mode" in data
    assert "llm_profile_name" in data
    assert "llm_agents" in data
    assert "planner" in data["llm_agents"]


def test_generate_story_normalizes_moral_synonym() -> None:
    response = client.post(
        "/story/generate",
        json={
            "child_name": "민호",
            "child_age": 7,
            "page_count": 6,
            "moral": "도전정신",
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert data["blueprint"]["moral"] == "용기"
    assert data["blueprint"]["moral_category"] == "courage"


def test_openapi_includes_story_request_examples() -> None:
    response = client.get("/openapi.json")

    assert response.status_code == 200
    data = response.json()
    examples = data["paths"]["/story/generate"]["post"]["requestBody"]["content"]["application/json"]["examples"]
    assert "minimal" in examples
    assert "family_love" in examples
    assert "friendship_courage" in examples


def test_health_and_middleware_headers() -> None:
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert "mock_mode" in response.json()
    assert "llm_profile_name" in response.json()
    assert "llm_agents" in response.json()
    assert "X-Request-ID" in response.headers
    assert "X-Process-Time" in response.headers
