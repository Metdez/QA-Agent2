import time
from uuid import UUID

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import HTTPException

import qa_agent.auth as auth
from qa_agent.auth import (
    DEFAULT_ORG_ID,
    DEMO_ORG_ID,
    current_org,
    require_user,
    verify_supabase_token,
)
from qa_agent.config import get_settings

_EC = ec.generate_private_key(ec.SECP256R1())
_OTHER_EC = ec.generate_private_key(ec.SECP256R1())


class _FakeSigningKey:
    def __init__(self, key):
        self.key = key


class _FakeJWKClient:
    def __init__(self, public_key):
        self._pk = public_key

    def get_signing_key_from_jwt(self, token):
        return _FakeSigningKey(self._pk)


_JWK = _FakeJWKClient(_EC.public_key())  # resolves to the correct public key


def _token(signer=None, **over) -> str:
    claims = {"sub": "user-123", "aud": "authenticated", "exp": int(time.time()) + 3600}
    claims.update(over)
    return jwt.encode(claims, signer or _EC, algorithm="ES256")


async def test_default_org_is_a_real_uuid():
    UUID(DEFAULT_ORG_ID)  # raises if not a valid uuid


async def test_current_org_returns_default():
    assert await current_org() == DEFAULT_ORG_ID


def test_verify_returns_sub_for_valid_token():
    assert verify_supabase_token(_token(), "https://x", jwk_client=_JWK) == "user-123"


def test_verify_rejects_wrong_key():
    # Signed by a different EC key than the JWKS resolves -> signature fails.
    assert verify_supabase_token(_token(signer=_OTHER_EC), "https://x", jwk_client=_JWK) is None


def test_verify_rejects_expired():
    assert verify_supabase_token(_token(exp=int(time.time()) - 10), "https://x", jwk_client=_JWK) is None


def test_verify_rejects_wrong_audience():
    assert verify_supabase_token(_token(aud="other"), "https://x", jwk_client=_JWK) is None


def test_verify_none_without_url_and_client():
    assert verify_supabase_token(_token(), "") is None


def test_verify_none_on_garbage():
    assert verify_supabase_token("not.a.jwt", "https://x", jwk_client=_JWK) is None


async def test_current_org_anonymous_without_header():
    assert await current_org(None) == DEMO_ORG_ID


async def test_current_org_anonymous_on_garbage_header():
    assert await current_org("Bearer not.a.jwt") == DEMO_ORG_ID


async def test_current_org_returns_uid_for_valid_token(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://proj.supabase.co")
    get_settings.cache_clear()
    monkeypatch.setattr(auth, "_jwk_client", lambda url: _JWK)
    try:
        assert await current_org(f"Bearer {_token(sub='abc')}") == "abc"
    finally:
        get_settings.cache_clear()


async def test_current_org_accepts_cookie_token(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://proj.supabase.co")
    get_settings.cache_clear()
    monkeypatch.setattr(auth, "_jwk_client", lambda url: _JWK)
    try:
        # No Authorization header; token arrives via the cookie (EventSource/img/iframe path).
        assert await current_org(None, _token(sub="cook")) == "cook"
    finally:
        get_settings.cache_clear()


async def test_current_org_header_takes_precedence_over_cookie(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://proj.supabase.co")
    get_settings.cache_clear()
    monkeypatch.setattr(auth, "_jwk_client", lambda url: _JWK)
    try:
        assert await current_org(f"Bearer {_token(sub='hdr')}", _token(sub="cook")) == "hdr"
    finally:
        get_settings.cache_clear()


async def test_current_org_cookie_garbage_is_demo():
    assert await current_org(None, "not.a.jwt") == DEMO_ORG_ID


async def test_current_org_no_header_no_cookie_is_demo():
    assert await current_org(None, None) == DEMO_ORG_ID


async def test_require_user_blocks_demo():
    with pytest.raises(HTTPException) as e:
        await require_user(DEMO_ORG_ID)
    assert e.value.status_code == 401


async def test_require_user_passes_uid():
    assert await require_user("abc") == "abc"
