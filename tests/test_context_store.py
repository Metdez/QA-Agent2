from qa_agent.config import Settings
from qa_agent.context_store import load_master_context, save_master_context


def _settings(tmp_path):
    return Settings(context_file=tmp_path / "ctx.md")


def test_load_returns_empty_when_absent(tmp_path):
    assert load_master_context(_settings(tmp_path)) == ""


def test_save_then_load_round_trips(tmp_path):
    s = _settings(tmp_path)
    save_master_context(s, "Enlaye is a risk platform.\nUsers are controllers.")
    assert load_master_context(s) == "Enlaye is a risk platform.\nUsers are controllers."


def test_save_creates_parent_dir(tmp_path):
    s = Settings(context_file=tmp_path / "nested" / "deep" / "ctx.md")
    save_master_context(s, "hello")
    assert load_master_context(s) == "hello"


def test_load_returns_empty_and_does_not_raise_on_unreadable(tmp_path):
    # A directory at the file path makes read_text raise — load must swallow and return "".
    p = tmp_path / "ctx.md"
    p.mkdir()
    assert load_master_context(Settings(context_file=p)) == ""


def test_load_truncates_oversized_file_to_cap(tmp_path):
    from qa_agent.context_store import MAX_CONTEXT_BYTES
    s = Settings(context_file=tmp_path / "ctx.md")
    # write a file larger than the cap directly (bypassing save's own enforcement path)
    (tmp_path / "ctx.md").write_text("x" * (MAX_CONTEXT_BYTES + 500), encoding="utf-8")
    loaded = load_master_context(s)
    assert len(loaded.encode("utf-8")) <= MAX_CONTEXT_BYTES
