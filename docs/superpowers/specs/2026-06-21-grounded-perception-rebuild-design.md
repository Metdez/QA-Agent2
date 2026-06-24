# Design: QA Agent — Grounded Perception/Action Rebuild

**Date:** 2026-06-21
**Status:** Approved — ready for implementation planning
**Scope:** Full rebuild (perception + action + cognitive layer)

## Problem

The QA agent logs in successfully (the email-2FA reader is fixed) but, once inside a real
authenticated feature, it "gets lost and types the user's email into random boxes." Three
confirmed root causes, all verified against the code:

1. **The model is blind.** `screenshot` (`browser/tools.py`) writes a PNG to disk and returns
   the *file-path string* — that string is the entire tool message. There is **zero** image
   encoding anywhere in `src/` (no base64, `image_url`, or content-blocks). The vision-capable
   model receives not a single pixel. Its only perception is `read_text(selector)` (which
   requires already knowing the selector) and tool strings like `"navigated to … (http 200)"`.

2. **No element discovery → selector hallucination.** There is no "what's on this page" tool.
   `click`/`type_text` take a raw CSS `selector` and call `page.click`/`page.fill`, which target
   the **first match**. With no source of truth for what exists, the model invents selectors.
   Proven by the `75f63…` run: it invented `input[placeholder='Search automations']` →
   `page.fill` hung 30s. When a guessed selector matches the first input on the page, the email
   gets typed into *that* box — the exact reported symptom.

3. **Ambiguous post-login state.** `runner._login` runs `complete_login` deterministically
   *before* the agent starts, so the agent wakes up already authenticated on a post-login URL.
   But `build_input` hands it `"Test the feature at this URL: {url}"` (the stale input URL, not
   the live `page.url`), and the system prompt's section 0 is titled "Log in first." `_login`
   also swallows all exceptions and returns nothing, so the agent never learns login succeeded.

The "works on the toy fixture, lost on Enlaye" gap is fully explained: a fixture has one or two
inputs, so a blind first-match `fill` accidentally hits the right box; Enlaye (Next.js, dozens
of inputs, portals/modals) makes blind first-match effectively random.

## Goal

The agent reliably **perceives** a real authenticated Enlaye feature, **targets** elements
unambiguously, runs a **bounded** set of flows one-to-verdict, and emits an evidence-backed
`QAReport` — with no wandering, no re-login attempt, and no mis-typing into the wrong field.

## Architecture

The fix in one sentence: give the agent **eyes and a labeled hand** — a `snapshot` tool that
returns an enumerated, ref-tagged list of interactive elements *plus a real screenshot image* —
and rewrite click/type to act on those **refs** instead of guessed CSS, then tell it, in both
state and prompt, that it is *already logged in* and must **look before it acts**.

### Component 1 — Snapshot service (`browser/session.py`)

The new source of truth for "what is on the page."

- **Enumerate interactive roles** via Playwright `get_by_role` over a fixed set:
  `button, link, textbox, checkbox, radio, combobox, menuitem, tab, switch, option`.
- For each **visible** match emit: a `ref` (`s{gen}-e{i}`), the role, the **accessible name**,
  and value/checked state where relevant.
- **Accessible name** has no clean first-class API off a `Locator`; compute it with a small
  in-page JS function approximating the accessible-name algorithm
  (`aria-label` → `aria-labelledby` text → `innerText` → `placeholder` → `value` → `name`).
  *(Carried risk — the one delicate spot; mirror what browser-use does.)*
- **Store `{ref → Locator}` on the `BrowserSession`.** Bump a generation counter and invalidate
  the map on navigation. Stale-generation refs are rejected with a "re-observe" error.
- **Prune for token budget:** interactive + visible only; cap ~60–80 elements (prioritize by
  viewport position); truncate names to ~80 chars; note overflow ("+N more below fold").
- **Screenshot-bytes helper:** viewport-only (not full-page), downscaled (~1024px wide),
  JPEG quality ~70, returned as base64 — alongside the existing disk-PNG write.

### Component 2 — Tool contract (`browser/tools.py`)

Replace the blind tools; addressing is by **ref**, never CSS.

- `snapshot()` → one multimodal `ToolMessage`: a text element-list + current URL/title +
  console/network **deltas since last step**, **plus a real `image_url` content-block**.
- `screenshot(label)` → still writes the PNG to disk (evidence + live view) **and** returns an
  image content-block.
- `click(ref)` / `type_text(ref, text)` / `read_text(ref)` → resolve `ref` against the stored
  map and act on that exact `Locator`. Unknown/stale ref returns a structured "re-observe"
  error. The non-destructive guardrail runs on the element's **stored accessible name**, not a
  model-supplied string. **Raw-CSS `page.click`/`page.fill` paths are deleted** — first-match
  mis-targeting becomes structurally impossible.
- Keep `login` (now **recovery-only**), `get_console_errors`, `get_failed_requests`.

### Component 3 — Orientation contract (`runner.py`)

Stop discarding the ground truth the agent needs.

- `_login` **returns its status string** (`complete_login` already produces
  `"login complete; now at <url>"` or a specific Blocked reason — today it is discarded).
- `run_qa` threads that **status + the live `session.page.url`** into `build_input`.
- The first human message asserts, in order, **branched on login success vs Blocked**:
  - `AUTH STATE` — "already authenticated; do not look for or attempt login; `login` is already
    used" — OR — "login could not complete: `<reason>`; you are NOT authenticated; record login
    as Blocked; test only pre-auth surface; do not attempt login yourself."
  - `CURRENT LOCATION` — the live `page.url` after pre-login redirects.
  - `FEATURE TO TEST` — the original feature URL; navigate there first if it differs.
  - `MISSION` — exercise main flows, produce a QAReport.
  - `SCOPE` — the brief if present, else crash/5xx/console/broken-UI only.
  - `FIRST STEP` — call `snapshot` before doing anything else.
- Surface `_login`'s currently-swallowed exceptions as a status ("login step errored; auth state
  unknown — call `snapshot` and judge") rather than silence.

### Component 4 — System prompt (`prompts.py`)

Discipline + cognition. Rewrite to add an operating loop the current policy-only prompt lacks.

- **Demote login** from "section 0, do first" to **recovery-only**: act on a sign-in screen
  only if unexpectedly encountered mid-test.
- **Enforce PERCEIVE → PLAN → ACT → VERIFY**, one action per turn:
  1. PERCEIVE — call `snapshot`; reason only over its elements.
  2. PLAN — state the single next action and the specific element (by ref) and expected result.
  3. ACT — exactly one action tool, addressing the element by ref.
  4. VERIFY — re-`snapshot` (+ `screenshot` for evidence), confirm the expected change, check
     `get_failed_requests`/`get_console_errors` after navigations/submits, then record a verdict.
- **Anti-hallucination clauses** (stated high, near-verbatim):
  - Only act on elements in the most recent snapshot; identify every target by its ref.
  - Never write, guess, or construct a CSS selector. Not in the latest snapshot = does not exist.
  - One snapshot is valid for one action; re-snapshot after any page-changing action.
  - Before typing into a field, confirm from the latest snapshot it is the intended one; never
    type the same value into multiple fields to "find the right box."
  - Never type credentials, passwords, or verification codes — auth is handled outside your control.
- **Planner (DeepAgents todos):** after the first snapshot, enumerate a **finite flow list** as
  todos (from the brief if present, else from visible primary nav/actions); work **one flow to a
  terminal verdict before the next**, marking each todo with its Pass/Fail/Blocked/Skipped.
- **Drift guards:** per-flow action budget (record Blocked and move on if exceeded); do not
  navigate out of the feature's area to chase unrelated links; two identical consecutive
  snapshots after an action = no-op (record, do not repeat).
- **Failure protocol:** never immediately retry an identical action; re-`snapshot` first;
  diagnose (not-yet-rendered vs genuine defect); **convert failures into verdicts**, not retries;
  at most one alternative attempt (scroll into view / dismiss overlay) before Blocked/Fail.
- **Termination & evidence:** stop when every flow has a verdict or the budget is hit, then emit
  the QAReport. Every Fail and Defect must cite a concrete artifact (a screenshot path actually
  captured this run, a console error string, or an HTTP status); a verdict without one is
  downgraded to Blocked. One **reflection pass** before finalizing — review each case for a cited
  artifact and snapshot-consistency, correct or downgrade — exactly one, not a loop.

### Component 5 — Agent assembly + plumbing (`agent.py`, `runner.py`)

- Confirm the DeepAgents todo-planner built-in is enabled in `create_deep_agent`.
- Add a **message-trim hook** keeping only the latest 1–2 image content-blocks in history
  (prevents unbounded image-token growth across a long run).
- **Verify `response_format=QAReport` coexists with image tool histories.** If `create_deep_agent`
  uses native json-schema response_format and it conflicts with image inputs, fall back to an
  `emit_report` tool typed to `QAReport`.
- Fix two now-broken heuristics: `stream_events`' `content.endswith(".png")` screenshot detection
  (screenshots are image blocks now, not path strings) and `_save_report`'s
  `last_message`-is-a-JSON-string assumption.

## Data flow

Oriented first message (auth-state + live URL + feature target) → agent calls `snapshot` →
enumerates flow todos → per flow: `snapshot → plan → act(ref) → verify → record verdict` →
reflection pass → `QAReport`. Every action is bracketed by snapshots, so every verdict has a
real artifact available to cite.

## Step 0 — de-risk before building (½ day, gates everything)

One throwaway call proving (a) gpt-5.5-via-OpenRouter actually *receives* and describes an
`image_url` content-block through the configured LangChain model, (b) `response_format=QAReport`
coexists with image tool-returns in the same conversation, and (c) **LangSmith tracing still
records cleanly** with image content-blocks + structured output in the message history (tracing is
already wired and verified — the image/response_format changes must not break the middleware).
All three flagged as make-or-break unknowns; cheap to test now, expensive to discover late.

## Dependencies to preserve (do not regress)

The agent build is complete through Task 19 with **46 tests passing**; this rebuild changes the
perception/cognition layer only. The implementation must keep the following intact:

- **The 46 passing tests** — the regression baseline. Update only the screenshot/heuristic tests
  that legitimately change with image-block returns; keep the rest green.
- **The email-2FA login tool** — `login`/`complete_login` opens a *second tab* (Outlook webmail)
  and manages `BrowserSession` state. The new snapshot service adds ref-map + generation state to
  the same session; the two must not collide. Cover with an integration test that runs a login
  (fixture webmail) immediately followed by a `snapshot` on the app tab.
- **The live-view SSE server + client** (`server/`) — perception changes are agent-internal; the
  live view must keep streaming step events + screenshot thumbnails. Screenshots still write PNGs
  to disk precisely so this keeps working.
- **LangSmith end-to-end tracing** — verified in Step 0 (c) above and re-checked after the build.
- **The brief → `SCOPE` contract** — the optional codebase-brief input still flows into the first
  message's `SCOPE` section unchanged; the `codebase-brief-generator` output format is unaffected.
- **Non-destructive guardrails** — preserved and *strengthened*: the guardrail now anchors to the
  element's stored accessible name (a11y semantics) instead of a model-supplied description string.

> Out of scope (consistent with locked intent): phone-based 2FA (lands at Enlaye ~2 weeks out) and
> the human-gated live smoke test vs Enlaye pre-prod (Task 20) remain as-is.

## Testing

- **Step-0 smoke** — image is actually seen; structured output coexists with image history.
- **Unit — snapshot enumeration** on a fixture with many inputs: ref-map correctness, prune/cap,
  name truncation, stale-generation ref rejection.
- **Regression for the original bug** — a page with ~5 inputs; assert `type_text(ref)` lands in
  the *named* field, never the first; assert no path exists to type via raw CSS.
- **Unit — orientation contract** — `_login` status threaded; first message branches correctly on
  success vs Blocked.
- Update the screenshot/heuristic tests broken by image-block returns; keep the existing 46 green.
- **Live smoke vs the Enlaye automations feature** — real acceptance: no re-login, no mis-typing,
  a bounded flow traversal, an evidence-backed report.

## Carried risks (resolve in-build)

1. **Accessible-name off a `Locator`** — no clean API; in-page JS approximation is the pragmatic
   path and the one spot needing care.
2. **langchain-core version behavior** — return an *explicit* `ToolMessage` for multimodal content
   rather than a bare content list; check the vendored `deepagents`/`langchain-core` pin.
3. **OpenRouter image block shape** — confirm `build_model`'s client forwards
   `{"type":"image_url","image_url":{"url":"data:image/jpeg;base64,…"}}` unmodified (Step 0).
4. **`response_format` strategy × image history** — forced-tool vs native json-schema; fallback is
   the `emit_report` tool.
5. **Image-token growth** — accumulated screenshots cost tokens every turn; the trim hook bounds it.

## Build sequence

Step 0 spike → snapshot + image returns + ref-based actions (perception core) → orientation
contract → prompt loop + anti-hallucination clauses → planner + budgets + failure protocol +
termination + reflection → plumbing fixes (`agent.py`/`runner.py`) → tests → live smoke vs Enlaye.

## Files touched

- `src/qa_agent/browser/session.py` — ref-map storage + invalidation, role-enumeration snapshot
  builder, downscaled/JPEG screenshot-bytes helper.
- `src/qa_agent/browser/tools.py` — `snapshot` tool; image-returning `screenshot`; ref-based
  `click`/`type_text`/`read_text`; delete raw-CSS paths.
- `src/qa_agent/runner.py` — `_login` returns status; thread status + live `page.url` into
  `build_input`; branch the first message; fix `stream_events` `.png` heuristic and `_save_report`.
- `src/qa_agent/prompts.py` — perceive→plan→act→verify loop, anti-hallucination clauses, planner,
  drift guards, failure protocol, termination/evidence/reflection; demote login to recovery-only.
- `src/qa_agent/agent.py` — confirm planner enabled; message-trim hook; verify response_format path.
- `tests/` — snapshot enumeration, ref-targeting regression, orientation contract; update broken
  screenshot/heuristic tests.
- `src/qa_agent/report/schema.py` — no change expected (`evidence` field already present).
