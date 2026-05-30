from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from pydantic import Field
import yaml

BACKEND_BOOK_DIR = Path(__file__).resolve().parents[2]


def resolve_backend_book_path(path: str | Path) -> Path:
    candidate = Path(path)
    if candidate.is_absolute():
        return candidate
    return BACKEND_BOOK_DIR / candidate


try:
    from pydantic_settings import BaseSettings, SettingsConfigDict
except ImportError:  # pragma: no cover
    from pydantic import BaseModel

    class BaseSettings(BaseModel):
        pass

    SettingsConfigDict = dict


@dataclass(frozen=True)
class PricingProfile:
    name: str
    input_cost_per_1m: float
    output_cost_per_1m: float


@dataclass(frozen=True)
class AgentLLMConfig:
    agent_name: str
    provider: str
    model: str
    temperature: float
    max_output_tokens: int
    page_chunk_size: int | None
    continuation_attempts: int
    pricing_profile: PricingProfile
    base_url: str | None
    api_key: str | None


class Settings(BaseSettings):
    anthropic_api_key: str = ""
    anthropic_base_url: str = "https://api.anthropic.com"

    openai_api_key: str = ""
    openai_base_url: str = "https://api.openai.com/v1"

    gemini_api_key: str = ""
    gemini_base_url: str = "https://generativelanguage.googleapis.com"

    total_token_cap: int = 100_000
    default_page_count: int = 8
    min_page_count: int = 5
    max_page_count: int = 12
    min_child_age: int = 2
    max_child_age: int = 8
    token_log_path: str = "logs/token_usage.log"
    llm_config_path: str = "config/llm_profiles.yaml"
    llm_profile_name: str = "anthropic_all"
    llm_provider_fallback_to_mock: bool = True
    usd_to_krw: float = 1380.0

    blocked_violence_keywords: list[str] = Field(
        default_factory=lambda: ["죽다", "피", "때리다", "찌르다", "죽여"]
    )
    blocked_horror_keywords: list[str] = Field(
        default_factory=lambda: ["귀신", "악마", "저주", "유령", "괴물"]
    )

    model_config = SettingsConfigDict(env_file=str(BACKEND_BOOK_DIR / ".env"), extra="ignore")

    def provider_credentials(self, provider: str) -> tuple[str | None, str | None]:
        if provider == "anthropic":
            return self.anthropic_api_key or None, self.anthropic_base_url or None
        if provider == "openai":
            return self.openai_api_key or None, self.openai_base_url or None
        if provider == "gemini":
            return self.gemini_api_key or None, self.gemini_base_url or None
        return None, None


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()


@lru_cache
def load_llm_profiles() -> dict:
    config_path = resolve_backend_book_path(settings.llm_config_path)
    with config_path.open("r", encoding="utf-8") as file:
        return yaml.safe_load(file) or {}


def get_active_llm_profile_name() -> str:
    return settings.llm_profile_name


def get_active_llm_profile_agents() -> dict[str, dict]:
    config = load_llm_profiles()
    presets = config.get("presets", {})
    selected_profile = presets.get(settings.llm_profile_name, {})
    return selected_profile.get("agents", config.get("agents", {}))


def is_mock_mode_enabled() -> bool:
    agents = get_active_llm_profile_agents()
    if not settings.llm_provider_fallback_to_mock:
        return False
    for agent_data in agents.values():
        provider = agent_data.get("provider")
        api_key, _ = settings.provider_credentials(provider)
        if not api_key:
            return True
    return False


def get_agent_llm_config(agent_name: str) -> AgentLLMConfig:
    config = load_llm_profiles()
    profile_name = settings.llm_profile_name
    presets = config.get("presets", {})
    selected_profile = presets.get(profile_name, {})

    # 하위 호환: preset이 없으면 루트 agents를 그대로 사용한다.
    agents = selected_profile.get("agents", config.get("agents", {}))
    agent_data = agents.get(agent_name)
    if not agent_data:
        raise KeyError(f"LLM agent 설정을 찾을 수 없습니다: {agent_name} (profile={profile_name})")

    pricing_profiles = config.get("pricing_profiles", {})
    pricing_profile_name = agent_data["pricing_profile"]
    pricing_data = pricing_profiles.get(pricing_profile_name)
    if not pricing_data:
        raise KeyError(f"가격 프로필을 찾을 수 없습니다: {pricing_profile_name}")

    provider = agent_data["provider"]
    api_key, base_url = settings.provider_credentials(provider)

    return AgentLLMConfig(
        agent_name=agent_name,
        provider=provider,
        model=agent_data["model"],
        temperature=float(agent_data.get("temperature", 0.2)),
        max_output_tokens=int(agent_data.get("max_output_tokens", 512)),
        page_chunk_size=(
            int(agent_data["page_chunk_size"])
            if agent_data.get("page_chunk_size") is not None
            else None
        ),
        continuation_attempts=int(agent_data.get("continuation_attempts", 1)),
        pricing_profile=PricingProfile(
            name=pricing_profile_name,
            input_cost_per_1m=float(pricing_data["input_cost_per_1m"]),
            output_cost_per_1m=float(pricing_data["output_cost_per_1m"]),
        ),
        base_url=base_url,
        api_key=api_key,
    )
