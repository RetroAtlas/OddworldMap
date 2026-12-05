"""The model of the PlayStation's sequencer over sequences worked by hand,
each game's build beside the other's, and the chunks made up for what the
discs' sequences do not reach: stdlib only, no disc."""

import sys
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[1])]

from oddmap import sequencer  # noqa: E402
from oddmap.sequencer import ENDED, PLAYING, STOPPING, Refused, Sequence, chunk, notes, run, vlq  # noqa: E402

TWO = chunk(notes(2, step=120))     # two notes a beat apart at 480 ticks and 120 beats a minute


def played(game, body, *after, repeat=1, left=127, right=127, kind=3, bank=1):
    """a sequence opened, its volumes given and played, with what each
    function after does to it before it plays"""
    seq = Sequence(game, body, kind, bank)
    seq.volumes(left, right)
    for change in after:
        change(seq)
    seq.play(repeat)
    return seq


def calls(seq, blanks):
    """(the blank, the call) of each call the sequence makes over so many blanks"""
    return [(tick, call) for tick in range(blanks) for call in seq.tick()]


class Timing(unittest.TestCase):
    def test_the_beats_a_minute_and_a_blanks_step_are_rounded_a_half_going_down(self):
        self.assertEqual(sequencer.timing(480, 500_000), (120, 160, -1))
        self.assertEqual(sequencer.timing(480, 8_000_000), (7, 9, -1), "7.5 beats and 9.33 tenths")
        self.assertEqual(sequencer.timing(480, 7_999_999), (8, 11, -1), "7.5 beats and a little more")
        self.assertEqual(sequencer.timing(9, 1_000_000), (60, 1, -1), "a step of 1.5 tenths")
        self.assertEqual(sequencer.timing(10, 1_000_000), (60, 2, -1), "a step of 1.67 tenths")
        self.assertEqual(sequencer.timing(90, 15_000_000), (4, 1, -1), "a step of a minute's blanks exactly")

    def test_a_step_short_of_a_tenth_is_a_slow_sequences_blanks_between_steps(self):
        self.assertEqual(sequencer.timing(89, 15_000_000), (4, 101, 101))
        self.assertEqual(sequencer.timing(89, 15_000_000, 50), (4, 1, -1), "past a tenth at a PAL console's rate")
        self.assertEqual((sequencer.timing(74, 15_000_000, 50), sequencer.timing(74, 15_000_000)),
                         ((4, 101, 101), (4, 121, 121)), "a PAL console's minute of blanks the shorter")
        self.assertEqual(sequencer.timing(1, 60_000_000, 50), (1, 30000, 30000))


class Opening(unittest.TestCase):
    def test_a_sequence_opens_on_its_header_its_first_delta_in_tenths_and_every_channel_at_its_own_program(self):
        seq = Sequence("AO", chunk(notes(1), resolution=96, tempo=600_000, first=7), kind=5, bank=2)
        self.assertEqual((seq.resolution, seq.tempo, seq.bpm, seq.step, seq.slow), (96, 600_000, 100, 27, -1))
        self.assertEqual((seq.at, seq.first, seq.countdown, seq.first_delta), (16, 16, 70, 70))
        self.assertEqual((seq.program, seq.volume, seq.pan), (list(range(16)), [127] * 16, [64] * 16))
        self.assertEqual((seq.left, seq.right, seq.mute, seq.next, seq.flags, seq.playing), (127, 127, 0, 0xFF, 0, False))
        self.assertEqual((seq.kind, seq.bank, seq.channel, seq.status, seq.played), (5, 2, 0, 0, 0))
        self.assertEqual(Sequence("AO", chunk([], first=0x81)).at, 17, "a first delta of two bytes")
        self.assertEqual(Sequence("AO", chunk([], form=b"SEQp")).bpm, 120)

    def test_oddyssees_open_leaves_no_repeat_count_and_exodduss_one(self):
        self.assertEqual((Sequence("AO", TWO).repeat, Sequence("AE", TWO).repeat), (None, 1))

    def test_what_the_librarys_open_refuses_or_reports_is_refused_with_its_answer(self):
        with self.assertRaisesRegex(Refused, "its first byte is neither S nor p") as raised:
            Sequence("AO", chunk([], form=b"XEQp"))
        self.assertIsNone(raised.exception.answer)
        with self.assertRaisesRegex(Refused, "a sequence of version 2, which the library's open refuses") as raised:
            Sequence("AE", chunk([], version=2))
        self.assertEqual(raised.exception.answer, -1)
        self.assertEqual(Sequence("AO", chunk([], version=0x101)).body[7], 1, "the version's low byte alone")
        with self.assertRaisesRegex(ValueError, "PC's is no build"):
            Sequence("PC", TWO)


class Volumes(unittest.TestCase):
    def test_a_volume_is_held_to_127_by_its_low_sixteen_bits_and_none_is_one_in_oddysee_alone(self):
        for game, quiet in (("AO", 1), ("AE", 0)):
            seq = Sequence(game, TWO)
            for left, right, want in ((90, 40, (90, 40)), (128, 0x7FFF, (127, 127)), (0x10005, -1, (5, 127)),
                                      (0x8000, 0x18000, (127, 127)), (0, 0x10000, (quiet, quiet))):
                seq.volumes(left, right)
                self.assertEqual((seq.left, seq.right), want, (game, left, right))


class Playing(unittest.TestCase):
    def test_notes_fall_on_the_blanks_their_deltas_come_to_and_the_last_end_keys_the_voices_off_twice(self):
        seq = played("AO", TWO)
        self.assertEqual(calls(seq, 40), [(0, ("key_on", 3, 1, 0, 48, 100, 64)), (7, ("key_off", 3, 1, 0, 48)),
                                          (14, ("key_on", 3, 1, 0, 49, 100, 64)), (22, ("key_off", 3, 1, 0, 49)),
                                          (29, ("off", 3)), (29, ("off", 3))])
        self.assertEqual((seq.flags, seq.playing, seq.at, seq.countdown), (0, False, seq.first, 0))

    def test_the_countdown_loses_a_step_a_blank_and_what_is_left_of_a_step_carries(self):
        seq = played("AO", TWO)
        seq.tick()
        self.assertEqual(seq.countdown, 1040)
        for _ in range(6):
            seq.tick()
        self.assertEqual(seq.countdown, 80)
        seq.tick()
        self.assertEqual(seq.countdown, 1120, "1200 for the next delta, 80 left, a step taken")

    def test_events_a_delta_of_none_apart_are_done_in_one_blank(self):
        body = chunk([(0, b"\xc0\x05"), (0, b"\x90\x30\x40"), (40, b"\x31\x40"), (0, b"\x30\x00"), (0, b"\x31\x00")])
        self.assertEqual(calls(played("AE", body), 4),
                         [(0, ("key_on", 3, 1, 5, 48, 64, 64)), (0, ("key_on", 3, 1, 5, 49, 64, 64)),
                          (2, ("key_off", 3, 1, 5, 48)), (2, ("key_off", 3, 1, 5, 49)), (2, ("off", 3)), (2, ("off", 3))])

    def test_a_play_goes_round_with_no_wait_and_nothing_keyed_off_while_plays_are_left(self):
        got = calls(played("AE", TWO, repeat=2), 70)
        self.assertEqual([tick for tick, call in got], [0, 7, 14, 22, 29, 37, 44, 52, 59, 59])
        self.assertEqual(got[4], (29, ("key_on", 3, 1, 0, 48, 100, 64)))
        waited = calls(played("AO", chunk(notes(1), first=50), repeat=2), 30)
        self.assertEqual([tick for tick, call in waited], [3, 10, 18, 25], "the first delta waited on the first lap alone")
        forever = played("AO", TWO, repeat=0)
        self.assertEqual(len([call for tick, call in calls(forever, 300) if call[0] == "key_on"]), 21)
        self.assertEqual((forever.flags, forever.played), (PLAYING, 10))

    def test_the_repeat_count_and_the_plays_are_halves_in_oddysee_and_bytes_in_exoddus(self):
        self.assertEqual(played("AO", TWO, repeat=0x10002).repeat, 2)
        self.assertEqual(played("AO", TWO, repeat=0x8001).repeat, -32767)
        self.assertEqual(played("AE", TWO, repeat=200).repeat, -56)
        for game, count in (("AO", 200), ("AE", 1)):
            seq = played(game, chunk(notes(1, step=1)), repeat=200)
            self.assertEqual(sum(call[0] == "key_on" for tick, call in calls(seq, 2000)), count, game)
        for game, flags in (("AO", 0), ("AE", PLAYING)):
            wrapped = played(game, chunk(notes(1, step=100)), repeat=100)
            wrapped.played = 127
            calls(wrapped, 13)
            self.assertEqual(wrapped.flags, flags, f"{game}'s play counted past a byte's sign")

    def test_the_play_and_the_stop_and_what_each_leaves_of_the_record(self):
        seq = played("AO", TWO, lambda s: setattr(s, "mute", 4), left=50, right=60)
        self.assertEqual((seq.flags, seq.playing, seq.played), (PLAYING, True, 0))
        calls(seq, 9)
        seq.program[0], seq.volume[3], seq.pan[2], seq.channel, seq.played = 9, 30, 20, 1, 3
        self.assertEqual(seq.stop(), [("off", 3)])
        self.assertEqual((seq.flags, seq.playing, seq.at, seq.countdown), (STOPPING, False, seq.first, 0))
        self.assertEqual((seq.program, seq.volume, seq.pan, seq.channel, seq.played),
                         (list(range(16)), [127] * 16, [64] * 16, 0, 0))
        self.assertEqual((seq.left, seq.right, seq.repeat, seq.mute), (50, 60, 1, 4))
        self.assertEqual(seq.tick(), [("off", 3)])
        self.assertEqual(seq.flags, 0)

    def test_a_play_while_it_plays_sets_its_plays_to_none_and_exodduss_puts_its_read_position_back(self):
        for game, back in (("AO", False), ("AE", True)):
            seq = played(game, TWO, repeat=3)
            calls(seq, 33)
            at, countdown = seq.at, seq.countdown
            self.assertEqual((seq.played, at == seq.first), (1, False), game)
            seq.play(3)
            self.assertEqual((seq.played, seq.countdown, seq.at), (0, countdown, seq.first if back else at), game)

    def test_a_stop_and_a_play_in_one_blank_play_from_the_first_event(self):
        seq = played("AO", TWO)
        calls(seq, 5)
        self.assertEqual(seq.stop(), [("off", 3)])
        seq.play(1)
        self.assertEqual((seq.flags, seq.played), (PLAYING, 0))
        self.assertEqual(calls(seq, 2), [(0, ("key_on", 3, 1, 0, 48, 100, 64))])

    def test_a_stop_from_the_game_and_a_run_stopped_at_a_blank(self):
        self.assertEqual(run("AO", TWO, stop_at=3), ([(0, ("key_on", 0, 0, 0, 48, 100, 64)), (3, ("off", 0)),
                                                      (3, ("off", 0))], 4))
        self.assertEqual(run("AO", TWO, repeat=0, limit=50)[1], 50)
        self.assertEqual(run("AE", TWO, left=0, right=200, kind=2, bank=7)[0][0], (0, ("key_on", 2, 7, 0, 48, 100, 64)))

    def test_a_slow_sequence_counts_its_blanks_before_it_takes_a_tenth(self):
        seq = played("AO", chunk(notes(1, step=12), tempo=15_000_000, resolution=89))
        seq.countdown = 102
        seq.tick()
        self.assertEqual((seq.countdown, seq.slow), (102, 100))
        for _ in range(100):
            seq.tick()
        self.assertEqual((seq.countdown, seq.slow), (102, 0))
        seq.tick()
        self.assertEqual((seq.countdown, seq.slow), (101, 101))


class Events(unittest.TestCase):
    def test_running_status_a_program_change_a_bend_and_controller_7(self):
        body = chunk([(0, b"\xc2\x05"), (0, b"\x09"), (0, b"\x92\x3c\x40"), (0, b"\x3e\x40"), (0, b"\xb2\x07\x50"),
                      (0, b"\x07\x30"), (0, b"\xe2\x11\x50"), (0, b"\x12\x30")])
        seq = played("AO", body, lambda s: s.pan.__setitem__(2, 20))
        self.assertEqual(seq.tick(), [("key_on", 3, 1, 9, 60, 64, 20), ("key_on", 3, 1, 9, 62, 64, 20),
                                      ("volume", 3, 1, 9, 0x50, 20), ("volume", 3, 1, 9, 0x30, 20),
                                      ("bend", 3, 1, 9, 0x50), ("bend", 3, 1, 9, 0x30), ("off", 3), ("off", 3)])
        self.assertEqual((seq.program[2], seq.volume[2]), (2, 127), "the stop sets the channels back")
        kept = played("AE", chunk([(120, b"\xb2\x07\x50"), (120, b"\xc2\x05"), (0, b"\x92\x3c\x40")]))
        self.assertEqual(kept.tick(), [("volume", 3, 1, 2, 0x50, 64)])
        self.assertEqual((kept.volume[2], kept.program[2]), (0x50, 2), "controller 7's value kept as the volume")
        self.assertEqual(calls(kept, 20), [(13, ("key_on", 3, 1, 5, 60, 64, 64)), (13, ("off", 3)), (13, ("off", 3))],
                         "a program change waits its delta")

    def test_a_velocity_of_none_keys_a_note_off_and_each_builds_tests_go_in_its_own_order(self):
        quiet = chunk([(0, b"\x90\x30\x40"), (0, b"\x30\x00")])
        for game, mute, left, want in (
                ("AO", 0, 127, [("key_on", 3, 1, 0, 48, 64, 64), ("key_off", 3, 1, 0, 48)]),
                ("AO", 1, 127, []), ("AO", 0, 0, []),
                ("AO", 2, 127, [("key_on", 3, 1, 0, 48, 64, 64), ("key_off", 3, 1, 0, 48)]),
                ("AE", 0, 127, [("key_on", 3, 1, 0, 48, 64, 64), ("key_off", 3, 1, 0, 48)]),
                ("AE", 1, 127, [("key_off", 3, 1, 0, 48)]), ("AE", 0, 0, [("key_on", 3, 1, 0, 48, 64, 64),
                                                                          ("key_off", 3, 1, 0, 48)]),
                ("AE", 2, 127, [("key_on", 3, 1, 0, 48, 64, 64), ("key_off", 3, 1, 0, 48)])):
            seq = played(game, quiet, lambda s: setattr(s, "mute", mute), lambda s: setattr(s, "left", left))
            self.assertEqual(seq.tick()[:-2], want, (game, mute, left))

    def test_what_no_sequence_of_the_discs_reaches_is_refused(self):
        for raw, refusal in ((b"\xff\x51\x03\x07\xa1\x20", "a meta event 0x51"), (b"\xb0\x0a\x40", "controller 10"),
                             (b"\x80\x30\x00", "a status 0x80"), (b"\xa0\x30\x00", "a status 0xa0"),
                             (b"\xd0\x30", "a status 0xd0"), (b"\x30\x40", "a data byte with no status of an event before it")):
            with self.assertRaisesRegex(Refused, refusal, msg=raw):
                played("AO", chunk([(0, raw)])).tick()
        under = played("AO", chunk([(0, b"\x40")]), lambda s: setattr(s, "status", sequencer.META))
        with self.assertRaisesRegex(Refused, "a data byte under the running status of a track's end, which the "
                                             "library reads as a meta event's type"):
            under.tick()
        chained = played("AO", TWO, lambda s: setattr(s, "next", 3))
        with self.assertRaisesRegex(Refused, "a sequence chained to another"):
            calls(chained, 40)

    def test_a_delta_is_seven_bits_a_byte_for_as_long_as_the_top_bit_is_set(self):
        self.assertEqual([vlq(n) for n in (0, 0x7F, 0x80, 0x3FFF, 0x4000, 0x200000)],
                         [b"\x00", b"\x7f", b"\x81\x00", b"\xff\x7f", b"\x81\x80\x00", b"\x81\x80\x80\x00"])
        for n in (0, 0x7F, 0x80, 0x3FFF, 0x4000, 0x0FFFFFFF):
            self.assertEqual(sequencer.varlen(b"\xaa" + vlq(n) + b"\x55", 1), (n, 1 + len(vlq(n))), n)


class RunOut(unittest.TestCase):
    def test_a_sequence_whose_bytes_end_before_its_track_does_is_refused_at_its_open_or_as_it_plays(self):
        cut = sequencer.chunk(sequencer.notes(2))[:-4]
        with self.assertRaisesRegex(sequencer.Refused, "^a sequence whose bytes end before its track does"):
            sequencer.Sequence("AO", cut[:12])
        seq = sequencer.Sequence("AO", cut)
        seq.play(1)
        with self.assertRaisesRegex(sequencer.Refused, "^a sequence whose bytes end before its track does"):
            for _ in range(4000):
                seq.tick()


class ByHand(unittest.TestCase):
    def test_the_chunks_made_up_are_the_same_every_time_and_the_model_refuses_each_as_its_chunk_says(self):
        made = list(sequencer.by_hand())
        self.assertEqual(made, list(sequencer.by_hand()))
        self.assertEqual((len(made), sum(len(plans) for _name, _body, plans, _refused in made)), (25, 42))
        refused = []
        for name, body, plans, refusal in made:
            for plan, game in ((plan, game) for plan in plans for game in ("AO", "AE")):
                self.assertTrue(plan.rate in (sequencer.RATE, 50) and 0 <= plan.ahead < 4 and plan.limit > 0, name)
                got = None
                try:
                    seq = Sequence(game, body, 0, plan.bank, plan.rate)
                except Refused as e:
                    got = "open", e.answer
                else:
                    seq.volumes(plan.left, plan.right)
                    seq.play(plan.repeat)
                    try:
                        for tick in range(plan.limit):
                            for at, what, count in plan.later:
                                if at == tick:
                                    seq.stop() if what == "stop" else seq.play(count)
                            seq.tick()
                    except Refused as e:
                        got = "play", e.answer
                self.assertEqual(got and got[0], refusal, (name, game))
                refused += [(name, *got)] if got and game == "AO" else []
        self.assertEqual(refused, [("a header that opens on neither S nor p, behind two opened ahead", "open", None),
                                   ("a version other than 1", "open", -1), ("a tempo's meta event", "play", None),
                                   ("a data byte before any status", "play", None),
                                   ("a note keyed off by status 0x80", "play", None)])

    def test_a_chunk_is_its_header_its_events_and_the_end_of_its_track(self):
        self.assertEqual(chunk([(0x80, b"\x90\x30\x40")], tempo=0x123456, resolution=0x1E0, first=5),
                         b"pQES\x00\x00\x00\x01\x01\xe0\x12\x34\x56\x04\x02\x05\x90\x30\x40\x81\x00\xff\x2f\x00\x00")
        self.assertEqual(notes(1, step=7, channel=3, program=9, velocity=90),
                         [(0, b"\xc3\x09"), (7, b"\x93\x30\x5a"), (7, b"\x93\x30\x00")])
        self.assertEqual((ENDED, STOPPING, PLAYING), (0x200, 4, 1))


if __name__ == "__main__":
    unittest.main()
