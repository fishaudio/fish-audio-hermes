import base64
import copy

import pytest
import respx

from test_dashboard_api import env, VOICE, OTHER, MP3


def expected(env, **overrides):
    return {"ok": True, "voice": None, "model": "s2.1-pro", "models": [
        {"id": "s3-pro", "display": "S3 Pro", "deprecated": False},
        {"id": "s2.1-pro", "display": "S2.1 Pro", "deprecated": False},
        {"id": "s3-pro-free", "display": "S3 Pro Free", "deprecated": False},
        {"id": "s2-pro", "display": "S2 Pro", "deprecated": False},
        {"id": "s1", "display": "S1 (deprecated)", "deprecated": True},
        {"id": "drama-3", "display": "Drama 3", "deprecated": False}],
        "speed": 1.0, "aliases": [], "managed": [], **overrides}


def test_settings_exact_offline_operator_and_profile(env):
    with respx.mock as mock:
        assert env.get("/settings") == expected(env)
        transport = env.active().config["plugins"]["entries"]["fish-audio"]["settings"]
        transport.update(operator_account=True, allow_free_model=False)
        rows = expected(env)["models"]
        rows.pop(2)
        assert env.get("/settings") == expected(env, models=rows)
        assert not mock.calls
    env.switch("b")
    assert env.get("/settings") == expected(env)


@pytest.mark.parametrize("voice,model,allow_free,shown", [
    (VOICE, "drama-3-preview", True, (VOICE, "drama-3")),
    (123, ["s1"], True, (None, None)),
    ("named_voice_123", "speech-9", True, ("named_voice_123", None)),
    ("abc", "s2.1-pro-free", True, (None, "s3-pro-free")),
    (VOICE, "s2.1-pro-free", False, (VOICE, "s3-pro")),
])
def test_settings_report_what_synthesis_uses(env, voice, model, allow_free, shown):
    env.active().config["tts"]["fish-audio"].update(voice=voice, model=model)
    env.active().config["plugins"]["entries"]["fish-audio"]["settings"]["allow_free_model"] = allow_free
    state = env.get("/settings")
    assert env.active().config["tts"]["fish-audio"]["model"] == model
    assert (state["voice"], state["model"]) == shown
    assert state["model"] is None or state["model"] in {row["id"] for row in state["models"]}


def test_settings_s3_pro_listed_and_saved(env):
    assert {"id": "s3-pro", "display": "S3 Pro", "deprecated": False} in env.get("/settings")["models"]
    assert env.post("/settings", model="s3-pro") == expected(env, model="s3-pro")
    assert env.active().config["tts"]["fish-audio"]["model"] == "s3-pro"


@pytest.mark.parametrize("model", ["drama-3", "drama-3-preview"])
def test_settings_drama_3_listed_and_saved(env, model):
    assert {"id": "drama-3", "display": "Drama 3", "deprecated": False} in env.get("/settings")["models"]
    assert env.post("/settings", model=model) == expected(env, model="drama-3")
    assert env.active().config["tts"]["fish-audio"]["model"] == "drama-3"


def test_settings_write_and_reset(env):
    assert env.post("/settings", model="s1") == expected(env, model="s1")
    env.active().config["tts"]["fish-audio"]["voice"] = VOICE
    assert env.post("/settings", model=None, voice=None) == expected(env, model=None)
    assert "model" not in env.active().config["tts"]["fish-audio"]
    assert "voice" not in env.active().config["tts"]["fish-audio"]


ACTIVATE = {"speech": "default", "expected_tts": "edge", "dictation": False, "expected_stt": "auto"}
WALLET_PATH = "/wallet/self/api-credit?check_free_credit=true"


@pytest.mark.parametrize("speech,tts,dictation,stt", [
    ("default", {}, False, "local"), ("default", {}, True, None),
    ("default", {"provider": None}, False, None), ("default", {"provider": ""}, False, None),
    ("replace", {"provider": "edge"}, False, None), ("replace", {"provider": "openai"}, True, "local"),
    ("keep", {"provider": "openai"}, True, "auto"), ("keep", {"provider": "fish-audio"}, True, None),
])
def test_activate_verifies_wallet_then_saves_only_selected_providers_once(env, speech, tts, dictation, stt):
    a = env.active()
    cfg = a.config
    cfg["tts"] = {**tts, "fish-audio": {"voice": VOICE}}
    cfg["voice"] = {"voice_chat_mode": "gpt-live"}
    if stt:
        cfg["stt"] = {"provider": stt, "enabled": True}
    expected = copy.deepcopy(cfg)
    if speech != "keep":
        expected["tts"]["provider"] = "fish-audio"
    if dictation:
        expected.setdefault("stt", {})["provider"] = "fish-audio"
    with respx.mock(assert_all_called=True) as mock:
        mock.get(a.base + WALLET_PATH, headers={"Authorization": "Bearer " + a.key}).respond(
            json={"credit": "0", "cumulative_top_up": "0"})
        mock.get(a.base + "/wallet/self/package").respond(204)
        result = env.post("/activate", speech=speech, expected_tts=tts.get("provider") or "edge",
                          dictation=dictation, expected_stt=stt or "auto")
        assert result.pop("account")["credit"] == "0"
        assert result == {"ok": True, "setup": env.get("/available")["setup"]}
        assert len(mock.calls) == 2
    assert cfg == expected and a.saves == 1 and env.profiles["b"].saves == 0


@pytest.mark.parametrize("patch", [
    {"speech": "keep"}, {"speech": ["default"]}, {"speech": "both"}, {"dictation": 1},
    {"expected_tts": " "}, {"expected_stt": None}, {"voice": VOICE}, {"confirm": True},
])
def test_activate_rejects_invalid_choices_without_wallet_request(env, patch):
    with respx.mock as mock:
        assert env.post("/activate", **{**ACTIVATE, **patch})["kind"] == "invalid"
        assert not mock.calls and env.active().saves == 0


def test_activate_skips_malformed_or_already_selected_providers(env):
    cfg = env.active().config
    with respx.mock as mock:
        assert env.post("/activate", speech="default")["kind"] == "invalid"
        for provider in ("fish-audio", "evaos-fishaudio", "disabled"):
            cfg["tts"]["provider"] = provider
            action = {**ACTIVATE, "speech": "replace", "expected_tts": provider}
            assert env.post("/activate", **action)["kind"] == "provider_changed"
        cfg["tts"] = "invalid"
        assert env.post("/activate", **ACTIVATE)["kind"] == "invalid"
        assert not mock.calls and env.active().saves == 0


def test_activate_preserves_explicit_default_managed_providers_and_disabled_dictation(env, managed_layer):
    a = env.active()
    cfg = a.config
    cfg["tts"] = {"provider": "edge"}
    both = {**ACTIVATE, "speech": "replace", "dictation": True}
    with respx.mock as mock:
        assert env.post("/activate", **ACTIVATE)["kind"] == "provider_changed"
        for section in ("tts", "stt"):
            managed_layer({section: {"provider": both["expected_" + section]}})
            assert env.post("/activate", **both)["kind"] == "managed"
        managed_layer({})
        cfg["stt"] = {"enabled": "off"}
        assert env.post("/activate", **both)["kind"] == "stt_disabled"
        cfg["plugins"]["entries"]["fish-audio"]["settings"]["operator_account"] = True
        assert env.post("/activate", **both)["kind"] == "operator_account"
        assert not mock.calls and a.saves == 0


@pytest.mark.parametrize("error,status,payload", [
    ("credential", 401, {"message": "invalid"}), ("availability", 200, []), ("availability", 503, {}),
])
def test_activate_requires_visible_valid_key(env, monkeypatch, error, status, payload):
    a = env.active()
    del a.config["tts"]["provider"]
    with respx.mock(assert_all_called=True) as mock:
        mock.get(a.base + WALLET_PATH).respond(status, json=payload)
        assert env.post("/activate", **ACTIVATE)["kind"] == error
        monkeypatch.setattr(env.api._fa("secrets"), "fish_api_key", lambda: "")
        assert env.post("/activate", **ACTIVATE)["kind"] == "no_key"
        assert len(mock.calls) == 1 and a.saves == 0


@pytest.mark.parametrize("changed,error", [
    ("home", "agent_changed"), ("key", "agent_changed"), ("base", "agent_changed"),
    ("tts", "provider_changed"), ("stt", "provider_changed"), ("enabled", "stt_disabled"),
    ("managed", "managed"), ("operator", "operator_account"),
])
def test_activate_rechecks_after_verification_before_writing_either_provider(env, managed_layer, monkeypatch, changed, error):
    a = env.active()
    del a.config["tts"]["provider"]
    transport = a.config["plugins"]["entries"]["fish-audio"]["settings"]

    def verify(key, base, *, strict):
        assert strict
        if changed == "home":
            b = env.switch("b")
            b.key, b.config = a.key, copy.deepcopy(a.config)
        elif changed == "key":
            a.key = env.profiles["b"].key
        elif changed == "base":
            transport["base_url"] = env.profiles["b"].base
        elif changed == "managed":
            managed_layer({"stt": {"provider": "auto"}})
        elif changed == "operator":
            transport["operator_account"] = True
        elif changed == "enabled":
            a.config["stt"] = {"enabled": False}
        else:
            # Explicit Edge now looks exactly like the old implicit Edge in the merged config.
            a.config[changed] = {"provider": "edge" if changed == "tts" else "local"}
        return object()

    monkeypatch.setattr(env.api._fa("account"), "get_wallet", verify)
    assert env.post("/activate", **{**ACTIVATE, "dictation": True})["kind"] == error
    assert all(p.saves == 0 for p in env.profiles.values())


@pytest.mark.parametrize("section,current", [("tts", "edge"), ("tts", None), ("stt", "local"), ("stt", None)])
def test_select_provider_changes_only_confirmed_profile_field(env, section, current):
    cfg = env.active().config
    cfg["tts"] = {"provider": "edge", "fish-audio": {"voice": VOICE}}
    cfg["stt"] = {"provider": "local", "enabled": True}
    cfg["voice"] = {"voice_chat_mode": "gpt-live"}
    if current is None:
        del cfg[section]["provider"]
    expected_cfg = copy.deepcopy(cfg)
    expected_cfg[section]["provider"] = "fish-audio"
    other = copy.deepcopy(env.profiles["b"].config)
    with respx.mock as mock:
        provider = env.get("/available")["setup"][section]
        result = env.post("/settings", select_provider=section, expected_provider=provider, confirm=True)
        assert result == {"ok": True, "setup": env.get("/available")["setup"]}
        assert result["setup"][section] == "fish-audio" and result["setup"]["fish_" + section]
        assert not mock.calls
    assert cfg == expected_cfg and env.active().saves == 1
    assert env.profiles["b"].config == other and env.profiles["b"].saves == 0


@pytest.mark.parametrize("body", [
    {"select_provider": "tts", "expected_provider": "edge"},
    {"select_provider": "tts", "expected_provider": "edge", "confirm": 1},
    {"select_provider": "stt", "expected_provider": "auto", "confirm": False},
    {"select_provider": "tts", "expected_provider": "edge", "confirm": True, "speed": 1.2},
    {"select_provider": "tts", "expected_provider": "edge", "confirm": True, "voice": None},
    {"select_provider": "voice", "expected_provider": "edge", "confirm": True},
    {"select_provider": ["tts", "stt"], "expected_provider": "edge", "confirm": True},
    {"select_provider": "tts", "confirm": True},
])
def test_select_provider_requires_exact_confirmation(env, body):
    env.active().config["tts"]["provider"] = "edge"
    assert env.post("/settings", **body)["kind"] == "invalid"
    assert env.active().saves == 0


@pytest.mark.parametrize("section", ["tts", "stt"])
def test_select_provider_refuses_stale_confirmation_managed_and_keyless(env, managed_layer, monkeypatch, section):
    cfg = env.active().config
    cfg[section] = {"provider": "local"}
    action = {"select_provider": section, "expected_provider": "local", "confirm": True}
    cfg[section]["provider"] = "openai"
    assert env.post("/settings", **action)["kind"] == "provider_changed"
    cfg[section]["provider"] = "local"
    managed_layer({section: {"provider": "local"}})
    assert env.post("/settings", **action)["kind"] == "managed"
    managed_layer({})
    monkeypatch.setattr(env.api._fa("secrets"), "fish_api_key", lambda: "")
    assert env.post("/settings", **action)["kind"] == "no_key"
    assert env.active().saves == 0


def test_select_provider_verifies_the_effective_setting_after_save(env, monkeypatch):
    from hermes_cli import config

    cfg = env.active().config
    cfg["tts"]["provider"] = "edge"
    monkeypatch.setattr(config, "save_config", lambda *args, **kwargs: None)
    result = env.post("/settings", select_provider="tts", expected_provider="edge", confirm=True)
    assert result["kind"] == "provider_changed" and cfg["tts"]["provider"] == "edge"


@pytest.mark.parametrize("disabled", [False, "off", "false", 0])
def test_select_provider_does_not_enable_transcription(env, disabled):
    env.active().config["stt"] = {"enabled": disabled, "provider": "local"}
    assert env.get("/available")["setup"]["stt"] == "disabled"
    response = env.post("/settings", select_provider="stt", expected_provider="local", confirm=True)
    assert response["kind"] == "stt_disabled"
    assert env.active().saves == 0


@pytest.mark.parametrize("body", [{"voice": "abc"}, {"model": "unknown"}, {"model": []}, {"extra": None}])
def test_settings_invalid_flat_envelope(env, body):
    before = copy.deepcopy(env.active().config)
    assert env.post("/settings", **body) == {"ok": False, "kind": "invalid",
        "message": "Set a known model or reset voice/model to null; voices are set through /use."}
    assert env.active().config == before and env.active().saves == 0


@pytest.mark.parametrize("leaf", ["voice", "model", "speed", "aliases"])
def test_managed_flat_envelope(env, managed_layer, leaf):
    managed_layer({"tts": {"fish-audio": {leaf: None}}})
    assert env.get("/settings") == expected(env, managed=[leaf])
    refusal = {"ok": False, "kind": "managed", "message": "This setting is set by the operator of this agent."}
    if leaf == "aliases":
        assert env.post("/aliases", name="narrator", voice=VOICE) == refusal
        assert env.delete("/aliases/narrator") == refusal
    else:
        assert env.post("/settings", **{leaf: None}) == refusal
    assert env.active().saves == 0


def test_speed_profile_roundtrip_reset_and_managed_atomicity(env, managed_layer):
    for speed in (0.5, 1.35, 2.0):
        assert env.post("/settings", speed=speed) == expected(env, speed=speed)
        assert env.active().config["tts"]["fish-audio"]["speed"] == speed
    env.switch("b")
    assert env.get("/settings")["speed"] == 1.0
    env.switch("a")
    assert env.get("/settings")["speed"] == 2.0
    assert env.post("/settings", speed=None)["speed"] == 1.0
    assert "speed" not in env.active().config["tts"]["fish-audio"]
    managed_layer({"tts": {"fish-audio": {"speed": 1.2}}})
    before = copy.deepcopy(env.active().config)
    assert env.post("/settings", model="s1", speed=1.5)["kind"] == "managed"
    assert env.active().config == before


@pytest.mark.parametrize("speed", [0.49, 2.01, True, "1.2", [], {}])
def test_speed_invalid_does_not_write(env, speed):
    before = copy.deepcopy(env.active().config)
    assert env.post("/settings", speed=speed)["kind"] == "invalid"
    assert env.active().config == before and env.active().saves == 0


@pytest.mark.parametrize("rule,managed", [("upstream", ["model"]), ("fork", [])])
def test_settings_managed_list_follows_core_rule(env, managed_layer, rule, managed):
    managed_layer({"tts": {"fish-audio": {"model": {}}}}, rule=rule)
    assert env.get("/settings")["managed"] == managed


@pytest.mark.parametrize("name,raw", [("narrator", "Narrator"), ("猫", "猫"), ("strasse", "Straße"),
                                   ("narrator", "ＮＡＲＲＡＴＯＲ")])
def test_alias_routes_and_use_exact(env, name, raw):
    with respx.mock as mock:
        mock.get(env.active().base + "/model/" + VOICE).respond(json={})
        rows = [{"name": name, "voice": VOICE}]
        assert env.post("/aliases", name=raw, voice=VOICE) == {"ok": True, "aliases": rows, "updated": False}
        assert env.post("/aliases", name=name, voice=raw) == {"ok": True, "aliases": rows, "updated": True}
        assert env.get("/settings") == expected(env, aliases=rows)
        assert env.post("/use", voice=raw) == {"ok": True, "voice": VOICE, "message": "Saved.",
            "provider": None, "operator_pinned": False, "setup": env.get("/available")["setup"]}
    from urllib.parse import quote
    assert env.delete("/aliases/" + quote(raw, safe="")) == {"ok": True, "aliases": []}
    assert env.delete("/aliases/" + quote(raw, safe="")) == {"ok": False, "kind": "not_found", "message": "No saved voice name found."}
    for bad in ("default", "x", "a" * 32):
        assert env.delete(f"/aliases/{bad}") == {"ok": False, "kind": "not_found", "message": "No saved voice name found."}


def test_preview_resolves_before_speak_exact(env, monkeypatch):
    env.active().config["tts"]["fish-audio"]["aliases"] = {"narrator": VOICE}
    path = env.active().home / "audio" / "synthetic.mp3"
    def speak(args, *a, **kw):
        assert args["voice"] == VOICE
        path.write_bytes(MP3)
        return {"file_path": str(path), "model": "s2.1-pro"}
    monkeypatch.setattr(env.api._fa("tools"), "_speak", speak)
    assert env.post("/preview", voice="narrator") == {"ok": True, "voice": VOICE,
        "audio": base64.b64encode(MP3).decode(), "mime": "audio/mpeg", "model": "s2.1-pro", "billed": True}


def test_alias_refusals_wire(env):
    with respx.mock as mock:
        mock.get(env.active().base + "/model/" + VOICE).respond(json={})
        env.active().config["tts"]["fish-audio"]["aliases"] = {f"voice{i}": VOICE for i in range(50)}
        assert env.post("/aliases", name="extra", voice=VOICE) == {"ok": False, "kind": "limit",
            "message": "At most 50 voice names can be saved per profile."}
        mock.get(env.active().base + "/model/" + OTHER).respond(404)
        failure = env.post("/aliases", name="voice0", voice=OTHER)
        assert failure == {"ok": False, "kind": "voice_not_found", "message": str(
            env.api._fa("errors").response_error(404, body=b'{"code":"voice_not_found"}')),
            "detail": {"request_id": None, "trace_id": None, "code": "voice_not_found", "hint": None,
                       "text": "voice_not_found"}}
    for route in ("/use", "/preview"):
        assert env.post(route, voice="??") == {"ok": False, "kind": "invalid",
            "message": "Unknown voice or name. See `/fish alias`."}
