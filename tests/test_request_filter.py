"""Network noise filtering: only HTTP 5xx is actionable; every 4xx is benign framework noise
(missing resources, prefetch 404s, auth chatter). A real 4xx that breaks a feature is caught
via the visible UI, not the network status. Pure functions — no browser needed."""

from qa_agent.browser.tools import _is_benign_req, split_failed_requests


def test_5xx_is_actionable():
    items = [
        {"status": 500, "url": "https://app.test/api/data"},
        {"status": 503, "url": "https://app.test/Risks?_rsc=abc"},  # 5xx wins even on a prefetch URL
    ]
    real, benign = split_failed_requests(items)
    assert real == items
    assert benign == []
    assert _is_benign_req(items[0]) is False


def test_every_4xx_is_benign():
    # Missing-resource 404, prefetch 404, Clerk 401, and a 403 are ALL benign now — the user's
    # explicit policy: a 4xx is never a network defect on its own.
    items = [
        {"status": 404, "url": "https://app.test/favicon.ico"},
        {"status": 404, "url": "https://app.test/RisksAndOpportunities?_rsc=abc"},
        {"status": 401, "url": "https://clerk.app.test/v1/client"},
        {"status": 403, "url": "https://app.test/api/admin"},
    ]
    real, benign = split_failed_requests(items)
    assert real == []
    assert benign == items
    assert all(_is_benign_req(r) for r in items)
