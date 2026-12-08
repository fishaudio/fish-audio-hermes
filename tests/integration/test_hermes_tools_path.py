"""Real loader, dispatch and hook delivery; Fish HTTP alone is mocked."""
import importlib.util
import json
import logging
from pathlib import Path

import pytest
import respx

pytestmark = pytest.mark.skipif(importlib.util.find_spec("hermes_cli") is None, reason="requires the real Hermes venv")
BASE = "https://api.fish.audio"


def test_real_registry_tool_and_output_hook(installed_fish_home):
    home, _, _ = installed_fish_home
    from tools.registry import registry
    from hermes_cli.plugins import invoke_hook
    for name in ("fish_speak", "fish_voices", "fish_transcribe", "fish_settings", "fish_account", "fish_pronunciations"):
        entry = registry.get_entry(name)
        assert entry is not None and entry.toolset == "fish_audio"
    with respx.mock(assert_all_called=True) as mock:
        route = mock.post(BASE + "/v1/tts").respond(content=b"OggSsynthetic-audio")
        result = json.loads(registry.dispatch("fish_speak", {"text": "[excited] hello <|speaker:0|>", "model": "s2.1-pro"}, session_id="s1"))
        assert result["success"], result
        path = Path(result["file_path"])
        assert path.is_relative_to(home) and path.suffix == ".ogg" and path.read_bytes() == b"OggSsynthetic-audio"
        request = route.calls.last.request
        assert request.headers["authorization"] == "Bearer test-key" and request.headers["model"] == "s2.1-pro"
        assert json.loads(request.content)["text"] == "[excited] hello <|speaker:0|>"
    assert all(value is None for value in invoke_hook("transform_llm_output", response_text="B", session_id="other"))
    results = invoke_hook("transform_llm_output", response_text="Here you go.", session_id="s1", model="m", platform="telegram", turn_id="t1")
    assert "Here you go.\n[[audio_as_voice]]\nMEDIA:" + str(path) in results


def test_real_clone_delete_gate_fails_closed_without_human(installed_fish_home, monkeypatch):
    from hermes_cli.plugins import _dispatch_pre_tool_call_hooks
    # No gateway callback or interactive terminal exists in this acceptance process.
    monkeypatch.setattr("sys.stdin.isatty", lambda: False)
    message, modified = _dispatch_pre_tool_call_hooks("fish_voices", {"action": "delete", "voice_id": "x" * 32})
    assert message and "approval" in message.lower() and modified is None


@pytest.mark.parametrize("final_kind", ["photo", "audio", "combined"])
def test_real_tool_respects_final_bubble_attachments(installed_fish_home, final_kind):
    home, _, _ = installed_fish_home
    from tools.registry import registry
    from hermes_cli.plugins import invoke_hook
    with respx.mock(assert_all_called=True) as mock:
        mock.post(BASE + "/v1/tts").respond(content=b"OggSsynthetic-audio")
        result = json.loads(registry.dispatch("fish_speak", {
            "text": "Separate bubbles", "model": "s2.1-pro", "delivery": "voice"}, session_id="bubbles"))
    assert result["success"], result
    audio = f"MEDIA:{result['file_path']}"
    photo = f"MEDIA:{home / 'photo.png'}"
    final = {"photo": photo, "audio": audio, "combined": photo + "\n" + audio}[final_kind]
    rewrites = invoke_hook("transform_llm_output", response_text=final, session_id="bubbles",
                          platform="gui", turn_id="bubble-turn")
    delivered = next((text for text in rewrites if isinstance(text, str) and text), final)
    assert delivered == (photo if final_kind == "photo" else final + "\n[[audio_as_voice]]")
    # Pending audio was consumed even when the final photo selected no audio.
    assert all(text is None for text in invoke_hook(
        "transform_llm_output", response_text="Next turn", session_id="bubbles", turn_id="next"))


@pytest.mark.parametrize("mode", ["delivered", "disabled", "held", "failed"])
def test_real_host_interim_snapshot_prevents_text_final_repeat(installed_fish_home, monkeypatch, mode):
    from agent.stream_delivery import StreamDeliveryMixin
    from agent import turn_finalizer
    from tools.registry import registry
    with respx.mock(assert_all_called=True) as mock:
        mock.post(BASE + "/v1/tts").respond(content=b"OggSsynthetic-audio")
        result = json.loads(registry.dispatch("fish_speak", {
            "text": "Voice before text", "model": "s2.1-pro"}, session_id="snapshot"))
    assert result["success"], result
    tag = f"MEDIA:{result['file_path']}"
    sent, payloads = [], []
    original = turn_finalizer._invoke_hook_safely

    def capture(event, logger, **payload):
        payloads.append(payload)
        return original(event, logger, **payload)

    def callback(text, **kwargs):
        if mode == "failed":
            raise RuntimeError("delivery failed")
        sent.append(text)

    monkeypatch.setattr(turn_finalizer, "_invoke_hook_safely", capture)
    agent = StreamDeliveryMixin()
    agent.session_id, agent.model, agent.platform = "snapshot", "test", "gui"
    agent._hold_stream = mode == "held"
    agent.interim_assistant_callback = None if mode == "disabled" else callback
    agent._deliver_interim(tag, already_streamed=False, record=[tag])
    final, _, _ = turn_finalizer.apply_llm_output_transform(
        agent, "Text follows.", turn_id="one", logger=logging.getLogger(__name__))
    if "delivered_interim_texts" not in payloads[0]:
        pytest.skip("host does not yet expose the synchronous interim delivery snapshot")
    assert sent == ([tag] if mode == "delivered" else [])
    assert final == ("Text follows." if mode == "delivered" else "Text follows.\n[[audio_as_voice]]\n" + tag)


def test_real_pronunciation_delete_gates_fail_closed(installed_fish_home, monkeypatch):
    from hermes_cli.plugins import _dispatch_pre_tool_call_hooks
    monkeypatch.setattr("sys.stdin.isatty", lambda: False)
    for action in ("delete", "delete_version"):
        message, modified = _dispatch_pre_tool_call_hooks("fish_pronunciations", {
            "action": action, "dictionary_id": "dictionary-1", "version_id": "version-0"})
        assert message and "approval" in message.lower() and modified is None
