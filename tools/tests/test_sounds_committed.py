"""The site's catalogue as the emit of a game's sound reads it, and the
committed indexes, banks' files and bodies, held to the catalogue, the
committed map, the committed census and the models as far as the tree holds
them without a disc. Stdlib only, no disc."""

import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

from madeup import HUM, LARGE, ONCE  # noqa: E402
from oddmap import games, sound, sounds  # noqa: E402
from oddmap.paths import HERE, SITE  # noqa: E402


class Catalogue(unittest.TestCase):
    """the site's catalogue as the emit reads it"""

    def test_a_game_s_types_are_its_entries_and_a_game_it_lists_nothing_of_has_none(self):
        with tempfile.TemporaryDirectory() as site:
            (Path(site) / sounds.CATALOGUE).write_text(json.dumps({"ZZ": {"Lamp": {"sounds": [1]},
                                                                          "Fly": {"sounds": [2]}}}))
            self.assertEqual(list(sounds.catalogue("ZZ", Path(site)).items()), [("Fly", [2]), ("Lamp", [1])])
            self.assertEqual(sounds.catalogue("YY", Path(site)), {})
        shipped = json.loads((SITE / sounds.CATALOGUE).read_text())
        self.assertEqual(sounds.catalogue("AO"), {kind: held["sounds"] for kind, held in shipped["AO"].items()})

    def test_where_a_game_s_makers_stand_is_each_one_s_stand_and_none_of_a_type_of_its_own_records(self):
        with tempfile.TemporaryDirectory() as site:
            (Path(site) / sounds.CATALOGUE).write_text(json.dumps({"ZZ": {
                "Lamp": {"sounds": [1]}, "Fly": {"name": "Flies", "stands": {"from": ["Lamp"]}, "sounds": [2]},
                "Abe": {"stands": {"except": ["AA"]}, "sounds": [3]}}}))
            self.assertEqual(list(sounds.stands("ZZ", Path(site)).items()),
                             [("Abe", {"except": ["AA"]}), ("Fly", {"from": ["Lamp"]})])
            self.assertEqual(sounds.stands("YY", Path(site)), {})

    def test_each_sound_is_asked_for_by_the_entries_whose_calls_name_it_or_may_key_it(self):
        lamp = {"id": "once", "calls": [{"effect": "Once"}, {"effect": "Once"}]}
        fly = {"id": "both", "calls": [{"effect": "Once"}, {"effect": "Hum"}]}
        self.assertEqual(sounds.asking({"Lamp": [lamp], "Fly": [fly]}),
                         {"Hum": [("Fly", fly)], "Once": [("Fly", fly), ("Lamp", lamp)]})
        self.assertEqual(list(sounds.asking({"Lamp": [lamp], "Fly": [fly]})), ["Hum", "Once"])
        bat = {"id": "flap", "calls": [{"effect": {"roll": ["Hum", "Ho"]}}, {"effect": {"of": ["Once", "Hum"]}}]}
        self.assertEqual(sounds.asking({"Bat": [bat]}), {"Ho": [("Bat", bat)], "Hum": [("Bat", bat)],
                                                         "Once": [("Bat", bat)]})
        self.assertEqual([sounds.effects_of(call) for call in bat["calls"]], [["Hum", "Ho"], ["Once", "Hum"]])
        mine = {"id": "blows", "calls": [{"effect": "seq/BOOM"}, {"effect": "seq/TICK"}]}
        self.assertEqual(sounds.asking({"Mine": [mine]}), {"seq/BOOM": [("Mine", mine)], "seq/TICK": [("Mine", mine)]})

    def test_an_id_names_a_row_of_the_main_table_by_its_word_and_by_its_place_as_its_own_number_where_rows_share_it(self):
        rows = [HUM, ONCE, HUM._replace(note=60)]
        self.assertEqual((sounds.row_of(rows, "Once"), sounds.row_of(rows, "Hum#2")), (ONCE, rows[2]))
        self.assertEqual(sounds.row_of(rows, "Hum#0"), HUM)
        for sid in ("Hum", "Once#1", "Hum#1", "Hum#3", "Ho"):
            with self.subTest(sid=sid), self.assertRaisesRegex(SystemExit, "is not the id of one row"):
                sounds.row_of(rows, sid)
        for sid in ("seq/BELL", "note/hum", "2Hum", "Hum#x", "#2", "Hum#02", "Hum#", "Hum#²", "Hüm"):
            with self.subTest(sid=sid), self.assertRaisesRegex(SystemExit, f"{sid} is no row of the main table"):
                sounds.row_of(rows, sid)

    def test_an_id_names_a_row_of_a_class_s_table_as_the_discs_hold_it_by_its_short_name_and_its_place(self):
        rows, said = [HUM, ONCE], [HUM._replace(name="Hello"), ONCE._replace(name=None), HUM._replace(note=60)]
        classes = {"voice": sound.Class(said, set(), {}), "slog": sound.Class([ONCE], set(), {})}
        self.assertEqual([sounds.row_of(rows, f"voice/{k}", classes) for k in range(3)], said)
        self.assertEqual((sounds.row_of(rows, "slog/0", classes), sounds.row_of(rows, "Once", classes)), (ONCE, ONCE))
        with self.assertRaisesRegex(SystemExit, "voice/3 is past its table: no row 3 of voice, whose table holds 3"):
            sounds.row_of(rows, "voice/3", classes)
        for sid, held in (("spoken/0", classes), ("voice/0", None), ("voice/0", {})):
            with self.subTest(sid=sid, held=held), self.assertRaisesRegex(SystemExit, f"{sid} is no row of a table"):
                sounds.row_of(rows, sid, held)
        for sid in ("voice/01", "Voice/1", "voice/-1", "voice/x", "voice/", "2voice/1", "voice/1/2"):
            with self.subTest(sid=sid), self.assertRaisesRegex(SystemExit, "is no row of the main table or of a class"):
                sounds.row_of(rows, sid, classes)

    def test_each_sound_the_shipped_catalogue_asks_for_is_a_row_of_a_table_as_the_decomp_has_it_or_a_sequence(self):
        for game_key, game in games.GAMES.items():
            known = sound.load_effects(game_key, game)
            census = json.loads((HERE / "data" / game["sound_calls_file"]).read_text())
            classes = {short: sound.Class(known[short][:len(rows)], set(), {}) for short, rows in census["classes"].items()}
            asking = sounds.asking(sounds.catalogue(game_key))
            for sid in asking:
                with self.subTest(game=game_key, sid=sid):
                    named = sounds.SEQUENCE.fullmatch(sid)
                    if named:
                        self.assertIn(named[1], census["sequences"])
                        continue
                    if sounds.NOTE.fullmatch(sid):
                        self.assertEqual(sounds.note_of(census, sid, asking[sid]).block, 0)
                        continue
                    row = sounds.row_of(known["SoundEffect"], sid, classes)
                    self.assertTrue(sounds.CLASS.fullmatch(sid) or row.name == sid.partition("#")[0])


class Committed(unittest.TestCase):
    """the committed indexes, banks' files and bodies, as far as the tree holds them without a disc"""

    def test_the_bell_hammer_s_two_takes_a_lag_apart_that_is_no_multiple_of_a_sum_are_one_recording(self):
        bell, later = ((SITE / "sounds" / "ao" / f"{name}.vb").read_bytes() for name in ("a2b60f993065", "c9055511fc5f"))
        self.assertLess(sounds.correlation(sounds.summed(bell), sounds.summed(later)), sounds.ONE)
        self.assertGreaterEqual(max(sounds.correlation(sounds.summed(bell), sounds.summed(later, phase))
                                    for phase in range(sounds.SPREAD)), sounds.ONE)
        index = json.loads((SITE / "sounds_ao.json").read_text())
        self.assertEqual(index["sounds"]["RingBellHammer"]["recordings"], [["D1SNDFX", "F1SNDFX"]])

    def test_a_game_ships_an_index_of_exactly_the_sounds_its_catalogue_asks_for_and_none_where_it_asks_for_none(self):
        for game_key, game in games.GAMES.items():
            with self.subTest(game=game_key):
                words = list(sounds.asking(sounds.catalogue(game_key)))
                side = SITE / game["sounds_file"]
                self.assertEqual(side.exists(), bool(words))
                self.assertEqual((SITE / game["sounds_dir"]).exists(), bool(words))
                if words:
                    self.assertEqual(list(json.loads(side.read_text())["sounds"]), words,
                                     f"{side.name} is not of the catalogue's sounds: emit the sound again")

    def test_each_game_s_reverb_is_the_published_studio_large_as_the_index_carries_a_preset(self):
        for game_key, game in games.GAMES.items():
            side = SITE / game["sounds_file"]
            if side.exists():
                with self.subTest(game=game_key):
                    self.assertEqual(json.loads(side.read_text())["reverb"], sounds.reverb(LARGE),
                                     f"{side.name} carries no preset of Studio Large: emit the sound again")

    def test_a_sound_is_asked_for_under_exactly_the_banks_its_records_stand_under_and_those_of_the_paths_that_build_what_states_it(
            self):
        for game_key, game in games.GAMES.items():
            side = SITE / game["sounds_file"]
            if not side.exists():
                continue
            doc = json.loads(side.read_text())
            data = json.loads((SITE / game["data_file"]).read_text())
            calls = sounds.census(game_key, game)
            asking, stood = sounds.asking(sounds.catalogue(game_key)), sounds.stands(game_key)
            stated = sounds.stated(game_key)
            self.assertLessEqual(set(stated), set(asking),
                                 f"{game_key}: a stated sound no entry of the catalogue asks for")
            for word, asks in asking.items():
                with self.subTest(game=game_key, word=word):
                    held = doc["sounds"][word]
                    asked, under = sorted(held["in"] + held["silent"]), sounds.asked(data, doc["levels"], calls, asks,
                                                                                    stood, stated.get(word, ()))
                    if sounds.NOTE.fullmatch(word):
                        asked, under = (asked, bool(under)), ([sounds.OPENED], True)
                    self.assertEqual(asked, under, f"{side.name} is not of the map's records: emit the sound again")
            kinds = sounds.kinds_asking({word: (None, asks) for word, asks in asking.items()}, stood)
            self.assertEqual(doc["unbuilt"], sounds.unbuilt(data, calls, kinds),
                             f"{side.name} is not of the census's builds: emit the sound again")

    def test_the_stated_sounds_asked_for_on_account_of_records_the_console_never_builds_alone_are_paramonia_s_hum(self):
        # which the map draws and sounds until backlog item 108 is decided
        kept = {}
        for game_key, game in games.GAMES.items():
            side = SITE / game["sounds_file"]
            if not side.exists():
                continue
            levels = json.loads(side.read_text())["levels"]
            data = json.loads((SITE / game["data_file"]).read_text())
            calls = sounds.census(game_key, game)
            asking, stood, told = sounds.asking(sounds.catalogue(game_key)), sounds.stands(game_key), sounds.tracked(calls)

            def built(level, path):
                made = calls["builds"][calls["paths"][level["short"]][str(path["id"])]["factories"]]
                return [record for record in path["tlvs"] if record["name"] in made or record["name"] not in told]
            bare = {"levels": [{**level, "paths": [{**path, "tlvs": built(level, path)} for path in level["paths"]]}
                               for level in data["levels"]]}
            for word, kinds in sounds.stated(game_key).items():
                both = [sounds.asked(placed, levels, calls, asking[word], stood, kinds) for placed in (data, bare)]
                if both[0] != both[1]:
                    kept[game_key, word] = sorted(set(both[0]) - set(both[1]))
        self.assertEqual(kept, {("AO", "HintFly"): ["F1SNDFX"]})

    def test_an_index_and_its_banks_files_are_as_the_emit_writes_them_and_name_each_file_for_bytes_a_model_plays(self):
        for game_key, game in games.GAMES.items():
            side = SITE / game["sounds_file"]
            if not side.exists():
                continue
            doc = json.loads(side.read_text())
            self.assertEqual(side.read_text(), json.dumps(doc, indent=1))
            self.assertEqual((doc.get("format"), doc.get("game")), (sounds.FORMAT, game_key),
                             f"{side.name} is of another format or game: emit the sound again")
            sequences = {held["file"] for sid, held in doc["sounds"].items()
                         if sounds.SEQUENCE.fullmatch(sid) and held["file"]}
            self.assertEqual(sorted(sounds.named(doc, game["sounds_dir"])),
                             sorted({*doc["banks"].values(), *sequences}))
            for file in sequences:
                with self.subTest(file=file):
                    held = (SITE / file).read_bytes()
                    self.assertEqual(sounds.sequence_file(game, held), file)
                    self.assertTrue(sounds.noted(game_key, held))
            bodies = set()
            for bank, file in doc["banks"].items():
                with self.subTest(file=file):
                    text = (SITE / file).read_text()
                    held = json.loads(text)
                    self.assertEqual(text, json.dumps(held, indent=1))
                    self.assertEqual(sounds.bank_file(game, bank, text), file)
                    self.assertEqual((held["format"], held["game"], held["bank"]), (sounds.FORMAT, game_key, bank))
                    bodies |= sounds.named(held, game["sounds_dir"])
            self.assertTrue(bodies, side.name)
            for file in bodies:
                with self.subTest(file=file):
                    held = (SITE / file).read_bytes()
                    self.assertEqual(sounds.body_file(game, held), file)
                    self.assertEqual(len(held) % sounds.spu.BLOCK, 0)
                    self.assertTrue(sounds.spu.decode(held).samples)


if __name__ == "__main__":
    unittest.main()
