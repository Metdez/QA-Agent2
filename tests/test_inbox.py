from qa_agent.inbox import EmailAccount, extract_code, get_verification_code


def test_extract_code_from_verification_email():
    assert (
        extract_code("Your verification code", "Your code is 482913. It expires in 10 minutes.")
        == "482913"
    )


def test_extract_code_prefers_digits_near_code_word():
    body = "Order 1234 confirmed in 2026. Your security code: 998877. Thanks!"
    assert extract_code("Sign-in security code", body) == "998877"


def test_extract_code_ignores_non_verification_email():
    assert extract_code("Invoice 2024 for your records", "Total due 4500 by 2026") is None


def test_email_account_repr_hides_password():
    acct = EmailAccount("user@outlook.com", "hunter2")
    assert "hunter2" not in repr(acct)
    assert "***" in repr(acct)


async def test_get_verification_code_polls_until_present(monkeypatch):
    calls = {"n": 0}

    def fake_fetch(account, max_messages=12):
        calls["n"] += 1
        return "135790" if calls["n"] >= 2 else None  # arrives on the 2nd poll

    monkeypatch.setattr("qa_agent.inbox._fetch_code_blocking", fake_fetch)
    code = await get_verification_code(
        EmailAccount("a@b.com", "pw"), timeout_s=5, poll_interval_s=0
    )
    assert code == "135790"
    assert calls["n"] >= 2
