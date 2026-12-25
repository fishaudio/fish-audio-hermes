"""Fish transcription for ordinary Hermes voice notes and dictation."""
import hashlib
import ipaddress
import logging
import os
from pathlib import Path
import re
import unicodedata
from urllib.parse import urlsplit

from ._compat import HAS_STT_STREAM_SEAM, TranscriptionProvider
from . import client, models
from .errors import FishAudioError
from .secrets import fish_api_key, redact
from .settings import DEFAULT_BASE_URL, _base_url, _config, _mapping, dictation_terms, realtime_model, transport_settings
from .tts import setup_message, setup_schema
from .state import record_failure

MODEL_PRO = models.STT_DEFAULT
MODEL_T1 = "transcribe-1"
logger = logging.getLogger(__name__)
_warned_models = set()
MIMES = {
    ".mp3": "audio/mpeg", ".mpga": "audio/mpeg", ".mpeg": "audio/mpeg",
    ".wav": "audio/wav", ".ogg": "audio/ogg", ".oga": "audio/ogg", ".opus": "audio/ogg",
    ".webm": "audio/webm", ".m4a": "audio/mp4", ".mp4": "audio/mp4",
    ".aac": "audio/aac", ".flac": "audio/flac",
}


def _primary_language(language):
    """The ISO 639 primary subtag of a language hint such as "pt-BR", or None."""
    if isinstance(language, str):
        primary = language.split("-", 1)[0].lower()
        if re.fullmatch(r"[a-z]{2,3}", primary):
            return primary
    return None


# Fish refuses the whole request when one key term breaks these rules; live dictation has no such rules.
_KEYTERM_REFUSED = re.compile(r"[,\\<>\[\]{}]|^(style|format|verbatim|tags|language hint|glossary):", re.IGNORECASE)
_keyterms_warned = [0]


def _keyterm_ok(term):
    return (not _KEYTERM_REFUSED.search(term) and len(term.split()) <= 8 and
            not any(unicodedata.category(c) in {"Cc", "Cf"} and c not in "\u200c\u200d" for c in term))


def keyterm_fields(model):
    """dictation_terms as transcribe-2-pro keyterms (a repeated multipart field); other models ignore keyterms.
    Terms Fish would refuse are left out. Only the number is logged, never the terms."""
    listed = dictation_terms(transport_settings()) if model == "transcribe-2-pro" else []
    terms = {}
    for term in filter(_keyterm_ok, listed):
        terms.setdefault(unicodedata.normalize("NFKC", term).casefold(), term)  # ABC and full-width ABC clash
    skipped = len(listed) - len(terms)
    warn, _keyterms_warned[0] = skipped and _keyterms_warned[0] != skipped, skipped
    if warn:
        logger.warning("Left %d dictation terms out of file transcription: Fish does not accept them as key terms.", skipped)
    return {"keyterms": list(terms.values())} if terms else {}


def transcribe_audio(audio, filename, mime, fields, **options):
    """client.transcribe_audio, once more without key terms if Fish refuses a setting: a vocabulary list must never
    cost the user the transcript (for example one over Fish's total token limit, which the plugin cannot count)."""
    try:
        return client.transcribe_audio(audio, filename, mime, fields, **options)
    except FishAudioError as exc:
        if exc.code != "invalid_parameter" or "keyterms" not in fields:
            raise
    logger.warning("Fish Audio refused a transcription setting; trying again without the dictation vocabulary.")
    return client.transcribe_audio(audio, filename, mime, {k: v for k, v in fields.items() if k != "keyterms"}, **options)


def _live_base():
    base = urlsplit(_base_url(transport_settings().get("base_url", DEFAULT_BASE_URL)))
    try:
        loopback = base.hostname == "localhost" or ipaddress.ip_address(base.hostname).is_loopback
    except ValueError:
        loopback = False
    return base, loopback


class FishAudioTranscriptionProvider(TranscriptionProvider):
    name = "fish-audio"
    display_name = "Fish Audio"

    def is_available(self):
        try:
            return bool(fish_api_key())
        except Exception:
            return False

    def get_setup_schema(self):
        return setup_schema("paid", "Voice note transcription and live dictation")

    def list_models(self):
        return [{"id": MODEL_PRO, "display": "Transcribe 2 Pro (recommended)"},
                {"id": "transcribe-1-pro", "display": "Transcribe 1 Pro"},
                {"id": MODEL_T1, "display": "Transcribe 1 (deprecated)"}]

    def default_model(self):
        return MODEL_PRO

    @property
    def streaming_capable(self):
        try:
            base, loopback = _live_base()
            return bool(HAS_STT_STREAM_SEAM and os.environ.get("HERMES_PLUGIN_HOST_PROCESS") != "1"
                        and (base.hostname == "api.fish.audio" or loopback) and fish_api_key())
        except Exception:
            return False

    def open_stream_session(self, *, language=None, prompt=None):
        from .live_stt import FishLiveSession
        from .live_realtime import FishRealtimeSession
        key = fish_api_key()
        if not key:
            raise ValueError("Fish Audio live transcription requires a key.")
        base, loopback = _live_base()
        if not loopback and base.hostname != "api.fish.audio":
            raise ValueError("Fish Audio live transcription requires api.fish.audio.")
        url = ("wss" if base.scheme == "https" else "ws") + "://" + base.netloc + base.path.rstrip("/")
        compat = transport_settings().get("live_transcription") == "compat"
        url += "/compat/elevenlabs/v1/speech-to-text/realtime?audio_format=pcm_16000&commit_strategy=manual" if compat else "/v1/asr/realtime"
        # Capture safe text now; the worker and watchdog never resolve secrets or settings.
        errors = {kind: redact(text) for kind, text in {
            "auth": "Fish Audio live authentication failed.", "unavailable": "Fish Audio live transcription failed.",
            "timeout": "Fish Audio live transcription timed out.", "no_speech": "no speech detected"}.items()}
        if not compat:
            transport = transport_settings()
            primary = _primary_language(language)
            return FishRealtimeSession(url, key, client._user_agent(), errors, dictation_terms(transport),
                                       model=realtime_model(transport), language_hints=[primary] if primary else [])
        # Hermes's own microphone threshold (voice.silence_threshold, default 200), so quiet mics get captions too.
        threshold = _mapping(_config().get("voice")).get("silence_threshold")
        if isinstance(threshold, bool) or not isinstance(threshold, (int, float)) or not 1 <= threshold < 32768:
            threshold = 200
        return FishLiveSession(url, key, client._user_agent(), errors, threshold)

    def transcribe(self, file_path, *, model=None, language=None, **extra):
        result = {"success": False, "transcript": "", "provider": "fish-audio"}
        try:
            key = fish_api_key()
            if not key:
                result.update(error=setup_message(), error_kind="credential")
                return result
            path = Path(file_path).expanduser()
            chosen = MODEL_PRO if model is None else str(model).strip().lower()
            if chosen not in models.ASR_MODEL_IDS:
                fingerprint = hashlib.sha256(chosen.encode()).hexdigest()
                if fingerprint not in _warned_models:
                    _warned_models.add(fingerprint)
                    logger.warning("Unknown Fish Audio transcription model; using %s.", MODEL_PRO)
                chosen = MODEL_PRO
            chosen = models.effective_stt_model(chosen)
            if chosen == MODEL_T1 and path.suffix.lower() == ".webm":
                logger.debug("Upgrading WebM transcription to %s.", MODEL_PRO)
                chosen = MODEL_PRO
            fields = {"ignore_timestamps": "true"}
            if chosen in models.PRO_ASR_MODELS:
                fields.update(tag_audio_events="false", diarize="false")
            fields.update(keyterm_fields(chosen))
            primary = _primary_language(language)
            if primary:
                fields["language"] = primary
            base_url = _base_url(transport_settings().get("base_url", DEFAULT_BASE_URL))
            try:
                audio = path.read_bytes()
            except OSError:
                # A missing or unreadable local file is the caller's input, not a Fish outage.
                result.update(error_kind="invalid_request", error=str(FishAudioError(
                    "invalid_request", None, None, "Could not read the audio file. Check the path and try again.")))
                return result
            data = transcribe_audio(audio, path.name, MIMES.get(path.suffix.lower(), "application/octet-stream"),
                                    fields, key=key, base_url=base_url, model=chosen)
            transcript = re.sub(r"<\|speaker:\d+\|>", " ", data["text"])
            result.update(success=True, transcript=" ".join(transcript.split()))
        except FishAudioError as exc:
            record_failure(exc.kind, str(exc))
            result.update(error=redact(str(exc)), error_kind=exc.kind)
        except Exception:
            # Unknown exception messages may contain file contents, paths or credentials.
            result["error_kind"] = "availability"
            result["error"] = str(FishAudioError("availability", None, None,
                                                "Fish Audio transcription failed. Check the audio file and try again."))
        return result
