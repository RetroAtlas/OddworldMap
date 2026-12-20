"""Every call of a class's routine the site's catalogue states, held to what
the model of the class routines makes of it over the tables the site ships,
as tools/class_trace.py prints it: in every level the entry is made in, at
every word it is handed, at half scale where the call says so, at each end
of a roll and each value of what else it is handed, and at every place of
the dice where the routine takes them, the rows it plays in their order,
each with the ends of its volume or of its sides and of its pitch, an end
the player is handed as the row's own being that end of the row's, and a
sequence it plays by its name, its times and its sides. Stdlib only, no
disc."""

import json
import sys
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[1])]

import class_trace  # noqa: E402
from oddmap.classes import FULL, HALF, Call  # noqa: E402
from oddmap.fixed import s16  # noqa: E402
from oddmap.games import GAMES, game_setup  # noqa: E402
from oddmap.paths import SITE  # noqa: E402

MAIN = ("plain", "pitched", "sided", "camera")
PLAYED = ("mono", "stereo")
SEQUENCED = ("seq", "seqsides", "seqvolume")
NOTED = ("note",)           # the player of a note with no row
OWN = 0x7FFF                # an end of the pitch a player is handed that asks for its row's own
PLACES = 256                # the places of the dice
# what a brain states of a class's routine for a record at half scale that no entry offers, the card offering
# what the levels place: the game, the type, its entry at full scale and what the routine plays of that entry's
# call at half scale
UNOFFERED = (
    ("AO", "Slig", "snores-in", {"left": 20, "right": 20}), ("AO", "Slig", "snores-out", {"left": 20, "right": 20}),
    ("AE", "CrawlingSlig", "snores-in", {"left": 40, "right": 40}),
    ("AE", "CrawlingSlig", "snores-out", {"left": 40, "right": 40}),
    ("AE", "Paramite", "turns", {"left": 26, "right": 26}),
    ("AE", "Mudokon", "sighs-at-work", {"volume": 60}), ("AE", "Mudokon", "speaks-angrily", {"volume": 84}))


def runs(calls):
    """an entry's calls of a class's routine, as the runs that state one
    call each: one census row, word, scale and all else the routine is
    handed, on one frame"""
    out = []
    for call in calls:
        if call["routine"] in MAIN + PLAYED + SEQUENCED + NOTED:
            continue
        key = (call["call"], json.dumps(call["word"]), json.dumps(call.get("given", {}), sort_keys=True),
               call.get("tick", 0), call.get("half", False))
        if out and out[-1][0] == key:
            out[-1][1].append(call)
        else:
            out.append((key, [call]))
    return [held for _, held in out]


def level_ids(game_key, entry):
    """the ids of the levels, and of the enders' parts, an entry is made in"""
    game = game_setup(game_key)
    base = {short: lid for lid, short, _name in game["levels"]}
    ids = {short: [lid] for short, lid in base.items()}
    for lid, short in game["level_short"].items():
        if lid != base.get(short):
            ids.setdefault(f"{short} ender", []).append(lid)
    keys = entry.get("levels") or [key for key in ids if key not in entry.get("except", ())]
    return sorted({lid for key in keys for lid in ids[key]})


def span(v):
    """the values a number or a roll's two ends stands for, by its ends"""
    return list(v) if isinstance(v, list) else [v, v]


def handed(run, held):
    """each way of what a run's routine is handed: its word, each end of a
    roll of it or each word a byte picks, each end of a roll of its volume
    or its pitch, and each value of a pitch the object holds, a record's
    field at the values the records hold that `held` gives, a pitch stepped
    less one at each end of its roll"""
    first, given = run[0], run[0].get("given", {})
    word = first["word"]
    words = range(word[0], word[1] + 1) if isinstance(word, list) else word["of"] if isinstance(word, dict) \
        else [word]
    pitch = first.get("pitch")
    if isinstance(pitch, dict) and "field" in pitch:
        pitches = held(pitch["field"])
    elif isinstance(pitch, dict) and "of" in pitch:
        pitches = pitch["of"]
    elif isinstance(pitch, dict) and "from" in pitch:
        pitches = [pitch["from"][0], pitch["from"][1] + pitch["up"]]
    elif isinstance(pitch, dict) and "less" in pitch:
        steps = [step * pitch["times"] for step in pitch["roll"]] if "roll" in pitch else [0]
        pitches = sorted({s16(step - held_at) for step in steps for held_at in held(pitch["less"])})
    else:
        pitches = sorted(set(span(given.get("pitch", 0))))
    return [(w, v, p) for w in words for v in sorted(set(span(given.get("volume", 0)))) for p in pitches]


def stated(call, rows, words):
    """(the rows a call of an entry says its routine plays, the ends of the
    volume or of each side it says, and its pitch as ends) where a statement
    says one of several or rolls between two"""
    effect = call["effect"]
    ids = [effect] if isinstance(effect, str) else effect.get("roll") or effect["of"]
    sides = ("left", "right") if "left" in call else ("volume",)
    pitch = call.get("pitch", 0)
    if isinstance(pitch, dict):
        pitch = None
    return set(ids), [tuple(span(call[side])) for side in sides], tuple(span(pitch)) if pitch is not None else None


def played(made, rows, words, effects):
    """a call of the model's as a statement says one: its row by its id, the
    sides it keys at and its pitch's two ends, an end of the row's own read
    off the row, and a sequence by its id at its sides, at no pitch"""
    if made.get("mono") or made.get("stereo"):
        sid = made.get("mono") or made.get("stereo")
        table, place = sid.split("/")
        if int(place) >= len(rows[table]):
            return None
        own = rows[table][int(place)][1:]
        ends = tuple(own[k] if made[end] == OWN else made[end] for k, end in enumerate(("low", "high")))
        sides = ("volume",) if "mono" in made else ("left", "right")
        return sid, [made[side] for side in sides], ends
    if "plain" in made:
        own = effects[made["plain"]]
        return made["plain"], [made["volume"]], (own["pitch_min"], own["pitch_max"])
    if "sequence" in made:
        return f"seq/{made['sequence']}", [made["left"], made["right"]], (0, 0)
    return None


def held_to(game_key, entry, tables, effects, held):
    """what the model makes of an entry's calls of a class's routine that
    its statement does not say: [why], none where every one is held"""
    rows, _dice, words, *_named = tables
    out = []
    for run in runs(entry["calls"]):
        first = run[0]
        given = first.get("given", {})
        seen = [None] * len(run)
        for lid in level_ids(game_key, entry):
            for word, volume, pitch in handed(run, held):
                call = Call(word, volume, pitch, HALF if first.get("half") else FULL, given.get("hero", False),
                            controlled=given.get("controlled", False), level=lid,
                            speed=tuple(part << 16 for part in given.get("speed", (0, 0))),
                            steps=given.get("steps", 0), invisible=given.get("invisible", False))
                still = class_trace.trace(game_key, first["routine"], call, 0, tables)
                places = range(PLACES) if still["cursor"] else [0]
                for cursor in places:
                    made = class_trace.trace(game_key, first["routine"], call, cursor, tables)["calls"]
                    if made is None or len(made) != len(run):
                        out.append(f"{first['call']} word {word}: the routine makes {made}, where {len(run)} "
                                   "calls are stated")
                        return out
                    for k, one in enumerate(made):
                        got = played(one, rows, words, effects)
                        if got is None:
                            out.append(f"{first['call']} word {word}: the routine makes {one}")
                            return out
                        sid, sides, ends = got
                        if "sequence" in one and one["repeat"] != run[k].get("repeat"):
                            out.append(f"{first['call']} word {word}: plays its sequence {one['repeat']} times, "
                                       f"stated {run[k].get('repeat')}")
                        # a pitch of the word a player takes for none is played at its row's own
                        table, _, place = sid.partition("/")
                        own = pitch == OWN and table in rows
                        want = tuple(rows[table][int(place)][1:]) if own else (pitch, pitch)
                        if pitch is not None and isinstance(first.get("pitch"), dict) and ends != want:
                            out.append(f"{first['call']} word {word}: a pitch handed as {pitch} is played at {ends}")
                        if seen[k] is None:
                            seen[k] = [set(), [[s, s] for s in sides], list(ends)]
                        seen[k][0].add(sid)
                        for side, held_side in zip(sides, seen[k][1]):
                            held_side[0], held_side[1] = min(held_side[0], side), max(held_side[1], side)
                        seen[k][2] = [min(seen[k][2][0], ends[0]), max(seen[k][2][1], ends[1])]
        for k, call in enumerate(run):
            ids, sides, ends = stated(call, rows, words)
            got_ids, got_sides, got_ends = seen[k]
            if ids != got_ids:
                out.append(f"{call['call']} word {first['word']}: plays {sorted(got_ids)}, stated {sorted(ids)}")
            if sides != [tuple(side) for side in got_sides]:
                out.append(f"{call['call']} word {first['word']}: keys at {got_sides}, stated {sides}")
            if ends is not None and ends != tuple(got_ends):
                out.append(f"{call['call']} word {first['word']}: is pitched {got_ends}, stated {list(ends)}")
    return out


# what a record's field may be set to that no level sets: the ends of its word and about none
EDGES = (-0x8000, -1, 0, 1, 0x7FFF)


def field_values(game_key, kinds):
    """a function of a field, the values a record of the types given may
    hold in it: those the placed ones hold and those an edit sets it to"""
    data = json.loads((SITE / GAMES[game_key]["data_file"]).read_text())
    records = [t for level in data["levels"] for path in level["paths"] for t in path["tlvs"] if t["name"] in kinds]
    return lambda field: sorted({t["fields"][field] for t in records if field in t.get("fields", {})} | set(EDGES))


def site_tables(game_key):
    """each class's rows, the dice and the main table's words the site ships,
    with the main table's rows by their ids as the committed census has them"""
    census = json.loads((class_trace.HERE / "data" / GAMES[game_key]["sound_calls_file"]).read_text())
    effects = {sid: {"pitch_min": row["pitch"][0], "pitch_max": row["pitch"][1]}
               for sid, row in census["effects"].items()}
    return class_trace.tables(game_key), effects


class MadeUp(unittest.TestCase):
    """the hold over rows, dice and entries made up"""
    ROWS = {"voice": [(127, 0, 0)] * 4 + [(100, 0, 0), (90, -5, 5)] + [(127, 0, 0)] * 13,
            "move": [(70, -1, 1)] * 30, "sligmove": [(90, 0, 0)] * 6}
    DICE = bytes(range(PLACES))
    WORDS = ["Hum", "Once"] + [f"Row{k}" for k in range(35)] + ["AbeGenericMovement"]
    EFFECTS = {"AbeGenericMovement": {"pitch_min": -1, "pitch_max": 1}}

    def held(self, *calls, levels=None, values=(0,), rows=None):
        entry = {"calls": list(calls), **({"levels": levels} if levels else {})}
        tables = (rows or self.ROWS, self.DICE, self.WORDS)
        return held_to("AO", entry, tables, self.EFFECTS, lambda field: list(values))

    @staticmethod
    def call(word, effect, **more):
        return {"call": "f@8", "routine": more.pop("routine", "voice"), "word": word, "effect": effect, **more}

    def test_a_statement_of_the_sequence_a_word_plays_is_held_by_its_name_its_times_and_its_sides(self):
        named = {19: ("WHISTLE1", 127), 20: ("WHISTLE2", 127), 23: ("OOPS", 110)}

        def held(*calls):
            return held_to("AO", {"calls": list(calls)}, (self.ROWS, self.DICE, self.WORDS, named), self.EFFECTS,
                           lambda field: [0])
        self.assertEqual(held(self.call(16, "seq/OOPS", repeat=1, left=110, right=110)), [])
        self.assertEqual(held(self.call(1, "seq/WHISTLE2", repeat=1, left=127, right=127)), [])
        for wrong in (self.call(16, "seq/WHISTLE1", repeat=1, left=110, right=110),
                      self.call(16, "seq/OOPS", repeat=2, left=110, right=110),
                      self.call(16, "seq/OOPS", repeat=1, left=85, right=85),
                      self.call(16, "seq/OOPS", repeat=1, volume=110)):
            with self.subTest(wrong=wrong):
                self.assertNotEqual(held(wrong), [])

    def test_a_statement_of_what_the_model_plays_is_held_and_one_of_anything_else_is_not(self):
        self.assertEqual(self.held(self.call(4, "voice/4", volume=100, pitch=0)), [])
        self.assertEqual(self.held(self.call(4, "voice/4", volume=60, pitch=0, given={"volume": 60})), [])
        for wrong in (self.call(4, "voice/5", volume=100, pitch=0), self.call(4, "voice/4", volume=127, pitch=0),
                      self.call(4, "voice/4", volume=100, pitch=3), self.call(3, "voice/4", volume=100, pitch=0),
                      self.call(1, "voice/1", volume=127, pitch=0)):
            with self.subTest(wrong=wrong):
                self.assertNotEqual(self.held(wrong), [])

    def test_a_pitch_handed_is_held_to_each_of_its_ends_or_values_and_one_a_record_holds_to_each_record(self):
        self.assertEqual(self.held(self.call(3, "voice/3", volume=127, pitch=[-10, 10],
                                             given={"pitch": [-10, 10]})), [])
        self.assertNotEqual(self.held(self.call(3, "voice/3", volume=127, pitch=[-10, 9],
                                                given={"pitch": [-10, 10]})), [])
        self.assertEqual(self.held(self.call(3, "voice/3", volume=127, pitch={"of": [-90, 0, 90]})), [])
        self.assertEqual(self.held(self.call(3, "voice/3", volume=127, pitch={"field": "voice_pitch", "else": 222}),
                                   values=(0, 222, 765)), [])
        # a field that holds the word a player takes for none is played at the row's own, a roll where it has one
        for word, volume in ((3, 127), (5, 90)):
            taken = self.call(word, f"voice/{word}", volume=volume, pitch={"field": "voice_pitch", "else": 222})
            self.assertEqual(self.held(taken, values=(OWN,)), [], word)
        moved = self.call(0, "sligmove/0", routine="sligmove", left=90, right=90)
        self.assertNotEqual(self.held({**moved, "pitch": {"field": "voice_pitch", "else": 0}}, values=(222,)), [],
                            "a field the routine hands the player not")
        self.assertNotEqual(self.held({**moved, "pitch": {"of": [0, 45]}}), [], "a pick it hands not")
        self.assertEqual(self.held({**moved, "pitch": 0}), [])

    def test_a_run_of_two_rows_and_a_roll_of_rows_and_of_a_volume_are_held_over_every_place_of_the_dice(self):
        soft = [self.call(5, "move/2", routine="move", volume=0, pitch=[0, 1]),
                self.call(5, "voice/18", routine="move", volume=0, pitch=0)]
        self.assertEqual(self.held(*soft), [])
        self.assertNotEqual(self.held(soft[0]), [], "one call stated of two")
        short = {**self.ROWS, "voice": self.ROWS["voice"][:3]}
        self.assertNotEqual(self.held(*soft, rows=short), [], "a row past its table")
        words = self.call([3, 4], {"roll": ["voice/3", "voice/4"]}, volume=[100, 127], pitch=0)
        self.assertEqual(self.held(words), [], "a roll of words")
        self.assertNotEqual(self.held({**words, "word": [3, 5]}), [])
        picked = {**words, "word": {"of": [4, 3]}, "effect": {"of": ["voice/4", "voice/3"]}}
        self.assertEqual(self.held(picked), [], "the words a byte picks")
        self.assertNotEqual(self.held({**picked, "word": {"of": [4, 5]}}), [])
        walk = self.call(1, {"roll": ["move/10", "move/11", "move/12"]}, routine="move", volume=[54, 58], pitch=[0, 1])
        self.assertEqual(self.held(walk), [])
        self.assertNotEqual(self.held({**walk, "volume": [54, 57]}), [])
        self.assertNotEqual(self.held({**walk, "effect": {"roll": ["move/10", "move/11"]}}), [])
        self.assertNotEqual(self.held(walk, walk), [], "two calls stated of one")
        plain = self.call(9, "AbeGenericMovement", routine="move", volume=35, pitch=[-1, 1])
        self.assertEqual(self.held(plain), [])

    def test_a_call_stated_for_an_object_at_half_scale_is_held_to_the_routine_at_half_scale(self):
        step = self.call(2, "sligmove/2", routine="sligmove", pitch=0)
        self.assertEqual(self.held({**step, "left": 90, "right": 90}), [])
        self.assertEqual(self.held({**step, "left": 30, "right": 30, "half": True}), [])
        self.assertNotEqual(self.held({**step, "left": 90, "right": 90, "half": True}), [])
        self.assertNotEqual(self.held({**step, "left": 30, "right": 30}), [])
        soft = [self.call(5, "move/2", routine="move", volume=0, pitch=[0, 1]),
                self.call(5, "voice/18", routine="move", volume=0, pitch=0, half=True)]
        self.assertNotEqual(self.held(*soft), [], "a run stated at two scales")

    def test_a_word_the_model_answers_by_level_is_held_in_each_level_the_entry_is_made_in(self):
        knock = self.call(13, "move/2", routine="move", volume=70, pitch=[0, 1])
        self.assertEqual(self.held(knock, levels=["R1", "R6", "R2"]), [])
        self.assertNotEqual(self.held(knock), [], "elsewhere the knock is row 9")

    def test_an_entry_s_levels_are_its_places_with_the_enders_parts_and_every_place_but_those_it_names(self):
        self.assertEqual(level_ids("AO", {"levels": ["R1", "S1"]}), [0, 1])
        self.assertEqual(level_ids("AE", {"levels": ["PV ender", "MI"]}), [1, 11])
        self.assertEqual(len(level_ids("AE", {"except": ["ST", "CR"]})), 15)


class Shipped(unittest.TestCase):
    """the site's catalogue"""

    def test_every_call_of_a_class_s_routine_an_entry_states_is_what_the_model_makes_of_it(self):
        cards = json.loads((SITE / "soundcards.json").read_text())
        for game_key in sorted(cards):
            tables, effects = site_tables(game_key)
            for kind, held in sorted(cards[game_key].items()):
                values = field_values(game_key, {kind, *held.get("stands", {}).get("from", [])})
                for entry in held["sounds"]:
                    with self.subTest(game=game_key, kind=kind, entry=entry["id"]):
                        self.assertEqual(held_to(game_key, entry, tables, effects, values), [])

    def test_a_call_stated_at_half_scale_that_no_entry_offers_is_what_the_model_makes_of_its_entry_s_at_full_scale(self):
        cards = json.loads((SITE / "soundcards.json").read_text())
        for game_key, kind, at, there in UNOFFERED:
            tables, effects = site_tables(game_key)
            entry = next(entry for entry in cards[game_key][kind]["sounds"] if entry["id"] == at)
            values = field_values(game_key, {kind})

            def halved(**more):
                return {**entry, "calls": [{**call, **more, "half": True} for call in entry["calls"]]}
            with self.subTest(game=game_key, kind=kind, entry=at):
                self.assertEqual(held_to(game_key, halved(**there), tables, effects, values), [])
                self.assertNotEqual(held_to(game_key, halved(), tables, effects, values), [])


class Silent(unittest.TestCase):
    """a call the out file holds as silent is one of a class's routine at words the model plays nothing for"""

    def test_a_call_out_as_silent_hands_its_routine_words_it_plays_nothing_for(self):
        out = json.loads((class_trace.HERE / "data" / "soundcards_out.json").read_text())
        counted = {}
        for game_key in ("AO", "AE"):
            census = json.loads((class_trace.HERE / "data" / GAMES[game_key]["sound_calls_file"]).read_text())
            rows = {f"{row['function']}@{row['at']}": row for row in census["calls"] if "function" in row}
            tables, _effects = site_tables(game_key)
            silent = [key for key, why in out[game_key].items() if why == "silent"]
            counted[game_key] = len(silent)
            for key in silent:
                row = rows[key]
                for word in span(row["word"]) if isinstance(row["word"], list) else [row["word"]]:
                    made = class_trace.trace(game_key, row["routine"], Call(word), 0, tables)["calls"]
                    self.assertEqual(made, [], f"{game_key} {key} word {word}")
        self.assertEqual(counted["AO"], 3)


if __name__ == "__main__":
    unittest.main()
