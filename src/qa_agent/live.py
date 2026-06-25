"""Live MJPEG view plumbing.

A registry of in-flight BrowserSessions (keyed by run_id) plus the multipart frame encoder.
The session is created inside the run task (runner.run_qa), so — like app._QUEUES — it has to
live at module scope for the /live endpoint to reach it across the task boundary. Frames are
streamed straight off the live page and are NEVER persisted (unlike events.jsonl)."""

# run_id -> BrowserSession, present ONLY while a run is live (set in run_qa right after the
# browser starts, popped on teardown). The /live endpoint streams while its entry is present.
LIVE_SESSIONS: dict = {}

_BOUNDARY = b"--frame"


def mjpeg_chunk(jpeg: bytes) -> bytes:
    """Encode one multipart/x-mixed-replace part for a JPEG frame (boundary + headers + body)."""
    return (_BOUNDARY + b"\r\nContent-Type: image/jpeg\r\nContent-Length: "
            + str(len(jpeg)).encode() + b"\r\n\r\n" + jpeg + b"\r\n")
