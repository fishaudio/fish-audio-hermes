"""Registered speech tools honor the calling surface without changing audio delivery."""
import json
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from types import SimpleNamespace

import pytest

from fish_audio import client, hooks, media, settings, tools
from fish_audio.tool_support import delivery_note, with_delivery_surface


@pytest.mark.parametrize("surface", ["desktop", "mobile", "gui", "local", "cli", "telegram", ""])
@pytest.mark.parametrize("audition", [False, True])
def test_registered_speech_receipt(monkeypatch, tmp_path, surface, audition):
    monkeypatch.setenv("HERMES_HOME", str(tmp_path))
    monkeypatch.setattr("fish_audio.tool_support.fish_api_key", lambda: "synthetic-key")
    monkeypatch.setattr(settings, "_config", lambda: {})
    monkeypatch.setattr(settings, "cached_wallet", lambda *args: None)
    monkeypatch.setattr(media, "audio_output_dir", lambda: tmp_path)
    monkeypatch.setattr(client, "tts_to_file", lambda params, key, base, path, **kw:
                        Path(path).write_bytes(b"OggSsynthetic"))
    handlers = {}
    ctx = SimpleNamespace(session_surface=lambda: surface,
                          register_tool=lambda **kw: handlers.update({kw["name"]: kw["handler"]}))
    tools.register(ctx)
    args = {"action": "audition", "voices": ["a" * 32], "text": "hello"} if audition else {"text": "hello"}
    result = json.loads(handlers["fish_voices" if audition else "fish_speak"](args, session_id="synthetic"))
    assert result["success"], result
    clip = result["clips"][0] if audition else result
    assert clip["media_tag"].startswith("[[audio_as_voice]]\nMEDIA:")
    assert len(hooks.take("synthetic")) == 1
    note = result["note"]
    if surface == "telegram":
        assert "add one short line of text" in note
        assert "separate message" not in note
    else:
        assert "audio-only reply" in note and "separate message" in note
        assert ("add one short line of text" in note) == (surface == "")
    if audition:
        assert "voice name" in note


def test_surface_is_per_call_and_isolated():
    barrier = Barrier(2)
    def handler():
        barrier.wait(timeout=5)
        return delivery_note()
    def call(surface):
        return with_delivery_surface(handler, SimpleNamespace(session_surface=lambda: surface))()
    with ThreadPoolExecutor(max_workers=2) as pool:
        a, b = list(pool.map(call, ["desktop", "telegram"]))
    assert "add one short line" not in a
    assert "add one short line" in b
    assert "Only on Telegram" in delivery_note()


def test_older_host_and_exception_restore_context():
    assert "Only on Telegram" in with_delivery_surface(delivery_note, object())()
    def fail():
        raise ValueError("synthetic")
    with pytest.raises(ValueError):
        with_delivery_surface(fail, SimpleNamespace(session_surface=lambda: "telegram"))()
    assert "Only on Telegram" in delivery_note()
