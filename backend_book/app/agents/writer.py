from __future__ import annotations

from app.agents.base import AgentResult, BaseAgent
from app.engines.prompts import build_writer_prompt
from app.models.story import StoryPagesPayload
from app.services.llm_parser import parse_json_model


class WriterAgent(BaseAgent):
    agent_name = "writer"

    async def run(self, context: dict) -> AgentResult:
        skeleton = context["skeleton"]
        blueprint = context["blueprint"]
        regenerate_pages = set(context.get("regenerate_pages") or [])
        skeleton_pages = skeleton["pages"]
        if regenerate_pages:
            skeleton_pages = [
                page for page in skeleton_pages if page["page_number"] in regenerate_pages
            ]

        input_tokens = 0
        output_tokens = 0
        pages: list[dict] = []
        page_chunks = self._chunk_list(skeleton_pages, self.llm_client.config.page_chunk_size)

        for chunk in page_chunks:
            chunk_skeleton = {
                **skeleton,
                "pages": chunk,
                "total_pages": len(chunk),
            }
            prompt = build_writer_prompt(chunk_skeleton, blueprint)
            response = await self._call_llm(
                prompt,
                max_tokens=self.llm_client.config.max_output_tokens,
            )
            input_tokens += response.input_tokens
            output_tokens += response.output_tokens

            fallback_pages = []
            for page in chunk:
                scene_summary = page["scene_summary"]
                page_number = page["page_number"]
                text = (
                    f'{blueprint["characters"][0]["name"]}는 {scene_summary}. '
                    f'{blueprint["characters"][1]["name"]}도 함께하며 작은 단서를 하나씩 찾았다.'
                )
                fallback_pages.append(
                    {
                        "page_number": page_number,
                        "text": text,
                        "illustration_hint": f"warm watercolor, page {page_number}, {scene_summary}",
                    }
                )

            try:
                if response.is_truncated:
                    raise ValueError("Writer 응답이 max token 제한으로 잘렸습니다.")
                parsed_pages = parse_json_model(response.text, StoryPagesPayload).model_dump()["pages"]
            except Exception:
                parsed_pages = fallback_pages
            pages.extend(parsed_pages)

        if regenerate_pages:
            pages = self._merge_regenerated_pages(context.get("pages", []), pages)

        return AgentResult(
            output={"pages": pages},
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            agent_name=self.agent_name,
        )

    def _merge_regenerated_pages(
        self,
        existing_pages: list[dict],
        regenerated_pages: list[dict],
    ) -> list[dict]:
        page_by_number = {page["page_number"]: page for page in existing_pages}
        for page in regenerated_pages:
            page_by_number[page["page_number"]] = page
        return [page_by_number[number] for number in sorted(page_by_number)]
