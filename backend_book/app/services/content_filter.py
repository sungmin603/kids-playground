from __future__ import annotations

from dataclasses import dataclass
import logging

from app.core.config import settings

logger = logging.getLogger(__name__)

BLOCKED_KEYWORDS: dict[str, list[str]] = {
    "violence": settings.blocked_violence_keywords,
    "horror": settings.blocked_horror_keywords,
}


@dataclass
class FilterResult:
    is_safe: bool
    matched_keywords: list[str]


def _normalize_text(text: str) -> str:
    return "".join(text.lower().split())


def filter_content(text: str) -> FilterResult:
    normalized_text = _normalize_text(text)
    matched_keywords: list[str] = []

    for keywords in BLOCKED_KEYWORDS.values():
        for keyword in keywords:
            normalized_keyword = _normalize_text(keyword)
            if normalized_keyword and normalized_keyword in normalized_text:
                matched_keywords.append(keyword)

    if matched_keywords:
        logger.warning("콘텐츠 필터 차단 키워드 감지: %s", matched_keywords)

    return FilterResult(is_safe=not matched_keywords, matched_keywords=matched_keywords)
