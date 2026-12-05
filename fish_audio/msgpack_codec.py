"""Fish's MessagePack wire types, using the default msgpack-python encodings."""
import struct
from collections import namedtuple
from itertools import chain

# Extension values (including msgpack timestamps, code -1) decode to (code, data); Fish's events never use them,
# but metadata the plugin ignores must not make a whole event unreadable.
ExtType = namedtuple("ExtType", "code data")

_MAX_PACK_DEPTH = 1024
_MAX_UNPACK_DEPTH = 512
_UNSIGNED = (0xcc, 0xcd, 0xce, 0xcf)
_SIGNED = (0xd0, 0xd1, 0xd2, 0xd3)
_INT_WIDTHS = (1, 2, 4, 8)
_STR = (0xd9, 0xda, 0xdb)
_BIN = (0xc4, 0xc5, 0xc6)
_ARRAY = (0xdc, 0xdd)
_MAP = (0xde, 0xdf)


def _header(size, fix_tag, fix_limit, tags, widths):
    if size < fix_limit:
        return bytes((fix_tag | size,))
    for tag, width in zip(tags, widths):
        if size < 1 << (8 * width):
            return bytes((tag,)) + size.to_bytes(width, "big")
    raise ValueError("MessagePack value is too large")


def packb(obj):
    out = bytearray()
    stack = [iter((obj,))]
    while stack:
        try:
            value = next(stack[-1])
        except StopIteration:
            stack.pop()
            continue
        if len(stack) - 1 > _MAX_PACK_DEPTH:
            raise ValueError("MessagePack nesting too deep")
        if value is None:
            out.append(0xc0)
        elif isinstance(value, bool):
            out.append(0xc3 if value else 0xc2)
        elif isinstance(value, int):
            value = int.__int__(value)
            if -32 <= value < 128:
                out.append(value & 0xff)
                continue
            signed = value < 0
            for tag, width in zip(_SIGNED if signed else _UNSIGNED, _INT_WIDTHS):
                if -(1 << (8 * width - 1)) <= value < 1 << (8 * width):
                    out.append(tag)
                    out.extend(value.to_bytes(width, "big", signed=signed))
                    break
            else:
                raise OverflowError("Integer value out of range")
        elif isinstance(value, float):
            out.extend(struct.pack(">Bd", 0xcb, value))
        elif isinstance(value, str):
            encoded = str.encode(value, "utf-8")
            out.extend(_header(len(encoded), 0xa0, 32, _STR, (1, 2, 4)))
            out.extend(encoded)
        elif isinstance(value, (bytes, bytearray, memoryview)):
            # The buffer, not len(), gives the size, so a bytes subclass cannot misreport it.
            value = memoryview(value)
            if not value.c_contiguous:
                raise BufferError("MessagePack requires a contiguous binary value")
            value = value.cast("B")
            out.extend(_header(len(value), 0, 0, _BIN, (1, 2, 4)))
            out.extend(value)
        elif isinstance(value, (list, tuple)):
            out.extend(_header(len(value), 0x90, 16, _ARRAY, (2, 4)))
            stack.append(iter(value))
        elif isinstance(value, dict):
            out.extend(_header(len(value), 0x80, 16, _MAP, (2, 4)))
            stack.append(chain.from_iterable(value.items()))
        else:
            raise TypeError(f"Cannot serialize {type(value).__name__} to MessagePack")

    return bytes(out)


_INT_TAGS = dict(zip(_UNSIGNED + _SIGNED, _INT_WIDTHS * 2))
_SIZED_TAGS = dict(zip(_STR + _BIN + _ARRAY + _MAP, (1, 2, 4) * 2 + (2, 4) * 2))
_FIXEXT = {0xd4: 1, 0xd5: 2, 0xd6: 4, 0xd7: 8, 0xd8: 16}
_EXT = {0xc7: 1, 0xc8: 2, 0xc9: 4}


def unpackb(data):
    data = memoryview(data)
    if data.itemsize != 1:
        raise BufferError("Cannot unpack MessagePack from a multi-byte buffer")
    if not data.c_contiguous:
        data = memoryview(data.tobytes())
    data = data.cast("B")
    pos = 0

    def take(size):
        nonlocal pos
        end = pos + size
        if end > len(data):
            raise ValueError("Incomplete MessagePack input")
        chunk = data[pos:end]
        pos = end
        return chunk

    def read(depth):
        if depth > _MAX_UNPACK_DEPTH:
            raise ValueError("MessagePack nesting too deep")
        tag = take(1)[0]
        if tag <= 0x7f:
            return tag
        if tag >= 0xe0:
            return tag - 256
        if tag == 0xc0:
            return None
        if tag in (0xc2, 0xc3):
            return tag == 0xc3
        if tag in (0xca, 0xcb):
            fmt = ">f" if tag == 0xca else ">d"
            return struct.unpack(fmt, take(struct.calcsize(fmt)))[0]
        if tag in _INT_TAGS:
            return int.from_bytes(take(_INT_TAGS[tag]), "big", signed=tag in _SIGNED)
        if tag in _FIXEXT or tag in _EXT:
            size = _FIXEXT.get(tag) or int.from_bytes(take(_EXT[tag]), "big")
            code = int.from_bytes(take(1), "big", signed=True)
            return ExtType(code, bytes(take(size)))

        if tag < 0xa0:
            size = tag & 0x0f
        elif tag < 0xc0:
            size = tag & 0x1f
        elif tag in _SIZED_TAGS:
            size = int.from_bytes(take(_SIZED_TAGS[tag]), "big")
        else:
            raise ValueError(f"Unsupported MessagePack tag 0x{tag:02x}")

        if 0xa0 <= tag <= 0xbf or tag in _STR:
            return bytes(take(size)).decode("utf-8")
        if tag in _BIN:
            return bytes(take(size))
        if 0x90 <= tag <= 0x9f or tag in _ARRAY:
            items = []
            for _ in range(size):
                items.append(read(depth + 1))
            return items
        items = {}
        for _ in range(size):
            key = read(depth + 1)
            if not isinstance(key, (str, bytes)):
                raise ValueError("MessagePack map keys must be str or bytes")
            items[key] = read(depth + 1)
        return items

    try:
        result = read(0)
    except RecursionError:
        # A deep frame can exhaust Python's stack before the depth limit when the caller is already deep.
        raise ValueError("MessagePack nesting too deep") from None
    if pos != len(data):
        raise ValueError("Extra data after MessagePack value")
    return result
