import pytest
from fastapi import HTTPException

from app.agents.base import AgentResult
from app.models.story import StoryRequest
from app.services.story_service import StoryService


class SafePipeline:
    async def run(self, story_input: StoryRequest, request_id: str):
        from app.models.story import StoryResponse

        return StoryResponse(
            request_id=request_id,
            child_name=story_input.child_name,
            child_age=story_input.child_age,
            age_group=story_input.age_group,
            blueprint={
                "world": "숲속",
                "characters": [{"name": story_input.child_name, "role": "protagonist", "traits": ["용기"]}],
                "conflict": "빛이 사라졌다",
                "narrative_flow": {
                    "rising": "모험을 떠난다",
                    "climax": "비밀을 마주한다",
                    "resolution": "문제를 해결한다",
                },
                "moral": "용기",
                "tone": "warm",
            },
            pages=[{"page_number": i, "text": "안전한 이야기예요.", "illustration_hint": "warm"} for i in range(1, story_input.page_count + 1)],
            total_pages=story_input.page_count,
            pipeline_tokens={
                "planner": {"input": 10, "output": 10},
                "structurer": {"input": 10, "output": 10},
                "writer": {"input": 10, "output": 10},
                "adapter": {"input": 10, "output": 10},
                "reviewer": {"input": 10, "output": 10},
            },
            total_input_tokens=50,
            total_output_tokens=50,
            retry_count=0,
        )


class FailingPipeline:
    async def run(self, story_input: StoryRequest, request_id: str):
        raise HTTPException(status_code=500, detail="콘텐츠 검수 실패: 재시도 횟수 초과")


@pytest.mark.asyncio
async def test_generate_story_returns_response_and_logs(monkeypatch, tmp_path) -> None:
    from app.core import token_tracker

    monkeypatch.setattr(token_tracker.settings, "token_log_path", str(tmp_path / "usage.log"))
    service = StoryService(pipeline=SafePipeline())

    response = await service.generate_story(StoryRequest(child_name="지우", child_age=3, page_count=5))

    assert response.child_name == "지우"
    assert response.total_pages == 5
    assert (tmp_path / "usage.log").exists() is True


@pytest.mark.asyncio
async def test_generate_story_raises_http_exception_when_pipeline_fails() -> None:
    service = StoryService(pipeline=FailingPipeline())

    with pytest.raises(HTTPException) as error:
        await service.generate_story(StoryRequest(child_name="지우", child_age=3, page_count=5))

    assert error.value.status_code == 500
