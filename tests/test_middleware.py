from langchain_core.messages import HumanMessage, ToolMessage

from qa_agent.browser.middleware import ImageTrimMiddleware, _strip_images_except_last


def _img_tool_msg(i):
    return ToolMessage(
        content=[{"type": "text", "text": f"snapshot {i}"},
                 {"type": "image_url", "image_url": {"url": "data:image/jpeg;base64,AAA"}}],
        tool_call_id=f"c{i}",
    )


def test_strip_images_keeps_only_last_n():
    msgs = [HumanMessage(content="go"), _img_tool_msg(1), _img_tool_msg(2), _img_tool_msg(3)]
    out = _strip_images_except_last(msgs, keep=1)
    # only the last tool message keeps its image; earlier ones are text-only
    assert _has_image(out[-1])
    assert not _has_image(out[1]) and not _has_image(out[2])
    # text content is preserved (not dropped)
    assert any("snapshot 1" in _text_of(out[1]) for _ in [0])


def _has_image(m):
    return isinstance(m.content, list) and any(
        isinstance(b, dict) and b.get("type") == "image_url" for b in m.content)


def _text_of(m):
    if isinstance(m.content, list):
        return " ".join(b.get("text", "") for b in m.content if isinstance(b, dict))
    return m.content


def test_middleware_instantiates_with_keep():
    mw = ImageTrimMiddleware(keep=2)
    assert mw.keep == 2
