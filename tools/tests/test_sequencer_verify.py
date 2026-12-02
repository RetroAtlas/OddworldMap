"""What the sequencer's check adds to the model: its run of a sequence
against a console that answers as the model does and lies about one word at
a time, the runs it makes of a sequence, the sequences a disc holds, the
record as each build lays it out, and the tool. Stdlib only, no disc."""

import contextlib
import io
import struct
import sys
import types
import unittest
from pathlib import Path
from unittest import mock

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

import sequencer_verify  # noqa: E402
from oddmap import sequencer, sound  # noqa: E402
from oddmap.r3000 import Machine  # noqa: E402
from oddmap.sequencer import Refused, Sequence, chunk, notes  # noqa: E402
from oddmap.sound import Level, Sequence as Record  # noqa: E402
from sequencer_verify import Differs  # noqa: E402

TWO = chunk(notes(2, step=120))
NAMES = [Record("OHM.SEQ", 0, 0, 80, 0, -1), Record("GUN.SEQ", 0, 0, 40, 0, -1)]


class Double:
    """a console that answers as a model of its own does, some word of it
    turned if told to"""
    def __init__(self, game="AO", lie=None):
        self.game, self.lie, self.names = game, lie, NAMES
        self.m, self.seqs, self.heard, self.rate = types.SimpleNamespace(steps=0), {}, [], sequencer.RATE

    def fresh(self, rate):
        self.rate, self.seqs, self.heard = rate, {}, []

    def open(self, body, bank, at=sequencer_verify.CHUNK):
        slot = len(self.seqs) + (self.lie == "slot")
        try:
            self.seqs[slot] = Sequence(self.game, body, slot, bank, self.rate)
        except Refused as e:
            if e.answer is None:
                self.seqs[slot] = None
            return slot if e.answer is None or self.lie == "opened" else e.answer
        return slot

    def volumes(self, slot, left, right):
        self.seqs[slot].volumes(left, right)

    def play(self, slot, repeat):
        again = self.seqs[slot].playing
        self.seqs[slot].play(repeat)
        if self.lie == "asked":
            self.heard.append(("off", slot))
        if self.lie == "again" and again:
            self.seqs[slot].played = 1

    def stop(self, slot):
        self.heard += self.seqs[slot].stop()

    def tick(self):
        for seq in filter(None, self.seqs.values()):
            self.heard += seq.tick()
        if self.lie == "call" and self.heard:
            self.heard[0] = (*self.heard[0][:-1], self.heard[0][-1] ^ 1)

    def stand(self, slot, field, value):
        if isinstance(field, tuple):
            getattr(self.seqs[slot], field[0])[field[1]] = value ^ (self.lie == "stood")
        else:
            setattr(self.seqs[slot], field, value ^ (self.lie == "stood"))

    def state(self, slot):
        held = sequencer_verify.model_state(self.seqs[slot])
        held.setdefault("repeat", 7)
        if self.lie in held:
            held[self.lie] = [held[self.lie][0] ^ 1, *held[self.lie][1:]] if isinstance(held[self.lie], list) \
                else held[self.lie] ^ 1
        return held

    def hash(self, name):
        return sound.seq_hash(name) + (self.lie == "hash")


PLAIN = sequencer.Plan(1, 127, 127, sequencer.RATE, 0, 1, 4000, (), ())


class Runs(unittest.TestCase):
    def test_a_run_compares_every_call_and_every_field_and_counts_what_it_came_to(self):
        state, tally, blanks = sequencer_verify.one_run(Double(), "AO", TWO, PLAIN, "TWO")
        self.assertEqual((state, blanks), ("ran", 30))
        self.assertEqual(dict(tally), {"runs": 1, "calls": 6, "keyed": 2, "off": 2, "ended": 2, "blanks": 30})
        stopped = sequencer_verify.one_run(Double("AE"), "AE", TWO, sequencer.Plan(0, 90, 40, 50, 2, 3, 500, (), (
            (40, "stop", None),)), "TWO")[1]
        self.assertEqual((stopped["stops"], stopped["blanks"], stopped["ended"]), (1, 41, 2))

    def test_a_run_plays_again_and_stops_before_a_blanks_tick_and_compares_the_record_after_a_play(self):
        for game in ("AO", "AE"):
            again = sequencer_verify.one_run(Double(game), game, TWO, PLAIN._replace(
                repeat=3, later=((40, "play", 2), (70, "stop", None), (70, "play", 1), (110, "play", 1))), "TWO")[1]
            self.assertEqual({key: again[key] for key in ("plays", "stops", "blanks")},
                             {"plays": 3, "stops": 1, "blanks": 140}, game)
        with self.assertRaisesRegex(Differs, "TWO at 3 times, .* played again at blank 40: the record's played"):
            sequencer_verify.one_run(Double(lie="again"), "AO", TWO, PLAIN._replace(repeat=3, later=((40, "play", 2),)),
                                     "TWO")

    def test_a_run_names_the_first_word_the_disc_and_the_model_differ_on(self):
        for lie, said in (("countdown", "opened: the record's countdown"), ("bpm", "opened: the record's bpm"), ("pan", "opened: the record's pan"),
                          ("flags", "opened: the record's flags"), ("at", "opened: the record's at"),
                          ("call", "blank 0: the voices are asked otherwise from call 0"),
                          ("asked", "the disc's open, volumes and play ask the voices"),
                          ("slot", "the disc opens it in slot 1, not 0"),
                          ("stood", "played: the record's pan")):
            plan = PLAIN._replace(hand=((("pan", 0), 20),)) if lie == "stood" else PLAIN
            with self.assertRaisesRegex(Differs, said, msg=lie):
                sequencer_verify.one_run(Double(lie=lie), "AO", TWO, plan, "TWO")

    def test_what_the_model_refuses_at_the_open_is_held_to_what_the_discs_open_answers(self):
        version = chunk(notes(1), version=2)
        self.assertEqual(sequencer_verify.one_run(Double(), "AO", version, PLAIN, "v2")[::2], ("refused", -1))
        self.assertEqual(sequencer_verify.one_run(Double(), "AE", chunk([], form=b"XEQp"), PLAIN, "X")[::2],
                         ("refused", 0))
        with self.assertRaisesRegex(Differs, "v2: the model refuses it at the open, which a sequence of version 2, .* "
                                             "and the disc's open answers 0"):
            sequencer_verify.one_run(Double(lie="opened"), "AO", version, PLAIN, "v2")

    def test_the_sequences_opened_ahead_of_one_take_the_slots_before_it(self):
        self.assertEqual(sequencer_verify.one_run(Double(), "AO", TWO, PLAIN._replace(ahead=3), "TWO")[0], "ran")
        with self.assertRaisesRegex(Differs, "TWO: the disc opens the sequence ahead of it 0 in another slot"):
            sequencer_verify.one_run(Double(lie="slot"), "AO", TWO, PLAIN._replace(ahead=1), "TWO")

    def test_a_sequence_is_run_five_ways_the_same_every_time(self):
        made = list(sequencer_verify.plans("AO", TWO, 3))
        self.assertEqual(made, list(sequencer_verify.plans("AO", TWO, 3)))
        self.assertNotEqual(made, list(sequencer_verify.plans("AO", TWO, 4)))
        self.assertEqual([(plan.repeat, plan.rate, plan.limit, plan.later) for plan in made],
                         [(1, 60, 38, ()), (2, 60, 106, ((12, "play", 2),)),
                          (0, 60, 136, ((75, "stop", None), (77, "play", 1))), (1, 50, 52, ()),
                          (1, 60, 68, ((16, "stop", None), (16, "play", 1)))])
        self.assertEqual(([plan[1:3] for plan in made[::2]], made[3].ahead), ([(127, 127), (90, 40), (100, 100)], 1))
        self.assertTrue(made[1].ahead < 4 and made[1].bank < 16 and made[1].later[0][0] < 30)

    def test_the_runs_by_hand_and_the_loaders_hash(self):
        tally, refused, differ = sequencer_verify.by_hand(Double(), "AO")
        self.assertEqual((tally["runs"], dict(refused), differ), (37, {"opened": 2, "played": 3}, []))
        self.assertEqual(sequencer_verify.by_hand(Double("AE"), "AE")[0]["runs"], 37)
        self.assertEqual(sequencer_verify.hashes(Double()), ([], []))
        self.assertEqual(sequencer_verify.hashes(Double(lie="hash")), (["OHM.SEQ", "GUN.SEQ"],
                                                                       list(sequencer_verify.MADE_UP)))
        tally, refused, differ = sequencer_verify.by_hand(Double(lie="countdown"), "AO")
        self.assertEqual((tally["runs"], dict(refused), len(differ)), (0, {"opened": 2}, 40))
        self.assertRegex(differ[0], "^Differs: a header that opens on S at 1 times, .* opened: the record's countdown")

    def test_a_run_by_hand_the_model_refuses_otherwise_than_its_chunk_says_differs(self):
        data = chunk([(5, b"\x40")] + notes(1))
        made = [("plays", TWO, [PLAIN], "open"), ("refused", data, [PLAIN], None),
                ("opened", chunk([], version=2), [PLAIN], "play"), ("refused as said", data, [PLAIN], "play")]
        with mock.patch.object(sequencer_verify.sequencer, "by_hand", lambda: iter(made)):
            tally, refused, differ = sequencer_verify.by_hand(Double(), "AO")
        self.assertEqual((tally["runs"], dict(refused)), (0, {"played": 1}))
        self.assertEqual([line[:66] for line in differ], [
            "Differs: plays: the model plays a run it is to refuse at the open",
            "Refused: refused: the model refuses as it plays a run it is to pla",
            "Refused: opened: the model refuses at the open a run it is to open"])

    def test_a_check_is_a_sequences_five_runs_or_how_they_failed(self):
        with mock.patch.object(sequencer_verify, "console_for", lambda image, game: Double(game)):
            got = sequencer_verify.check(("one.bin", "AO", "TWO", TWO, 1))
            self.assertEqual((got["runs"], got["steps"]), (5, 0))
            self.assertEqual(sequencer_verify.check(("one.bin", "AO", "X", chunk([], form=b"XEQp"), 1)),
                             "Refused: no sequence: its first byte is neither S nor p, which the library's open "
                             "reports and opens all the same")
        with mock.patch.object(sequencer_verify, "console_for", lambda image, game: Double(game, "flags")):
            self.assertRegex(sequencer_verify.check(("one.bin", "AO", "TWO", TWO, 1)), "^Differs: TWO at 1 times")


class Held(unittest.TestCase):
    def held(self, files):
        class Archive:
            def __init__(self, held):
                self.held, self.files = held, list(held)

            def read(self, name):
                return self.held[name]
        levels = {1: Level("R1", "A.VH", "A.VB", "R1SEQ.BSQ", 16), 2: Level("R2", "B.VH", "B.VB", "R2SEQ.BSQ", 16),
                  3: Level("R3", "C.VH", "C.VB", "R3SEQ.BSQ", 16)}
        with mock.patch.object(sequencer_verify, "Disc", lambda image: image), \
                mock.patch.object(sequencer_verify.records, "archives",
                                  lambda discs, game: {short: Archive(held) for short, held in files.items()}), \
                mock.patch.object(sequencer_verify.sound, "levels", lambda data, shorts: levels), \
                mock.patch.object(sequencer_verify.sound, "sequences", lambda data, row: (0, NAMES)):
            return sequencer_verify.held("one.bin", "AO", b"")

    def bsq(self, *held):
        return b"".join(struct.pack("<IHHII", 16 + len(body), 0, 0, struct.unpack("<I", b"Seq ")[0], sound.seq_hash(name))
                        + body for name, body in held)

    def test_a_disc_holds_the_sequences_of_the_files_its_own_archives_hold_by_name(self):
        self.assertEqual(self.held({"R1": {"R1SEQ.BSQ": self.bsq(("OHM.SEQ", b"pQES1"))},
                                    "R2": {"R2SEQ.BSQ": self.bsq(("OHM.SEQ", b"pQES1"), ("GUN.SEQ", b"pQES2"))},
                                    "R3": {"R3.VH": b""}}), {"OHM": b"pQES1", "GUN": b"pQES2"})

    def test_a_sequence_whose_bytes_differ_between_two_files_is_refused(self):
        with self.assertRaisesRegex(Differs, "GUN.SEQ is not the same bytes in every sequence file that holds it"):
            self.held({"R1": {"R1SEQ.BSQ": self.bsq(("GUN.SEQ", b"pQES1"))},
                       "R2": {"R2SEQ.BSQ": self.bsq(("GUN.SEQ", b"pQES2"))}})


class Records(unittest.TestCase):
    def console(self, game):
        console = object.__new__(sequencer_verify.Console)
        console.m, console.layout = Machine(), sequencer_verify.LAYOUTS[game]
        console.code = types.SimpleNamespace(score=0x80100000)
        console.m.w32(0x80100000 + 4 * 2, 0x80120000)
        return console

    def test_each_builds_record_keeps_each_field_apart_within_its_size(self):
        for game, layout in sequencer_verify.LAYOUTS.items():
            spans = sorted((off, off + {"w": 4, "h": 2, "hu": 2, "b": 1, "sb": 1, "b16": 16, "h16": 32}[how])
                           for off, how in layout.record.values())
            self.assertTrue(all(end <= start for (_, end), (start, _) in zip(spans, spans[1:])), game)
            self.assertTrue(spans[-1][1] <= layout.size, game)
            self.assertEqual(set(layout.record), set(sequencer_verify.model_state(Sequence(game, TWO))) | {"repeat"})

    def test_a_field_is_stood_and_read_back_where_each_build_keeps_it(self):
        for game in ("AO", "AE"):
            console = self.console(game)
            for field, value, want in (("countdown", 0xFFFFFFF0, -16), ("left", 0x90, 0x90), (("pan", 3), 20, 20),
                                       (("volume", 15), 0x8001, -0x7FFF), ("at", sequencer_verify.CHUNK + 40, 40),
                                       ("flags", 0x201, 0x201), ("played", 0xFF, -1 if game == "AE" else 255),
                                       ("repeat", 0xFE, -2 if game == "AE" else 254)):
                console.stand(2, field, value)
                name, channel = field if isinstance(field, tuple) else (field, None)
                read = console.state(2)[name]
                self.assertEqual(read if channel is None else read[channel], want, (game, field))

    def test_the_voices_are_heard_as_each_entry_is_handed_its_arguments(self):
        console = self.console("AO")
        console.heard, stack = [], {0x801FF010: 0x1C8, 0x801FF014: 0x2A5}
        m = types.SimpleNamespace(r=[0] * 4 + [0x31F05, 0x20003, 0x1C9, 0x1CA] + [0] * 21 + [0x801FF000],
                                  r32=stack.get)
        for entry in (console.key_on, console.key_off, console.bend, console.change, console.off):
            self.assertEqual(entry(m), 0)
        self.assertEqual(console.heard, [("key_on", 0x1F05, 3, 0xC9, 0xCA, 0xC8, 0xA5), ("key_off", 0x1F05, 3, 0xC9, 0xCA),
                                         ("bend", 0x1F05, 3, 0xC9, 0xCA), ("volume", 0x1F05, 3, 0xC9, 0xCA, 0xC8),
                                         ("off", 0x1F05)])
        with self.assertRaisesRegex(Differs, "the disc's code chains a sequence to another"):
            console.chained(m)

    def test_the_library_is_set_up_as_the_games_start_sets_it_up_at_either_rate(self):
        console, made = self.console("AE"), []
        console.code = types.SimpleNamespace(set_up=1, size=2, mode=3, video=4, area=0x8008A670)
        console.count, console.loaded = 24, bytes(console.m.mem)
        console.call = lambda routine, *args, stubs=None: made.append(
            (routine, args, {at: answer(None) for at, answer in stubs.items()}))
        for rate, video in ((sequencer.RATE, 0), (sequencer_verify.PAL, 1)):
            made.clear()
            console.fresh(rate)
            self.assertEqual(made, [(1, (24,), {}), (2, (0x8008A670, 16, 1), {}), (3, (0x1000,), {4: video})], rate)

    def test_a_sequence_s_repeat_count_is_left_out_where_its_open_sets_none(self):
        self.assertNotIn("repeat", sequencer_verify.model_state(Sequence("AO", TWO)))
        self.assertEqual(sequencer_verify.model_state(Sequence("AE", TWO))["repeat"], 1)


class Tool(unittest.TestCase):
    def run_tool(self, *argv, lie=None, chunks=None):
        out = io.StringIO()
        with mock.patch.object(sequencer_verify, "executable", lambda disc: ("SLUS_001.90", b"")), \
                mock.patch.object(sequencer_verify, "Disc", lambda image: image), \
                mock.patch.object(sequencer_verify, "console_for", lambda image, game: Double(game, lie)), \
                mock.patch.object(sequencer_verify, "held", lambda image, game, data: chunks or {"TWO": TWO}), \
                mock.patch.object(sequencer_verify, "ProcessPoolExecutor", lambda: contextlib.nullcontext(
                    types.SimpleNamespace(map=map))), \
                mock.patch.dict(sequencer_verify.os.environ, {"ODDWORLD_DISC_AO": ""}), \
                contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            sequencer_verify.main(["--game", "AO", *argv])
        return out.getvalue()

    def test_a_run_says_what_its_sequences_its_runs_by_hand_and_the_hash_came_to(self):
        said = self.run_tool("--disc", "one.bin").splitlines()
        self.assertEqual(said[0], "SLUS_001.90: 1 of its 1 sequences agree in every call to the voices and every "
                                  "field of the record over 5 runs and 269 blanks: 51 calls, 20 notes keyed, 18 keyed "
                                  "off, 13 sequences' voices keyed off, 2 stops and 3 plays again, in 0 instructions")
        self.assertRegex(said[1], r"^SLUS_001.90, by hand: 37 runs over 25 chunks made up agree in every call to "
                                  r"the voices .* over 37 runs .*, the model refusing 2 at the open as the disc's open "
                                  r"answers and 3 as they play$")
        self.assertEqual(said[2], "SLUS_001.90: the loader's hash is the model's for 2 of the table's 2 names and 7 of "
                                  "7 made up")

    def test_a_run_narrows_to_the_sequences_named(self):
        said = self.run_tool("--disc", "one.bin", "--sequence", "GUN", chunks={"TWO": TWO, "GUN": TWO})
        self.assertIn("1 of its 1 sequences", said)

    def test_a_run_that_differs_or_has_no_disc_ends_on_why(self):
        with self.assertRaises(SystemExit) as raised:
            self.run_tool("--disc", "one.bin", lie="hash")
        self.assertEqual(raised.exception.code, "2 runs differ from the model or would not run")
        with self.assertRaises(SystemExit) as raised:
            self.run_tool("--disc", "one.bin", lie="flags")
        self.assertEqual(raised.exception.code, "41 runs differ from the model or would not run")
        with self.assertRaises(SystemExit) as raised:
            self.run_tool()
        self.assertEqual(raised.exception.code, 2)


if __name__ == "__main__":
    unittest.main()
