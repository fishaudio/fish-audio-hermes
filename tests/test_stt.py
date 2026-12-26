from email.parser import BytesParser
from email.policy import default
from pathlib import Path

import httpx
import pytest
import respx

from fish_audio import client, models, stt

URL = "https://api.fish.audio/v1/asr"


def test_setup_schema_describes_transcription_cost():
    schema = stt.FishAudioTranscriptionProvider().get_setup_schema()
    assert schema["badge"] == "paid"
    assert "transcription" in schema["tag"] and "dictation" in schema["tag"]
    assert schema["env_vars"][0]["key"] == "FISH_API_KEY"


def multipart(request):
    message = BytesParser(policy=default).parsebytes(
        f"Content-Type: {request.headers['content-type']}\r\n\r\n".encode() + request.content)
    return {part.get_param("name", header="content-disposition"): part for part in message.iter_parts()}


@pytest.fixture(autouse=True)
def transport(monkeypatch):
    monkeypatch.setattr(stt, "fish_api_key", lambda: "test-key")
    monkeypatch.setattr(stt, "transport_settings", lambda: {})
    monkeypatch.setattr(client.time, "sleep", lambda _: None)
    monkeypatch.setattr(client.random, "uniform", lambda a, b: 0)
    stt._warned_models.clear()
    with httpx.Client() as http:
        monkeypatch.setattr(client, "_client", http)
        yield


@pytest.mark.parametrize("model,suffix,expected", [(None, "ogg", "transcribe-2-pro"),
    ("  Transcribe-1-PRO  ", "webm", "transcribe-1-pro"), ("transcribe-2-pro", "mp3", "transcribe-2-pro"), ("unknown", "mp3", stt.MODEL_PRO),
    (stt.MODEL_T1, "webm", stt.MODEL_PRO), (stt.MODEL_T1, "mp3", stt.MODEL_T1)])
def test_model_header_fields_and_clean_transcript(tmp_path, model, suffix, expected):
    path = tmp_path / f"sample.{suffix}"
    path.write_bytes(b"synthetic audio")
    with respx.mock(assert_all_called=True) as mock:
        route = mock.post(URL).respond(json={"text": "<|speaker:0|> Hello from the fish audio plugin for Hermes.\n <|speaker:12|> [laughter]"})
        result = stt.FishAudioTranscriptionProvider().transcribe(path, model=model, language="EN-us", prompt="ignore", extra="ignore")
        assert result == {"success": True, "transcript": "Hello from the fish audio plugin for Hermes. [laughter]", "provider": "fish-audio"}
        request = route.calls.last.request
        assert request.headers["model"].encode() == expected.encode()
        assert request.headers["authorization"] == "Bearer test-key"
        assert request.extensions["timeout"] == {"connect": 10, "read": 300, "write": 60, "pool": 10}
        parts = multipart(request)
        assert parts["audio"].get_payload(decode=True) == path.read_bytes()
        assert parts["audio"].get_filename() == path.name
        assert parts["ignore_timestamps"].get_payload(decode=True) == b"true"
        assert parts["language"].get_payload(decode=True) == b"en"
        assert "prompt" not in parts and "extra" not in parts
        assert "keyterms" not in parts  # no dictation_terms configured
        if expected in models.PRO_ASR_MODELS:
            assert parts["diarize"].get_payload(decode=True) == b"false"
            assert parts["tag_audio_events"].get_payload(decode=True) == b"false"
        else:
            assert "tag_audio_events" not in parts and "diarize" not in parts


@pytest.mark.parametrize("suffix,mime", [("mp3", "audio/mpeg"), ("mpga", "audio/mpeg"), ("mpeg", "audio/mpeg"),
    ("wav", "audio/wav"), ("ogg", "audio/ogg"), ("oga", "audio/ogg"), ("opus", "audio/ogg"),
    ("webm", "audio/webm"), ("m4a", "audio/mp4"), ("mp4", "audio/mp4"), ("aac", "audio/aac"),
    ("flac", "audio/flac"), ("other", "application/octet-stream")])
def test_mime_table_and_silence(tmp_path, suffix, mime):
    path = tmp_path / f"sample.{suffix}"
    path.write_bytes(b"synthetic audio")
    with respx.mock(assert_all_called=True) as mock:
        route = mock.post(URL).respond(json={"text": ""})
        result = stt.FishAudioTranscriptionProvider().transcribe(path)
        assert result["success"] and result["transcript"] == ""
        assert multipart(route.calls.last.request)["audio"].get_content_type() == mime


@pytest.mark.parametrize("language", ["english", "e", "en_us", "123", "en US", None])
def test_invalid_language_omitted(tmp_path, language):
    path = tmp_path / "sample.ogg"
    path.write_bytes(b"OggSsynthetic")
    with respx.mock(assert_all_called=True) as mock:
        route = mock.post(URL).respond(json={"text": "hello"})
        assert stt.FishAudioTranscriptionProvider().transcribe(path, language=language)["success"]
        assert "language" not in multipart(route.calls.last.request)


def test_unknown_model_warning_once_no_echo(tmp_path, caplog):
    path = tmp_path / "sample.ogg"
    path.write_bytes(b"OggSsynthetic")
    with respx.mock(assert_all_called=True) as mock:
        mock.post(URL).respond(json={"text": ""})
        for _ in range(2):
            stt.FishAudioTranscriptionProvider().transcribe(path, model="test-key")
    assert len(caplog.records) == 1 and "test-key" not in caplog.text


def test_400_webm_error_is_safe_envelope(tmp_path):
    path = tmp_path / "sample.webm"
    path.write_bytes(b"\x1aE\xdf\xa3synthetic")
    with respx.mock(assert_all_called=True) as mock:
        route = mock.post(URL).respond(400, json={"message": "Invalid audio input: private test-key"}, headers={"x-fish-trace-id": "fish-trace"})
        result = stt.FishAudioTranscriptionProvider().transcribe(path)
        assert not result["success"] and result["transcript"] == ""
        assert "Fish trace fish-trace" in result["error"] and "private" not in result["error"]
        assert "test-key" not in result["error"] and route.call_count == 1


@pytest.mark.parametrize("failure", ["file", "transport", "json", "secret", "unexpected"])
def test_never_raises(tmp_path, monkeypatch, failure):
    path = tmp_path / "sample.ogg"
    path.write_bytes(b"OggSsynthetic")
    with respx.mock(assert_all_called=True) as mock:
        route = mock.post(URL) if failure in {"transport", "json"} else None
        if failure == "file":
            path = tmp_path / "missing.ogg"
        elif failure == "transport":
            route.mock(side_effect=httpx.ReadTimeout("private test-key"))
        elif failure == "json":
            route.respond(text="invalid private body")
        elif failure == "secret":
            def failed():
                raise RuntimeError("private test-key")
            monkeypatch.setattr(stt, "fish_api_key", failed)
        else:
            def failed(*args, **kwargs):
                raise RuntimeError("private test-key")
            monkeypatch.setattr(client, "transcribe_audio", failed)
        result = stt.FishAudioTranscriptionProvider().transcribe(path)
        assert not result["success"] and result["provider"] == "fish-audio"
        assert "test-key" not in result["error"] and "private" not in result["error"]


def test_no_key_and_surface(monkeypatch):
    provider = stt.FishAudioTranscriptionProvider()
    assert provider.name == "fish-audio" and provider.display_name == "Fish Audio"
    assert provider.default_model() == stt.MODEL_PRO
    assert stt.MODEL_PRO == "transcribe-2-pro"
    assert provider.list_models() == [{"id": "transcribe-2-pro", "display": "Transcribe 2 Pro (recommended)"},
                                      {"id": "transcribe-1-pro", "display": "Transcribe 1 Pro"},
                                      {"id": stt.MODEL_T1, "display": "Transcribe 1 (deprecated)"}]
    assert [row["id"] for row in provider.list_models()] == list(models.ASR_MODEL_IDS)
    assert provider.is_available()
    monkeypatch.setattr(stt, "fish_api_key", lambda: "")
    with respx.mock(assert_all_called=True) as mock:
        assert not provider.is_available()
        result = provider.transcribe("unused.ogg")
        assert not result["success"] and "hermes tools" in result["error"] and not mock.calls


@pytest.mark.parametrize("status", [429, 500, 503])
def test_asr_retries_before_response_bytes(tmp_path, status):
    path = tmp_path / "sample.ogg"
    path.write_bytes(b"OggSsynthetic")
    with respx.mock(assert_all_called=True) as mock:
        route = mock.post(URL).mock(side_effect=[httpx.Response(status), httpx.Response(200, json={"text": "ok"})])
        assert stt.FishAudioTranscriptionProvider().transcribe(path)["success"]
        assert route.call_count == 2


@pytest.mark.parametrize("status", [502, 504])
def test_asr_gateway_errors_are_not_retried(tmp_path, status):
    # A proxy 502/504 may follow a request Fish already processed and billed.
    path = tmp_path / "sample.ogg"
    path.write_bytes(b"OggSsynthetic")
    with respx.mock(assert_all_called=True) as mock:
        route = mock.post(URL).mock(return_value=httpx.Response(status))
        assert not stt.FishAudioTranscriptionProvider().transcribe(path)["success"]
        assert route.call_count == 1


@pytest.mark.parametrize("code,kind", [("quota", "quota"), ("invalid_api_key", "credential")])
def test_transcribe_audio_permanent_500(tmp_path, monkeypatch, code, kind):
    delays = []
    monkeypatch.setattr(client.time, "sleep", delays.append)
    path = tmp_path / "sample.ogg"
    path.write_bytes(b"OggSsynthetic")
    with respx.mock() as mock:
        route = mock.post(URL).respond(500, json={"code": code} if code == "quota" else {},
                                      headers={"x-fish-error-code": code} if kind == "credential" else {})
        result = stt.FishAudioTranscriptionProvider().transcribe(path)
        assert not result["success"] and result["error_kind"] == kind and route.call_count == 1
    assert delays == []


@pytest.mark.parametrize("code", ["rate_limit", "custom_code"])
def test_transcribe_audio_transient_500(tmp_path, monkeypatch, code):
    delays = []
    monkeypatch.setattr(client.time, "sleep", delays.append)
    path = tmp_path / "sample.ogg"
    path.write_bytes(b"OggSsynthetic")
    with respx.mock() as mock:
        route = mock.post(URL).mock(side_effect=[httpx.Response(500, json={"code": code}),
                                               httpx.Response(200, json={"text": "ok"})])
        result = stt.FishAudioTranscriptionProvider().transcribe(path)
        assert result["success"] and result["transcript"] == "ok" and route.call_count == 2
    assert delays == [0.5]


def test_asr_success_body_is_capped(tmp_path):
    class Huge(httpx.SyncByteStream):
        def __iter__(self):
            yield b'{"text":"' + b"a" * (64 * 1024 * 1024)
            yield b'"}'
    path = tmp_path / "sample.ogg"
    path.write_bytes(b"OggSsynthetic")
    with respx.mock(assert_all_called=True) as mock:
        route = mock.post(URL).mock(return_value=httpx.Response(200, stream=Huge()))
        result = stt.FishAudioTranscriptionProvider().transcribe(path)
        assert not result["success"] and route.call_count == 1


@pytest.mark.parametrize("tail, ok", [(b'"}', True), (b'"}x', False)])
def test_asr_body_cap_boundary(tmp_path, monkeypatch, tail, ok):
    # A body of exactly the cap is read; one byte more is refused before it is buffered.
    from fish_audio import client
    head = b'{"text":"abc'
    monkeypatch.setattr(client, "RESPONSE_CAP", len(head) + 2)

    class Body(httpx.SyncByteStream):
        def __iter__(self):
            yield head
            yield tail
    path = tmp_path / "sample.ogg"
    path.write_bytes(b"OggSsynthetic")
    with respx.mock(assert_all_called=True) as mock:
        route = mock.post(URL).mock(return_value=httpx.Response(200, stream=Body()))
        result = stt.FishAudioTranscriptionProvider().transcribe(path)
        assert result["success"] is ok and route.call_count == 1


def test_asr_no_retry_after_partial_success_response(tmp_path):
    class Stream(httpx.SyncByteStream):
        def __iter__(self):
            yield b'{"text":"'
            raise httpx.ReadError("private test-key")
    path = tmp_path / "sample.ogg"
    path.write_bytes(b"OggSsynthetic")
    with respx.mock(assert_all_called=True) as mock:
        route = mock.post(URL).mock(return_value=httpx.Response(200, stream=Stream()))
        assert not stt.FishAudioTranscriptionProvider().transcribe(path)["success"]
        assert route.call_count == 1


def test_adjacent_speaker_markers_preserve_word_boundary(tmp_path):
    path = tmp_path / "sample.ogg"
    path.write_bytes(b"OggSsynthetic")
    with respx.mock(assert_all_called=True) as mock:
        mock.post(URL).respond(json={"text": "Hi.<|speaker:1|>Yo"})
        assert stt.FishAudioTranscriptionProvider().transcribe(path)["transcript"] == "Hi. Yo"


@pytest.mark.parametrize("status, kind", [
    (401, "credential"), (403, "credential"), (402, "quota"), (429, "rate_limit"),
    (400, "invalid_request"), (404, "not_found"), (413, "too_large"), (415, "unsupported_media"),
    (503, "availability")])
def test_failure_reports_error_kind(tmp_path, status, kind):
    path = tmp_path / "sample.ogg"
    path.write_bytes(b"OggSsynthetic")
    with respx.mock() as mock:
        mock.post(URL).respond(status, json={"message": "private test-key"})
        result = stt.FishAudioTranscriptionProvider().transcribe(path)
    assert not result["success"] and result["error_kind"] == kind and "test-key" not in result["error"]


@pytest.mark.parametrize("failure, kind", [("no_key", "credential"), ("transport", "availability"),
                                           ("unexpected", "availability")])
def test_failure_without_status_reports_error_kind(tmp_path, monkeypatch, failure, kind):
    path = tmp_path / "sample.ogg"
    path.write_bytes(b"OggSsynthetic")
    with respx.mock() as mock:
        if failure == "no_key":
            monkeypatch.setattr(stt, "fish_api_key", lambda: "")
        elif failure == "transport":
            mock.post(URL).mock(side_effect=httpx.ConnectError("private test-key"))
        else:
            def failed(*args, **kwargs):
                raise RuntimeError("private test-key")
            monkeypatch.setattr(client, "transcribe_audio", failed)
        result = stt.FishAudioTranscriptionProvider().transcribe(path)
    assert not result["success"] and result["error_kind"] == kind


def test_success_has_no_error_kind(tmp_path):
    path = tmp_path / "sample.ogg"
    path.write_bytes(b"OggSsynthetic")
    with respx.mock() as mock:
        mock.post(URL).respond(json={"text": "hello"})
        result = stt.FishAudioTranscriptionProvider().transcribe(path)
    assert result["success"] and "error_kind" not in result


@pytest.mark.parametrize("kind_of_path", ["missing", "directory"])
def test_unreadable_local_file_is_invalid_request_not_availability(tmp_path, kind_of_path):
    path = tmp_path / ("missing.ogg" if kind_of_path == "missing" else "folder.ogg")
    if kind_of_path == "directory":
        path.mkdir()
    with respx.mock() as mock:
        result = stt.FishAudioTranscriptionProvider().transcribe(path)
        assert not mock.calls
    assert not result["success"] and result["error_kind"] == "invalid_request"
    assert "Could not read the audio file" in result["error"] and str(tmp_path) not in result["error"]


def test_operator_stt_missing_key_presentation(monkeypatch):
    from fish_audio import settings
    monkeypatch.setattr(settings, "operator_account", lambda: True)
    monkeypatch.setattr(stt, "fish_api_key", lambda: "")
    result = stt.FishAudioTranscriptionProvider().transcribe("unused.ogg")
    assert result["error_kind"] == "credential"
    assert result["error"] == "Ask the operator of this agent to finish the Fish Audio setup."


@pytest.mark.parametrize("model,sent", [("transcribe-2-pro", True), ("transcribe-1-pro", False), ("transcribe-1", False)])
def test_dictation_terms_become_keyterms_on_transcribe_2_pro(tmp_path, monkeypatch, model, sent):
    monkeypatch.setattr(stt, "transport_settings", lambda: {"dictation_terms": "Fish Audio, Zephyr,, fish audio"})
    path = tmp_path / "sample.mp3"
    path.write_bytes(b"synthetic audio")
    with respx.mock(assert_all_called=True) as mock:
        route = mock.post(URL).respond(json={"text": "Zephyr"})
        assert stt.FishAudioTranscriptionProvider().transcribe(path, model=model)["success"]
        body = BytesParser(policy=default).parsebytes(
            f"Content-Type: {route.calls.last.request.headers['content-type']}\r\n\r\n".encode() + route.calls.last.request.content)
        keyterms = [part.get_payload(decode=True) for part in body.iter_parts()
                    if part.get_param("name", header="content-disposition") == "keyterms"]
        assert keyterms == ([b"Fish Audio", b"Zephyr"] if sent else [])


@pytest.mark.parametrize("terms,sent", [
    ("C<T>, [draft], a\\b, {x}, Tags: x, Fish Audio", ["Fish Audio"]),
    (["one, two", "Fish Audio"], ["Fish Audio"]),
    ("a b c d e f g h, a b c d e f g h i", ["a b c d e f g h"]),
    ("Zeph\u200byr, Fish Audio", ["Fish Audio"]),
    ("ABC, \uff21\uff22\uff23", ["ABC"]),
    ("\u0645\u06cc\u200c\u062e\u0648\u0627\u0647\u0645, format, C++", ["\u0645\u06cc\u200c\u062e\u0648\u0627\u0647\u0645", "format", "C++"]),
])
def test_terms_fish_refuses_stay_out_of_keyterms(monkeypatch, caplog, terms, sent):
    monkeypatch.setattr(stt, "transport_settings", lambda: {"dictation_terms": terms})
    monkeypatch.setattr(stt, "_keyterms_warned", [0])
    assert stt.keyterm_fields("transcribe-2-pro") == {"keyterms": sent}
    skipped = len(stt.dictation_terms({"dictation_terms": terms})) - len(sent)
    assert ("Left %d dictation terms out" % skipped in caplog.text) is bool(skipped)
    assert "draft" not in caplog.text and "Zeph" not in caplog.text


@pytest.mark.parametrize("code,terms,calls,ok", [
    ("invalid_parameter", "Fish Audio", 2, True), ("invalid_parameter", "", 1, False), ("invalid_audio", "Fish Audio", 1, False),
])
def test_refused_vocabulary_never_costs_the_transcript(tmp_path, monkeypatch, code, terms, calls, ok):
    monkeypatch.setattr(stt, "transport_settings", lambda: {"dictation_terms": terms})
    path = tmp_path / "sample.mp3"
    path.write_bytes(b"synthetic audio")

    def reply(request):
        refused = b'name="keyterms"' in request.content or not ok
        return httpx.Response(400, json={"status": 400, "message": "x", "code": code}) if refused else httpx.Response(200, json={"text": "hi"})
    with respx.mock(assert_all_called=True) as mock:
        route = mock.post(URL).mock(side_effect=reply)
        result = stt.FishAudioTranscriptionProvider().transcribe(path)
        assert route.call_count == calls and result["success"] is ok
        assert result["transcript"] == ("hi" if ok else "")
        assert b"synthetic audio" in route.calls.last.request.content
