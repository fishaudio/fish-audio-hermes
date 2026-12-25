"""Shared validation and JSON envelopes for model-facing tools."""
import json
import re
from contextvars import ContextVar
from functools import wraps

from . import settings
from .errors import FishAudioError
from .media import InputFileError
from .secrets import fish_api_key, redact
from .tts import setup_message

_delivery_surface = ContextVar("fish_audio_delivery_surface", default="")


def delivery_note(*, audition=False):
    prefix = ("Include each media_tag verbatim on its own line. " if audition else
              "Include media_tag verbatim on its own line so the user receives the audio. ")
    surface = _delivery_surface.get()
    if surface == "telegram":
        instruction = ('For Telegram streaming, add one short line of text to avoid a stray "MEDIA" message. ')
        if audition:
            instruction += "Label each clip with its voice name."
    else:
        instruction = ("Keep an audio-only reply free of accompanying text; send any text as a separate message.")
        if audition:
            instruction += " Send each clip separately and identify its voice name in a separate text message."
        if not surface:
            instruction += (' Only on Telegram streaming, add one short line of text beside the tag '
                            'to avoid a stray "MEDIA" message; this workaround does not apply to desktop/mobile.')
    return prefix + instruction


def with_delivery_surface(handler, ctx):
    """Resolve the host surface per call, keeping concurrent profiles and turns isolated."""
    @wraps(handler)
    def wrapped(*args, **kwargs):
        try:
            surface = str(ctx.session_surface() or "").strip().lower()
        except Exception:
            surface = ""  # Older hosts lack this optional SDK capability.
        token = _delivery_surface.set(surface)
        try:
            return handler(*args, **kwargs)
        finally:
            _delivery_surface.reset(token)
    return wrapped


class ToolInputError(ValueError):
    pass


def require(condition, message):
    if not condition:
        raise ToolInputError(message)


def integer(value, lo, hi=None):
    return type(value) is int and value >= lo and (hi is None or value <= hi)


def voice_id(value):
    return isinstance(value, str) and re.fullmatch(r"[A-Za-z0-9_-]{8,128}", value) is not None


def run_tool(name, operation, args, session_id="", **options):
    """Validate model-facing keys without restricting the CLI's internal arguments."""
    from .tools import SCHEMAS

    def checked(fields, key, base, session):
        accepted = SCHEMAS[name]
        unknown = sorted(fields.keys() - accepted.keys())
        require(not unknown, f"Unknown parameter(s) for {name}: {', '.join(unknown)}. "
                f"Accepted: {', '.join(sorted(accepted))}.")
        return operation(fields, key, base, session)
    return run(checked, args, session_id, **options)


def run(operation, args, session_id="", *, allow_no_key=False):
    try:
        key = fish_api_key()
        require(bool(key) or allow_no_key, setup_message())
        require(isinstance(args, dict), "Tool arguments must be an object.")
        base = settings._base_url(settings.transport_settings().get("base_url", settings.DEFAULT_BASE_URL))
        result = operation(args, key, base, session_id)
        result.setdefault("success", True)
    except (FishAudioError, InputFileError, ToolInputError) as exc:
        result = {"success": False, "error": redact(str(exc))}
    except Exception:
        result = {"success": False, "error": "Fish Audio could not complete this call. Check the inputs and try again."}
    return json.dumps(result, ensure_ascii=False)
