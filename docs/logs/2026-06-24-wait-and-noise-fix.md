# QA Agent Fix — Slow-UI Waiting + Noise Filtering (2026-06-24)

Compact log of the session that fixed the Enlaye "FAIL 3/5 flows passed" run.

## Problem (reported)

A run against the Enlaye Green Line Extension Project Chat returned **"FAIL 3/5 flows passed"** when there should have been no failures. Two complaints:
1. The chat needs to **wait longer** — the streaming answer was marked **BLOCKED** after a few fast re-snapshots, despite the master context saying "it's slow, please wait."
2. A **"Technical health during Project/Chat navigation"** flow was marked FAIL over a Next.js RSC prefetch 404 (`?_rsc=`) + Clerk dev-key/CSS warnings — *"that shit shouldn't even be a thing."*

## Diagnosis (root causes — agent bugs, not Enlaye bugs)

1. **No wait primitive.** `prompts.py:94` said "wait once and re-`snapshot`" but **no wait tool existed**. Re-snapshots are millisecond tool calls, so the agent looped skeleton→snapshot→skeleton, burned its 8-action cap (`prompts.py:85`), and recorded BLOCKED. A streaming answer needs wall-clock *seconds*. Master-context "please wait" was injected as read-only background (`runner.py:162`) — noticed, not actionable.
2. **Noise scored as a failed flow.** `get_console_errors`/`get_failed_requests` had zero filtering (`session.py:59-65`). The agent *invented* a "technical health" test case (nothing in the prompt told it to) and marked it FAIL. `_overall_status` (`html.py:21-31`) turns any one FAIL red. A prior run handled identical noise correctly → **non-deterministic**.

## Process

- Plan-mode workflow: 3 parallel `Explore` agents mapped the code, 1 `Plan` agent designed the fix.
- Per user request, dispatched 3 specialists (`prompt-engineer`, `qa-expert`, `test-automator`) on **Sonnet** to critique; synthesized in Opus.
- Review caught 6 real gaps and 1 added risk (see below).

## Decisions (user-confirmed)

- Wait budget: **generous (~2 min)**.
- Benign noise: **hidden from the verdict** (tagged KNOWN-BENIGN, ignored — no defect, no note).

## Key review corrections folded in

| Gap | Fix |
|---|---|
| `runner.py` pacing edit opened a **prompt-injection hole** | **Dropped it**; patience taught via trusted system prompt instead |
| Bare `"clerk"` substring would hide a real Clerk 401 | Narrowed to exact strings (`development keys`, `missing structural css`) |
| A 5xx on an `_rsc` URL would be suppressed | `_is_benign_req`: `if status >= 500: return False` |
| Anti-noise rule placed *after* generation | Moved to `Plan your coverage`, before `write_todos` |
| "still-loading ≠ Fail" could hide a real errored submit | Must re-check `get_failed_requests`/`get_console_errors` after each wait |
| Misleading "4/5" when one flow is blocked | BLOCKED excluded from `passed`/`total`; blocked count in `summary` |

## Changes shipped

- **`browser/tools.py`** — `wait(seconds, reason)` tool (≤30s/call, 180s run ceiling, reports `stable`/`still changing`); module-level `_is_benign_req` / `split_failed_requests` / `split_console` + tightened allowlist; readers rewritten to `ACTIONABLE` / `KNOWN-BENIGN`.
- **`prompts.py`** — 6 edits: no technical-health flow (before `write_todos`); slow/streaming `wait` exception (waits don't count against the 8-action cap; still-loading→BLOCKED not FAIL); fixed dead "wait once" ref; ACTIONABLE-scoped crash detection + "≥LOW" floor; BLOCKED excluded from `passed`/`total`; reflection check #5.
- **`runner.py`** — noise audit in `finally`: suppressed items → `run.log` DEBUG + one `qa_noise_suppressed` count event (defensive `getattr`). No injection-guard change.
- **Tests** — `tests/test_console_filter.py` (5xx never suppressed, RSC/Clerk-warning benign, Clerk-401 actionable, CSP benign); `tests/test_wait_tool.py` (registration, 30s clamp, budget backstop).

## Verification

| Check | Result |
|---|---|
| New filter + wait tests | 7 passed |
| Full non-browser suite | 136 passed (caught + fixed a stub-session `AttributeError` in `finally`) |
| Browser tool tests (real Chromium) | 9 passed |
| **Live E2E vs. real chat** | **Not run** — spends OpenRouter key; user to run |

**Expected on the live re-run:** agent calls `wait` repeatedly on chat submit (visible in `events.jsonl`); no "Technical health" flow; RSC 404 + Clerk warnings absent from verdict; headline **5/5** (or **4/4 + 1 blocked** if chat never resolves) — never FAIL.

## Follow-up

- The `_BENIGN_*` allowlist is the security-sensitive line — extend cautiously (too broad hides real defects); the `qa_noise_suppressed` counts make over-suppression observable.
- Plan file: `~/.claude/plans/you-are-an-expert-sharded-micali.md`.
