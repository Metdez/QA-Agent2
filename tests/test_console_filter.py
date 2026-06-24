"""Noise filtering is security-adjacent: a real 5xx or auth error must NEVER be suppressed,
while benign framework chatter (RSC prefetch 404s, Clerk dev-key/CSS, CSP notices) must be.
These are pure functions — no browser needed."""

from qa_agent.browser.tools import (
    _is_benign_req,
    split_console,
    split_failed_requests,
)


def test_real_5xx_and_feature_4xx_are_actionable():
    items = [
        {"status": 500, "url": "https://app.test/api/data"},
        {"status": 404, "url": "https://app.test/api/foo"},
    ]
    real, benign = split_failed_requests(items)
    assert real == items
    assert benign == []


def test_rsc_prefetch_404_is_benign():
    items = [{"status": 404, "url": "https://app.test/RisksAndOpportunities?_rsc=abc"}]
    real, benign = split_failed_requests(items)
    assert real == []
    assert benign == items


def test_5xx_on_rsc_url_is_still_actionable():
    """A server error on a prefetch URL is a real defect — the 5xx guard must win over the
    `_rsc` allowlist."""
    items = [{"status": 503, "url": "https://app.test/Risks?_rsc=abc"}]
    real, benign = split_failed_requests(items)
    assert real == items
    assert benign == []
    assert _is_benign_req(items[0]) is False


def test_clerk_auth_401_is_actionable_but_devkey_warning_is_benign():
    # A real Clerk auth failure must surface (the dropped bare "clerk" substring would have hidden it).
    reqs = [{"status": 401, "url": "https://clerk.app.test/v1/client"}]
    real, benign = split_failed_requests(reqs)
    assert real == reqs
    assert benign == []

    console = [
        "[warning] Clerk: You are using Clerk's development keys",
        # Real production wording (code=structural_css_pin_clerk_ui) — the allowlist must match
        # this, not the guessed "missing structural css" phrasing.
        "[warning] Clerk: Structural CSS detected that may break on updates (code=structural_css_pin_clerk_ui)",
        "[error] Clerk: session token refresh failed 401",
    ]
    creal, cbenign = split_console(console)
    assert console[2] in creal              # real auth error surfaces
    assert console[0] in cbenign            # dev-key banner suppressed
    assert console[1] in cbenign            # structural-CSS warning suppressed


def test_csp_notice_is_benign():
    console = [
        "[error] Note that 'script-src' was not explicitly set, so 'default-src' is used",
    ]
    creal, cbenign = split_console(console)
    assert creal == []
    assert cbenign == console
