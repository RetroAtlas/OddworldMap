"""The census of the calls for a sound effect, over a game made up, and the
committed tables: stdlib only, no disc."""

import collections
import contextlib
import io
import json
import re
import struct
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

import linked  # noqa: E402
import sound_calls  # noqa: E402
from oddmap import flow, objects, sound, soundcalls  # noqa: E402
from oddmap.exe import Image  # noqa: E402
from oddmap.games import GAMES, game_setup  # noqa: E402
from oddmap.objects import Linked, Unit  # noqa: E402
from oddmap.paths import HERE, SITE  # noqa: E402
from oddmap.soundcalls import CALLS, HANDED, PLAYERS, SEQUENCED, Census  # noqa: E402
from linked import A0, A1, LOAD, OVERLAYS, V0, ZERO, routine  # noqa: E402
from synthetic import jal, ori  # noqa: E402

ROLL, PLAY = 0x80020000, 0x80030000


def census(handing=None, files=None, **shape):
    """a census of the game made up, with the classes `handing` names and
    the sequence files `files` gives"""
    executables, blobs, load, found = linked.game(**shape)
    return Census(Linked("AO", executables, blobs, load), handing or {}, files), found


def told(table):
    """a table with each routine's name for the order the routines come in"""
    names = {}
    return {**table, "calls": [{**row, "function": names.setdefault(row["function"], len(names))}
                               for row in table["calls"]]}


class Routines(unittest.TestCase):
    def found(self, **shape):
        text, want = linked.executable(**shape)
        head = bytearray(0x800)
        struct.pack_into("<I", head, 0x18, LOAD)
        data = bytes(head) + text
        exe = Unit("EXE", Image(data))
        return soundcalls.code(exe, linked.ROWS, linked.GAME["effect_row"], "AO",
                               sound.sequences(data, linked.GAME["sequence_row"])), want

    def test_the_routines_that_play_an_effect_or_a_sequence_are_found_by_their_shape(self):
        code, want = self.found()
        self.assertEqual((code.table, code.roll, code.cursor, code.dice),
                         (want["table"], want["roll"], want["cursor"], want["dice"]))
        self.assertEqual(code.routines, {
            want["plain"]: ("plain", ("effect", "volume", "object")),
            want["pitched"]: ("pitched", ("effect", "volume", "pitch", "object")),
            want["sided"]: ("sided", ("effect", "left", "right", "object")),
            want["camera"]: ("camera", ("effect", "volume", "direction")),
            want["mono"]: ("mono", ("row", "volume", "low", "high")),
            want["stereo"]: ("stereo", ("row", "left", "right", "low", "high")),
            want["note"]: ("note", ("block", "program", "note", "volume", "low", "high")),
            want["seq"]: ("seq", ("sequence", "repeat", "restart")),
            want["seqsides"]: ("seqsides", ("sequence", "repeat", "left", "right")),
            want["seqstop"]: ("seqstop", ("sequence",)),
            want["seqvolume"]: ("seqvolume", ("sequence", "left", "right"))})
        self.assertEqual((code.rows, code.width, code.sequences), (linked.ROWS, 20, ["OHM", "GUN", "WHISTLE1", "MYSTERY1"]))
        text, _want = linked.executable()
        self.assertEqual(soundcalls.sequenced(Unit("EXE", Image(text, LOAD)), want["sequences"]), soundcalls.Sequenced(
            want["loader"], want["kept"], want["seq"], want["seqsides"], want["seqstop"], want["seqvolume"]))

    def test_an_exoddus_call_ends_on_a_scale(self):
        self.assertEqual({name: handed[-1] for name, handed in CALLS["AE"].items()},
                         {"plain": "scale", "pitched": "scale", "sided": "scale", "camera": "scale"})
        self.assertEqual({name: handed[:-1] for name, handed in CALLS["AE"].items() if name != "camera"},
                         {name: handed[:-1] for name, handed in CALLS["AO"].items() if name != "camera"})
        self.assertEqual(CALLS["AE"]["camera"][:-1], CALLS["AO"]["camera"])

    def test_an_executable_of_another_shape_is_refused_by_the_part_that_is_off(self):
        for shape, refusal in [
            (dict(tables=0), "0 places hold the table of effects, expected one"),
            (dict(tables=2), "2 places hold the table of effects, expected one"),
            (dict(unpitched=False), "0 candidates for the plain call, the mono player's caller that hands it"),
            (dict(lone=1), "0 candidates for the mono player, the one two of the game's calls call alone"),
            (dict(lone=3), "0 candidates for the mono player"),
            (dict(camera=1), "0 candidates for the mono player"),
            (dict(camera=3), "the call by the camera does not call the two players and nothing else"),
            (dict(made=2), "the mono player makes 2 calls, not the three"),
            (dict(made=4), "the mono player makes 4 calls, not the three"),
            (dict(alike=False), "the mono player makes 3 calls, not the three the player at two sides makes"),
            (dict(rolling=False), "0 candidates for the roll of the dice, a player's call that makes none"),
            (dict(noted=False), "0 candidates for the player of a note with no row"),
            (dict(bare=True), "1 calls are made to a key-on with no row and no roll, which the census reads none"),
            (dict(dice=0), "0 candidates for the dice, the run of 256 bytes that holds every byte once"),
            (dict(dice=2), "2 candidates for the dice"),
            (dict(cursors=0), "0 candidates for the dice's cursor, the byte the roll loads by name"),
            (dict(cursors=2), "2 candidates for the dice's cursor"),
            (dict(loaders=0), "0 candidates for the loader of a level's sequences, the routine called with the "
                              "table's address"),
            (dict(loaders=2), "2 candidates for the loader of a level's sequences"),
            (dict(keeps=0), "0 candidates for the word the loader keeps the table at, where it stores its first"),
            (dict(keeps=2), "2 candidates for the word the loader keeps the table at"),
            (dict(players=1), "1 routines that load the table and make seven calls, the first and the third alike, "
                              "where the game's two players make the same seven"),
            (dict(players=3), "3 routines that load the table and make seven calls"),
            (dict(apart=True), "2 routines that load the table and make seven calls"),
            (dict(handing=0), "0 candidates for the player at two sides, the one that hands the change of volume "
                              "its fourth argument"),
            (dict(handing=2), "2 candidates for the player at two sides"),
            (dict(stops=0), "0 candidates for the game's stop of a sequence, the routine that loads the table and "
                            "makes the players' first two calls"),
            (dict(stops=2), "2 candidates for the game's stop of a sequence"),
            (dict(volumes=0), "0 candidates for the game's change of a sequence's volumes, the routine that loads "
                              "the table and makes the players' first and sixth calls"),
            (dict(volumes=2), "2 candidates for the game's change of a sequence's volumes"),
        ]:
            with self.assertRaises(RuntimeError, msg=shape) as raised:
                self.found(**shape)
            self.assertIn(refusal, str(raised.exception), shape)


class Orders(unittest.TestCase):
    def taken(self, *parts):
        """(the orders the dice are taken in ahead of each call of PLAY in a
        routine of these parts, by the call's place) with a call of ROLL an
        event named for the number its delay slot hands it"""
        words = routine(*parts)
        made = flow.run(Image(struct.pack(f"<{len(words)}I", *words), LOAD), LOAD, LOAD + 4 * len(words) - 8)
        events = {site: str(flow.argument(state, 0)[1]) for site, (target, state) in made.calls.items()
                  if target == ROLL}
        return {(site - LOAD) // 4: soundcalls.orders(made, events, site)
                for site, (target, _state) in made.calls.items() if target == PLAY}

    def rolled(self, n):
        return jal(ROLL), ori(A0, ZERO, n)

    def test_the_dice_ahead_of_a_call_are_in_the_order_the_code_takes_them(self):
        got = self.taken(*self.rolled(1), *self.rolled(2), jal(PLAY), ori(A1, ZERO, 0), *self.rolled(3),
                         jal(PLAY), ori(A1, ZERO, 0))
        self.assertEqual(got, {6: [("1", "2")], 10: [("1", "2", "3")]})

    def test_a_call_that_takes_none_has_the_one_order_of_none(self):
        self.assertEqual(self.taken(jal(PLAY), ori(A1, ZERO, 0), *self.rolled(1)), {2: [()]})

    def test_what_is_taken_in_a_calls_own_slot_is_ahead_of_it_and_what_comes_after_is_not(self):
        words = routine((A0, "call"), ori(V0, ZERO, 0), ori(V0, ZERO, 1), "call", jal(PLAY), ori(A1, ZERO, 0),
                        ori(V0, ZERO, 2))
        made = flow.run(Image(struct.pack(f"<{len(words)}I", *words), LOAD), LOAD, LOAD + 4 * len(words) - 8)
        site = LOAD + 20
        self.assertEqual(made.spans[site], LOAD + 40, "the call's block runs on to the routine's end")
        for events, want in [({site + 4: "slot"}, [("slot",)]), ({site + 8: "late"}, [()]), ({site: "own"}, [("own",)]),
                             ({LOAD + 16: "passed", LOAD + 8: "first", site + 4: "slot"},
                              [("first", "passed", "slot"), ("first", "slot")]),
                             ({LOAD: "entry", made.spans[LOAD]: "end"}, [("entry", "end")])]:
            self.assertEqual(soundcalls.orders(made, events, site), want, events)

    def test_two_paths_to_a_call_are_two_orders_and_one_where_they_take_the_same(self):
        got = self.taken((A0, "other"), ori(V0, ZERO, 0), *self.rolled(1), (ZERO, "call"), ori(V0, ZERO, 0),
                         "other", *self.rolled(2), *self.rolled(3), "call", jal(PLAY), ori(A1, ZERO, 0))
        self.assertEqual(got, {12: [("1",), ("2", "3")]})
        same = self.taken((A0, "other"), ori(V0, ZERO, 0), *self.rolled(1), (ZERO, "call"), ori(V0, ZERO, 0),
                          "other", *self.rolled(1), "call", jal(PLAY), ori(A1, ZERO, 0))
        self.assertEqual(same, {10: [("1",)]})

    def test_a_roll_that_may_be_passed_over_is_an_order_with_it_and_one_without(self):
        got = self.taken((A0, "past"), ori(V0, ZERO, 0), *self.rolled(1), "past", *self.rolled(2), jal(PLAY),
                         ori(A1, ZERO, 0))
        self.assertEqual(got, {8: [("1", "2"), ("2",)]})

    def test_a_loop_is_passed_through_once(self):
        got = self.taken("again", *self.rolled(1), jal(PLAY), ori(A1, ZERO, 0), *self.rolled(2), (A0, "again"),
                         ori(V0, ZERO, 0))
        self.assertEqual(got, {4: [("1",)]})

    def test_more_orders_than_the_census_keeps_are_none(self):
        def passed(count):
            parts = []
            for n in range(count):
                parts += [(A0, f"past{n}"), ori(V0, ZERO, 0), *self.rolled(n), f"past{n}"]
            return list(self.taken(*parts, jal(PLAY), ori(A1, ZERO, 0)).values())[0]
        self.assertEqual((soundcalls.ORDERS, len(passed(3))), (8, 8))
        self.assertIsNone(passed(4))
        self.assertIsNone(passed(6), "and stay none through whatever joins them")

    def test_a_call_no_path_reaches_is_refused(self):
        words = routine((ZERO, "out"), ori(V0, ZERO, 0), jal(PLAY), ori(A1, ZERO, 0))
        made = flow.run(Image(struct.pack(f"<{len(words)}I", *words), LOAD), LOAD, LOAD + 4 * len(words) - 8)
        with self.assertRaisesRegex(RuntimeError, "no path of the routine at 0x80010000 reaches 0x80010010"):
            soundcalls.orders(made, {}, LOAD + 16)


class Tables(unittest.TestCase):
    def test_the_census_of_a_game_whole(self):
        made, found = census(files={"OHM.SEQ": ["R1SEQ.BSQ", "S1SEQ.BSQ"], "WHISTLE1.SEQ": ["R1SEQ.BSQ"],
                                    "SLIGBOMB.SEQ": ["R1SEQ.BSQ"]})
        overlays = ["D1.OVL", "F1.OVL", "R1.OVL"]
        self.assertEqual(told(made.table()), {
            "effects": {"GreenTick": {"volume": 65, "pitch": [0, 0]}, "RedTick": {"volume": 65, "pitch": [0, 0]},
                        "Dove": {"volume": 70, "pitch": [0, 0]}, "PossessEffect#21": {"volume": 90, "pitch": [0, 0]},
                        "Leaf": {"volume": 50, "pitch": [-2, -2]}, "Bat1": {"volume": 20, "pitch": [-127, 127]},
                        "Bat2": {"volume": 20, "pitch": [-127, 127]}, "Alarm": {"volume": 70, "pitch": [-900, -900]},
                        "HintFly": {"volume": 50, "pitch": [-127, 127]}, "LeverPull": {"volume": 60, "pitch": [0, 0]}},
            "sequences": {"OHM": {"place": 0, "volume": 127, "files": ["R1SEQ.BSQ", "S1SEQ.BSQ"]},
                          "GUN": {"place": 1, "volume": 40, "files": []},
                          "WHISTLE1": {"place": 2, "volume": 90, "files": ["R1SEQ.BSQ"]}},
            "classes": {},
            "paths": {"D1": {"1": {"classes": "D1.OVL", "factories": "D1.OVL"}},
                      "F1": {"3": {"classes": "F1.OVL", "factories": "F1.OVL"}},
                      "R1": {"1": {"classes": "R1.OVL", "factories": "R1.OVL"},
                             "2": {"classes": "R1.OVL", "factories": "R1.OVL"}}},
            "builds": {"D1.OVL": ["Bat", "HintFly", "UXB"], "F1.OVL": ["Bat", "UXB"],
                       "R1.OVL": ["Bat", "HintFly", "UXB"]},
            "calls": [
                {"owners": ["Bat: under update"], "routine": "plain", "effect": ["Bat1", "Bat2"], "volume": [40, 90],
                 "object": 0, "function": 0, "at": 8, "linked": overlays},
                {"owners": ["HintFly: under update"], "routine": "plain", "effect": "HintFly",
                 "volume": "roll(18, 24)", "object": 0, "dice": [["roll(0, 100)", "roll(18, 24)"]], "function": 1,
                 "at": 52, "linked": ["D1.OVL", "R1.OVL"]},
                {"owners": ["HintFly: under update"], "routine": "pitched", "effect": "HintFly",
                 "volume": "roll(24, 30)", "pitch": [0, "computed"], "object": 0,
                 "dice": [["roll(0, 100)", "roll(24, 30)"]], "function": 1, "at": 116, "linked": ["D1.OVL", "R1.OVL"]},
                {"owners": ["UXB: slot 6"], "routine": "plain", "effect": "PossessEffect#21", "volume": 35,
                 "object": 0, "function": 2, "at": 16, "linked": ["EXE"]},
                {"owners": ["UXB: update"], "routine": "plain", "effect": ["GreenTick", "RedTick"], "volume": 35,
                 "object": 0, "function": 3, "at": 28, "linked": ["EXE"]},
                {"owners": [], "routine": "note", "block": 0, "program": 0, "note": 36, "volume": 90, "low": 32767,
                 "high": 0, "function": 4, "at": 32, "linked": ["EXE"], "unreached": True},
                {"owners": [], "routine": "stereo", "row": "LeverPull", "left": 80, "right": 90, "low": 32767,
                 "high": 400, "function": 4, "at": 64, "linked": ["EXE"], "unreached": True},
                {"owners": [], "routine": "mono", "row": "row(0, 5, 61, 118, 0, 0)", "volume": 0, "low": 32767,
                 "high": 32767, "function": 4, "at": 88, "linked": ["EXE"], "unreached": True},
                {"owners": [], "routine": "mono", "row": f"rows[{found['spoken']:#x}]", "volume": 0, "low": 0,
                 "high": 0, "function": 4, "at": 128, "linked": ["EXE"], "unreached": True},
                {"owners": [], "routine": "mono", "row": 0, "volume": 1, "low": 2, "high": 3, "function": 4,
                 "at": 148, "linked": ["EXE"], "unreached": True},
                {"owners": [], "routine": "seqvolume", "sequence": "hu[arg0+0x26]", "left": 90, "right": 40,
                 "function": 5, "at": 16, "linked": ["EXE"], "unreached": True},
                {"owners": [], "routine": "seq", "sequence": "OHM", "repeat": 0, "restart": 1, "function": 5,
                 "at": 32, "linked": ["EXE"], "unreached": True},
                {"owners": [], "routine": "seqstop", "sequence": "OHM", "function": 5, "at": 44, "linked": ["EXE"], "unreached": True},
                {"owners": [], "routine": "seqsides", "sequence": ["GUN", "WHISTLE1"], "repeat": 1, "left": [95, 127],
                 "right": [65, 127], "joint": {"of": ["sequence", "left", "right"],
                                               "values": [["GUN", 95, 65], ["WHISTLE1", 127, 127]]},
                 "function": 5, "at": 84, "linked": ["EXE"], "unreached": True},
                {"owners": [], "routine": "seq", "sequence": 7, "repeat": 0, "restart": 0, "function": 5, "at": 100,
                 "linked": ["EXE"], "unreached": True},
                {"owners": [], "routine": "pitched", "effect": "Alarm", "volume": "byte", "pitch": 300, "object": 0,
                 "dice": [["byte"]], "function": 6, "at": 36, "linked": ["EXE"], "unreached": True},
                {"owners": [], "routine": "plain", "effect": "Dove", "volume": "s16(call@8)", "object": 0,
                 "function": 7, "at": 28, "linked": ["EXE"], "unreached": True},
                {"owners": [], "routine": "pitched", "effect": "Dove", "volume": "hu[overlay + arg1]", "pitch": 0,
                 "object": 0, "function": 8, "at": 28, "linked": overlays, "unreached": True},
                {"owners": [], "routine": "plain", "effect": "Dove", "volume": "h[overlay]", "object": 0,
                 "function": 8, "at": 48, "linked": overlays, "unreached": True},
                {"owners": [], "routine": "mono", "row": "row(0, 7, 62, 99, -2, 2)", "volume": 0, "low": 32767,
                 "high": 32767, "function": 8, "at": 72, "linked": overlays, "unreached": True},
                {"owners": [], "routine": "mono", "row": "row(0, 3, 59, 67, -1, 1)", "volume": 0, "low": 32767,
                 "high": 32767, "function": 8, "at": 96, "linked": overlays, "unreached": True},
                {"owners": [], "routine": "mono", "row": "rows[overlay]", "volume": 0, "low": 0, "high": 0,
                 "function": 8, "at": 128, "linked": overlays, "unreached": True},
                {"owners": [], "routine": "plain", "effect": "Leaf", "volume": 5, "object": 0, "dice": None,
                 "function": 9, "at": 80, "linked": ["EXE"], "unreached": True},
            ]})
        self.assertEqual(made.counted, {"EXE": 15, "R1.OVL": 8, "D1.OVL": 8, "F1.OVL": 6})

    def test_a_table_is_written_a_value_a_line_and_alike_twice(self):
        first, second = (soundcalls.written(census()[0].table()) for _ in range(2))
        self.assertEqual(first, second)
        self.assertEqual(first, json.dumps(json.loads(first), indent=1) + "\n")
        self.assertEqual(list(json.loads(first)), ["effects", "sequences", "classes", "paths", "builds", "calls"])
        self.assertEqual(list(json.loads(first)["calls"][1]),
                         ["owners", "routine", "effect", "volume", "object", "dice", "function", "at", "linked"])
        self.assertRegex(json.loads(first)["calls"][0]["function"], "^[0-9a-f]{12}$")

    def test_what_a_routines_callers_hand_it_is_followed_two_calls_up_and_no_further(self):
        def first(**shape):
            lain = {"R1.OVL": shape, "D1.OVL": {"pad": 5}, "F1.OVL": {"flies": False}}
            row = told(census(overlays=lain)[0].table())["calls"][0]
            self.assertEqual((row["owners"], row["linked"]), (["Bat: under update"], ["D1.OVL", "F1.OVL", "R1.OVL"]))
            return row["effect"], row["volume"]
        self.assertEqual(first(shrill=True),
                         (["Bat1", "Bat2", "arg0"], [40, 90, 300, "arg1", "roll(100, 120)", "s16(arg1)"]))
        self.assertEqual(first(far=True), (["Bat1", "Bat2", "arg0"], [40, 55, 90, "arg1"]))
        made, found = census(overlays={"R1.OVL": {"shrill": True}, "D1.OVL": {"pad": 5}, "F1.OVL": {"flies": False}})
        unit = made.linked.units["R1.OVL"]
        cry = [entry for entry, _site in unit.callers[found["plain"]] if len(unit.calls[entry]) == 1][0]
        rolled = ("roll", 100, 120)
        near = {flow.lit(40), flow.lit(300), ("arg", 1), ("cut", "s16", rolled), ("cut", "s16", ("arg", 1))}
        self.assertEqual(made._handed("R1.OVL", cry, 1), ("one", frozenset(near | {flow.lit(90)})))
        self.assertEqual(made._handed("R1.OVL", cry, 1, deep=1), ("one", frozenset(near)))
        self.assertEqual(made._handed("R1.OVL", cry, 3), ("arg", 3), "an argument its callers leave alone is its own")
        self.assertEqual(made._handed("EXE", found["dead"], 0), ("arg", 0), "as is one of a routine nothing calls")
        self.assertEqual(made.followed("R1.OVL", cry, ("cut", "u8", ("arg", 1))), ("one", frozenset({
            flow.lit(40), flow.lit(90), flow.lit(44), ("cut", "u8", ("arg", 1)), ("cut", "u8", ("cut", "s16", rolled)),
            ("cut", "u8", ("cut", "s16", ("arg", 1)))})))
        self.assertEqual(made.followed("R1.OVL", cry, ("load", "h", ("arg", 1), 4)), ("load", "h", ("arg", 1), 4))
        self.assertEqual(made.followed("R1.OVL", cry, flow.join(flow.lit(7), ("arg", 3))),
                         flow.join(flow.lit(7), ("arg", 3)))

    def test_a_call_after_one_that_takes_the_dice_beneath_it_has_dice_the_census_cannot_tell(self):
        made, found = census(beneath=True)
        exe = made.linked.units["EXE"]

        def dice(name, call=0):
            site = [site for site, target in exe.calls[found[name]] if target == found["plain"]][call]
            return made.row("EXE", found[name], site, found["plain"]).get("dice", [])
        self.assertEqual([dice("under"), dice("aside")], [None, None],
                         "the roll two calls down, and a byte read by a call on one way of two")
        self.assertEqual([dice("after"), dice("twice"), dice("twice", 1)], [[], [], []],
                         "the dice taken after the call, and none by another call for an effect")
        taking = {name for name, at in found.items() if ("EXE", at) in made.dicing}
        self.assertEqual(taking, {"dicer", "deeper", "reader", "under", "aside", "after", "gamble", "dead"})
        fly = made.linked.units["R1.OVL"]
        ticks = {entry for entry, _site in fly.callers[found["roll"]]}
        self.assertEqual({entry for name, entry in made.dicing if name == "R1.OVL"},
                         ticks | {entry for tick in ticks for entry, _site in fly.callers[tick]},
                         "the flies' tick, which calls the executable's roll, and the update that calls it")

    def test_a_routine_belongs_to_the_objects_whose_routines_lead_to_it_by_the_fewest_steps(self):
        made, found = census()
        self.assertEqual(made.owners("EXE", found["update"]), ["UXB: update"])
        self.assertEqual(made.owners("EXE", found["slapped"]), ["UXB: slot 6"])
        self.assertEqual(made.owners("EXE", found["built"]), ["UXB: constructor"])
        self.assertEqual(made.owners("EXE", found["undone"]), ["UXB: destructor"],
                         "a destructor stores its object's table and makes none")
        self.assertEqual(made.owners("EXE", found["undo"]), ["UXB: under destructor"], "nor does what it calls")
        self.assertEqual(made.owners("EXE", found["dead"]), [])
        near = ["UXB: under slot 6", "UXB: under update"]
        self.assertEqual(made.owners("EXE", found["plain"]), near, "and not to the overlays' objects, a call further")
        self.assertEqual(made.owners("EXE", found["mono"]), near)
        self.assertEqual(made.owners("EXE", found["pit"]), near, "four steps under an object's own")
        self.assertEqual(made.owners("EXE", found["abyss"]), [], "and to none a step further")
        self.assertEqual(made.owners("EXE", found["pitched"]), ["HintFly: under update"],
                         "a routine of the executable's belongs to an overlay's object that leads to it")
        unit = made.linked.units["R1.OVL"]
        squeak, shriek = objects.members(unit).popitem()[1][1:]
        self.assertEqual((made.owners("R1.OVL", squeak), made.owners("R1.OVL", shriek)),
                         (["Bat: under update"], ["Bat: under render"]),
                         "a table of an object's own routines is its namer's from where it is named")
        with mock.patch.object(soundcalls, "NEAR", 1):
            self.assertEqual(made.owners("EXE", found["plain"]), near)
            self.assertEqual(made.owners("EXE", found["mono"]), [], "past the steps the census follows")
            self.assertEqual(made.owners("EXE", found["pitched"]), [])

    def test_a_routine_no_code_names_is_reached_by_none_and_its_calls_marked_so(self):
        made, found = census()
        self.assertFalse(made.reached("EXE", found["dead"]), "nothing calls it, builds its address or holds it")
        self.assertTrue(made.reached("EXE", found["abyss"]), "a call leads to it, though from past the census's steps")
        self.assertTrue(made.reached("EXE", found["update"]), "its table of virtual functions holds its address")
        with mock.patch.object(made, "_before", return_value=set()):
            self.assertTrue(made.reached("EXE", found["update"]), "a word holds its address, which no step is")
        unit = made.linked.exe
        with mock.patch.object(made, "_before", return_value=set()), \
                mock.patch.object(unit.img, "words_equal", return_value=[]), \
                mock.patch.object(unit, "builders", side_effect=lambda routine: {0} if routine == found["dead"] else set()):
            self.assertTrue(made.reached("EXE", found["dead"]), "a routine that builds its address names it")
        calls = made.table()["calls"]
        self.assertTrue(all(not row["owners"] for row in calls if row.get("unreached")), "an object's own is reached")
        self.assertIn(made.linked.exe.shape(found["dead"]), {row["function"] for row in calls if row.get("unreached")})

    def test_a_sounds_numbers_that_load_a_field_of_its_object_are_given_as_its_constructors_make_it_too(self):
        made, _found = census(overlays={"R1.OVL": {"balls": True}, "D1.OVL": {"pad": 5, "balls": True},
                                        "F1.OVL": {"flies": False}})
        (row,) = [row for row in made.table()["calls"] if row.get("effect") == "ZBall"]
        self.assertEqual({what: row[what] for what in ("owners", "volume", "pitch", "constructed", "linked")},
                         {"owners": ["ZBall: under update"], "volume": 50, "pitch": "h[arg0+0xe2]",
                          "constructed": {"pitch": [-800, -400]}, "linked": ["D1.OVL", "R1.OVL"]})
        self.assertEqual(list(row), ["owners", "routine", "effect", "volume", "pitch", "object", "constructed",
                                     "function", "at", "linked"])
        made, _found = census(overlays={"R1.OVL": {"balls": "hut"}, "D1.OVL": {"pad": 5}, "F1.OVL": {"flies": False}})
        (row,) = [row for row in made.table()["calls"] if row.get("effect") == "ZBall"]
        self.assertEqual(row["constructed"], {"pitch": [5, 7]}, "a field of the caller's object, as it is made")
        made, _found = census(overlays={"R1.OVL": {"balls": "relay"}, "D1.OVL": {"pad": 5}, "F1.OVL": {"flies": False}})
        (row,) = [row for row in made.table()["calls"] if row.get("effect") == "ZBall"]
        self.assertEqual((row["pitch"], "constructed" in row), ("arg2", False),
                         "a field its caller loads of its own object, which the row leaves as the argument")
        for overlays, why in (({"R1.OVL": {"balls": "any"}}, "a constructor that stores what is no number"),
                              ({"R1.OVL": {"balls": "stray"}}, "a routine handed what is no object's"),
                              ({"R1.OVL": {"balls": True}, "D1.OVL": {"pad": 5, "balls": "any"}},
                               "an overlay where it is not known so")):
            made, _found = census(overlays={"D1.OVL": {"pad": 5}, "F1.OVL": {"flies": False}, **overlays})
            (row,) = [row for row in made.table()["calls"] if row.get("effect") == "ZBall"]
            self.assertNotIn("constructed", row, why)

    def test_an_object_is_made_by_its_constructors_that_something_calls_and_its_numbers_with_it(self):
        def made(balls):
            return census(overlays={"R1.OVL": {"balls": balls}, "D1.OVL": {"pad": 5}, "F1.OVL": {"flies": False}})[0]
        ball = made(True)
        self.assertEqual(ball.made("ZBall")[0xE2, 2], flow.join(flow.lit(-800), flow.lit(-400)))
        self.assertIsNone(made("any").made("ZBall")[0xE2, 2])
        unit = ball.linked.units["R1.OVL"]
        swing = next(entry for entry in unit.calls if ball.owners("R1.OVL", entry) == ["ZBall: under update"])
        field = ("load", "h", ("arg", 0), 0xE2)
        self.assertEqual(ball.constructed("R1.OVL", swing, field), flow.join(flow.lit(-800), flow.lit(-400)))
        self.assertIsNone(ball.constructed("R1.OVL", swing, flow.op("+", field, ("arg", 1))), "what is not numbers")
        self.assertIsNone(ball.constructed("R1.OVL", swing, ("arg", 1)), "what loads no field")
        idle = [at for at, held in ball.own.items() if ("ZBall", "constructor") in held and not ball._callers(*at)]
        self.assertEqual([ball.handed(*at) for at in idle], [set()], "a constructor nothing calls makes nothing")
        with mock.patch.object(ball, "made", return_value={(0xE2, 2): flow.lit(5), (0xE0, 4): flow.lit(0)}):
            self.assertIsNone(ball.as_made("R1.OVL", swing, "h", 0xE2), "a store over the field")
        with mock.patch.object(ball, "made", return_value={(0xE2, 2): flow.lit(5), (0xE4, 2): flow.lit(0)}):
            self.assertEqual(ball.as_made("R1.OVL", swing, "h", 0xE2), flow.lit(5))

    def test_a_routine_is_called_by_name_in_its_unit_and_every_unit_loaded_above_it(self):
        executables, blobs, load, _small, found = linked.exoddus()
        census = Census.__new__(Census)
        census.linked = Linked("AE", executables, blobs, load)
        self.assertEqual(census._callers("MI.OVL", found["built"]), {("L1.OVL", found["mine"])})
        self.assertEqual({name for name, _entry in census._callers("MI.OVL", found["opened"])}, {"L1.OVL"})
        self.assertEqual(census._callers("L1.OVL", found["built"]), set(), "and not where the routine is not")

    def test_a_routine_is_handed_the_objects_whose_routines_lead_to_it(self):
        def balled(balls):
            return census(overlays={"R1.OVL": {"balls": balls}, "D1.OVL": {"pad": 5}, "F1.OVL": {"flies": False}})
        made, found = balled(True)
        unit = made.linked.units["R1.OVL"]
        swing = next(entry for entry, calls in unit.calls.items() if any(target == found["pitched"] for _site, target
                                                                         in calls) and made.owners("R1.OVL", entry)
                     == ["ZBall: under update"])
        self.assertEqual(made.handed("R1.OVL", swing), {"ZBall"})
        self.assertEqual(made.handed("EXE", found["update"]), {"UXB"})
        squeak = objects.members(made.linked.units["R1.OVL"]).popitem()[1][1]
        self.assertEqual(made.handed("R1.OVL", squeak), {"Bat"}, "through the table of its own it lies in")
        self.assertEqual(made.handed("EXE", found["dead"]), set(), "nothing leads to it")
        self.assertIsNone(made.handed("EXE", found["plain"]), "its callers hand it what is no object")
        self.assertIsNone(balled("stray")[0].handed("R1.OVL", swing))
        with mock.patch.object(soundcalls, "NEAR", 0):
            self.assertEqual(balled(True)[0].handed("R1.OVL", swing), {"ZBall"}, "past the steps owners take")

    def test_a_value_is_said_as_the_table_holds_it(self):
        made, found = census()
        unit = made.linked.units["R1.OVL"]
        cry = [entry for entry, _site in unit.callers[found["plain"]] if len(unit.calls[entry]) == 1][0]
        named, _rolls = made.reader("R1.OVL", cry)
        table, rows = found["table"], len(linked.ROWS)
        for value, what, want in [
            (flow.lit(35), "volume", 35), (flow.lit(-127), "pitch", -127), (flow.lit(0x10000), "scale", 65536),
            (flow.lit(0x80012345), "volume", "0x80012345"), (flow.lit(OVERLAYS + 8), "volume", "overlay"),
            (flow.lit(0x100 | 60), "effect", "HintFly"), (flow.lit(21), "effect", "PossessEffect#21"),
            (flow.lit(rows - 1), "effect", "SligBleh"), (flow.lit(rows), "effect", rows),
            (flow.lit(0), "effect", "Unknown"), (flow.lit(2), "sequence", "WHISTLE1"),
            (flow.lit(0x10001), "sequence", "GUN"), (flow.lit(4), "sequence", 4),
            (flow.join(flow.lit(0), flow.lit(0xFFFF)), "sequence", [65535, "OHM"]),
            (flow.lit(table), "row", "Unknown"), (flow.lit(table + 20 * (rows - 1)), "row", "SligBleh"),
            (flow.lit(table + 20 * rows), "row", "row(0, 0, 0, 0, 0, 263)"),
            (flow.lit(table + 4), "row", "row(0, 36, 75, 0, 0, 0)"), (flow.lit(0), "row", 0),
            (flow.join(flow.lit(90), flow.lit(60)), "volume", [60, 90]),
            (flow.join(flow.join(flow.lit(90), ("arg", 1)), flow.TOP), "volume", [90, "arg1", "computed"]),
            (flow.join(flow.TOP, flow.MANY), "volume", "computed"),
            (flow.op("+", flow.lit(table + 40), flow.op("<<", ("arg", 1), flow.lit(2))), "row",
             f"rows[{table + 40:#x}]"),
            (flow.op("+", flow.lit(OVERLAYS + 8), ("arg", 1)), "row", "rows[overlay]"),
            (flow.op("+", flow.lit(table), flow.op("+", flow.lit(table + 20), ("arg", 1))), "row",
             f"({table:#x} + ({table + 20:#x} + arg1))"),
            (flow.op("+", flow.lit(table), ("arg", 1)), "volume", f"({table:#x} + arg1)"),
            (("at", "h", OVERLAYS + 8), "volume", "h[overlay]"), (("at", "h", found["cursor"]), "volume",
                                                                 f"h[{found['cursor']:#x}]"),
            (("tab", "bu", OVERLAYS + 8, ("arg", 1)), "volume", "bu[overlay + arg1]"),
            (("tab", "bu", found["dice"], ("at", "bu", found["cursor"])), "volume", "byte"),
            (("tab", "bu", found["dice"], flow.cut("u8", flow.op("+", ("at", "bu", found["cursor"]), flow.lit(1)))),
             "volume", "byte"),
            (("tab", "bu", found["dice"], ("load", "bu", ("arg", 0), 0x104)), "volume",
             f"bu[{found['dice']:#x} + bu[arg0+0x104]]"),
            (("tab", "hu", found["dice"], ("at", "bu", found["cursor"])), "volume",
             f"hu[{found['dice']:#x} + bu[{found['cursor']:#x}]]"),
            (("ret", cry + 32), "volume", "call@32"),
        ]:
            self.assertEqual(made.said("R1.OVL", value, named, what), want, (value, what))

    def test_a_cut_of_a_roll_that_lies_within_it_is_the_roll(self):
        made, found = census()
        named, _rolls = made.reader("EXE", found["dead"])
        for cut, low, high, whole in [
            ("s16", 18, 24, True), ("u8", 41, 42, True), ("s8", -128, 127, True), ("s8", -128, 128, False),
            ("s8", -129, 0, False), ("u8", 0, 255, True), ("u8", -1, 5, False), ("u8", 0, 256, False),
            ("u16", 0, 255, True), ("u16", 0, 256, False), ("u16", 256, 511, True), ("s16", 300, 700, True),
            ("s16", -16384, 16383, False), ("s16", -32768, -32514, True), ("s16", 32513, 32767, True),
            ("s16", 32512, 32768, False), ("s16", -32769, -32768, False), ("s16", 100, 355, True),
            ("s16", 100, 356, True), ("s16", -32668, -32412, False), ("s16", 24, 18, True), ("s8", 0, 128, False),
            ("u8", 2, 256, False), ("s16", 32600, 32768, False), ("u16", 65500, 65536, False),
        ]:
            self.assertEqual(named(("cut", cut, ("roll", low, high))),
                             f"roll({low}, {high})" if whole else None, (cut, low, high))
        unit = made.linked.units["R1.OVL"]
        tick = [entry for entry, _site in unit.callers[found["pitched"]] if len(unit.calls[entry]) > 4][0]
        named, rolls = made.reader("R1.OVL", tick)
        self.assertEqual(sorted(rolls.values()), ["roll(0, 100)", "roll(0, 100)", "roll(18, 24)", "roll(24, 30)"])
        first = min(rolls)
        self.assertEqual(named(("cut", "u8", ("ret", first))), "roll(0, 100)")
        self.assertEqual(named(("cut", "s8", ("ret", first))), "roll(0, 100)")
        self.assertIsNone(named(("cut", "s8", ("ret", first + 4))), "a cut of what another call returned stays")
        self.assertEqual(flow.text(("cut", "s8", ("ret", first + 4)), named), f"s8(call@{first + 4 - tick})")
        self.assertIsNone(named(("cut", "s8", ("arg", 1))))
        self.assertIsNone(named(flow.lit(5)))
        shrill, found = census(overlays={"R1.OVL": {"shrill": True}, "D1.OVL": {"pad": 5}, "F1.OVL": {"flies": False}})
        unit, cuts = shrill.linked.units["R1.OVL"], {}
        for entry, site in unit.callers[found["roll"]]:
            named, rolls = shrill.reader("R1.OVL", entry)
            cuts[rolls[site]] = named(("cut", "s16", ("ret", site)))
        self.assertEqual(cuts, {"roll(0, 100)": "roll(0, 100)", "roll(18, 24)": "roll(18, 24)",
                                "roll(24, 30)": "roll(24, 30)", "roll(100, 120)": "roll(100, 120)",
                                "roll(100, computed)": None, "roll(computed, 120)": None},
                         "a roll between ends the code does not say is not known to lie within a cut")

    def test_where_the_calls_of_an_object_or_an_effect_lie(self):
        made, found = census()
        made.table()
        fly = {(row["routine"], tuple(places)) for row, places in made.where(["HintFly"])}
        tick = {name: entry for name, entry in [(name, entry) for name, entry, _site in
                                                next(made.where(["HintFly"]))[1]]}
        self.assertEqual(fly, {("plain", (("D1.OVL", tick["D1.OVL"], tick["D1.OVL"] + 52),
                                          ("R1.OVL", tick["R1.OVL"], tick["R1.OVL"] + 52))),
                               ("pitched", (("D1.OVL", tick["D1.OVL"], tick["D1.OVL"] + 116),
                                            ("R1.OVL", tick["R1.OVL"], tick["R1.OVL"] + 116)))})
        self.assertEqual(tick["D1.OVL"] - tick["R1.OVL"], 20)
        self.assertEqual([(row["routine"], places) for row, places in made.where(["Alarm", "LeverPull"])],
                         [("stereo", [("EXE", found["menu"], found["menu"] + 64)]),
                          ("pitched", [("EXE", found["dead"], found["dead"] + 36)])])
        self.assertEqual(list(made.where(["Slig"])), [])

    def test_where_finds_the_calls_that_name_a_sequence(self):
        made, found = census()
        made.table()
        self.assertEqual([(row["routine"], places) for row, places in made.where(["OHM"])],
                         [("seq", [("EXE", found["sung"], found["sung"] + 32)]),
                          ("seqstop", [("EXE", found["sung"], found["sung"] + 44)])])

    def test_the_rows_of_a_call_in_the_units_that_link_it_are_one(self):
        base = {"routine": "plain", "function": "0123456789ab", "at": 8}
        self.assertEqual(soundcalls._one([
            ("R1.OVL", {"owners": ["Bat: update"], **base, "effect": "Bat1", "volume": [40, "arg1"], "dice": [("a",)]}),
            ("D1.OVL", {"owners": [], **base, "effect": "Bat1", "volume": 90, "dice": [("b", "c"), ("a",)]}),
            ("F1.OVL", {"owners": ["Bat: update", "Slog: under update"], **base, "effect": ["Bat2", 7], "volume": 40,
                        "dice": [("a",)]}),
        ]), {"owners": ["Bat: update", "Slog: under update"], **base, "effect": [7, "Bat1", "Bat2"],
             "volume": [40, 90, "arg1"], "dice": [["a"], ["b", "c"]], "linked": ["D1.OVL", "F1.OVL", "R1.OVL"]})
        many = soundcalls._one([("EXE", {"owners": [], **base, "dice": None}), ("EXE", {"owners": [], **base,
                                                                                    "dice": [("a",)]})])
        self.assertEqual((many["dice"], many["linked"]), (None, ["EXE"]))
        made = soundcalls._one([
            ("R1.OVL", {"owners": [], **base, "volume": "h[arg0+0x10]", "pitch": "h[arg0+0x12]",
                        "constructed": {"volume": [40, 80], "pitch": -800}}),
            ("D1.OVL", {"owners": [], **base, "volume": "h[arg0+0x10]", "pitch": "h[arg0+0x12]",
                        "constructed": {"volume": 50}}),
        ])
        self.assertEqual(made["constructed"], {"volume": [40, 50, 80]}, "what every unit gives as made")
        paired = {"owners": [], **base, "effect": ["Bat1", "Bat2"], "volume": [40, 90, "rows[0x80012345]"]}
        joint = soundcalls._one([
            ("R1.OVL", {**paired, "joint": {"of": ["effect", "volume"], "values": [["Bat2", 90], ["Bat1", 40]]}}),
            ("D1.OVL", {**paired, "joint": {"of": ["effect", "volume"], "values": [
                ["Bat1", "rows[0x80012345]"], ["Bat1", 90]]}}),
        ])
        self.assertEqual(joint["joint"], {"of": ["effect", "volume"], "values": [
            ["Bat1", 40], ["Bat1", 90], ["Bat1", "rows[0x80012345]"], ["Bat2", 90]]}, "each place's numbers first")
        for other in ({**paired}, {**paired, "joint": {"of": ["effect", "pitch"], "values": [["Bat1", 40]]}}):
            alone = soundcalls._one([("R1.OVL", {**paired, "joint": {"of": ["effect", "volume"], "values": [
                ["Bat1", 40]]}}), ("D1.OVL", other)])
            self.assertNotIn("joint", alone, "a unit that reads the arguments otherwise")
        under = [("R1.OVL", {"owners": [], **base, "under": [["state", "is", 2], ["kind", "not", 0]]}),
                 ("D1.OVL", {"owners": [], **base, "under": [["state", "is", 2]]})]
        self.assertEqual(soundcalls._one(under)["under"], [["state", "is", 2]], "what every unit's ways compare")
        self.assertNotIn("under", soundcalls._one([*under, ("F1.OVL", {"owners": [], **base})]))

    def test_a_call_every_way_to_which_compares_a_field_its_object_keeps_of_its_record_is_made_under_it(self):
        made, _found = census(recorded=True)
        self.assertEqual(made.recorded("UXB"), {(linked.KEPT, 2): "start_state"}, "the record's half by its name")
        (row,) = [row for row in made.table()["calls"] if row["owners"] == ["UXB: update"]]
        self.assertEqual(row["under"], [["start_state", "is", 2]])
        self.assertEqual(list(row)[-4:], ["under", "function", "at", "linked"])
        made, _found = census()
        (row,) = [row for row in made.table()["calls"] if row["owners"] == ["UXB: update"]]
        self.assertNotIn("under", row, "a call no comparison stands before")

    def test_what_each_way_to_a_call_hands_together_is_given_beside_what_the_pass_joins(self):
        made, found = census(paired=True)
        exe = made.linked.units["EXE"]
        rows = {key: next(row for row in made.table()["calls"] if row["function"] == exe.shape(found[key]))
                for key in ("paired", "looped", "loaded", "ended")}
        self.assertEqual(rows["paired"], {
            "owners": [], "routine": "pitched", "effect": ["GreenTick", "RedTick"], "volume": 50, "pitch": [700, 720],
            "object": 0, "joint": {"of": ["effect", "pitch"], "values": [["GreenTick", 720], ["RedTick", 700]]},
            "dice": [["roll(0, 9)"]], "function": exe.shape(found["paired"]), "at": 52, "linked": ["EXE"],
            "unreached": True})
        self.assertEqual(rows["looped"]["pitch"], [700, 720])
        self.assertNotIn("joint", rows["looped"], "a way back through a block the walk passed, which no way walks")
        self.assertEqual(rows["loaded"]["pitch"], [720, "h[arg3+0x12]"])
        self.assertNotIn("joint", rows["loaded"], "one argument of the two a number on one way alone")
        self.assertEqual(list(rows["paired"])[5:8], ["object", "joint", "dice"])
        self.assertEqual((rows["ended"]["row"], rows["ended"]["low"], rows["ended"]["high"], rows["ended"]["joint"]),
                         (["LeverPull", "RedTick"], [64, 32767], [64, 32767],
                          {"of": ["row", "low", "high"], "values": [["LeverPull", 64, 64], ["RedTick", 32767, 32767]]}),
                         "a player's row and its pitch ends")
        with mock.patch.object(soundcalls.flow, "ways", lambda *args: None):
            again = census(paired=True)[0]
            self.assertFalse(any("joint" in row for row in again.table()["calls"]), "ways past WAYS walks")

    def test_a_word_of_compiled_code(self):
        coded = {*range(16), 18, *range(32, 39), 40, 41, 42, 43, 46, 50, 58}
        for op in range(64):
            self.assertEqual(soundcalls._coded(op << 26 | 5 << 21 | 0x1234), op in coded, op)
        for op in (32, 35, 38, 40, 43, 46):
            self.assertFalse(soundcalls._coded(op << 26 | 0x0A5364), "a load or a store through the register of none")
        for word in (0, 0x27BDFFE8, 0x0C012D38, 0x8FBF0010, 0x3C048009, 50 << 26 | 0x1234, 0x34020063):
            self.assertTrue(soundcalls._coded(word), hex(word))
        self.assertFalse(soundcalls._coded(0x800A5364))


CLASSED = {short: HANDED["AO"][short] for short in ("voice", "slog")}
ALIKE = {"R1.OVL": {"classes": True}, "D1.OVL": {"classes": True}, "F1.OVL": {"flies": False}}


class Classes(unittest.TestCase):
    """the calls of a class's routine, over the game made up with Oddysee's
    voice table of the executable's and its Slog's in two overlays that link
    them at one address"""
    def made(self, handing=CLASSED, **shape):
        return census(handing, classes=True, overlays=ALIKE, **shape)

    def test_a_call_of_a_classs_routine_is_a_row_of_its_tables_short_name_and_the_tables_rows_beside_the_effects(self):
        made, found = self.made()
        table = made.table()
        self.assertEqual(list(table), ["effects", "sequences", "classes", "paths", "builds", "calls"])
        self.assertEqual(list(table["classes"]), list(CLASSED))
        self.assertEqual(table["classes"], {short: [{"volume": row.volume, "pitch": [row.pitch_min, row.pitch_max]}
                                                    for row in linked.KNOWN[short]] for short in CLASSED})
        bare = sorted(({key: held for key, held in row.items() if key != "function"} for row in table["calls"]
                       if row["routine"] in CLASSED), key=lambda row: row["routine"])
        self.assertEqual(bare, [
            {"owners": [], "routine": "slog", "object": "computed", "word": 2, "at": 16,
             "linked": ["D1.OVL", "R1.OVL"], "unreached": True},
            {"owners": [], "routine": "voice", "word": 3, "volume": 0, "pitch": 0, "object": 0, "at": 20,
             "linked": ["EXE"], "unreached": True}])
        (spoken,) = [row for row in table["calls"] if row["routine"] == "mono" and row["row"] == f"rows[{found['voiced']:#x}]"]
        self.assertEqual({what: spoken[what] for what in ("volume", "low", "high")}, {"volume": 0, "low": 0, "high": 0})

    def test_a_classs_routine_is_read_in_its_own_unit_and_the_units_above_it_alone(self):
        made, found = self.made()
        made.table()
        unit = made.linked.units["R1.OVL"]
        (slide,) = [entry for (name, entry), short in made.classes.items() if short == "slog" and name == "R1.OVL"]
        self.assertEqual(made.classes, {("EXE", found["speak"]): "voice", ("R1.OVL", slide): "slog",
                                        ("D1.OVL", slide): "slog"})
        (caller,) = [entry for entry, _site in unit.callers[slide]]
        self.assertEqual(made.places[unit.shape(caller), 16], [("D1.OVL", caller, caller + 16),
                                                                ("R1.OVL", caller, caller + 16)])
        self.assertEqual(made.places[made.linked.exe.shape(found["hail"]), 20],
                         [("EXE", found["hail"], found["hail"] + 20)])

    def test_a_classs_routine_reached_otherwise_than_by_a_call_is_refused(self):
        made, found = self.made(held="class")
        with self.assertRaisesRegex(RuntimeError, f"EXE reaches the routine of voice at {found['speak']:#x} otherwise "
                                                  "than by a call, which the census cannot read"):
            made.table()

    def test_a_classs_routine_indexing_its_table_by_another_argument_than_its_word_is_refused(self):
        with self.assertRaisesRegex(RuntimeError, "EXE: the routine at 0x[0-9a-f]+ indexes the table of voice by "
                                                  "argument 0, where the census reads its word as 1"):
            self.made({**CLASSED, "voice": ("volume", "word", "pitch", "object")})

    def test_a_word_a_menu_takes_from_a_table_by_its_switch_is_the_words_of_the_entries_its_case_takes(self):
        made, found = census(CLASSED, classes=True, overlays={**ALIKE, "F1.OVL": {"flies": False, "menu": True}})
        (said,) = [row for row in made.table()["calls"] if row["routine"] == "voice" and row["linked"] == ["F1.OVL"]]
        self.assertEqual({what: said[what] for what in ("word", "volume", "pitch", "object")},
                         {"word": [3, 7, 255], "volume": 0, "pitch": 0, "object": 0},
                         "the words of the entries whose speaker is the case's, -1 as the byte loaded reads it")
        unit = made.linked.units["F1.OVL"]
        (menu,) = [entry for entry, _site in unit.callers[found["speak"]]]
        site = [site for site, target in unit.calls[menu] if target == found["speak"]][0]
        held = unit.flow(menu).calls[site][1]
        self.assertIsNone(made.entries("F1.OVL", menu, site, flow.lit(3)), "a word of another shape")
        word = flow.argument(held, 0)
        self.assertEqual(made.entries("F1.OVL", menu, site, word), flow.join(flow.join(flow.lit(3), flow.lit(7)),
                                                                             flow.lit(255)))
        self.assertIsNone(made.entries("F1.OVL", menu, menu + 8, word), "a call in no case of the switch")
        self.assertIsNone(made.entries("F1.OVL", menu, site, (*word[:3], flow.lit(12))), "by a numeric index")
        other = flow.op("<<", ("load", "h", ("arg", 0), 0x24), flow.lit(2))
        self.assertIsNone(made.entries("F1.OVL", menu, site, (*word[:3], other)), "by an index no half is read by")
        made, _found = census(CLASSED, classes=True, overlays={**ALIKE, "F1.OVL": {"flies": False, "menu": "guarded"}})
        (said,) = [row for row in made.table()["calls"] if row["routine"] == "voice" and row["linked"] == ["F1.OVL"]]
        self.assertEqual(said["word"], 7, "the first entry, which an index of none leaves before, and -1 passed over")
        made, _found = census(CLASSED, classes=True, overlays={**ALIKE, "F1.OVL": {"flies": False, "menu": "tested"}})
        (said,) = [row for row in made.table()["calls"] if row["routine"] == "voice" and row["linked"] == ["F1.OVL"]]
        self.assertEqual(said["word"], 3, "the third entry left before by its index and the fourth by its word, the "
                                          "comparisons a way goes around or leads past either way and the field by "
                                          "another index passed over")
        made, _found = census(CLASSED, classes=True, overlays={**ALIKE, "F1.OVL": {"flies": False, "menu": "halves"}})
        (said,) = [row for row in made.table()["calls"] if row["routine"] == "voice" and row["linked"] == ["F1.OVL"]]
        self.assertRegex(said["word"], r"^bu\[overlay \+ ", "two halves of the entry read by its index, either the switch's")

    def test_a_word_a_classs_routine_is_handed_with_its_volume_by_each_way_is_read_with_it(self):
        made, found = self.made(paired=True)
        exe = made.linked.units["EXE"]
        (row,) = [row for row in made.table()["calls"] if row["function"] == exe.shape(found["told"])]
        self.assertEqual((row["word"], row["volume"], row["joint"]),
                         ([3, 5], [0, 9], {"of": ["word", "volume"], "values": [[3, 9], [5, 0]]}))

    def test_where_finds_the_calls_of_a_classs_routine(self):
        made, found = self.made()
        made.table()
        self.assertEqual([(row["routine"], places) for row, places in made.where(["voice"])],
                         [("voice", [("EXE", found["hail"], found["hail"] + 20)])])


class Refusals(unittest.TestCase):
    def test_a_routine_reached_otherwise_than_by_a_call_is_refused(self):
        for held in ("word", "built", "jumped"):
            with self.assertRaisesRegex(RuntimeError, "EXE reaches plain, a routine that plays an effect, otherwise "
                                                      "than by a call, which the census cannot read", msg=held):
                census(held=held)[0].table()

    def test_a_routine_that_holds_what_is_no_code_is_refused(self):
        made, _found = census(overlays={"R1.OVL": {"coded": False}, "D1.OVL": {}, "F1.OVL": {"flies": False}})
        with self.assertRaisesRegex(RuntimeError, "R1.OVL: the routine at 0x800a[0-9a-f]{4} holds a word that is no "
                                                  "instruction of compiled code, so where it begins is not known"):
            made.table()

    def test_a_call_no_path_of_its_routine_reaches_is_refused(self):
        made, _found = census(overlays={"R1.OVL": {}, "D1.OVL": {"reached": False}, "F1.OVL": {"flies": False}})
        with self.assertRaisesRegex(RuntimeError, "D1.OVL: no path of the routine at 0x800a[0-9a-f]{4} reaches its "
                                                  "call at 0x800a[0-9a-f]{4}"):
            made.table()

    def test_discs_whose_executables_differ_in_a_routine_that_sounds_are_refused(self):
        executables, blobs, load, found = linked.game()
        other, _blobs, _load, _found = linked.game(volume=36)
        refusal = f"the discs' executables differ in the routine at {found['update']:#x}, which calls for a sound"
        with self.assertRaisesRegex(RuntimeError, refusal):
            Census(Linked("AO", executables + other, blobs, load), {}).table()
        image = Image(executables[0])

        def ends(routine):
            return image.offset(found[routine]), image.offset(Unit("EXE", image).end(found[routine])) + 4

        def differing(at):
            changed = bytearray(executables[0])
            changed[at] ^= 1
            return Census(Linked("AO", executables + [bytes(changed)], blobs, load), {}).table()
        (first, last), (_begun, ended) = ends("update"), ends("echo")
        for at in (first, first + 3, last, last + 3):
            with self.assertRaisesRegex(RuntimeError, refusal, msg=at - first):
                differing(at)
        with self.assertRaisesRegex(RuntimeError, f"differ in the routine at {found['echo']:#x}"):
            differing(ended + 3)
        for at in (first - 1, ended + 4, image.offset(found["built"]) + 12, 0x18, len(executables[0]) - 1):
            self.assertEqual(differing(at), census()[0].table(), at - first)


FILES = {"OHM.SEQ": ["R1SEQ.BSQ"]}     # the sequence files the tool is answered with


class Tool(unittest.TestCase):
    def run_tool(self, *argv, made=None):
        out = io.StringIO()
        with mock.patch.object(sound_calls, "Disc", lambda image: image), \
                mock.patch.object(sound_calls.Linked, "read", lambda discs, key: made or census()[0].linked), \
                mock.patch.object(sound_calls, "held", lambda discs, linked: FILES), \
                mock.patch.dict(sound_calls.os.environ, {"ODDWORLD_DISC_AO": ""}), \
                mock.patch.dict(soundcalls.HANDED, {"AO": {}}), contextlib.redirect_stdout(out), \
                contextlib.redirect_stderr(out):
            sound_calls.main(["--game", "AO", *argv])
        return out.getvalue()

    def test_a_run_writes_the_games_table_and_says_what_it_counted(self):
        with tempfile.TemporaryDirectory() as tmp:
            said = self.run_tool("--disc", "one.bin", "--out", tmp)
            self.assertEqual([p.name for p in Path(tmp).iterdir()], ["sound_calls_ao.json"])
            self.assertEqual((Path(tmp) / "sound_calls_ao.json").read_text(),
                             soundcalls.written(census(files=FILES)[0].table()))
        self.assertEqual(said, "AO: 37 calls in 4 units, 23 told apart in 10 routines; 5 belong to an object\n")

    def test_the_files_each_sequence_lies_in_are_read_off_the_archives_of_the_levels(self):
        class Archive:
            files = ["R1SEQ.BSQ"]

            def read(self, name):
                return struct.pack("<IHHII", 18, 0, 0, struct.unpack("<I", b"Seq ")[0], 927) + b"pQ"
        levels = {1: sound.Level("R1", "RFSNDFX.VH", "RFSNDFX.VB", "R1SEQ.BSQ", 16)}
        with mock.patch.object(sound_calls.sound, "levels", lambda data, shorts: levels), \
                mock.patch.object(sound_calls.records, "archives", lambda discs, game: {"R1": Archive()}):
            self.assertEqual(sound_calls.held(["one.bin"], census()[0].linked), {"OHM.SEQ": ["R1SEQ.BSQ"]})

    def test_where_prints_each_place_a_call_lies_at_and_writes_nothing(self):
        with tempfile.TemporaryDirectory() as tmp:
            said = self.run_tool("--disc", "one.bin", "--out", tmp, "--where", "UXB", "Alarm")
            self.assertEqual(list(Path(tmp).iterdir()), [])
        found = census()[1]
        self.assertEqual(said.splitlines(), [
            "UXB: slot 6 plain PossessEffect#21 " + said.splitlines()[0].split()[-1],
            f"    EXE {found['slapped']:#x} {found['slapped'] + 16:#x}",
            "UXB: update plain ['GreenTick', 'RedTick'] " + said.splitlines()[2].split()[-1],
            f"    EXE {found['update']:#x} {found['update'] + 28:#x}",
            "no object pitched Alarm " + said.splitlines()[4].split()[-1],
            f"    EXE {found['dead']:#x} {found['dead'] + 36:#x}"])
        self.assertRegex(said.splitlines()[0], r" [0-9a-f]{12}\+16$")

    def test_a_run_with_no_disc_or_of_a_game_the_census_refuses_ends_on_why(self):
        with self.assertRaises(SystemExit) as raised:
            self.run_tool()
        self.assertEqual(raised.exception.code, 2)
        with self.assertRaises(SystemExit) as raised, tempfile.TemporaryDirectory() as tmp:
            self.run_tool("--disc", "one.bin", "--out", tmp, made=census(held="word")[0].linked)
        self.assertRegex(str(raised.exception.code), "^AO: EXE reaches plain, a routine that plays an effect")


class Committed(unittest.TestCase):
    """the tables as committed: their shape, and the effects they name to
    the cache of the decomp's rows"""
    COUNTED = {"AO": (692, 316, {"plain": 160, "pitched": 129, "camera": 27, "sided": 4, "mono": 7, "stereo": 5,
                                 "note": 1, "move": 91, "voice": 80, "elum": 23, "sligspeak": 22, "slog": 20,
                                 "scrab": 14, "sligmove": 12, "paramite": 11, "seq": 30, "seqsides": 28, "seqstop": 26,
                                 "seqvolume": 2}),
               "AE": (776, 379, {"plain": 179, "pitched": 161, "camera": 37, "sided": 4, "mono": 10, "stereo": 11,
                                 "note": 2, "move": 74, "voice": 51, "sligspeak": 29, "fleech": 25, "paramite": 24,
                                 "slog": 22, "scrab": 20, "sligmove": 19, "glukspeak": 12, "glukstep": 4, "seq": 23,
                                 "seqsides": 39, "seqstop": 28, "seqvolume": 2})}
    # the sequences some row names, and those of them no level's sequence file holds
    SEQUENCES = {"AO": (22, []), "AE": (20, ["ONCHAIN", "PANTING", "SLOSLEEP"])}
    LENGTHS = {"AO": {"move": 30, "voice": 19, "sligmove": 6, "sligspeak": 13, "slog": 20, "scrab": 9, "paramite": 9,
                      "elum": 12},
               "AE": {"move": 30, "voice": 29, "sligmove": 17, "sligspeak": 15, "slog": 19, "scrab": 9, "paramite": 10,
                      "fleech": 17, "glukstep": 3, "glukspeak": 12}}
    # the numbers a call's word is followed to past its class's table, each one its routine replaces on that branch
    PAST = {"AO": {}, "AE": {"ec4d432544ad@144": [232]}}
    # the rows of a class's table its disc leaves empty where the decomp has one
    EMPTIED = {"AO": {"voice": [1, 2]}, "AE": {}}
    JOINED = {"AO": 15, "AE": 11}       # the rows that give what their arguments hand together
    UNREACHED = {"AO": 5, "AE": 8}      # the rows in a routine no code names
    UNDER = {"AO": 4, "AE": 8}          # the rows made under a condition on their object's record

    def tables(self):
        for key in sorted(GAMES):
            text = (HERE / "data" / GAMES[key]["sound_calls_file"]).read_text()
            yield key, game_setup(key), text, json.loads(text)

    def test_a_table_is_as_a_run_writes_it(self):
        for key, _game, text, table in self.tables():
            self.assertEqual(text, soundcalls.written(table), key)
            self.assertEqual(list(table), ["effects", "sequences", "classes", "paths", "builds", "calls"], key)

    def test_a_row_is_its_routines_arguments_between_its_owners_and_where_it_lies(self):
        for key, _game, _text, table in self.tables():
            self.assertEqual(sum("joint" in row for row in table["calls"]), self.JOINED[key], key)
            self.assertEqual(sum("unreached" in row for row in table["calls"]), self.UNREACHED[key], key)
            self.assertEqual(sum("under" in row for row in table["calls"]), self.UNDER[key], key)
            handed = {**CALLS[key], **PLAYERS, **SEQUENCED, **HANDED[key]}
            for row in table["calls"]:
                where = f"{key} {row['function']}+{row['at']}"
                dice = ["dice"] if "dice" in row else []
                built = ["constructed"] if "constructed" in row else []
                joint = ["joint"] if "joint" in row else []
                under = ["under"] if "under" in row else []
                unreached = ["unreached"] if "unreached" in row else []
                self.assertEqual(list(row), ["owners", "routine", *handed[row["routine"]], *built, *joint, *under,
                                             *dice, "function", "at", "linked", *unreached], where)
                for field, how, number in row.get("under", []):
                    self.assertTrue(isinstance(field, str) and how in ("is", "not") and isinstance(number, int), where)
                if unreached:
                    self.assertEqual((row["owners"], row["unreached"]), ([], True), where)
                if joint:
                    of, ways = row["joint"]["of"], row["joint"]["values"]
                    self.assertEqual(list(row["joint"]), ["of", "values"], where)
                    self.assertTrue(len(of) > 1 and of == [what for what in soundcalls.JOINT if what in of], where)
                    self.assertEqual(ways, sorted(map(list, {tuple(way) for way in ways}), key=soundcalls._order),
                                     where)
                    for k, what in enumerate(of):
                        self.assertEqual(soundcalls._together([way[k] for way in ways], True), row[what],
                                         f"{where} {what}")
                for what, held in row.get("constructed", {}).items():
                    parts = held if isinstance(held, list) else [held]
                    self.assertIn(what, soundcalls.SAID, where)
                    self.assertTrue(parts and all(isinstance(part, int) for part in parts) and parts == sorted(set(
                        parts)) and (len(parts) > 1) == isinstance(held, list), f"{where} {what}")
                    self.assertNotEqual(held, row[what], f"{where} {what}")
                self.assertRegex(row["function"], "^[0-9a-f]{12}$", where)
                self.assertTrue(row["at"] > 0 and not row["at"] % 4, where)
                self.assertTrue(row["linked"] and row["linked"] == sorted(set(row["linked"])), where)
                self.assertEqual(row["owners"], sorted(set(row["owners"])), where)
                for owner in row["owners"]:
                    self.assertRegex(owner, r"^[A-Za-z0-9 ]+: (under )?(update|render|destructor|constructor|"
                                            r"screen change|stop audio|slot \d+)$", where)
                for what in handed[row["routine"]]:
                    parts = row[what] if isinstance(row[what], list) else [row[what]]
                    numbers = [part for part in parts if isinstance(part, int)]
                    words = [part for part in parts if isinstance(part, str)]
                    self.assertEqual(parts, sorted(set(numbers)) + sorted(set(words)), f"{where} {what}")
                    self.assertTrue(parts and (len(parts) > 1) == isinstance(row[what], list), f"{where} {what}")
                if dice and row["dice"] is not None:
                    self.assertTrue(row["dice"] and row["dice"] == sorted(row["dice"]) and row["dice"] != [[]], where)
                    self.assertTrue(all(isinstance(taken, str) and taken for order in row["dice"] for taken in order),
                                    where)

    def test_the_rows_are_in_order_and_each_call_is_one_row(self):
        for key, _game, _text, table in self.tables():
            rows, routines, counted = self.COUNTED[key]
            calls = table["calls"]
            self.assertEqual(calls, sorted(calls, key=lambda row: (row["owners"] or ["~"], row["function"],
                                                                   row["at"])), key)
            self.assertEqual(len({(row["function"], row["at"]) for row in calls}), len(calls), key)
            self.assertEqual((len(calls), len({row["function"] for row in calls})), (rows, routines), key)
            self.assertEqual(collections.Counter(row["routine"] for row in calls), counted, key)

    def test_every_effect_a_row_names_is_a_row_of_the_decomps_as_the_cache_has_it(self):
        for key, game, _text, table in self.tables():
            rows = sound.load_effects(key, game)["SoundEffect"]
            words = collections.Counter(row.name for row in rows)
            known = {row.name if words[row.name] == 1 else f"{row.name}#{place}":
                     {"volume": row.volume, "pitch": [row.pitch_min, row.pitch_max]} for place, row in enumerate(rows)}
            self.assertEqual(table["effects"], {word: known[word] for word in known if word in table["effects"]}, key)
            named = set()
            for row in table["calls"]:
                for what in ("effect", "row"):
                    parts = row.get(what, [])
                    named |= set(parts if isinstance(parts, list) else [parts]) & set(known)
            self.assertEqual(named, set(table["effects"]), key)

    def test_every_sequence_a_row_names_stands_with_its_volume_and_the_files_that_hold_it(self):
        for key, _game, _text, table in self.tables():
            count, unheld = self.SEQUENCES[key]
            named = {part for row in table["calls"] if "sequence" in row for part in (
                row["sequence"] if isinstance(row["sequence"], list) else [row["sequence"]])
                if isinstance(part, str) and re.fullmatch(r"[A-Z][A-Z0-9_]*", part)}
            self.assertEqual((set(table["sequences"]), len(named)), (named, count), key)
            places = [held["place"] for held in table["sequences"].values()]
            self.assertEqual(places, sorted(set(places)), key)
            for name, held in table["sequences"].items():
                self.assertEqual(list(held), ["place", "volume", "files"], f"{key} {name}")
                self.assertTrue(0 < held["volume"] <= 127, f"{key} {name}")
                self.assertEqual(held["files"], sorted(set(held["files"])), f"{key} {name}")
                self.assertTrue(all(re.fullmatch(r"[A-Z0-9]+\.BSQ", file) for file in held["files"]), f"{key} {name}")
            self.assertEqual(sorted(name for name, held in table["sequences"].items() if not held["files"]), unheld,
                             key)

    def test_a_classs_table_is_its_rows_at_the_discs_length_and_a_word_past_it_is_one_listed(self):
        for key, game, _text, table in self.tables():
            known = sound.load_effects(key, game)
            self.assertEqual({short: len(rows) for short, rows in table["classes"].items()}, self.LENGTHS[key], key)
            for short, rows in table["classes"].items():
                own = [{"volume": 0, "pitch": [0, 0]} if place in self.EMPTIED[key].get(short, ()) else
                       {"volume": row.volume, "pitch": [row.pitch_min, row.pitch_max]}
                       for place, row in enumerate(known[short][:len(rows)])]
                self.assertEqual(rows, own, f"{key} {short}")
            past = {}
            for row in table["calls"]:
                if row["routine"] in table["classes"]:
                    words = row["word"] if isinstance(row["word"], list) else [row["word"]]
                    beyond = [word for word in words if isinstance(word, int)
                              and not 0 <= word < len(table["classes"][row["routine"]])]
                    if beyond:
                        past[f"{row['function']}@{row['at']}"] = beyond
            self.assertEqual(past, self.PAST[key], key)

    def test_the_paths_are_the_games_and_their_overlays_the_ones_the_rows_and_the_factories_lie_in(self):
        for key, game, _text, table in self.tables():
            paths = {(short, int(path)): names for short, held in table["paths"].items()
                     for path, names in held.items()}
            shipped = json.loads((SITE / game["data_file"]).read_text())["levels"]
            self.assertEqual({(level["short"], path["id"]) for level in shipped for path in level["paths"]}
                             - set(paths), set(), key)
            self.assertEqual({tuple(names) for names in paths.values()}, {("classes", "factories")}, key)
            classes = {names["classes"] for names in paths.values()}
            self.assertEqual(set(table["builds"]), {names["factories"] for names in paths.values()}, key)
            self.assertTrue({name for row in table["calls"] for name in row["linked"]} <= classes | {"EXE"}, key)
            kinds = set(game["tlv_names"].values())
            owning = {owner.split(": ")[0] for row in table["calls"] for owner in row["owners"]}
            for name, built in table["builds"].items():
                self.assertEqual(built, sorted(set(built)), f"{key} {name}")
                self.assertTrue(set(built) <= kinds & owning, f"{key} {name}")
            self.assertEqual(owning & kinds, {word for built in table["builds"].values() for word in built}, key)


if __name__ == "__main__":
    unittest.main()
