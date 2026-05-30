from __future__ import annotations

from types import SimpleNamespace

import pytest

from app.agents.base import AgentResult
from app.agents.reviewer import MAX_RETRY, ReviewerAgent
from app.engines.llm import LLMResponse


class FakeReviewerLLM:
    def __init__(self, decisions: list[str]):
        self.config = SimpleNamespace(page_chunk_size=None, max_output_tokens=300)
        self.decisions = decisions

    async def generate_text(self, prompt: str, max_tokens: int) -> LLMResponse:
        return LLMResponse(text=self.decisions.pop(0), input_tokens=5, output_tokens=7)


class FakeWriterAgent:
    agent_name = "writer"

    def __init__(self):
        self.contexts: list[dict] = []
        self.calls = 0

    async def run(self, context: dict) -> AgentResult:
        self.contexts.append(context)
        self.calls += 1
        pages = [
            {**page, "text": f"rewritten {self.calls}"}
            if page["page_number"] in set(context.get("regenerate_pages", []))
            else page
            for page in context["pages"]
        ]
        return AgentResult(output={"pages": pages}, input_tokens=11, output_tokens=13, agent_name="writer")


class FakeAdapterAgent:
    agent_name = "adapter"

    def __init__(self):
        self.contexts: list[dict] = []

    async def run(self, context: dict) -> AgentResult:
        self.contexts.append(context)
        pages = [{**page, "text": f"adapted {page['text']}"} for page in context["pages"]]
        return AgentResult(output={"pages": pages, "age_group": "toddler"}, input_tokens=17, output_tokens=19, agent_name="adapter")


def _context() -> dict:
    return {
        "child_age": 5,
        "page_count": 3,
        "pages": [
            {"page_number": 1, "text": "safe 1", "illustration_hint": "hint"},
            {"page_number": 2, "text": "safe 2", "illustration_hint": "hint"},
            {"page_number": 3, "text": "safe 3", "illustration_hint": "hint"},
        ],
    }


@pytest.mark.asyncio
async def test_reviewer_passes_safe_pages_without_regeneration() -> None:
    writer = FakeWriterAgent()
    adapter = FakeAdapterAgent()
    reviewer = ReviewerAgent(
        model="test",
        llm_client=FakeReviewerLLM(['{"is_safe": true, "failed_pages": [], "review_notes": []}']),
        writer_agent=writer,
        adapter_agent=adapter,
    )

    result = await reviewer.run(_context())

    assert result.output["is_final"] is True
    assert result.output["retry_count"] == 0
    assert writer.contexts == []
    assert adapter.contexts == []


@pytest.mark.asyncio
async def test_reviewer_regenerates_and_adapts_only_failed_pages() -> None:
    writer = FakeWriterAgent()
    adapter = FakeAdapterAgent()
    reviewer = ReviewerAgent(
        model="test",
        llm_client=FakeReviewerLLM(
            [
                '{"is_safe": false, "failed_pages": [2], "review_notes": ["fix page 2"]}',
                '{"is_safe": true, "failed_pages": [], "review_notes": []}',
            ]
        ),
        writer_agent=writer,
        adapter_agent=adapter,
    )

    result = await reviewer.run(_context())

    assert result.output["is_final"] is True
    assert result.output["retry_count"] == 1
    assert writer.contexts[0]["regenerate_pages"] == [2]
    assert [page["page_number"] for page in adapter.contexts[0]["pages"]] == [2]


@pytest.mark.asyncio
async def test_reviewer_returns_latest_pages_when_retry_limit_is_exhausted() -> None:
    writer = FakeWriterAgent()
    adapter = FakeAdapterAgent()
    reviewer = ReviewerAgent(
        model="test",
        llm_client=FakeReviewerLLM(
            [
                '{"is_safe": false, "failed_pages": [2], "review_notes": ["fix"]}',
                '{"is_safe": false, "failed_pages": [2], "review_notes": ["fix"]}',
                '{"is_safe": false, "failed_pages": [2], "review_notes": ["fix"]}',
            ]
        ),
        writer_agent=writer,
        adapter_agent=adapter,
    )

    result = await reviewer.run(_context())

    assert result.output["is_final"] is False
    assert result.output["retry_count"] == MAX_RETRY
    assert [page["text"] for page in result.output["pages"]] == [
        "safe 1",
        "adapted rewritten 2",
        "safe 3",
    ]
