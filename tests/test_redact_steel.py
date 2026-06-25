from qa_agent.runner import _scrub_steel


def test_scrubs_apikey_from_connect_url():
    msg = "connect failed: wss://connect.steel.dev?apiKey=ste-secret123&sessionId=s1 timed out"
    out = _scrub_steel(msg)
    assert "ste-secret123" not in out
    assert "apiKey=***" in out
    assert "sessionId=s1" in out  # non-secret parts preserved


def test_handles_empty():
    assert _scrub_steel("") == ""
