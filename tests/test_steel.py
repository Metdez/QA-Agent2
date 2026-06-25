import pytest
from unittest.mock import MagicMock, patch
from qa_agent.browser import steel


@pytest.fixture
def fake_client():
    sess = MagicMock(id="sess-1", websocket_url="wss://connect.steel.dev?sessionId=sess-1",
                     debug_url="https://api.steel.dev/v1/sessions/sess-1/player")
    client = MagicMock()
    client.sessions.create.return_value = sess
    with patch.object(steel, "_client", return_value=client):
        yield client


async def test_create_session_builds_connect_url_with_key(fake_client):
    s = await steel.create_session(api_key="ste-k", base="")
    assert s.id == "sess-1"
    assert s.connect_url == "wss://connect.steel.dev?apiKey=ste-k&sessionId=sess-1"
    assert s.debug_url.endswith("/player")


async def test_release_is_idempotent(fake_client):
    fake_client.sessions.release.side_effect = Exception("already gone")
    await steel.release_session("sess-1", api_key="ste-k", base="")  # must NOT raise
