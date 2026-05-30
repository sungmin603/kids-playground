from app.models.story import StoryBlueprint
from app.services.llm_parser import extract_json_payload, parse_json_model


def test_extract_json_payload_from_markdown_code_block() -> None:
    raw_text = '결과입니다.\n```json\n{"name":"demo"}\n```'

    payload = extract_json_payload(raw_text)

    assert payload == '{"name":"demo"}'


def test_parse_json_model_validates_story_blueprint() -> None:
    raw_text = """
    {
      "world": "달빛 숲",
      "characters": [
        {"name": "지우", "role": "protagonist", "traits": ["용기", "친절"]}
      ],
      "conflict": "별빛 등이 꺼졌다",
      "narrative_flow": {
        "rising": "지우가 이유를 찾으러 떠난다",
        "climax": "어두운 숲에서 용기를 낸다",
        "resolution": "친구들과 함께 빛을 되찾는다"
      },
      "moral": "용기",
      "moral_category": "courage",
      "tone": "warm"
    }
    """

    blueprint = parse_json_model(raw_text, StoryBlueprint)

    assert blueprint.world == "달빛 숲"
    assert blueprint.moral_category == "courage"
