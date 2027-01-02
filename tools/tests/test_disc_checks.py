"""The driver of the checks that read a disc, over tools, discs and runs made up, and the committed record of
what ran, stdlib only and with no disc; and each check's cheapest real path over the discs the builder's
variables name, skipped where they name none."""

import contextlib
import hashlib
import io
import json
import os
import shutil
import sys
import tempfile
import threading
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import disc_checks  # noqa: E402
from oddmap.games import GAMES  # noqa: E402
from oddmap.paths import SITE  # noqa: E402
from oddmap.releases import load_releases  # noqa: E402

TOOLS = Path(__file__).resolve().parents[1]
BY_NAME = {check.name: check for check in disc_checks.CHECKS}


def disc(redump, data):
    return {"redump": redump, "bytes": len(data), "sha1": hashlib.sha1(data).hexdigest()}


# a table of two games made up, Oddysee's of one disc and Exoddus's of two, each with a release or two
TABLE = {"AO": {"base": {"discs": [disc(1, b"ao")]},
                "releases": {"eu": {"discs": [disc(2, b"ao-eu")]}, "jp": {"discs": [disc(3, b"ao-jp!")]}}},
         "AE": {"base": {"discs": [disc(4, b"ae-one"), disc(5, b"ae-two!")]},
                "releases": {"jp": {"discs": [disc(6, b"ae-jp-one"), disc(7, b"ae-jp-two!")]}}}}
IMAGES = {"a.bin": b"ao", "b.bin": b"ao-eu", "c.bin": b"ae-one", "d.bin": b"ae-two!", "e.bin": b"ae-jp-one",
          "other.bin": b"zz"}

# a tool made up, which says what it was handed, opens data and what is none, a file of them in a process of its
# own, writes a census where it is told what, and exits as it is told
TOOL = """\
import multiprocessing, os, sys
from pathlib import Path

def opened(*names):
    for name in names:
        (Path(__file__).resolve().parents[1] / name).read_text()

if __name__ == "__main__":
    print("handed", *sys.argv[1:])
    print("and warned", file=sys.stderr)
    opened("tools/data/cache.json", "notes.txt", "public/Slig.0123456789ab.png", "tools/data/cache.json")
    other = multiprocessing.get_context("spawn").Process(target=opened, args=("public/cards.json",))
    other.start()
    other.join()
    if os.environ.get("MADE_WROTE"):
        Path(sys.argv[sys.argv.index("--out") + 1], "sound_calls_ao.json").write_text(os.environ["MADE_WROTE"])
    sys.exit(int(os.environ["MADE_STATUS"]))
"""


def cell(name, game="AO", code="base", redump=(1,), images=("ao.bin",)):
    return disc_checks.Cell(BY_NAME[name], game, code, list(redump), [Path(image) for image in images])


class Driver(unittest.TestCase):
    def setUp(self):
        held = tempfile.TemporaryDirectory()
        self.addCleanup(held.cleanup)
        self.tmp = Path(held.name)
        for name, data in IMAGES.items():
            (self.tmp / name).write_bytes(data)

    def found(self, **asked):
        return [(game, code, redump, [image.name for image in images]) for game, code, redump, images in
                disc_checks.sets(TABLE, self.tmp, **{"games": ["AO", "AE"], "codes": None, "releases": False, **asked})]

    def test_each_check_is_a_tool_that_stands_and_each_cell_that_differs_is_a_release_s_of_the_table(self):
        self.assertEqual(len(BY_NAME), len(disc_checks.CHECKS))
        table = load_releases()
        for check in disc_checks.CHECKS:
            self.assertTrue((TOOLS / check.tool).is_file(), check.tool)
            self.assertLessEqual(set(check.games), set(table), check.name)
            self.assertEqual(check.wide, "ProcessPoolExecutor" in (TOOLS / check.tool).read_text(), check.name)
        for name, game, code in disc_checks.DIFFER:
            self.assertFalse(BY_NAME[name].base, name)
            self.assertIn(game, BY_NAME[name].games)
            self.assertIn(code, table[game]["releases"], (name, game))

    def test_the_sets_of_discs_are_the_ones_a_folder_holds_whole_found_by_their_bytes_the_base_alone_unless_asked(self):
        self.assertEqual(self.found(), [("AO", "base", [1], ["a.bin"]), ("AE", "base", [4, 5], ["c.bin", "d.bin"])])
        self.assertEqual(self.found(releases=True),
                         [("AO", "base", [1], ["a.bin"]), ("AO", "eu", [2], ["b.bin"]),
                          ("AE", "base", [4, 5], ["c.bin", "d.bin"])])
        self.assertEqual(self.found(codes=["eu", "jp"]), [("AO", "eu", [2], ["b.bin"])])
        self.assertEqual(self.found(games=["AE"], releases=True), [("AE", "base", [4, 5], ["c.bin", "d.bin"])])

    def test_every_check_asked_for_runs_over_every_set_of_its_games_one_that_writes_over_the_base_alone(self):
        found = [("AO", "base", [1], ["a"]), ("AO", "eu", [2], ["b"]), ("AE", "base", [4, 5], ["c", "d"])]
        made = [(made.check.name, made.game, made.code) for made in disc_checks.cells(
            found, ["hintfly", "voice", "census"])]
        self.assertEqual(made, [("hintfly", "AO", "base"), ("hintfly", "AO", "eu"), ("voice", "AO", "base"),
                                ("voice", "AO", "eu"), ("voice", "AE", "base"), ("census", "AO", "base"),
                                ("census", "AE", "base")])
        self.assertEqual(list(disc_checks.cells(found, [])), [])

    def test_so_many_checks_run_at_a_time_and_one_that_takes_every_core_alone_each_told_in_the_order_asked(self):
        asked = [cell(name, code=code) for name in ("hintfly", "fallingitem", "flight", "voice")
                 for code in ("base", "eu", "jp")]
        running, turn, crowded, together = [], threading.Lock(), threading.Event(), threading.Barrier(3)

        def run(asked):
            with turn:
                running.append(asked)
                if len(running) > 1 and any(each.check.wide for each in running):
                    crowded.set()
            if asked.check.wide:
                crowded.wait(0.05)
            else:
                together.wait(5)
            with turn:
                running.remove(asked)
            return asked

        with mock.patch.object(disc_checks, "run", run):
            self.assertEqual(list(disc_checks.runs(asked, 3)), asked)
            self.assertFalse(crowded.is_set())
        with mock.patch.object(disc_checks, "run", lambda asked: asked):
            self.assertEqual(list(disc_checks.runs(asked[3:5], 0)), asked[3:5])

    def test_a_check_that_runs_a_disc_s_code_has_a_cheapest_path_a_game_of_flags_its_tool_takes_and_is_narrowed_to_it(self):
        remade = {"census", "emit", "sheets"}
        for check in disc_checks.CHECKS:
            self.assertEqual(set(disc_checks.QUICK.get(check.name, {})),
                             set() if check.name in remade else set(check.games))
            source = (TOOLS / check.tool).read_text()
            for more in disc_checks.QUICK.get(check.name, {}).values():
                for flag in (part for part in more if part.startswith("--")):
                    self.assertIn(f'"{flag}"', source, check.name)
        asked = [cell("voice"), cell("census"), cell("lcd", "AE", images=("one.bin", "two.bin")), cell("hintfly")]
        narrowed = list(disc_checks.quick(asked))
        self.assertEqual([made.check.name for made in narrowed], ["voice", "lcd", "hintfly"])
        self.assertEqual([made.check.wide for made in narrowed], [False, False, False])
        self.assertEqual(disc_checks.command(narrowed[0], "out")[2:],
                         ["--game", "AO", "--disc", "ao.bin", "--bank", ""])
        self.assertEqual(disc_checks.command(narrowed[1], "out")[2:], [
            "--game", "AE", "--disc", "one.bin", "two.bin", "--overlay", "MI.OVL", "--ticks", "40"])
        self.assertEqual([made._replace(check=None) for made in narrowed],
                         [made._replace(check=None) for made in (asked[0], asked[2], asked[3])])

    def test_a_check_s_command_is_its_tool_handed_its_game_its_discs_and_where_to_write(self):
        tool = [sys.executable, str(TOOLS / "voice_verify.py")]
        pair = cell("voice", "AE", images=("one.bin", "two.bin"))
        self.assertEqual(disc_checks.command(pair, "out"), [*tool, "--game", "AE", "--disc", "one.bin", "two.bin"])
        self.assertEqual(disc_checks.command(cell("hintfly"), "out")[1:],
                         [str(TOOLS / "hintfly_verify.py"), "--disc", "ao.bin"])
        self.assertEqual(disc_checks.command(cell("census"), "out")[2:],
                         ["--game", "AO", "--disc", "ao.bin", "--out", "out"])
        self.assertEqual(disc_checks.command(cell("emit"), "out")[2:],
                         ["--game", "AO", "--disc", "ao.bin", "--emit-sound", "--out", "out"])

    def test_a_check_agrees_where_it_exits_none_and_writes_the_committed_files_and_fails_otherwise(self):
        voice = cell("voice")
        self.assertEqual(disc_checks.verdict(voice, 0, "13 lines agree\n", None), "agrees")
        self.assertEqual(disc_checks.verdict(voice, 0, "", None), "agrees")
        for status, off in ((1, None), (2, None), (0, Path("sounds_ao.json")), (-9, None)):
            self.assertIsNone(disc_checks.verdict(voice, status, "1 lines differ\n", off), (status, off))

    def test_a_check_differs_where_the_table_has_it_differ_its_last_line_counting_the_lines_of_the_table_s_text(self):
        muted = cell("sequencer", code="eu", redump=(2,))
        line = "SLES, by hand: Differs: a muted channel and a mute bit above one that sounds\n"
        last = "3 runs differ from the model or would not run\n"
        self.assertEqual(disc_checks.verdict(muted, 1, "159 agree\n" + 3 * line + "37 runs; 3 differ\n" + last, None),
                         "differs")
        for status, said in ((0, "159 agree\n"), (1, 2 * line + last), (1, 3 * line + "4 runs differ from the model or "
                                                                         "would not run\n"),
                             (1, 2 * line + "SLES: too many values to unpack\n" + last), (1, ""), (2, 3 * line + last),
                             (1, 4 * line + last)):
            self.assertIsNone(disc_checks.verdict(muted, status, said, None), (status, said[-60:]))
        self.assertIsNone(disc_checks.verdict(cell("sequencer"), 1, 3 * line + last, None), "on the base discs")
        codes = cell("lcd", code="jp", redump=(3,))
        cut = "SLPS R7.OVL: R1 P15 #3, tick 65: the screen's cut: the disc's 5, the model's 6\n"
        self.assertEqual(disc_checks.verdict(codes, 1, 7 * cut + "7 of 7 overlays differ from the model or would not "
                                             "run\n", None), "differs")
        self.assertIsNone(disc_checks.verdict(codes, 1, 6 * cut + "6 of 7 overlays differ from the model or would not "
                                              "run\n", None))
        past = "SLPS M2.OVL: MI P1 #2, tick 41: entry 161 is past the font's table of 157, where the console reads\n"
        last = "15 of 15 overlays differ from the model or would not run\n"
        pair = cell("lcd", "AE", "jp", (6, 7))
        self.assertEqual(disc_checks.verdict(pair, 1, 15 * past + last, None), "differs")
        self.assertIsNone(disc_checks.verdict(pair, 1, 14 * past + cut + last, None))
        self.assertIsNone(disc_checks.verdict(codes, 1, 7 * past + "7 of 7 overlays differ from the model or would not "
                                              "run\n", None))

    def test_a_run_is_the_tool_run_as_by_hand_what_it_wrote_held_to_the_committed_file_and_what_it_opened_told(self):
        root = self.tmp.resolve()
        tools = root / "tools"
        for name in ("tools/data/cache.json", "notes.txt", "public/Slig.0123456789ab.png", "public/cards.json"):
            (root / name).parent.mkdir(parents=True, exist_ok=True)
            (root / name).write_text("{}")
        (tools / "data" / "sound_calls_ao.json").write_text("committed")
        (tools / "tool.py").write_text(TOOL)
        census = disc_checks.Cell(BY_NAME["census"]._replace(tool="tool.py"), "AO", "base", [1], [Path("ao.bin")])
        off = "what it wrote is not the committed tools/data/sound_calls_ao.json\n"
        for status, wrote, verdict, ended in ((0, "committed", "agrees", ""), (0, "other", None, off),
                                              (0, "", None, off), (3, "committed", None, ""), (3, "other", None, "")):
            with mock.patch.object(disc_checks, "HERE", tools), \
                    mock.patch.dict(os.environ, {"MADE_STATUS": str(status), "MADE_WROTE": wrote}):
                ran = disc_checks.run(census)
            self.assertEqual((ran.cell, ran.verdict), (census, verdict), (status, wrote))
            self.assertRegex(ran.said, r"^handed --game AO --disc ao\.bin --out \S+\nand warned\n" + ended + "$")
            self.assertGreater(ran.seconds, 0)
            self.assertEqual(ran.data, ["public/cards.json", "tools/data/cache.json"], (status, wrote))

    def test_what_a_census_and_an_emit_write_is_held_to_the_committed_files_each_file_of_either_folder_once(self):
        census = disc_checks.kept(cell("census", "AE"), self.tmp)
        self.assertEqual(census, [(self.tmp / "sound_calls_ae.json", TOOLS / "data" / "sound_calls_ae.json")])
        self.assertEqual(disc_checks.reproduces(census), TOOLS / "data" / "sound_calls_ae.json")
        shutil.copy(TOOLS / "data" / "sound_calls_ae.json", self.tmp)
        self.assertIsNone(disc_checks.reproduces(census))
        self.assertEqual(disc_checks.kept(cell("voice"), self.tmp), [])
        emit = cell("emit")
        shutil.copy(SITE / "sounds_ao.json", self.tmp)
        shutil.copytree(SITE / "sounds" / "ao", self.tmp / "sounds" / "ao")
        pairs = disc_checks.kept(emit, self.tmp)
        self.assertEqual(len(pairs), 1 + sum(path.is_file() for path in (SITE / "sounds" / "ao").rglob("*")))
        self.assertTrue(all(made.relative_to(self.tmp) == committed.relative_to(SITE) for made, committed in pairs))
        self.assertIsNone(disc_checks.reproduces(pairs))
        body = next(path for path in (self.tmp / "sounds" / "ao").rglob("*.vb"))
        body.write_bytes(body.read_bytes() + b"\0")
        self.assertEqual(disc_checks.reproduces(disc_checks.kept(emit, self.tmp)), SITE / body.relative_to(self.tmp))
        body.unlink()
        self.assertEqual(disc_checks.reproduces(disc_checks.kept(emit, self.tmp)), SITE / body.relative_to(self.tmp))
        shutil.copy(SITE / body.relative_to(self.tmp), body)
        (self.tmp / "sounds" / "ao" / "more.vb").write_bytes(b"more")
        self.assertEqual(disc_checks.reproduces(disc_checks.kept(emit, self.tmp)), SITE / "sounds" / "ao" / "more.vb")

    def test_a_check_s_sources_are_its_tool_every_module_its_imports_reach_and_the_data_it_opened_by_their_bytes(self):
        root = self.tmp / "tools"
        (root / "oddmap").mkdir(parents=True)
        files = {"tool.py": "import json\nimport helper\nfrom oddmap import model, missing\n",
                 "helper.py": "from oddmap.model import run\nimport tool\n", "oddmap/__init__.py": "",
                 "oddmap/model.py": "from oddmap import fixed\n", "oddmap/fixed.py": "FP = 16\n",
                 "other.py": "import helper\n", "apart.py": "x = 1\n"}
        for name, text in files.items():
            (root / name).write_text(text)
        first = disc_checks.sources("tool.py", root)
        self.assertRegex(first, r"^[0-9a-f]{40}$")
        self.assertEqual(disc_checks.sources("tool.py", root), first)
        (root / "apart.py").write_text("x = 2\n")
        (root / "other.py").write_text("import helper  # moved\n")
        self.assertEqual(disc_checks.sources("tool.py", root), first)
        for name in ("tool.py", "helper.py", "oddmap/model.py", "oddmap/fixed.py", "oddmap/__init__.py"):
            (root / name).write_text(files[name] + "# moved\n")
            self.assertNotEqual(disc_checks.sources("tool.py", root), first, name)
            (root / name).write_text(files[name])
        self.assertEqual(disc_checks.sources("tool.py", root), first)
        self.assertNotEqual(disc_checks.sources("other.py", root), first)
        cards = self.tmp / "public" / "cards.json"
        cards.parent.mkdir()
        cards.write_text("1")
        read = disc_checks.sources("tool.py", root, ["public/cards.json"])
        cards.write_text("2")
        moved = disc_checks.sources("tool.py", root, ["public/cards.json"])
        cards.unlink()
        gone = disc_checks.sources("tool.py", root, ["public/cards.json"])
        self.assertEqual(len({first, read, moved, gone}), 4)
        self.assertEqual(disc_checks.sources("voice_verify.py"), disc_checks.sources("voice_verify.py", TOOLS))

    def ran(self, name, verdict="agrees", **where):
        return disc_checks.Ran(cell(name, **where), verdict, 1.5, "said\n", ["public/soundcards.json"])

    def test_the_record_keeps_a_line_a_check_and_a_set_of_discs_a_run_replacing_its_own_in_the_table_s_order(self):
        path = self.tmp / "record.json"
        self.assertEqual(disc_checks.recorded(path), [])
        disc_checks.record([self.ran("reverb"), self.ran("voice", game="AE", redump=(4, 5)),
                            self.ran("voice", code="jp", redump=(3,)), self.ran("hintfly"), self.ran("voice")],
                           TABLE, path)
        lines = disc_checks.recorded(path)
        self.assertEqual([(line["check"], line["game"], line["discs"]) for line in lines],
                         [("hintfly", "AO", [1]), ("voice", "AO", [1]), ("voice", "AO", [3]), ("voice", "AE", [4, 5]),
                          ("reverb", "AO", [1])])
        self.assertEqual(lines[1], {"check": "voice", "game": "AO", "discs": [1], "verdict": "agrees",
                                    "data": ["public/soundcards.json"],
                                    "sources": disc_checks.sources("voice_verify.py", data=["public/soundcards.json"])})
        self.assertEqual(path.read_text().count("\n"), len(lines) + 4)
        disc_checks.record([self.ran("voice", "differs", code="jp", redump=(3,))], TABLE, path)
        again = disc_checks.recorded(path)
        self.assertEqual([line["verdict"] for line in again], ["agrees", "agrees", "differs", "agrees", "agrees"])
        self.assertEqual([line for line in again if line["discs"] != [3]],
                         [line for line in lines if line["discs"] != [3]])

    def test_a_check_is_stale_on_the_sets_of_discs_it_ran_on_with_other_sources_than_it_has(self):
        now = disc_checks.sources("voice_verify.py")
        lines = [{"check": "voice", "game": "AO", "discs": [1], "verdict": "agrees", "data": [], "sources": now},
                 {"check": "voice", "game": "AO", "discs": [2], "verdict": "agrees", "data": [], "sources": "0" * 40},
                 {"check": "voice", "game": "AO", "discs": [3], "verdict": "agrees", "data": ["public/soundcards.json"],
                  "sources": now},
                 {"check": "gone", "game": "AO", "discs": [1], "verdict": "agrees", "data": [], "sources": now}]
        self.assertEqual(disc_checks.stale(lines), {"voice": [[2], [3]], "gone": [[1]]})
        self.assertEqual(disc_checks.stale(lines[:1]), {})

    def main(self, *argv, runs=()):
        said = io.StringIO()
        made = iter(runs)
        with contextlib.redirect_stdout(said), contextlib.redirect_stderr(said), \
                mock.patch.object(disc_checks, "load_releases", lambda: TABLE), \
                mock.patch.object(disc_checks, "RECORD", self.tmp / "record.json"), \
                mock.patch.object(disc_checks, "run", lambda asked: disc_checks.Ran(asked, *next(made), [])):
            try:
                status = disc_checks.main([str(part) for part in argv])
            except SystemExit as left:
                status = left.code
        return status, said.getvalue()

    def test_a_run_prints_a_line_a_check_and_a_set_exits_non_zero_where_one_fails_and_records_the_rest(self):
        runs = [("agrees", 2.4, "fine\n"), (None, 61, "one\ntwo\nthree\nfour\nfive\n"), ("agrees", 3, "fine\n")]
        status, said = self.main(self.tmp, "--check", "voice", "--releases", "--logs", self.tmp / "logs", "--record",
                                 runs=runs)
        self.assertEqual(status, 1)
        self.assertEqual(said, "voice AO base (1): agrees in 2 s\nvoice AO eu (2): FAILS in 61 s\n    two\n    three\n"
                         "    four\n    five\nvoice AE base (4, 5): agrees in 3 s\n"
                         "2 of 3 runs are as expected, over 3 sets of discs\n")
        self.assertEqual(sorted(path.name for path in (self.tmp / "logs").iterdir()),
                         ["voice-ae-base.log", "voice-ao-base.log", "voice-ao-eu.log"])
        self.assertEqual((self.tmp / "logs" / "voice-ao-eu.log").read_text(), "one\ntwo\nthree\nfour\nfive\n")
        self.assertEqual([line["discs"] for line in disc_checks.recorded(self.tmp / "record.json")], [[1], [4, 5]])
        status, said = self.main(self.tmp, "--check", "reverb", "--game", "AO", runs=[("agrees", 1, "")])
        self.assertEqual((status, said), (0, "reverb AO base (1): agrees in 1 s\n"
                                          "1 of 1 runs are as expected, over 1 sets of discs\n"))
        self.assertEqual([line["check"] for line in disc_checks.recorded(self.tmp / "record.json")], ["voice", "voice"])
        status, said = self.main(self.tmp, "--quick", "--check", "census", "hintfly", "reverb",
                                 runs=3 * [("agrees", 1, "")])
        self.assertEqual((status, said), (0, "hintfly AO base (1): agrees in 1 s\nreverb AO base (1): agrees in 1 s\n"
                                          "reverb AE base (4, 5): agrees in 1 s\n"
                                          "3 of 3 runs are as expected, over 2 sets of discs\n"))

    def test_a_run_is_refused_with_no_folder_or_no_set_of_discs_asked_for_in_it_and_a_stale_check_is_named(self):
        alone = "--quick runs the base discs alone and records nothing"
        for argv, why in (((), "a folder of disc images comes first"), ((self.tmp / "none",), "a folder of disc"),
                          ((self.tmp, "--set", "fr"), "the folder holds no set of discs asked for"),
                          ((self.tmp, "--check", "hintfly", "--game", "AE"), "the folder holds no set of discs"),
                          ((self.tmp, "--quick", "--record"), alone), ((self.tmp, "--quick", "--releases"), alone),
                          ((self.tmp, "--quick", "--set", "eu"), alone),
                          ((self.tmp, "--quick", "--check", "census"), "the folder holds no set of discs asked for")):
            status, said = self.main(*argv)
            self.assertEqual(status, 2, argv)
            self.assertIn(why, said)
        now = disc_checks.sources("voice_verify.py")
        lines = [{"check": "voice", "game": "AO", "discs": [1], "verdict": "agrees", "data": [], "sources": now},
                 {"check": "reverb", "game": "AO", "discs": [1], "verdict": "agrees", "data": [], "sources": "0" * 40},
                 {"check": "reverb", "game": "AE", "discs": [4, 5], "verdict": "agrees", "data": [],
                  "sources": "0" * 40}]
        self.assertEqual(self.main("--stale"), (0, "every check's sources are the ones it ran on\n"))
        (self.tmp / "record.json").write_text(json.dumps({"ran": lines}))
        self.assertEqual(self.main("--stale"),
                         (0, "reverb: its sources have moved since it ran on 2 of its sets of discs\n"))


class Record(unittest.TestCase):
    def test_the_record_holds_every_check_over_every_set_of_discs_differing_where_the_table_says_and_nowhere_else(self):
        found = [(game_key, code, [disc["redump"] for disc in entry["discs"]], [])
                 for game_key, held in load_releases().items()
                 for code, entry in {disc_checks.BASE: held["base"], **held["releases"]}.items()]
        whole = [(made.check.name, made.game, made.redump,
                  "differs" if (made.check.name, made.game, made.code) in disc_checks.DIFFER else "agrees")
                 for made in disc_checks.cells(found, list(BY_NAME))]
        lines = disc_checks.recorded(disc_checks.RECORD)
        self.assertEqual([(line["check"], line["game"], line["discs"], line["verdict"]) for line in lines], whole)
        for line in lines:
            self.assertEqual(list(line), ["check", "game", "discs", "verdict", "data", "sources"])
            self.assertEqual(line["data"], sorted({name for name in line["data"] if name.startswith(disc_checks.READ)}))
            self.assertRegex(line["sources"], r"^[0-9a-f]{40}$")
        self.assertEqual(disc_checks.RECORD.read_text().count("\n"), len(lines) + 4)

    def test_a_check_whose_sources_have_moved_since_it_ran_is_named_and_fails_nothing(self):
        moved = disc_checks.stale(disc_checks.recorded(disc_checks.RECORD))
        if moved:
            self.skipTest("; ".join(f"{name}'s sources have moved since it ran on {len(discs)} of its sets of discs"
                                    for name, discs in moved.items()))


class OnDiscs(unittest.TestCase):
    def test_each_check_s_cheapest_path_agrees_on_the_discs_the_builder_s_variables_name(self):
        found = []
        for game_key, game in GAMES.items():
            images = [Path(part) for part in os.environ.get(game["env"], "").split(os.pathsep) if part]
            for image in images:
                self.assertTrue(image.is_file(), f"${game['env']} names {image}, which is no file")
            found += [(game_key, disc_checks.BASE, [], images)] if images else []
        if not found:
            self.skipTest("no disc image: set " + " or ".join(f"${game['env']}" for game in GAMES.values()))
        asked = list(disc_checks.quick(disc_checks.cells(found, list(disc_checks.QUICK))))
        self.assertEqual({(made.check.name, made.game) for made in asked},
                         {(name, game_key) for name, held in disc_checks.QUICK.items() for game_key, *_ in found
                          if game_key in held})
        for ran in disc_checks.runs(asked, os.cpu_count() or 1):
            self.assertEqual(ran.verdict, "agrees", f"{ran.cell.check.name} {ran.cell.game}:\n{ran.said[-2000:]}")


if __name__ == "__main__":
    unittest.main()
