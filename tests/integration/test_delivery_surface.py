"""Actual host SDK surface resolution and registered Fish handlers, with synthetic HTTP."""
import importlib.util
import json

import pytest
import respx

pytestmark = pytest.mark.skipif(importlib.util.find_spec("hermes_cli") is None, reason="requires real Hermes")


@pytest.mark.parametrize("surface", ["desktop", "telegram"])
@pytest.mark.parametrize("audition", [False, True])
def test_host_surface_receipt(installed_fish_home, surface, audition):
    from gateway.session_context import set_session_vars, clear_session_vars
    from tools.registry import registry
    tokens = set_session_vars(platform=surface, session_id="synthetic")
    try:
        with respx.mock(assert_all_called=True) as mock:
            mock.post("https://api.fish.audio/v1/tts").respond(content=b"OggSsynthetic")
            args = {"text": "hello", "model": "s2.1-pro"}
            if audition:
                args.update(action="audition", voices=["b" * 32])
            result = json.loads(registry.dispatch("fish_voices" if audition else "fish_speak",
                                                 args, session_id="synthetic"))
        assert result["success"], result
        assert ("add one short line of text" in result["note"]) == (surface == "telegram")
        assert ("separate message" in result["note"]) == (surface == "desktop")
    finally:
        clear_session_vars(tokens)
