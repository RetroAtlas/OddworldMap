// The live map heard: a pass a frame, the files a path sounds from, each body kept as the promise of
// its buffer, the network a reverb is heard through, the setting's line and the speaker that switches
// it from the map.

import { REVERB_GAIN, SOUND_GAIN } from "../config.js";
import { loadBank, loadBytes, loadSounds, refreshSounds, soundsOutdated } from "../data/data.js";
import { getSettings } from "../data/settings.js";
import { LAYOUT, state } from "../data/state.js";
import { MODULE, PROCESSOR } from "../engine/reverb.js";
import { open } from "../engine/sequencer.js";
import { HERTZ, decode } from "../engine/spu.js";
import { bankOf, soundless } from "../model/soundcards.js";
import { stepped } from "../painter/spritepaint.js";
import { armAudio, audio, ready, worklets } from "../ui/audio.js";
import { $, cv, embedded } from "../ui/dom.js";
import { SPEAKER_SVG } from "../ui/icons.js";
import {
  asking,
  bodyBuffer,
  bodyLoop,
  newMemo,
  onGrid,
  quietPass,
  silence,
  soundPass,
} from "./soundmix.js";

const line = $("soundWhy");
const speaker = $("soundBtn");
let passed; // what the passes have heard, kept for the page's life
const indexes = {}; // a game's index: null while it is coming, false once it failed
const banks = new Map(); // a bank's file to what the map plays of it: null while coming, false once failed
const fetched = new Map(); // a body's file to the promise of its bytes, a failed one forgotten
const bodies = new Map(); // a body's file to its buffer: null while coming, false once failed
const landing = new Map(); // a body's file to the promise of its buffer
const loops = new Map(); // the file of a body that goes round to the frames its buffer comes again between
const chunks = new Map(); // a sequence's file to its bytes: null while coming, false once failed
let wired = null; // whether the page's context holds the reverb's worklet: undefined while it is asked

const wanted = () => getSettings().sound && !embedded;

// the bank the standing path sounds through, its file, none where nothing its records state keys
// there, the sequences they state there and the bodies it plays there of what they state, by an index
let stood = {
  sounds: null,
  path: null,
  types: null,
  held: null,
  landed: 0,
  bank: null,
  file: null,
  sequences: [],
  files: [],
};
function standing(sounds) {
  if (stood.sounds !== sounds || stood.path !== state.path) {
    const bank = bankOf(sounds, state.lvl, state.path);
    const types = new Set(state.path.tlvs.map((t) => t.name));
    const { file, sequences } = asking(sounds, state.data.id, bank, types);
    const path = state.path;
    stood = { sounds, path, types, held: null, landed: 0, bank, file, sequences, files: [] };
  }
  const held = stood.file ? (banks.get(stood.file) ?? null) : null;
  const landed = stood.sequences.filter((file) => chunks.get(file)).length;
  if (held !== stood.held || landed !== stood.landed) {
    const { id } = state.data;
    const { files } = asking(sounds, id, stood.bank, stood.types, held || null, chunks);
    stood = { ...stood, held, landed, files };
  }
  return stood;
}

// the page as its silences are read off it
function page() {
  const G = state.data;
  const sounds = indexes[G.id];
  return {
    embedded,
    release: !!G.release,
    unheard: typeof AudioContext !== "function",
    failed:
      sounds === false ||
      (!!sounds &&
        (standing(sounds).held === false ||
          standing(sounds).sequences.some((file) => chunks.get(file) === false) ||
          standing(sounds).files.some((file) => bodies.get(file) === false))),
    outdated: soundsOutdated(G.id),
    graph: state.graph,
    edit: state.edit,
    objects: !!state.show.objects,
    reduced: getSettings().reduceMotion,
    animate: getSettings().animate,
    zoom: state.cam.z,
  };
}

const still = () => quietPass(audio(), passed, new Map());

// the maker of a reverb's network while the setting asks for the reverb, once the page's context
// holds its worklet, asked of the context a pass first finds running and again after a retry where
// it did not come
function reverb() {
  if (!getSettings().reverb) return null;
  if (wired === null) {
    wired = undefined;
    worklets().then((held) => {
      wired = held;
    });
  }
  return wired ? network : null;
}

function pass() {
  if (!wanted()) return;
  const mix = audio();
  const sounds = state.path && indexes[state.data.id];
  if (!mix || !sounds || silence(page())) return quietPass(mix, passed, stepped);
  const { x, y, z } = state.cam;
  const view = { x, y, w: cv.clientWidth / z, h: cv.clientHeight / z, z };
  // a bank's file still coming plays nothing, its askings passed over
  const { file, held } = standing(sounds);
  if (file && !held) return quietPass(mix, passed, stepped);
  soundPass(mix, passed, {
    stepped,
    view,
    path: state.path,
    lvl: state.lvl,
    layout: LAYOUT,
    sounds,
    bank: held,
    buffers: bodies,
    loops,
    sequences: chunks,
    reverb: reverb(),
  });
}

// a file is asked for once: one that failed stays failed until a retry
function ask() {
  const G = state.data;
  if (!wanted() || !state.path || soundless(page())) return;
  if (!(G.id in indexes)) {
    indexes[G.id] = null;
    loadSounds(G.id).then((sounds) => {
      indexes[G.id] = sounds || false;
      sync();
    });
  }
  const sounds = indexes[G.id];
  if (!sounds) return;
  const { bank, file } = standing(sounds);
  if (file && !banks.has(file)) {
    banks.set(file, null);
    loadBank(sounds, bank).then((held) => {
      banks.set(file, held ? onGrid(held) : false);
      if (held) loadSounds(G.id).then((latest) => adopt(G.id, latest));
      sync();
    });
  }
  for (const each of standing(sounds).sequences) chunk(each);
  for (const each of standing(sounds).files) body(each);
}

// a newer index a file gone missing brought, taken for the files it names
function adopt(game, latest) {
  if (latest && indexes[game] && latest !== indexes[game]) {
    indexes[game] = latest;
    sync();
  }
}

// whether bytes are what a file of the sounds holds: a sequence its game's library opens, by the
// game its folder names, or a body
const holds = (file, bytes) => {
  try {
    if (file.endsWith(".seq")) return !!open(bytes, file.split("/")[1].toUpperCase());
    return !!decode(bytes);
  } catch {
    return false;
  }
};

// a body's or a sequence's bytes, one fetch a file a visit, asked for again where they did not come
// or came as neither
export function bytesFor(file) {
  if (!fetched.has(file))
    fetched.set(
      file,
      loadBytes(file).then((bytes) => {
        if (bytes && holds(file, bytes)) return bytes;
        fetched.delete(file);
        return null;
      }),
    );
  return fetched.get(file);
}

// the network a reverb is heard through, as the context's worklet runs it at the SPU's own rate, or
// none in a context of another rate or one whose worklet holds no network
export function network(context, { registers, start, volumes, main }) {
  if (context.sampleRate !== HERTZ) return null;
  try {
    return new AudioWorkletNode(context, PROCESSOR, {
      outputChannelCount: [2],
      channelCount: 2,
      channelCountMode: "explicit",
      channelInterpretation: "speakers",
      processorOptions: { registers, start, volumes, main },
    });
  } catch {
    return null;
  }
}

// a file gone missing has the index asked for again, for the file a newer one names
function missing() {
  const game = state.data.id;
  if (indexes[game]) refreshSounds(indexes[game]).then((latest) => adopt(game, latest));
}

// a sequence's bytes asked for once a visit, the bodies its notes key asked for as they land
function chunk(file) {
  if (chunks.has(file)) return;
  chunks.set(file, null);
  bytesFor(file).then((bytes) => {
    chunks.set(file, bytes || false);
    if (!bytes) missing();
    sync();
  });
}

// a body asked for once a visit, drawn onto its grid as it lands
function body(file) {
  if (!landing.has(file)) {
    bodies.set(file, null);
    const held = bytesFor(file).then((bytes) => {
      let drawn = false;
      try {
        drawn = !!bytes && bodyBuffer(bytes);
        const round = drawn && bodyLoop(bytes);
        if (round) loops.set(file, round);
      } catch {
        /* bytes that are no body */
      }
      bodies.set(file, drawn);
      if (!bytes) missing();
      say();
      return drawn;
    });
    landing.set(file, held);
  }
  return landing.get(file);
}

function forget(file) {
  bodies.delete(file);
  landing.delete(file);
}

function retry() {
  for (const id of Object.keys(indexes)) if (indexes[id] === false) delete indexes[id];
  for (const [file, held] of banks) if (held === false) banks.delete(file);
  for (const [file, held] of bodies) if (held === false) forget(file);
  for (const [file, held] of chunks) if (held === false) chunks.delete(file);
  if (wired === false) wired = null;
  sync();
}

const pressed = () => speaker.setAttribute("aria-pressed", String(getSettings().sound));

function turned() {
  pressed();
  if (!getSettings().sound) {
    still();
    say();
    return;
  }
  if (wanted()) ready();
  retry();
}

// said from inside a paint as well, so nothing it calls paints
function clocked(e) {
  if (!e.detail.running) still();
  say();
}

function say() {
  const why = getSettings().sound && state.path ? silence(page()) : null;
  if (!why && line.hidden) return;
  line.hidden = !why;
  line.textContent = why ?? "";
}

function sync() {
  ask();
  say();
}

export function initSound() {
  passed = newMemo();
  armAudio(wanted, { level: SOUND_GAIN, hertz: HERTZ, worklets: REVERB_GAIN > 0 ? [MODULE] : [] });
  window.addEventListener("frame-due", pass);
  window.addEventListener("clock-changed", clocked);
  window.addEventListener("selection-changed", sync);
  window.addEventListener("data-changed", sync);
  window.addEventListener("edit-changed", sync);
  window.addEventListener("settings-opened", say);
  window.addEventListener("settings-changed", (e) => (e.detail.key === "sound" ? turned() : say()));
  window.addEventListener("online", retry);
  speaker.innerHTML = SPEAKER_SVG;
  speaker.hidden = typeof AudioContext !== "function";
  // the row's own switch, so the setting is kept, marked and announced as from the row, and the
  // context woken, inside the press
  speaker.onclick = () => $("sSound").click();
  pressed();
}
