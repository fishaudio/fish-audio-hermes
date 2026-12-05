"""Use msgpack-python as the offline oracle for Fish's binary wire format."""
import importlib.util
import struct
import sys
from collections import deque

import httpx
import msgpack
import pytest
import respx

import fish_audio
from fish_audio import client, live_realtime, msgpack_codec as codec


def _golden(value):
    return msgpack.packb(value, use_bin_type=True)


def _assert_golden(value):
    wire = _golden(value)
    assert codec.packb(value) == wire
    expected = msgpack.unpackb(wire, raw=False)
    actual = codec.unpackb(wire)
    assert type(actual) is type(expected)
    if isinstance(expected, float):
        assert struct.pack(">d", actual) == struct.pack(">d", expected)
    else:
        assert actual == expected


@pytest.mark.parametrize("value", [
    0, 127, 128, 255, 256, 65535, 65536, 2**32 - 1, 2**32, 2**64 - 1,
    -1, -32, -33, -128, -129, -32768, -32769, -2**31, -2**31 - 1, -2**63,
    0.0, -0.0, 1.5, float("inf"), float("-inf"), float("nan"),
    None, False, True, {"z": [True, None, {"声": (b"\x00\xff", 2.5)}], b"a": False},
])
def test_scalar_and_nested_vectors(value):
    _assert_golden(value)


@pytest.mark.parametrize("size", [0, 31, 32, 255, 256, 65535, 65536])
def test_string_and_binary_widths(size):
    _assert_golden("x" * size)
    _assert_golden(b"x" * size)


def test_utf8_width_and_buffer_types():
    for value in ("声" * 10 + "x", "声" * 10 + "xy", bytearray(b"abc"), memoryview(b"abc")):
        _assert_golden(value)
    wire = _golden({b"audio": b"\x00\xff"})
    assert codec.unpackb(bytearray(wire)) == codec.unpackb(memoryview(wire)) == {b"audio": b"\x00\xff"}


@pytest.mark.parametrize("size", [0, 15, 16, 65535, 65536])
def test_array_and_map_widths(size):
    _assert_golden([None] * size)
    _assert_golden({str(i): i for i in range(size)})


TTS_EVENTS = (
    {"event": "audio", "audio": b"\x00\xff"},
    {"event": "finish", "reason": "stop"},
    {"event": "finish", "reason": "error", "status": 500, "error": "synthetic"},
    {"event": "error", "status": 429, "error": "synthetic"},
)
REALTIME_EVENTS = (
    {"type": "session_started", "seq": 1},
    {"type": "draft", "turn_index": 0, "text": "Hel"},
    {"type": "error", "recoverable": True, "message": "synthetic"},
    {"type": "committed", "turn_index": 0, "text": "Hello", "degraded": False},
    {"type": "session_done"},
)


@pytest.mark.parametrize("event", TTS_EVENTS + REALTIME_EVENTS)
def test_server_event_vectors(event):
    _assert_golden(event)


def test_decode_float32():
    wire = msgpack.packb(1.25, use_single_float=True)
    value = codec.unpackb(wire)
    assert type(value) is float
    assert value == msgpack.unpackb(wire, raw=False) == 1.25


@pytest.mark.parametrize("size", [1, 2, 4, 8, 16, 3, 256, 65536])
def test_reject_extension_tags(size):
    with pytest.raises(ValueError):
        codec.unpackb(_golden(msgpack.ExtType(1, bytes(size))))


@pytest.mark.parametrize("wire", [
    b"\xc1", b"", b"\xcd\x01", b"\xc4\x02a", b"\x92\xc0", b"\x81\xa1k",
    b"\xc0\xc0", b"\xa1\xff", _golden({1: None}), _golden(msgpack.Timestamp(1, 2)),
])
def test_reject_invalid_wire(wire):
    with pytest.raises(ValueError):
        codec.unpackb(wire)


def test_nesting_limits():
    value = None
    for _ in range(1024):
        value = [value]
    assert codec.packb(value) == _golden(value)
    with pytest.raises(ValueError, match="nesting"):
        codec.packb([value])
    with pytest.raises(ValueError, match="nesting"):
        codec.unpackb(b"\x91" * 2000 + b"\xc0")


def test_reject_non_binary_input():
    with pytest.raises(TypeError):
        codec.unpackb("not bytes")


@pytest.mark.parametrize("value,error", [
    (object(), TypeError), (2**64, OverflowError), (-2**63 - 1, OverflowError), ("\ud800", UnicodeEncodeError),
])
def test_reject_unsupported_values(value, error):
    with pytest.raises(error):
        codec.packb(value)


class _Socket:
    def __init__(self, events):
        self.received = deque(map(_golden, events))
        self.sent = []
        self.closed = False

    def send(self, wire):
        self.sent.append(wire)

    def recv(self, *, timeout):
        if not self.received:
            raise TimeoutError
        return self.received.popleft()

    def close(self):
        self.closed = True


def _fresh(module):
    spec = importlib.util.spec_from_file_location(module.__name__ + "_without_msgpack", module.__file__)
    fresh = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(fresh)
    return fresh


@pytest.fixture
def without_msgpack(monkeypatch):
    monkeypatch.setitem(sys.modules, "msgpack", None)
    monkeypatch.setattr(fish_audio, "msgpack_codec", _fresh(codec))


def test_client_import_without_msgpack(without_msgpack, monkeypatch, tmp_path):
    fresh = _fresh(client)
    base = "https://fish.invalid"
    body = {
        "text": "Hello, 世界", "format": "mp3", "references": [{"audio": b"RIFF\x00", "text": "Sample"}],
        "prosody": {"speed": 0.95, "volume": -1.5}, "pronunciation_dictionary": ["a" * 32],
        "normalize": True, "reference_id": None,
    }
    params = {**body, "model": "s3-pro"}
    path = tmp_path / "out.mp3"
    with httpx.Client() as http, respx.mock(assert_all_called=True) as mock:
        monkeypatch.setattr(fresh, "_client", http)
        route = mock.post(base + "/v1/tts").respond(content=b"ID3synthetic")
        assert fresh.tts_to_file(params, "synthetic", base, path) == str(path)
        assert path.read_bytes() == b"ID3synthetic"
        request = route.calls.last.request
        assert request.headers["Content-Type"] == "application/msgpack"
        assert request.content == _golden(body)

    socket = _Socket(TTS_EVENTS[:2])
    monkeypatch.setattr("websockets.sync.client.connect", lambda *args, **kwargs: socket)
    assert list(fresh.tts_live(params, "synthetic", base)) == [TTS_EVENTS[0]["audio"]]
    assert socket.closed
    assert socket.sent == list(map(_golden, [
        {"event": "start", "request": {**body, "text": ""}},
        {"event": "text", "text": body["text"]}, {"event": "flush"}, {"event": "stop"},
    ]))


@pytest.mark.parametrize("model,terms,hints,extra_config", [
    ("transcribe-stream-1", (), ("ja",), {}),
    ("transcribe-stream-2", ("Fish",), ("ja",), {"context": {"terms": ["Fish"]}, "language_hints": ["ja"]}),
])
def test_realtime_without_msgpack(without_msgpack, monkeypatch, model, terms, hints, extra_config):
    fresh = _fresh(live_realtime)
    socket = _Socket(REALTIME_EVENTS[:3])
    monkeypatch.setattr("websockets.sync.client.connect", lambda *args, **kwargs: socket)
    session = fresh.FishRealtimeSession("wss://fish.invalid", "synthetic", "test",
                                        {"unavailable": "unavailable"}, terms, model=model, language_hints=hints)
    try:
        session.push_audio(bytes(3217))
        assert session.partial_transcript() == "Hel"
        socket.received.extend(map(_golden, REALTIME_EVENTS[3:]))
        assert session.finalize() == {"success": True, "transcript": "Hello", "provider": "fish-audio"}
        assert socket.closed
    finally:
        session._close()
    assert socket.sent == list(map(_golden, [
        {"type": "config", "protocol_version": 1,
         "audio": {"format": "pcm_s16le", "sample_rate": 16000, "channels": 1},
         "turn_detection": {"mode": "manual"}, "results": {"drafts": True, "diarize": False}, **extra_config},
        {"type": "audio", "data": bytes(3200)}, {"type": "audio", "data": bytes(17)}, {"type": "audio_done"},
    ]))
