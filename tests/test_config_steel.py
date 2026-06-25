from qa_agent.config import Settings

def test_use_steel_false_by_default():
    s = Settings(_env_file=None)
    assert s.use_steel is False

def test_use_steel_true_with_fields():
    s = Settings(_env_file=None, use_steel=True, steel_api_key="ste-test")
    assert s.use_steel is True
    assert s.steel_api_key == "ste-test"
    assert s.steel_connect_timeout_s == 10.0
