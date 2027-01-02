"""What the run of one object is told as, and what it is asked with, over a
made-up game's screen: stdlib only, no disc."""

import contextlib
import io
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import object_run  # noqa: E402
from oddmap import world  # noqa: E402
from oddmap.world import Asked, Picture, Tick  # noqa: E402

TILE = Picture("tile", None, None, False, None, 30, (1, 2, 3), None, (0, 0, 368, 240))
BEE = Picture("sprite", (61, 3), 2, True, None, 38, (105, 105, 105), 0, (5, 6, 8, 9))
NAMES = {(61, 3): ["Bee_Swarm", "Bee_Swarm@Red"]}


class Told(unittest.TestCase):
    def test_a_picture_is_told_by_its_animation_or_its_texels_or_what_it_is(self):
        self.assertEqual(object_run.told(BEE, NAMES),
                         "Bee_Swarm frame 2 mirrored, layer 38, 105,105,105, half of both, at 5,6 8,9")
        self.assertEqual(object_run.told(BEE._replace(flip=False, blend=1), {}),
                         "61 3 frame 2, layer 38, 105,105,105, added, at 5,6 8,9")
        self.assertEqual(object_run.told(BEE._replace(art=None, flip=False, cut=(11, 57), blend=3), NAMES),
                         "texels at 11,57, layer 38, 105,105,105, a quarter added, at 5,6 8,9")
        self.assertEqual(object_run.told(TILE._replace(kind="face", rgb=((1, 2, 3), (4, 5, 6))), NAMES),
                         "face, layer 30, 1,2,3 4,5,6, at 0,0 368,240")

    def test_a_tick_has_a_line_where_what_it_draws_changes_or_it_asks_makes_or_ends_anything(self):
        ticks = [Tick([], [], [], [], []), Tick([], [], [TILE], [], []), Tick([], [], [TILE], [], [7]),
                 Tick([95, 0], [22], [TILE], [Asked("slog", (-2146304000, 6), 4), Asked("stop", (), 4)], []),
                 Tick([], [], [], [], [])]
        tile = "tile, layer 30, 1,2,3, at 0,0 368,240"
        self.assertEqual(list(object_run.lines(ticks, {95: "bee swarm"}, NAMES, "AE")), [
            "    1  draws nothing", f"    2  {tile}", "    4  makes bee swarm", "       makes an object of no type",
            "       asks slog(object, word 6) in 0x4", "       asks stop() in 0x4", "       ends 22", "    5  draws nothing"])


class Asking(unittest.TestCase):
    def run_over(self, *argv, lacking=()):
        """what a run prints of a game that places a well at two places of a path, with what it did to its screen"""
        did = []
        words = {3: b"three", 7: b"seven"}
        screen = SimpleNamespace(game="the game", levels="the levels", lacking=list(lacking),
                                 enter=lambda placed, **said: did.append((placed.place, said)),
                                 build=lambda *given: did.append(given) or [22],
                                 tick=lambda: Tick([], [], [TILE], [], []))
        placed = [SimpleNamespace(short="F1", path=path, place=place, words=words.get(place))
                  for path, place in ((1, 2), (5, 3), (5, 7))]
        edited = mock.Mock(return_value=b"edited")
        out = io.StringIO()
        with mock.patch.object(object_run, "Disc", str), \
                mock.patch.object(object_run.records, "placed", lambda discs, game, names: placed), \
                mock.patch.object(world.World, "read", lambda discs, game: screen), \
                mock.patch.object(world, "names", lambda game: NAMES), \
                mock.patch.object(world, "edited", edited), \
                mock.patch.object(world, "corner", lambda game, placed: (1000, 500)), \
                mock.patch.object(object_run, "load_enum_labels", lambda key, game: ({"Types": {22: "well"}}, set())), \
                contextlib.redirect_stdout(out):
            object_run.main([*argv, "--game", "AO", "--disc", "disc"])
        return out.getvalue().splitlines(), did, edited.call_args, placed

    def test_the_first_of_a_type_a_path_places_is_run_from_its_own_place_in_the_dice(self):
        said, did, edited, placed = self.run_over("F1", "5", "Well", "--ticks", "3")
        self.assertEqual(said, ["F1 P5 #3 Well builds well", "    1  tile, layer 30, 1,2,3, at 0,0 368,240"])
        self.assertEqual(did, [(3, dict(seed=3, on=[], dice=None)), ("Well", placed[1], b"edited")])
        self.assertEqual(edited, mock.call("the game", b"three"))

    def test_one_is_run_by_its_place_stood_and_set_otherwise_with_switches_on_and_dice_of_one_number(self):
        said, did, edited, _placed = self.run_over(
            "F1", "5", "Well", "--place", "7", "--at", "12", "34", "--set", "switch_id=0x10", "scale=1", "--on", "4", "5",
            "--abe", "-300", "-150", "--seed", "9", "--dice", "0", "--ticks", "1", lacking=["Anim 60"])
        self.assertEqual((said[0], said[-1]), ("F1 P5 #7 Well builds well",
                                               "asked for and in no file its screen loads: Anim 60"))
        self.assertEqual(did[0], (7, dict(seed=9, on=[4, 5], dice=0, abe=(700, 350))))
        self.assertEqual(edited, mock.call("the game", b"seven", x1=1012, y1=534, switch_id=16, scale=1))

    def test_what_no_path_places_and_what_sets_no_number_are_refused(self):
        with self.assertRaisesRegex(SystemExit, "AO: F1 P5 places no Well at 4"):
            self.run_over("F1", "5", "Well", "--place", "4")
        with contextlib.redirect_stderr(io.StringIO()) as said, self.assertRaises(SystemExit):
            self.run_over("F1", "5", "Well", "--set", "scale")
        self.assertIn("scale sets no field to a number", said.getvalue())


if __name__ == "__main__":
    unittest.main()
