from app.core.story_hints import load_story_element_hints


def test_load_story_element_hints_returns_all_story_fields() -> None:
    hints = load_story_element_hints()

    assert "world_examples" in hints
    assert "character_examples" in hints
    assert "conflict_examples" in hints
    assert "narrative_flow_examples" in hints
    assert "moral_examples" in hints
    assert len(hints["world_examples"]) >= 5
