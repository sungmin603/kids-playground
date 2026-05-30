from __future__ import annotations

from enum import Enum

from pydantic import BaseModel, Field, field_validator, model_validator

from app.core.config import settings


class AgeGroup(str, Enum):
    TODDLER = "toddler"
    PRESCHOOL = "preschool"
    EARLY = "early"


class StoryRequest(BaseModel):
    child_name: str = Field(min_length=1, max_length=20)
    child_age: int
    page_count: int = Field(default=settings.default_page_count)
    world: str | None = Field(default=None, examples=["달빛이 내려앉는 숲속 마을"])
    character: str | None = Field(default=None, examples=["용감한 토끼 루루와 겁 많은 친구 토토"])
    conflict: str | None = Field(default=None, examples=["마을 축제에 쓸 별빛 등이 모두 꺼져 버렸다"])
    narrative_flow: str | None = Field(default=None, examples=["주인공이 단서를 찾고 친구들과 협력해 문제를 해결한다"])
    moral: str | None = Field(default=None, examples=["가족 사랑", "도전정신", "우정"])

    @field_validator("child_age")
    @classmethod
    def validate_child_age(cls, value: int) -> int:
        if not settings.min_child_age <= value <= settings.max_child_age:
            raise ValueError(
                f"child_age는 {settings.min_child_age}~{settings.max_child_age} 사이여야 합니다. 입력값: {value}"
            )
        return value

    @field_validator("page_count")
    @classmethod
    def validate_page_count(cls, value: int) -> int:
        if not settings.min_page_count <= value <= settings.max_page_count:
            raise ValueError(
                f"page_count는 {settings.min_page_count}~{settings.max_page_count} 사이여야 합니다. 입력값: {value}"
            )
        return value

    @model_validator(mode="after")
    def normalize_optional_fields(self) -> "StoryRequest":
        for field_name in ("world", "character", "conflict", "narrative_flow", "moral"):
            value = getattr(self, field_name)
            if isinstance(value, str):
                cleaned = value.strip()
                setattr(self, field_name, cleaned or None)
        self.child_name = self.child_name.strip()
        return self

    @property
    def age_group(self) -> AgeGroup:
        if self.child_age <= 4:
            return AgeGroup.TODDLER
        if self.child_age <= 6:
            return AgeGroup.PRESCHOOL
        return AgeGroup.EARLY


class CharacterBlueprint(BaseModel):
    name: str
    role: str
    traits: list[str]


class NarrativeFlow(BaseModel):
    rising: str
    climax: str
    resolution: str


class StoryBlueprint(BaseModel):
    world: str
    characters: list[CharacterBlueprint]
    conflict: str
    narrative_flow: NarrativeFlow
    moral: str
    moral_category: str | None = None
    tone: str


class StorySkeletonPage(BaseModel):
    page_number: int
    scene_type: str
    scene_summary: str
    characters_in_scene: list[str]


class StorySkeleton(BaseModel):
    title: str
    total_pages: int
    pages: list[StorySkeletonPage]


class StoryPage(BaseModel):
    page_number: int
    text: str
    illustration_hint: str


class StoryPagesPayload(BaseModel):
    pages: list[StoryPage]


class ReviewerDecision(BaseModel):
    is_safe: bool
    failed_pages: list[int] = Field(default_factory=list)
    review_notes: list[str] = Field(default_factory=list)


class TokenCount(BaseModel):
    input: int
    output: int


class StoryResponse(BaseModel):
    request_id: str
    child_name: str
    child_age: int
    age_group: AgeGroup
    blueprint: StoryBlueprint
    pages: list[StoryPage]
    total_pages: int
    pipeline_tokens: dict[str, TokenCount]
    total_input_tokens: int
    total_output_tokens: int
    retry_count: int = 0


class StoryOptionsResponse(BaseModel):
    story_element_hints: dict[str, list[str]]
    moral_categories: dict[str, dict[str, str | list[str]]]
    mock_mode: bool
    llm_profile_name: str
    llm_agents: dict[str, dict[str, str | int | None]]
    age_range: dict[str, int]
    page_count: dict[str, int]
