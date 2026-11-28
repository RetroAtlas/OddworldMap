// The live map heard: a pass a frame, the files a path sounds from, and the setting's line.

import { SOUND_GAIN } from "../config.js";
import { SOUND_FILES, loadBytes, loadSounds } from "../data/data.js";
import { getSettings } from "../data/settings.js";
import { LAYOUT, state } from "../data/state.js";
import { HERTZ } from "../engine/spu.js";
import { stepped } from "../painter/spritepaint.js";
import { armAudio, audio, wake } from "../ui/audio.js";
import { $, cv, embedded } from "../ui/dom.js";
import {
  bankOf,
  bodyBuffer,
  bodyFiles,
  newMemo,
  quietPass,
  silence,
  soundPass,
  soundless,
} from "./soundmix.js";

const line = $("soundWhy");
let passed; // what the passes have heard, kept for the page's life
const sidecars = {}; // a game's sidecar: null while it is coming, false once it failed
const bodies = new Map(); // a body's file to its buffer: null while coming, false once failed

const wanted = () => getSettings().sound && !embedded;

// the bank the standing path sounds through and the bodies it plays there, by a sidecar
let stood = { sounds: null, path: null, bank: null, files: [] };
function standing(sounds) {
  if (stood.sounds !== sounds || stood.path !== state.path) {
    const bank = bankOf(sounds, state.lvl, state.path);
    stood = { sounds, path: state.path, bank, files: bodyFiles(sounds, bank) };
  }
  return stood;
}

// the page as its silences are read off it
function page() {
  const G = state.data;
  const sounds = sidecars[G.id];
  return {
    embedded,
    unsounded: Object.hasOwn(SOUND_FILES, G.id) ? null : G.game.replace(/^Oddworld:\s*/, ""),
    release: !!G.release,
    failed:
      sounds === false ||
      (!!sounds && standing(sounds).files.some((file) => bodies.get(file) === false)),
    graph: state.graph,
    edit: state.edit,
    objects: !!state.show.objects,
    reduced: getSettings().reduceMotion,
    animate: getSettings().animate,
    zoom: state.cam.z,
  };
}

const still = () => quietPass(audio(), passed, new Map());

function pass() {
  if (!wanted()) return;
  const mix = audio();
  const sounds = state.path && sidecars[state.data.id];
  if (!mix || !sounds || silence(page())) return quietPass(mix, passed, stepped);
  const { x, y, z } = state.cam;
  const view = { x, y, w: cv.clientWidth / z, h: cv.clientHeight / z, z };
  const { bank } = standing(sounds);
  soundPass(mix, passed, {
    stepped,
    view,
    path: state.path,
    layout: LAYOUT,
    sounds,
    bank,
    buffers: bodies,
  });
}

// a file is asked for once: one that failed stays failed until a retry
function ask() {
  const G = state.data;
  if (!wanted() || !state.path || soundless(page())) return;
  if (!(G.id in sidecars)) {
    sidecars[G.id] = null;
    loadSounds(G.id).then((sounds) => {
      sidecars[G.id] = sounds || false;
      sync();
    });
  }
  if (!sidecars[G.id]) return;
  for (const file of standing(sidecars[G.id]).files) {
    if (bodies.has(file)) continue;
    bodies.set(file, null);
    loadBytes(file).then((bytes) => {
      let held = false;
      try {
        held = !!bytes && bodyBuffer(bytes);
      } catch {
        /* bytes that are no body */
      }
      bodies.set(file, held);
      say();
    });
  }
}

function retry() {
  for (const id of Object.keys(sidecars)) if (sidecars[id] === false) delete sidecars[id];
  for (const [file, held] of bodies) if (held === false) bodies.delete(file);
  sync();
}

function turned() {
  if (!getSettings().sound) {
    still();
    say();
    return;
  }
  if (wanted()) wake();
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
  armAudio(wanted, { level: SOUND_GAIN, hertz: HERTZ });
  window.addEventListener("frame-due", pass);
  window.addEventListener("clock-changed", clocked);
  window.addEventListener("selection-changed", sync);
  window.addEventListener("settings-opened", say);
  window.addEventListener("settings-changed", (e) => (e.detail.key === "sound" ? turned() : say()));
  window.addEventListener("online", retry);
}
