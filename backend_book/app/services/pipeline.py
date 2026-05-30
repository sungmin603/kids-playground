from __future__ import annotations

from fastapi import HTTPException

from app.agents.adapter import AdapterAgent
from app.agents.planner import PlannerAgent
from app.agents.reviewer import ReviewerAgent
from app.agents.structurer import StructurerAgent
from app.agents.writer import WriterAgent
from app.core.config import get_agent_llm_config, settings
from app.engines.llm import create_llm_client
from app.models.story import StoryRequest, StoryResponse, TokenCount


class StoryPipeline:
    def __init__(self) -> None:
        # 파이프라인 단계 순서 고정:
        # 1) Planner    - 부분 입력을 바탕으로 전체 동화 청사진을 설계한다.
        # 2) Structurer - 청사진을 페이지 단위 장면 구조로 분해한다.
        # 3) Writer     - 장면 구조를 바탕으로 페이지별 본문과 삽화 힌트를 작성한다.
        # 4) Adapter    - 작성된 본문을 아동 나이에 맞는 언어 수준으로 조정한다.
        # 5) Reviewer   - 안전성, 페이지 일관성, 재시도 여부를 최종 검수한다.
        #
        # 향후 흐름을 수정할 때는 아래 self.agents 순서와 Reviewer의 재생성 의존성
        # (Writer/Adapter 재호출)까지 함께 확인해야 한다.
        planner_config = get_agent_llm_config("planner")
        structurer_config = get_agent_llm_config("structurer")
        writer_config = get_agent_llm_config("writer")
        adapter_config = get_agent_llm_config("adapter")
        reviewer_config = get_agent_llm_config("reviewer")

        writer_agent = WriterAgent(
            model=writer_config.model,
            llm_client=create_llm_client(writer_config),
        )
        adapter_agent = AdapterAgent(
            model=adapter_config.model,
            llm_client=create_llm_client(adapter_config),
        )
        self.agents = [
            PlannerAgent(
                model=planner_config.model,
                llm_client=create_llm_client(planner_config),
            ),
            StructurerAgent(
                model=structurer_config.model,
                llm_client=create_llm_client(structurer_config),
            ),
            writer_agent,
            adapter_agent,
            ReviewerAgent(
                model=reviewer_config.model,
                llm_client=create_llm_client(reviewer_config),
                writer_agent=writer_agent,
                adapter_agent=adapter_agent,
            ),
        ]

    async def run(self, story_input: StoryRequest, request_id: str) -> StoryResponse:
        # 초기 context는 사용자 입력이며, 각 Agent의 output이 여기에 누적된다.
        context = story_input.model_dump()
        token_log: dict[str, dict[str, int]] = {}

        for agent in self.agents:
            # 각 Agent는 현재까지 누적된 context를 읽고 자신의 결과만 추가한다.
            result = await agent.run(context)
            context.update(result.output)
            token_log[result.agent_name] = {
                "input": result.input_tokens,
                "output": result.output_tokens,
            }

        # 모든 Agent 실행 후 요청 단위 총 토큰 사용량을 계산한다.
        total_input_tokens = sum(item["input"] for item in token_log.values())
        total_output_tokens = sum(item["output"] for item in token_log.values())

        if total_input_tokens + total_output_tokens > settings.total_token_cap:
            raise HTTPException(status_code=500, detail="토큰 사용량이 제한을 초과했습니다.")

        # 최종 응답은 Reviewer까지 반영된 context를 기준으로 구성한다.
        return StoryResponse(
            request_id=request_id,
            child_name=story_input.child_name,
            child_age=story_input.child_age,
            age_group=context["age_group"],
            blueprint=context["blueprint"],
            pages=context["pages"],
            total_pages=len(context["pages"]),
            pipeline_tokens={name: TokenCount(**counts) for name, counts in token_log.items()},
            total_input_tokens=total_input_tokens,
            total_output_tokens=total_output_tokens,
            retry_count=context.get("retry_count", 0),
        )
