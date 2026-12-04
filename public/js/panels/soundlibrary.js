// A game's library of sounds, a fold a maker, opened by the "soundlibrary-open" window event.

import { $, narrowMQ, searchInput } from "../ui/dom.js";
import { loadSoundCards } from "../data/data.js";
import { matchSounds } from "../data/soundsearch.js";
import { state } from "../data/state.js";
import {
  ABE,
  UNMATCHED,
  UNPLAYED,
  cardsOf,
  libraryOf,
  makerSummary,
  soundCardsIn,
  unlisted,
} from "../model/soundcards.js";
import { closeDialog, openDialog, refocus, swapDialog, trapDialogKeys } from "../ui/dialog.js";
import { parseQuery, queryTerms } from "../ui/searchquery.js";
import { hushIn, hushSounds, putBack, shownLists, soundList } from "./soundlist.js";

const overlay = $("soundLibraryOverlay"),
  panel = $("soundLibrary"),
  title = $("soundLibraryTitle"),
  tools = $("soundLibraryTools"),
  filter = $("soundLibraryFilter"),
  none = $("soundLibraryNone"),
  body = $("soundLibraryBody"),
  closeBtn = $("soundLibraryClose");

let openedBy = null, // where focus returns on close
  shown = null, // the game on the library and the folds standing open, for a re-render
  moved = false, // the visitor has scrolled the list since the library opened
  folds = new Map(),
  kept = null,
  before = null;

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
  folds = new Map();
  const unplayed = G.release
    ? UNPLAYED.released
    : typeof AudioContext !== "function" && UNPLAYED.mute;
  tools.hidden = !!unplayed;
  if (unplayed) return body.append(line(unplayed));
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
      fold.append(summary);
      const fill = () => {
        if (!fold.querySelector(".sl-list"))
          fold.append(
            soundList(G, [one.maker], lvl, path, {
              host: "list",
              filled: () => filled(fold),
              record: one.maker === shown.at ? shown.record : null,
            }),
          );
      };
      fold.open = open.has(one.maker);
      if (fold.open) fill();
      fold.ontoggle = () => (fold.open ? fill() : hushIn(fold));
      folds.set(one.maker, { fold, summary, one, fill });
      body.append(fold);
    }
  }
  narrow();
}

// the folds as the filter keeps them, each put back as it stood once the filter clears
function narrow() {
  const groups = parseQuery(filter.value);
  if (groups.length && !before)
    before = new Set([...folds.values()].filter((f) => f.fold.open).map((f) => f.one.maker));
  kept = groups.length
    ? new Set(matchSounds(shown.game, groups, queryTerms(groups)).map((s) => s.entry))
    : null;
  for (const { fold, summary, one, fill } of folds.values()) {
    const mine =
      kept && cardsOf(shown.game, one.maker).filter((e) => kept.has(`${one.maker} ${e.id}`));
    summary.textContent = makerSummary(one, kept && mine.length);
    fold.hidden = !!kept && !mine.length;
    if (kept && mine.length) fold.open = true;
    else if (!kept && before) fold.open = before.has(one.maker);
    if (fold.open) fill();
    rows(fold);
  }
  if (!kept) before = null;
  if (body.querySelector('.sl-play[aria-pressed="true"]')?.closest("[hidden]")) hushSounds();
  for (const head of body.querySelectorAll(".lib-head")) {
    let next = head.nextElementSibling,
      any = false;
    for (; next && !next.matches(".lib-head"); next = next.nextElementSibling) any ||= !next.hidden;
    head.hidden = !any;
  }
  none.textContent = kept && !kept.size ? UNMATCHED : "";
}

// a fold's list filled: its sounds as the filter keeps them, the maker opened at placed again and the
// keyboard on the sound asked for
function filled(fold) {
  rows(fold);
  place();
  if (shown?.sound) focusSound();
}

// the keyboard on the sound the library was opened at, once its button stands
function focusSound() {
  const at = body.querySelector(`.sl-sound[data-entry="${CSS.escape(shown.sound)}"] [data-sound]`);
  at?.focus();
  if (!at || document.activeElement !== at) return;
  at.scrollIntoView({ block: "nearest" });
  shown.sound = null;
}

// a fold's sounds as the filter keeps them, a group hidden where it keeps none of them
function rows(fold) {
  for (const row of fold.querySelectorAll(".sl-sound"))
    row.hidden = !!kept && !kept.has(row.dataset.entry);
  for (const group of fold.querySelectorAll(".sl-group"))
    group.hidden = !group.querySelector(".sl-sound:not([hidden])");
}

// the maker the library is opened at at the top of its list, again as each list above it fills,
// until the visitor scrolls
function place() {
  if (moved || !shown) return;
  folds.get(shown.at)?.fold.scrollIntoView({ block: "start" });
}

function show() {
  render();
  body.scrollTop = 0;
  moved = false;
  place();
}

// opened at a maker beside Abe's fold, and at one of its sounds where one is named, in the place of
// a dialog it is opened from where it names one
function open({
  game = state.data?.id,
  maker = null,
  sound = null,
  from = null,
  opener = null,
  record = null,
} = {}) {
  if (!state.data || !datasetOf(game)) return;
  openedBy = opener ?? document.activeElement;
  const at = maker ?? ABE;
  shown = { game, at, open: new Set([ABE, maker].filter(Boolean)), sound, record };
  filter.value = "";
  before = null;
  if (soundCardsIn()) show();
  else {
    title.textContent = "";
    body.innerHTML = "";
    folds = new Map();
    loadSoundCards().then((got) => {
      if (shown?.game === game) got ? show() : body.append(line(unlisted("list")));
    });
  }
  if (from) swapDialog(from, overlay, close);
  else openDialog(overlay, close);
  // focusing a text box would pop the keyboard over the list on touch screens
  (narrowMQ.matches || tools.hidden ? closeBtn : filter).focus();
  if (sound) focusSound();
}

function close() {
  shown = null;
  hushSounds();
  closeDialog(overlay);
  refocus(openedBy, searchInput);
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
    shown.open = new Set([...folds.values()].filter((f) => f.fold.open).map((f) => f.one.maker));
    const lists = shownLists(body);
    render();
    putBack(body, lists);
    body.scrollTop = top;
    if (!held) return;
    const again =
      (sound &&
        [...body.querySelectorAll("[data-sound]")].find((b) => b.dataset.sound === sound)) ||
      (maker && folds.get(maker)?.summary);
    (again || closeBtn).focus();
  });
  for (const kind of ["wheel", "touchmove", "keydown", "pointerdown"])
    body.addEventListener(kind, () => (moved = true), { passive: true });
  filter.oninput = () => shown && folds.size && narrow();
  closeBtn.onclick = close;
  overlay.onclick = (e) => {
    if (e.target === overlay) close();
  };
  trapDialogKeys(() => overlay.classList.contains("open"), panel, close);
}
