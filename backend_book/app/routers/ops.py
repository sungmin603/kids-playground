from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter

from app.core.config import get_active_llm_profile_agents, get_active_llm_profile_name, is_mock_mode_enabled

router = APIRouter(tags=["ops"])


@router.get("/health")
async def health_check() -> dict:
    return {
        "status": "ok",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "mock_mode": is_mock_mode_enabled(),
        "llm_profile_name": get_active_llm_profile_name(),
        "llm_agents": {
            agent_name: {
                "provider": agent_data.get("provider"),
                "model": agent_data.get("model"),
            }
            for agent_name, agent_data in get_active_llm_profile_agents().items()
        },
    }


@router.get("/ready")
async def readiness_check() -> dict:
    return {
        "status": "ready",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "mock_mode": is_mock_mode_enabled(),
        "llm_profile_name": get_active_llm_profile_name(),
    }
