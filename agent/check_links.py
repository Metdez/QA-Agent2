#!/usr/bin/env python3
"""Assert every link in the agent/ master space resolves to a real file.

Guards against the dead-router drift that bit MISSION-CONTROL (it linked to
AGENTS.md / BACKEND-MAP.md that no longer existed). Run after editing agent/:

    python3 agent/check_links.py

Checks markdown links `[text](path)` (relative, non-http) and `[[wikilinks]]`
(resolved to agent/knowledge/<slug>.md). Exits 1 if anything is broken.
"""
import re
import sys
from pathlib import Path

AGENT = Path(__file__).resolve().parent
KNOWLEDGE = AGENT / "knowledge"
MD_LINK = re.compile(r"\[[^\]]*\]\(([^)]+)\)")
WIKILINK = re.compile(r"\[\[([^\]]+)\]\]")

broken = []
for md in AGENT.rglob("*.md"):
    text = md.read_text(encoding="utf-8")
    for target in MD_LINK.findall(text):
        target = target.split("#", 1)[0].strip()  # drop anchor
        if not target or target.startswith(("http://", "https://", "mailto:")):
            continue
        if not (md.parent / target).resolve().exists():
            broken.append(f"{md.relative_to(AGENT.parent)} -> {target}")
    for slug in WIKILINK.findall(text):
        if not (KNOWLEDGE / f"{slug.strip()}.md").exists():
            broken.append(f"{md.relative_to(AGENT.parent)} -> [[{slug}]]")

if broken:
    print(f"BROKEN LINKS ({len(broken)}):")
    print("\n".join(f"  {b}" for b in broken))
    sys.exit(1)
print("OK — all agent/ links resolve")
