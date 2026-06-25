from pathlib import Path


def test_prompt_mentions_operator_steering():
    from qa_agent.prompts import QA_SYSTEM_PROMPT
    p = QA_SYSTEM_PROMPT.lower()
    assert "steering from human operator" in p
    assert "operator" in p


def test_brief_prompt_has_required_sections():
    text = (Path(__file__).resolve().parents[1] / "prompts" / "codebase-brief-generator.md").read_text().lower()
    for needed in ["feature url", "main flows", "expected behavior", "out of scope", "non-destructive"]:
        assert needed in text
