from __future__ import annotations

import asyncio
from abc import ABC, abstractmethod
from dataclasses import dataclass

from app.core.config import AgentLLMConfig, settings


@dataclass
class LLMResponse:
    text: str
    input_tokens: int
    output_tokens: int
    finish_reason: str | None = None
    is_truncated: bool = False


class BaseLLMClient(ABC):
    def __init__(self, config: AgentLLMConfig):
        self.config = config

    @abstractmethod
    async def generate_text(self, prompt: str, max_tokens: int) -> LLMResponse:
        ...


class MockLLMClient(BaseLLMClient):
    async def generate_text(self, prompt: str, max_tokens: int) -> LLMResponse:
        input_tokens = max(1, len(prompt) // 4)
        output_tokens = min(max_tokens, max(32, len(prompt) // 6))
        return LLMResponse(
            text=prompt,
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            finish_reason="end_turn",
            is_truncated=False,
        )


class AnthropicLLMClient(BaseLLMClient):
    async def generate_text(self, prompt: str, max_tokens: int) -> LLMResponse:
        return await asyncio.to_thread(self._generate_sync, prompt, max_tokens)

    def _generate_sync(self, prompt: str, max_tokens: int) -> LLMResponse:
        import anthropic

        client_kwargs: dict[str, str] = {}
        if self.config.api_key:
            client_kwargs["api_key"] = self.config.api_key
        if self.config.base_url:
            client_kwargs["base_url"] = self.config.base_url

        client = anthropic.Anthropic(**client_kwargs)
        message = client.messages.create(
            model=self.config.model,
            max_tokens=max_tokens,
            temperature=self.config.temperature,
            messages=[{"role": "user", "content": prompt}],
        )
        text = "".join(
            block.text for block in message.content if getattr(block, "type", None) == "text"
        )
        usage = getattr(message, "usage", None)
        return LLMResponse(
            text=text,
            input_tokens=getattr(usage, "input_tokens", max(1, len(prompt) // 4)),
            output_tokens=getattr(usage, "output_tokens", max(1, len(text) // 4)),
            finish_reason=getattr(message, "stop_reason", None),
            is_truncated=getattr(message, "stop_reason", None) == "max_tokens",
        )


class OpenAILLMClient(BaseLLMClient):
    async def generate_text(self, prompt: str, max_tokens: int) -> LLMResponse:
        return await asyncio.to_thread(self._generate_sync, prompt, max_tokens)

    def _generate_sync(self, prompt: str, max_tokens: int) -> LLMResponse:
        from openai import OpenAI

        client_kwargs: dict[str, str] = {}
        if self.config.api_key:
            client_kwargs["api_key"] = self.config.api_key
        if self.config.base_url:
            client_kwargs["base_url"] = self.config.base_url

        client = OpenAI(**client_kwargs)
        response = client.responses.create(
            model=self.config.model,
            input=prompt,
            max_output_tokens=max_tokens,
        )
        text = getattr(response, "output_text", "") or ""
        usage = getattr(response, "usage", None)
        status = getattr(response, "status", None)
        incomplete_details = getattr(response, "incomplete_details", None)
        incomplete_reason = getattr(incomplete_details, "reason", None) if incomplete_details else None
        return LLMResponse(
            text=text,
            input_tokens=getattr(usage, "input_tokens", max(1, len(prompt) // 4)),
            output_tokens=getattr(usage, "output_tokens", max(1, len(text) // 4)),
            finish_reason=incomplete_reason or status,
            is_truncated=status == "incomplete" and incomplete_reason in {"max_output_tokens", "max_tokens"},
        )


class GeminiLLMClient(BaseLLMClient):
    async def generate_text(self, prompt: str, max_tokens: int) -> LLMResponse:
        return await asyncio.to_thread(self._generate_sync, prompt, max_tokens)

    def _generate_sync(self, prompt: str, max_tokens: int) -> LLMResponse:
        from google import genai
        from google.genai import types

        client_kwargs: dict[str, object] = {}
        if self.config.api_key:
            client_kwargs["api_key"] = self.config.api_key

        # Gemini SDK는 기본 endpoint 해석을 내부에서 처리한다.
        # 일반 AI Studio endpoint를 직접 base_url로 주입하면 환경에 따라 연결 오류가 날 수 있어
        # 기본값을 우선 사용하고, 명시적으로 커스텀 경로가 필요한 경우에만 http_options를 건다.
        if self.config.base_url and self.config.base_url not in {
            "https://generativelanguage.googleapis.com",
            "https://generativelanguage.googleapis.com/",
        }:
            client_kwargs["http_options"] = types.HttpOptions(base_url=self.config.base_url)

        client = genai.Client(**client_kwargs)
        response = client.models.generate_content(
            model=self.config.model,
            contents=prompt,
            config=types.GenerateContentConfig(
                temperature=self.config.temperature,
                max_output_tokens=max_tokens,
            ),
        )
        usage = getattr(response, "usage_metadata", None)
        input_tokens = getattr(usage, "prompt_token_count", max(1, len(prompt) // 4))
        output_tokens = getattr(usage, "candidates_token_count", max(1, len(response.text or "") // 4))
        candidates = getattr(response, "candidates", None) or []
        finish_reason = None
        if candidates:
            finish_reason = str(getattr(candidates[0], "finish_reason", None))
        return LLMResponse(
            text=getattr(response, "text", "") or "",
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            finish_reason=finish_reason,
            is_truncated=finish_reason is not None and "MAX_TOKENS" in finish_reason,
        )


def create_llm_client(config: AgentLLMConfig) -> BaseLLMClient:
    if settings.llm_provider_fallback_to_mock and not config.api_key:
        return MockLLMClient(config)

    if config.provider == "anthropic":
        return AnthropicLLMClient(config)
    if config.provider == "openai":
        return OpenAILLMClient(config)
    if config.provider == "gemini":
        return GeminiLLMClient(config)
    return MockLLMClient(config)
