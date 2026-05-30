from pathlib import Path

from app.core import token_tracker
from app.core.token_tracker import TokenUsage, calculate_cost, log_usage


def test_calculate_cost_returns_expected_amounts() -> None:
    usage = calculate_cost(
        input_tokens=1_000_000,
        output_tokens=500_000,
        request_id="req12345",
        input_cost_per_1m=3.0,
        output_cost_per_1m=15.0,
    )

    assert usage == TokenUsage(
        request_id="req12345",
        input_tokens=1_000_000,
        output_tokens=500_000,
        cost_usd=10.5,
        cost_krw=14490.0,
    )


def test_log_usage_creates_log_file(tmp_path: Path, monkeypatch) -> None:
    log_file = tmp_path / "token_usage.log"
    monkeypatch.setattr(token_tracker.settings, "token_log_path", str(log_file))

    usage = TokenUsage(
        request_id="req99999",
        input_tokens=100,
        output_tokens=200,
        cost_usd=0.1234,
        cost_krw=170.292,
    )

    log_usage(usage)

    assert log_file.exists() is True
    assert "req99999" in log_file.read_text(encoding="utf-8")
