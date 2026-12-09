"""The file a trace writes its port's runs to: stdlib only, no disc."""

import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from oddmap import fixture  # noqa: E402

DOC = {"cut": {"chunk": "00ff", "refused": "its bytes end"}, "none": [],
       "runs": [{"for": "a run", "later": [[5, "stop", None]], "run": {"blanks": 30}}, ["a row", 2, 0.5]]}


class Written(unittest.TestCase):
    def test_a_document_is_json_with_each_name_on_a_line_and_under_a_lists_name_a_case_a_line(self):
        self.assertEqual(fixture.text(DOC), """{
 "cut": {"chunk": "00ff", "refused": "its bytes end"},
 "none": [],
 "runs": [
  {"for": "a run", "later": [[5, "stop", null]], "run": {"blanks": 30}},
  ["a row", 2, 0.5]
 ]
}
""")
        self.assertEqual(json.loads(fixture.text(DOC)), DOC)

    def test_a_file_written_holds_the_documents_text(self):
        with tempfile.TemporaryDirectory() as tmp:
            fixture.write(Path(tmp) / "runs.json", DOC)
            self.assertEqual((Path(tmp) / "runs.json").read_text(), fixture.text(DOC))


if __name__ == "__main__":
    unittest.main()
