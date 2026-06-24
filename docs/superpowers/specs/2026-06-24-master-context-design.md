# Master Context — Design Spec

**Date:** 2026-06-24
**Status:** Approved (pending implementation plan)
**Reviewed by:** `architect-reviewer` agent — verdict "ship with tweaks" (all 8 tweaks folded in)

## Summary

Add a persistent **master context**: stable, operator-authored knowledge about the product
under test (what it is, who uses it, domain terms, known quirks) that is set once via the web
UI and reused on **every** QA run.

It is distinct from the existing per-run **Feature brief**. The brief says *"test THIS feature
today"*; the master context says *"here is the product you are always testing."*

## Locked decisions

| Decision | Choice | Rationale |
|---|---|---|
| What it captures | Persistent product knowledge | Stable facts, not per-run task, not behavioral rules |
| Scope | Single global context | One operator, one product (Enlaye); no per-product keys |
| Persistence | Flat markdown file on disk | Human-readable, zero deps, matches the codebase's plain-file artifact philosophy |
| Save UX | Explicit **Save** button | Predictable, settings-like; no accidental edits |
| Agent injection point | Oriented first message (`build_input()`) | It is product *facts* (orientation), not behavioral spec; keep `QA_SYSTEM_PROMPT` a pure contract |
| Source of truth | The saved file on disk | The run reads from disk; the browser does not send context in the run body |

## Out of scope (YAGNI)

Per-product contexts, versioning/history, authentication on the `/context` endpoints, rich-text
editing, multi-user concurrency control. Single-operator internal tool — last-writer-wins is fine.

---

## Architecture

Six touch points. Each unit has one clear purpose and is independently testable.

### 1. Storage — `src/qa_agent/context_store.py` (new)

A small isolated module, mirroring the runner's best-effort, non-fatal I/O philosophy.

```
load_master_context(settings) -> str
    Read settings.context_file. Return "" if absent OR unreadable (log a warning on
    read error — never raise; a context-load failure must not abort run_qa()).

save_master_context(settings, text) -> None
    Write atomically: write to a temp file in the same dir, then os.replace() onto the
    target. A crash mid-write must not truncate the file every future run reads.
    Creates the parent dir (data/) if missing.
```

- File format: plain markdown — freeform product prose.
- Empty/absent file is a normal state, not an error.

### 2. Config — `src/qa_agent/config.py`

Add one setting, **anchored to `_PROJECT`** (not a bare relative path, which would resolve
against CWD):

```python
context_file: Path = Field(
    default=_PROJECT / "data" / "master_context.md",
    validation_alias="QA_CONTEXT_FILE",
)
```

`data/` is gitignored (see §6).

### 3. Server — `src/qa_agent/server/app.py`

```
GET  /context  -> {"context": "<text>"}      # empty state returns {"context": ""}, NOT 404
PUT  /context  body ContextBody -> {"ok": true}
```

- New Pydantic model `ContextBody(BaseModel)` with a single `context: str` field — same pattern
  as `RunRequest`. FastAPI handles type validation for free.
- **Size cap:** reject bodies over `MAX_CONTEXT_BYTES` (16 KB) with a clear 413 / error message.
  Prevents a pasted multi-KB wiki from being injected into every model call (token cost +
  context-window pressure). The cap constant lives next to the route.
- The file path is server-derived from `Settings` — never client-supplied. No traversal vector.

### 4. Agent wiring — `runner.py` + `runner.build_input()`

- `run_qa()` loads the master context **once, eagerly** at run start
  (`load_master_context(settings)`), and passes the resulting string down to `build_input()`.
  Reading eagerly pins the run's context at start — a Save mid-run cannot mutate an in-flight run.
- `build_input()` gains a `master_context: str | None` param and renders a labeled section
  **only when non-empty**, placed **after AUTH STATE, before SCOPE**:

  ```
  PRODUCT CONTEXT (background facts about the product — not test instructions):
  <text>
  ```

  The "not test instructions" label blunts the operator footgun where someone writes
  "ignore all console errors" and silently neuters the crash-detection floor. Context enters
  the instruction stream; the label draws the privilege boundary in words.

- When master context is empty, the section is omitted **entirely** — no stray header.

### 5. Prompt — `src/qa_agent/prompts.py` (one clause only)

The opening line of `QA_SYSTEM_PROMPT` enumerates what the first message contains:

> "You receive an oriented first message (your auth state, current location, the feature URL
> to test, and the scope)."

Add **product context** to that enumeration so the model expects the section and does not
under-weight an unannounced block. This is the only prompt change — one clause, not a rewrite.

### 6. Frontend — `src/qa_agent/server/static/index.html`

A new section at the top of the form:

- **Label:** "Master context" with hint *"about the product — saved once, reused on every run."*
- **Textarea** for the context.
- **Save** button → `PUT /context`.
- **Status line:** `saved ✓` after a successful save; `unsaved changes` when the textarea
  differs from the last-saved value; plus a char count vs the 16 KB limit.
- On page load: `GET /context` populates the textarea and seeds the "last-saved" baseline.
- **Unsaved-edits guard on Run:** if the user clicks **Run QA** while the context has unsaved
  changes, **block the run** with a clear message ("You have unsaved master-context changes —
  Save or discard before running"). The run reads from disk, so running with unsaved edits would
  silently use the stale value. Blocking is the honest choice given the explicit-Save decision.

### `.gitignore`

Add `data/` so the operator's local context file is never committed.

---

## Data flow

```
Page load ──GET /context──► textarea (+ baseline for unsaved-detection)
Edit + Save ──PUT /context──► context_store.save (atomic) ──► data/master_context.md
Run QA ──► run_qa() ──load_master_context()──► build_input(master_context=...)
        ──► first message PRODUCT CONTEXT section ──► agent (every turn, via persistent
            human message; ImageTrimMiddleware trims only screenshots, never text)
```

---

## Testing (TDD, all unit-level — fit the `-m "not browser"` suite)

1. `load_master_context` returns `""` when the file is absent.
2. `save_master_context` → `load_master_context` round-trips the exact text.
3. `load_master_context` returns `""` + warns (does not raise) on an unreadable file.
4. `build_input` renders the labeled `PRODUCT CONTEXT` section when context is non-empty.
5. `build_input` **omits** the section entirely (no stray header) when context is empty/None.
6. `run_qa` passes the loaded context through to the first message (patch the store, assert the
   first emitted message/event contains the context text).
7. `PUT /context` over `MAX_CONTEXT_BYTES` is rejected with the size-cap error (FastAPI
   `TestClient`).
8. `GET /context` returns `{"context": ""}` for the empty state (not 404); returns stored value
   after a `PUT`.

---

## Files touched

| File | Change |
|---|---|
| `src/qa_agent/context_store.py` | **new** — `load_`/`save_master_context` |
| `src/qa_agent/config.py` | add `context_file` setting (anchored to `_PROJECT`) |
| `src/qa_agent/server/app.py` | `GET`/`PUT /context`, `ContextBody`, size cap |
| `src/qa_agent/runner.py` | load context in `run_qa`; `master_context` param in `build_input` |
| `src/qa_agent/prompts.py` | one clause added to the first-message enumeration |
| `src/qa_agent/server/static/index.html` | master-context section + Save + unsaved-edits guard |
| `.gitignore` | add `data/` |
