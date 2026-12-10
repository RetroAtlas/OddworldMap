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

    def test_a_line_is_its_value_as_json_stringify_writes_it_and_lines_are_digested_joined_by_a_newline(self):
        self.assertEqual(fixture.js(["a b", 3, -2, True, None, 1.0, 0.5, 0.1549588032066822, 1e-05, 15.9990234375,
                                     [False, []]]),
                         '["a b",3,-2,true,null,1,0.5,0.1549588032066822,0.00001,15.9990234375,[false,[]]]')
        self.assertEqual(fixture.digest(["a", "b"]), "fcd127ffa1016069006ad91f3f361248f9bdf272")


if __name__ == "__main__":
    unittest.main()
