"""The comparison of what the map draws with what a disc draws, over pictures
and screens made up: stdlib only, no disc and no Node."""

import contextlib
import io
import struct
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import object_verify as v  # noqa: E402
from oddmap import world  # noqa: E402
from oddmap.games import game_setup  # noqa: E402
from oddmap.r3000 import Fault  # noqa: E402
from oddmap.records import Placed  # noqa: E402
from oddmap.tlv import walk_obj_region  # noqa: E402

BEE = world.Picture("sprite", (61, 3), 2, False, None, 38, (105, 105, 105), 0, (5, 6, 8, 9))
TILE = world.Picture("tile", None, None, False, None, 39, (25, 0, 0), 1, (0, 0, 368, 240))
RING = world.Picture("face", None, None, False, None, 39, (0, 90, 0), 1, (1, 2, 9, 2, 3, 8, 7, 8))
NAMES = {(61, 3): ["Bee_Swarm"]}
GAME = game_setup("AO")
LIFT = next(kind for kind, name in GAME["tlv_names"].items() if name == "LiftMudokon")


def told(p):
    """a picture as the map's side tells it"""
    return {**p._asdict(), "art": p.art and NAMES[p.art][0], "at": list(p.at), "rgb": list(p.rgb)}


def record(**fields):
    """a lift Mudokon's record at 1300,200, placed in the cell of a path's second column"""
    fmt = GAME["tlv"]
    bare = struct.pack("<BBhIhh2h4h", 4, 0, fmt["header_len"] + 24, LIFT, 0, 0, 1300, 200, 1300, 200, 1320, 230) + bytes(24)
    words = world.edited(GAME, bare, **fields)
    return Placed("F1", 2, 5, walk_obj_region(words, 0, len(words), GAME, {})[0], words, 1, 8, b"", {})


class Pictures(unittest.TestCase):
    def setUp(self):
        v.ready.update(names=NAMES, arts={"Bee_Swarm": (61, 3)})
        self.addCleanup(v.ready.clear)

    def test_a_picture_shows_that_reaches_the_screen_has_a_size_and_adds_a_colour(self):
        for p, shows in [(BEE, True), (TILE, True), (RING, True), (BEE._replace(at=(-3, 6, 0, 9)), False),
                         (BEE._replace(at=(-3, 6, 1, 9)), True), (BEE._replace(at=(368, 6, 371, 9)), False),
                         (BEE._replace(at=(5, 240, 8, 243)), False), (BEE._replace(at=(5, -3, 8, 0)), False),
                         (BEE._replace(at=(5, 6, 8, 6)), False), (BEE._replace(at=(366, 229, 368, 239)), False),
                         (BEE._replace(at=(364, 229, 368, 239)), True), (TILE._replace(rgb=(0, 0, 0)), False),
                         (TILE._replace(rgb=(0, 0, 0), blend=0), True)]:
            self.assertEqual(v.seen(p), shows, p)

    def test_a_polygon_is_the_same_from_whichever_corner_it_is_told(self):
        corners = [(1, 2), (9, 2), (3, 8), (7, 8)]
        turned = RING._replace(at=tuple(c for k in (3, 2, 1, 0) for c in corners[k]))
        bow = RING._replace(at=tuple(c for k in (0, 1, 3, 2) for c in corners[k]))
        self.assertEqual(v.filled(turned), v.filled(RING))
        self.assertNotEqual(v.filled(bow), v.filled(RING))
        shaded = RING._replace(rgb=((1, 1, 1), (2, 2, 2), (3, 3, 3), (4, 4, 4)))
        self.assertEqual(v.filled(shaded._replace(at=turned.at, rgb=shaded.rgb[::-1])), v.filled(shaded))
        self.assertNotEqual(v.filled(shaded._replace(at=turned.at)), v.filled(shaded))
        self.assertEqual([v.filled(p) for p in (BEE, TILE)], [BEE, TILE])

    def test_the_maps_side_is_read_as_the_discs_is(self):
        shaded = RING._replace(rgb=((1, 1, 1), (2, 2, 2), (3, 3, 3), (4, 4, 4)))
        for p in (BEE, TILE, RING, BEE._replace(art=None, frame=None, cut=(11, 57)), shaded):
            self.assertEqual(v.ours(told(p), v.ready["arts"]), p)

    def test_ticks_part_by_what_is_left_once_those_alike_are_paired(self):
        later = BEE._replace(frame=3, at=(5, 7, 8, 10))
        self.assertEqual(v.parted([BEE, TILE, BEE], [TILE, BEE, BEE], ()), ([], 0))
        self.assertEqual(v.parted([BEE, TILE], [TILE, later], ()),
                         ([("Bee_Swarm has another frame and at", BEE, later)], 0))
        self.assertEqual(v.parted([BEE, TILE], [RING], ()),
                         ([("the disc alone draws Bee_Swarm", BEE, None), ("the disc alone draws a tile", TILE, None),
                           ("the map alone draws a face", None, v.filled(RING))], 0))
        far = BEE._replace(frame=7, layer=1, at=(90, 90, 99, 99))
        self.assertEqual(v.parted([BEE], [far, later], ())[0][0], ("Bee_Swarm has another frame and at", BEE, later))
        self.assertEqual(v.name(BEE._replace(art=(7, 0))), "7 0")
        self.assertEqual(v.name(BEE._replace(art=None, cut=(1, 2))), "a glyph")

    def test_a_picture_may_stand_off_by_as_much_as_it_is_allowed_and_no_other_way(self):
        higher = BEE._replace(at=(5, 5, 8, 8))
        self.assertEqual(v.parted([higher], [BEE], v.HIGHER), ([], 1))
        self.assertEqual(len(v.parted([BEE], [higher], v.HIGHER)[0]), 1)
        self.assertEqual(len(v.parted([higher._replace(layer=5)], [BEE], v.HIGHER)[0]), 1)
        self.assertEqual(v.parted([RING._replace(at=tuple(c + 1 for c in RING.at))], [RING], v.RIDES), ([], 1))


class Runs(unittest.TestCase):
    def setUp(self):
        self.did, self.ticks = [], iter(())
        screen = SimpleNamespace(game=GAME, enter=lambda q, **given: self.did.append((q.place, given)),
                                 build=lambda *given: self.did.append(given),
                                 tick=lambda: SimpleNamespace(pictures=next(self.ticks)))
        v.ready.update(screen=screen, names=NAMES, arts={"Bee_Swarm": (61, 3)})
        self.addCleanup(v.ready.clear)

    def ran(self, disc, drawn, held=v.STILL, **case):
        self.ticks = iter(disc)
        q = record()
        made = v.Case(**{**dict(placed=q, words=q.words, said="", beside=(q,), dice=None, ticks=len(drawn)), **case})
        return v.run(made, held, [[told(p) for p in tick] for tick in drawn])

    def test_a_run_parts_at_its_first_unlike_tick(self):
        later = BEE._replace(frame=3)
        self.assertEqual(self.ran([[BEE], [BEE, TILE]], [[BEE], [TILE, BEE]]), (None, 0, 3))
        self.assertEqual(self.ran([[BEE], [BEE], [TILE]], [[BEE], [later], [BEE]]),
                         ((2, ("Bee_Swarm has another frame", BEE, later)), 0, 2))

    def test_what_is_left_out_is_looked_for_on_neither_side(self):
        for less in ("tile", "Bee_Swarm"):
            held = v.Held(less=(less,))
            self.assertEqual(self.ran([[BEE, TILE]], [[TILE if less == "Bee_Swarm" else BEE]], held), (None, 0, 1))

    def test_a_picture_may_stand_a_row_off_or_keep_its_tint_in_its_palette_where_its_type_says_so(self):
        higher, pale = BEE._replace(at=(5, 5, 8, 8)), BEE._replace(rgb=(127, 127, 127))
        self.assertEqual(self.ran([[higher]], [[BEE]], v.STANDS), (None, 1, 1))
        self.assertIsNotNone(self.ran([[higher]], [[BEE]])[0])
        self.assertIsNone(self.ran([[pale]], [[BEE]], v.Held(tinted=True))[0])
        self.assertIsNotNone(self.ran([[pale]], [[BEE]])[0])
        self.assertIsNotNone(self.ran([[TILE._replace(rgb=(1, 2, 3))]], [[TILE]], v.Held(tinted=True))[0])

    def test_a_screen_is_entered_with_the_case_s_dice_and_abe_and_every_record_beside_it_built_in_turn(self):
        q, other = record(), record(start_direction=1)._replace(place=3)
        self.ran([[]], [[]], v.Held(abe=v.LEFT), placed=q, words=b"made", said="made", beside=(other, q), dice=128)
        self.assertEqual(self.did, [(5, dict(seed=5, dice=128, abe=(980, -20))), ("LiftMudokon", other, None),
                                    ("LiftMudokon", q, b"made")])
        self.did.clear()
        self.ran([[]], [[]])
        self.assertEqual(self.did[0][1]["abe"], world.AWAY)

    def test_a_record_another_screen_has_is_left_out_and_one_that_will_not_run_told_where_it_is_a_placed_one(self):
        q = record()
        cases = [v.Case(q, q.words, said, (q,), None, 1) for said in ("", "", "made", "")]
        drawn = [None, [[]], [[told(BEE)]], [[told(BEE)]]]
        with mock.patch.object(v, "drawn", lambda game, given: drawn), \
                mock.patch.object(v, "run", mock.Mock(side_effect=Fault("off the rails"))):
            out = v.check(("AO", cases, v.Held(apart=True)))
        self.assertEqual([(ran.case, ran.off) for ran in out], [(cases[3], (0, ("off the rails", None, None)))])


class MadeUp(unittest.TestCase):
    def test_a_field_is_set_at_each_value_it_is_offered_on_either_plane_and_the_picture_stood_about_each_edge(self):
        offered = {"start_direction": [0, 1], "scale": [0, 1], "give_password": [0, 1]}
        first = {"at": [20, 50, 40, 90]}
        placed = [record(how_far_to_walk=7), record(how_far_to_walk=7), record(how_far_to_walk=3)]
        with mock.patch.object(v, "asked", lambda game, types: [{types[0]: offered}]), \
                mock.patch.object(v, "drawn", lambda game, cases: [[[], [first]], [[first]]]):
            made = list(v.made_up("AO", "LiftMudokon", placed, ("give_password=1",)))
        said = [one[2] for one in made]
        self.assertEqual(said[:3], ["scale=1", "how_far_to_walk=0", "scale=1 how_far_to_walk=0"])
        self.assertEqual([s for s in said if "how_far" in s and "scale" not in s],
                         [f"how_far_to_walk={n}" for n in (0, 1, 2, -1, 3)])
        self.assertEqual([s for s in said if "direction" in s], ["start_direction=1", "scale=1 start_direction=1"])
        self.assertFalse([s for s in said if "give_password" in s])
        other = [s for s in said if "x1" in s and "scale" in s]
        self.assertEqual((len(other), other[0]), (4 * len(v.ABOUT), "scale=1 x1=1248 y1=200"))
        edges = [s for s in said if "x1" in s and "scale" not in s]
        self.assertEqual((len(edges), edges[:4], edges[-1]),
                         (4 * len(v.ABOUT), ["x1=1248 y1=200", "x1=1636 y1=200", "x1=1300 y1=98", "x1=1300 y1=378"],
                          "x1=1300 y1=402"))
        for q, words, what in made:
            want = dict(part.split("=") for part in what.split())
            got = walk_obj_region(words, 0, len(words), GAME, {})[0]
            self.assertEqual({k: int(n) for k, n in want.items()},
                             {k: got[k] if k in got else got["fields"][k] for k in want}, what)


class Report(unittest.TestCase):
    def ran(self, **given):
        q = record()
        case = v.Case(q, q.words, given.pop("said", ""), (q,), given.pop("dice", None), 60)
        return v.Ran(**{**dict(case=case, off=None, stood=0, pictures=60), **given})

    def test_a_type_that_agrees_has_a_line_and_one_that_parts_one_more_for_each_way_it_does(self):
        rans = [self.ran(), self.ran(stood=4), self.ran(said="scale=1", pictures=1000)]
        self.assertEqual(v.line("Bees", rans, True),
                         ("Bees: 2 placed and 1 made up of them agree over 180 ticks and 1,120 pictures, 1 of them stood "
                          "a row off by a raycast", False))
        alone, frame = ("the disc alone draws a tile", TILE, None), ("Bee_Swarm has another frame", BEE, BEE)
        rans = [self.ran(off=(3, alone)), self.ran(off=(7, frame), said="scale=1", dice=128), self.ran(off=(9, frame)),
                self.ran()]
        self.assertEqual(v.line("Bees", rans, False), ("\n".join([
            "Bees: 3 of 3 placed and 1 made up of them part, and nothing holds them",
            "    2: Bee_Swarm has another frame, first F1 P2 #5 with scale=1, every roll 128 at tick 7",
            f"        the disc's {tuple(BEE)}", f"        the map's {tuple(BEE)}",
            "    1: the disc alone draws a tile, first F1 P2 #5 at tick 3", f"        the disc's {tuple(TILE)}"]), True))

    def test_every_module_the_maps_side_reaches_is_read(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            (root / "a.js").write_text('import { b } from "./in/b.js";\nimport fs from "node:fs";\n')
            (root / "in").mkdir()
            (root / "in" / "b.js").write_text('import "../c.js";\nexport const b = 1;\n')
            (root / "c.js").write_text('import { b } from "./in/b.js";\n')
            self.assertEqual(set(v.modules(root / "a.js")), {root / "a.js", root / "in" / "b.js", root / "c.js"})

    def main(self, *argv, held, parts=()):
        """what a run prints over three lift Mudokons and a door, each batch it is given, and what it exits with"""
        q = record()
        door = q._replace(place=6, object={**q.object, "name": "TrapDoor"})
        placed = [q, q._replace(path=3), q._replace(place=4, cell=2), door]
        batches, out = [], io.StringIO()

        class Pool(contextlib.nullcontext):
            def __init__(self, _workers, **_given):
                super().__init__(self)

            def map(self, check, work, chunksize):
                batches.extend(work)
                return [[v.Ran(case, (1, ("the map alone draws a tile", None, TILE)) if case.placed in parts else None, 0, 1)
                         for case in cases] for _game, cases, _held in work]

        with mock.patch.dict(v.HELD, AO=held), mock.patch.object(v, "Disc", str), \
                mock.patch.object(v.records, "placed", lambda discs, game, kinds: [
                    p for p in placed if p.object["name"] in kinds]), \
                mock.patch.object(v, "ProcessPoolExecutor", Pool), mock.patch.object(v, "modules", lambda start: {}), \
                contextlib.redirect_stdout(out), self.assertRaises(SystemExit) as left:
            v.main(["--game", "AO", "--disc", "disc", *argv])
        return out.getvalue().splitlines(), batches, left.exception.code, placed

    def test_the_held_types_are_run_but_where_they_are_known_to_part_each_with_those_beside_it(self):
        held = {"LiftMudokon": v.Held(dice=(0, 128), beside=("TrapDoor",), but=("F1 P3",))}
        none = {"LiftMudokon": v.Held(but=("F1 P2", "F1 P3", "start_direction=0"))}
        self.assertEqual(self.main(held={**none, "TrapDoor": v.Held(but=("start_direction=1",))})[0][1],
                         "TrapDoor: 1 placed agree over 60 ticks and 1 pictures")
        self.assertEqual(self.main(held={"LiftMudokon": v.Held(but=("start_direction=0",))})[1], [])
        said, batches, code, (q, _other, apart, door) = self.main("--ticks", "9", held=held)
        self.assertEqual((said, code), (["LiftMudokon: 4 placed agree over 36 ticks and 4 pictures"], 0))
        ((game, cases, how),) = batches
        self.assertEqual((game, how), ("AO", held["LiftMudokon"]))
        self.assertEqual([(c.placed, c.beside, c.dice, c.ticks) for c in cases],
                         [(q, (q, door), 0, 9), (q, (q, door), 128, 9), (apart, (apart,), 0, 9), (apart, (apart,), 128, 9)])

    def test_a_held_type_that_parts_fails_the_run_and_one_nothing_holds_does_not(self):
        q = record()
        said, _batches, code, _placed = self.main(held={"LiftMudokon": v.STILL}, parts=(q,))
        self.assertEqual((said[0], code), ("LiftMudokon: 1 of 3 placed part", 1))
        said, _batches, code, _placed = self.main("--type", "LiftMudokon", held={}, parts=(q,))
        self.assertEqual((said[0], code), ("LiftMudokon: 1 of 3 placed part, and nothing holds them", 0))
        _said, _batches, code, _placed = self.main("--type", "Bees", held={})
        self.assertEqual(code, "AO: the discs place no Bees")


if __name__ == "__main__":
    unittest.main()
