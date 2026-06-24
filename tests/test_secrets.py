from qa_agent.secrets import Credentials, redact


def test_repr_hides_password():
    c = Credentials(username="zack@example.com", password="hunter2")
    assert "hunter2" not in repr(c)
    assert "zack@example.com" in repr(c)


def test_redact_scrubs_secret_from_text():
    c = Credentials(username="u", password="hunter2")
    out = redact("logged in with hunter2 ok", c)
    assert "hunter2" not in out
    assert "***" in out


def test_redact_noop_without_password():
    assert redact("nothing here", None) == "nothing here"
