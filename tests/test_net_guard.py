import pytest

from qa_agent.net_guard import BlockedHostError, assert_public_url


@pytest.mark.parametrize("url", [
    "http://169.254.169.254/latest/meta-data/",
    "http://127.0.0.1:8000/",
    "http://localhost/admin",
    "http://10.0.0.5/",
    "http://192.168.1.1/",
    "http://foo.railway.internal/",
])
def test_blocks_internal_and_metadata(url):
    with pytest.raises(BlockedHostError):
        assert_public_url(url)


@pytest.mark.parametrize("url", [
    "https://www.enlaye.dev/x",
    "https://example.com/dashboard",
])
def test_allows_public(url):
    assert_public_url(url)  # no raise


def test_unresolvable_host_is_blocked():
    # .invalid is reserved (RFC 2606) and never resolves -> must fail closed
    with pytest.raises(BlockedHostError):
        assert_public_url("https://nope-xyz123.invalid/")
