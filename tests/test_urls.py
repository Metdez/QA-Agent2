from qa_agent.urls import normalize_host


def test_strips_scheme_path_and_www():
    assert normalize_host("https://www.MyApp.com/dashboard?x=1") == "myapp.com"


def test_keeps_subdomain():
    assert normalize_host("https://app.myapp.com/x") == "app.myapp.com"


def test_adds_nothing_for_bare_host():
    assert normalize_host("http://localhost:8000/") == "localhost:8000"


def test_garbage_or_empty_is_empty():
    assert normalize_host("") == ""
    assert normalize_host("not a url") == ""
