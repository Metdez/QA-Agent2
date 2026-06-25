import time
from collections import defaultdict


class RateLimiter:
    """In-process fixed-window limiter keyed by an arbitrary string (e.g. client IP).
    Sound under the single-worker deploy; not shared across replicas.
    # ponytail: in-proc per-key window, move to Redis only if we ever run multi-worker."""

    def __init__(self, limit: int, window_s: float):
        self.limit = limit
        self.window_s = window_s
        self._hits: dict[str, list[float]] = defaultdict(list)

    def allow(self, key: str, now: float | None = None) -> bool:
        """Record an attempt; True if within the limit for the current window."""
        now = time.monotonic() if now is None else now
        hits = self._hits[key]
        cutoff = now - self.window_s
        hits[:] = [t for t in hits if t > cutoff]
        if len(hits) >= self.limit:
            return False
        hits.append(now)
        return True
