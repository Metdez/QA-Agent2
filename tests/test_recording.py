import json

from qa_agent.recording import RECORDING_NAME, RrwebRecorder, _MAX_EVENTS


class _FakeSession:
    """Minimal stand-in: RrwebRecorder only reads session.page for page-identity scoping."""
    def __init__(self):
        self.page = object()


def test_push_collects_events_from_app_page():
    s = _FakeSession()
    r = RrwebRecorder(s)
    r._attached = True
    r._push({"page": s.page}, {"type": 2})
    r._push({"page": s.page}, {"type": 3})
    assert r.events == [{"type": 2}, {"type": 3}]


def test_push_drops_events_from_other_pages():
    # the 2FA webmail tab (a different Page) must never be recorded
    s = _FakeSession()
    r = RrwebRecorder(s)
    r._attached = True
    r._push({"page": object()}, {"type": 3, "secret": "inbox"})
    assert r.events == []


def test_push_ignores_events_when_detached():
    s = _FakeSession()
    r = RrwebRecorder(s)
    r._attached = False
    r._push({"page": s.page}, {"type": 3})
    assert r.events == []


def test_push_respects_event_cap():
    s = _FakeSession()
    r = RrwebRecorder(s)
    r._attached = True
    for _ in range(_MAX_EVENTS + 5):
        r._push({"page": s.page}, {"type": 3})
    assert len(r.events) == _MAX_EVENTS
    assert r.truncated is True


def test_dump_writes_json(tmp_path):
    s = _FakeSession()
    r = RrwebRecorder(s)
    r.events = [{"type": 2}, {"type": 3}]
    out = r.dump(tmp_path / RECORDING_NAME)
    assert out is not None
    assert json.loads(out.read_text()) == [{"type": 2}, {"type": 3}]


def test_dump_returns_none_without_events(tmp_path):
    r = RrwebRecorder(_FakeSession())
    assert r.dump(tmp_path / RECORDING_NAME) is None
    assert not (tmp_path / RECORDING_NAME).exists()
