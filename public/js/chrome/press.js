// What a press of a card's sound plays: the calls it asks, their voices scheduled on a pool of the
// press's own, the reverb it is heard through and the files it waits on. Importable in bare Node.

import { PREVIEW_GAIN, REVERB_GAIN } from "../config.js";
import { randomRange, sound } from "../engine/patrolkit.js";
import { depth } from "../engine/reverb.js";
import { open, play, stop, still, tick, volumes } from "../engine/sequencer.js";
import {
  LONGEST,
  QUIET,
  heard,
  keyOff,
  lasting,
  newEnvelope,
  run,
  silentFrom,
} from "../engine/spu.js";
import {
  EFFECT,
  allot,
  asked as askedOf,
  askedSides,
  blank,
  clamp,
  gain,
  keyedNote,
  main,
  off,
  offKind,
  offNote,
  pool,
  sounded,
  tones,
} from "../engine/voice.js";
import { effectsOf } from "../model/soundcards.js";
import { SLICE } from "../ui/audio.js";
import { BLANK, BLANKS, voices } from "./soundmix.js";

// what a press asks of a card's calls, each as a brain stating it asks, on dice of the press's own,
// the pitch their object is made with rolled before all else where one rises from it:
// its effect where the dice pick it, the roll that parts two and the engine's roll between rows ahead
// of the volume's and a byte after it, its volume rolled where it is a roll, the side of the screen
// a byte picks for a call by the camera, then its pitch as the player settles it, one stepped from a
// roll, or from none, less a field's value rolled there, or the one of its
// values a byte names, a call at two sides, a class's routine's at the player at two sides among
// them, with its two sides, rolled once for both where they are a roll;
// and a call of a sequence's player its sequence, its sides, or none for its table's volume, its times
// and its hold
export function pressed(calls, rnd) {
  const st = { tick: 0, seed: 0, sounds: [] };
  const risen = calls.find(({ pitch }) => pitch?.from)?.pitch.from;
  const made = risen && randomRange(st, rnd, ...risen);
  for (const call of calls) {
    const { left, right, pitch, effect } = call;
    if (call.repeat !== undefined) {
      const side = left ?? call.volume;
      const one = Array.isArray(side) ? randomRange(st, rnd, ...side) : side;
      const sides =
        side === undefined
          ? null
          : right === undefined || Array.isArray(left)
            ? [one, one]
            : [left, right];
      st.sounds.push({
        effect,
        tick: st.tick,
        sides,
        repeat: call.repeat,
        hold: call.hold ?? null,
      });
      continue;
    }
    const came = effect.parted === undefined ? null : randomRange(st, rnd, ...call.before.at(-1));
    const rolled = effect.roll?.[randomRange(st, rnd, 0, effect.roll.length - 1)];
    const sided = left !== undefined;
    const volume = sided ? (Array.isArray(left) ? left : 0) : call.volume;
    const loud = Array.isArray(volume) ? randomRange(st, rnd, ...volume) : volume;
    const named = !effect.of
      ? (rolled ?? effect)
      : came === null
        ? effect.of[rnd() % effect.of.length]
        : effect.of[came < effect.parted ? 0 : 1];
    const to = pitch?.of ? 0 : pitch?.from ? [made, made + pitch.up] : pitch;
    const byte = call.direction ? rnd() : null;
    const side =
      byte === null
        ? 0
        : (call.direction.of[call.direction.parted.findIndex((end) => byte < end)] ??
          call.direction.of.at(-1));
    // the camera's left and right sides, at two thirds and two ninths of the volume
    const near = Math.trunc((2 * loud) / 3);
    const far = Math.trunc((2 * loud) / 9);
    // the routine hands the player such a pitch in sixteen bits
    const step = to?.roll ? randomRange(st, rnd, ...to.roll) * to.times : 0;
    const stepped = to?.less === undefined ? to : ((step - to.less) << 16) >> 16;
    sound(st, rnd, { effect: named, volume: sided || side ? 0 : loud, pitch: stepped });
    const asked = st.sounds.at(-1);
    if (pitch?.of) asked.pitch = pitch.of[rnd() % pitch.of.length];
    if (sided) asked.sides = Array.isArray(left) ? [loud, loud] : [left, right];
    if (side) asked.sides = side === 3 ? [near, far] : [far, near];
  }
  return st.sounds;
}

// the reverb a press in a bank is heard through at a share of it: the game's preset at the depth
// the levels that load the bank name, the gain of the main volume its voices carry, and the game
// and bank it is kept under; none at a share of none, where the index carries no preset or where
// those levels name no one depth
export function pressReverb(sounds, bank, share = REVERB_GAIN) {
  const named = Object.values(sounds.levels)
    .flatMap((level) => (level ? [level, level.ender] : []))
    .filter((held) => held && held.bank === bank);
  const words = new Set(named.map((held) => held.reverb));
  if (!(share > 0) || !sounds.reverb || words.size !== 1) return null;
  const volume = depth([...words][0]);
  const { registers, start } = sounds.reverb;
  return {
    key: `${sounds.game}/${bank}`,
    registers,
    start,
    volumes: [volume, volume],
    main: gain(main(sounds.volume)),
    share,
  };
}

const KIND = 0; // the kind a press's sequence keys its voices under, its slot's and its track's
const CHANNEL = 127; // a channel's volume, which no sequence the emit carries changes
const MINUTE = LONGEST / BLANK; // the blanks a press follows a sequence through, the minute a voice is followed for

// a voice of a sequence's level at a frame of its own, its envelope run on to it and keyed off at its
// own frame, none from its body's end
function levelOf(voice, frame) {
  if ((voice.end !== null && frame >= voice.end) || frame < QUIET) return 0;
  const to = frame - QUIET + 1;
  const keyedAt = voice.off === null ? null : Math.max(0, voice.off - QUIET);
  if (keyedAt !== null && !voice.keyed && to >= keyedAt) {
    run(voice.envelope, keyedAt - voice.ran);
    voice.ran = keyedAt;
    keyOff(voice.envelope);
    voice.keyed = true;
  }
  run(voice.envelope, to - voice.ran);
  voice.ran = to;
  return voice.envelope.level;
}

// the voice the SPU holds in a place at a blank: the last keyed there that a blank before handed it,
// the voices a tick keys reaching it at the next blank, after it has read their levels
function occupant(held, at) {
  for (let voice = held ?? null; voice; voice = voice.over)
    if (voice.at <= at - 2 && !voice.unkeyed) return voice;
  return null;
}

// the level the SPU reports of a place at a blank
function reported(held, at) {
  const voice = occupant(held, at);
  return voice ? levelOf(voice, (at - voice.at - 1) * BLANK) : 0;
}

// what a press plays in a bank on one pool of the library's 24 voices, as the console keys a call's
// row and a sequence's notes in the one library: each call made at its blank, its row's tones keyed
// there and keyed off at its hold, or its sequence started there under a kind of its own, the order
// it is called in, each tone of each note keyed at the blank the sequencer keys it at and keyed off at
// its note's key-off or the sequence's, a sequence played for good stopped at its hold of the game's
// frames; a voice cut where a later tone takes its place, the sequences already playing ticked at a
// blank ahead of the calls made at it, as the library's blank comes ahead of the game's frame. Each
// call's voices, in the order they are keyed, but for those never keyed on, worked out a blank a step
function* scheduled(sounds, bank, plays, bodies) {
  const kept = pool(sounds);
  const held = new Map();
  const made = plays.map(() => []);
  const playing = [];
  const keyOn = (n, voice, at, keyed, offAt) => {
    const place = allot(kept, voice.priority, keyed);
    if (place === null) return;
    const over = held.get(place) ?? null;
    const cutting = occupant(over, at + 2);
    if (cutting?.cut === null) cutting.cut = (at - cutting.at) * BLANK;
    const end = bodies.has(voice.file) ? silentFrom(bodies.get(voice.file), voice.pitch) : null;
    const off = offAt === null ? null : (offAt - at) * BLANK;
    const one = { ...voice, at, place, offAt, over, cutting, end, off, cut: null, keyed: false };
    Object.assign(one, { ran: 0, envelope: newEnvelope(voice.adsr1, voice.adsr2) });
    held.set(place, one);
    made[n].push(one);
  };
  const step = (sequence, at) => {
    const { seq, n, kind, from, until } = sequence;
    if (at - from > MINUTE) throw new Error("a sequence that plays past a minute");
    for (const [call, program, note, velocity, pan] of [
      ...(at - from === until ? stop(seq) : []),
      ...tick(seq),
    ]) {
      if (call === "key_on") {
        const { left, right } = seq;
        const note_ = { program, note, velocity, pan, channel: CHANNEL, left, right };
        for (const voice of keyedNote(sounds, bank, note_))
          keyOn(n, voice, at, { kind, program, note }, null);
      } else if (call === "key_off" || call === "off") {
        const places = call === "off" ? offKind(kept, kind) : offNote(kept, kind, program, note);
        for (const place of places) keyedOff(held, place, at);
      }
    }
  };
  for (
    let at = 0;
    plays.some((one) => one.at >= at) || playing.some(({ seq }) => !still(seq));
    at++
  ) {
    blank(
      kept,
      kept.voices.map((_, place) => reported(held.get(place), at)),
    );
    for (const sequence of playing) if (!still(sequence.seq)) step(sequence, at);
    for (const voice of made.flat())
      if (voice.offAt === at && held.get(voice.place) === voice) off(kept, voice.place);
    plays.forEach((one, n) => {
      if (one.at !== at) return;
      if (one.voices) {
        for (const voice of one.voices) keyOn(n, voice, at, { kind: EFFECT }, one.offAt);
        return;
      }
      const seq = open(one.body, sounds.game);
      volumes(seq, ...one.sides.map((side) => clamp((side << 16) >> 16)));
      play(seq, one.repeat);
      const until = one.hold === null ? null : one.hold * BLANKS;
      const sequence = { seq, n, kind: KIND + playing.length, from: at, until };
      playing.push(sequence);
      step(sequence, at);
    });
    yield;
  }
  return made.map((voiced) => voiced.filter((voice) => !voice.unkeyed && voice.cut !== 0));
}

// what work done a step at a time comes to, all of it done at once
function drained(steps) {
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}

// what work done a step at a time comes to, done a slice of the clock at a time, a turn waited once a
// slice has run, and none once what asked for it no longer stands
async function paced(steps, { turn, clock, live }) {
  let since = clock();
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
    if (clock() - since < SLICE) continue;
    await turn();
    if (!live()) return null;
    since = clock();
  }
}

// what a press of a sequence plays in a bank, by its bytes, the bank's file and the bodies its notes
// key, with nothing else keyed in its pool
export function pressSequence(
  sounds,
  bank,
  body,
  { sides, repeat, hold = null },
  bodies = new Map(),
) {
  const plays = [{ at: 0, body, sides, repeat, hold }];
  const [voiced] = drained(scheduled(sounds, bank, plays, bodies));
  return voiced.map(({ file, pitch, left, right, adsr1, adsr2, reverb, at, off, cut }) => {
    const timed = { start: at * BLANK, off, cut };
    return { file, pitch, left, right, adsr1, adsr2, reverb, ...timed };
  });
}

// a key-off of a place at a blank: a voice keyed there in the same blank is never keyed on, the SPU
// handed its key-off alone, and else its first key-off stands
function keyedOff(held, place, at) {
  const voice = held.get(place);
  if (!voice || voice.off !== null) return;
  if (voice.at < at) {
    voice.off = (at - voice.at) * BLANK;
    return;
  }
  if (voice.cutting && reported(voice.cutting, at + 1))
    throw new Error("a note keyed off in the blank it took a sounding voice's place in");
  voice.unkeyed = true;
  if (voice.cutting) voice.cutting.cut = null;
}

// what a call asks its player for of an object drawn at half scale
const halved = (sounds, asked) =>
  asked.sides
    ? { ...asked, sides: askedSides(...asked.sides, true) }
    : { ...asked, volume: askedOf(sounds, asked.effect, asked.volume, true) };

// what a press of a card's sound plays in the bank it is voiced in, by the bank's file: its bus's
// level, the reverb it is heard through, at the depth of the bank it sounds through where it names
// one, and the voices of what it asks on one pool of the library's,
// a row's call's at full scale, or at half where the call says so, as the camera's own screen hears
// it, each to be drawn at its own pitch
// and played at a rate of one, a held or re-keyed call's keyed off at its frames, a call made some
// frames into its moment started that many in, and none of a call whose effect the index does not
// carry in the bank; a voice keyed at a pitch of none stands on its body's silent first samples and
// plays nothing, and one too slow to fall silent within the press's minute plays nothing either, each
// holding its place in the pool; each voice of a body the press holds with the frames it sounds for
export const pressVoices = (request, rnd, held = new Map()) => drained(voicing(request, rnd, held));

function* voicing({ sounds, bank, calls: stated, through }, rnd, held) {
  const calls = stated.flatMap((call) => Array(call.pieces ?? 1).fill(call));
  const plays = pressed(calls, rnd).flatMap((asked, n) => {
    if (!sounds.sounds[asked.effect]?.in?.includes(bank.bank)) return [];
    const { hold, rekey, tick, half, word } = calls[n];
    const at = (tick ?? 0) * BLANKS;
    if (asked.repeat === undefined) {
      const keyed = Number.isInteger(hold) ? hold : rekey;
      const offAt = keyed === undefined ? null : at + keyed * BLANKS;
      const lowered = half && word === undefined ? halved(sounds, asked) : asked;
      return [{ at, offAt, voices: voices([lowered], sounds, bank) }];
    }
    const { file, volume } = sounds.sounds[asked.effect];
    const { sides, repeat, hold: stopAt } = asked;
    return [{ at, body: held.get(file), sides: sides ?? [volume, volume], repeat, hold: stopAt }];
  });
  const schedule = yield* scheduled(sounds, bank, plays, held);
  const lives = new Map();
  const voiced = [];
  for (const [n, made] of schedule.entries())
    for (const v of made) {
      if (v.pitch === 0) continue;
      const frames = life(v, held.get(v.file), lives);
      yield;
      if (frames !== null && v.at * BLANK + frames > MINUTE * BLANK) continue;
      const { file, pitch, adsr1, adsr2, off, cut } = v;
      const start = v.at * BLANK;
      const { left, right } = plays[n].voices ? v : sounded(v, sounds.volume);
      const timed = plays[n].voices
        ? { ...(start && { start }), ...(cut !== null && { cut }) }
        : { cut, start };
      const lasts = frames === undefined ? {} : { frames };
      voiced.push({
        file,
        pitch,
        adsr1,
        adsr2,
        off,
        ...timed,
        ...lasts,
        rate: 1,
        left,
        right,
        wet: v.reverb,
      });
    }
  const reverb = pressReverb(sounds, through ?? bank?.bank);
  return { level: PREVIEW_GAIN, main: gain(main(sounds.volume)), reverb, voices: voiced };
}

// how many frames a voice of a press sounds for, by its envelope, its body's end at its pitch or its
// cut, the envelope run once for the voices alike in their body, pitch, words and key-off: undefined
// for one whose body the press does not hold, and none for one that never ends, which its draw refuses
function life({ file, pitch, adsr1, adsr2, off, cut }, bytes, lives) {
  if (!bytes) return undefined;
  const key = `${file} ${pitch} ${adsr1} ${adsr2} ${off}`;
  if (!lives.has(key)) lives.set(key, lasting(bytes, pitch, adsr1, adsr2, off));
  const lasts = lives.get(key);
  return lasts === null ? cut : cut === null ? lasts : Math.min(lasts, cut);
}

// the files of the sequences a press plays in its bank, each once, with the laps of it its calls play
// of the two the emit keys: one where each plays it once, and else both
function sequenceFiles({ sounds, bank, calls }) {
  const laps = new Map();
  for (const { effect, repeat } of pressed(calls, () => 0)) {
    const entry = sounds.sounds[effect];
    if (repeat !== undefined && entry?.in?.includes(bank.bank) && entry.file)
      laps.set(entry.file, Math.max(laps.get(entry.file) ?? 1, repeat === 1 ? 1 : 2));
  }
  return [...laps];
}

// the bodies a press keys in its bank, by the bank's file, each once: those its sequences' notes key
// over their laps, then those of its calls' rows
function bodyFilesOf({ sounds, bank, calls }, sequences) {
  const files = new Set();
  for (const [body, laps] of sequences) {
    const seq = open(body, sounds.game);
    play(seq, laps);
    for (let at = 0; !still(seq) && at <= laps * MINUTE; at++)
      for (const [call, program, note] of tick(seq))
        if (call === "key_on")
          for (const { file } of tones({ program, note }, bank)) files.add(file);
  }
  for (const call of calls.filter(({ repeat }) => repeat === undefined))
    for (const effect of effectsOf(call))
      if (sounds.sounds[effect]?.in?.includes(bank.bank))
        for (const { file } of tones(sounds.sounds[effect], bank)) files.add(file);
  return [...files];
}

// what a press plays, a promise of it once the files of the sequences it plays and of the bodies it
// keys in its bank are in, each asked of a loader, or of none where one did not come, the index asked
// for again of its refresher where a sequence's did not
export function pressTold(request, rnd, load, refresh = null, pace = null) {
  return loaded(request, rnd, load, refresh, pace, sequenceFiles(request));
}

async function loaded(request, rnd, load, refresh, pace, files) {
  const sequences = await Promise.all(files.map(([file]) => load(file)));
  if (sequences.some((bytes) => !bytes)) {
    const lost = files.filter((_, n) => !sequences[n]).map(([file]) => file);
    return renamed(request, refresh, (fresh) => {
      const named = sequenceFiles({ ...request, sounds: fresh }).map(([file]) => file);
      return lost.some((file) => !named.includes(file));
    });
  }
  const keyed = bodyFilesOf(
    request,
    sequences.map((bytes, n) => [bytes, files[n][1]]),
  );
  const bodies = await Promise.all(keyed.map((file) => load(file)));
  const { bank } = request.bank;
  if (bodies.some((bytes) => !bytes))
    return renamed(request, refresh, (fresh) => fresh.banks[bank] !== request.sounds.banks[bank]);
  const held = new Map([
    ...files.map(([file], n) => [file, sequences[n]]),
    ...keyed.map((file, n) => [file, bodies[n]]),
  ]);
  return pace ? paced(voicing(request, rnd, held), pace) : pressVoices(request, rnd, held);
}

// what a press one of whose files did not come is told: that the map has been updated where the
// index asked for again names another file for it, a sequence's or the bank's that names its bodies,
// as after a deploy under a page left open, and else none
async function renamed(request, refresh, moved) {
  const fresh = refresh && (await refresh(request.sounds));
  return fresh && moved(fresh) ? { why: "updated" } : null;
}

// a press's voice drawn at its own pitch with its envelope, as far as it sounds or to its cut, for the
// frames its press found it sounds for where it found them
export function pressFrames({ file, pitch, adsr1, adsr2, off, cut = null, frames }, bytes) {
  const count =
    frames === undefined ? life({ file, pitch, adsr1, adsr2, off, cut }, bytes, new Map()) : frames;
  if (count === null) throw new Error("a voice that never ends, pressed with no key-off");
  return heard(bytes, pitch, adsr1, adsr2, count, 0, off);
}
