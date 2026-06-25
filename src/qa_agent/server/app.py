import asyncio
import json
import logging
import mimetypes
import uuid
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.responses import (
    FileResponse, HTMLResponse, JSONResponse, Response, StreamingResponse,
)
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sse_starlette.sse import EventSourceResponse

from qa_agent.auth import current_org, require_user, DEMO_ORG_ID
from qa_agent.urls import normalize_host
from qa_agent.ratelimit import RateLimiter
from qa_agent.steering import STEER_CHANNELS, build_decision
from qa_agent.config import Settings, get_settings
from qa_agent.dispatcher import LocalDispatcher
from qa_agent.inbox import EmailAccount
from qa_agent.live import LIVE_SESSIONS, mjpeg_chunk
from qa_agent.runner import run_qa  # patched in tests
from qa_agent.report.html import render_html
from qa_agent.report.schema import QAReport
from qa_agent.secrets import Credentials
from qa_agent.context_store import MAX_CONTEXT_BYTES
from qa_agent.store.factory import build_stores

_log = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    run_store, ctx_store = build_stores(settings)
    app.state.run_store = run_store
    app.state.context_store = ctx_store
    app.state.dispatcher = LocalDispatcher(max_concurrent=settings.max_concurrent_runs)
    app.state.store_kind = "supabase" if settings.use_supabase else "local"
    app.state.demo_limiter = RateLimiter(
        limit=settings.demo_run_limit, window_s=settings.demo_run_window_s
    )
    n = await run_store.sweep_orphans(steel_api_key=settings.steel_api_key, steel_api_base=settings.steel_api_base)
    if n:
        _log.info("swept %d orphaned runs", n)
    yield


app = FastAPI(title="QA Tester Agent", lifespan=lifespan)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    resp = await call_next(request)
    resp.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return resp


@app.exception_handler(Exception)
async def unhandled(request: Request, exc: Exception) -> JSONResponse:
    _log.exception("unhandled error")
    return JSONResponse(status_code=500, content={"detail": "internal error"})


def get_run_store(request: Request):
    return request.app.state.run_store


def get_context_store(request: Request):
    return request.app.state.context_store


def _client_ip(request: Request) -> str:
    """Client key for the demo rate limit. The LEFTMOST X-Forwarded-For entry is
    client-supplied and spoofable; trust only the rightmost hop, which our proxy
    (Railway edge) appends from the connection it actually saw. Fall back to the
    socket peer.
    # ponytail: soft demo throttle, NOT a security boundary — the hard control is
    # auth. Assumes a single trusted proxy (Railway); if more proxies are added,
    # skip N hops from the right or move the gate to a server-issued session cookie.
    """
    xff = request.headers.get("x-forwarded-for")
    if xff:
        hops = [h.strip() for h in xff.split(",") if h.strip()]
        if hops:
            return hops[-1]
    return request.client.host if request.client else "unknown"


@app.get("/health")
def health(request: Request) -> dict:
    return {"status": "ok", "store": request.app.state.store_kind}


@app.get("/config")
def public_config() -> dict:
    """Public client config for the SPA (supabase-js). Exposes ONLY the anon/public
    values — never the service-role key or JWT secret."""
    s = get_settings()
    return {"supabase_url": s.supabase_url, "supabase_anon_key": s.supabase_anon_key}

_STATIC = Path(__file__).resolve().parent / "static"
app.mount("/static", StaticFiles(directory=str(_STATIC)), name="static")

# run_id -> (owning_org, asyncio.Queue) — org stored so /events can reject foreign callers
_QUEUES: dict[str, tuple[str, asyncio.Queue]] = {}

_LIVE_FPS = 4         # MJPEG frame rate for the live browser view
_LIVE_WAIT_S = 20.0   # seconds to wait for a dispatched run's browser to register before giving up

class ContextBody(BaseModel):
    context: str


class SteerBody(BaseModel):
    decision: str  # approve | edit | reject | respond
    message: str | None = None
    edited_args: dict | None = None


class SteerMessageBody(BaseModel):
    text: str


class RunRequest(BaseModel):
    url: str
    brief: str | None = None
    username: str | None = None
    password: str | None = None
    email_address: str | None = None  # Outlook/email login for fetching 2FA codes
    email_password: str | None = None


@app.get("/")
def index() -> FileResponse:
    return FileResponse(str(_STATIC / "index.html"))


@app.get("/context")
async def get_context(org: str = Depends(current_org), cs=Depends(get_context_store)) -> dict:
    """Return the org's persisted master context. Empty state is {"context": ""}, never a 404."""
    return {"context": await cs.load_context(org)}


@app.put("/context")
async def put_context(
    body: ContextBody, org: str = Depends(current_org), cs=Depends(get_context_store)
) -> dict:
    """Persist master context for the org. Rejects oversized bodies so it can't bloat every run."""
    if len(body.context.encode("utf-8")) > MAX_CONTEXT_BYTES:
        raise HTTPException(status_code=413, detail=f"context exceeds {MAX_CONTEXT_BYTES} bytes")
    await cs.save_context(org, body.context)
    return {"ok": True}


@app.post("/run")
async def start_run(
    req: RunRequest,
    request: Request,
    org: str = Depends(current_org),
    run_store=Depends(get_run_store),
    context_store=Depends(get_context_store),
) -> dict:
    settings = Settings()
    # One id to rule them all: queue key == store key == artifact dir == the returned run_id.
    run_id = uuid.uuid4().hex
    if org == DEMO_ORG_ID and not request.app.state.demo_limiter.allow(_client_ip(request)):
        raise HTTPException(
            status_code=429, detail="demo limit reached — sign up to run more"
        )
    queue: asyncio.Queue = asyncio.Queue()
    _QUEUES[run_id] = (org, queue)
    creds = Credentials(req.username, req.password) if req.username and req.password else None
    email_account = (
        EmailAccount(req.email_address, req.email_password, settings.imap_host, settings.imap_port)
        if req.email_address and req.email_password
        else None
    )

    async def _drive() -> None:
        try:
            async for ev in run_qa(
                req.url, req.brief, creds, settings, email_account=email_account,
                run_store=run_store, context_store=context_store, org_id=org, run_id=run_id,
            ):
                await queue.put(ev)
        except Exception as exc:  # surface failures to the live view
            await queue.put({"type": "error", "message": str(exc)})
        finally:
            await queue.put({"type": "__done__"})

    # Fire-and-forget via the dispatcher (honours the concurrency cap); /run still returns
    # the run_id immediately even if the run is queued behind the cap.
    await request.app.state.dispatcher.enqueue(_drive())
    return {"run_id": run_id}


@app.get("/runs")
async def list_runs(
    host: str | None = None,
    org: str = Depends(require_user),
    store=Depends(get_run_store),
) -> dict:
    if host is not None:
        # Filter by domain; raise the limit so the per-domain count matches /domains
        # (which aggregates up to 10k), and re-normalize the param so direct API
        # callers passing a mixed-case host still match.
        host = normalize_host(host)
        runs = [r for r in await store.list_runs(org, limit=10_000)
                if normalize_host(r.url) == host]
    else:
        runs = await store.list_runs(org)
    return {"runs": [
        {"id": r.id, "url": r.url, "status": r.status, "summary": r.summary,
         "passed": r.passed, "total": r.total, "defect_count": r.defect_count,
         "created_at": r.created_at.isoformat() if r.created_at else None}
        for r in runs]}


@app.get("/domains")
async def domains(org: str = Depends(require_user), store=Depends(get_run_store)) -> dict:
    ds = await store.list_domains(org)
    return {"domains": [
        {"host": d.host, "run_count": d.run_count, "feature_count": d.feature_count,
         "first_seen": d.first_seen.isoformat() if d.first_seen else None,
         "last_run": d.last_run.isoformat() if d.last_run else None} for d in ds]}


@app.get("/domains/{host}/features")
async def domain_features(host: str, org: str = Depends(require_user), store=Depends(get_run_store)) -> dict:
    fs = await store.list_features(org, host)
    return {"features": [
        {"name": f.name, "status": f.status, "run_count": f.run_count,
         "last_run_at": f.last_run_at.isoformat() if f.last_run_at else None,
         "first_tested_at": f.first_tested_at.isoformat() if f.first_tested_at else None} for f in fs]}


@app.get("/events/{run_id}")
async def events(
    run_id: str, org: str = Depends(current_org), store=Depends(get_run_store)
) -> EventSourceResponse:
    # Read-through, OR not AND: the live queue AND events.jsonl both hold every event, so
    # never replay-then-tail (that double-delivers). Active run -> tail the queue; otherwise
    # replay the persisted events for a finished run / reconnect.
    entry = _QUEUES.get(run_id)

    async def _gen():
        if entry is not None:
            q_org, queue = entry
            # IDOR guard: an active run belonging to another org is indistinguishable from
            # "unknown" to the caller. (No-op today with a single default org; correct when
            # JWT auth lands and orgs are distinct.)
            if q_org != org:
                yield {"data": json.dumps({"type": "error", "message": "unknown run"})}
                return
            # Active run: the queue already buffers all undelivered events for a fresh
            # connection. Pop it in finally so an early client disconnect can't leak the
            # queue and orphan the producer.
            try:
                while True:
                    ev = await queue.get()
                    if ev.get("type") == "__done__":
                        break
                    yield {"data": json.dumps(ev)}
            finally:
                _QUEUES.pop(run_id, None)
            return
        # Finished run or reconnect-after-done: replay persisted events from the store.
        rec = await store.get_run(org, run_id)
        if rec is None:
            yield {"data": json.dumps({"type": "error", "message": "unknown run"})}
            return
        for ev in await store.get_events(org, run_id):
            yield {"data": json.dumps(ev)}

    return EventSourceResponse(_gen())


@app.post("/steer/{run_id}")
async def steer(run_id: str, body: SteerBody, org: str = Depends(current_org)) -> dict:
    """Deliver a human decision to a paused run. 404 unknown/foreign run (IDOR), 409 if the
    run is not currently awaiting input, 400 on a malformed decision."""
    ch = STEER_CHANNELS.get(run_id)
    if ch is None or ch.org != org:
        raise HTTPException(status_code=404)
    if not ch.awaiting:
        raise HTTPException(status_code=409, detail="run is not awaiting input")
    # Consume the awaiting slot in the same event-loop turn as the guard so a second
    # concurrent POST 409s instead of queueing a stray decision that would misdirect a
    # later gated action. Restore it on bad input — the run is still paused. (The runner's
    # finally still resets the flag on the timeout path, where no POST ever fires.)
    ch.awaiting = False
    try:
        decision = build_decision(body.decision, body.message, body.edited_args)
    except ValueError as exc:
        ch.awaiting = True
        raise HTTPException(status_code=400, detail=str(exc))
    ch.queue.put_nowait(decision)
    return {"ok": True}


@app.post("/steer/{run_id}/message")
async def steer_message(run_id: str, body: SteerMessageBody, org: str = Depends(current_org)) -> dict:
    """Inject a free-form steering message into a running agent (no gate needed; allowed any
    time the run is live). 404 unknown/foreign run (IDOR), 400 on empty text. The message is
    queued for injection at the agent's next model turn and echoed to the live event stream."""
    ch = STEER_CHANNELS.get(run_id)
    if ch is None or ch.org != org:
        raise HTTPException(status_code=404)
    text = body.text.strip()
    if not text:
        raise HTTPException(status_code=400, detail="empty steering message")
    ch.messages.append(text)
    # Echo to the live stream so connected viewers see the operator's message immediately.
    # Live-only (not persisted to events.jsonl); the agent's reaction is persisted normally.
    entry = _QUEUES.get(run_id)
    if entry is not None:
        entry[1].put_nowait({"type": "steer_message", "text": text})
    return {"ok": True}


@app.get("/live/{run_id}")
async def live(run_id: str, org: str = Depends(current_org)) -> StreamingResponse:
    """Live MJPEG view of a run's browser. Frames are read straight off the live Playwright page
    and streamed as multipart/x-mixed-replace — rendered by a plain <img src>. Watch-only, and
    never persisted (unlike events.jsonl). 404 only on a foreign run; otherwise the stream waits
    briefly for the browser to boot, then ends when the run tears down."""
    reg = LIVE_SESSIONS.get(run_id)
    if reg is not None and reg[0] != org:  # IDOR: only the owning org may watch
        raise HTTPException(status_code=404)

    async def _frames():
        # A run is dispatched async, so its session may not be registered yet (queued behind the
        # concurrency cap, or still booting). Wait for it, then stream until it is torn down.
        # ponytail: bounded busy-wait, fine for an internal single-worker tool.
        waited = 0.0
        while (reg := LIVE_SESSIONS.get(run_id)) is None:
            if waited >= _LIVE_WAIT_S:
                return
            await asyncio.sleep(0.5)
            waited += 0.5
        owner, session = reg
        if owner != org:  # registered to another org — never yield a frame (fail-closed)
            return
        period = 1.0 / _LIVE_FPS
        # Re-check ownership against the SAME registry the frames come from, every iteration: end
        # the stream if the entry vanishes (run done) or is replaced by a different org/session.
        while (reg := LIVE_SESSIONS.get(run_id)) is not None and reg[0] == org and reg[1] is session:
            try:
                jpeg = await session.page.screenshot(type="jpeg", quality=60)
            except Exception:  # mid-navigation or page closing — skip this frame
                await asyncio.sleep(period)
                continue
            yield mjpeg_chunk(jpeg)
            await asyncio.sleep(period)

    return StreamingResponse(
        _frames(), media_type="multipart/x-mixed-replace; boundary=frame")


@app.get("/artifact")
async def artifact(
    run_id: str, name: str, request: Request, org: str = Depends(current_org)
) -> Response:
    """Serve a named artifact for a run, org-scoped. Rejects path traversal (ValueError → 404)."""
    try:
        data = await request.app.state.run_store.artifact_bytes(org, run_id, name)
    except ValueError:
        raise HTTPException(status_code=404)
    if data is None:
        raise HTTPException(status_code=404)
    ctype = mimetypes.guess_type(name)[0] or "application/octet-stream"
    return Response(content=data, media_type=ctype)


@app.get("/report/{run_id}")
async def report(run_id: str, request: Request, org: str = Depends(current_org)) -> HTMLResponse:
    """Serve the self-contained HTML report for a run, org-scoped."""
    store = request.app.state.run_store
    rec = await store.get_run(org, run_id)
    if rec is None:
        raise HTTPException(status_code=404)
    html_bytes = await store.artifact_bytes(org, run_id, "report.html")
    if html_bytes is not None:
        return HTMLResponse(html_bytes.decode("utf-8"))
    # Fallback: run finished without an html artifact but we have the structured report.
    if rec.report:
        import tempfile
        with tempfile.TemporaryDirectory() as td:
            return HTMLResponse(
                render_html(QAReport.model_validate(rec.report),
                            run_dir=Path(td), embed=True)
            )
    raise HTTPException(status_code=404)


@app.get("/report/{run_id}/download")
async def report_download(
    run_id: str, request: Request, org: str = Depends(current_org)
) -> Response:
    """Download the self-contained HTML report as an attachment, org-scoped."""
    store = request.app.state.run_store
    rec = await store.get_run(org, run_id)
    if rec is None:
        raise HTTPException(status_code=404)
    html_bytes = await store.artifact_bytes(org, run_id, "report.html")
    if html_bytes is None:
        raise HTTPException(status_code=404)
    return Response(
        content=html_bytes,
        media_type="text/html",
        headers={"Content-Disposition": f'attachment; filename="qa-report-{run_id[:8]}.html"'},
    )
