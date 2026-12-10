"""The purge of the edge's copies of the code, over files, answers and an environment made up: stdlib only,
and no call leaves the machine."""

import contextlib
import http.client
import io
import json
import re
import sys
import tempfile
import unittest
import urllib.error
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import purge_edge  # noqa: E402

TRACKED = ["public/js/main.js", "public/css/10-base.css", "public/sw.js", "public/index.html",
           "public/map_data_ao.json", "public/cams/ao/R1/1.png", "tools/pixels.js", "tests/unit/ci.test.js",
           "public/js/ui/dom.js", "publication.js"]


class Answer(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *left):
        return False


class Purge(unittest.TestCase):
    def test_the_urls_are_of_the_served_files_of_code_alone_as_a_visitor_asks_for_them(self):
        self.assertEqual(purge_edge.urls("example.org", TRACKED), [
            "https://example.org/css/10-base.css", "https://example.org/js/main.js",
            "https://example.org/js/ui/dom.js", "https://example.org/sw.js"])
        self.assertEqual(purge_edge.urls("example.org", []), [])

    @unittest.skipUnless((purge_edge.ROOT / ".git").exists(), "no git checkout to list the tracked files of")
    def test_the_site_s_own_list_is_of_files_it_serves_on_its_host_the_page_s_modules_and_partials_among_them(self):
        site = purge_edge.ROOT / "public"
        listed = purge_edge.urls((site / "CNAME").read_text().strip(), purge_edge.tracked())
        for url in listed:
            self.assertRegex(url, r"^https://oddworldmap\.com/[\w./-]+\.(js|css)$")
            self.assertTrue((site / url[len("https://oddworldmap.com/"):]).is_file(), url)
        linked = re.findall(r'(?:href|src)="((?:css|js)/[^"]+)"', (site / "index.html").read_text())
        self.assertGreater(len(linked), 5)
        self.assertLessEqual({f"https://oddworldmap.com/{path}" for path in [*linked, "sw.js", "js/config.js"]},
                             set(listed))

    def test_a_call_takes_thirty_urls_at_the_most_and_every_url_goes_in_one(self):
        listed = [f"https://example.org/{k}.js" for k in range(61)]
        made = purge_edge.batches(listed)
        self.assertEqual([len(files) for files in made], [30, 30, 1])
        self.assertEqual([url for files in made for url in files], listed)
        self.assertEqual(purge_edge.batches([]), [])

    def test_every_call_is_made_whatever_the_last_answered_each_told_with_its_answer(self):
        listed = [f"https://example.org/{k}.js" for k in range(61)]
        asked = []

        def post(url, token, files):
            asked.append((url, token, files))
            return len(asked) != 2, f"answer {len(asked)}"

        calls = purge_edge.purge("zone-1", "token-1", listed, post)
        self.assertEqual(asked, [("https://api.cloudflare.com/client/v4/zones/zone-1/purge_cache", "token-1", files)
                                 for files in purge_edge.batches(listed)])
        self.assertEqual([(len(files), ok, said) for files, ok, said in calls],
                         [(30, True, "answer 1"), (30, False, "answer 2"), (1, True, "answer 3")])

    def test_a_call_posts_its_files_under_the_token_and_is_purged_only_where_the_api_says_so(self):
        files = ["https://example.org/a.js"]
        with mock.patch.object(purge_edge.urllib.request, "urlopen") as opened:
            opened.return_value = Answer(b'{"success": true, "errors": []}')
            self.assertEqual(purge_edge.post("https://api/zone", "token-1", files),
                             (True, '{"success": true, "errors": []}'))
            asked = opened.call_args[0][0]
            self.assertEqual((asked.full_url, asked.get_method(), json.loads(asked.data)),
                             ("https://api/zone", "POST", {"files": files}))
            self.assertEqual((asked.get_header("Authorization"), asked.get_header("Content-type")),
                             ("Bearer token-1", "application/json"))
            self.assertEqual(opened.call_args[1], {"timeout": 30})
            for said in (b'{"success": false, "errors": [{"code": 1}]}', b'{"success": "true"}', b"{}", b"[]",
                         b"<html>"):
                opened.return_value = Answer(said)
                self.assertEqual(purge_edge.post("https://api/zone", "token-1", files), (False, said.decode()))
            opened.side_effect = urllib.error.HTTPError("https://api/zone", 403, "Forbidden", {}, io.BytesIO(b"no"))
            self.assertEqual(purge_edge.post("https://api/zone", "token-1", files), (False, "403: no"))
            opened.side_effect = urllib.error.URLError("no route")
            self.assertEqual(purge_edge.post("https://api/zone", "token-1", files), (False, "no route"))
            opened.side_effect = TimeoutError("timed out")
            self.assertEqual(purge_edge.post("https://api/zone", "token-1", files),
                             (False, "TimeoutError: timed out"))
            opened.side_effect = http.client.RemoteDisconnected("hung up")
            self.assertEqual(purge_edge.post("https://api/zone", "token-1", files),
                             (False, "RemoteDisconnected: hung up"))

    def run_main(self, env, post=None):
        said = io.StringIO()
        with tempfile.TemporaryDirectory() as tmp:
            summary = Path(tmp, "summary.md")
            summary.write_text("before\n")
            with contextlib.redirect_stdout(said):
                status = purge_edge.main({**env, "GITHUB_STEP_SUMMARY": str(summary)}, lambda: TRACKED, post)
            self.assertEqual(summary.read_text(), "before\n" + said.getvalue())
        return status, said.getvalue()

    def test_without_the_zone_or_the_token_nothing_is_asked_and_the_summary_says_so(self):
        refused = mock.Mock(side_effect=AssertionError("asked with no secret"))
        for env in ({}, {"CF_ZONE_ID": "zone-1"}, {"CF_PURGE_TOKEN": "token-1"},
                    {"CF_ZONE_ID": "", "CF_PURGE_TOKEN": ""}):
            self.assertEqual(self.run_main(env, refused), (
                0, "The edge was not purged: CF_ZONE_ID and CF_PURGE_TOKEN are not both set.\n"), env)

    def test_a_purge_says_what_each_call_did_and_fails_where_one_is_refused_its_answer_told(self):
        env = {"CF_ZONE_ID": "zone-1", "CF_PURGE_TOKEN": "token-1"}
        asked = []

        def post(url, token, files):
            asked.append((url, token, files))
            return True, "{}"

        self.assertEqual(self.run_main(env, post), (
            0, "Purged 4 of 4 files of code from the edge, in 1 calls.\n- call 1, 4 files: purged\n"))
        self.assertEqual(asked, [("https://api.cloudflare.com/client/v4/zones/zone-1/purge_cache", "token-1", [
            "https://oddworldmap.com/css/10-base.css", "https://oddworldmap.com/js/main.js",
            "https://oddworldmap.com/js/ui/dom.js", "https://oddworldmap.com/sw.js"])])
        self.assertEqual(self.run_main(env, lambda url, token, files: (False, '403: {"success": false}\n')), (
            1, "Purged 0 of 4 files of code from the edge, in 1 calls.\n"
               '- call 1, 4 files: refused: 403: {"success": false}\n'))
        said = io.StringIO()
        with contextlib.redirect_stdout(said):
            self.assertEqual(purge_edge.main(env, lambda: TRACKED, post), 0)
        self.assertNotIn("token-1", said.getvalue())
        self.assertNotIn("zone-1", said.getvalue())


if __name__ == "__main__":
    unittest.main()
