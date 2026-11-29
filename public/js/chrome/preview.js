// A card's sound played on a press: the press's player over the page's own audio, its bodies and
// what a press plays, hearing the list's window events and answering them.

import { pressPlayer, ready } from "../ui/audio.js";
import { bodyFor } from "./sound.js";
import { pressVoices } from "./soundmix.js";

const rnd = () => Math.floor(Math.random() * 256);

export function initPreview() {
  const player = pressPlayer({
    ready,
    bodies: bodyFor,
    voicesOf: (request) => pressVoices(request, rnd),
    session: navigator.audioSession ?? null,
    online: () => navigator.onLine !== false,
    said: (id, state, why = null) =>
      window.dispatchEvent(new CustomEvent("preview-state", { detail: { id, state, why } })),
  });
  window.addEventListener("sound-preview", (e) => {
    e.preventDefault();
    player.heard(e.detail);
  });
  document.addEventListener("visibilitychange", () => document.hidden && player.hush());
  window.addEventListener("pagehide", player.hush);
}
