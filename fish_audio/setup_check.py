"""Offline setup steps for the active profile; never return credential values."""
from . import commands, settings

# The key is read only through Hermes's secret scope (never the profile .env), so a key saved after this process
# started is invisible here; say how to pick it up instead of probing the file.
RESTART_HINT = "If you saved a key just now, restart the Hermes gateway or Desktop app so it is picked up."


def _own_provider():
    """This profile's own tts.provider from config.yaml; the merged config always carries Hermes's default ("edge")."""
    try:
        from hermes_cli import config
        return settings._mapping(settings._mapping(config.read_raw_config()).get("tts")).get("provider") or None
    except Exception:
        return None


def first_missing(steps):
    return next((step["say"] for step in steps if not step["ok"] and not step.get("optional")), None)


def _name(value, default):
    return value.strip() if isinstance(value, str) and value.strip() else default


def transcription_enabled(stt):
    # Mirror Hermes's is_stt_enabled without importing its transcription backends.
    value = stt.get("enabled")
    if isinstance(value, str):
        return value.strip().lower() in {"1", "true", "yes", "on"}
    return value is None or bool(value)


def conversation_mode(voice):
    """The voice-chat mode Hermes uses: "chained" (this profile's speech and dictation providers), "auto" or a live engine."""
    try:
        from speech.voice.live_engines import voice_chat_mode  # Hermes 1.0: several live engines, "auto" when unset
        return str(voice_chat_mode(voice))
    except Exception:
        mode = _name(voice.get("voice_chat_mode"), "chained").lower().replace("_", "-")
        return "gpt-live" if mode in {"gpt-live", "gptlive", "live"} else "chained"


def profile_status():
    """Offline view shared by /fish setup and Desktop. Report automatic STT without probing other providers."""
    cfg = settings._config()
    tts, stt = settings._mapping(cfg.get("tts")), settings._mapping(cfg.get("stt"))
    nested = settings._mapping(tts.get("fish-audio"))
    pinned = commands._managed_provider()
    provider = _name(pinned or tts.get("provider"), "edge")
    transcription = _name(stt.get("provider"), "auto") if transcription_enabled(stt) else "disabled"
    return {
        "tts": provider, "fish_tts": settings.is_fish_provider(provider),
        "tts_managed": bool(pinned) or settings.managed_leaf("tts", "provider"), "tts_explicit": bool(_own_provider()),
        "stt": transcription, "fish_stt": settings.is_fish_provider(transcription),
        "stt_managed": settings.managed_leaf("stt", "provider") or (
            transcription == "disabled" and settings.managed_leaf("stt", "enabled")),
        "mode": conversation_mode(settings._mapping(cfg.get("voice"))),
        "voice": settings.resolve_voice_source(tts.get("voice"), nested)[0],
        "voice_managed": settings.managed_leaf("tts", "fish-audio", "voice"),
        **settings.configured_model_speed(nested, settings.transport_settings().get("allow_free_model") is not False),
    }


def checklist(key, base):
    status = profile_status()
    operator, pinned = settings.operator_account(), status["tts_managed"]
    provider, fish = status["tts"], status["fish_tts"]
    key_say = "A Fish key is visible to this process." if key else commands.NO_KEY
    if operator and not key:
        key_say = "Ask the operator of this agent to finish the Fish Audio setup."
    elif not key:
        key_say = commands.NO_KEY + " " + RESTART_HINT
    speech_say = "This agent speaks with Fish Audio."
    if not fish:
        switch = ("`/fish use <voice>` makes Fish the provider." if not pinned and not status["tts_explicit"] else
                  "Choose Use Fish for speech in Desktop Voices ▸ Library, or run `hermes config set tts.provider fish-audio` "
                  "on the Hermes machine, then restart the gateway.")
        if pinned:
            switch = commands.use_message(provider, True).removeprefix("Saved. ")
        speech_say = f"Saved for Fish Audio, but this agent currently speaks with {provider}. " + switch
    voice, stt_fish = status["voice"], status["fish_stt"]
    transcription_say = "For Fish transcription, choose Use Fish for dictation in Desktop Voices ▸ Voice settings or run `hermes config set stt.provider fish-audio`."
    if stt_fish:
        transcription_say = "Transcription uses Fish Audio."
    elif status["stt_managed"]:
        transcription_say = "Transcription is managed by the operator of this agent."
    elif status["stt"] == "disabled":
        transcription_say = "Transcription is turned off in Hermes."
    return [
        {"id": "key", "ok": bool(key), "say": key_say},
        {"id": "speech", "ok": fish, "say": speech_say},
        {"id": "voice", "ok": True, "optional": True, "say": f"Voice selected: {voice}." if voice else
         "Using Fish's default voice. Pick one: `/fish voices <description>` then `/fish use <id>`."},
        {"id": "transcription", "ok": stt_fish, "optional": True, "say": transcription_say},
        {"id": "desktop", "ok": True, "optional": True, "say":
         "In Hermes Desktop, the Voices page is in the sidebar (Desktop 0.21.5+)."},
    ]
