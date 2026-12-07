"""The census of the calls for a sound effect as committed: the tables'
shape, and the effects, sequences and class tables they name, held to the
cache of the decomp's rows and the shipped data: stdlib only, no disc."""

import collections
import json
import re
import sys
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[1])]

from oddmap import sound, soundcalls  # noqa: E402
from oddmap.games import GAMES, game_setup  # noqa: E402
from oddmap.paths import HERE, SITE  # noqa: E402
from oddmap.soundcalls import CALLS, HANDED, PLAYERS, SEQUENCED  # noqa: E402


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
