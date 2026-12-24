"""Tests for the check of the sprite sheets against the discs, a stand-in for the builder's cutting of them: what
passes, how each kind of difference is told, and what the builder is handed."""

import contextlib
import io
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path[:0] = [str(Path(__file__).resolve().parents[1])]

import sprite_sheets  # noqa: E402
from oddmap.games import game_setup  # noqa: E402

SHEETS = "cams/ae/sprites"
TABLE = {"sheets": {"Slig": f"{SHEETS}/Slig.1.png", "Font": f"{SHEETS}/Font.2.png"}, "shared": ["Font"],
         "anims": {"Slig_Idle": {"fps": 2, "frames": [["Slig", 0, 0, 8, 9]]}, "Slig_Walk": {"fps": 1, "frames": []}},
         "dice": [3, 1, 2], "font": {"sheet": "Font", "w": 4, "h": 5}, "abe": {"MI": {"1": [30, 40]}},
         "links": {"MI": {"1": [[-1, 1], [0, -1]]}}}
SITE = {"sprites_ae.json": json.dumps(TABLE, indent=1).encode(), f"{SHEETS}/Slig.1.png": b"slig",
        f"{SHEETS}/Font.2.png": b"font"}


def table(**parts):
    """the site's table with some of its parts replaced, as the builder writes one"""
    return {"sprites_ae.json": json.dumps({**TABLE, **parts}, indent=1).encode()}


def write(root, files):
    for name, data in files.items():
        (root / name).parent.mkdir(parents=True, exist_ok=True)
        (root / name).write_bytes(data)


class Held(unittest.TestCase):
    def setUp(self):
        held = tempfile.TemporaryDirectory()
        self.addCleanup(held.cleanup)
        self.site = Path(held.name)
        write(self.site, SITE)
        self.handed = []

    def asked(self, cut=SITE, argv=("--disc", "made.bin")):
        """what a run prints and what it ends on, the builder's cutting giving the files named"""
        def cutting(game, levels, out, sheets, abe=None, links=None):
            self.handed.append((game, levels, out, sheets, abe, links))
            write(out, cut)
        out, ended = io.StringIO(), None
        with mock.patch.object(sprite_sheets, "Disc", str), mock.patch.object(sprite_sheets, "SITE", self.site), \
                mock.patch.object(sprite_sheets.records, "archives", lambda discs, game: {"MI": discs, "BA": game}), \
                mock.patch.object(sprite_sheets.image, "ensure_oxipng"), \
                mock.patch.object(sprite_sheets.sprites, "write_sprites", autospec=True, side_effect=cutting), \
                contextlib.redirect_stdout(out):
            try:
                sprite_sheets.main(["--game", "AE", *argv])
            except SystemExit as e:
                ended = e.code
        return out.getvalue(), ended

    def test_the_site_s_files_as_the_discs_give_them_pass(self):
        self.assertEqual(self.asked(),
                         ("AE: the sheets and their table are what the discs give, byte for byte\n", None))

    def test_each_file_the_two_do_not_both_hold_byte_for_byte_is_named_the_table_s_parts_with_it(self):
        def without(name):
            return {held: data for held, data in SITE.items() if held != name}
        slig = {**TABLE["anims"], "Slig_Idle": {"fps": 3, "frames": [["Slig", 0, 0, 8, 9]]}}
        fewer = {"Slig_Idle": TABLE["anims"]["Slig_Idle"]}
        turned = dict(reversed(TABLE["anims"].items()))
        for cut, said in (
                ({**SITE, **table(anims=slig)}, ["sprites_ae.json: anims Slig_Idle"]),
                ({**SITE, **table(anims=fewer)}, ["sprites_ae.json: anims Slig_Walk"]),
                ({**SITE, **table(anims={**TABLE["anims"], "Slig_Run": {}})}, ["sprites_ae.json: anims Slig_Run"]),
                ({**SITE, **table(anims=turned)}, ["sprites_ae.json: the order of its parts"]),
                ({**SITE, **table(dice=[3, 2, 1], font={**TABLE["font"], "w": 6})},
                 ["sprites_ae.json: dice, font w"]),
                ({**SITE, f"{SHEETS}/Slig.1.png": b"gils"}, [f"{SHEETS}/Slig.1.png: other bytes"]),
                (without(f"{SHEETS}/Font.2.png"), [f"{SHEETS}/Font.2.png: the site alone"]),
                (without("sprites_ae.json"), ["sprites_ae.json: the site alone"]),
                ({**SITE, f"{SHEETS}/More.3.png": b"more"}, [f"{SHEETS}/More.3.png: the discs alone"]),
                ({**without(f"{SHEETS}/Slig.1.png"), f"{SHEETS}/Slig.4.png": b"new",
                  **table(sheets={**TABLE["sheets"], "Slig": f"{SHEETS}/Slig.4.png"})},
                 ["sprites_ae.json: sheets Slig", f"{SHEETS}/Slig.1.png: the site alone",
                  f"{SHEETS}/Slig.4.png: the discs alone"])):
            said.append(f"AE: {len(said)} files are not what the discs give")
            self.assertEqual(self.asked(cut), ("", "\n".join(said)))

    def test_the_builder_cuts_the_levels_in_order_into_a_folder_thrown_away_handed_what_the_map_s_data_gives(self):
        self.asked({**SITE, f"{SHEETS}/More.3.png": b"more"}, ("--disc", "1.bin", "2.bin"))
        (game, levels, out, sheets, abe, links), = self.handed
        self.assertEqual((game, levels, sheets), ("AE", [("BA", game_setup("AE")), ("MI", ["1.bin", "2.bin"])], SHEETS))
        self.assertEqual((abe, links), (TABLE["abe"], TABLE["links"]))
        self.assertFalse(out.exists())
        self.assertEqual({path.relative_to(self.site).as_posix(): path.read_bytes()
                          for path in self.site.rglob("*") if path.is_file()}, SITE)

    def test_a_table_with_no_abe_and_no_links_hands_the_builder_none(self):
        bare = {**SITE, "sprites_ae.json": json.dumps({"anims": TABLE["anims"]}).encode()}
        write(self.site, bare)
        self.assertIsNone(self.asked(bare)[1])
        self.assertEqual(self.handed[0][4:], (None, None))

    def test_the_discs_are_those_named_or_the_variable_s_and_a_run_with_neither_is_refused_naming_it(self):
        with mock.patch.dict(os.environ, {"ODDWORLD_DISC_AE": os.pathsep.join(["1.bin", "2.bin"])}):
            self.asked(argv=())
            self.asked(argv=("--disc", "3.bin"))
        self.assertEqual([dict(levels)["MI"] for _, levels, *_ in self.handed], [["1.bin", "2.bin"], ["3.bin"]])
        said = io.StringIO()
        with mock.patch.dict(os.environ, {"ODDWORLD_DISC_AE": ""}), contextlib.redirect_stderr(said):
            self.assertEqual(self.asked(argv=())[1], 2)
        self.assertIn("pass --disc or set $ODDWORLD_DISC_AE", said.getvalue())

    def test_another_oxipng_than_the_committed_images_is_refused_before_a_disc_is_read(self):
        with mock.patch.object(sprite_sheets.image, "ensure_oxipng", side_effect=SystemExit("oxipng 1")), \
                mock.patch.object(sprite_sheets, "Disc") as disc, self.assertRaises(SystemExit) as caught:
            sprite_sheets.main(["--game", "AO", "--disc", "made.bin"])
        self.assertEqual((str(caught.exception), disc.called), ("oxipng 1", False))


if __name__ == "__main__":
    unittest.main()
