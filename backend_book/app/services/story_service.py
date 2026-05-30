from __future__ import annotations

from uuid import uuid4

from app.core.config import get_active_llm_profile_agents, get_active_llm_profile_name, is_mock_mode_enabled
from app.core.story_hints import load_story_element_hints
from app.core.token_tracker import calculate_pipeline_cost, log_usage
from app.engines.prompts import MORAL_CATEGORIES
from app.models.story import StoryOptionsResponse, StoryRequest, StoryResponse
from app.services.pipeline import StoryPipeline


class StoryService:
    def __init__(self, pipeline: StoryPipeline | None = None) -> None:
        self.pipeline = pipeline or StoryPipeline()

    async def generate_story(self, req: StoryRequest) -> StoryResponse:
        # 1단계: 요청 단위 추적을 위해 request_id를 먼저 발급한다.
        request_id = uuid4().hex[:8]

        # 2단계: StoryPipeline이 Planner → Structurer → Writer → Adapter → Reviewer
        # 순서로 각 에이전트를 실행하며 최종 StoryResponse를 만든다.
        response = await self.pipeline.run(req, request_id=request_id)

        # 3단계: 에이전트별 토큰 사용량을 합산해 비용을 계산한다.
        usage = calculate_pipeline_cost(
            request_id=response.request_id,
            pipeline_tokens={
                agent_name: {
                    "input": token_count.input,
                    "output": token_count.output,
                }
                for agent_name, token_count in response.pipeline_tokens.items()
            },
        )

        # 4단계: 요청별 비용/토큰 로그를 남긴 뒤 응답을 반환한다.
        log_usage(usage)
        return response

    async def get_story_options(self) -> StoryOptionsResponse:
        active_agents = get_active_llm_profile_agents()
        return StoryOptionsResponse(
            story_element_hints=load_story_element_hints(),
            moral_categories=MORAL_CATEGORIES,
            mock_mode=is_mock_mode_enabled(),
            llm_profile_name=get_active_llm_profile_name(),
            llm_agents={
                agent_name: {
                    "provider": agent_data.get("provider"),
                    "model": agent_data.get("model"),
                    "max_output_tokens": agent_data.get("max_output_tokens"),
                    "page_chunk_size": agent_data.get("page_chunk_size"),
                }
                for agent_name, agent_data in active_agents.items()
            },
            age_range={"min": 2, "max": 8},
            page_count={"min": 5, "max": 12, "default": 8},
        )
