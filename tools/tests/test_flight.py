"""The flights of a burst's pieces, the evil fart and a slap lock's whirlwind as
the model has them, over the dice the viewer ships, each held to what its
update's numbers give worked by hand, and the helpers the check finds the
routines with, over synthetic code: stdlib only, no disc."""

import json
import sys
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

import flight_verify  # noqa: E402
from synthetic import lh, lhu, lw, word_at  # noqa: E402
from oddmap import flight  # noqa: E402
from oddmap.fixed import FP  # noqa: E402
from oddmap.paths import ROOT  # noqa: E402

DICE = json.loads((ROOT / "public" / "sprites_ae.json").read_text())["dice"]
FRAMES = len(json.loads((ROOT / "public" / "sprites_ae.json").read_text())["anims"]["ChantOrb_Particle"]["frames"])


def run(world, thing, frames=1200, steer=lambda frame: ()):
    """an object updated frame by frame until it is gone: the frame it went on"""
    for frame in range(world.frame, world.frame + frames):
        world.frame = frame
        if isinstance(thing, flight.Fart):
            thing.update(world, steer(frame))
        else:
            thing.update(world)
        if thing.dead:
            return frame
    raise AssertionError("still there")


class Dice(unittest.TestCase):
    def test_a_roll_takes_a_byte_under_a_span_of_256_none_where_its_ends_meet_and_two_past_either_way_round(self):
        world = flight.World("AE", DICE, 10)
        self.assertEqual(world.roll(5, 5), 5)
        self.assertEqual(world.cursor, 10)
        self.assertEqual(world.roll(46, -64), -64 + DICE[10] % 111)
        pair = (DICE[11] << 8 | DICE[12]) - (0x10000 if DICE[11] & 0x80 else 0)
        self.assertEqual(world.roll(-1500, -2000), -2000 + abs(pair) % 501 * (-1 if pair < 0 else 1))
        self.assertEqual(world.cursor, 13)

    def test_a_roll_over_two_bytes_falls_below_its_low_end_where_the_pair_reads_negative(self):
        low = []
        for place in range(256):
            world = flight.World("AE", DICE, place)
            low.append(world.roll(-1500, -2000) < -2000)
        self.assertTrue(any(low) and not all(low))


class Burst(unittest.TestCase):
    def test_a_piece_takes_four_bytes_its_speed_into_the_screen_the_seconds_at_the_sign_the_first_leaves(self):
        world = flight.World("AO", DICE, 0)
        burst = flight.Burst(world, 3, 0)
        self.assertEqual(world.cursor, 12)
        for k, speed in enumerate(burst.speeds):
            first, second = ((DICE[4 * k + n] - 128) << 13 for n in (2, 3))
            self.assertEqual(speed, second if first < 0 else -second)

    def test_a_piece_bounces_on_the_first_frame_its_depth_passes_the_floor_heard_by_the_life_the_burst_has_left(self):
        world = flight.World("AE", DICE, 0, 0)
        burst = flight.Burst(world, 25, 0)
        due = {k: 285 * FP // -speed + 1 for k, speed in enumerate(burst.speeds) if speed < 0}
        self.assertEqual(run(world, burst), 92)
        heard = [frame for frame, *_ in world.asked]
        self.assertEqual(sorted(heard), sorted(frame - 1 for frame in due.values() if frame - 1 <= 92))
        for frame, routine, effect, volume, side, scale in world.asked:
            self.assertEqual((routine, effect, scale), ("camera", 27, FP))
            middle = (91 - frame) * 40 // 91 + 25
            self.assertTrue(middle - 10 <= volume <= middle + 10, (frame, volume))
            self.assertIn(side, (flight.LEFT, flight.CURRENT, flight.RIGHT))

    def test_a_bounce_takes_a_roll_its_volumes_roll_and_a_byte_that_picks_its_side(self):
        world = flight.World("AO", DICE, 0, 0)
        burst = flight.Burst(world, 1, 1)
        burst.speeds, burst.depths = [-286 * FP], [0]
        world.cursor = 40
        burst.update(world)
        byte = DICE[42]
        side = flight.LEFT if byte < 43 else flight.CURRENT if byte < 85 else flight.RIGHT
        self.assertEqual(world.asked, [(0, "camera", 32, 91 * 40 // 91 + DICE[41] % 21 - 10 + 25, side)])
        self.assertEqual((world.cursor, burst.speeds, burst.depths), (43, [286 * FP], [0]))

    def test_a_later_bounce_is_heard_by_the_share_of_91_frames_left_and_the_burst_gone_the_frame_after_its_last(self):
        world = flight.World("AE", DICE, 0, 0)
        burst = flight.Burst(world, 1, 0)
        burst.speeds, burst.depths, world.cursor, world.frame = [-286 * FP], [0], 40, 50
        burst.update(world)
        self.assertEqual(world.asked[0][3], (91 - 50) * 40 // 91 + DICE[41] % 21 - 10 + 25)
        burst.speeds = [0]
        for world.frame in (91, 92):
            burst.update(world)
            self.assertEqual(burst.dead, world.frame == 92, world.frame)

    def test_a_bounces_byte_under_43_hears_it_from_the_left_under_85_from_the_middle_and_from_the_right_after(self):
        for byte, side in ((42, flight.LEFT), (43, flight.CURRENT), (84, flight.CURRENT), (85, flight.RIGHT)):
            dice = [0] * 256
            dice[2] = byte
            world = flight.World("AE", dice, 0, 0)
            burst = flight.Burst(world, 1, 0)
            burst.speeds, burst.depths, world.cursor = [-286 * FP], [0], 0
            burst.update(world)
            self.assertEqual(world.asked[0][4], side, byte)

    def test_a_piece_whose_first_byte_is_128_takes_its_seconds_speed_turned_into_the_screen(self):
        dice = [128, 128, 128, 200] + [128] * 252
        burst = flight.Burst(flight.World("AO", dice, 0), 1, 0)
        self.assertEqual(burst.speeds, [-(72 << 13)])

    def test_oddysees_burst_of_sticks_flies_at_four_tenths_of_its_scale_and_exoddus_at_the_whole(self):
        for game, share in (("AO", 0x6666), ("AE", FP)):
            world = flight.World(game, DICE, 0)
            sticks = flight.Burst(world, 4, flight.STICKS, scale=FP // 2)
            world.cursor = 0
            stones = flight.Burst(world, 4, 0, scale=share * (FP // 2) >> 16)
            self.assertEqual(sticks.speeds, stones.speeds, game)

    def test_a_burst_of_meat_is_refused_in_oddysee(self):
        with self.assertRaises(ValueError):
            flight.Burst(flight.World("AO", DICE), 5, flight.MEAT)


class Bomb(unittest.TestCase):
    def test_a_blast_makes_35_stones_and_on_the_fourth_and_eighth_frames_after_20_sparks_at_275_times_its_scale(self):
        world = flight.World("AE", DICE, 0, 0)
        bomb = flight.Bomb(world, FP // 2)
        self.assertEqual((len(bomb.bursts[0].speeds), world.cursor), (35, 140))
        made = {}
        for world.frame in range(12):
            cursor, before = world.cursor, len(bomb.bursts)
            bomb.update(world)
            if len(bomb.bursts) > before:
                made[world.frame] = cursor
        self.assertEqual(list(made), [4, 8])
        for burst, cursor in zip(bomb.bursts[1:], made.values()):
            sparks = flight.Burst(flight.World("AE", DICE, cursor), 20, flight.SPARKS, scale=0x16000)
            self.assertEqual([abs(v) for v in burst.speeds], [abs(v) for v in sparks.speeds])

    def test_a_blast_is_gone_once_its_last_sparks_are(self):
        world = flight.World("AE", DICE, 0, 0)
        self.assertEqual(run(world, flight.Bomb(world)), 8 + 91 + 1)

    def test_oddysee_s_explosion_makes_20_sparks_at_twice_its_size_on_the_fourth_and_ninth_frames_after_and_no_stones(self):
        world = flight.World("AO", DICE, 0, 0)
        explosion = flight.Explosion(world, FP // 2)
        self.assertEqual((explosion.bursts, world.cursor), ([], 0))
        made = {}
        for world.frame in range(12):
            cursor, before = world.cursor, len(explosion.bursts)
            explosion.update(world)
            if len(explosion.bursts) > before:
                made[world.frame] = cursor
        self.assertEqual(list(made), [4, 9])
        for burst, cursor in zip(explosion.bursts, made.values()):
            sparks = flight.Burst(flight.World("AO", DICE, cursor), 20, flight.SPARKS, scale=FP)
            self.assertEqual([abs(v) for v in burst.speeds], [abs(v) for v in sparks.speeds])
        world = flight.World("AO", DICE, 0, 0)
        self.assertEqual(run(world, flight.Explosion(world)), 9 + 91 + 1)


class Fart(unittest.TestCase):
    def test_let_out_it_counts_down_at_each_fifty_under_251_and_blows_up_as_its_timer_runs_out(self):
        world = flight.World("AE", DICE, 0, 1000)
        self.assertEqual(run(world, flight.Fart(world)), 1220)
        self.assertEqual(world.asked, [(1019, "voice", 7, 0, 1000), (1069, "voice", 7, 0, 1500),
                                       (1119, "voice", 7, 0, 2000), (1169, "voice", 7, 0, 2500)])
        self.assertEqual(world.cursor, 0)

    def test_taken_over_it_counts_from_250_drifts_now_and_then_at_rest_and_is_gone_as_the_game_goes_back_to_abe(self):
        world = flight.World("AE", DICE, 0, 1000)
        gone = run(world, flight.Fart(world, True))
        self.assertEqual(gone, 1936)
        counts = [ask for ask in world.asked if ask[3] == 0]
        self.assertEqual(counts, [(at, "voice", 7, 0, pitch) for at, pitch in
                                  ((1649, 500), (1699, 1000), (1749, 1500), (1799, 2000), (1849, 2500))])
        rests = [ask for ask in world.asked if ask[3] == 50]
        self.assertTrue(rests and all(frame % 30 == 0 and -2500 <= pitch <= -1500
                                      for frame, _r, _w, _v, pitch in rests))
        flips = sum(1 for frame in range(1000, gone + 1) if frame % 30 == 0)
        self.assertEqual(world.cursor, (flips + 2 * len(rests)) & 255)

    def test_steered_its_speed_steps_up_to_the_first_past_four_and_its_drift_is_heard_every_third_frame_by_it(self):
        world = flight.World("AE", DICE, 0, 1000)
        fart = flight.Fart(world, True)
        for frame in range(1000, 1040):
            world.frame = frame
            fart.update(world, ("right",))
        self.assertEqual(fart.vx, 21 * flight.STEP)
        moving = [ask for ask in world.asked if ask[0] >= 1006]
        self.assertTrue(all(frame % 3 == 0 for frame, *_ in moving))
        self.assertEqual(moving[-1][4], 21 * flight.STEP * 250 // FP - 2000)

    def test_at_rest_it_is_heard_on_a_thirtieth_frame_whose_roll_of_none_or_one_comes_to_none(self):
        for face, heard in ((1, []), (0, [(1020, "voice", 7, 50, -1500)])):
            world = flight.World("AE", [face, 0x01, 0xF4] + [0] * 253, 0, 1020)
            flight.Fart(world, True).update(world)
            self.assertEqual((world.asked, world.cursor), (heard, 1 if face else 3), face)

    def test_a_speed_under_one_either_way_is_at_rest_its_whole_part_cut_toward_none(self):
        world = flight.World("AE", DICE, 0, 1002)
        fart = flight.Fart(world, True)
        fart.vx = -2 * flight.STEP
        fart.update(world)
        self.assertEqual(world.asked, [])
        self.assertEqual(flight.steer(-flight.STEP, False, False), 0)
        self.assertEqual(flight.steer(flight.TOP, True, False), flight.TOP)


class Whirl(unittest.TestCase):
    def test_it_waits_out_seventy_frames_its_spirits_crying_out_each_tenth_one_of_two_cries_by_the_twentieth(self):
        world = flight.World("AE", DICE, 0, 1000)
        whirl = flight.Whirl(world, FRAMES)
        for frame in range(1000, 1000 + flight.WAIT + 2):
            world.frame = frame
            whirl.update(world)
            self.assertEqual(whirl.state, int(frame > 1000 + flight.WAIT))
        self.assertEqual(world.asked, [(frame, "plain", 108 if frame % 20 == 0 else 107, 0, FP)
                                       for frame in range(1000, 1071, 10)])
        self.assertEqual(len(whirl.orb.spirits), flight.SPIRITS)

    def test_it_whirls_away_crying_each_tenth_frame_at_less_and_higher_until_its_last_spirit_is_done(self):
        world = flight.World("AE", DICE, 0, 1000)
        whirl = flight.Whirl(world, FRAMES)
        gone = run(world, whirl)
        spins = [DICE[(96 + k) & 255] % 17 for k in range(16)]
        timer = 1070
        self.assertEqual(gone, timer + 67 + max(spins))
        self.assertEqual(world.cursor, 128)
        away = [ask for ask in world.asked if ask[1] == "pitched"]
        self.assertEqual(away, [(frame, "pitched", 108, 127 - (frame - timer) // 2, 4 * (frame - timer), FP)
                                for frame in range(timer + 10, gone + 1, 10)])

    def test_a_spirit_spun_spins_its_roll_and_16_frames_flies_16_and_lingers_32_its_lean_rolled_as_it_lands(self):
        dice = [5] + [0] * 255
        world = flight.World("AE", dice, 0, 100)
        spirit = flight.Spirit.__new__(flight.Spirit)
        spirit.state, spirit.timer, spirit.done = flight.START, 0, False
        spirit.spin(world)
        states = []
        for frame in range(100, 200):
            world.frame = frame
            spirit.update(world)
            states.append(spirit.state)
            if spirit.done:
                break
        self.assertEqual(frame, 100 + 5 + 64)
        self.assertEqual(states.index(flight.FLY), 5 + 16)
        self.assertEqual(states.index(flight.AT), 5 + 32)
        self.assertEqual(world.cursor, 2)

    def test_a_spirit_takes_six_rolls_as_it_is_made_its_frame_none_of_an_animation_of_one(self):
        world = flight.World("AE", DICE, 0)
        flight.Spirit(world, 12)
        self.assertEqual(world.cursor, 6)
        flight.Spirit(world, 1)
        self.assertEqual(world.cursor, 11)


CARDS = json.loads((ROOT / "public" / "soundcards.json").read_text())


def calls(game, kind, ident):
    return next(entry for entry in CARDS[game][kind]["sounds"] if entry["id"] == ident)["calls"]


def heard(game, cursor, make):
    """the bounces of what a maker makes as the model runs it from a place of
    the dice, the first frame its own: [(the frame, the timer of the bursts
    heard, how many of their pieces)], in the order they are heard, a frame's
    pieces of bursts made together one call, each piece told by its speed
    turning"""
    world = flight.World(game, DICE, cursor, 0)
    things = make(world)
    bursts = lambda: [b for thing in things for b in getattr(thing, "bursts", [thing])]  # noqa: E731
    out = []
    while not all(thing.dead for thing in things):
        turned = {id(b): [v < 0 for v in b.speeds] for b in bursts()}
        asked = len(world.asked)
        for thing in things:
            if not thing.dead:
                thing.update(world)
        for b in bursts():
            n = sum(1 for k, v in enumerate(b.speeds) if id(b) in turned and (v < 0) != turned[id(b)][k])
            if n and out and out[-1][:2] == (world.frame, b.timer):
                out[-1] = (world.frame, b.timer, out[-1][2] + n)
            elif n:
                out.append((world.frame, b.timer, n))
        assert sum(n for at, _t, n in out if at == world.frame) == len(world.asked) - asked
        world.frame += 1
    return out


# each burst entry of the cards, the place of the dice its maker's bursts are made from and what it makes
BURSTS = {
    ("AO", "sticks-and-stones-bounce"): (0, lambda w: [flight.Burst(w, 25, flight.STONES),
                                                      flight.Burst(w, 25, flight.STICKS)]),
    ("AO", "sticks-bounce"): (4 * 25, lambda w: [flight.Burst(w, 25, flight.STICKS)]),  # after its meat's pieces
    ("AO", "rolling-ball-stones-bounce"): (0, lambda w: [flight.Burst(w, 150, flight.STONES)]),
    ("AO", "shrykull-sparks-bounce"): (0, lambda w: [flight.Burst(w, 20, flight.PURPLE)]),
    ("AO", "sparks-bounce"): (0, lambda w: [flight.Explosion(w)]),
    ("AO", "blast-bounces"): (0, lambda w: [flight.Bomb(w)]),
    ("AE", "sparks-bounce"): (0, lambda w: [flight.Burst(w, 20, flight.SPARKS)]),
    ("AE", "small-sparks-bounce"): (0, lambda w: [flight.Burst(w, 6, flight.SPARKS, 11)]),
    ("AE", "zap-sparks-bounce"): (0, lambda w: [flight.Burst(w, 10, flight.SPARKS, 11),
                                               flight.Burst(w, 10, flight.SPARKS, 11)]),
    ("AE", "blast-bounces"): (0, lambda w: [flight.Bomb(w)]),
    ("AE", "stones-bounce"): (0, lambda w: [flight.Burst(w, 25, flight.STONES)]),
    ("AE", "sticks-bounce"): (0, lambda w: [flight.Burst(w, 20, flight.STICKS)]),
    ("AE", "slap-lock-sparks-bounce"): (0, lambda w: [flight.Burst(w, 15, flight.GREEN, 11)]),
    ("AE", "shrykull-sparks-bounce"): (0, lambda w: [flight.Burst(w, 20, flight.PURPLE)]),
}
ROW = {"AO": ("w[arg0+0xe8]", "w[0x8008220c]"), "AE": ("w[arg0+0x100]", "w[0x8007e3f8]")}


def stated(game, key, row):
    """the calls an entry states of a maker's bursts, from the model's run"""
    cursor, make = BURSTS[game, key]
    timer, frame = ROW[game]
    sides = {"of": [flight.LEFT, flight.CURRENT, flight.RIGHT], "parted": [43, 85]}
    out = [{"call": row, "routine": "camera", "effect": "ParticleBurst", "before": [[-64, 46]], "direction": sides,
            "volume": [flight.cut((left - at) * 40, 91) + 15, flight.cut((left - at) * 40, 91) + 35], "pitch": [-1, 1],
            "tick": at, "reads": {timer: left, frame: at}, **({"pieces": n} if n > 1 else {})}
           for at, left, n in heard(game, cursor, make)]
    first = out[0]["tick"]
    for call in out:
        call["tick"] -= first
        if not call["tick"]:
            del call["tick"]
    return out


class Catalogue(unittest.TestCase):
    """the cards' entries of these objects, each the model's run as the card states it"""
    def test_each_burst_bounces_as_the_model_runs_its_makers_bursts_from_the_dices_first_place_on_the_frame_made(self):
        for (game, key) in BURSTS:
            held = calls(game, "particle burst", key)
            self.assertEqual(held, stated(game, key, held[0]["call"]), f"{game} {key}")
        made = {(game, entry["id"]) for game in CARDS for entry in CARDS[game]["particle burst"]["sounds"]}
        self.assertEqual(made - set(BURSTS), {("AO", "bounces")})

    def test_a_burst_at_a_shift_of_9_never_bounces_its_pieces_reaching_no_floor_in_its_life(self):
        world = flight.World("AE", [0] * 256, 0, 0)
        burst = flight.Burst(world, 1, flight.SPARKS, 9)
        self.assertEqual(burst.speeds, [-(128 << 9)])
        while not burst.dead:
            burst.update(world)
            world.frame += 1
        self.assertEqual(world.asked, [])

    def test_the_evil_farts_counts_are_its_updates_let_out_and_taken_over_and_its_drift_the_top_speed_steered(self):
        for key, possessed in (("counts-down", False), ("counts-down-taken-over", True)):
            world = flight.World("AE", DICE, 0, 0)
            fart = flight.Fart(world, possessed)
            while not fart.dead:
                fart.update(world)
                world.frame += 1
            counts = [(at, pitch) for at, _r, _w, volume, pitch in world.asked if volume == 0]
            stated = calls("AE", "evil fart", key)
            self.assertEqual([(call.get("tick", 0), call["pitch"], call["given"]["pitch"]) for call in stated],
                             [(at - counts[0][0], pitch, pitch) for at, pitch in counts], key)
            self.assertEqual([300 - call["reads"]["h[arg0+0x11c]"] for call in stated],
                             [pitch // 10 for _at, pitch in counts], key)
        top = 0
        while top < flight.TOP:
            top = flight.steer(top, True, False)
        [steered] = calls("AE", "evil fart", "drifts-steered")
        self.assertEqual((steered["reads"], steered["pitch"]),
                         ({"w[arg0+0xc4]": top}, top * 250 // FP - 2000))
        [rest] = calls("AE", "evil fart", "drifts-at-rest")
        self.assertEqual((rest["given"]["pitch"], rest["pitch"]), ([-1500, -2000], [-2000, -1500]))

    def test_a_whirlwind_made_on_a_tenth_frame_whirls_away_as_the_model_runs_it_from_the_dices_first_place(self):
        world = flight.World("AE", DICE, 0, 0)
        whirl = flight.Whirl(world, FRAMES)
        while not whirl.dead:
            whirl.update(world)
            world.frame += 1
        away = [(ask[0], ask[3], ask[4]) for ask in world.asked if ask[1] == "pitched"]
        stated = calls("AE", "slap lock orb whirl wind", "whirls-away")
        self.assertEqual([(call.get("tick", 0), call["volume"], call["pitch"], call["reads"]) for call in stated],
                         [(at - away[0][0], volume, pitch, {"w[0x8007e3f8]": at, "w[arg0+0x40]": flight.WAIT})
                          for at, volume, pitch in away])


class Unit:
    """code of a routine and nothing more, as a check reads it"""
    def __init__(self, at, words):
        self.at, self.words = at, words

    def word(self, addr):
        return self.words[(addr - self.at) // 4]

    def end(self, routine):
        return self.at + 4 * len(self.words)


class Helpers(unittest.TestCase):
    def test_a_word_loaded_by_name_is_followed_through_the_halfwords_loaded_through_it(self):
        code = Unit(0x800A0000, [*word_at(2, 0x8008B2B4), lhu(3, 8, 2), *word_at(4, 0x8008B2B4), lh(5, 6, 4),
                                 lw(2, 0, 3), lhu(6, 12, 2)])
        self.assertEqual(flight_verify.through(code, 0x800A0000, (flight_verify.LH, flight_verify.LHU)),
                         [(0x8008B2B4, 8), (0x8008B2B4, 6)])

    def test_a_value_is_seen_through_its_cuts_and_as_each_of_several(self):
        value = ("cut", "s16", ("cut", "u16", ("op", "+", ("ret", 4), ("lit", -1))))
        self.assertEqual(flight_verify.uncut(value), ("op", "+", ("ret", 4), ("lit", -1)))
        self.assertEqual(flight_verify.seen(("one", frozenset({("ret", 1), ("ret", 2)}))), {("ret", 1), ("ret", 2)})
        self.assertEqual(flight_verify.seen(("ret", 3)), {("ret", 3)})
        self.assertEqual(flight_verify.answered(("ret", 3)), "ret")
        self.assertIsNone(flight_verify.answered(("lit", 3)))
        for found in ({1, 2}, set()):
            with self.assertRaises(RuntimeError):
                flight_verify.one(found, "one")


if __name__ == "__main__":
    unittest.main()
