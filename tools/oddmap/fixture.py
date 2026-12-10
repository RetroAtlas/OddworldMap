"""The runs a model's trace writes for the viewer's tests to hold its port to: a file of JSON, a
case a line."""
import decimal
import hashlib
import json
from pathlib import Path


def text(doc):
    """a document as its file holds it: each name on a line, and under a list's name a case a line"""
    parts = []
    for name, held in doc.items():
        if isinstance(held, list) and held:
            held = "[\n" + ",\n".join("  " + json.dumps(case) for case in held) + "\n ]"
        else:
            held = json.dumps(held)
        parts.append(f" {json.dumps(name)}: {held}")
    return "{\n" + ",\n".join(parts) + "\n}\n"


def write(dst, doc):
    Path(dst).write_text(text(doc))


def js(value):
    """a value as JSON.stringify writes it: no spaces, and a number in the fewest digits that read back
    as it, with no exponent and no point where it is whole"""
    if isinstance(value, bool) or value is None or isinstance(value, str):
        return json.dumps(value)
    if isinstance(value, float):
        return str(int(value)) if value.is_integer() else format(decimal.Decimal(repr(value)), "f")
    if isinstance(value, int):
        return str(value)
    return "[" + ",".join(js(part) for part in value) + "]"


def digest(lines):
    """the SHA-1 of lines joined by a newline, as a unit test takes it of lines of its own"""
    return hashlib.sha1("\n".join(lines).encode()).hexdigest()
