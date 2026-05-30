from __future__ import annotations

from dataclasses import asdict, dataclass
import json

from app.core.config import get_agent_llm_config, resolve_backend_book_path, settings


@dataclass
class TokenUsage:
    request_id: str
    input_tokens: int
    output_tokens: int
    cost_usd: float
    cost_krw: float


def calculate_cost(
    input_tokens: int,
    output_tokens: int,
    request_id: str,
    input_cost_per_1m: float,
    output_cost_per_1m: float,
) -> TokenUsage:
    cost_usd = (input_tokens / 1_000_000 * input_cost_per_1m) + (
        output_tokens / 1_000_000 * output_cost_per_1m
    )
    cost_krw = cost_usd * settings.usd_to_krw
    return TokenUsage(
        request_id=request_id,
        input_tokens=input_tokens,
        output_tokens=output_tokens,
        cost_usd=round(cost_usd, 8),
        cost_krw=round(cost_krw, 4),
    )


def calculate_pipeline_cost(
    request_id: str,
    pipeline_tokens: dict[str, dict[str, int]],
) -> TokenUsage:
    total_input_tokens = 0
    total_output_tokens = 0
    total_cost_usd = 0.0

    for agent_name, token_count in pipeline_tokens.items():
        agent_config = get_agent_llm_config(agent_name)
        usage = calculate_cost(
            input_tokens=token_count["input"],
            output_tokens=token_count["output"],
            request_id=request_id,
            input_cost_per_1m=agent_config.pricing_profile.input_cost_per_1m,
            output_cost_per_1m=agent_config.pricing_profile.output_cost_per_1m,
        )
        total_input_tokens += usage.input_tokens
        total_output_tokens += usage.output_tokens
        total_cost_usd += usage.cost_usd

    return TokenUsage(
        request_id=request_id,
        input_tokens=total_input_tokens,
        output_tokens=total_output_tokens,
        cost_usd=round(total_cost_usd, 8),
        cost_krw=round(total_cost_usd * settings.usd_to_krw, 4),
    )


def log_usage(usage: TokenUsage) -> None:
    log_path = resolve_backend_book_path(settings.token_log_path)
    log_path.parent.mkdir(parents=True, exist_ok=True)
    with log_path.open("a", encoding="utf-8") as file:
        file.write(json.dumps(asdict(usage), ensure_ascii=False) + "\n")
