"""The emit of a game's sound as a run over the discs, the readers of the
executable answered by hand: what is read of the discs, what is written and
removed, and the tool's switch. Stdlib only, no disc."""

import contextlib
import hashlib
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

import build_map  # noqa: E402
from madeup import BANK, BARE, GAME, HUM, ONCE, ONE, PRESET, TWO, census, mapped, name, placed  # noqa: E402
from oddmap import sequencer, sounds, voice  # noqa: E402
from oddmap.paths import SITE  # noqa: E402
from oddmap.sound import Class, Level, Sequence  # noqa: E402


class Lvl:
    def __init__(self, **files):
        self.files = files

    def read(self, held):
        return self.files[held]


def bank_files(stem, bank):
    return {f"{stem}.VH": voice.written(bank), f"{stem}.VB": b"".join(bank.bodies)}


class Reading(unittest.TestCase):
    """what is read of the discs, the readers of the executable answered by hand: a disc is the byte its
    executable holds, by which each reader tells one from another"""
    RECORDS = {4: Level("AA", "LOUD.VH", "LOUD.VB", "AASEQ.BSQ", 23), 2: Level("CC", "MUTE.VH", "MUTE.VB", "CC.BSQ", 16),
               7: Level("DD", "LOUD.VH", "LOUD.VB", "DDSEQ.BSQ", 16), 5: Level("EE", "GONE.VH", "GONE.VB", "EE.BSQ", 1)}
    KNOWN = {"SoundEffect": [HUM, ONCE], "Spoken": [HUM._replace(name="Hi")], "Unread": [ONCE]}

    ENDED = {**GAME, "level_short": {**GAME["level_short"], 11: "AA"}}
    SOFT = Level("AA", "SOFT.VH", "SOFT.VB", "AESEQ.BSQ", 5)
    TABLE = [Sequence("TUNE.SEQ", 0, 0, 40, 0, -1), Sequence("HUM.SEQ", 0, 0, 90, 0, -1)]

    def test_the_table_of_sequences_and_each_place_s_sequence_file_are_read_where_a_sequence_is_asked_for(self):
        files = {"AA": Lvl(**bank_files("LOUD", BANK), **{"AASEQ.BSQ": b"TUNE.SEQ:a"}),
                 "CC": Lvl(**bank_files("MUTE", BARE), **{"CC.BSQ": b"HUM.SEQ:c"}),
                 "DD": Lvl(**bank_files("LOUD", BANK), **{"DDSEQ.BSQ": b"TUNE.SEQ:d"})}
        read, asked = self.read(archives=files, sequenced=True)
        self.assertEqual((read.sequences, read.chunks), (self.TABLE, {
            "AA": {"TUNE.SEQ": b"TUNE.SEQ:a"}, "CC": {"HUM.SEQ": b"HUM.SEQ:c"}, "DD": {"TUNE.SEQ": b"TUNE.SEQ:d"}}))
        self.assertIn(("sequences", 1, GAME["sequence_row"]), asked)
        self.assertIn(("chunks", b"TUNE.SEQ:a", ("TUNE.SEQ", "HUM.SEQ")), asked)
        read, asked = self.read(archives=files)
        self.assertEqual((read.sequences, read.chunks), ([], {}))
        self.assertFalse([one for one in asked if one[0] in ("sequences", "chunks")])
        ended = {"AA": Lvl(**bank_files("LOUD", BANK), **bank_files("SOFT", BARE),
                           **{"AASEQ.BSQ": b"TUNE.SEQ:a", "AESEQ.BSQ": b"HUM.SEQ:e"})}
        read, _ = self.read(records={1: {**self.RECORDS, 11: self.SOFT}}, archives=ended, game=self.ENDED,
                            sequenced=True)
        self.assertEqual(read.chunks, {"AA": {"TUNE.SEQ": b"TUNE.SEQ:a"}, "AA ender": {"HUM.SEQ": b"HUM.SEQ:e"}})

    def test_a_sequence_file_no_copy_of_its_level_s_archive_holds_or_copies_hold_apart_and_tables_apart_are_refused(
            self):
        whole = {"AA": Lvl(**bank_files("LOUD", BANK), **{"AASEQ.BSQ": b"TUNE.SEQ:a"})}
        self.assertIn("no archive of AA's on the discs given holds its sequence file AASEQ.BSQ",
                      self.refused(archives={"AA": Lvl(**bank_files("LOUD", BANK))}, sequenced=True))
        other = {"AA": Lvl(**bank_files("LOUD", BANK), **{"AASEQ.BSQ": b"TUNE.SEQ:b"})}
        self.assertIn("not every archive of AA's on the discs given holds one sequence file AASEQ.BSQ",
                      self.refused(discs=(1, 2), archives={1: whole, 2: other}, sequenced=True))
        with self.assertRaisesRegex(RuntimeError, "2 candidates for what the discs' executables hold"):
            self.read(discs=(1, 2), archives=whole, sequenced=True, sequences={1: self.TABLE, 2: self.TABLE[:1]})
        read, _ = self.read(discs=(1, 2), archives={1: whole, 2: {"AA": Lvl(**bank_files("LOUD", BANK))}},
                            sequenced=True)
        self.assertEqual(read.chunks, {"AA": {"TUNE.SEQ": b"TUNE.SEQ:a"}})

    def test_the_bank_a_level_s_loader_opens_first_is_read_where_a_note_is_asked_for_from_every_archive_holding_it(
            self):
        whole = {"AA": Lvl(**bank_files("LOUD", BANK), **bank_files("MONK", BARE)),
                 "CC": Lvl(**bank_files("MUTE", BARE)), "DD": Lvl(**bank_files("LOUD", BANK), **bank_files("MONK", BARE))}
        self.assertEqual((self.read(archives=whole, noted=True)[0].opened, self.read(archives=whole)[0].opened),
                         (BARE, None))
        read, _ = self.read(discs=(1, 2), archives={1: whole, 2: {"CC": Lvl(**bank_files("MUTE", BARE))}}, noted=True)
        self.assertEqual(read.opened, BARE)
        apart = {**whole, "DD": Lvl(**bank_files("LOUD", BANK), **bank_files("MONK", BANK))}
        half = {**whole, "CC": Lvl(**bank_files("MUTE", BARE), **{"MONK.VH": voice.written(BARE)})}
        for archives, said in ((self.READ_ONLY, "no archive on the discs given holds the bank MONK"),
                               (apart, "not every archive on the discs given holds one MONK"),
                               (half, "an archive on the discs given holds one of MONK's two files")):
            with self.subTest(said=said):
                self.assertIn(f"sound: {said}", self.refused(archives=archives, noted=True))

    READ_ONLY = {"AA": Lvl(**bank_files("LOUD", BANK)), "CC": Lvl(**bank_files("MUTE", BARE))}

    def read(self, tables=("Spoken",), discs=(1,), records=None, code=None, archives=None, rows=None, game=GAME,
             presets=None, sequenced=False, sequences=None, around=None, noted=False):
        """archives are a disc's by its number, or one set that every disc holds; a sequence file's chunks are
        its bytes by the name of the one sequence each holds"""
        records = records or {disc: self.RECORDS for disc in discs}
        code = code or {disc: SimpleNamespace(count=24, volumes=(100, 100), pitches=0x8001F000) for disc in discs}
        around = around or {disc: {-1: 0x1234} for disc in discs}
        presets = presets or {disc: PRESET for disc in discs}
        sequences = sequences or {disc: self.TABLE for disc in discs}
        rows = rows or {}
        if archives is None:
            archives = {"AA": Lvl(**bank_files("LOUD", BANK)), "BB": Lvl(), "CC": Lvl(**bank_files("MUTE", BARE)),
                        "DD": Lvl(**bank_files("LOUD", BANK))}
        if not all(isinstance(key, int) for key in archives):
            archives = {disc: archives for disc in discs}
        asked, opened = [], []

        def which(data):
            self.assertEqual(data, bytes([data[0]]) * 0x800)
            return data[0]
        with mock.patch.object(sounds, "executable", side_effect=lambda disc: ("EXE", bytes([disc]) * 0x800)), \
                mock.patch.object(sounds.sound, "load_effects", return_value=self.KNOWN) as loaded, \
                mock.patch.object(sounds.sound, "table", side_effect=lambda data, known, fmt:
                                  asked.append((which(data), known[0].name, fmt)) or
                                  rows.get((data[0], known[0].name), known)), \
                mock.patch.object(sounds.sound, "levels", side_effect=lambda data, shorts:
                                  asked.append((which(data), shorts)) or records[data[0]]), \
                mock.patch.object(sounds.voicecode, "code", side_effect=lambda game, exe, played, fmt:
                                  asked.append((game, which(exe.data), played, fmt)) or code[exe.data[0]]), \
                mock.patch.object(sounds, "neighbours", side_effect=lambda exe, table:
                                  asked.append(("neighbours", which(exe.data), table)) or around[exe.data[0]]), \
                mock.patch.object(sounds.reverbcode, "code", side_effect=lambda exe, voiced:
                                  asked.append(("reverb", which(exe.data), voiced)) or ("found", exe.data[0])), \
                mock.patch.object(sounds.reverbcode, "preset", side_effect=lambda exe, found:
                                  asked.append(("preset", which(exe.data), found)) or presets[found[1]]), \
                mock.patch.object(sounds.records, "archives", side_effect=lambda given, of:
                                  opened.append((given, of)) or archives[given[0]]), \
                mock.patch.object(sounds.sound, "sequences", side_effect=lambda data, row:
                                  asked.append(("sequences", which(data), row)) or (0, sequences[data[0]])), \
                mock.patch.object(sounds.sound, "chunks", side_effect=lambda held, names:
                                  asked.append(("chunks", held, tuple(names))) or {held.split(b":")[0].decode(): held}):
            read = sounds.read_sound("ZZ", game, list(discs), list(tables), sequenced, noted)
        loaded.assert_called_once_with("ZZ", game)
        self.assertEqual(opened, [([disc], game) for disc in discs])
        return read, asked

    def refused(self, **given):
        with self.assertRaises(SystemExit) as caught:
            self.read(**given)
        return str(caught.exception)

    def test_the_words_about_the_pitch_table_are_read_where_the_finder_puts_it_and_executables_apart_refused(self):
        read, asked = self.read()
        self.assertEqual((read.around, ("neighbours", 1, 0x8001F000) in asked), ({-1: 0x1234}, True))
        with self.assertRaisesRegex(RuntimeError, "2 candidates for what the discs' executables hold"):
            self.read(discs=(1, 2), around={1: {-1: 0x1234}, 2: {-1: 0x1235}})

    def test_a_level_is_listed_in_the_game_s_order_where_it_has_an_archive_with_none_for_one_of_no_record(self):
        read, _ = self.read()
        self.assertEqual(list(read.levels.items()), [("AA", {"bank": "LOUD", "reverb": 23}), ("BB", None),
                                                    ("CC", {"bank": "MUTE", "reverb": 16}),
                                                    ("DD", {"bank": "LOUD", "reverb": 16})])
        self.assertEqual(self.read(archives={"CC": Lvl(**bank_files("MUTE", BARE))})[0].levels,
                         {"CC": {"bank": "MUTE", "reverb": 16}})

    def test_the_banks_are_the_ones_the_listed_levels_name_each_read_from_its_level_s_own_archive(self):
        read, _ = self.read()
        self.assertEqual(read.banks, {"LOUD": BANK, "MUTE": BARE})
        self.assertEqual(self.read(archives={"CC": Lvl(**bank_files("MUTE", BARE))})[0].banks, {"MUTE": BARE})
        swapped = {"AA": Lvl(**bank_files("LOUD", BARE)), "CC": Lvl(**bank_files("MUTE", BANK))}
        self.assertEqual(self.read(archives=swapped)[0].banks, {"LOUD": BARE, "MUTE": BANK})

    def test_two_copies_of_a_bank_that_differ_are_refused_in_two_levels_archives_or_in_two_discs_of_one(self):
        for other in (bank_files("LOUD", BARE), {**bank_files("LOUD", BANK), "LOUD.VB": b"".join(BARE.bodies)}):
            with self.subTest(other=sorted(other)):
                self.assertIn("a copy of LOUD in an archive of DD's is not the one read before it",
                              self.refused(archives={"AA": Lvl(**bank_files("LOUD", BANK)), "DD": Lvl(**other)}))
                self.assertIn("a copy of LOUD in an archive of AA's is not the one read before it",
                              self.refused(discs=(1, 2), archives={1: {"AA": Lvl(**bank_files("LOUD", BANK))},
                                                                   2: {"AA": Lvl(**other)}}))

    def test_a_bank_is_read_from_every_disc_s_copy_of_its_level_s_archive_that_holds_it(self):
        whole, bare = {"AA": Lvl(**bank_files("LOUD", BANK))}, {"AA": Lvl()}
        for archives in ({1: whole, 2: bare}, {1: bare, 2: whole}, {1: whole, 2: {}}, {1: {}, 2: whole}):
            read, _ = self.read(discs=(1, 2), archives=archives)
            self.assertEqual((read.banks, read.levels), ({"LOUD": BANK}, {"AA": {"bank": "LOUD", "reverb": 23}}))
        self.assertIn("no archive of AA's on the discs given holds its bank LOUD",
                      self.refused(discs=(1, 2), archives={1: bare, 2: bare}))
        self.assertIn("no archive of DD's on the discs given holds its bank LOUD",
                      self.refused(discs=(1, 2), archives={1: {**whole, "DD": Lvl()}, 2: bare}))
        for half in ("LOUD.VH", "LOUD.VB"):
            files = bank_files("LOUD", BANK)
            del files[half]
            self.assertIn("a copy of AA's archive holds one of LOUD's two files",
                          self.refused(discs=(1, 2), archives={1: whole, 2: {"AA": Lvl(**files)}}))

    def test_a_level_s_ender_is_read_beside_it_from_the_archive_they_share(self):
        both = {"AA": Lvl(**bank_files("LOUD", BANK), **bank_files("SOFT", BARE)),
                "CC": Lvl(**bank_files("MUTE", BARE))}
        read, _ = self.read(records={1: {**self.RECORDS, 11: self.SOFT}}, archives=both, game=self.ENDED)
        self.assertEqual(list(read.levels.items()),
                         [("AA", {"bank": "LOUD", "reverb": 23, "ender": {"bank": "SOFT", "reverb": 5}}),
                          ("CC", {"bank": "MUTE", "reverb": 16})])
        self.assertEqual(list(read.levels["AA"]), ["bank", "reverb", "ender"])
        self.assertEqual(read.banks, {"LOUD": BANK, "SOFT": BARE, "MUTE": BARE})
        apart = {1: {"AA": Lvl(**bank_files("LOUD", BANK))}, 2: {"AA": Lvl(**bank_files("SOFT", BARE))}}
        read, _ = self.read(discs=(1, 2), records={disc: {**self.RECORDS, 11: self.SOFT} for disc in (1, 2)},
                            archives=apart, game=self.ENDED)
        self.assertEqual(read.levels, {"AA": {"bank": "LOUD", "reverb": 23, "ender": {"bank": "SOFT", "reverb": 5}}})
        self.assertEqual(read.banks, {"LOUD": BANK, "SOFT": BARE})
        self.assertIn("no archive of AA's on the discs given holds its bank SOFT",
                      self.refused(records={1: {**self.RECORDS, 11: self.SOFT}}, game=self.ENDED))

    def test_an_ender_with_no_record_is_said_to_have_none_and_a_level_has_a_place_for_one_beside_its_own(self):
        read, _ = self.read(game=self.ENDED)
        self.assertEqual(read.levels["AA"], {"bank": "LOUD", "reverb": 23, "ender": None})
        self.assertEqual([short for short, held in read.levels.items() if held and "ender" in held], ["AA"])
        two = {**GAME, "level_short": {**GAME["level_short"], 11: "AA", 12: "AA"}}
        self.assertIn("AA shares its archive with the levels [11, 12]", self.refused(game=two))
        no_own = {**GAME, "level_short": {**GAME["level_short"], 11: "BB"}}
        self.assertIn("BB shares its archive with the levels [11]",
                      self.refused(records={1: {**self.RECORDS, 11: self.SOFT._replace(short="BB")}}, game=no_own))

    def test_a_bank_whose_two_files_go_by_two_names_is_refused(self):
        for vh, vb in (("LOUD.VH", "MUTE.VB"), ("LOUD.VB", "LOUD.VB"), ("LOUD.VH", "LOUD.VH")):
            records = {1: {4: Level("AA", vh, vb, "AASEQ.BSQ", 23)}}
            with self.subTest(vh=vh, vb=vb), self.assertRaises(SystemExit) as caught:
                self.read(records=records, archives={"AA": Lvl(**bank_files("LOUD", BANK))})
            self.assertIn(f"AA's bank is {vh} with {vb}", str(caught.exception))

    def test_the_tables_named_come_back_as_the_discs_hold_them_and_the_players_are_found_by_the_one_they_index(self):
        disc_s, played = [HUM._replace(name="Hi", volume=99)], [ONCE._replace(volume=98)]
        read, asked = self.read(rows={(1, "Hi"): disc_s, (1, "Hum"): played})
        self.assertEqual(read.tables, {"Spoken": disc_s})
        own = ("reverb", "preset", "neighbours")
        self.assertEqual([what for what in asked if len(what) == 3 and what[0] not in own],
                         [(1, "Hum", "<3i3h2x"), (1, "Hi", "<3i3h2x")])
        self.assertEqual([what for what in asked if len(what) == 4], [("ZZ", 1, tuple(played), "<3i3h2x")])
        self.assertEqual([what for what in asked if len(what) == 2], [(1, GAME["level_short"])])
        self.assertEqual(self.read(tables=("SoundEffect",))[0].tables, {"SoundEffect": [HUM, ONCE]})
        self.assertEqual(self.read(tables=())[0].tables, {})

    def test_the_main_volume_is_the_one_both_sides_are_handed(self):
        self.assertEqual(self.read()[0].volume, 100)
        for volumes in ((100, 127), (127, 100)):
            with self.subTest(volumes=volumes), self.assertRaises(SystemExit) as caught:
                self.read(code={1: SimpleNamespace(count=24, volumes=volumes, pitches=0x8001F000)})
            self.assertIn(f"a main volume of {volumes[0]} and {volumes[1]}", str(caught.exception))

    def test_a_library_set_up_with_other_voices_than_the_model_s_is_refused(self):
        with self.assertRaises(SystemExit) as caught:
            self.read(code={1: SimpleNamespace(count=16, volumes=(100, 100), pitches=0x8001F000)})
        self.assertIn("set up with 16 voices, not the model's 24", str(caught.exception))

    def test_the_preset_is_the_one_the_start_sets_read_off_each_disc_s_executable_with_the_voice_s_code(self):
        code = {disc: SimpleNamespace(count=24, volumes=(100, 100), pitches=0x8001F000, disc=disc)
                for disc in (1, 2)}
        read, asked = self.read(discs=(1, 2), code=code)
        self.assertEqual(read.preset, PRESET)
        self.assertEqual([what for what in asked if what[0] in ("reverb", "preset")],
                         [("reverb", 1, code[1]), ("preset", 1, ("found", 1)), ("reverb", 2, code[2]),
                          ("preset", 2, ("found", 2))])
        with self.assertRaisesRegex(RuntimeError, "2 candidates for what the discs' executables hold"):
            self.read(discs=(1, 2), presets={1: PRESET, 2: PRESET._replace(start=0xFE00)})

    def test_discs_whose_executables_differ_on_the_sound_are_refused(self):
        code = SimpleNamespace(count=24, volumes=(100, 100), pitches=0x8001F000)
        self.assertEqual(self.read(discs=(1, 2), records={1: self.RECORDS, 2: dict(self.RECORDS)},
                                   code={1: code, 2: code})[0].volume, 100)
        moved = {**self.RECORDS, 4: self.RECORDS[4]._replace(reverb=24)}
        for records, codes, rows in (({1: self.RECORDS, 2: moved}, {1: code, 2: code}, {}),
                                     ({1: self.RECORDS, 2: self.RECORDS}, {1: code, 2: code}, {(2, "Hi"): [ONCE]}),
                                     ({1: self.RECORDS, 2: self.RECORDS},
                                      {1: code, 2: SimpleNamespace(count=24, volumes=(90, 90),
                                                                   pitches=0x8001F000)}, {})):
            with self.subTest(records=records, codes=codes, rows=rows), \
                    self.assertRaisesRegex(RuntimeError, "2 candidates for what the discs' executables hold"):
                self.read(discs=(1, 2), records=records, code=codes, rows=rows)


class Writing(unittest.TestCase):
    """what is written, the discs' reading answered by hand"""
    HI = HUM._replace(name="Hi", note=60)
    READ = sounds.Read({"SoundEffect": [HUM, ONCE, HI]}, {"LOUD": BANK, "MUTE": BARE},
                       {"AA": {"bank": "LOUD", "reverb": 23}, "BB": None, "DD": {"bank": "LOUD", "reverb": 16}}, 100,
                       PRESET)
    MAP = placed(("AA", [["Lamp"]]), ("BB", [["Fly"]]), ("DD", [[], ["Fly"]]))
    CLASSES = {"voice": Class([HI._replace(name="Hello")], set(), {})}

    @staticmethod
    def entry(sid, **more):
        return {"id": sid.lower(), "map": True, "calls": [{"effect": sid}], **more}

    def write(self, out, cards=None, read=None, data=None, stood=None, sequenced=False, noted=False, calls=()):
        cards = {"Fly": [self.entry("Hi")], "Lamp": [self.entry("Once")]} if cards is None else cards
        asked, said, self.linked = [], io.StringIO(), []
        with tempfile.TemporaryDirectory() as site, \
                mock.patch.object(sounds, "read_sound", side_effect=lambda *args: asked.append(args) or
                                  (read or self.READ)), \
                mock.patch.object(sounds, "class_tables", side_effect=lambda *args: self.linked.append(args) or
                                  self.CLASSES), \
                mock.patch.object(sounds, "census", return_value={**census(data or self.MAP), "calls": list(calls)}), \
                mock.patch.dict(voice.BUILDS, {"ZZ": voice.BUILDS["AO"]}), \
                mock.patch.dict(sequencer.BUILDS, {"ZZ": sequencer.BUILDS["AO"]}), contextlib.redirect_stdout(said):
            (Path(site) / "map_data_zz.json").write_text(json.dumps(data or self.MAP))
            (Path(site) / sounds.CATALOGUE).write_text(json.dumps({"ZZ": {
                kind: {"sounds": entries, **({"stands": stood[kind]} if kind in (stood or {}) else {})}
                for kind, entries in cards.items()}}))
            dst = sounds.write_sounds("ZZ", GAME, ["one", "two"], out, Path(site))
        self.assertEqual(asked, [("ZZ", GAME, ["one", "two"], {"SoundEffect"}, sequenced, noted)])
        return dst, said.getvalue()

    def test_a_sequence_an_entry_asks_for_is_read_off_the_discs_and_its_file_written_named_for_its_bytes(self):
        tune = sequencer.chunk([(0, bytes([0xC0, 2])), (10, bytes([0x90, 57, 100])), (10, bytes([0x90, 57, 0]))])
        record = Sequence("TUNE.SEQ", 0, 0, 40, 0, -1)
        read = self.READ._replace(sequences=[record], chunks={"DD": {"TUNE.SEQ": tune}})
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "site"
            _, said = self.write(out, {"Fly": [self.entry("seq/TUNE")], "Lamp": [self.entry("Once")]}, read,
                                 sequenced=True)
            with mock.patch.dict(voice.BUILDS, {"ZZ": voice.BUILDS["AO"]}), \
                    mock.patch.dict(sequencer.BUILDS, {"ZZ": sequencer.BUILDS["AO"]}):
                doc, texts, files = sounds.index("ZZ", GAME, {"Once": (ONCE, mapped("Lamp"))}, self.READ.banks,
                                                 self.READ.levels, 100, PRESET, self.MAP, census(self.MAP), None,
                                                 {"seq/TUNE": (record, mapped("Fly"))}, read.chunks)
            file = f"sounds/zz/{hashlib.sha1(tune).hexdigest()[:12]}.seq"
            self.assertEqual(doc["sounds"]["seq/TUNE"]["file"], file)
            self.assertEqual(self.held(out), {"sounds_zz.json": json.dumps(doc, indent=1).encode(), **files,
                                              **{held: text.encode() for held, text in texts.items()}})
            self.assertEqual(files[file], tune)
            bodies = [body for held, body in files.items() if held.endswith(".vb")]
            self.assertIn(f"bodies: {len(bodies)}, {sum(map(len, bodies))} bytes; sequences: 1, {len(tune)} bytes;",
                          said)
            self.assertIn("bodies: 2, 96 bytes; sequences: 0, 0 bytes;", self.write(out)[1])
            self.assertFalse((out / file).exists(), "a sequence no entry asks for goes")

    def test_a_note_an_entry_asks_for_is_its_calls_bank_program_and_note_keyed_in_the_bank_opened_first(self):
        call = {"function": "f", "at": 1, "routine": "note", "bank": 0, "program": 2, "note": 57, "volume": 90,
                "low": 0, "high": 0}
        read = self.READ._replace(opened=BANK)
        hum = {"id": "hum", "calls": [{"call": "f@1", "routine": "note", "effect": "note/hum", "volume": 90}]}
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "site"
            self.write(out, {"Fly": [hum], "Lamp": [self.entry("Once")]}, read, noted=True, calls=[call])
            index = json.loads((out / "sounds_zz.json").read_text())
            self.assertEqual(index["sounds"]["note/hum"], {"bank": "MONK", "program": 2, "note": 57, "in": ["MONK"],
                                                           "silent": [], "recordings": [["MONK"]]})
            self.assertEqual(sorted(index["banks"]), ["LOUD", "MONK"])
            self.assertEqual(json.loads((out / index["banks"]["MONK"]).read_text())["keys"], {"2/57": [0, 1]})

    @staticmethod
    def held(out):
        return {p.relative_to(out).as_posix(): p.read_bytes() for p in sorted(out.rglob("*")) if p.is_file()}

    def test_it_writes_the_index_a_file_for_each_bank_it_names_and_a_file_for_each_body_those_name(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "site"
            dst, said = self.write(out)
            self.assertEqual(dst, out / "sounds_zz.json")
            with mock.patch.dict(voice.BUILDS, {"ZZ": voice.BUILDS["AO"]}):
                doc, texts, files = sounds.index("ZZ", GAME, {"Once": (ONCE, mapped("Lamp")),
                                                              "Hi": (self.HI, mapped("Fly"))},
                                                 self.READ.banks, self.READ.levels, 100, PRESET, self.MAP,
                                                 census(self.MAP))
            self.assertEqual(self.held(out), {"sounds_zz.json": json.dumps(doc, indent=1).encode(), **files,
                                              **{file: text.encode() for file, text in texts.items()}})
            self.assertEqual(files, {name(ONE): ONE, name(TWO): TWO})
            self.assertEqual((list(doc["sounds"]), list(doc["banks"])), (["Hi", "Once"], ["LOUD"]))
            self.assertIn("sounds: 2; banks: 1; bodies: 2, 96 bytes", said)
            self.assertIn("removed from it: 0", said)
            self.assertIn("sounds: 1; banks: 1; bodies: 2, 80 bytes", self.write(out, {"Fly": [self.entry("Hum")]})[1])

    def test_which_objects_stand_where_is_read_off_the_site_s_map_wherever_the_sound_is_written(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            (out / "map_data_zz.json").write_text(json.dumps(placed(("AA", [[]]), ("BB", [[]]))))
            self.write(out)
            self.assertEqual(sorted(json.loads((out / "sounds_zz.json").read_text())["sounds"]), ["Hi", "Once"])
            with self.assertRaises(SystemExit) as caught:
                self.write(out, data=placed(("AA", [["Fly"]]), ("BB", [[]])))
            self.assertIn("Lamp is to ask for Once, and the map's data places none", str(caught.exception))
            with mock.patch.object(sounds, "catalogue", return_value={"Lamp": [self.entry("Once")]}), \
                    mock.patch.object(sounds, "read_sound", return_value=self.READ), \
                    mock.patch.object(sounds, "census", return_value=census(self.MAP)), \
                    self.assertRaises(FileNotFoundError) as missed:
                sounds.write_sounds("ZZ", GAME, ["one", "two"], out)
            self.assertEqual(Path(missed.exception.filename), SITE / "map_data_zz.json")

    def test_a_maker_s_sound_is_written_where_the_site_s_catalogue_says_it_stands(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            cards = {"Maker": [{"id": "hi", "calls": [{"effect": "Hi"}]}]}
            for stand, banks in (({"from": ["Lamp"]}, ["LOUD"]), ({"from": ["Fly"]}, ["LOUD"]),
                                 ({"except": ["AA", "DD"]}, [])):
                with self.subTest(stand=stand):
                    if banks:
                        self.write(out, cards, stood={"Maker": stand})
                        held = json.loads((out / "sounds_zz.json").read_text())["sounds"]["Hi"]
                        self.assertEqual(held["in"] + held["silent"], banks)
                        continue
                    with self.assertRaises(SystemExit) as caught:
                        self.write(out, cards, stood={"Maker": stand})
                    self.assertIn("Hi is asked for under no bank", str(caught.exception))

    def test_it_leaves_the_folder_what_it_names_and_what_an_overlay_of_the_game_beside_it_names(self):
        kept, theirs, other = "sounds/zz/aaaaaaaaaaaa.vb", "sounds/zz/bbbbbbbbbbbb.vb", "sounds/yy/cccccccccccc.vb"
        stale = ["sounds/zz/000000000000.vb", "sounds/zz/deep/000000000000.vb", "sounds/zz/notes.txt", theirs,
                 "sounds/zz/cccccccccccc.vb", name(ONE).upper().replace("SOUNDS/ZZ", "sounds/zz").replace(".VB", ".vb")]
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            for rel in [kept, other, name(TWO), *stale]:
                (out / rel).parent.mkdir(parents=True, exist_ok=True)
                (out / rel).write_bytes(b"old")
            (out / "release_zz_eu.json").write_text(json.dumps({"paths": {"AA/1": {"sounds": [{"file": kept}]}},
                                                                "other": other}))
            (out / "release_yy_eu.json").write_text(json.dumps({"file": theirs}))
            (out / "music_zz.json").write_text(json.dumps({"file": "sounds/zz/000000000000.vb"}))
            before = self.held(out)
            _, said = self.write(out)
            after = self.held(out)
            index = json.loads(after["sounds_zz.json"])
            banks = set(index["banks"].values())
            self.assertEqual({rel for rel in after if rel.startswith("sounds/")},
                             {kept, other, name(ONE), name(TWO), *banks})
            self.assertEqual(sorted(p.name for p in (out / "sounds/zz").iterdir()),
                             sorted(Path(rel).name for rel in (kept, name(ONE), name(TWO), "banks")))
            self.assertEqual((after[kept], after[other], after[name(ONE)], after[name(TWO)]), (b"old", b"old", ONE, TWO))
            for rel in ("release_zz_eu.json", "release_yy_eu.json", "music_zz.json"):
                self.assertEqual(after[rel], before[rel])
            self.assertIn("removed from it: 6", said)

    def test_a_run_that_writes_no_bank_leaves_no_folder_of_banks(self):
        quiet = HUM._replace(name="Quiet", program=3)
        read = sounds.Read({"SoundEffect": [quiet]}, self.READ.banks, self.READ.levels, 100, PRESET)
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            self.write(out)
            self.assertTrue((out / "sounds/zz/banks").is_dir())
            _, said = self.write(out, {"Fly": [self.entry("Quiet")]}, read)
            index = json.loads((out / "sounds_zz.json").read_text())
            self.assertEqual((index["banks"], index["sounds"]["Quiet"]["silent"]), ({}, ["LOUD"]))
            self.assertEqual(list((out / "sounds/zz").iterdir()), [])
            self.assertIn("sounds: 1; banks: 0; bodies: 0, 0 bytes", said)

    def test_a_second_run_writes_the_same_bytes_and_removes_nothing(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            self.write(out)
            first = self.held(out)
            _, said = self.write(out)
            self.assertEqual(self.held(out), first)
            self.assertIn("removed from it: 0", said)

    def test_a_sound_is_the_row_of_the_main_table_its_id_names_and_a_pending_entry_asks_for_none(self):
        twice = sounds.Read({"SoundEffect": [HUM, ONCE, HUM._replace(note=60)]}, self.READ.banks, self.READ.levels,
                            100, PRESET)
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            self.write(out, {"Fly": [self.entry("Hi"), self.entry("Ho", pending="M5")]})
            self.assertEqual(list(json.loads((out / "sounds_zz.json").read_text())["sounds"]), ["Hi"])
            self.write(out, {"Fly": [self.entry("Hum#2")]}, twice)
            self.assertEqual(json.loads((out / "sounds_zz.json").read_text())["sounds"]["Hum#2"]["note"], 60)
            for sid, read in (("Ho", None), ("Hum", twice), ("Hum#0", None), ("Hum#1", twice), ("Hum#9", twice),
                              ("spoken/0", None), ("voice/1", None), ("seq/BELL", None), ("note/hum", None)):
                with self.subTest(sid=sid), self.assertRaises(SystemExit) as caught:
                    self.write(out, {"Fly": [self.entry(sid)]}, read)
                self.assertIn(f"sound: {sid} is", str(caught.exception))

    def test_a_class_s_row_is_read_off_the_discs_only_where_the_catalogue_asks_for_one_and_carried_as_any_other(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            self.write(out)
            hi = json.loads((out / "sounds_zz.json").read_text())["sounds"]["Hi"]
            self.assertEqual(self.linked, [])
            self.write(out, {"Fly": [self.entry("voice/0")], "Lamp": [self.entry("Once")]})
            self.assertEqual(self.linked, [("ZZ", ["one", "two"])])
            self.assertEqual(json.loads((out / "sounds_zz.json").read_text())["sounds"], {
                "Once": json.loads((out / "sounds_zz.json").read_text())["sounds"]["Once"], "voice/0": hi})

    def test_what_the_reading_of_the_discs_refuses_is_refused_with_why_and_nothing_is_written(self):
        for refusal in (RuntimeError("0 candidates for the voices' levels, expected one"),
                        ValueError("the work area of mode 4 starts at 0x10000, off the SPU's memory")):
            with self.subTest(refusal=refusal), tempfile.TemporaryDirectory() as tmp:
                with mock.patch.object(sounds, "catalogue", return_value={"Lamp": [self.entry("Once")]}), \
                        mock.patch.object(sounds, "read_sound", side_effect=refusal), \
                        self.assertRaises(SystemExit) as caught:
                    sounds.write_sounds("ZZ", GAME, ["one"], Path(tmp))
                self.assertEqual(list(Path(tmp).iterdir()), [])
                self.assertEqual(str(caught.exception), f"sound: {refusal}")
        refusal = RuntimeError("the table of voice at EXE 0x80089944 is not the one at D1.OVL 0x800d22a4")
        with tempfile.TemporaryDirectory() as tmp:
            with mock.patch.object(sounds, "catalogue", return_value={"Lamp": [self.entry("voice/0")]}), \
                    mock.patch.object(sounds, "read_sound", return_value=self.READ), \
                    mock.patch.object(sounds, "class_tables", side_effect=refusal), \
                    self.assertRaises(SystemExit) as caught:
                sounds.write_sounds("ZZ", GAME, ["one"], Path(tmp))
            self.assertEqual((list(Path(tmp).iterdir()), str(caught.exception)), ([], f"sound: {refusal}"))


class Switch(unittest.TestCase):
    """build_map.py --emit-sound"""
    MINE = {"AE": {"Mine": [{"id": "tick", "calls": [{"effect": "RedTick"}]}]}}

    def run_tool(self, *argv, cards=None):
        calls, said = [], io.StringIO()
        with mock.patch.object(sys, "argv", ["build_map.py", *argv]), \
                mock.patch.dict("os.environ", {"ODDWORLD_DISC_AO": "", "ODDWORLD_DISC_AE": ""}), \
                mock.patch.object(build_map, "catalogue", side_effect=lambda game_key: (cards or {}).get(game_key, {})), \
                mock.patch.object(build_map, "Disc", side_effect=lambda image: f"disc of {image}"), \
                mock.patch.object(build_map, "write_sounds", side_effect=lambda *args: calls.append(args)), \
                mock.patch.object(build_map, "ensure_tools", side_effect=AssertionError("a build went on")), \
                contextlib.redirect_stdout(said), contextlib.redirect_stderr(io.StringIO()):
            build_map.main()
        return calls, said.getvalue()

    def test_a_game_whose_catalogue_asks_for_no_sound_is_said_to_write_nothing_before_a_disc_is_asked_for(self):
        pending = {"AE": {"Mine": [{"id": "later", "pending": "M5", "calls": [{"effect": "RedTick"}]}]}}
        for cards in ({"AO": {"HintFly": [{"id": "hum", "calls": [{"effect": "HintFly"}]}]}}, pending):
            calls, said = self.run_tool("--game", "AE", "--emit-sound", cards=cards)
            self.assertEqual(calls, [])
            self.assertEqual(said, "AE: soundcards.json lists no sound of it a card offers, so no sound is written\n")

    def test_a_game_whose_catalogue_asks_for_a_sound_is_written_from_its_discs_and_nothing_else_is_built(self):
        with tempfile.TemporaryDirectory() as tmp:
            calls, said = self.run_tool("--game", "AE", "--emit-sound", "--disc", "one.bin", "two.bin", "--out", tmp,
                                        cards=self.MINE)
            self.assertEqual(said, "")
            self.assertEqual(len(calls), 1)
            game_key, game, discs, out = calls[0]
            self.assertEqual((game_key, discs, out), ("AE", ["disc of one.bin", "disc of two.bin"], Path(tmp)))
            self.assertEqual((game["sounds_file"], game["sounds_dir"]), ("sounds_ae.json", "sounds/ae"))
        with self.assertRaises(SystemExit) as caught:
            self.run_tool("--game", "AE", "--emit-sound", cards=self.MINE)
        self.assertEqual(caught.exception.code, 2)

    def test_a_build_goes_on_whatever_the_catalogue_asks_for(self):
        for cards in ({}, self.MINE):
            with self.subTest(cards=cards), self.assertRaisesRegex(AssertionError, "a build went on"):
                self.run_tool("--game", "AE", "--disc", "one.bin", "two.bin", cards=cards)


if __name__ == "__main__":
    unittest.main()
