// The list of a type's sounds as a card offers them, grouped as the catalogue groups them: a toggle a
// sound that plays and stops it, and a line where none can play. The player is reached by window events.

import { loadSounds } from "../data/data.js";
import { pristineLevels } from "../data/edits.js";
import { UNPLAYED, cardList, cardSounds, cardsOf, unbuiltOf } from "../model/soundcards.js";
import { pressList } from "../ui/audio.js";

const landed = new Map(); // a game's sidecar once it is in, so a list built again stands at once
const stalled = new Map(); // a list whose sidecar failed with no connection, to the asking of it again
let presses = null;
let named = 0; // the headings and notes given an id, which their buttons point at

// a button as the request in hand leaves it: pressed, its glyph a stop, or not
function shown(button) {
  const on = button.dataset.sound === presses?.held()?.key;
  button.setAttribute("aria-pressed", String(on));
  button.firstChild.textContent = on ? "\u25A0" : "\u25B6";
}

const mark = () => document.querySelectorAll(".sl-play").forEach(shown);

function say(list, line) {
  const why = list?.querySelector(".sl-why");
  if (why) why.textContent = line;
}

function press(button, request) {
  const list = button.closest(".sl-list");
  say(list, "");
  const asked = presses.press(button.dataset.sound, request, list);
  mark();
  if (asked === "unheard") say(list, UNPLAYED.mute);
}

// whatever the lists have sounding or on its way, let go
export function hushSounds() {
  presses?.stop();
  mark();
}

function noted(text) {
  const note = document.createElement("span");
  note.className = "sl-note";
  note.id = `sl-note-${++named}`;
  note.textContent = text;
  return note;
}

function button({ key, label, as, title }, request, described) {
  const made = document.createElement("button");
  made.type = "button";
  made.className = "sl-play";
  made.dataset.sound = key;
  made.title = title;
  const glyph = document.createElement("span");
  glyph.className = "sl-glyph";
  glyph.setAttribute("aria-hidden", "true");
  made.append(glyph, label);
  if (as) {
    const level = document.createElement("span");
    level.className = "sl-named";
    level.textContent = ` ${as}`;
    made.append(level);
  }
  made.setAttribute("aria-describedby", described.join(" "));
  shown(made);
  made.onclick = () => press(made, request);
  return made;
}

// a group's heading over its sounds, a silence they share under it, each sound's notes beside it,
// a sound with none described by the list's quiet element
function build(groups, sounds, quiet) {
  return groups.map(({ name, note, sounds: listed }) => {
    const group = document.createElement("div");
    group.className = "sl-group";
    group.setAttribute("role", "group");
    const head = document.createElement("div");
    head.className = "sl-ghead";
    head.id = `sl-group-${++named}`;
    head.textContent = name;
    group.setAttribute("aria-labelledby", head.id);
    group.append(head);
    const shared = note && noted(note);
    if (shared) group.append(shared);
    for (const sound of listed) {
      const row = document.createElement("div");
      row.className = "sl-sound";
      const own = sound.notes.length ? noted(sound.notes.join(" · ")) : null;
      const described = [own, shared].filter(Boolean).map((n) => n.id);
      row.append(
        button(sound, { sounds, ...sound.request }, described.length ? described : [quiet]),
      );
      if (own) row.append(own);
      group.append(row);
    }
    return group;
  });
}

// a type's sounds as a card offers them from the place in view, filled once its game's sidecar is in
export function soundList(G, type, lvl, path) {
  const list = document.createElement("div");
  list.className = "sl-list";
  const why = document.createElement("div");
  why.className = "sl-why";
  why.setAttribute("role", "status");
  // what a button with no note is described by, so its title is its hover's alone
  const quiet = document.createElement("span");
  quiet.id = `sl-quiet-${++named}`;
  quiet.hidden = true;
  list.append(why, quiet);
  const fill = (sounds) => {
    const levels = pristineLevels(G);
    const offer = cardSounds(
      cardsOf(G.id, type),
      sounds,
      levels,
      type,
      lvl,
      path,
      unbuiltOf(G.id, type),
    );
    why.textContent = "";
    why.before(...build(cardList(G.id, type, offer), sounds, quiet.id));
  };
  const ask = () =>
    loadSounds(G.id).then((sounds) => {
      if (sounds) {
        landed.set(G.id, sounds);
        fill(sounds);
      } else if (navigator.onLine === false) {
        why.textContent = UNPLAYED.offline;
        stalled.set(list, ask);
      } else why.textContent = UNPLAYED.unlisted;
    });
  if (G.release) why.textContent = UNPLAYED.released;
  else if (typeof AudioContext !== "function") why.textContent = UNPLAYED.mute;
  else if (landed.has(G.id)) fill(landed.get(G.id));
  else ask();
  return list;
}

// the connection back: a list that could not list is asked for again, and a press's line cleared
function online() {
  for (const [list, ask] of stalled) {
    stalled.delete(list);
    if (list.isConnected) ask();
  }
  for (const why of document.querySelectorAll(".sl-why"))
    if (why.textContent === UNPLAYED.offline) why.textContent = "";
}

export function initSoundList() {
  presses = pressList(
    (detail) =>
      !window.dispatchEvent(new CustomEvent("sound-preview", { cancelable: true, detail })),
  );
  window.addEventListener("preview-state", (e) => {
    const over = presses.answer(e.detail);
    if (!over) return;
    mark();
    if (over.state === "failed") say(over.kept, UNPLAYED[over.why]);
  });
  window.addEventListener("online", online);
}
