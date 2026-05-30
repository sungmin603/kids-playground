from app.services.content_filter import filter_content


def test_filter_content_allows_safe_text() -> None:
    result = filter_content("지우는 반짝이는 별을 찾아 친구와 함께 걸었어요.")
    assert result.is_safe is True
    assert result.matched_keywords == []


def test_filter_content_blocks_violence_keywords() -> None:
    result = filter_content("친구를 때리다 라는 말은 나오면 안 돼요.")
    assert result.is_safe is False
    assert "때리다" in result.matched_keywords


def test_filter_content_blocks_horror_keywords_with_spaces() -> None:
    result = filter_content("무서운 귀 신 이야기는 만들지 않아요.")
    assert result.is_safe is False
    assert "귀신" in result.matched_keywords
