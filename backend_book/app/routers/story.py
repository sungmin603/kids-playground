from __future__ import annotations

from fastapi import APIRouter, Body

from app.models.story import StoryOptionsResponse, StoryRequest, StoryResponse
from app.services.story_service import StoryService

router = APIRouter(prefix="/story", tags=["story"])

STORY_REQUEST_EXAMPLES = {
    "minimal": {
        "summary": "최소 입력 예시",
        "description": "이름과 나이만으로도 Planner가 나머지 요소를 보완합니다.",
        "value": {
            "child_name": "지우",
            "child_age": 4,
        },
    },
    "family_love": {
        "summary": "가족 사랑 테마",
        "description": "사랑/가족 주제를 넣고 바로 테스트할 수 있는 예시입니다.",
        "value": {
            "child_name": "서윤",
            "child_age": 5,
            "page_count": 6,
            "world": "바닷가 작은 마을",
            "character": "호기심 많은 아이 서윤과 따뜻한 할머니",
            "conflict": "바닷바람에 마을 축제 장식이 모두 날아가 버렸다",
            "narrative_flow": "서윤이 할머니와 함께 장식을 다시 모으고 사람들을 도우며 축제를 되살린다",
            "moral": "가족애",
        },
    },
    "friendship_courage": {
        "summary": "우정과 용기 테마",
        "description": "유사어 입력이 moral 카테고리로 정규화되는 예시입니다.",
        "value": {
            "child_name": "민호",
            "child_age": 7,
            "page_count": 8,
            "world": "별빛이 흐르는 숲속 학교",
            "character": "조용하지만 따뜻한 민호와 겁이 많은 친구 토토",
            "conflict": "숲속 다리가 끊어져 친구들이 집에 돌아가지 못한다",
            "narrative_flow": "민호가 친구들과 힘을 모아 길을 찾고 토토를 격려해 함께 다리를 건넌다",
            "moral": "도전정신",
        },
    },
}


@router.post("/generate", response_model=StoryResponse)
async def generate_story(
    req: StoryRequest = Body(
        ...,
        openapi_examples=STORY_REQUEST_EXAMPLES,
    )
) -> StoryResponse:
    service = StoryService()
    return await service.generate_story(req)


@router.get("/options", response_model=StoryOptionsResponse)
async def get_story_options() -> StoryOptionsResponse:
    service = StoryService()
    return await service.get_story_options()
