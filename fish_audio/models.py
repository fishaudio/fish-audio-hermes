"""Fish model capabilities in picker order."""
from datetime import datetime, timezone

DEFAULT_MODEL = "s3-pro"
FREE_MODEL = "s3-pro-free"

MODEL_CATALOG = [
    {"id": "s3-pro", "display": "S3 Pro", "family": "S3", "tag_style": "bracket", "multi_speaker": True, "free": False, "preview": False, "kind": "tts", "use": "Expressive speech", "usd": 15, "unit": "1,000,000 UTF-8 bytes"},
    {"id": "s2.1-pro", "display": "S2.1 Pro", "family": "S2", "tag_style": "bracket", "multi_speaker": True, "free": False, "preview": False, "kind": "tts", "use": "Expressive speech", "usd": 15, "unit": "1,000,000 UTF-8 bytes"},
    {"id": FREE_MODEL, "display": "S3 Pro Free", "family": "S3", "tag_style": "bracket", "multi_speaker": True, "free": True, "preview": False, "kind": "tts", "use": "Expressive speech (free tier, fair-use limits)", "usd": 0, "unit": "1,000,000 UTF-8 bytes"},
    {"id": "s2-pro", "display": "S2 Pro", "family": "S2", "tag_style": "bracket", "multi_speaker": True, "free": False, "preview": False, "kind": "tts", "use": "Expressive speech", "usd": 15, "unit": "1,000,000 UTF-8 bytes"},
    {"id": "s1", "display": "S1 (deprecated)", "family": "S1", "tag_style": "paren", "multi_speaker": False, "free": False, "preview": False, "deprecated": True, "retires": "2026-12-31", "kind": "tts", "use": "Expressive speech", "usd": 15, "unit": "1,000,000 UTF-8 bytes"},
    {"id": "drama-3", "display": "Drama 3", "family": "Drama", "tag_style": "bracket", "multi_speaker": True, "free": False, "preview": False, "kind": "tts", "use": "Expressive speech", "usd": 50, "unit": "1,000,000 UTF-8 bytes"},
    {"id": "transcribe-2-pro", "kind": "asr", "use": "Transcription with speaker turns and timestamps (recommended)", "usd": 0.16, "unit": "audio hour"},
    {"id": "transcribe-1-pro", "kind": "asr", "use": "Previous-generation transcription with speaker turns and timestamps", "usd": 0.36, "unit": "audio hour"},
    {"id": "transcribe-1", "kind": "asr", "use": "Legacy transcription", "usd": 0.36, "unit": "audio hour", "retires": "2026-12-31"},
    {"id": "transcribe-stream-2", "kind": "realtime_stt", "use": "Realtime transcription (recommended)", "usd": 0.26, "unit": "session hour"},
    {"id": "transcribe-stream-1", "kind": "realtime_stt", "use": "Realtime transcription (Preview)", "usd": 0.36, "unit": "session hour"},
    {"id": "voice-design-1", "kind": "voice_design", "use": "Voice design", "usd": 0.01, "unit": "successful request"},
]
# TTS picker view of the single catalog; other model kinds never enter synthesis.
MODELS = [row for row in MODEL_CATALOG if row["kind"] == "tts"]
PRICE_AS_OF = "2026-12-05"
# Fish's launch prices for the transcribe-2 models run "through December 31, 2026"; Fish dates the realtime list price
# from 2027-01-01 08:00 UTC, and the batch model uses the same instant here.
STT2_LAUNCH_ENDS = datetime(2027, 1, 1, 8, 0, tzinfo=timezone.utc)
STT2_LAUNCH_USD = {"transcribe-2-pro": 0.06, "transcribe-stream-2": 0.12}
DRAMA3_LAUNCH_ENDS = datetime(2026, 12, 15, 8, 0, tzinfo=timezone.utc)
PRICE_SOURCE = "https://docs.fish.audio/developer-guide/models-pricing/pricing-and-rate-limits"
MODEL_ALIASES = {"drama-3-preview": "drama-3", "s2.1-pro-free": FREE_MODEL}


def canonical_model(model_id):
    return MODEL_ALIASES.get(model_id, model_id)


MODEL_IDS = frozenset(row["id"] for row in MODELS)
# Speech-to-text ids in picker order; the first of each kind is the default.
ASR_MODEL_IDS = tuple(row["id"] for row in MODEL_CATALOG if row["kind"] == "asr")
REALTIME_MODEL_IDS = tuple(row["id"] for row in MODEL_CATALOG if row["kind"] == "realtime_stt")
STT_DEFAULT, REALTIME_DEFAULT = ASR_MODEL_IDS[0], REALTIME_MODEL_IDS[0]
# The Pro models take diarization, sound-event and speaker-count fields; keyterms are transcribe-2-pro only.
PRO_ASR_MODELS = frozenset({"transcribe-2-pro", "transcribe-1-pro"})


def is_free_model(model_id):
    model_id = canonical_model(model_id) if isinstance(model_id, str) else None
    return any(row["id"] == model_id and row.get("free") is True for row in MODEL_CATALOG)


def effective_model(model_id, today=None):
    model_id = canonical_model(model_id)
    today = today if today is not None else datetime.now(timezone.utc).date()
    return "s3-pro" if model_id == "s1" and today.isoformat() >= "2026-12-31" else model_id


def s1_warning():
    return ("S1 has retired; requests use S3 Pro." if effective_model("s1") != "s1" else
            "S1 is deprecated: Fish retires it on 2026-12-31 and then serves and bills it as S3 Pro. Choose s3-pro.")


def effective_stt_model(model_id, today=None):
    today = today if today is not None else datetime.now(timezone.utc).date()
    return STT_DEFAULT if model_id == "transcribe-1" and today.isoformat() >= "2026-12-31" else model_id


def transcribe_1_warning():
    return ("transcribe-1 has retired; requests use transcribe-2-pro." if effective_stt_model("transcribe-1") != "transcribe-1" else
            "transcribe-1 is deprecated: Fish retires it on 2026-12-31 and then serves and bills it as transcribe-2-pro. Choose transcribe-2-pro.")


def pricing(now=None, *, include_prices=True):
    now = datetime.now(timezone.utc) if now is None else now.astimezone(timezone.utc)
    rows = []
    for row in MODEL_CATALOG:
        ident = row["id"]
        notes = ("List price $50; launch price $10 until 2026-12-15T08:00:00Z." if ident == "drama-3" else
                 "Free under fair-use limits; requests may improve Fish's models." if is_free_model(ident) else
                 "From 2026-12-31 served and billed as s3-pro." if ident == "s1" else
                 "From 2026-12-31 served and billed as transcribe-2-pro." if ident == "transcribe-1" else
                 f"List price ${row['usd']}; launch price ${STT2_LAUNCH_USD[ident]} until 2027-01-01T08:00:00Z." if ident in STT2_LAUNCH_USD else
                 "Preview." if row["kind"] == "realtime_stt" else "")
        result = {k: row[k] for k in ("id", "kind", "use", "retires") if k in row}
        result["notes"] = notes if include_prices else (
            "Deprecated; from 2026-12-31 use s3-pro." if ident == "s1" else
            "Launch period ends 2026-12-15T08:00:00Z." if ident == "drama-3" else
            "Launch period ends 2027-01-01T08:00:00Z." if ident in STT2_LAUNCH_USD else notes)
        if include_prices:
            usd = 10 if ident == "drama-3" and now < DRAMA3_LAUNCH_ENDS else row["usd"]
            if ident in STT2_LAUNCH_USD and now < STT2_LAUNCH_ENDS:
                usd = STT2_LAUNCH_USD[ident]
            result.update(price={"usd": usd, "unit": row["unit"]}, price_as_of=PRICE_AS_OF, source=PRICE_SOURCE)
        rows.append(result)
    return rows
