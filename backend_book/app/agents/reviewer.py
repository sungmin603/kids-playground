from __future__ import annotations

from fastapi import HTTPException

from app.agents.base import AgentResult, BaseAgent
from app.engines.prompts import build_reviewer_prompt
from app.models.story import ReviewerDecision
from app.services.llm_parser import parse_json_model
from app.services.content_filter import filter_content

MAX_RETRY = 2


class ReviewerAgent(BaseAgent):
    agent_name = "reviewer"

    def __init__(
        self,
        model: str,
        llm_client,
        writer_agent: BaseAgent,
        adapter_agent: BaseAgent,
    ):
        super().__init__(model=model, llm_client=llm_client)
        self.writer_agent = writer_agent
        self.adapter_agent = adapter_agent

    async def run(self, context: dict) -> AgentResult:
        total_input_tokens = 0
        total_output_tokens = 0

        for attempt in range(MAX_RETRY + 1):
            llm_failed_pages = []
            for chunk in self._chunk_list(context["pages"], self.llm_client.config.page_chunk_size):
                prompt = build_reviewer_prompt(chunk, context["child_age"])
                response = await self._call_llm(
                    prompt,
                    max_tokens=self.llm_client.config.max_output_tokens,
                )
                total_input_tokens += response.input_tokens
                total_output_tokens += response.output_tokens
                llm_failed_pages.extend(self._find_failed_pages_from_llm(response.text))
            failed_pages = sorted(set(self._find_failed_pages(context["pages"]) + llm_failed_pages))
            if not failed_pages and len(context["pages"]) == context["page_count"]:
                return AgentResult(
                    output={"is_final": True, "retry_count": attempt},
                    input_tokens=total_input_tokens,
                    output_tokens=total_output_tokens,
                    agent_name=self.agent_name,
                )

            if attempt == MAX_RETRY:
                raise HTTPException(status_code=500, detail="콘텐츠 검수 실패: 재시도 횟수 초과")

            context = await self._regenerate_failed_pages(context, failed_pages)

        raise HTTPException(status_code=500, detail="콘텐츠 검수 실패")

    def _find_failed_pages(self, pages: list[dict]) -> list[int]:
        failed_pages: list[int] = []
        for page in pages:
            result = filter_content(page["text"])
            if not result.is_safe:
                failed_pages.append(page["page_number"])
        return failed_pages

    def _find_failed_pages_from_llm(self, raw_text: str) -> list[int]:
        try:
            decision = parse_json_model(raw_text, ReviewerDecision)
        except Exception:
            return []
        if decision.is_safe:
            return []
        return decision.failed_pages

    async def _regenerate_failed_pages(self, context: dict, failed_pages: list[int]) -> dict:
        if not failed_pages:
            return context

        rewritten_context = {**context, "regenerate_pages": failed_pages}
        writer_result = await self.writer_agent.run(rewritten_context)
        adapted_context = {**rewritten_context, **writer_result.output}
        adapter_result = await self.adapter_agent.run(adapted_context)
        context.update(writer_result.output)
        context.update(adapter_result.output)
        return context
