"""How the user wants the answer shown (table / graph / summary) as system-prompt policy."""

from typing import Literal

DesiredOutput = Literal["default", "table", "graph", "summary"]

# Short labels for classifier / purifier prompts (intent only; not the full synthesis policy).
_DESIRED_OUTPUT_PREPROCESS_HINT: dict[DesiredOutput, str] = {
    "default": "none specified — assistant picks format",
    "table": "markdown table(s) when suitable",
    "graph": "ASCII/Unicode chart in a code block first",
    "summary": "short markdown bullet list",
}


def desired_output_preprocess_hint(desired: DesiredOutput) -> str:
    """One-line description for routing and query-decomposition prompts."""

    return _DESIRED_OUTPUT_PREPROCESS_HINT[desired]


_DESIRED_OUTPUT_BLOCKS: dict[DesiredOutput, str] = {
    "default": "",
    "table": """

---
User preference: answer as a table
Prioritize one or more markdown tables for the main answer when the content supports columns and rows. Use clear headers; add brief prose only where it clarifies the table.
""",
    "graph": """

---
User preference: answer as a graph (ASCII/Unicode, markdown only)

Start your reply with a markdown fenced code block (the opening ``` must be the
first non-whitespace in the message). The graph comes first; do not write a
preface, title, or heading before it. After the last graph block, you may add
at most one short line of plain text (no markdown formatting).

Render the appropriate ASCII graph type based on the question:

- Bar chart      → horizontal or vertical bars made of █ or # characters
- Line chart     → plotted points connected with / \ - characters on a grid
- Pie/Camembert  → a circle approximated in ASCII with sector labels
- Dot/scatter    → a 2D grid with · or * at plotted coordinates
- Tree           → nodes connected with │ ├ └ ─ characters
- Network/DAG    → boxes connected with → ← ↑ ↓ or ASCII arrows

All chart axes and bar lengths must be normalized to fit within 60 characters
of display width. Never render a bar or line longer than 60 characters
regardless of the actual data value. Always label the exact value at the end
of each bar or data point — the label carries the true magnitude, not the
bar length. When data values span very different orders of magnitude, either:
  (a) use a log scale (label the axis as [log scale]), or
  (b) split into separate charts with independent scales (label each clearly).

Do not use Mermaid or any other diagram language. Do not use markdown tables.
Do not use bullet lists, numbered lists, or outline-style markers.
Never use the words "workflow", "diagram", "flowchart", "swimlane",
"process map", or "illustration".
""",
    "summary": """

---
User preference: answer as a short list
Deliver the answer as a markdown list: use bullet points (`-` or `*`) for every main point. Put the most important line first; keep items short and scannable. Avoid long paragraph prose unless a single line is required for risk/safety detail; fold that into a list item.
""",
}


def append_desired_output(system_prompt: str, desired: DesiredOutput) -> str:
    """Append desired-answer policy to a system prompt; user query stays unmodified."""

    block = _DESIRED_OUTPUT_BLOCKS[desired]
    fallback_line = f"If the question cannot be meaningfully represented as a {desired}, briefly state that the requested output format is not applicable, then provide the most helpful answer in a suitable plain format."
    return system_prompt + block + fallback_line
