"""In-memory human-steering transport for live runs.

One SteerChannel per run_id, mirroring live.py's LIVE_SESSIONS. Single-worker only:
the inbound POST /steer handler and the runner's resume loop share this dict in-process.
"""
import asyncio


class SteerChannel:
    """A run's inbound decision queue plus its 'paused, awaiting a human' flag.

    `awaiting` is set True by the runner BEFORE it emits `awaiting_input` and back to
    False once a decision is consumed, so POST /steer can 409 a decision for a run that
    is not currently paused (and avoid a race where a decision arrives before the wait).
    """

    def __init__(self, org: str) -> None:
        self.org = org
        self.queue: asyncio.Queue = asyncio.Queue()
        self.awaiting: bool = False
        self.messages: list[str] = []  # free-form steering text injected before next model call

    def drain_messages(self) -> list[str]:
        """Pop and return all queued free-form steering messages (FIFO). Single event loop,
        so no lock needed: POST /steer/.../message appends, the steer middleware drains."""
        msgs = self.messages
        self.messages = []
        return msgs


# run_id -> SteerChannel. Populated/popped by runner.run_qa, read by POST /steer.
STEER_CHANNELS: dict[str, SteerChannel] = {}

_ALLOWED = ("approve", "edit", "reject", "respond")


def build_decision(
    decision: str, message: str | None, edited_args: dict | None
) -> dict:
    """Map the POST /steer body to a LangGraph HumanInTheLoopMiddleware decision dict.

    Phase 1 gates only the `click` tool, so an `edit` rewraps click args.
    """
    if decision == "approve":
        return {"type": "approve"}
    if decision == "edit":
        return {"type": "edit",
                "edited_action": {"name": "click", "args": edited_args or {}}}
    if decision == "reject":
        return {"type": "reject", "message": message or "Rejected by user."}
    if decision == "respond":
        return {"type": "respond", "message": message or ""}
    raise ValueError(f"unknown decision type: {decision!r}; expected one of {_ALLOWED}")
