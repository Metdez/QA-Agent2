# QA Findings Dashboard — Design

**Date:** 2026-06-23
**Status:** Approved (design)
**Author:** Zack + Claude

## Problem

The QA agent already produces a complete, structured `QAReport` (`report/schema.py`) and
persists it to `.runs/<id>/report.json` alongside `step-NNN.png` screenshots. But nothing
renders that report for a human. `render_markdown` exists and isn't wired up; the FastAPI live
view only streams raw step events. The "last mile" — a readable, shareable findings report — is
missing.

## Goal

When a run finishes, produce an **interactive HTML dashboard** of the findings, available two
ways: a self-contained portable file (emailable/Slack-able) and a server-rendered route the live
view links to. Target polish: internal demo / screen-share grade.

## Non-Goals (YAGNI)

- No chart/graph library (a pass/total ratio bar is enough).
- No cross-run history or index page (each run = one report).
- No PDF export (browser print is sufficient; client-grade polish was not requested).
- No React / build step / CDN dependency.
- `render_markdown` is left as-is (not removed, not extended).

## Core Principle

The dashboard is a **rendering concern, not agent behavior**. The agent's data is already
complete; rendering is a deterministic `report -> HTML` function. No LLM involvement, no new agent
steps, no token cost, and fully unit-testable.

## Architecture

### One renderer, two outputs

New module `src/qa_agent/report/html.py`:

```python
def render_html(report: QAReport, *, run_dir: Path, embed: bool) -> str: ...
```

- `embed=True` — screenshots inlined as base64 `data:` URIs → a **standalone portable file**.
- `embed=False` — screenshots referenced via the existing `/artifact?path=...` route → a
  **lighter server-rendered page**.

This function is the single isolation boundary. Both delivery paths call it and only differ in
the `embed` flag. CSS and the enhancement JS live in `html.py` as string constants (no build
step, matching the existing `server/static/index.html` philosophy).

### Rendering strategy: progressive enhancement

Python bakes the report content into **real DOM** (status pills, defect cards, step rows,
`<img>` tags). JavaScript only *enhances* — filter chips, expand/collapse, screenshot lightbox.
Rationale: the report stays readable if JS fails, is accessible, and is straightforward to assert
on in tests (the rendered text/markup is present in the returned string).

### Delivery path 1 — standalone file

In `runner.py`, immediately after `_save_report` writes `report.json`, a new best-effort
`_save_html_report(run_dir, report)` calls `render_html(..., embed=True)` and writes
`.runs/<id>/report.html`. Same "never break a run" guarantee as `_save_report` (swallow and log
on failure).

**Embedded-screenshot size control.** Base64-inlining raw PNGs makes a 20-screenshot run a
multi-MB file that is slow to open and clogs inboxes. When `embed=True`, screenshots are
downscaled to a bounded thumbnail (max ~900px on the long edge) and re-encoded before inlining,
using Pillow if available and falling back to raw-bytes inlining if not (best-effort, never
fails the render). The lightbox shows the same embedded thumbnail — full-resolution originals
remain on disk as `step-NNN.png` for anyone who needs them. In `embed=False` mode no resizing
happens; the `/artifact` route serves the original file.

### Delivery path 2 — server route

New FastAPI route in `server/app.py`:

```
GET /report/{run_id}
```

Loads `report.json` from the run dir, validates it into `QAReport`, returns
`render_html(..., embed=False)` as an `HTMLResponse`. Returns 404 if the run or its `report.json`
does not exist.

### Live-view integration

The existing streaming live view (`server/static/index.html`) is otherwise untouched. On the
`run_finished` SSE event, it adds a prominent **"View Report →"** button linking to
`/report/{run_id}`, plus a **"Download standalone"** link to `.runs/<id>/report.html` via the
`/artifact` route.

## The Dashboard Layout

Self-contained HTML, inline CSS + vanilla JS. Sections in QA-priority order:

1. **Verdict band** — feature URL, environment, large `passed/total` ratio, a derived overall
   status pill (any Fail or Critical defect → red; all flows pass → green; blocked → amber), and
   the summary text.
2. **Defects, ranked severity-first** — the headline for a QA reader. Severity-colored cards,
   each with description and evidence (screenshot thumbnails + console/HTTP strings). Critical /
   5xx float to the top (reuse the existing `_SEV_ORDER` sort from `render.py`).
3. **Test cases** — one collapsible row per flow with a status pill; expand to reveal steps
   (action → expected → actual → status) and per-case evidence thumbnails.
4. **Coverage gaps** — what wasn't tested and why, so "Blocked at login" reads as honest scope
   rather than silent omission.

Interactions (vanilla JS over the baked DOM): filter chips by status and severity,
expand/collapse all, and a screenshot lightbox (click thumbnail → full-size overlay).

**Evidence items are mixed.** Each `evidence` entry is either a screenshot path (ends in
`.png`) or a plain string (e.g. `"Initial get_failed_requests: (none)"`, an HTTP status, a
console error). The renderer detects the `.png` suffix: path-like items render as thumbnails
(base64 or `/artifact` per mode), everything else renders as inline monospace text.

## Security / Privacy

Evidence strings currently embed absolute local paths (e.g. `/Users/zackhanna/...`). A shareable
file must not leak the local filesystem layout. The renderer displays screenshot **basenames
only** (e.g. `step-003.png`), for both screenshot `<img>` rendering and any path shown in
evidence text. This is covered by a test.

This change does not touch credential/secret handling; no passwords or codes are ever part of a
`QAReport`, so the dashboard has no new secret-exposure surface.

## Components & Boundaries

| Unit | Responsibility | Depends on |
|------|----------------|------------|
| `report/html.py::render_html` | Pure `QAReport -> HTML string` (both embed modes) | `report/schema.py`, stdlib base64, `run_dir` files |
| `runner.py::_save_html_report` | Write standalone `report.html` at end of run (best-effort) | `render_html` |
| `server/app.py::GET /report/{run_id}` | Serve server-rendered report | `render_html`, `report.json` on disk |
| `server/static/index.html` (edit) | Surface "View Report" / "Download" after `run_finished` | route + file path |

## Testing (TDD)

`render_html` is a pure function, so tests are direct:

- Content present: url, environment, summary, `passed/total`, every defect title + severity
  class, every test-case flow + its steps, every coverage gap.
- `embed=True` → output contains `data:image/png;base64,` and does **not** contain `/artifact`.
- `embed=False` → output contains `/artifact?path=` and does **not** contain a base64 image blob.
- Empty `defects` and empty `test_cases` render without crashing.
- **No absolute filesystem paths** appear in the output (only basenames).
- `embed=True` downscales: a large source PNG yields a bounded thumbnail (long edge ≤ cap), and
  rendering still succeeds when Pillow is unavailable (graceful raw-bytes fallback, no crash).
- Route: FastAPI `TestClient` → `/report/{id}` returns 200 + HTML for an existing run, 404 for a
  missing run.
- Runner: after a run, `report.html` exists in the run dir (best-effort write succeeded).

## Files

- NEW `src/qa_agent/report/html.py`
- NEW `tests/test_report_html.py`
- EDIT `src/qa_agent/runner.py` (write `report.html`)
- EDIT `src/qa_agent/server/app.py` (add `/report/{run_id}`)
- EDIT `src/qa_agent/server/static/index.html` (post-run links)
- EDIT `requirements.txt` — add `Pillow` as a dependency (used for embedded-screenshot
  downscaling; the renderer degrades gracefully without it, but it should be present so standalone
  files stay small)

The live-view "Download standalone" link is served by a dedicated `GET /report/{run_id}/download`
route (FileResponse of the on-disk `report.html`), rather than the generic `/artifact` route — so
the browser JS never needs the absolute artifacts path and no local path is exposed client-side.

## Future Considerations (explicitly deferred, on record)

These are sound next steps that this design intentionally does **not** build, but does not block:

- **JUnit XML export.** Emitting a JUnit-style XML alongside the HTML would let runs plug into CI
  dashboards and standard test-report tooling. Cheap to add later from the same `QAReport`.
- **Jinja2 templates.** CSS/JS live as in-module string constants now (one page, no build step).
  If a second report view or shared partials appear, migrate to Jinja2 — the natural refactor.
- **Hosting / shareable links.** The `embed=True` output is exactly what would later be pushed to
  S3/GCS for a durable URL; local-only is a POC constraint, not an architectural one.
- **Trends / charts.** Pass-rate-over-time and defect heatmaps need cross-run history; all the
  data already lives in per-run `report.json` if/when that's wanted.

We deliberately do **not** adopt an existing test-report framework (Allure, pytest-html,
Playwright HTML reporter): they consume test-runner output, not our agent's `QAReport` model, so
adapting our findings to their schemas would cost more than the small bespoke renderer and would
flatten the QA narrative (LLM-ranked defects, coverage gaps, per-flow verdicts). We borrow their
UX conventions (collapsible suites, severity colors, click-to-enlarge evidence) without the
dependency.

## Implementation Note

The Python renderer, route, and runner wiring are implemented directly (all data-shape and
security context is already in hand). The dashboard's CSS / visual treatment may be delegated to
the `ui-designer` agent for the screen-share polish, against the layout defined above.
