from __future__ import annotations

from app.models.story import AgeGroup, ReviewerDecision, StoryBlueprint, StoryPagesPayload, StorySkeleton
from app.services.llm_parser import dump_json_schema


AGE_GUIDELINES = {
    AgeGroup.TODDLER: "문장당 10단어 이하, 반복 구조, 의성어와 의태어를 포함한다.",
    AgeGroup.PRESCHOOL: "원인과 결과가 드러나는 쉬운 문장으로 작성한다.",
    AgeGroup.EARLY: "갈등과 해결, 감정 변화를 조금 더 풍부하게 표현한다.",
}

MORAL_CATEGORIES = {
    "courage": {
        "label": "용기",
        "examples": ["용기", "도전", "두려움을 이겨내기"],
        "aliases": ["용감", "도전정신", "담대함", "자신감", "씩씩함"],
    },
    "love": {
        "label": "사랑",
        "examples": ["가족 사랑", "이웃 사랑", "배려"],
        "aliases": ["사랑", "가족", "가족애", "애정", "돌봄"],
    },
    "friendship": {
        "label": "우정",
        "examples": ["우정", "협력", "함께 해결하기"],
        "aliases": ["친구", "협동", "협력", "함께", "동료애"],
    },
    "wisdom": {
        "label": "지혜",
        "examples": ["지혜", "침착함", "생각하고 행동하기"],
        "aliases": ["슬기", "현명함", "판단력", "통찰", "신중함"],
    },
    "justice": {
        "label": "권선징악",
        "examples": ["권선징악", "정직함", "바른 선택"],
        "aliases": ["정의", "정직", "공정", "바른 선택", "착한 일", "선과 악"],
    },
    "ethics": {
        "label": "도덕",
        "examples": ["예절", "책임감", "약속 지키기"],
        "aliases": ["도덕", "예절", "책임", "규칙", "배려심", "약속"],
    },
}


def _format_moral_categories() -> str:
    lines = []
    for item in MORAL_CATEGORIES.values():
        lines.append(f'- {item["label"]}: {", ".join(item["examples"])}')
    return "\n".join(lines)


def _normalize_moral_text(value: str) -> str:
    return "".join(value.lower().split())


def normalize_moral_category(moral: str | None) -> dict[str, str] | None:
    if not moral:
        return None

    normalized_moral = _normalize_moral_text(moral)
    for key, item in MORAL_CATEGORIES.items():
        candidates = [item["label"], *item["examples"], *item.get("aliases", [])]
        for candidate in candidates:
            if _normalize_moral_text(candidate) in normalized_moral or normalized_moral in _normalize_moral_text(candidate):
                return {
                    "category": key,
                    "label": item["label"],
                    "original": moral,
                }

    return {
        "category": "custom",
        "label": moral,
        "original": moral,
    }


def build_planner_prompt(story_input: dict) -> str:
    moral_input = story_input.get("moral") or "미입력"
    normalized_moral = story_input.get("normalized_moral")
    return (
        "당신은 아동용 동화의 전체 설계를 맡는 Planner Agent입니다.\n"
        "부모 입력을 바탕으로 아이가 이해하기 쉬운 한국어 동화 청사진을 설계하세요.\n"
        "반드시 아래 5개 항목을 빠짐없이 설계하고, 입력이 비어 있으면 맥락에 맞게 안전하게 보완하세요.\n"
        "1. World (세계관): 이야기의 배경, 분위기, 규칙을 분명히 설계할 것.\n"
        "2. Character (주인공/등장인물): 주인공과 조연의 이름, 역할, 성격을 구체화할 것.\n"
        "3. Conflict (문제/사건): 아이가 이해할 수 있는 분명한 문제를 설정할 것.\n"
        "4. Narrative Flow (기승전결 구조): 시작-전개-절정-해결이 자연스럽게 이어지도록 설계할 것.\n"
        "5. Moral (교훈): 이야기 전체를 관통하는 가치가 마지막 해결과 감정선에 반영되도록 설계할 것.\n"
        "설계 원칙:\n"
        "- child_name과 child_age를 중심으로 이야기 난이도와 감정선을 조절할 것.\n"
        "- 폭력, 공포, 혐오, 절망적인 결말은 피하고 따뜻하고 안전한 전개를 유지할 것.\n"
        "- moral이 입력되면 그 주제를 가장 우선해서 반영하되, 교훈을 설교처럼 직접 나열하지 말고 사건과 선택으로 드러낼 것.\n"
        "- moral이 아래 카테고리 중 하나이거나 유사 표현이면 해당 의미를 중심 가치로 해석할 것.\n"
        f"{_format_moral_categories()}\n"
        f"- 현재 moral의 정규화 결과: {normalized_moral}\n"
        "- narrative_flow가 한 줄 힌트로 들어와도 rising, climax, resolution으로 분해해서 설계할 것.\n"
        "- 출력은 이후 Structurer와 Writer가 바로 사용할 수 있는 일관된 청사진이라고 가정하고 설계할 것.\n"
        "- 반드시 JSON 하나만 반환하고, 설명 문장은 쓰지 말 것.\n"
        f"출력 JSON Schema:\n{dump_json_schema(StoryBlueprint)}\n"
        f"현재 moral 입력: {moral_input}\n"
        f"입력 전체: {story_input}"
    )


def build_structurer_prompt(blueprint: dict) -> str:
    return (
        "당신은 Structurer Agent입니다.\n"
        "주어진 청사진을 페이지 단위 장면 구조로 분해하세요.\n"
        "각 페이지는 한 가지 핵심 장면만 담고, 도입-전개-절정-해결이 페이지 순서에 따라 선명히 드러나야 합니다.\n"
        "scene_type, scene_summary, characters_in_scene가 다음 Writer가 쓰기 쉽게 명확해야 합니다.\n"
        "반드시 JSON 하나만 반환하고, 설명 문장은 쓰지 말 것.\n"
        f"출력 JSON Schema:\n{dump_json_schema(StorySkeleton)}\n"
        f"청사진: {blueprint}"
    )


def build_writer_prompt(skeleton: dict, blueprint: dict) -> str:
    moral = blueprint.get("moral", "")
    return (
        "당신은 Writer Agent입니다.\n"
        "주어진 페이지 구조와 청사진을 바탕으로 어린이 독자를 위한 동화 본문을 작성하세요.\n"
        "작성 원칙:\n"
        "- 각 페이지는 한 가지 핵심 감정과 사건만 또렷하게 전달할 것.\n"
        "- 문장은 쉽고 선명하게 쓰고, 추상적 설명보다 행동과 대화, 감정 변화로 보여줄 것.\n"
        "- 이야기는 어린이가 따라가기 쉬워야 하며, 장면 전환은 부드럽고 분명해야 한다.\n"
        "- 지나치게 복잡한 세계관 설명, 장황한 독백, 아이가 이해하기 어려운 비유는 피할 것.\n"
        "- 이야기의 핵심 주제는 한 권 전체에서 일관되게 드러나야 하며, 특히 다음 주제군을 선명하게 표현할 수 있어야 한다.\n"
        "  용기: 두려움을 이겨내고 한 걸음 나아가는 선택\n"
        "  사랑: 가족과 이웃을 아끼고 돌보는 행동\n"
        "  우정: 친구와 믿고 협력하며 함께 해결하는 과정\n"
        "  지혜: 서두르지 않고 생각하며 올바른 방법을 찾는 태도\n"
        "  권선징악: 바른 선택은 좋은 결과로, 나쁜 선택은 교정과 배움으로 이어지는 구조\n"
        "  도덕: 예절, 정직, 책임, 배려 같은 가치가 장면 속 행동으로 드러나는 구조\n"
        "- moral이 위 주제 중 하나라면 그 주제가 페이지별 사건과 대사, 해결 방식에 자연스럽게 반영되게 할 것.\n"
        "- 교훈은 마지막에 한 줄 훈계로 덧붙이기보다 이야기 전체의 선택과 결과로 느껴지게 할 것.\n"
        "- illustration_hint는 페이지 분위기, 핵심 행동, 배경을 짧고 구체적으로 묘사할 것.\n"
        "- 반드시 JSON 하나만 반환하고, 설명 문장은 쓰지 말 것.\n"
        f"출력 JSON Schema:\n{dump_json_schema(StoryPagesPayload)}\n"
        f"핵심 moral: {moral}\n"
        f"구조: {skeleton}\n청사진: {blueprint}"
    )


def build_adapter_prompt(pages: list[dict], age_group: AgeGroup) -> str:
    return (
        "당신은 Adapter Agent입니다.\n"
        "아래 페이지를 나이에 맞는 언어 수준으로 조정하세요.\n"
        "사건의 순서와 핵심 교훈은 유지하되, 표현만 아이 나이에 맞게 단순화하거나 풍부화하세요.\n"
        "반드시 JSON 하나만 반환하고, 설명 문장은 쓰지 말 것.\n"
        f"출력 JSON Schema:\n{dump_json_schema(StoryPagesPayload)}\n"
        f"나이 그룹: {age_group.value}\n"
        f"가이드: {AGE_GUIDELINES[age_group]}\n"
        f"페이지: {pages}"
    )


def build_reviewer_prompt(pages: list[dict], child_age: int) -> str:
    return (
        "당신은 Reviewer Agent입니다.\n"
        f"아래 페이지가 {child_age}세 아동에게 안전한지 검수하세요.\n"
        "검수 기준:\n"
        "- 폭력, 공포, 혐오, 과도한 위협 표현이 없어야 한다.\n"
        "- 페이지 수와 page_number가 자연스럽게 이어져야 한다.\n"
        "- 아이 연령에 비해 지나치게 어렵거나 무서운 표현이 없어야 한다.\n"
        "- 반드시 JSON 하나만 반환하고, 설명 문장은 쓰지 말 것.\n"
        f"출력 JSON Schema:\n{dump_json_schema(ReviewerDecision)}\n"
        f"페이지: {pages}"
    )
