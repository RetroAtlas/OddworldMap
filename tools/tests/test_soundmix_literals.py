"""The numbers tests/unit/soundmix.test.js, tests/unit/soundmix-pass.test.js, tests/unit/soundmix-press.test.js,
tests/unit/soundmix-reverb.test.js and tests/unit/soundmix-edges.test.js hold of the two models, the hint fly's with them: stdlib only, no disc."""
import collections
import concurrent.futures
import functools
import itertools
import json
import re
import sys
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent)]

import hintfly_trace  # noqa: E402
import lcd_trace  # noqa: E402
import pressing  # noqa: E402
import reverb_trace  # noqa: E402
import voice_trace  # noqa: E402
from literals import LONGEST, Literals, digest, js, lasting, tones  # noqa: E402
from oddmap import sequencer, sounds, spu, voice  # noqa: E402
from oddmap.fixed import s16  # noqa: E402
from oddmap.paths import ROOT  # noqa: E402
from oddmap.sound import Effect  # noqa: E402

TICKS = 30                          # the engine's ticks a second, which a held call's frames count
SETTLED = 32                        # the frames by which a tone the map plays has its envelope come to rest
PAST = 4410                         # the frames past a press's end its voice is drawn for, to be silent


class PortLiterals(Literals):
    """the numbers the three tests hold of the models are the models', over the indexes, banks' files and bodies
    the viewer ships and over the tones the second makes up"""
    # each call the test makes over what the site ships, as written, and how often: one more is a run to make here
    VOICED = {"voices(heard, SOUNDS, BANKS.AO.E1SNDFX)": 2, "voices(heard, SOUNDS, BANKS.AO.MLSNDFX)": 1,
              "voices(heard, SOUNDS, BANKS.AO.D1SNDFX)": 1, "voices(heard, SOUNDS, BANKS.AO.D2ENDER ?? null)": 1,
              "voices(heard, SOUNDS, {tones: [], keys: {}})": 1, "voices(heard, SOUNDS, null)": 1,
              "voices(heard, SOUNDS, bank)": 1, "voices([{...heard[0], effect}], SOUNDS, BANKS.AO.E1SNDFX)": 1}
    HEARD, PLAYED = 2, 9            # the swarms the test has a pass hear, and the banks whose files it asks for
    TICKED, SCREENS = 10, 2         # the voices of what ticks the test holds, and the LCD screens it has heard
    # how often the test asks each thing a model answers: once more is a run for a test here to make
    ASKED = {"bodyBuffer": 1, "bodyFiles": 12, "grid": 1, "keyed": 4, "sounded": 4, "voices": 13}
    INDEXES = {"SOUNDS": "AO", "EXODDUS": "AE"}        # the test's name for each game's index
    PRESSES = 9                     # the presses the test holds by their numbers beside the digest

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.flies = hintfly_trace.committed()

    def test_the_calls_the_test_makes_are_the_ones_made_here(self):
        self.assertEqual(collections.Counter(re.findall(r"\bvoices\([^()]*SOUNDS, (?:[^()]|\(\w+\))*\)", self.passed)),
                         self.VOICED)
        self.assertEqual(len(re.findall(r"= heardOf\(", self.passed)), self.HEARD)
        self.assertEqual(len(re.findall(rf"\bbodyFiles\((?:{'|'.join(self.INDEXES)}), ", self.passed)), self.PLAYED)
        self.assertEqual(collections.Counter(re.findall(rf"\b({'|'.join(self.ASKED)})\(", self.passed)), self.ASKED)
        for name, key in self.INDEXES.items():
            self.stands(self.passed, f'const {name} = pub("{voice_trace.GAMES[key]["sounds_file"]}");')

    def test_the_buffer_the_test_makes_of_a_shipped_body_is_as_long_as_the_models_grid_and_at_the_spus_rate(self):
        pad = int(self.one(self.spu, r"assert\.equal\(drawn\.length, count \+ (\d+), file\);"))
        self.stands(self.law, f"assert.equal(HERTZ, {voice.HERTZ});")
        long = self.one(self.passed, r"const bytes = new Uint8Array\(readFileSync\(new URL\(`\.\./\.\./public/"
                        r"\$\{(\w+)\}`, import\.meta\.url\)\)\); const made = bodyBuffer\(bytes\);")
        file = self.one(self.passed, rf'\b{long} = "([^"]+)"')
        frames = voice_trace.body(self.tables, file)["grids"][voice_trace.GRID]["count"] + pad
        self.stands(self.passed, f"const BUFFER = {{length: {frames}}};")
        self.stands(self.passed, f"assert.deepEqual(made.shape, {{length: {frames}, sampleRate: {voice.HERTZ}}});")

    def askings(self, seed, ticks):
        """[tick, volume, pitch] of every asking of a swarm at rest, its cursors from a seed"""
        rest = hintfly_trace.trace(self.flies, 0, ticks, seed=seed)["sounds"]
        return [[int(part) for part in asked.split(":")] for asked in rest.get(self.WORD, "").split()]

    def swarms(self):
        """the swarms the test has a pass hear as a path places them: each its name there, its place among its
        path's objects, the bank of its level, the ticks it is heard through and the askings the test holds"""
        runs = re.findall(r'const (\w+) = placed\("\w+", \d+, (\d+)\); assert\.deepEqual\(\[\1\.cam\.name, '
                          r'bankOf\(SOUNDS, \1\.lvl, \1\.path\)\], \["\w+", "(\w+)"\]\); const heard = heardOf\(\1, (\d+)\); '
                          r"assert\.deepEqual\(told\(heard\), (\[.*?\])\);", self.passed)
        self.assertEqual(len(runs), self.HEARD)
        return [(name, int(place), bank, int(ticks), json.loads(held)) for name, place, bank, ticks, held in runs]

    def test_the_askings_the_test_has_a_pass_hear_of_a_swarm_are_the_hint_flys_models(self):
        seed = int(self.one(self.mix, r"const swarm = \(seed = (\d+)\) =>"))
        ticks = int(self.one(self.mix, r"for \(let tick = 1; tick <= (\d+); tick\+\+\) for \(let pass = 0;"))
        self.stands(self.mix, f"const ASKINGS = {json.dumps(self.askings(seed, ticks))};")
        for name, place, _, ticks, held in self.swarms():
            self.assertEqual(held, self.askings(place & 255, ticks), name)

    def test_the_voices_the_test_has_a_pass_start_of_an_asking_are_the_models(self):
        files = dict(zip(("LONG", "SHORT"), self.one(self.passed, r'const LONG = "([^"]+)", SHORT = "([^"]+)";')))
        sounding = self.table(self.passed, "const SOUNDING = ", ";", 7)
        heard = []
        for name, _, bank, _, asked in self.swarms():
            made = [voice_trace.call(self.tables, self.WORD, bank, volume, to) for _, volume, to in asked]
            heard.append(any(made))
            if not any(made):
                self.stands(self.passed, f"assert.deepEqual(voices(heard, SOUNDS, BANKS.AO.{bank} ?? null), []);")
                continue
            self.stands(self.passed, f"voices(heard, SOUNDS, BANKS.AO.{bank}), "
                        f"SOUNDING.map(([rate, gain]) => voiced({name}.record, LONG, rate, gain)));")
            self.assertEqual([[(held["file"], held["rate"], *held["gains"]) for held in voices] for voices in made],
                             [[(files["LONG"], rate, gain, gain)] for rate, gain in sounding], name)
        self.assertEqual(heard, [True, False])
        rate, gain = self.table(self.passed, "const [rate, gain] = ", ";", 2)
        volume = int(self.one(self.passed, r"const heard = \[\{record, effect, tick: 1, pitch: null, volume: (\d+)\}\];"))
        self.stands(self.passed, f'const [record, effect] = [{{}}, "{self.WORD}"];')
        loud = re.findall(r'assert\.deepEqual\(voices\(heard, SOUNDS, BANKS\.AO\.(\w+)\), '
                          r"\[voiced\(record, (LONG|SHORT), rate, gain(?:, (\w+))?\)\]\);", self.passed)
        self.assertEqual([(file, named) for _, file, named in loud], [("SHORT", ""), ("LONG", "d1")])
        words = ("priority", "adsr1", "adsr2")
        for bank, file, named in loud:
            held, tone = self.voice(bank, volume), self.hum
            if named:
                self.stands(self.passed, f"const [{named}] = tones(SOUNDS.sounds.{self.WORD}, BANKS.AO.{bank}); "
                            f"assert.notEqual({named}.adsr2, HUM.adsr2);")
                tone = self.tables.effects[self.WORD][1][bank][0]
                self.assertNotEqual(tone["adsr2"], self.hum["adsr2"])
            self.assertEqual([held["file"], held["rate"], held["gains"][0], held["reverb"]],
                             [files[file], rate, gain, True], bank)
            self.assertEqual([held[word] for word in words], [tone[word] for word in words], bank)
        to, volume, bank, count = self.one(
            self.passed, r'const heard = \[\{record: \{\}, effect: "HintFly", tick: 1, pitch: (-?\d+), volume: (\d+)\}\]; '
            r"assert\.equal\(voices\(heard, SOUNDS, BANKS\.AO\.(\w+)\)\.length, (\d+)\);")
        self.assertEqual(len(voice_trace.call(self.tables, self.WORD, bank, int(volume), int(to))), int(count))

    def test_the_files_the_test_has_a_bank_play_are_the_ones_the_models_voices_play_there_of_the_effects_heard(self):
        files = dict(re.findall(r'\b([A-Z_]+) = "(sounds/[a-z]+/\w+\.vb)"', self.passed))
        hearing = " ".join((ROOT / "public" / "js" / "engine" / "hearing.js").read_text().split())
        heard = re.findall(r"(\w+): \w+", self.one(hearing, r"const TESTS = \{([^{}]*)\};"))
        self.assertIn(self.WORD, heard)
        swept = {name: voice_trace.sweep(self.games[key])["effects"] for name, key in self.INDEXES.items()}
        listed = self.one(self.passed, r"const HEARD = \[([^\]]*)\];")
        self.assertEqual(json.loads(f"[{listed}]"), sorted(heard))
        played = re.findall(rf"bodyFiles\(({'|'.join(self.INDEXES)}), (?:BANKS\.(?:AO|AE)\.(\w+)(?: \?\? null)?|null), "
                            r"(HEARD|\[[^\]]*\])\), \[([A-Z_, ]*)\]\)", self.passed)
        self.assertEqual(len(played), self.PLAYED)
        for name, bank, asked, held in played:
            effects = sorted(heard) if asked == "HEARD" else json.loads(asked)
            keyed = dict.fromkeys(voice["file"] for word in effects if word in heard
                                  for voice in swept[name].get(word, {}).get(bank, ()))
            self.assertEqual(list(keyed), [files[body] for body in held.split(", ") if body], (name, bank, asked))

    def test_the_envelopes_the_test_has_the_map_play_are_ones_the_model_holds_at_its_top_from_its_first_frames(self):
        self.stands(self.passed, "for (const [adsr1, adsr2, moves] of MOVING) "
                    "assert.equal(moving({adsr1, adsr2}), moves, `${adsr1}/${adsr2}`);")
        played = [(adsr1, adsr2) for adsr1, adsr2, moves in self.rows(self.passed, "const MOVING = ", ";", 13)
                  if not moves]
        self.assertEqual(len(played), 5)
        for adsr1, adsr2 in played:
            *_, (last, level) = spu.Envelope(adsr1, adsr2).run(10 * voice.HERTZ)
            self.assertLessEqual(last, SETTLED, (hex(adsr1), hex(adsr2)))
            self.assertGreaterEqual(level, spu.LOUDEST - 8, (hex(adsr1), hex(adsr2)))

    def test_the_voice_the_test_has_a_pass_start_of_each_thing_that_ticks_is_its_games_models(self):
        self.stands(self.passed, "const sounds = pub(file); const held = filesOf(sounds)[bank]; "
                    "const [tone] = tones(sounds.sounds[effect], held); "
                    "const ticked = [{record, effect, tick: 1, pitch: null, volume}]; "
                    "assert.deepEqual(voices(ticked, sounds, held), "
                    "[{...voiced(record, tone.file, rate, gain, tone), reverb: wet}], `${file} ${effect} ${bank}`);")
        made = self.table(self.passed, "for (const [file, effect, bank, volume, rate, gain, wet] of ",
                          ") {const sounds = pub(file);", self.TICKED)
        games = {voice_trace.GAMES[key]["sounds_file"]: tables for key, tables in self.games.items()}
        hearing = " ".join((ROOT / "public" / "js" / "engine" / "hearing.js").read_text().split())
        heard = set(re.findall(r"(\w+): \w+", self.one(hearing, r"const TESTS = \{([^{}]*)\};")))
        self.assertEqual({file for file, *_ in made}, set(games))
        for tables in games.values():
            self.assertEqual({effect for file, effect, *_ in made if games[file] is tables},
                             set(tables.effects) & heard - {self.WORD})
        for file, effect, bank, volume, rate, gain, wet in made:
            (held,) = voice_trace.call(games[file], effect, bank, volume)
            self.assertEqual([held["rate"], *held["gains"], held["reverb"]], [rate, gain, gain, wet],
                             (file, effect, bank))

    @staticmethod
    def rolled(low, high, dice):
        """the engine's roll between two ends on a press's dice, or the end where they meet, as the model rolls"""
        world = voice.World("AO", ())
        world.byte = lambda: next(dice)
        return world.roll(low, high)

    @staticmethod
    def ends(call):
        """[(the bytes that bring a roll to its low end, those that bring it to its high)] for each roll of a
        call's in the order its rolls take them: the roll that parts two effects and the one between rows, the
        volume's, a byte naming an effect, the byte sending a call by the camera to its first side and to the
        next, the quieter and the louder, and the pitch's, two bytes for a span past a byte, the span's signed
        number below and above, for a pick of values the byte naming the last, and the roll a pitch is stepped
        from"""
        def spanned(ends):
            span = abs(ends[1] - ends[0])
            return ([0], [span]) if span < sounds.WIDE else ([-span >> 8 & 255, -span & 255], [span >> 8, span & 255])

        def ranged(v):
            return isinstance(v, list) and v[0] != v[1]
        effect, pitch = call["effect"], call.get("pitch")
        among = effect if isinstance(effect, dict) else {}
        return ([spanned(call["before"][-1])] if "parted" in among else []) + \
            ([([0], [len(among["roll"]) - 1])] if "roll" in among else []) + \
            [spanned(v) for v in [call.get("volume", call.get("left"))] if ranged(v)] + \
            ([([0], [len(among["of"]) - 1])] if "of" in among and "parted" not in among else []) + \
            ([([0], [call["direction"]["parted"][0]])] if "direction" in call else []) + \
            [spanned(v) for v in [pitch] if ranged(v)] + \
            ([([0], [len(pitch["of"]) - 1])] if isinstance(pitch, dict) and "of" in pitch else []) + \
            ([spanned([0, pitch["up"]])] if isinstance(pitch, dict) and "from" in pitch else []) + \
            ([spanned(pitch["roll"])] if isinstance(pitch, dict) and "less" in pitch and "roll" in pitch else [])

    @classmethod
    def pressed(cls, calls, dice):
        """[(the effect, the volume, the pitch or None, the sides or None)] a press asks of an entry's calls on
        dice of its own, each volume rolled where it is a roll, the side of the screen the next byte picks for a
        call by the camera, its left or right at two thirds and two ninths of the volume, and then its pitch as
        the player settles it, one stepped from a roll, or none, less a field's value rolled there, or the one of its
        values the next byte names, a call at two sides, a class's
        routine's among them, with its sides, rolled once for both where they are a roll, and a sequence's
        player its sequence and its sides, none for its table's volume"""
        dice = itertools.cycle(dice)
        out = []
        risen = next((call["pitch"]["from"] for call in calls if isinstance(call.get("pitch"), dict)
                      and "from" in call["pitch"]), None)
        made = cls.rolled(*risen, dice) if risen else None
        for call in calls:
            if "repeat" in call:
                effect = call["effect"]
                side = call.get("left", call.get("volume"))
                one = cls.rolled(*side, dice) if isinstance(side, list) else side
                sides = None if side is None else [one, one] if "right" not in call or isinstance(call["left"], list) \
                    else [call["left"], call["right"]]
                out.append((effect, None, None, sides))
                continue
            sided = "left" in call
            rolled = sided and isinstance(call["left"], list)
            volume = (call["left"] if rolled else 0) if sided else call["volume"]
            pitch, effect = call.get("pitch", 0), call["effect"]
            among = effect if isinstance(effect, dict) else {}
            came = cls.rolled(*call["before"][-1], dice) if "parted" in among else None
            if "roll" in among:
                effect = among["roll"][cls.rolled(0, len(among["roll"]) - 1, dice)]
            loud = cls.rolled(*volume, dice) if isinstance(volume, list) else volume
            if "of" in among:
                effect = among["of"][next(dice) % len(among["of"]) if came is None else int(came >= among["parted"])]
            side = 0
            if "direction" in call:
                byte, ends = next(dice), call["direction"]["parted"]
                side = call["direction"]["of"][next((k for k, end in enumerate(ends) if byte < end), len(ends))]
            near, far = int(2 * loud / 3), int(2 * loud / 9)
            if isinstance(pitch, dict) and "from" in pitch:
                to = cls.rolled(made, made + pitch["up"], dice)
            elif isinstance(pitch, dict) and "less" in pitch:
                step = cls.rolled(*pitch["roll"], dice) * pitch["times"] if "roll" in pitch else 0
                to = s16(step - pitch["less"]) or None
            elif isinstance(pitch, dict):
                to = pitch["of"][next(dice) % len(pitch["of"])]
            else:
                low, high = pitch if isinstance(pitch, list) else (pitch, pitch)
                to = cls.rolled(low, high, dice) if low or high else None
            aside = ([near, far] if side == 3 else [far, near]) if side else None
            out.append((effect, 0 if sided or side else loud, to,
                        ([loud, loud] if rolled else [call["left"], call["right"]]) if sided else aside))
        return out

    @staticmethod
    def off(call):
        """the frame a held or re-keyed call's voice is keyed off at, the game's frames at the SPU's rate"""
        keyed = call.get("hold", call.get("rekey"))
        return None if keyed is None else keyed * voice.HERTZ // TICKS

    @staticmethod
    def start(call):
        """[the frame a call made some frames into its moment starts its voices at], or none for one made
        at its start"""
        return [call["tick"] * voice.HERTZ // TICKS] if call.get("tick") else []

    @staticmethod
    @functools.lru_cache(maxsize=None)
    def places(game):
        """the places of the paths the game plays, by the bank each sounds through"""
        site = ROOT / "public"
        levels = json.loads((site / voice_trace.GAMES[game]["sounds_file"]).read_text())["levels"]
        out = collections.defaultdict(set)
        for lvl in json.loads((site / f"map_data_{game.lower()}.json").read_text())["levels"]:
            level = levels.get(lvl["short"]) or {}
            for path in lvl["paths"]:
                if not any(tlv["name"] == "DemoSpawnPoint" for tlv in path["tlvs"]):
                    bank = ((level.get("ender") if path.get("section") else level) or {}).get("bank")
                    out[bank].add(f"{lvl['short']} ender" if path.get("section") else lvl["short"])
        return out

    @classmethod
    def held_through(cls, game, bank):
        """a call as a press in a bank holds it: a hold of each place the one number it names for the places played
        through the bank, a median stroke its number, and a pitch a record's field holds, or one stepped less
        what it holds, at the default a card opened from no record voices it at"""
        keys = cls.places(game)[bank]

        def held(call):
            if isinstance(call.get("pitch"), dict) and "field" in call["pitch"]:
                call = {**call, "pitch": call["pitch"]["else"]}
            elif isinstance(call.get("pitch"), dict) and "less" in call["pitch"]:
                pitch = call["pitch"]
                call = {**call, "pitch": {**{k: pitch[k] for k in ("roll", "times") if k in pitch}, "less": pitch["else"]}}
            hold = call.get("hold")
            if not isinstance(hold, dict):
                return call
            if "stroke" in hold:
                return {**call, "hold": hold["stroke"]}
            values = {hold[key] for key in keys if key in hold}
            return {**call, "hold": values.pop()} if len(values) == 1 else call
        return held

    @staticmethod
    @functools.lru_cache(maxsize=None)
    def index(game):
        """the index the site ships for a game"""
        return json.loads((ROOT / "public" / voice_trace.GAMES[game]["sounds_file"]).read_text())

    @classmethod
    def voiced(cls, game, bank, asked, calls):
        """the voices a press of an entry's calls plays in a bank on one library, as the test writes them: a row's
        call's at full scale, or at half where the call says so, as the camera's own screen hears it, and a note's
        with no row, a held or re-keyed one's keyed off at its frames,
        and a sequence's, none keyed at a pitch of none or too slow to fall silent within the press's minute and
        none of a call whose effect the index does not carry in the bank"""
        tables, shipped = cls.games[game], cls.index(game)["sounds"]
        bodies = {tone["file"]: tables.bodies.get(tone["file"]) or (ROOT / "public" / tone["file"]).read_bytes()
                  for toned in tables.keys[bank].values() for tone in toned}
        plays = []
        for (effect, volume, pitch, sides), call in zip(asked, calls):
            if bank not in shipped.get(effect, {}).get("in", []):
                continue
            at = call.get("tick", 0) * pressing.BLANKS
            if "repeat" in call:
                plays.append({"at": at, "body": (ROOT / "public" / shipped[effect]["file"]).read_bytes(),
                              "sides": sides or [shipped[effect]["volume"]] * 2, "repeat": call["repeat"],
                              "hold": call.get("hold"), "keys": tables.keys[bank]})
                continue
            keyed = call["hold"] if isinstance(call.get("hold"), int) else call.get("rekey")
            off_at = None if keyed is None else at + keyed * pressing.BLANKS
            if sounds.NOTE.fullmatch(effect):
                program, note = shipped[effect]["program"], shipped[effect]["note"]
                plays.append({"at": at, "off_at": off_at, "lone": Effect(effect, 0, program, note, 0, 0, 0),
                              "tones": tables.keys[bank][f"{program}/{note}"], "volume": volume, "pitch": pitch})
                continue
            row, banks = tables.effects[effect]
            plays.append({"at": at, "off_at": off_at, "row": row, "tones": banks[bank], "volume": volume,
                          "pitch": pitch, "sides": sides, "half": call.get("half", False)})
        over = voice.gain(voice.main(tables.volume))
        out = []
        for play, voices in zip(plays, pressing.press(game, plays, bodies, tables.around)):
            for file, pitch, left, right, adsr1, adsr2, reverb, start, off, cut, frames in voices:
                rowed = "row" in play or "lone" in play
                if not pitch or frames is not None and start + frames > LONGEST:
                    continue
                out.append([file, pitch, adsr1, adsr2, off, ("voice", file, pitch, adsr1, adsr2, off, frames),
                            voice.gain(left) * over, voice.gain(right) * over, reverb, *([start] if start else []),
                            *([cut] if not rowed or cut is not None else [])])
        return out

    @classmethod
    @functools.lru_cache(maxsize=None)
    def pressings(cls):
        """every press the test digests, the parts of its line with each voice's frames by what draws them, the
        voices of the presses made in a pool of processes"""
        cards = json.loads((ROOT / "public" / "soundcards.json").read_text())
        heads, asks = [], []
        for game, kinds in cards.items():
            tables = cls.games[game]
            for kind, held in kinds.items():
                for whole in held["sounds"]:
                    entry = {**whole, "calls": [call for call in whole["calls"] if "effect" in call]}
                    shipped = cls.index(game)["sounds"]
                    banks = sorted({bank for call in entry["calls"] for effect in sounds.effects_of(call)
                                    for bank in ([bank for bank, toned in tables.effects[effect][1].items() if toned]
                                                 if effect in tables.effects else shipped.get(effect, {}).get("in", []))})
                    risen = next((call["pitch"]["from"] for call in entry["calls"]
                                  if isinstance(call.get("pitch"), dict) and "from" in call["pitch"]), None)
                    rolled = (cls.ends({"effect": "", "pitch": risen}) if risen else []) + \
                        [both for call in entry["calls"] for both in cls.ends(call)]
                    low, high = ([byte for both in rolled for byte in both[end]] for end in (0, 1))
                    for bank in banks:
                        calls = [*map(cls.held_through(game, bank), entry["calls"])]
                        each = [call for call in calls for _ in range(call.get("pieces", 1))]
                        for dice in (low, high) if rolled else ([0],):
                            asked = cls.pressed(calls, dice)
                            heads.append([game, kind, entry["id"], bank, dice,
                                          [[sides or volume, pitch] for _, volume, pitch, sides in asked]])
                            asks.append((game, bank, cls.pressed(each, dice), each))
        with concurrent.futures.ProcessPoolExecutor(initializer=ready) as pool:
            return [[*head, voiced] for head, voiced in zip(heads, pool.map(voicing, asks, chunksize=32))]

    @classmethod
    def schedules(cls):
        """every press the test digests as its schedule alone, a line each, as the test writes its lines"""
        return [js([*line[:6], [[*v[:5], *v[6:]] for v in line[6]]]) for line in cls.pressings()]

    @classmethod
    @functools.lru_cache(maxsize=None)
    def presses(cls):
        """every press the test digests, a line each, as the test writes its lines, each voice drawn by the
        model in a pool of processes, the longest first"""
        lines = cls.pressings()
        voices = sorted({v[5] for line in lines for v in line[6]}, key=lambda v: (-(v[6] or 0), repr(v)))
        with concurrent.futures.ProcessPoolExecutor() as pool:
            drawn = dict(zip(voices, pool.map(pressing.drawn, voices)))
        return [js([*line[:6], [[*v[:5], *drawn[v[5]], *v[6:]] for v in line[6]]]) for line in lines]

    def test_the_digest_the_test_holds_the_schedule_of_every_press_to_is_its_games_models(self):
        self.stands(self.press, 'const digest = (held) => createHash("sha1").update(held.join("\\n")).digest("hex"); '
                    'assert.equal(digest(lines.map(scheduleOf)), SCHEDULED, "the schedules of the presses");')
        self.stands(self.press, "const [game, type, id, bank, dice, asked, voiced] = JSON.parse(line); "
                    "const schedule = voiced.map((v) => [...v.slice(0, 5), ...v.slice(7)]); "
                    "return JSON.stringify([game, type, id, bank, dice, asked, schedule]);}")
        self.stands(self.press, f'const SCHEDULED = "{digest(self.schedules())}";')

    def test_the_digest_the_test_holds_a_press_of_every_sound_of_the_catalogue_to_is_its_games_models(self):
        self.stands(self.press, 'assert.equal(digest(lines), PRESSED, "the presses with each voice drawn");')
        self.stands(self.press, "const calls = entry.calls.map(heldThrough(game, entry, bank)); ")
        self.stands(self.press, "const voiced = started.map((v) => [v.file, v.pitch, v.adsr1, v.adsr2, v.off, "
                    "...drawnOf(v), v.left, v.right, v.wet, ...(v.start ? [v.start] : []), "
                    "...(v.cut === undefined ? [] : [v.cut])]); const where = `${game} ${type} ${id} ${bank}`; "
                    "assert.ok(voiced.every((v) => v[5] !== null), `${where}: a voice that never ends`); "
                    "const spans = started.map((v, n) => [v.start ?? 0, (v.start ?? 0) + voiced[n][5]]); "
                    "assert.ok(spans.every(([, end]) => end <= MINUTE), `${where}: a press past its minute`); "
                    "assert.ok(atOnce(spans) <= VOICES, `${where}: more voices at once than the library's`); "
                    "lines.push(JSON.stringify([game, type, id, bank, dice, asked, voiced]));")
        self.stands(self.press, f"const VOICES = {voice.VOICES};")
        self.stands(self.press, ".filter((path) => !isDemoPath(path) && bankOf(INDEXES[game], lvl, path) === bank) "
                    ".map((path) => (path.section ? `${lvl.short} ender` : lvl.short)));")
        self.stands(self.press, "const values = new Set(keys.filter((key) => Object.hasOwn(hold, key)).map((key) => "
                    "hold[key])); assert.equal(values.size, 1, `${game} ${entry.id} ${bank}`);")
        self.stands(self.press, "const MINUTE = 60 * HERTZ;")
        self.assertEqual(60 * voice.HERTZ, pressing.MINUTE * pressing.BLANK)
        self.assertEqual(60 * voice.HERTZ, LONGEST)
        self.stands(self.press, f'const PRESSED = "{digest(self.presses())}";')

    def test_the_frames_the_test_has_a_held_press_drawn_for_are_the_models_and_its_key_offs_and_start_the_games(self):
        hold, rekey = (int(n) for n in self.one(self.press, r'const held = \{routine: "plain", effect: "HintFly", '
                                                r"volume: 30, pitch: 0, hold: (\d+)\}; .*?rekey: (\d+)\}\]\}"))
        tick = int(self.one(self.press, r"calls: \[\{\.\.\.held, hold: undefined, tick: (\d+)\}\]"))
        offs = self.table(self.press, "assert.deepEqual([voice.off, rekeyed.off, plain.off, voice.rate, plain.start, "
                          "voice.start ?? null], ", ");", 6)
        self.assertEqual(offs, [self.off({"hold": hold}), self.off({"rekey": rekey}), self.off({}), 1,
                                *self.start({"tick": tick}), None])
        off, frames = (int(n) for n in self.one(self.press, r"pressFrames\(\{\.\.\.looped, off: (\d+)\}, round\)"
                                                          r"\.length, (\d+)\);"))
        self.stands(self.press, "const round = new Uint8Array([0, 6, ...new Array(14).fill(0), 0, 3, "
                    "...new Array(14).fill(0)]); const looped = {...voice, pitch: 0x1000, off: null};")
        word, = (tone["adsr2"] for tone in self.tables.effects[self.WORD][1][self.BANK])
        body = bytes([0, 6] + [0] * 14 + [0, 3] + [0] * 14)
        self.assertEqual(lasting(body, 0x1000, self.hum["adsr1"], word, off), frames)
        self.assertIsNone(lasting(body, 0x1000, self.hum["adsr1"], word))
        self.assertEqual(pressing.lasting(body, 0x1000, self.hum["adsr1"], word, off), frames)
        self.assertIsNone(pressing.lasting(body, 0x1000, self.hum["adsr1"], word))

    def test_the_reference_presses_a_note_with_no_row_as_the_model_s_player_keys_it_and_keys_it_off_at_its_hold(self):
        tables = self.games["AE"]
        row = tables.effects["LCDScreen"][0]
        tones = tables.keys["MINES"][f"{row.program}/{row.note}"]
        for volume, pitch in ((3, None), (90, 16)):
            play = {"at": 0, "off_at": 60 * pressing.BLANKS, "lone": row, "tones": tones, "volume": volume,
                    "pitch": pitch}
            (voices,) = pressing.press("AE", [play], {}, tables.around)
            keyed = voice_trace.lone(tables, "MINES", row.program, row.note, volume, pitch)
            self.assertEqual([line[:6] for line in voices], [[held[part] for part in (
                "file", "pitch", "left", "right", "adsr1", "adsr2")] for held in keyed], (volume, pitch))
            self.assertEqual({line[8] for line in voices}, {60 * pressing.BLANKS * pressing.BLANK})

    def test_the_reference_counts_a_voice_s_frames_off_its_envelope_s_steps_as_the_walk_counts_them_one_by_one(self):
        keys = self.games["AO"].keys["E1SNDFX"]
        compared = 0
        for file, adsr1, adsr2 in sorted({(tone["file"], tone["adsr1"], tone["adsr2"]) for held in keys.values()
                                          for tone in held}):
            body = (ROOT / "public" / file).read_bytes()
            if spu.shape(body).repeat:
                continue
            for pitch in (0x800, 0x1000):
                for off in (None, 0, 500):
                    self.assertEqual(pressing.lasting(body, pitch, adsr1, adsr2, off),
                                     lasting(body, pitch, adsr1, adsr2, off), (file, pitch, off))
                    compared += 1
        self.assertEqual(compared, 642)
        # bodies and envelopes of its own at a count's edges: one falling silent as its body ends, and one keyed off
        # past its body's end that falls silent between the two
        for adsr1, adsr2, blocks, off in ((33023, 8128, 1, 17), (36416, 17947, 4, 301)):
            body = b"".join(bytes([0, 1 if n == blocks - 1 else 0]) + bytes(range(1, 15)) for n in range(blocks))
            self.assertEqual(pressing.lasting(body, 0x1000, adsr1, adsr2, off),
                             lasting(body, 0x1000, adsr1, adsr2, off), (adsr1, adsr2))

    def test_the_presses_the_test_holds_by_their_numbers_are_lines_of_its_digest(self):
        made = self.presses()
        held = self.table(self.press, "const PRESSES = ", ";", self.PRESSES)
        for press in held:
            self.assertIn(js(press), made, press[:4])
            for file, pitch, adsr1, adsr2, off, frames, sha, *_ in press[6]:
                heard = spu.heard(self.games[press[0]].bodies[file], pitch, adsr1, adsr2, frames + PAST, 0, off)
                self.assertEqual((spu.digest(heard[:frames]), any(heard[frames:])), (sha, False), press[:4])

    def test_the_reverb_the_test_has_a_press_heard_through_is_its_bank_s_depth_and_its_game_s_main_volume(self):
        text = self.one(self.wet, r"const DEPTHS = (\{.*?\}\}); ")
        held = json.loads(re.sub(r"\b0x[0-9a-f]+\b", lambda word: str(int(word[0], 16)),
                                 re.sub(r"(\w+):", r'"\1":', text)))
        mains = {}
        for game in ("AO", "AE"):
            doc = reverb_trace.index(game)
            self.assertEqual(held[game], {bank: voice.depth(word) for bank, word in reverb_trace.depths(doc).items()
                                          if bank in doc["banks"]}, game)
            mains[game] = f"0x{voice.main(doc['volume']):x} / 0x4000"
        self.stands(self.wet, f"const MAINS = {{AO: {mains['AO']}, AE: {mains['AE']}}};")

    def test_the_voices_the_test_has_a_press_of_a_sequence_play_are_the_models(self):
        self.stands(self.press, "const played = (name, call) => pressSequence(INDEXES.AO, bank, "
                    'Buffer.from(TUNES[name], "hex"), call, held).map((v) => JSON.stringify([...Object.values(v), '
                    "pressFrames(v, held.get(v.file)).length]));")
        tunes = dict(re.findall(r'(\w+): "([0-9a-f]+)"', self.one(self.press, r"const TUNES = \{([^{}]*)\};")))
        keys = self.games["AO"].keys["E1SNDFX"]
        bodies = {tone["file"]: (ROOT / "public" / tone["file"]).read_bytes() for held in keys.values()
                  for tone in held}
        made = {}
        for name, sides, repeat, hold in (("tune", [127, 127], 1, None), ("loop", [5, 200], 0, 15)):
            lines = [js(line) for line in pressing.pressed("AO", keys, self.games["AO"].volume,
                                                            bytes.fromhex(tunes[name]), sides, repeat, hold, bodies)]
            made[name] = [len(lines), digest(lines)]
        self.stands(self.press, f'const SEQUENCED = {{tune: [{made["tune"][0]}, "{made["tune"][1]}"], '
                    f'loop: [{made["loop"][0]}, "{made["loop"][1]}"]}};')
        self.stands(self.press, '["tune", {sides: [127, 127], repeat: 1}], ["loop", {sides: [5, 200], repeat: 0, '
                    "hold: 15}]]) {")
        with self.assertRaises(ValueError) as refused:
            pressing.pressed("AO", keys, self.games["AO"].volume, bytes.fromhex(tunes["refused"]), [127, 127], 1,
                             None, bodies)
        self.assertIn("a note keyed off in the blank it took a sounding voice's place in", str(refused.exception))

    def test_the_voices_the_test_has_a_press_of_a_sequence_play_in_a_bank_made_up_are_the_models(self):
        held = (ROOT / "tests" / "unit" / "soundmix-edges.test.js").read_text()
        start = held.index("const MADE = ") + len("const MADE = ")
        made = json.loads(held[start:held.index("\n};\n", start) + 2])
        rest = dict(key_min=0, key_max=127, vibrato_width=0, vibrato_time=0, portamento_width=0, portamento_time=0,
                    bend_min=0, bend_max=0, reserved1=0, reserved2=0, program=0, body=0, reserved3=0, reserved4=0,
                    reserved5=0, reserved6=0)
        tones = {name: {**rest, **made["plain"], **apart, "file": f"made/{body}.vb"}
                 for name, (body, apart) in made["tones"].items()}
        keys = {key: [tones[name] for name, count in listed for _ in range(count)]
                for key, listed in made["keys"].items()}
        bodies = {}
        for name, (blocks, round_) in made["bodies"].items():
            bodies[f"made/{name}.vb"] = b"".join(
                bytes([0, (4 if n == 0 and round_ else 0) | ((3 if round_ else 1) if n == blocks - 1 else 0)])
                + bytes(range(1, 15)) for n in range(blocks))
        found = {}
        for name, events in made["sequences"].items():
            raw = [((events[at + 1][0] - blank) * 16 if at + 1 < len(events) else 0,
                    bytes([0xC0 | channel, byte]) if what == "program" else
                    bytes([0x90 | channel, byte, 100 if what == "on" else 0]))
                   for at, (blank, channel, what, byte) in enumerate(events)]
            lines = [js(line) for line in pressing.pressed("AO", keys, 127, sequencer.chunk(raw), [127, 127], 1, None,
                                                            bodies)]
            found[name] = f'{name}: [{len(lines)}, "{digest(lines)}"]'
        self.assertEqual(list(found), ["cut", "unkeyed", "late", "end", "release"])
        self.stands(self.edges, "const EDGED = {" + ", ".join(found.values()) + "};")
        self.stands(self.edges, "const call = {sides: [127, 127], repeat: 1}; const lines = pressSequence(INDEXES.AO, "
                    "bank, madeChunk(events), call, held).map((v) => JSON.stringify([...Object.values(v), "
                    "pressFrames(v, held.get(v.file)).length]));")

    def test_the_ticks_the_test_has_a_pass_hear_of_an_lcd_screen_are_the_lcd_screens_models(self):
        made = self.table(self.mix, "for (const [g, short, id, at, name, ticks, last] of ",
                          ") {const way = shipped(g, short, id);", self.SCREENS)
        self.assertEqual({game for game, *_ in made}, set(self.games))
        for game, short, path, place, _, ticks, last in made:
            held, screens = lcd_trace.committed(game)
            record = next(record for *named, record in screens if named == [short, path, place])
            asked = lcd_trace.trace(game, held, place, record, last)["sounds"]
            self.assertEqual(list(asked), ["LCDScreen"])
            self.assertEqual(asked["LCDScreen"], " ".join(f"{tick}:0" for tick in ticks.split()), (game, short, path))

    def test_the_voices_the_test_has_a_pass_start_of_a_bank_of_two_tones_it_makes_up_are_the_models(self):
        self.stands(self.passed, f"const [HUM] = tones(SOUNDS.sounds.{self.WORD}, BANKS.{self.GAME}.{self.BANK});")
        self.stands(self.passed, "const voiced = (record, file, rate, gain, tone = HUM) => ({record, file, "
                    "pitch: rate * 0x400, rate, "
                    "left: gain, right: gain, reverb: true, priority: tone.priority, adsr1: tone.adsr1, "
                    "adsr2: tone.adsr2});")
        self.assertEqual(sorted(tones(self.passed)), ["marked", "panned", "shifted"])
        long = self.one(self.passed, r'const LONG = "([^"]+)",')
        rate, gain = self.table(self.passed, "const [rate, gain] = ", ";", 2)
        volume = int(self.one(self.passed, r"const heard = \[\{record, effect, tick: 1, pitch: null, volume: (\d+)\}\];"))
        marked = {**self.hum, **tones(self.passed)["marked"]}
        self.stands(self.passed, "const bank = filed(SOUNDS.sounds.HintFly, [marked, HUM]); "
                    "assert.deepEqual(voices(heard, SOUNDS, bank), "
                    f'[{{...voiced(record, "{marked["file"]}", rate, gain, marked), reverb: false}}, '
                    "voiced(record, LONG, rate, gain)]);")
        got = voice_trace.call(self.indexed(self.passed, ["marked", "HUM"]), "Row", "BANK", volume)
        parts = ("file", "rate", "reverb", "priority", "adsr1", "adsr2")
        self.assertEqual([[held[part] for part in parts] + held["gains"] for held in got],
                         [[tone["file"], rate, reverb, tone["priority"], tone["adsr1"], tone["adsr2"], gain, gain]
                          for tone, reverb in ((marked, False), ({**self.hum, "file": long}, True))])

    def test_the_voices_the_test_has_a_pass_start_of_an_effect_it_makes_up_part_as_the_models(self):
        file = tones(self.passed)["shifted"]["file"]
        own = int(self.one(self.passed, r"const bell = \{\.\.\.SOUNDS\.sounds\.HintFly, volume: (\d+)\};"))
        bell = self.indexed(self.passed, ["shifted"], volume=own)
        self.stands(self.passed, "const sounds = {...SOUNDS, sounds: {...SOUNDS.sounds, Bell: bell}}; "
                    "const bank = filed(bell, [shifted]); "
                    'const asked = (volume, pitch) => voices([{record: {}, effect: "Bell", tick: 1, pitch, volume}], '
                    'sounds, bank); const want = (volume, pitch) => keyed(sounds, "Bell", bank, volume, pitch)'
                    ".map((word) => sounded(word, sounds.volume));")
        self.stands(self.passed, f'assert.equal(voice.file, "{file}"); assert.deepEqual('
                    "[{rate: voice.rate, left: voice.left, right: voice.right}], want(volume, pitch));")
        after = ") {const [voice] = asked(volume, pitch);"
        for volume, to in self.table(self.passed, "for (const [volume, pitch] of ", after, 4):
            self.assertEqual([held["file"] for held in voice_trace.call(bell, "Row", "BANK", volume, to)], [file])
        volumes, pitches, size = self.one(self.passed, r"new Set\(\[([\d, ]+)\]\.flatMap\(\(volume\) => \[([\w, ]+)\]"
                                          r"\.map\(\(pitch\) => JSON\.stringify\(want\(volume, pitch\)\)\)\)\)\.size, "
                                          r"(\d+)\);")
        wants = {json.dumps(voice_trace.call(bell, "Row", "BANK", volume, to))
                 for volume in json.loads(f"[{volumes}]") for to in json.loads(f"[{pitches}]")}
        self.assertEqual(len(wants), int(size))

    def test_the_sides_the_test_has_a_pass_start_a_panned_tone_at_part_as_the_models(self):
        main = int(self.one(self.passed, r"const sounds = \{\.\.\.SOUNDS, volume: (\d+)\}; "
                            r"const bank = filed\(SOUNDS\.sounds\.HintFly, \[panned\]\);"))
        to, volume = self.one(self.passed, r"const \[voice\] = voices\(\[\{record: \{\}, "
                              rf'effect: "{self.WORD}", tick: 1, pitch: (-?\d+), volume: (\d+)\}}\], sounds, bank\); '
                              rf'const \[word\] = keyed\(sounds, "{self.WORD}", bank, \2, \1\);')
        more = self.one(self.passed, rf'assert\.notEqual\(word\.left, keyed\(sounds, "{self.WORD}", bank, (\d+), {to}\)'
                        r"\[0\]\.left\);")
        self.stands(self.passed, "assert.deepEqual([voice.rate, voice.left, voice.right], "
                    f"Object.values(sounded(word, {main}))); assert.ok(voice.left > voice.right && voice.right > 0); "
                    f"assert.notDeepEqual(sounded(word, {main}), sounded(word, SOUNDS.volume)); "
                    f'assert.notEqual(word.pitch, keyed(sounds, "{self.WORD}", bank, {volume})[0].pitch);')
        panned, full = self.indexed(self.passed, ["panned"], main=main), self.indexed(self.passed, ["panned"])
        (held,) = voice_trace.call(panned, "Row", "BANK", int(volume), int(to))
        self.assertTrue(held["gains"][0] > held["gains"][1] > 0)
        self.assertNotEqual(held["gains"], voice_trace.call(full, "Row", "BANK", int(volume), int(to))[0]["gains"])
        self.assertNotEqual(held["pitch"], voice_trace.call(panned, "Row", "BANK", int(volume))[0]["pitch"])
        self.assertNotEqual(held["left"], voice_trace.call(panned, "Row", "BANK", int(more), int(to))[0]["left"])

    def test_the_voice_the_test_has_a_pass_start_of_an_asking_is_the_model_s_of_the_game_its_index_says(self):
        effect, volume = self.one(self.passed, r'const heard = \[\{record, effect: "(\w+)", tick: 1, pitch: null, '
                                  r"volume: (\d+)\}\]; for \(const \[file, bank, rate, gain\] of ")
        self.stands(self.passed, "const sounds = pub(file); const held = filesOf(sounds)[bank]; "
                    f"const [tick] = tones(sounds.sounds.{effect}, held); "
                    "assert.deepEqual(voices(heard, sounds, held), [voiced(record, tick.file, rate, gain, tick)], file);")
        made = self.table(self.passed, "for (const [file, bank, rate, gain] of ", ") {const sounds = pub(file);", 2)
        self.assertEqual(sorted(file for file, *_ in made),
                         sorted(voice_trace.GAMES[key]["sounds_file"] for key in self.games))
        for key, tables in self.games.items():
            (bank, rate, gain), = [row[1:] for row in made if row[0] == voice_trace.GAMES[key]["sounds_file"]]
            (held,) = voice_trace.call(tables, effect, bank, int(volume))
            tone, = tables.effects[effect][1][bank]
            self.assertEqual([held["rate"], *held["gains"], held["reverb"]], [rate, gain, gain, True], key)
            self.assertEqual([held[part] for part in ("file", "priority", "adsr1", "adsr2")],
                             [tone[part] for part in ("file", "priority", "adsr1", "adsr2")], key)


def ready():
    """a process of the pool, with the tables the class reads"""
    PortLiterals.games = {key: voice_trace.committed(key) for key in ("AO", "AE")}


def voicing(asked):
    """the voices a press plays in a bank, as the class makes them, in a process of the pool"""
    return PortLiterals.voiced(*asked)


if __name__ == "__main__":
    unittest.main()
