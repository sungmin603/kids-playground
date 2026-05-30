from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass

from fastapi import HTTPException

from app.engines.llm import BaseLLMClient, LLMResponse

@dataclass
class AgentResult:
    output: dict
    input_tokens: int
    output_tokens: int
    agent_name: str


class BaseAgent(ABC):
    agent_name: str

    def __init__(self, model: str, llm_client: BaseLLMClient):
        self.model = model
        self.llm_client = llm_client

    @abstractmethod
    async def run(self, context: dict) -> AgentResult:
        ...

    async def _call_llm(self, prompt: str, max_tokens: int) -> LLMResponse:
        try:
            return await self.llm_client.generate_text(prompt=prompt, max_tokens=max_tokens)
        except HTTPException:
            raise
        except Exception as error:
            provider = getattr(self.llm_client.config, "provider", "unknown")
            model = getattr(self.llm_client.config, "model", self.model)
            raise HTTPException(
                status_code=503,
                detail=(
                    f"외부 LLM 호출에 실패했습니다. "
                    f"agent={self.agent_name}, provider={provider}, model={model}, 원인={error}"
                ),
            ) from error

    def _chunk_list(self, items: list[dict], chunk_size: int | None) -> list[list[dict]]:
        if not chunk_size or chunk_size <= 0:
            return [items]
        return [items[index : index + chunk_size] for index in range(0, len(items), chunk_size)]
