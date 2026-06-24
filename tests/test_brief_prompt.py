from pathlib import Path


def test_brief_prompt_has_required_sections():
    text = (Path(__file__).resolve().parents[1] / "prompts" / "codebase-brief-generator.md").read_text().lower()
    for needed in ["feature url", "main flows", "expected behavior", "out of scope", "non-destructive"]:
        assert needed in text
