// A card's sound played on a press: the press's player over the page's own audio, each voice drawn at
// its own pitch with its envelope from its body's bytes, hearing the list's window events and
// answering them.

import { REVERB_WAIT_MS } from "../config.js";
import { refreshSounds } from "../data/data.js";
import { DORMANT, PROCESSOR } from "../engine/reverb.js";
import { HERTZ } from "../engine/spu.js";
import { buffer, pressPlayer, ready, worklets } from "../ui/audio.js";
import { bytesFor } from "./sound.js";
import { pressFrames, pressTold } from "./press.js";

const rnd = () => Math.floor(Math.random() * 256);

let older = false; // a player handing a file where a voice is due, an older page's module beside this

// what a press plays once what it waits on is in, worked out at the player's pace
const voicesOf = (request, pace) => pressTold(request, rnd, bytesFor, refreshSounds, pace);

// a voice's body's bytes, none where they did not come or are no body
function bodies(voice) {
  if (typeof voice?.file !== "string") {
    older = true;
    return Promise.resolve(null);
  }
  return bytesFor(voice.file);
}

// a voice's buffer drawn of its body's bytes
function drawn(voice, bytes) {
  const frames = pressFrames(voice, bytes);
  const samples = new Float32Array(frames.length);
  for (let at = 0; at < frames.length; at++) samples[at] = frames[at] / 0x8000;
  return buffer(samples, HERTZ);
}

// the network a press is heard through, as the context's worklet runs it at the SPU's own rate, or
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

export function initPreview() {
  const player = pressPlayer({
    ready,
    worklets,
    bodies,
    drawn,
    reverb: network,
    voicesOf,
    session: navigator.audioSession ?? null,
    online: () => navigator.onLine !== false,
    said: (id, state, why = null) => {
      const detail = { id, state, why: why && older ? "updated" : why };
      window.dispatchEvent(new CustomEvent("preview-state", { detail }));
    },
    bound: REVERB_WAIT_MS,
    tail: (1000 * DORMANT) / HERTZ,
  });
  window.addEventListener("sound-preview", (e) => {
    e.preventDefault();
    player.heard(e.detail);
  });
  document.addEventListener("visibilitychange", () => document.hidden && player.hush());
  window.addEventListener("pagehide", player.hush);
}
