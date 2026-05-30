from __future__ import annotations

from app.agents.base import AgentResult, BaseAgent
from app.engines.prompts import build_planner_prompt, normalize_moral_category
from app.models.story import StoryBlueprint
from app.services.llm_parser import parse_json_model


class PlannerAgent(BaseAgent):
    agent_name = "planner"

    async def run(self, context: dict) -> AgentResult:
        normalized_moral = normalize_moral_category(context.get("moral"))
        planner_context = {**context, "normalized_moral": normalized_moral}
        prompt = build_planner_prompt(planner_context)
        response = await self._call_llm(
            prompt,
            max_tokens=self.llm_client.config.max_output_tokens,
        )
        raw_text = response.text
        input_tokens = response.input_tokens
        output_tokens = response.output_tokens

        child_name = context["child_name"]
        resolved_moral = (
            normalized_moral["label"]
            if normalized_moral and normalized_moral["category"] != "custom"
            else context.get("moral") or "함께하면 어려운 일도 해낼 수 있어"
        )
        fallback_blueprint = {
            "world": context.get("world") or "따뜻한 햇살이 비치는 작은 마을",
            "characters": [
                {
                    "name": child_name,
                    "role": "protagonist",
                    "traits": ["호기심", "용기"],
                },
                {
                    "name": "반짝이",
                    "role": "friend",
                    "traits": ["친절함", "재치"],
                },
            ],
            "conflict": context.get("conflict") or "마을의 소중한 빛이 하나씩 사라지고 있다",
            "narrative_flow": {
                "rising": context.get("narrative_flow")
                or f"{child_name}가 친구와 함께 문제를 알아보러 떠난다",
                "climax": f"{child_name}가 두려움을 이기고 빛의 비밀과 마주한다",
                "resolution": f"{child_name}가 친구와 힘을 모아 마을의 빛을 되찾는다",
            },
            "moral": resolved_moral,
            "moral_category": normalized_moral["category"] if normalized_moral else None,
            "tone": "warm",
        }
        try:
            if response.is_truncated:
                raise ValueError("Planner 응답이 max token 제한으로 잘렸습니다.")
            blueprint = parse_json_model(raw_text, StoryBlueprint).model_dump()
            if normalized_moral:
                blueprint["moral"] = normalized_moral["label"] if normalized_moral["category"] != "custom" else blueprint["moral"]
                blueprint["moral_category"] = normalized_moral["category"]
        except Exception:
            blueprint = fallback_blueprint

        return AgentResult(
            output={"blueprint": blueprint, "normalized_moral": normalized_moral},
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            agent_name=self.agent_name,
        )
