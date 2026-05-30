from __future__ import annotations

from app.agents.base import AgentResult, BaseAgent
from app.engines.prompts import build_structurer_prompt
from app.models.story import StorySkeleton
from app.services.llm_parser import parse_json_model

SCENE_TYPES = ("narration", "dialogue", "action")


class StructurerAgent(BaseAgent):
    agent_name = "structurer"

    async def run(self, context: dict) -> AgentResult:
        blueprint = context["blueprint"]
        prompt = build_structurer_prompt(blueprint)
        response = await self._call_llm(
            prompt,
            max_tokens=self.llm_client.config.max_output_tokens,
        )
        raw_text = response.text
        input_tokens = response.input_tokens
        output_tokens = response.output_tokens

        page_count = context["page_count"]
        protagonist = blueprint["characters"][0]["name"]
        friend = blueprint["characters"][1]["name"]

        pages = []
        for page_number in range(1, page_count + 1):
            summary = self._build_scene_summary(page_number, page_count, blueprint)
            characters = [protagonist] if page_number == 1 else [protagonist, friend]
            pages.append(
                {
                    "page_number": page_number,
                    "scene_type": SCENE_TYPES[(page_number - 1) % len(SCENE_TYPES)],
                    "scene_summary": summary,
                    "characters_in_scene": characters,
                }
            )

        fallback_skeleton = {
            "title": f'{protagonist}와 반짝이는 모험',
            "total_pages": page_count,
            "pages": pages,
        }
        try:
            if response.is_truncated:
                raise ValueError("Structurer 응답이 max token 제한으로 잘렸습니다.")
            skeleton = parse_json_model(raw_text, StorySkeleton).model_dump()
        except Exception:
            skeleton = fallback_skeleton
        return AgentResult(
            output={"skeleton": skeleton},
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            agent_name=self.agent_name,
        )

    def _build_scene_summary(self, page_number: int, page_count: int, blueprint: dict) -> str:
        if page_number == 1:
            return f'{blueprint["world"]}에서 주인공이 소개된다'
        if page_number == page_count:
            return blueprint["narrative_flow"]["resolution"]
        if page_number == page_count - 1:
            return blueprint["narrative_flow"]["climax"]
        return blueprint["narrative_flow"]["rising"]
