from __future__ import annotations

from types import SimpleNamespace

import pytest

from app.agents.writer import WriterAgent
from app.engines.llm import LLMResponse


class FakeLLMClient:
    def __init__(self, responses: list[str]):
        self.config = SimpleNamespace(page_chunk_size=None, max_output_tokens=500)
        self.responses = responses
        self.prompts: list[str] = []

    async def generate_text(self, prompt: str, max_tokens: int) -> LLMResponse:
        self.prompts.append(prompt)
        text = self.responses.pop(0)
        return LLMResponse(text=text, input_tokens=10, output_tokens=20)


def _context() -> dict:
    return {
        "blueprint": {
            "characters": [
                {"name": "Hero", "role": "protagonist", "traits": ["kind"]},
                {"name": "Friend", "role": "helper", "traits": ["bright"]},
            ],
            "moral": "kindness",
        },
        "skeleton": {
            "pages": [
                {"page_number": 1, "scene_summary": "scene 1"},
                {"page_number": 2, "scene_summary": "scene 2"},
                {"page_number": 3, "scene_summary": "scene 3"},
                {"page_number": 4, "scene_summary": "scene 4"},
            ],
        },
        "pages": [
            {"page_number": 1, "text": "old 1", "illustration_hint": "old"},
            {"page_number": 2, "text": "old 2", "illustration_hint": "old"},
            {"page_number": 3, "text": "old 3", "illustration_hint": "old"},
            {"page_number": 4, "text": "old 4", "illustration_hint": "old"},
        ],
    }


@pytest.mark.asyncio
async def test_writer_generates_all_pages_without_regeneration_filter() -> None:
    client = FakeLLMClient(
        [
            """
            {"pages":[
              {"page_number":1,"text":"new 1","illustration_hint":"hint 1"},
              {"page_number":2,"text":"new 2","illustration_hint":"hint 2"},
              {"page_number":3,"text":"new 3","illustration_hint":"hint 3"},
              {"page_number":4,"text":"new 4","illustration_hint":"hint 4"}
            ]}
            """
        ]
    )
    agent = WriterAgent(model="test", llm_client=client)

    result = await agent.run(_context())

    assert [page["text"] for page in result.output["pages"]] == ["new 1", "new 2", "new 3", "new 4"]
    assert len(client.prompts) == 1
    assert "scene 1" in client.prompts[0]
    assert "scene 4" in client.prompts[0]


@pytest.mark.asyncio
async def test_writer_regenerates_only_requested_pages_and_merges_them() -> None:
    client = FakeLLMClient(
        [
            """
            {"pages":[
              {"page_number":2,"text":"new 2","illustration_hint":"hint 2"},
              {"page_number":4,"text":"new 4","illustration_hint":"hint 4"}
            ]}
            """
        ]
    )
    agent = WriterAgent(model="test", llm_client=client)
    context = {**_context(), "regenerate_pages": [2, 4]}

    result = await agent.run(context)

    assert [page["text"] for page in result.output["pages"]] == ["old 1", "new 2", "old 3", "new 4"]
    assert len(client.prompts) == 1
    assert "scene 1" not in client.prompts[0]
    assert "scene 2" in client.prompts[0]
    assert "scene 3" not in client.prompts[0]
    assert "scene 4" in client.prompts[0]
