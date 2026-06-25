import pytest
from PIL import Image

from qa_agent import recording
from qa_agent.recording import encode_webm, find_ffmpeg


def _write_frames(d, n=6, size=(160, 90)):
    d.mkdir(parents=True, exist_ok=True)
    for i in range(n):
        Image.new("RGB", size, (i * 30 % 255, 80, 120)).save(d / f"f{i:06d}.jpg", "JPEG")


def test_encode_returns_none_without_frames(tmp_path):
    assert encode_webm(tmp_path / "frames", tmp_path / "out.webm") is None


def test_encode_returns_none_when_no_ffmpeg(tmp_path, monkeypatch):
    frames = tmp_path / "frames"
    _write_frames(frames)
    monkeypatch.setattr(recording, "find_ffmpeg", lambda: None)
    assert encode_webm(frames, tmp_path / "out.webm") is None


@pytest.mark.skipif(find_ffmpeg() is None, reason="no ffmpeg available")
def test_encode_produces_playable_webm(tmp_path):
    frames = tmp_path / "frames"
    _write_frames(frames, n=8)
    out = encode_webm(frames, tmp_path / "out.webm", fps=4.0)
    assert out is not None and out.exists() and out.stat().st_size > 0
    assert out.read_bytes()[:4] == b"\x1aE\xdf\xa3"  # EBML/Matroska(WebM) magic
