# QA Findings Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Render the agent's `QAReport` into an interactive HTML dashboard, delivered both as a portable standalone file written into each run folder and as a server route the live view links to.

**Architecture:** A single pure renderer `render_html(report, *, run_dir, embed)` owns all `QAReport → HTML` rendering. `embed=True` inlines downscaled screenshots as base64 (portable file); `embed=False` references them via the existing `/artifact` route (server page). The renderer bakes content into real DOM (progressive enhancement); vanilla JS only adds filter/collapse/lightbox. The runner writes `report.html` at end of run; FastAPI serves `/report/{run_id}` and `/report/{run_id}/download`; the live view surfaces both after `run_finished`.

**Tech Stack:** Python 3, Pydantic v2, FastAPI + `fastapi.testclient`, Pillow (screenshot downscaling, optional at runtime), pytest + pytest-asyncio. No build step, no CDN, no JS framework.

---

## File Structure

| File | Responsibility |
|------|----------------|
| `src/qa_agent/report/html.py` (NEW) | Pure `render_html(report, *, run_dir, embed) -> str` plus private helpers (`_data_uri`, `_downscale_png`, `_evidence_html`, `_overall_status`). Owns CSS + enhancement JS as string constants. |
| `tests/test_report_html.py` (NEW) | Unit tests for the renderer (content, embed modes, evidence handling, basenames, downscale/fallback) + interactivity markers. |
| `tests/test_server.py` (MODIFY) | Add route tests for `/report/{run_id}` (200/404) and `/report/{run_id}/download`. |
| `tests/test_runner.py` (MODIFY) | Add a unit test that `_save_html_report` writes `report.html` from a `report.json`. |
| `src/qa_agent/runner.py` (MODIFY) | Add `_save_html_report(run_dir)`; call it in the `finally` block after `_save_report`. |
| `src/qa_agent/server/app.py` (MODIFY) | Add `/report/{run_id}` and `/report/{run_id}/download` routes. |
| `src/qa_agent/server/static/index.html` (MODIFY) | On `run_finished`, show "View Report →" and "Download" links. |
| `requirements.txt` (MODIFY) | Add `Pillow`. |

**Reference data shapes** (from `src/qa_agent/report/schema.py`, do not change):
- `QAReport(url, environment, summary, passed: int, total: int, test_cases: list[TestCase], defects: list[Defect], coverage_gaps: list[str])`
- `TestCase(flow, steps: list[Step], status: Status, severity: Severity | None, evidence: list[str])`
- `Step(action, expected, actual, status: Status)`
- `Defect(title, severity: Severity, description, evidence: list[str])`
- `Severity` enum: `CRITICAL/HIGH/MEDIUM/LOW` (values `"critical"`, ...). `Status` enum: `PASS/FAIL/BLOCKED/SKIPPED` (values `"Pass"`, ...).

**Run all tests with:** `cd qa-agent && PYTHONPATH=src ../.venv/bin/python -m pytest tests/ -q` (omit `-m browser` deselection isn't needed; the new tests are non-browser). The conftest already inserts `src` on `sys.path`, so `PYTHONPATH=src` is belt-and-suspenders.

---

## Task 1: Renderer core — structure and content

**Files:**
- Create: `src/qa_agent/report/html.py`
- Test: `tests/test_report_html.py`

- [ ] **Step 1: Write the failing test**

Create `tests/test_report_html.py`:

```python
from pathlib import Path

from qa_agent.report.html import render_html
from qa_agent.report.schema import Defect, QAReport, Severity, Status, Step, TestCase


def _report() -> QAReport:
    return QAReport(
        url="https://app.example.com/x/automations",
        environment="pre-prod",
        summary="One flow failed; builder returned 500.",
        passed=1,
        total=2,
        test_cases=[
            TestCase(
                flow="Create automation",
                steps=[Step(action="Click create", expected="form appears", actual="form appeared", status=Status.PASS)],
                status=Status.PASS,
                evidence=["step-001.png", "Initial get_failed_requests: (none)"],
            ),
            TestCase(
                flow="Open builder",
                steps=[Step(action="Open builder", expected="no 5xx", actual="HTTP 500", status=Status.FAIL)],
                status=Status.FAIL,
                severity=Severity.CRITICAL,
                evidence=["step-002.png"],
            ),
        ],
        defects=[
            Defect(title="Minor copy typo", severity=Severity.LOW, description="Header says 'Automaton'.", evidence=[]),
            Defect(title="Builder returns 500", severity=Severity.CRITICAL, description="GET /builder -> 500.", evidence=["step-002.png"]),
        ],
        coverage_gaps=["Deletion not tested (non-destructive policy)."],
    )


def test_renders_core_content(tmp_path: Path):
    html = render_html(_report(), run_dir=tmp_path, embed=False)
    assert "<html" in html.lower()
    assert "app.example.com/x/automations" in html
    assert "pre-prod" in html
    assert "1" in html and "2" in html  # passed/total
    assert "builder returned 500" in html.lower()  # summary
    assert "Create automation" in html
    assert "Open builder" in html
    assert "Builder returns 500" in html
    assert "Deletion not tested (non-destructive policy)." in html


def test_defects_ranked_critical_first(tmp_path: Path):
    html = render_html(_report(), run_dir=tmp_path, embed=False)
    assert html.index("Builder returns 500") < html.index("Minor copy typo")


def test_overall_status_is_fail_when_a_flow_fails(tmp_path: Path):
    html = render_html(_report(), run_dir=tmp_path, embed=False)
    # the verdict pill text "Fail" must appear in the verdict band region (top of doc)
    head = html[: html.find("Open builder")]
    assert "Fail" in head
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd qa-agent && PYTHONPATH=src ../.venv/bin/python -m pytest tests/test_report_html.py -q`
Expected: FAIL — `ModuleNotFoundError: No module named 'qa_agent.report.html'`.

- [ ] **Step 3: Write minimal implementation**

Create `src/qa_agent/report/html.py`:

```python
"""Render a QAReport to a self-contained interactive HTML dashboard.

Pure function: `render_html(report, *, run_dir, embed)`. No LLM, no I/O beyond reading the
run's screenshot PNGs when `embed=True`. Content is baked into real DOM (progressive
enhancement); the embedded JS only adds filter/collapse/lightbox behavior.
"""

import html as _html
from pathlib import Path

from qa_agent.report.schema import QAReport, Severity, Status

_SEV_ORDER = {Severity.CRITICAL: 0, Severity.HIGH: 1, Severity.MEDIUM: 2, Severity.LOW: 3}


def _esc(text: str) -> str:
    return _html.escape(text or "")


def _overall_status(report: QAReport) -> str:
    """Derive a single headline verdict for the band: Fail > Blocked > Pass > Incomplete."""
    has_fail = any(tc.status == Status.FAIL for tc in report.test_cases)
    has_critical = any(d.severity == Severity.CRITICAL for d in report.defects)
    if has_fail or has_critical:
        return "Fail"
    if any(tc.status == Status.BLOCKED for tc in report.test_cases):
        return "Blocked"
    if report.total > 0 and report.passed == report.total:
        return "Pass"
    return "Incomplete"


def _status_class(status: str) -> str:
    return "st-" + status.lower()


def _test_case_html(tc) -> str:
    sev = f' · <span class="sev sev-{tc.severity.value}">{tc.severity.value}</span>' if tc.severity else ""
    steps = "".join(
        f'<tr class="{_status_class(s.status.value)}">'
        f"<td>{_esc(s.action)}</td><td>{_esc(s.expected)}</td>"
        f"<td>{_esc(s.actual)}</td><td><span class=\"pill {_status_class(s.status.value)}\">{s.status.value}</span></td></tr>"
        for s in tc.steps
    )
    return (
        f'<details class="tc" data-status="{tc.status.value}">'
        f'<summary><span class="pill {_status_class(tc.status.value)}">{tc.status.value}</span> '
        f"<b>{_esc(tc.flow)}</b>{sev}</summary>"
        f'<table class="steps"><thead><tr><th>Action</th><th>Expected</th><th>Actual</th><th>Status</th></tr></thead>'
        f"<tbody>{steps}</tbody></table>"
        "</details>"
    )


def _defect_html(d) -> str:
    return (
        f'<div class="defect sev-{d.severity.value}" data-sev="{d.severity.value}">'
        f'<div class="defect-head"><span class="sev sev-{d.severity.value}">{d.severity.value}</span> '
        f"<b>{_esc(d.title)}</b></div>"
        f"<p>{_esc(d.description)}</p>"
        "</div>"
    )


def render_html(report: QAReport, *, run_dir: Path, embed: bool) -> str:
    overall = _overall_status(report)
    defects = "".join(_defect_html(d) for d in sorted(report.defects, key=lambda d: _SEV_ORDER[d.severity]))
    cases = "".join(_test_case_html(tc) for tc in report.test_cases)
    gaps = "".join(f"<li>{_esc(g)}</li>" for g in report.coverage_gaps)
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>QA Report — {_esc(report.url)}</title></head>
<body>
<header class="verdict st-{overall.lower()}">
  <span class="pill st-{overall.lower()}">{overall}</span>
  <span class="score">{report.passed}/{report.total} flows passed</span>
  <div class="url">{_esc(report.url)}</div>
  <div class="env">{_esc(report.environment)}</div>
  <p class="summary">{_esc(report.summary)}</p>
</header>
<section><h2>Defects</h2>{defects or '<p class="empty">No defects found.</p>'}</section>
<section><h2>Test cases</h2>{cases or '<p class="empty">No test cases.</p>'}</section>
<section><h2>Coverage gaps</h2><ul>{gaps or '<li class="empty">None.</li>'}</ul></section>
</body></html>"""
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd qa-agent && PYTHONPATH=src ../.venv/bin/python -m pytest tests/test_report_html.py -q`
Expected: PASS (3 passed).

- [ ] **Step 5: Commit**

```bash
cd qa-agent
git add src/qa_agent/report/html.py tests/test_report_html.py
git commit -m "feat(report): render QAReport core content to HTML"
```

---

## Task 2: Evidence rendering — screenshots (both embed modes) and text

**Files:**
- Modify: `src/qa_agent/report/html.py`
- Test: `tests/test_report_html.py`

- [ ] **Step 1: Write the failing test**

Append to `tests/test_report_html.py`:

```python
import base64


def _write_png(path: Path) -> None:
    # 1x1 transparent PNG
    path.write_bytes(base64.b64decode(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
    ))


def test_embed_true_inlines_base64_no_artifact_paths(tmp_path: Path):
    _write_png(tmp_path / "step-001.png")
    _write_png(tmp_path / "step-002.png")
    html = render_html(_report(), run_dir=tmp_path, embed=True)
    assert "data:image/png;base64," in html
    assert "/artifact" not in html
    assert str(tmp_path) not in html  # no absolute filesystem path leaks


def test_embed_false_uses_artifact_route_no_base64(tmp_path: Path):
    _write_png(tmp_path / "step-001.png")
    _write_png(tmp_path / "step-002.png")
    html = render_html(_report(), run_dir=tmp_path, embed=False)
    assert "/artifact?path=" in html
    assert "data:image/png;base64," not in html


def test_text_evidence_rendered_not_as_image(tmp_path: Path):
    html = render_html(_report(), run_dir=tmp_path, embed=False)
    assert "Initial get_failed_requests: (none)" in html


def test_missing_screenshot_degrades_to_text(tmp_path: Path):
    # no PNG files written -> the basename should still appear, but not as an <img>
    html = render_html(_report(), run_dir=tmp_path, embed=True)
    assert "step-002.png" in html
    assert "data:image/png;base64," not in html  # nothing to embed
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd qa-agent && PYTHONPATH=src ../.venv/bin/python -m pytest tests/test_report_html.py -q`
Expected: FAIL — evidence is not yet rendered (no `data:` URIs, no `/artifact`, evidence strings absent).

- [ ] **Step 3: Write minimal implementation**

In `src/qa_agent/report/html.py`, add imports at the top (after the existing `import html as _html`):

```python
import base64
from urllib.parse import quote
```

Add these helpers above `render_html`:

```python
def _downscale_png(data: bytes, max_edge: int = 900) -> bytes:
    """Shrink a PNG to <= max_edge on its long side so embedded files stay small.
    Falls back to the original bytes if Pillow is unavailable or the image can't be read."""
    try:
        import io

        from PIL import Image

        img = Image.open(io.BytesIO(data))
        img.thumbnail((max_edge, max_edge))
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        return buf.getvalue()
    except Exception:
        return data


def _data_uri(path: Path) -> str:
    raw = _downscale_png(path.read_bytes())
    return "data:image/png;base64," + base64.b64encode(raw).decode("ascii")


def _evidence_html(items, run_dir: Path, embed: bool) -> str:
    """Render an evidence list: *.png basenames become thumbnails (embedded or via /artifact);
    everything else becomes inline monospace text. Missing screenshot files degrade to text."""
    out = []
    for item in items or []:
        name = Path(str(item)).name  # basename only — never leak absolute paths
        if name.lower().endswith(".png"):
            f = run_dir / name
            if f.exists():
                src = _data_uri(f) if embed else "/artifact?path=" + quote(str(f.resolve()))
                out.append(f'<img class="shot" src="{src}" alt="{_esc(name)}" loading="lazy">')
                continue
            # file gone -> show the name as text rather than a broken image
            out.append(f'<code class="ev">{_esc(name)}</code>')
        else:
            out.append(f'<code class="ev">{_esc(str(item))}</code>')
    return f'<div class="evidence">{"".join(out)}</div>' if out else ""
```

Then wire evidence into the two card builders. Replace `_test_case_html` and `_defect_html` signatures and bodies so they accept `run_dir`/`embed` and append evidence:

In `_test_case_html`, change the signature to `def _test_case_html(tc, run_dir: Path, embed: bool) -> str:` and insert the evidence block just before the closing `</details>`:

```python
        f"<tbody>{steps}</tbody></table>"
        f"{_evidence_html(tc.evidence, run_dir, embed)}"
        "</details>"
```

In `_defect_html`, change the signature to `def _defect_html(d, run_dir: Path, embed: bool) -> str:` and insert evidence before the closing `</div>`:

```python
        f"<p>{_esc(d.description)}</p>"
        f"{_evidence_html(d.evidence, run_dir, embed)}"
        "</div>"
```

Update the two call sites inside `render_html`:

```python
    defects = "".join(_defect_html(d, run_dir, embed) for d in sorted(report.defects, key=lambda d: _SEV_ORDER[d.severity]))
    cases = "".join(_test_case_html(tc, run_dir, embed) for tc in report.test_cases)
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd qa-agent && PYTHONPATH=src ../.venv/bin/python -m pytest tests/test_report_html.py -q`
Expected: PASS (7 passed).

- [ ] **Step 5: Commit**

```bash
cd qa-agent
git add src/qa_agent/report/html.py tests/test_report_html.py
git commit -m "feat(report): render evidence (embedded/artifact screenshots + text)"
```

---

## Task 3: Interactivity + styling (filter, collapse, lightbox)

**Files:**
- Modify: `src/qa_agent/report/html.py`
- Test: `tests/test_report_html.py`

- [ ] **Step 1: Write the failing test**

Append to `tests/test_report_html.py`:

```python
def test_includes_styles_and_interactivity(tmp_path: Path):
    html = render_html(_report(), run_dir=tmp_path, embed=False)
    assert "<style" in html
    assert "<script" in html
    # filter controls exist and are wired to a known hook
    assert 'data-filter' in html
    # lightbox overlay element is present
    assert 'id="lightbox"' in html


def test_self_contained_no_external_requests(tmp_path: Path):
    html = render_html(_report(), run_dir=tmp_path, embed=False)
    assert "http://" not in html.replace("http://app.example.com", "")  # only the report URL
    assert "https://cdn" not in html
    assert "<link" not in html  # no external stylesheet
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd qa-agent && PYTHONPATH=src ../.venv/bin/python -m pytest tests/test_report_html.py -q`
Expected: FAIL — no `<style>`, `<script>`, `data-filter`, or `#lightbox` yet.

- [ ] **Step 3: Write minimal implementation**

In `src/qa_agent/report/html.py`, add these two module-level string constants above `render_html`:

```python
_CSS = """
*,*::before,*::after{box-sizing:border-box}
body{font:14px/1.5 system-ui,sans-serif;margin:0;color:#111;background:#f6f7f9}
header.verdict{padding:1.5rem 2rem;background:#fff;border-bottom:4px solid #d1d5db}
header.st-fail{border-bottom-color:#dc2626}
header.st-pass{border-bottom-color:#16a34a}
header.st-blocked{border-bottom-color:#d97706}
.pill{display:inline-block;padding:.1rem .5rem;border-radius:999px;font-weight:700;font-size:.75rem;color:#fff;background:#6b7280}
.pill.st-pass{background:#16a34a}.pill.st-fail{background:#dc2626}.pill.st-blocked{background:#d97706}.pill.st-skipped{background:#6b7280}
.score{font-weight:700;margin-left:.5rem}
.url{font-family:ui-monospace,monospace;margin-top:.4rem;color:#374151}
.env{color:#6b7280;font-size:.85rem}
.summary{margin:.75rem 0 0;max-width:70ch}
section{padding:1.25rem 2rem}
h2{font-size:1.05rem;margin:0 0 .75rem}
.sev{font-weight:700;text-transform:uppercase;font-size:.7rem;padding:.05rem .4rem;border-radius:3px;color:#fff}
.sev-critical{background:#b91c1c}.sev-high{background:#ea580c}.sev-medium{background:#d97706}.sev-low{background:#6b7280}
.defect{background:#fff;border-left:4px solid #6b7280;border-radius:0 6px 6px 0;padding:.6rem .9rem;margin:.4rem 0}
.defect.sev-critical{border-left-color:#b91c1c}.defect.sev-high{border-left-color:#ea580c}.defect.sev-medium{border-left-color:#d97706}
.defect p{margin:.35rem 0 0}
details.tc{background:#fff;border:1px solid #e5e7eb;border-radius:6px;margin:.4rem 0;padding:.4rem .75rem}
details.tc summary{cursor:pointer}
table.steps{width:100%;border-collapse:collapse;margin-top:.6rem;font-size:.82rem}
table.steps th,table.steps td{text-align:left;padding:.3rem .5rem;border-bottom:1px solid #f0f1f3;vertical-align:top}
.evidence{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:.6rem;align-items:flex-start}
img.shot{max-width:200px;border:1px solid #e5e7eb;border-radius:4px;cursor:zoom-in}
code.ev{background:#f3f4f6;padding:.15rem .4rem;border-radius:3px;font-size:.78rem}
.empty{color:#9ca3af}
.filters{margin-bottom:.5rem}
.filters button{font:inherit;border:1px solid #d1d5db;background:#fff;border-radius:999px;padding:.15rem .7rem;margin-right:.3rem;cursor:pointer}
.filters button[aria-pressed=true]{background:#111;color:#fff;border-color:#111}
#lightbox{position:fixed;inset:0;background:rgba(0,0,0,.85);display:none;align-items:center;justify-content:center;cursor:zoom-out;z-index:50}
#lightbox img{max-width:92vw;max-height:92vh}
"""

_JS = """
(function(){
  // Status filter for test cases
  var bar=document.querySelector('.filters');
  if(bar){bar.addEventListener('click',function(e){
    var b=e.target.closest('button[data-filter]'); if(!b)return;
    bar.querySelectorAll('button').forEach(function(x){x.setAttribute('aria-pressed', x===b);});
    var f=b.getAttribute('data-filter');
    document.querySelectorAll('details.tc').forEach(function(d){
      d.style.display=(f==='all'||d.getAttribute('data-status')===f)?'':'none';
    });
  });}
  // Lightbox for screenshots
  var lb=document.getElementById('lightbox'), lbImg=lb&&lb.querySelector('img');
  document.addEventListener('click',function(e){
    var s=e.target.closest('img.shot');
    if(s&&lb){lbImg.src=s.src;lb.style.display='flex';}
    else if(e.target===lb||e.target===lbImg){lb.style.display='none';}
  });
})();
"""
```

Now update `render_html` to inject `<style>`, the filter bar, the lightbox, and `<script>`. Replace the `return f"""..."""` block with:

```python
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>QA Report — {_esc(report.url)}</title>
<style>{_CSS}</style></head>
<body>
<header class="verdict st-{overall.lower()}">
  <span class="pill st-{overall.lower()}">{overall}</span>
  <span class="score">{report.passed}/{report.total} flows passed</span>
  <div class="url">{_esc(report.url)}</div>
  <div class="env">{_esc(report.environment)}</div>
  <p class="summary">{_esc(report.summary)}</p>
</header>
<section><h2>Defects</h2>{defects or '<p class="empty">No defects found.</p>'}</section>
<section><h2>Test cases</h2>
  <div class="filters">
    <button data-filter="all" aria-pressed="true">All</button>
    <button data-filter="Pass">Pass</button>
    <button data-filter="Fail">Fail</button>
    <button data-filter="Blocked">Blocked</button>
    <button data-filter="Skipped">Skipped</button>
  </div>
  {cases or '<p class="empty">No test cases.</p>'}
</section>
<section><h2>Coverage gaps</h2><ul>{gaps or '<li class="empty">None.</li>'}</ul></section>
<div id="lightbox"><img alt="screenshot enlarged"></div>
<script>{_JS}</script>
</body></html>"""
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd qa-agent && PYTHONPATH=src ../.venv/bin/python -m pytest tests/test_report_html.py -q`
Expected: PASS (9 passed).

- [ ] **Step 5: Commit**

```bash
cd qa-agent
git add src/qa_agent/report/html.py tests/test_report_html.py
git commit -m "feat(report): add styling, status filter, and screenshot lightbox"
```

---

## Task 4: Add Pillow dependency

**Files:**
- Modify: `requirements.txt`

- [ ] **Step 1: Add the dependency**

In `requirements.txt`, add a line after `pydantic-settings`:

```
Pillow
```

- [ ] **Step 2: Install it into the root venv**

Run: `cd "/Users/zackhanna/Desktop/QA Tester" && .venv/bin/python -m pip install Pillow`
Expected: `Successfully installed pillow-...`.

- [ ] **Step 3: Verify downscaling now actually runs**

Run: `cd qa-agent && PYTHONPATH=src ../.venv/bin/python -c "from PIL import Image; print('pillow ok')"`
Expected: `pillow ok`.

- [ ] **Step 4: Re-run the renderer tests (downscale path now active)**

Run: `cd qa-agent && PYTHONPATH=src ../.venv/bin/python -m pytest tests/test_report_html.py -q`
Expected: PASS (9 passed) — the embed tests still pass with real downscaling.

- [ ] **Step 5: Commit**

```bash
cd qa-agent
git add requirements.txt
git commit -m "build: add Pillow for embedded-screenshot downscaling"
```

---

## Task 5: Runner writes report.html at end of run

**Files:**
- Modify: `src/qa_agent/runner.py` (add helper near `_save_report` at line 42; call in `finally` at line ~220)
- Test: `tests/test_runner.py`

- [ ] **Step 1: Write the failing test**

Append to `tests/test_runner.py`:

```python
def test_save_html_report_writes_file(tmp_path):
    from qa_agent.runner import _save_html_report

    report = {
        "url": "https://example.com/x",
        "environment": "local",
        "summary": "ok",
        "passed": 1,
        "total": 1,
        "test_cases": [],
        "defects": [],
        "coverage_gaps": [],
    }
    (tmp_path / "report.json").write_text(json.dumps(report), encoding="utf-8")

    _save_html_report(tmp_path)

    out = tmp_path / "report.html"
    assert out.exists()
    assert "https://example.com/x" in out.read_text(encoding="utf-8")


def test_save_html_report_noop_without_report_json(tmp_path):
    from qa_agent.runner import _save_html_report

    _save_html_report(tmp_path)  # must not raise
    assert not (tmp_path / "report.html").exists()
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd qa-agent && PYTHONPATH=src ../.venv/bin/python -m pytest tests/test_runner.py -q -k save_html_report`
Expected: FAIL — `cannot import name '_save_html_report'`.

- [ ] **Step 3: Write minimal implementation**

In `src/qa_agent/runner.py`, add this function immediately after `_save_report` (after line 54):

```python
def _save_html_report(run_dir: Path) -> None:
    """Best-effort: render the standalone interactive HTML report from report.json.
    Never breaks a run — a failure here just means report.json is still available."""
    rj = run_dir / "report.json"
    if not rj.exists():
        return
    try:
        from qa_agent.report.html import render_html
        from qa_agent.report.schema import QAReport

        report = QAReport.model_validate_json(rj.read_text(encoding="utf-8"))
        (run_dir / "report.html").write_text(
            render_html(report, run_dir=run_dir, embed=True), encoding="utf-8"
        )
    except Exception as exc:
        log.warning("could not write report.html: %s", exc)
```

Then, in the `finally` block of `run_qa` (currently lines ~219-224), add the call right after `_save_report`:

```python
    finally:
        await session.stop()
        _save_report(run_dir, last_message, None)
        _save_html_report(run_dir)
        log.info("run %s finished — evidence in %s", thread_id[:8], run_dir)
        yield _emit({"type": "run_finished", "thread_id": thread_id})
        remove_run_log_file(run_handler)
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd qa-agent && PYTHONPATH=src ../.venv/bin/python -m pytest tests/test_runner.py -q -k save_html_report`
Expected: PASS (2 passed).

- [ ] **Step 5: Commit**

```bash
cd qa-agent
git add src/qa_agent/runner.py tests/test_runner.py
git commit -m "feat(runner): write standalone report.html at end of run"
```

---

## Task 6: Server routes — view and download

**Files:**
- Modify: `src/qa_agent/server/app.py`
- Test: `tests/test_server.py`

- [ ] **Step 1: Write the failing test**

Append to `tests/test_server.py`:

```python
import json
from pathlib import Path

from qa_agent.config import Settings


def _seed_run(artifacts_dir: Path, run_id: str) -> None:
    run_dir = artifacts_dir / run_id
    run_dir.mkdir(parents=True, exist_ok=True)
    report = {
        "url": "https://example.com/x", "environment": "local", "summary": "ok",
        "passed": 1, "total": 1, "test_cases": [], "defects": [], "coverage_gaps": [],
    }
    (run_dir / "report.json").write_text(json.dumps(report), encoding="utf-8")
    (run_dir / "report.html").write_text("<html><body>standalone</body></html>", encoding="utf-8")


def _patch_artifacts(monkeypatch, tmp_path):
    # `artifacts_dir` has no env alias (config.py:41), so point the routes' Settings() at tmp_path.
    monkeypatch.setattr(app_module, "Settings", lambda: Settings(artifacts_dir=tmp_path))


def test_report_route_renders_html(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    _patch_artifacts(monkeypatch, tmp_path)
    _seed_run(tmp_path, "run123")
    client = TestClient(app_module.app)
    r = client.get("/report/run123")
    assert r.status_code == 200
    assert "text/html" in r.headers["content-type"]
    assert "example.com/x" in r.text


def test_report_route_404_for_unknown_run(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    _patch_artifacts(monkeypatch, tmp_path)
    client = TestClient(app_module.app)
    assert client.get("/report/nope").status_code == 404


def test_report_download_serves_standalone_file(tmp_path, monkeypatch):
    monkeypatch.setenv("OPENROUTER", "k")
    _patch_artifacts(monkeypatch, tmp_path)
    _seed_run(tmp_path, "run123")
    client = TestClient(app_module.app)
    r = client.get("/report/run123/download")
    assert r.status_code == 200
    assert "standalone" in r.text
```

NOTE: the routes call `Settings()` internally, so `_patch_artifacts` swaps the module-level
`Settings` reference for a factory that pins `artifacts_dir` to `tmp_path`. This is required
because `artifacts_dir` (config.py:41) has no `validation_alias`, so it cannot be set via an
environment variable.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd qa-agent && PYTHONPATH=src ../.venv/bin/python -m pytest tests/test_server.py -q -k report`
Expected: FAIL — 404 from an unregistered route (no `/report/...` handler yet).

- [ ] **Step 3: Write minimal implementation**

In `src/qa_agent/server/app.py`, update the responses import (line 7) to add `HTMLResponse`:

```python
from fastapi.responses import FileResponse, HTMLResponse
```

Add these imports near the other `qa_agent` imports (after line 15):

```python
from qa_agent.report.html import render_html
from qa_agent.report.schema import QAReport
```

Add a helper and two routes after the `/artifact` route (after line 93):

```python
def _safe_run_dir(run_id: str) -> Path:
    """Resolve a run dir under the artifacts dir; 404 on traversal or if it doesn't exist."""
    settings = Settings()
    base = settings.artifacts_dir.resolve()
    run_dir = (base / run_id).resolve()
    if not str(run_dir).startswith(str(base)) or not run_dir.is_dir():
        raise HTTPException(status_code=404)
    return run_dir


@app.get("/report/{run_id}")
def report(run_id: str) -> HTMLResponse:
    run_dir = _safe_run_dir(run_id)
    rj = run_dir / "report.json"
    if not rj.exists():
        raise HTTPException(status_code=404)
    qa_report = QAReport.model_validate_json(rj.read_text(encoding="utf-8"))
    return HTMLResponse(render_html(qa_report, run_dir=run_dir, embed=False))


@app.get("/report/{run_id}/download")
def report_download(run_id: str) -> FileResponse:
    run_dir = _safe_run_dir(run_id)
    f = run_dir / "report.html"
    if not f.exists():
        raise HTTPException(status_code=404)
    return FileResponse(str(f), media_type="text/html", filename=f"qa-report-{run_id[:8]}.html")
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd qa-agent && PYTHONPATH=src ../.venv/bin/python -m pytest tests/test_server.py -q -k report`
Expected: PASS (3 passed). If they fail on the `ARTIFACTS_DIR` assumption, apply the fallback from Step 1's NOTE and re-run.

- [ ] **Step 5: Commit**

```bash
cd qa-agent
git add src/qa_agent/server/app.py tests/test_server.py
git commit -m "feat(server): add /report/{run_id} view and download routes"
```

---

## Task 7: Live-view links after a run finishes

**Files:**
- Modify: `src/qa_agent/server/static/index.html` (the `run_finished` branch, ~lines 178-182)

- [ ] **Step 1: Add a report-link container to the markup**

In `src/qa_agent/server/static/index.html`, immediately after the `<div id="status-bar"></div>` line (line 95), add:

```html
  <div id="report-links" style="margin-top:.75rem"></div>
```

- [ ] **Step 2: Populate it on run_finished**

In the `<script>`, find the `run_finished` branch (lines ~178-182):

```javascript
        if (ev.type === 'run_finished') {
          es.close();
          goBtn.disabled = false;
          statusBar.textContent = 'Run ' + run_id.slice(0, 8) + ' finished.';
        }
```

Replace it with:

```javascript
        if (ev.type === 'run_finished') {
          es.close();
          goBtn.disabled = false;
          statusBar.textContent = 'Run ' + run_id.slice(0, 8) + ' finished.';
          document.getElementById('report-links').innerHTML =
            '<a href="/report/' + run_id + '" target="_blank" ' +
            'style="display:inline-block;padding:.5rem 1rem;background:#16a34a;color:#fff;' +
            'border-radius:6px;text-decoration:none;font-weight:600">View Report &rarr;</a> ' +
            '<a href="/report/' + run_id + '/download" ' +
            'style="margin-left:.5rem;color:#2563eb">Download standalone</a>';
        }
```

- [ ] **Step 3: Manual smoke check**

Run the server and confirm the links render after a run. Since this is static HTML with no unit harness, verify by inspection:

Run: `cd qa-agent && grep -n "report-links\|/report/" src/qa_agent/server/static/index.html`
Expected: shows the new container and both `/report/` links.

- [ ] **Step 4: Commit**

```bash
cd qa-agent
git add src/qa_agent/server/static/index.html
git commit -m "feat(ui): surface View Report and Download links after a run"
```

---

## Task 8: Full-suite regression + optional visual polish

**Files:** none (verification) — optional CSS refinement to `src/qa_agent/report/html.py`

- [ ] **Step 1: Run the entire test suite (no regressions)**

Run: `cd qa-agent && PYTHONPATH=src ../.venv/bin/python -m pytest tests/ -q -m "not browser"`
Expected: all non-browser tests pass, including the new `test_report_html.py`, the added runner test, and the new server route tests.

- [ ] **Step 2: Generate a real dashboard from an existing run and eyeball it**

Pick a populated run and render it:

Run:
```bash
cd qa-agent && PYTHONPATH=src ../.venv/bin/python -c "
from pathlib import Path
from qa_agent.report.html import render_html
from qa_agent.report.schema import QAReport
rd = Path('.runs/0c4b522e7a6f48218623483009b47577')
r = QAReport.model_validate_json((rd/'report.json').read_text())
(rd/'report.html').write_text(render_html(r, run_dir=rd, embed=True))
print('wrote', rd/'report.html')
"
```
Then open the file: `open .runs/0c4b522e7a6f48218623483009b47577/report.html`
Expected: verdict band, ranked defects, collapsible test cases, working filter chips, click-to-zoom screenshots.

- [ ] **Step 3 (OPTIONAL): Delegate visual polish**

The baseline CSS in `html.py` is fully functional. For screen-share-grade refinement (spacing, typography, brand accent), dispatch the `ui-designer` agent with the rendered `report.html` and the layout contract from the spec, constraining it to edit only the `_CSS` constant. Re-run `tests/test_report_html.py` afterward (the `test_includes_styles_and_interactivity` and content tests must still pass).

- [ ] **Step 4: Final commit (if Step 3 changed CSS)**

```bash
cd qa-agent
git add src/qa_agent/report/html.py
git commit -m "style(report): polish dashboard visual treatment"
```

---

## Self-Review Notes

- **Spec coverage:** one renderer/two embed modes (T1-T3), standalone file at end of run (T5), `/report/{id}` route (T6), download route (T6), live-view links (T7), basename-only paths (T2), mixed evidence (T2), screenshot downscale + Pillow + graceful fallback (T2, T4), no-build/no-CDN self-containment (T3). Verdict band, ranked defects, collapsible cases, coverage gaps, filter/lightbox all covered.
- **Resolved:** `artifacts_dir` (config.py:41) has no env alias, so Task 6 tests patch `app_module.Settings` to pin it to `tmp_path` rather than setting an env var.
- **Type consistency:** `render_html(report, *, run_dir, embed)` signature is identical across the renderer, runner (`_save_html_report`), and both server routes. Enum `.value` strings (`"Pass"`, `"critical"`) drive CSS class names consistently (`st-pass`, `sev-critical`).
