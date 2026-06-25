"""Run recording: screenshot-poll the live page into JPEG frames, encode to a webm.

Why screenshot-poll and not Playwright `record_video`: the agent drives Steel's
pre-existing default-context page over CDP, and `record_video` can only attach to a
context Playwright itself created — so it can't capture our session. Polling
`page.screenshot()` (the same call the `/live` MJPEG view uses) records the real page.

Encoding uses Playwright's **bundled** ffmpeg (`image2pipe` mjpeg -> libvpx/webm), so
there is no system dependency — it ships wherever `playwright install` has run (local
and the Railway Playwright image). Everything here is best-effort: any failure leaves
the run untouched and the report simply omits the video.
"""
import asyncio
import glob
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

from qa_agent.obs import get_logger

log = get_logger(__name__)

RECORDING_NAME = "recording.webm"


def find_ffmpeg() -> str | None:
    """Locate an ffmpeg binary — prefer Playwright's bundled one (no system dep), then PATH."""
    bases: list[str] = []
    if env := os.environ.get("PLAYWRIGHT_BROWSERS_PATH"):
        bases.append(env)
    if sys.platform == "darwin":
        bases.append(os.path.expanduser("~/Library/Caches/ms-playwright"))
    elif sys.platform.startswith("win"):
        bases.append(os.path.expanduser("~/AppData/Local/ms-playwright"))
    else:
        bases += [os.path.expanduser("~/.cache/ms-playwright"), "/ms-playwright"]
    for base in bases:
        for hit in sorted(glob.glob(os.path.join(base, "ffmpeg-*", "ffmpeg-*"))):
            if os.path.isfile(hit) and os.access(hit, os.X_OK):
                return hit
    return shutil.which("ffmpeg")


class FrameRecorder:
    """Polls `session.page.screenshot()` at ~`fps` into `frames_dir`. Best-effort; the loop
    swallows per-frame errors (mid-navigation, page closing) so it never disturbs the run."""

    def __init__(self, session, frames_dir: Path, fps: int = 4):
        self.session = session
        self.frames_dir = frames_dir
        self.fps = fps
        self.frames = 0
        self.elapsed = 0.0
        self._task: asyncio.Task | None = None

    def start(self) -> None:
        self.frames_dir.mkdir(parents=True, exist_ok=True)
        self._task = asyncio.create_task(self._loop())

    async def _loop(self) -> None:
        period = 1.0 / self.fps
        t0 = time.monotonic()
        while True:
            try:
                jpeg = await self.session.page.screenshot(type="jpeg", quality=55)
                (self.frames_dir / f"f{self.frames:06d}.jpg").write_bytes(jpeg)
                self.frames += 1
                self.elapsed = time.monotonic() - t0
            except asyncio.CancelledError:
                raise
            except Exception:
                pass  # mid-navigation / page closing — skip this frame
            await asyncio.sleep(period)

    async def stop(self) -> int:
        """Cancel the capture loop and return the number of frames captured."""
        if self._task is not None:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
        return self.frames


def encode_webm(frames_dir: Path, out_path: Path, fps: float = 4.0) -> Path | None:
    """Encode the captured JPEG frames into a webm. Returns the path on success, else None
    (no frames, no ffmpeg, or a failed encode — all non-fatal)."""
    frames = sorted(frames_dir.glob("f*.jpg")) if frames_dir.is_dir() else []
    if not frames:
        return None
    ff = find_ffmpeg()
    if not ff:
        log.warning("recording: no ffmpeg found — skipping video encode")
        return None
    fps = max(1.0, min(30.0, fps))
    # Concatenated JPEGs read as an image2pipe mjpeg stream; libvpx makes a browser-playable webm.
    cmd = [ff, "-y", "-hide_banner", "-loglevel", "error",
           "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", f"{fps:.3f}",
           "-i", "pipe:0", "-c:v", "libvpx", "-b:v", "1M", str(out_path)]
    try:
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE,
                                stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        assert proc.stdin is not None
        for f in frames:
            proc.stdin.write(f.read_bytes())
        proc.stdin.close()
        err = proc.stderr.read() if proc.stderr else b""
        rc = proc.wait(timeout=180)
        if rc != 0 or not out_path.exists() or out_path.stat().st_size == 0:
            log.warning("recording: ffmpeg encode failed rc=%s: %s", rc, err[:300].decode("utf-8", "ignore"))
            return None
        return out_path
    except Exception as exc:
        log.warning("recording: encode error: %s", exc)
        return None
