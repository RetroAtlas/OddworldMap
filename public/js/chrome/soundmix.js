// The listener a view elects, the zoom's gain, a page's silences, a pass over a paint's records and
// the reverb a bank is heard through.

import { LOGIC_FPS, REVERB_GAIN, SOUND_GRID, SPRITE_ZOOM } from "../config.js";
import { SOUNDS } from "../engine/brains.js";
import { audible, heardAs } from "../engine/hearing.js";
import { resolveSounds } from "../engine/motion.js";
import { depth } from "../engine/reverb.js";
import {
  RATE,
  open,
  play,
  playing,
  still,
  stop,
  tick as step,
  volumes,
} from "../engine/sequencer.js";
import {
  HERTZ,
  LONGEST,
  LOUDEST,
  QUIET,
  again,
  envelope,
  grid,
  keyOff,
  newEnvelope,
  run,
} from "../engine/spu.js";
import {
  asked,
  clamp,
  gain as gainOf,
  keyed,
  keyedLone,
  keyedNote,
  keyedSides,
  main,
  sounded,
  tones,
} from "../engine/voice.js";
import { drawX, drawY, worldX, worldY } from "../model/geometry.js";
import { cellAt } from "../model/model.js";
import { UNPLAYED, bankOf, effectsOf, soundless } from "../model/soundcards.js";
import { soundId } from "../model/soundid.js";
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
  if (!page.objects) return "Silent while “Objects as themselves” is off.";
  if (page.reduced) return "Silent while motion is reduced.";
  if (!page.animate) return "Silent while “Animate the objects” is off.";
  if (zoomGain(page.zoom) === 0) return "Silent this far zoomed out.";
  return null;
}

// what a pass keeps for the next: the tick each record is heard through, the records it held, the
// effects' voices and the key of the reverb they are sent to
export const newMemo = () => ({ through: new WeakMap(), last: new Set(), kept: null, sent: null });

// the Mines that sound: the game keeps a word for the one that does, which a camera with no past
// gives the first Mine its list holds
function sounders(stepped) {
  const first = new Map();
  for (const [record, was] of stepped)
    if (record.cycle?.kind === "mine" && was.cam && !first.has(was.cam.cell))
      first.set(was.cam.cell, record);
  return new Set(first.values());
}

// what a camera hears of the records a live paint stepped, each asking once, the records to cut and,
// where a brain made one, the stops of what the records keep, each once
export function hear(stepped, cam, memo) {
  const heard = [],
    cut = [],
    stops = [],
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
        heard.push({
          record,
          effect: shot.effect,
          tick: shot.tick,
          pitch: shot.pitch,
          ...handed,
          ...(shot.kept && { kept: shot.kept }),
          ...(shot.spare && { spare: true }),
          ...(shot.repeat !== undefined && { repeat: shot.repeat, restart: shot.restart }),
          ...(shot.flagged && { flagged: true }),
          ...(shot.ended && { ended: true }),
        });
    }
    for (const { name, tick } of got.stops) {
      if (tick <= through) continue;
      newest = Math.max(newest, tick);
      stops.push({ record, name, tick });
    }
    memo.through.set(record, { gen: got.gen, tick: newest });
  }
  for (const record of memo.last) if (!now.has(record)) cut.push(record);
  memo.last = now;
  return { heard, cut, ...(stops.length && { stops }) };
}

// what the brains and cycles of a game state for the types given
const statements = (game, types) =>
  Object.values(SOUNDS)
    .flatMap((held) => Object.values(held))
    .filter((s) => s.game === game && types.has(s.object));

// the effects the brains and cycles of a game state for the types given, which are all the records
// of those types ask for
export const stated = (game, types) => [...new Set(statements(game, types).flatMap(effectsOf))];

const POINTS = 256; // the most steps a rise's curve is drawn in

// the frame a tone's attack brings its envelope to the top at, by the SPU's model from a clock of
// none, or null where it has not within the minute a voice is followed for
const tops = new Map();
function risen(adsr1) {
  if (!tops.has(adsr1)) {
    const held = newEnvelope(adsr1, 0);
    let top = null;
    for (let ran = 0; top === null && ran < LONGEST; ran += HERTZ) {
      const hit = run(held, HERTZ).find(([, level]) => level === LOUDEST);
      if (hit) top = QUIET + ran + hit[0] - 1;
    }
    tops.set(adsr1, top);
  }
  return tops.get(adsr1);
}

// the gain a voice whose attack rises is played under: its envelope's level over the top at every so
// many frames from its key-on to the frame its attack ends, and the seconds between the two; null
// for an attack at its fastest and for one that never ends
const curves = new Map();
export function rise(adsr1) {
  const top = risen(adsr1);
  if (((adsr1 >> 8) & 0x7f) === 0 || top === null) return null;
  if (!curves.has(adsr1)) {
    const step = Math.ceil(top / POINTS);
    const levels = envelope(adsr1, 0, top);
    const curve = Float32Array.from({ length: Math.ceil(top / step) + 1 }, (_, k) =>
      k * step < top ? levels[k * step] / LOUDEST : 1,
    );
    curves.set(adsr1, { curve, seconds: ((curve.length - 1) * step) / HERTZ });
  }
  return curves.get(adsr1);
}

// the gain a voice keyed off falls under: by the SPU's model, its envelope's level over the level it
// would stand at with no key-off, at every so many frames from a key-off so many frames after its
// key-on to the frame its release ends at none, or the last of the frames it has left, and the
// seconds between the two; null for a voice with no frame left
export function fall(adsr1, adsr2, frames, left) {
  const span = Math.min(Math.floor(left), LONGEST);
  if (!(span > 0)) return null;
  const on = newEnvelope(adsr1, adsr2, 0);
  run(on, Math.max(frames - QUIET, 0));
  const off = { ...on };
  keyOff(off);
  const none = off.level ? run({ ...off }, span).find(([, level]) => level === 0)?.[0] : 1;
  const length = none ?? span;
  const step = Math.ceil(length / POINTS);
  const curve = new Float32Array(Math.ceil(length / step) + 1);
  for (let k = 0; k < curve.length; k++) {
    if (k) for (const held of [on, off]) run(held, step);
    curve[k] = on.level ? off.level / on.level : 0;
  }
  return { curve, seconds: ((curve.length - 1) * step) / HERTZ };
}

// whether a tone's sustain falls, its rate one that steps
const falls = (adsr2) => ((adsr2 >> 14) & 1) === 1 && ((adsr2 >> 6) & 0x7f) !== 0x7f;

// whether a tone's decay leaves its level at rest by the top: one at shift 11 or more into the top
// sustain level
const settles = (adsr1) => ((adsr1 >> 4) & 15) >= 11 && (adsr1 & 15) === 15;

const BOUND = 49; // how far, of the top, a curve's line may lie from the level it follows

// whether the line between a curve's points, a step apart, lies by the level it follows on each
// side of each of the level's moves, [frame, level] past the frame it stands at the top through
function follows(moves, step, last) {
  let [at, was] = [0, LOUDEST];
  const point = (frame) => {
    while (at < moves.length && moves[at][0] <= frame) was = moves[at++][1];
    return was;
  };
  let [from, to, edge] = [LOUDEST, LOUDEST, 0];
  const near = (frame, level) => {
    while (edge <= frame) {
      [from, edge] = [to, edge + step];
      to = point(edge);
    }
    const line = from * (edge - frame) + to * (frame - edge + step);
    return Math.abs(line - level * step) <= BOUND * step;
  };
  let before = LOUDEST;
  for (const [frame, level] of moves) {
    if (frame > last || !near(frame - 1, before)) return frame > last;
    if (!near(frame, level)) return false;
    before = level;
  }
  return true;
}

// a curve of a level that moves after an attack at its fastest, over so many frames: the level over
// the top at every so many frames, the top through the attack's end, to the frame the level comes
// to none or the last, the frames between two halved until the line between them lies by the level
function drawn(adsr1, adsr2, span, top) {
  const held = newEnvelope(adsr1, adsr2, 0);
  const moves = run({ ...held }, span - QUIET + 1 + Math.ceil(span / POINTS))
    .map(([done, level]) => [QUIET + done - 1, level])
    .filter(([frame]) => frame > top);
  const length = moves.find(([frame, level]) => level === 0 && frame <= span)?.[0] ?? span;
  let step = Math.ceil(length / POINTS);
  while (step > 1 && !follows(moves, step, Math.ceil(length / step) * step))
    step = Math.ceil(step / 2);
  const curve = new Float32Array(Math.ceil(length / step) + 1);
  let ran = 0;
  for (let k = 0; k < curve.length; k++) {
    const to = Math.max(k * step, top) - QUIET + 1;
    run(held, to - ran);
    ran = to;
    curve[k] = held.level / LOUDEST;
  }
  return { curve, seconds: ((curve.length - 1) * step) / HERTZ };
}

const KEPT = 64; // the curves kept of the last made

// the gain a voice whose level moves after an attack at its fastest is played under, from its key-on
// over the frames its body lasts, and the seconds it runs; null for a body over by its attack's end
const made = new Map();
export function sustained(adsr1, adsr2, frames) {
  const span = Math.min(Math.floor(frames), LONGEST);
  const top = risen(adsr1);
  if (top === null || !(span > top)) return null;
  const key = `${adsr1}/${adsr2}/${span}`;
  if (!made.has(key)) {
    if (made.size >= KEPT) made.clear();
    made.set(key, drawn(adsr1, adsr2, span, top));
  }
  return made.get(key);
}

// the gain a voice of a tone is played under from its key-on over the frames its body lasts: its
// attack's rise, or its envelope from an attack at its fastest where its level moves after, or none
export const under = ({ adsr1, adsr2 }, frames) =>
  rise(adsr1) ?? (settles(adsr1) && !falls(adsr2) ? null : sustained(adsr1, adsr2, frames));

// whether no gain a voice is played under follows a tone's envelope: an attack that never ends, and
// one that rises ahead of a level that moves once it has ended
export function moving({ adsr1, adsr2 }) {
  const rises = ((adsr1 >> 8) & 0x7f) !== 0;
  return risen(adsr1) === null || (rises && (!settles(adsr1) || falls(adsr2)));
}

// whether a voice of a tone could not be ended: one whose body goes round under a release that
// brings a level at the top to none within no minute
export function endless({ repeat, adsr2 }) {
  if (repeat !== true) return false;
  const held = { ...newEnvelope(0, adsr2), level: LOUDEST };
  keyOff(held);
  return !run(held, LONGEST).some(([, level]) => level === 0);
}

// a bank's file as the map plays it, every row that keys a tone it cannot play keying nothing
export const onGrid = (bank) => ({
  ...bank,
  keys: Object.fromEntries(
    Object.entries(bank.keys).filter(([, at]) =>
      at.every((n) => !moving(bank.tones[n]) && !endless(bank.tones[n])),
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

export const BLANKS = RATE / LOGIC_FPS; // the vertical blanks to a tick of the engine's
export const BLANK = HERTZ / RATE; // the frames the SPU gives from one blank to the next
const TICK = BLANK * BLANKS; // the frames it gives to a tick
export const CHANNEL = 127; // a channel's volume, which no sequence the emit carries changes
export const MINUTE = LONGEST / BLANK; // the blanks in the minute a voice is followed for

// the bodies a sequence's notes key in a bank over so many laps of it, by its bytes, each once
export function noteFiles(sounds, bank, body, laps) {
  const files = new Set();
  const seq = open(body, sounds.game);
  play(seq, laps);
  for (let at = 0; !still(seq) && at <= laps * MINUTE; at++)
    for (const [call, program, note] of step(seq))
      if (call === "key_on") for (const { file } of tones({ program, note }, bank)) files.add(file);
  return [...files];
}

// what a path asks for of its game's sound by an index, from the bank it sounds through and the types
// of its records: the bank's file, none where no sound they state that can be heard keys there, the
// files of the sequences they state there and, once the bank's file is in, the bodies it plays of
// those sounds, a sequence's notes' once its bytes are in, over one lap of it where it plays once
export function asking(sounds, game, bank, types, held = null, chunks = null) {
  const made = statements(game, types);
  const effects = [...new Set(made.flatMap(effectsOf))].filter(
    (effect) => audible(effect) && sounds.sounds[effect]?.in.includes(bank),
  );
  const file = (effects.length && sounds.banks[bank]) || null;
  if (!file) return { file, sequences: [], files: [] };
  const laps = new Map();
  for (const { effect, repeat } of made)
    if (repeat !== undefined && effects.includes(effect))
      laps.set(effect, Math.max(laps.get(effect) ?? 1, repeat === 1 ? 1 : 2));
  const filed = (effect) => sounds.sounds[effect].file;
  const keyed = ([effect, over]) => {
    const body = chunks?.get(filed(effect));
    return body ? noteFiles(sounds, held, body, over) : [];
  };
  const files = [...bodyFiles(sounds, held, effects), ...[...laps].flatMap(keyed)];
  return { file, sequences: [...new Set([...laps.keys()].map(filed))], files: [...new Set(files)] };
}

// the voices to start for what a pass heard, by an index's rows and notes and the tones a bank's file
// keys of them, a main table's asking made for an object at half scale at what its call asks its
// player for then, and a voice of an asking kept with the name it is kept under and its asking's tick
export function voices(heard, sounds, bank) {
  const out = [];
  for (const { record, effect, volume, sides, pitch, half, kept, tick } of heard) {
    const kind = soundId(effect)?.kind;
    const loud = half && kind === "row" ? asked(sounds, effect, volume, true) : volume;
    for (const voice of sides
      ? keyedSides(sounds, effect, bank, ...sides, pitch)
      : kind === "note"
        ? lone(sounds, effect, bank, volume, pitch)
        : keyed(sounds, effect, bank, loud, pitch))
      out.push({
        record,
        file: voice.file,
        pitch: voice.pitch,
        ...sounded(voice, sounds.volume),
        reverb: voice.reverb,
        priority: voice.priority,
        adsr1: voice.adsr1,
        adsr2: voice.adsr2,
        ...(kept && { kept, from: tick }),
      });
  }
  return out;
}

// the voices the player of a note with no row keys of a note an index carries in the bank its record
// names, none of one it does not carry or in another bank
const lone = (sounds, effect, bank, volume, pitch) =>
  Object.hasOwn(sounds.sounds, effect) && bank?.bank === sounds.sounds[effect].bank
    ? keyedLone(sounds, bank, sounds.sounds[effect], volume, pitch)
    : [];

// a body's bytes as what a voice of it plays: its grid, at the rate the SPU gives its frames
export const bodyBuffer = (bytes) => buffer(grid(bytes, SOUND_GRID), HERTZ);

// the two frames of its buffer a body that goes round comes again between, null for one that ends
export const bodyLoop = (bytes) => again(bytes)?.map((sample) => SOUND_GRID * sample) ?? null;

// the reverb a bank is heard through at a share of it: the game's preset at the depth the levels
// that load the bank name, the gain of the main volume the voices sent to it carry, and the game
// and bank it is kept under; none at a share of none, where the index carries no preset or where
// those levels name no one depth
export function reverbOf(sounds, bank, share = REVERB_GAIN) {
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
    main: gainOf(main(sounds.volume)),
    share,
  };
}

const EFFECTS = "effects"; // the bus the objects' sounds play on

// the effects' voices as the passes keep them: the index they are voiced by, the tick passed
// through, the screen last listened from and the sequences that played as the one before it was
// left, for a tick, how many places have been given, and by its place each
// voice started and neither cut nor played out since, one of an asking kept with its name, its
// asking's tick, the tick it started on and its envelope's words, and one that goes round said so
const keep = (sounds, tick, cell) => ({
  sounds,
  tick,
  cell,
  dying: [],
  places: 0,
  held: new Map(),
  playing: new Map(),
});

// a voice started on a bus from a tick, in a place of its own, at a time of the mixer's clock or
// now, and held with what it is told by: to its body's end at its rate or, where its body goes
// round, to the tick the gain it is played under ends at none, or without end; one to be let fall
// is played as kept, as every one that goes round is, and one keyed at a pitch of none, which
// stands on its body's first samples, is not started. How many it started
function start(bus, kept, scene, voice, now, when, told, eased) {
  const buffer = scene.buffers.get(voice.file);
  const { rate, left, right, reverb: wet, adsr1, adsr2 } = voice;
  if (!buffer || !rate) return 0;
  const loop = scene.loops?.get(voice.file);
  const rising = under(voice, loop ? Infinity : buffer.length / rate);
  const rings = rising?.curve.at(-1) === 0 ? rising.seconds * LOGIC_FPS : Infinity;
  const ends = now + (loop ? rings : buffer.length / (rate * TICK));
  const falls = eased || !!loop;
  const place = kept.places++;
  kept.held.set(place, {
    ...told,
    ends,
    ...(falls && { since: now, adsr1, adsr2 }),
    ...(loop && { round: true }),
  });
  const played = { buffer, rate, left, right, wet, key: place, when, rise: rising };
  bus.play({ ...played, ...(falls && { kept: true }), ...(loop && { loop }) });
  return 1;
}

// a voice held let fall under its release from a tick, once, at a time of the mixer's clock or now
function letFall(bus, place, voice, now, at) {
  if (voice.fell) return;
  voice.fell = true;
  const { adsr1, adsr2, since, ends } = voice;
  const under = fall(adsr1, adsr2, (now - since) * TICK, (ends - now) * TICK);
  if (!under) return;
  bus.release(place, under, at);
  voice.ends = Math.min(ends, now + under.seconds * LOGIC_FPS);
}

// whether a record keeps a voice under an asking's name that has yet to be let fall
const keeps = (kept, { record, kept: name }) =>
  [...kept.held.values()].some(
    (voice) => voice.record === record && voice.name === name && !voice.fell,
  );

const LATE = 3; // the ticks a pass still sounds a sequence's notes of, an asking's own reach

// the sequences a game's objects state a stop of, an update's or one made as they are destroyed
const stopped = (game, destructor = false) =>
  Object.values(SOUNDS)
    .flatMap((held) => Object.values(held))
    .filter((s) => s.game === game && s.routine === "seqstop" && !!s.destructor === destructor)
    .map((s) => s.effect);

// what a blank's calls of a sequence ask of the map's voices: each key-off, then each tone keyed on
function blanked(word, { seq, record }, calls, sounds, bank) {
  const offs = [],
    ons = [];
  for (const [call, program, note, velocity, pan] of calls)
    if (call === "key_on") {
      const { left, right } = seq;
      const struck = { program, note, velocity, pan, channel: CHANNEL, left, right };
      for (const voice of keyedNote(sounds, bank, struck))
        ons.push({ word, record, program, note, voice });
    } else if (call === "key_off" || call === "off") {
      const every = call === "off";
      // a note keyed off in the blank it is keyed in is never keyed on
      for (let n = ons.length - 1; n >= 0; n--)
        if (every || (ons[n].program === program && ons[n].note === note)) ons.splice(n, 1);
      offs.push({ program, note });
    }
  return { offs, ons };
}

// the sequences a pass keeps, stepped the blanks of the ticks since the last, the calls it heard
// made ahead of its own tick's, one under a guard where its sequence does not play, and the stops
// its objects state: ahead of the calls, the one an object makes as it is destroyed, of what
// played as the listener moved a tick before, and as it moves to a screen that calls for none of
// a sequence, the one an update makes; how many voices it started
function sequenced(mix, kept, calls, scene, ticks, when, moved, dying) {
  const { sounds, bank } = scene;
  const bus = mix.bus(EFFECTS);
  let started = 0;
  const lay = (word, held, asked, nth, sounding = true) => {
    const now = kept.tick + nth / BLANKS;
    const at = nth ? (when || mix.context.currentTime) + nth / RATE : when;
    const { offs, ons } = blanked(word, held, asked, sounds, bank);
    for (const off of offs)
      for (const [place, voice] of kept.held) {
        const { program = voice.program, note = voice.note } = off;
        if (voice.word !== word || voice.program !== program || voice.note !== note) continue;
        letFall(bus, place, voice, now, at || undefined);
      }
    for (const { record, program, note, voice } of sounding ? ons : []) {
      const struck = { ...voice, ...sounded(voice, sounds.volume) };
      started += start(bus, kept, scene, struck, now, at, { record, word, program, note }, true);
    }
  };
  const blank = (nth, sounding) => {
    for (const [word, held] of kept.playing) lay(word, held, step(held.seq), nth, sounding);
  };
  for (let back = ticks - 1; back > 0; back--)
    for (let n = 0; n < BLANKS; n++) blank(0, back < LATE);
  const going = (word) => {
    const held = kept.playing.get(word);
    return held && playing(held.seq) ? held : null;
  };
  const halt = (word) => {
    const held = going(word);
    if (held) lay(word, held, stop(held.seq), 0);
  };
  for (const word of dying) halt(word);
  if (moved) kept.dying = stopped(sounds.game, true).filter(going);
  // the game's players: one still playing started over or let be, at its table's volume or two sides
  for (const { record, effect, repeat, restart, flagged, sides, ended } of calls) {
    const entry = sounds.sounds[effect];
    const body = entry?.in.includes(bank?.bank) ? scene.sequences?.get(entry.file) : null;
    if (!body) continue;
    let held = kept.playing.get(effect);
    if (held && playing(held.seq)) {
      if (flagged || ended || !(restart || sides)) continue;
      lay(effect, held, stop(held.seq), 0);
    }
    if (!held) kept.playing.set(effect, (held = { seq: open(body, sounds.game) }));
    held.record = record;
    const { volume } = entry;
    const side = clamp(sounds.game === "AE" ? (volume << 24) >> 24 : volume & 0xffff);
    volumes(held.seq, ...(sides ? sides.map((v) => clamp((v << 16) >> 16)) : [side, side]));
    play(held.seq, repeat);
  }
  // the game's stop, which an object out of the camera in view makes where none in it calls
  for (const word of moved ? stopped(sounds.game) : [])
    if (!calls.some(({ effect }) => effect === word)) halt(word);
  if (ticks > 0) for (let n = 0; n < BLANKS; n++) blank(n, true);
  return started;
}

// what a view's elected screen hears of a paint's stepped records, cut and started on a mixer, each
// voice in a place of its own, beside whatever else sounds, what a record's brain stops of the
// voices it keeps let fall under its release, and the effects sent to the reverb the scene makes
export function soundPass(mix, memo, scene, when = 0) {
  const { stepped, view, path, layout, sounds, bank } = scene;
  const bus = mix.bus(EFFECTS);
  const at = when || undefined;
  const gain = zoomGain(view.z);
  const cam = gain > 0 ? listener(view, path, layout) : null;
  const { heard, cut, stops = [] } = hear(stepped, cam, memo);
  const [asked] = stepped.values();
  const tick = asked?.tick ?? memo.kept?.tick ?? 0;
  const cell = cam ? cam.cell : null;
  // the voices start over with an index of another game and where the scene's ticks began again
  if (memo.kept?.sounds !== sounds || tick < memo.kept.tick) {
    for (const place of memo.kept?.held.keys() ?? []) bus.cut(place, at);
    memo.kept = keep(sounds, tick, cell);
    bus.main(gainOf(main(sounds.volume)), at);
  }
  const kept = memo.kept;
  const ticks = tick - kept.tick;
  kept.tick = tick;
  // a listener is told moved on the first tick heard from its new screen, and what died as it
  // left the last is destroyed on the next
  const moved = ticks > 0 && cell !== kept.cell;
  const dying = ticks > 0 ? kept.dying : [];
  if (ticks > 0) [kept.cell, kept.dying] = [cell, []];
  // one reverb a level, as the game's loader clears its own at every change of level
  const through = scene.reverb ? reverbOf(sounds, bankOf(sounds, scene.lvl, path)) : null;
  const sent = through && `${through.key}/${scene.lvl.short}`;
  if (sent !== memo.sent) {
    bus.send(through?.share ?? 0, sent, through && ((made) => scene.reverb(made, through)), at);
    memo.sent = sent;
  }
  // a voice is held from its tick to its body's end at its rate, and cut where its record is
  for (const [place, voice] of kept.held) {
    const gone = voice.ends > tick && cut.includes(voice.record);
    if (gone) bus.cut(place, at);
    if (gone || voice.ends <= tick) kept.held.delete(place);
  }
  for (const [word, { record }] of kept.playing)
    if (cut.includes(record)) kept.playing.delete(word);
  // a voice that goes round is let fall as its listener moves, its object unheard from there on
  if (moved)
    for (const [place, voice] of kept.held) if (voice.round) letFall(bus, place, voice, tick, at);
  bus.level(gain, at);
  let started = 0;
  for (const asked of heard) {
    // a call made only where its object keeps none is passed over while its record keeps a voice
    if (asked.spare && keeps(kept, asked)) continue;
    for (const voice of voices([asked], sounds, bank)) {
      const { record, kept: name, from } = voice;
      const told = { record, ...(name && { name, from }) };
      started += start(bus, kept, scene, voice, tick, when, told, !!name);
    }
  }
  // a stop lets fall, under its release, each voice its record keeps under its name from before it
  for (const stop of stops)
    for (const [place, voice] of kept.held) {
      const { record, name, from } = voice;
      if (record !== stop.record || name !== stop.name || from >= stop.tick) continue;
      letFall(bus, place, voice, tick, at);
    }
  const calls = heard.filter(({ repeat }) => repeat !== undefined);
  started += sequenced(mix, kept, calls, scene, ticks, when, moved, dying);
  return { listener: cam, gain, heard: heard.length, started };
}

// a pass that plays nothing: the stepped records are passed over, no voice is left sounding, the
// passes' voices are let go and, on a mixer, the reverb they were sent to
export function quietPass(mix, memo, stepped) {
  hear(stepped, null, memo);
  const bus = mix?.bus(EFFECTS);
  bus?.cut();
  memo.kept = null;
  if (!bus || !memo.sent) return;
  bus.send(0);
  memo.sent = null;
}
