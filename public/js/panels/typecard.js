// The type encyclopedia card: what an object type is, in one dialog — the
// curated paragraph (glossary_types.json), its category, live per-game placement
// counts, its sounds in the game in hand (soundcards.json), and the type's
// curated field meanings — with a button that seeds search with the type name.
// Any surface opens it by dispatching the "typecard-open" window event, so none
// has to import this module.

import { $, narrowMQ, searchInput } from "../ui/dom.js";
import { esc } from "../model/util.js";
import { loadSoundCards } from "../data/data.js";
import { state } from "../data/state.js";
import { catOf } from "../config.js";
import { census } from "../data/census.js";
import { foldOpen, keepFold } from "../data/settings.js";
import { fieldHelp, unitNote } from "../model/fields.js";
import {
  entriesFor,
  libraryAt,
  makersOf,
  soundCardsIn,
  soundsSummary,
} from "../model/soundcards.js";
import { typeProse } from "../model/typeinfo.js";
import { closeDialog, openDialog, refocus, trapDialogKeys } from "../ui/dialog.js";
import { hushSounds, putBack, shownLists, soundList } from "./soundlist.js";

const overlay = $("typeCardOverlay"),
  panel = $("typeCard"),
  title = $("typeCardTitle"),
  body = $("typeCardBody"),
  closeBtn = $("typeCardClose");

const GAME_SHORT = { AO: "Oddysee", AE: "Exoddus" };

let openedBy = null, // where focus returns on close
  shown = null, // the type on the card, for a re-render
  record = null, // the record the card was opened from, whose voice its sounds take
  asked = null, // the sound the card was opened at, its Sounds open for that showing until toggled
  landing = false; // the keyboard to go to that sound as its list first fills

// a game's union of field names for a type, from the data itself
const fieldsCache = new WeakMap(); // dataset -> Map(type -> Set(field))
function fieldKeys(G, name) {
  let m = fieldsCache.get(G);
  if (!m) {
    m = new Map();
    for (const L of G.levels)
      for (const P of L.paths)
        for (const t of P.tlvs) {
          if (!t.fields) continue;
          let s = m.get(t.name);
          if (!s) m.set(t.name, (s = new Set()));
          for (const k of Object.keys(t.fields)) s.add(k);
        }
    fieldsCache.set(G, m);
  }
  return [...(m.get(name) ?? [])].sort((a, b) => a.localeCompare(b));
}

function render(name) {
  title.textContent = name;
  body.innerHTML = "";

  const cat = catOf({ name });
  const catLine = document.createElement("div");
  catLine.className = "tc-cat";
  catLine.innerHTML = `<span class="sw" style="background:${cat.color}"></span>${esc(cat.label)}`;
  body.append(catLine);

  const prose = typeProse(name);
  if (prose) {
    const p = document.createElement("p");
    p.className = "tc-prose";
    p.textContent = prose;
    body.append(p);
  }

  // placement counts, derived live: what the map lists per game, and what the
  // demo setting is keeping off it
  const parts = [];
  let demoNote = "";
  for (const G of state.games) {
    const { rows, demo } = census([name], G, state.lvl, state.path, null);
    const n = rows[0].game;
    if (n || demo) parts.push(`${n} in ${GAME_SHORT[G.id] ?? G.id}`);
    if (demo) demoNote = `demo paths hold ${demo} more (hidden by the demo setting)`;
  }
  const counts = document.createElement("div");
  counts.className = "tc-counts";
  counts.textContent = parts.join(" · ");
  if (demoNote) {
    const d = document.createElement("div");
    d.className = "e";
    d.textContent = demoNote;
    counts.append(d);
  }
  body.append(counts);

  // the type's sounds in the game in hand, folded as the visitor last left the fold, their list
  // asked for only once it is open: at once where the catalogue is in, and else as it lands
  const G = state.data;
  const soundsFold = () => {
    const makers = makersOf(G.id, name);
    const count = makers.reduce((n, maker) => n + entriesFor(G.id, maker, name).length, 0);
    if (!count) return null;
    const fold = document.createElement("details");
    fold.className = "fold soundfold tc-sounds";
    const summary = document.createElement("summary");
    summary.textContent = soundsSummary(count, GAME_SHORT[G.id] ?? G.id, G.release?.name);
    fold.append(summary);
    const foot = document.createElement("button");
    foot.type = "button";
    foot.className = "linkbtn tc-library";
    foot.textContent = `Every sound the cards play in ${GAME_SHORT[G.id] ?? G.id}, in one list`;
    foot.hidden = !!G.release;
    foot.onclick = () => library(G.id, libraryAt(G.id, name));
    fold.append(foot);
    const filled = () => {
      if (!landing) return;
      landing = false;
      soundButton(asked)?.focus();
    };
    const fill = () => {
      if (!fold.querySelector(".sl-list"))
        foot.before(soundList(G, makers, state.lvl, state.path, { filled, record }));
    };
    // a sound asked for opens the fold for this showing alone, rebuilds among it, its own opening's
    // toggle not the visitor's
    let seeded = !!asked && !foldOpen("sounds");
    fold.open = foldOpen("sounds") || !!asked;
    if (fold.open) fill();
    fold.ontoggle = () => {
      if (seeded) seeded = false;
      else {
        asked = null;
        keepFold("sounds", fold.open);
      }
      if (fold.open) fill();
      else hushSounds();
    };
    return fold;
  };
  const place = document.createElement("div");
  place.hidden = true;
  body.append(place);
  const fold = () => {
    const made = soundsFold();
    if (made) place.replaceWith(made);
    else place.remove();
  };
  if (soundCardsIn()) fold();
  else
    loadSoundCards().then(() => {
      if (place.isConnected && G === state.data) fold();
    });

  // the fields the glossary has meanings for, in the current game's terms. The
  // card shows every field at once, so the frame rate is stated under the
  // heading rather than repeated on each of the type's timers.
  const defs = [];
  let rate = null;
  for (const k of fieldKeys(state.data, name)) {
    const help = fieldHelp(state.data.id, name, k, { unitNote: false });
    if (help) defs.push([k, help]);
    rate ||= unitNote(state.data.id, name, k);
  }
  if (defs.length) {
    const head = document.createElement("div");
    head.className = "listhead tc-fhead";
    head.textContent = "Fields";
    body.append(head);
    if (rate) {
      const note = document.createElement("div");
      note.className = "e tc-fnote";
      note.textContent = rate;
      body.append(note);
    }
    for (const [k, help] of defs) {
      const [def, ...rest] = help.split("\n");
      const row = document.createElement("div");
      row.className = "tc-field";
      row.innerHTML =
        `<span class="tc-fname">${esc(k)}</span> — ${esc(def)}` +
        (rest.length ? ` <span class="e">${esc(rest.join(" "))}</span>` : "");
      body.append(row);
    }
  }

  const find = document.createElement("button");
  find.type = "button";
  find.className = "linkbtn tc-find";
  find.textContent = `find every ${name} with search`;
  find.onclick = () => {
    close();
    window.dispatchEvent(new CustomEvent("menu-toggle", { detail: { open: true } }));
    searchInput.value = name;
    searchInput.dispatchEvent(new Event("input"));
    // focusing would pop the keyboard over the results on touch screens
    if (!narrowMQ.matches) searchInput.focus();
  };
  body.append(find);
}

// a sound's button on the card, by its maker and entry
const soundButton = (entry) =>
  body.querySelector(`.sl-sound[data-entry="${CSS.escape(entry)}"] [data-sound]`);

// opened at a sound where one is named, the keyboard on its button once its list fills
function open(name, sound = null, opener = null, from = null) {
  if (!state.data) return;
  openedBy = opener ?? document.activeElement;
  shown = name;
  record = from;
  asked = sound;
  landing = !!sound;
  render(name);
  openDialog(overlay, close);
  body.scrollTop = 0;
  const button = sound && soundButton(sound);
  if (button) landing = false;
  const at = button || (sound && body.querySelector(".tc-sounds > summary"));
  (at || closeBtn).focus();
  at?.scrollIntoView({ block: "nearest" });
}

// the game's library in the card's place, at a maker's fold, its close returning where the card's would
function library(game, maker) {
  const opener = openedBy,
    held = record;
  shown = openedBy = asked = record = null;
  landing = false;
  hushSounds();
  window.dispatchEvent(
    new CustomEvent("soundlibrary-open", {
      detail: { game, maker, from: overlay, opener, record: held },
    }),
  );
}

function close() {
  shown = asked = record = null;
  landing = false;
  hushSounds();
  closeDialog(overlay);
  refocus(openedBy, searchInput);
  openedBy = null;
}

export function initTypeCard() {
  window.addEventListener("typecard-open", (e) =>
    open(e.detail.type, e.detail.sound, e.detail.opener, e.detail.record),
  );
  // the counts are per game, so a dataset landing behind the boot one changes
  // what an open card is claiming. The rebuild empties the scroller, so where the
  // reader had got to, the lists of sounds as they stood, and the keyboard if it
  // was inside, are put back: on the sound or the fold it was on, else on the
  // search button
  window.addEventListener("games-changed", () => {
    if (!shown) return;
    const top = body.scrollTop,
      held = body.contains(document.activeElement) ? document.activeElement : null;
    const sound = held?.dataset.sound;
    const lists = shownLists(body);
    render(shown);
    putBack(body, lists);
    body.scrollTop = top;
    if (!held) return;
    const again =
      (sound &&
        [...body.querySelectorAll("[data-sound]")].find((b) => b.dataset.sound === sound)) ||
      (held.matches(".tc-sounds > summary") && body.querySelector(".tc-sounds > summary"));
    (again || body.querySelector(".tc-find"))?.focus();
  });
  closeBtn.onclick = close;
  overlay.onclick = (e) => {
    if (e.target === overlay) close();
  };
  trapDialogKeys(() => overlay.classList.contains("open"), panel, close);
}
