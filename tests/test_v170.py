"""Free-model behavior and notices across user-facing surfaces; every Fish/account call is stubbed."""
from datetime import date, datetime, time, timezone
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace

import pytest

from fish_audio import account, cli, client, commands, media, models, settings, tools, tts
from test_cli import config  # noqa: F401 — isolated, in-memory CLI config
from test_dashboard_api import env  # noqa: F401 — real REST route, stubbed profiles

DATES = ["2026-10-31", "2026-11-01", "2026-11-30", "2026-12-01"]
NOTICE = ("Using Fish Audio's free s3-pro-free model (fair-use limits; Fish may use free-tier requests to improve its models). "
          "Top up at https://fish.audio/app/developers/billing to use s3-pro.")
EMPTY = account.Wallet(Decimal(0), Decimal(0), False)
BASE = "https://api.fish.audio"


@pytest.fixture
def clock(monkeypatch):
    def set_today(day, module=models):
        today = date.fromisoformat(day)
        def now(tz):
            assert tz is timezone.utc
            return datetime.combine(today, time(), tz)
        monkeypatch.setattr(module, "datetime", SimpleNamespace(now=now))
    return set_today


@pytest.fixture
def empty_account(config, monkeypatch):
    cfg = config[0]
    monkeypatch.setattr(settings, "cached_wallet", lambda *a: EMPTY)
    monkeypatch.setattr(account, "cached_wallet", lambda *a: EMPTY)
    monkeypatch.setattr(account, "get_wallet", lambda *a, **kw: EMPTY)
    monkeypatch.setattr(account, "get_package", lambda *a: None)
    monkeypatch.setattr(commands, "require_unmanaged", lambda *a: None)
    monkeypatch.setattr(client, "tts_to_file", lambda *a, **kw: None)
    return cfg


def test_notice_text():
    assert settings.free_model_notice() == NOTICE


def test_model_resolution(empty_account, monkeypatch, clock):
    cfg = empty_account
    for day in DATES:
        clock(day)
        cfg["tts"]["fish-audio"] = {}
        cfg["plugins"] = {}
        monkeypatch.setattr(settings, "cached_wallet", lambda *a: EMPTY)
        assert settings.resolve_model(None, key="synthetic", base_url=BASE) == ("s3-pro-free", True)
        cfg["tts"]["fish-audio"]["model"] = "s2.1-pro-free"
        assert settings.resolve_model(None, key="synthetic", base_url=BASE) == ("s3-pro-free", False)
        assert settings.resolve_model("s2.1-pro-free", key="synthetic", base_url=BASE, prefer_call=True) == ("s3-pro-free", False)
        assert models.effective_model("s2.1-pro-free") == "s3-pro-free"
        cfg["plugins"] = {"entries": {"fish-audio": {"settings": {"allow_free_model": False}}}}
        assert settings.resolve_model(None, key="synthetic", base_url=BASE) == (models.DEFAULT_MODEL, False)
        cfg["tts"]["fish-audio"] = {}
        assert settings.resolve_model(None, key="synthetic", base_url=BASE) == (models.DEFAULT_MODEL, True)
        cfg["plugins"] = {}
        monkeypatch.setattr(settings, "cached_wallet", lambda *a: account.Wallet(Decimal(1), Decimal(0), False))
        assert settings.resolve_model(None, key="synthetic", base_url=BASE) == (models.DEFAULT_MODEL, True)


def test_notice_log_once_per_process(empty_account, monkeypatch, clock, caplog):
    monkeypatch.setattr(settings._notice_logger, "_fish_notice_logged", False, raising=False)
    for day in DATES:
        clock(day)
        for _ in range(2):
            settings.resolve_model(None, key="synthetic", base_url=BASE)
    assert [r.message for r in caplog.records] == [NOTICE]


def test_tool_notice(empty_account, monkeypatch, tmp_path, clock):
    monkeypatch.setattr(media, "audio_output_dir", lambda: tmp_path)
    for day in DATES:
        clock(day)
        result = tools._speak({"text": "Hello"}, "synthetic", BASE, "", record_media=False)
        assert result["notice"] == NOTICE
        assert result["model"] == "s3-pro-free"
        explicit = tools._speak({"text": "Hello", "model": "s2.1-pro-free"}, "synthetic", BASE, "", record_media=False)
        assert "notice" not in explicit


def test_tts_metadata_notice(empty_account, monkeypatch, tmp_path, clock):
    monkeypatch.setattr(tts, "fish_api_key", lambda: "synthetic")
    for day in DATES:
        clock(day)
        metadata = {}
        tts.FishAudioTTSProvider().synthesize("Hello", str(tmp_path / "out.mp3"), result_metadata=metadata)
        assert metadata["fish_audio_notice"] == NOTICE


def test_model_reply_notice(empty_account):
    reply = commands.handle("model s2.1-pro-free")
    assert reply == "Saved.\n" + NOTICE
    assert empty_account["tts"]["fish-audio"]["model"] == "s3-pro-free"


def test_cli_login_notice(empty_account, capsys, clock):
    for day in DATES:
        clock(day)
        assert cli._login(SimpleNamespace(key_stdin=False, yes=True)) == 0
        assert NOTICE in capsys.readouterr().out.splitlines()


def test_explicit_status_respects_free_model_policy(empty_account, clock):
    cfg = empty_account
    cfg["tts"]["fish-audio"] = {"model": "s2.1-pro-free"}
    for day in DATES:
        clock(day)
        for operator in (False, True):
            for allowed in (True, False):
                cfg["plugins"] = {"entries": {"fish-audio": {"settings": {"allow_free_model": allowed, "operator_account": operator}}}}
                lines = commands.status("synthetic").splitlines()
                model = "s3-pro-free" if allowed else models.DEFAULT_MODEL
                reason = "operator managed" if operator else "nested" if allowed else "managed pin"
                assert f"Model: {model} ({reason})" in lines
                assert not any(line.startswith("warn: ") for line in lines)


def test_explicit_model_reply_respects_free_model_policy(empty_account, clock):
    for day in DATES:
        clock(day)
        for operator in (False, True):
            for allowed in (True, False):
                empty_account["plugins"] = {"entries": {"fish-audio": {"settings": {"allow_free_model": allowed, "operator_account": operator}}}}
                reply = commands.handle("model s2.1-pro-free")
                if allowed:
                    assert reply == ("Saved." if operator else "Saved.\n" + NOTICE)
                else:
                    assert reply == f"Saved. This profile's policy uses paid {models.DEFAULT_MODEL} instead of s3-pro-free."


def test_setup_badge(clock):
    for day in DATES:
        clock(day)
        assert tts.FishAudioTTSProvider().get_setup_schema()["badge"] == "free model"


def test_available_keeps_legacy_free_model_field(env, monkeypatch, clock):
    for day in DATES:
        clock(day, env.api._fa("models"))
        for key in ("", "synthetic"):
            monkeypatch.setattr(env.api._fa("secrets"), "fish_api_key", lambda **_: key)
            payload = env.get("/available")
            assert payload["free_model"] == "active"
            assert payload["key"] is bool(key)


def test_picker_names(env):
    for entries in (tts.FishAudioTTSProvider().list_models(), env.get("/settings")["models"]):
        rows = {row["id"]: row["display"] for row in entries}
        assert rows["s3-pro-free"] == "S3 Pro Free" and rows["s3-pro"] == "S3 Pro" and rows["s2.1-pro"] == "S2.1 Pro"
        assert "s2.1-pro-free" not in rows
    row = next(row for row in models.MODELS if row["id"] == "s3-pro-free")
    assert row["display"] == "S3 Pro Free" and "ends" not in row


def test_status_label_for_a_wallet_default(empty_account, clock):
    for day in DATES:
        clock(day)
        assert "Model: s3-pro-free (free tier)" in commands.status("synthetic").splitlines()


def test_login_with_an_explicit_free_choice(empty_account, capsys, clock):
    empty_account["tts"]["fish-audio"] = {"model": "s2.1-pro-free"}
    for day in DATES:
        clock(day)
        assert cli._login(SimpleNamespace(key_stdin=False, yes=True)) == 0
        out = capsys.readouterr().out.splitlines()
        assert "Key saved for this profile. Model: s3-pro-free" in out
        assert NOTICE not in out
        assert not any(line.startswith("warn: ") for line in out)


@pytest.mark.parametrize("path", ["plugin.yaml", "README.md", "SECURITY.md", "skills/fish-audio-setup/SKILL.md"])
def test_static_free_model_text(path):
    text = (Path(__file__).resolve().parents[1] / path).read_text()
    assert "s3-pro-free" in text
    assert "30 November 2026" not in text
