"""The runs a model's trace writes for the viewer's tests to hold its port to: a file of JSON, a
case a line."""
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
