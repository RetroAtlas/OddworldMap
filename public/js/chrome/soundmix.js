// The listener a view elects, the zoom's gain, a page's silences and a pass over a paint's records.

import { LOGIC_FPS, PREVIEW_GAIN, REVERB_GAIN, SOUND_GRID, SPRITE_ZOOM } from "../config.js";
import { SOUNDS } from "../engine/brains.js";
import { audible, heardAs } from "../engine/hearing.js";
import { resolveSounds } from "../engine/motion.js";
import { randomRange, sound } from "../engine/patrolkit.js";
import { depth } from "../engine/reverb.js";
import { open, play, stop, still, tick, volumes } from "../engine/sequencer.js";
import {
  HERTZ,
  QUIET,
  grid,
  heard,
  keyOff,
  lasting,
  newEnvelope,
  run,
  silentFrom,
} from "../engine/spu.js";
import {
  allot,
  blank,
  clamp,
  gain,
  keyed,
  keyedNote,
  keyedSides,
  main,
  offKind,
  offNote,
  pool,
  sounded,
  tones,
} from "../engine/voice.js";
import { drawX, drawY, worldX, worldY } from "../model/geometry.js";
import { cellAt } from "../model/model.js";
import { UNPLAYED, soundless } from "../model/soundcards.js";
import { showing } from "../painter/artorder.js";
import { buffer } from "../ui/audio.js";

// to a 256th of a unit: a middle the Gaps toggle carries there and back reads an ulp off its line
const held = (v) => Math.round(v * 256) / 256;

// the screen nearest a view's middle, the screens judged as lying edge to edge
export function elect(view, path, layout) {
  const flat = { ...layout, cellW: layout.visW, cellH: layout.visH };
  const x = held(drawX(worldX(view.x + view.w / 2, layout), flat)),
    y = held(drawY(worldY(view.y + view.h / 2, layout), flat));
  // an edge is the screen's it opens
  const under = cellAt(x, y, path, flat);
  let nearest = null,
    least = Infinity;
  for (const cam of path.cams) {
    if (cam.cell === under) return cam;
    const dx = x - (cam.cell % path.w) * flat.cellW,
      dy = y - Math.floor(cam.cell / path.w) * flat.cellH;
    const far = Math.max(-dx, 0, dx - flat.visW) ** 2 + Math.max(-dy, 0, dy - flat.visH) ** 2;
    if (far < least) [least, nearest] = [far, cam];
  }
  return nearest;
}

// the camera a view is heard from: the elected screen while it shows in the view, else none
export function listener(view, path, layout) {
  const cam = elect(view, path, layout);
  return cam && showing(cam.cell, path, layout, view) ? cam : null;
}

// the zoom as the effects' gain: whole from the art's own size up, none below the zoom at which
// a path fetches its sprites
export const zoomGain = (z) => (z < SPRITE_ZOOM ? 0 : Math.min(z, 1));

// why a page plays none of its objects' sounds as it stands, in the setting's row's words, or null
export function silence(page) {
  const lasting = soundless(page);
  if (lasting) return lasting;
  if (page.failed && page.outdated) return UNPLAYED.updated;
  if (page.failed) return "A sound file did not load. Switch this off and on to try again.";
  if (page.graph) return "Silent while the world graph is up.";
  if (page.edit) return "Silent in edit mode.";
  if (!page.objects) return "Silent while “Objects as themselves” is off.";
  if (page.reduced) return "Silent while motion is reduced.";
  if (!page.animate) return "Silent while “Animate the objects” is off.";
  if (zoomGain(page.zoom) === 0) return "Silent this far zoomed out.";
  return null;
}

// what a pass keeps for the next: the tick each record is heard through, the records it held and
// the effects' voices
export const newMemo = () => ({ through: new WeakMap(), last: new Set(), kept: null });

// the Mines that sound: the game keeps a word for the one that does, which a camera with no past
// gives the first Mine its list holds
function sounders(stepped) {
  const first = new Map();
  for (const [record, was] of stepped)
    if (record.cycle?.kind === "mine" && was.cam && !first.has(was.cam.cell))
      first.set(was.cam.cell, record);
  return new Set(first.values());
}

// what a camera hears of the records a live paint stepped, each asking once, and the records to cut
export function hear(stepped, cam, memo) {
  const heard = [],
    cut = [],
    now = new Set(),
    sounding = sounders(stepped);
  for (const [record, was] of stepped) {
    const got = resolveSounds(record, was.set, was.tick, was.patrolAt);
    if (!got) continue;
    now.add(record);
    const old = memo.through.get(record);
    const same = old !== undefined && old.gen === got.gen;
    if (old && !same) cut.push(record);
    // a record new to the pass or to its generation is heard from all its brain still holds
    const through = same ? old.tick : -Infinity;
    const mute = record.cycle?.kind === "mine" && !sounding.has(record);
    let newest = through;
    for (const shot of got.shots) {
      if (shot.tick <= through) continue;
      newest = Math.max(newest, shot.tick);
      if (mute) continue;
      const handed = heardAs(shot, was.cam ? was.cam.cell : null, cam ? cam.cell : null);
      if (handed)
        heard.push({ record, effect: shot.effect, tick: shot.tick, pitch: shot.pitch, ...handed });
    }
    memo.through.set(record, { gen: got.gen, tick: newest });
  }
  for (const record of memo.last) if (!now.has(record)) cut.push(record);
  memo.last = now;
  return { heard, cut };
}

// the effects the brains and cycles of a game state for the types given, which are all the records
// of those types ask for
export const stated = (game, types) => [
  ...new Set(
    Object.values(SOUNDS)
      .flatMap((held) => Object.values(held))
      .filter((s) => s.game === game && types.has(s.object))
      .map((s) => s.effect),
  ),
];

// whether a tone's envelope moves before a key-off, which a buffer at one level cannot follow: all but
// an attack at its fastest and a decay at shift 11 or more into the top sustain level, there to rise
// or never step
export function moving({ adsr1, adsr2 }) {
  const top = ((adsr1 >> 8) & 0x7f) === 0 && ((adsr1 >> 4) & 15) >= 11 && (adsr1 & 15) === 15;
  return !top || (((adsr2 >> 14) & 1) === 1 && ((adsr2 >> 6) & 0x7f) !== 0x7f);
}

// whether a tone's body goes round, which no grid holds
export const looping = (tone) => tone.repeat === true;

// a bank's file as the map plays it, every row that keys a tone the grid cannot play keying nothing
export const onGrid = (bank) => ({
  ...bank,
  keys: Object.fromEntries(
    Object.entries(bank.keys).filter(([, at]) =>
      at.every((n) => !moving(bank.tones[n]) && !looping(bank.tones[n])),
    ),
  ),
});

// the files of the bodies a bank plays, by its file, of the effects given that can be heard, each once
export const bodyFiles = (sounds, bank, effects) => [
  ...new Set(
    effects.flatMap((effect) =>
      audible(effect) && Object.hasOwn(sounds.sounds, effect)
        ? tones(sounds.sounds[effect], bank).map((tone) => tone.file)
        : [],
    ),
  ),
];

// what a path asks for of its game's sound by an index, from the bank it sounds through and the types
// of its records: the bank's file, none where no sound they state that can be heard keys there, and
// once the file is in, the bodies it plays of those sounds
export function asking(sounds, game, bank, types, held = null) {
  const effects = stated(game, types).filter(
    (effect) => audible(effect) && sounds.sounds[effect]?.in.includes(bank),
  );
  const file = (effects.length && sounds.banks[bank]) || null;
  return { file, files: file && held ? bodyFiles(sounds, held, effects) : [] };
}

// what a press asks of a card's calls, each as a brain stating it asks, on dice of the press's own:
// its effect where the dice pick it, the roll that parts two and the engine's roll between rows ahead
// of the volume's and a byte after it, its volume rolled where it is a roll, then its pitch as the
// player settles it, or the one of its values a byte names, a call at two sides, a class's routine's
// at the player at two sides among them, with its two sides, rolled once for both where they are a roll
export function pressed(calls, rnd) {
  const st = { tick: 0, seed: 0, sounds: [] };
  for (const call of calls) {
    const { left, right, pitch, effect } = call;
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
    sound(st, rnd, { effect: named, volume: sided ? 0 : loud, pitch: pitch?.of ? 0 : pitch });
    const asked = st.sounds.at(-1);
    if (pitch?.of) asked.pitch = pitch.of[rnd() % pitch.of.length];
    if (sided) asked.sides = Array.isArray(left) ? [loud, loud] : [left, right];
  }
  return st.sounds;
}

const TICK = HERTZ / LOGIC_FPS; // the frames the SPU gives a tick of the engine's
const BLANKS = 2; // the vertical blanks to a tick of the engine's
const BLANK = HERTZ / (BLANKS * LOGIC_FPS); // the frames the SPU gives from one blank to the next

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
const MINUTE = 3600; // the blanks a press follows a sequence through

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

// what a press of a sequence plays in a bank, by its bytes, the bank's file and the bodies its notes
// key: a voice each tone of each note keys, in the place a pool of the press's own gives it at the
// blank the sequencer keys it at, keyed off at its note's key-off or the sequence's and cut where a
// later tone takes its place, a sequence played for good stopped at its hold of the game's frames
export function pressSequence(
  sounds,
  bank,
  body,
  { sides, repeat, hold = null },
  bodies = new Map(),
) {
  const seq = open(body, sounds.game);
  volumes(seq, ...sides.map((side) => clamp((side << 16) >> 16)));
  play(seq, repeat);
  const kept = pool(sounds);
  const held = new Map();
  const out = [];
  const until = hold === null ? null : hold * BLANKS;
  for (let at = 0; !still(seq); at++) {
    if (at > MINUTE) throw new Error("a sequence that plays past a minute");
    blank(
      kept,
      kept.voices.map((_, place) => reported(held.get(place), at)),
    );
    for (const [call, program, note, velocity, pan] of [
      ...(at === until ? stop(seq) : []),
      ...tick(seq),
    ]) {
      if (call === "key_on") {
        const note_ = {
          program,
          note,
          velocity,
          pan,
          channel: CHANNEL,
          left: seq.left,
          right: seq.right,
        };
        for (const voice of keyedNote(sounds, bank, note_)) {
          const place = allot(kept, voice.priority, { kind: KIND, program, note });
          if (place === null) continue;
          const over = held.get(place) ?? null;
          const cutting = occupant(over, at + 2);
          if (cutting?.cut === null) cutting.cut = (at - cutting.at) * BLANK;
          const end = bodies.has(voice.file)
            ? silentFrom(bodies.get(voice.file), voice.pitch)
            : null;
          const made = {
            ...voice,
            at,
            over,
            cutting,
            end,
            off: null,
            cut: null,
            keyed: false,
            ran: 0,
          };
          made.envelope = newEnvelope(voice.adsr1, voice.adsr2);
          held.set(place, made);
          out.push(made);
        }
      } else if (call === "key_off" || call === "off") {
        const places = call === "off" ? offKind(kept, KIND) : offNote(kept, KIND, program, note);
        for (const place of places) keyedOff(held, place, at);
      }
    }
  }
  return out
    .filter((voice) => !voice.unkeyed && voice.cut !== 0)
    .map(({ file, pitch, left, right, adsr1, adsr2, reverb, at, off, cut }) => {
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

// what a press of a card's sound plays in the bank it is voiced in, by the bank's file: its bus's
// level, the reverb it is heard through, and the pass's own voices of what it asks, at full scale
// as the camera's own screen hears them, each to be drawn at its own pitch and played at a rate of
// one, a held or re-keyed call's keyed off at its frames, a call made some frames into its moment
// started that many in, and none of a call whose effect the index does not carry in the bank
export function pressVoices({ sounds, bank, calls }, rnd) {
  return {
    level: PREVIEW_GAIN,
    reverb: pressReverb(sounds, bank?.bank),
    voices: pressed(calls, rnd).flatMap((asked, n) => {
      if (!sounds.sounds[asked.effect]?.in?.includes(bank.bank)) return [];
      const { hold, rekey, tick } = calls[n];
      const keyed = Number.isInteger(hold) ? hold : rekey;
      const off = keyed === undefined ? null : keyed * TICK;
      return voices([asked], sounds, bank).map(
        ({ file, pitch, adsr1, adsr2, left, right, reverb }) => ({
          file,
          pitch,
          adsr1,
          adsr2,
          off,
          ...(tick && { start: tick * TICK }),
          rate: 1,
          left,
          right,
          wet: reverb,
        }),
      );
    }),
  };
}

// a press's voice drawn at its own pitch with its envelope, as far as it sounds or to its cut
export function pressFrames({ pitch, adsr1, adsr2, off, cut = null }, bytes) {
  const lasts = lasting(bytes, pitch, adsr1, adsr2, off);
  const frames = lasts === null ? cut : cut === null ? lasts : Math.min(lasts, cut);
  if (frames === null) throw new Error("a voice that never ends, pressed with no key-off");
  return heard(bytes, pitch, adsr1, adsr2, frames, 0, off);
}

// the voices to start for what a pass heard, by an index's rows and the tones a bank's file keys of
// them
export function voices(heard, sounds, bank) {
  const out = [];
  for (const { record, effect, volume, sides, pitch } of heard)
    for (const voice of sides
      ? keyedSides(sounds, effect, bank, ...sides, pitch)
      : keyed(sounds, effect, bank, volume, pitch))
      out.push({
        record,
        file: voice.file,
        pitch: voice.pitch,
        ...sounded(voice, sounds.volume),
        reverb: voice.reverb,
        priority: voice.priority,
        adsr1: voice.adsr1,
        adsr2: voice.adsr2,
      });
  return out;
}

// a body's bytes as what a voice of it plays: its grid, at the rate the SPU gives its frames
export const bodyBuffer = (bytes) => buffer(grid(bytes, SOUND_GRID), HERTZ);

const EFFECTS = "effects"; // the bus the objects' sounds play on

// the effects' voices as the passes keep them: the library's pool for an index's game, the blank it
// began at and the tick it is blanked through, and by its place each voice keyed there and neither
// cut nor let go since
const keep = (sounds, tick) => ({
  sounds,
  tick,
  from: BLANKS * tick,
  pool: pool(sounds),
  held: new Map(),
});

// a voice's level at a blank: its envelope's after the frames since its key-on, until its body's end
function levelAt(voice, at) {
  if (voice.ends <= at) return 0;
  const due = (at - voice.keyed) * BLANK - QUIET;
  run(voice.envelope, due - voice.ran);
  voice.ran = due;
  return voice.envelope.level;
}

// a pool's blanks up to a tick, each voice at its level there
function blanked(kept, tick) {
  for (let at = BLANKS * kept.tick + 1; at <= BLANKS * tick; at++) {
    const levels = kept.pool.voices.map((_, place) =>
      kept.held.has(place) ? levelAt(kept.held.get(place), at) : 0,
    );
    blank(kept.pool, levels);
    for (const place of kept.held.keys()) if (!kept.pool.voices[place].on) kept.held.delete(place);
  }
  kept.tick = tick;
}

// what a view's elected screen hears of a paint's stepped records, cut and started on a mixer, each
// voice in the place the effects' pool gives its tone
export function soundPass(mix, memo, scene, when = 0) {
  const { stepped, view, path, layout, sounds, bank, buffers } = scene;
  const bus = mix.bus(EFFECTS);
  const at = when || undefined;
  const gain = zoomGain(view.z);
  const cam = gain > 0 ? listener(view, path, layout) : null;
  const { heard, cut } = hear(stepped, cam, memo);
  const [asked] = stepped.values();
  const tick = asked?.tick ?? memo.kept?.tick ?? 0;
  // the pool starts over with an index of another game and where the scene's ticks began again
  if (memo.kept?.sounds !== sounds || tick < memo.kept.tick) {
    for (const place of memo.kept?.held.keys() ?? []) bus.cut(place, at);
    memo.kept = keep(sounds, tick);
  }
  const { held } = memo.kept;
  blanked(memo.kept, tick);
  for (const [place, voice] of held)
    if (cut.includes(voice.record)) {
      bus.cut(place, at);
      held.delete(place);
    }
  bus.level(gain, at);
  let started = 0,
    refused = 0;
  for (const voice of voices(heard, sounds, bank)) {
    const buffer = buffers.get(voice.file);
    if (!buffer) continue;
    const place = allot(memo.kept.pool, voice.priority);
    if (place === null) {
      refused++;
      continue;
    }
    // a tone given the place of a voice still held takes it
    if (held.has(place)) bus.cut(place, at);
    const { rate, left, right, reverb: wet, record, adsr1, adsr2 } = voice;
    // the envelope steps on a clock the pool keeps, the samples since it began
    const keyed = BLANKS * tick;
    held.set(place, {
      record,
      keyed,
      ends: keyed + buffer.length / (rate * BLANK),
      envelope: newEnvelope(adsr1, adsr2, (keyed - memo.kept.from) * BLANK + QUIET),
      ran: 0,
    });
    bus.play({ buffer, rate, left, right, wet, key: place, when });
    started++;
  }
  return { listener: cam, gain, heard: heard.length, started, refused };
}

// a pass that plays nothing: the stepped records are passed over, no voice is left sounding and
// the effects' pool is let go
export function quietPass(mix, memo, stepped) {
  hear(stepped, null, memo);
  mix?.bus(EFFECTS).cut();
  memo.kept = null;
}
