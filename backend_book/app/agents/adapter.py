from __future__ import annotations

from app.agents.base import AgentResult, BaseAgent
from app.engines.prompts import AGE_GUIDELINES, build_adapter_prompt
from app.models.story import AgeGroup, StoryPagesPayload
from app.services.llm_parser import parse_json_model


class AdapterAgent(BaseAgent):
    agent_name = "adapter"

    async def run(self, context: dict) -> AgentResult:
        pages = context["pages"]
        age_group = self._resolve_age_group(context["child_age"])
        input_tokens = 0
        output_tokens = 0
        adapted_pages: list[dict] = []
        page_chunks = self._chunk_list(pages, self.llm_client.config.page_chunk_size)

        for chunk in page_chunks:
            prompt = build_adapter_prompt(chunk, age_group)
            response = await self._call_llm(
                prompt,
                max_tokens=self.llm_client.config.max_output_tokens,
            )
            input_tokens += response.input_tokens
            output_tokens += response.output_tokens

            fallback_pages = []
            for page in chunk:
                fallback_pages.append(
                    {
                        **page,
                        "text": self._adapt_text(page["text"], age_group),
                    }
                )
            try:
                if response.is_truncated:
                    raise ValueError("Adapter 응답이 max token 제한으로 잘렸습니다.")
                parsed_pages = parse_json_model(response.text, StoryPagesPayload).model_dump()["pages"]
            except Exception:
                parsed_pages = fallback_pages
            adapted_pages.extend(parsed_pages)

        return AgentResult(
            output={"pages": adapted_pages, "age_group": age_group.value, "age_guideline": AGE_GUIDELINES[age_group]},
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            agent_name=self.agent_name,
        )

    def _resolve_age_group(self, child_age: int) -> AgeGroup:
        if child_age <= 4:
            return AgeGroup.TODDLER
        if child_age <= 6:
            return AgeGroup.PRESCHOOL
        return AgeGroup.EARLY

    def _adapt_text(self, text: str, age_group: AgeGroup) -> str:
        if age_group == AgeGroup.TODDLER:
            return "토닥토닥. " + text.replace("작은 단서를 하나씩 찾았다.", "찾았어요. 반짝반짝.")
        if age_group == AgeGroup.PRESCHOOL:
            return text + " 그래서 모두가 안심했어요."
        return text + " 그 순간 마음속 용기도 함께 자라났어요."
