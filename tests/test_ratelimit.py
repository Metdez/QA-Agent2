from qa_agent.ratelimit import RateLimiter


def test_allows_up_to_limit_then_blocks():
    rl = RateLimiter(limit=2, window_s=100)
    assert rl.allow("ip", now=0) is True
    assert rl.allow("ip", now=1) is True
    assert rl.allow("ip", now=2) is False


def test_window_resets_after_expiry():
    rl = RateLimiter(limit=1, window_s=100)
    assert rl.allow("ip", now=0) is True
    assert rl.allow("ip", now=50) is False
    assert rl.allow("ip", now=101) is True


def test_keys_are_independent():
    rl = RateLimiter(limit=1, window_s=100)
    assert rl.allow("a", now=0) is True
    assert rl.allow("b", now=0) is True
