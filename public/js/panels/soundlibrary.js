// A game's library of sounds, a fold a maker, opened by the "soundlibrary-open" window event.

import { $ } from "../ui/dom.js";
import { loadSoundCards } from "../data/data.js";
import { state } from "../data/state.js";
import {
  ABE,
  UNPLAYED,
  libraryOf,
  makerSummary,
  soundCardsIn,
  unlisted,
} from "../model/soundcards.js";
import { closeDialog, openDialog, swapDialog, trapDialogKeys } from "../ui/dialog.js";
import { hushIn, hushSounds, putBack, shownLists, soundList } from "./soundlist.js";

const overlay = $("soundLibraryOverlay"),
  panel = $("soundLibrary"),
  title = $("soundLibraryTitle"),
  body = $("soundLibraryBody"),
  closeBtn = $("soundLibraryClose");

let openedBy = null, // where focus returns on close
  shown = null, // the game on the library and the folds standing open, for a re-render
  moved = false; // the visitor has scrolled the list since the library opened

// a game's dataset, the one in hand where it is that game's, a release among them
const datasetOf = (game) =>
  state.data?.id === game ? state.data : (state.games.find((G) => G.id === game) ?? null);

const fullName = (G) => (G.game || G.id).replace(/^Oddworld:\s*/, "");

function line(text) {
  const why = document.createElement("div");
  why.className = "sl-why";
  why.setAttribute("role", "status");
  why.textContent = text;
  return why;
}

function render() {
  const { game, open } = shown;
  const G = datasetOf(game);
  title.textContent = `Sounds of ${fullName(G)}`;
  body.innerHTML = "";
  if (G.release) return body.append(line(UNPLAYED.released));
  if (typeof AudioContext !== "function") return body.append(line(UNPLAYED.mute));
  const [lvl, path] = G === state.data ? [state.lvl, state.path] : [null, null];
  for (const { heading, makers } of libraryOf(game)) {
    if (heading) {
      const head = document.createElement("div");
      head.className = "listhead lib-head";
      head.textContent = heading;
      body.append(head);
    }
    for (const one of makers) {
      const fold = document.createElement("details");
      fold.className = "fold soundfold lib-maker";
      fold.dataset.maker = one.maker;
      const summary = document.createElement("summary");
      summary.textContent = makerSummary(one);
      fold.append(summary);
      const fill = () => {
        if (!fold.querySelector(".sl-list"))
          fold.append(soundList(G, [one.maker], lvl, path, "list", place));
      };
      fold.open = open.has(one.maker);
      if (fold.open) fill();
      fold.ontoggle = () => (fold.open ? fill() : hushIn(fold));
      body.append(fold);
    }
  }
}

// the maker the library is opened at at the top of its list, again as each list above it fills,
// until the visitor scrolls
function place() {
  if (moved || !shown) return;
  body.querySelector(`.lib-maker[data-maker="${CSS.escape(shown.at)}"]`)?.scrollIntoView({
    block: "start",
  });
}

function show() {
  render();
  body.scrollTop = 0;
  moved = false;
  place();
}

// opened at a maker beside Abe's fold, in the place of a dialog it is opened from where it names one
function open({ game = state.data?.id, maker = null, from = null, opener = null } = {}) {
  if (!state.data || !datasetOf(game)) return;
  openedBy = opener ?? document.activeElement;
  shown = { game, at: maker ?? ABE, open: new Set([ABE, maker].filter(Boolean)) };
  if (soundCardsIn()) show();
  else {
    title.textContent = "";
    body.innerHTML = "";
    loadSoundCards().then((got) => {
      if (shown?.game === game) got ? show() : body.append(line(unlisted("list")));
    });
  }
  if (from) swapDialog(from, overlay, close);
  else openDialog(overlay, close);
  closeBtn.focus();
}

function close() {
  shown = null;
  hushSounds();
  closeDialog(overlay);
  if (openedBy?.isConnected && openedBy.offsetParent) openedBy.focus();
  openedBy = null;
}

export function initSoundLibrary() {
  window.addEventListener("soundlibrary-open", (e) => open(e.detail ?? {}));
  // a dataset landing rebuilds the folds as they stood, the keyboard back on its sound or fold
  window.addEventListener("games-changed", () => {
    if (!shown || !soundCardsIn() || !datasetOf(shown.game)) return;
    const top = body.scrollTop,
      held = body.contains(document.activeElement) ? document.activeElement : null;
    const sound = held?.dataset.sound,
      maker = held?.closest(".lib-maker")?.dataset.maker;
    const folds = [...body.querySelectorAll(".lib-maker")];
    shown.open = new Set(folds.filter((f) => f.open).map((f) => f.dataset.maker));
    const lists = shownLists(body);
    render();
    putBack(body, lists);
    body.scrollTop = top;
    if (!held) return;
    const again =
      (sound &&
        [...body.querySelectorAll("[data-sound]")].find((b) => b.dataset.sound === sound)) ||
      (maker &&
        [...body.querySelectorAll(".lib-maker")]
          .find((f) => f.dataset.maker === maker)
          ?.querySelector("summary"));
    (again || closeBtn).focus();
  });
  for (const kind of ["wheel", "touchmove", "keydown", "pointerdown"])
    body.addEventListener(kind, () => (moved = true), { passive: true });
  closeBtn.onclick = close;
  overlay.onclick = (e) => {
    if (e.target === overlay) close();
  };
  trapDialogKeys(() => overlay.classList.contains("open"), panel, close);
}
