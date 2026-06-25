import pytest
from qa_agent.steering import SteerChannel, STEER_CHANNELS, build_decision


def test_channel_registry_roundtrip():
    ch = SteerChannel(org="org1")
    STEER_CHANNELS["r1"] = ch
    try:
        assert STEER_CHANNELS["r1"].org == "org1"
        assert ch.awaiting is False
        ch.queue.put_nowait({"type": "approve"})
        assert ch.queue.get_nowait() == {"type": "approve"}
    finally:
        STEER_CHANNELS.pop("r1", None)


def test_build_decision_approve():
    assert build_decision("approve", None, None) == {"type": "approve"}


def test_build_decision_reject_and_respond_carry_message():
    assert build_decision("reject", "nope", None) == {"type": "reject", "message": "nope"}
    assert build_decision("respond", "go to checkout", None) == {
        "type": "respond", "message": "go to checkout"}


def test_build_decision_edit_wraps_args():
    d = build_decision("edit", None, {"ref": "s2-e4", "description": "Open settings"})
    assert d == {"type": "edit",
                 "edited_action": {"name": "click",
                                   "args": {"ref": "s2-e4", "description": "Open settings"}}}


def test_build_decision_rejects_unknown_type():
    with pytest.raises(ValueError):
        build_decision("frobnicate", None, None)


def test_channel_drain_messages():
    ch = SteerChannel(org="o")
    assert ch.messages == []
    assert ch.drain_messages() == []
    ch.messages.append("go to checkout")
    ch.messages.append("ignore the banner")
    drained = ch.drain_messages()
    assert drained == ["go to checkout", "ignore the banner"]
    assert ch.messages == []  # drain empties the queue
