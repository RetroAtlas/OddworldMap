// The list of a type's sounds as a card offers them, grouped as the catalogue groups them: a toggle a
// sound that plays and stops it, and a line where none can play. The player is reached by window events.

import { loadBank, loadSounds, soundsHeld, soundsOutdated } from "../data/data.js";
import { pristineLevels } from "../data/edits.js";
import { getSettings } from "../data/settings.js";
import {
  KEEP,
  LOADING,
  STORE,
  UNPLAYED,
  cardList,
  cardSounds,
  cardsOf,
  entriesFor,
  offerBanks,
  standsOf,
  unlisted,
  voiceOf,
} from "../model/soundcards.js";
import { pressList, ready } from "../ui/audio.js";

const landed = new Map(); // a list's files once they are in, by its game, type and place, so it stands at once
const stalled = new Map(); // each list whose files failed with no connection, to its asking of them again
let presses = null;
let named = 0; // the lists made, each naming its headings and notes, which its buttons point at

// a button as the request in hand leaves it: pressed, its glyph a stop, or not
function shown(button) {
  const on = button.dataset.sound === presses?.held()?.key;
  button.setAttribute("aria-pressed", String(on));
  button.firstChild.textContent = on ? "\u25A0" : "\u25B6";
}

const mark = () => document.querySelectorAll(".sl-play").forEach(shown);

// an offline line, with how to keep sounds, or all of a game's where the device keeps some
const unkept = (line) => `${line} ${getSettings().cacheMap ? STORE : KEEP}`;

// a failure's line, or the map's having been updated where a file came of another format
const failing = (game, line) => (soundsOutdated(game) ? UNPLAYED.updated : line);

function say(list, line) {
  const why = list?.querySelector(".sl-why");
  if (why) why.textContent = line;
}

function press(button, request) {
  const list = button.closest(".sl-list");
  say(list, "");
  if (!request.bank) return fetched(button, request);
  const asked = presses.press(button.dataset.sound, request, list);
  mark();
  if (asked === "unheard") say(list, UNPLAYED.mute);
}

// a sound whose bank's file did not come with its list, asked for again at a press and played once in
function fetched(button, request) {
  ready();
  loadBank(request.sounds, request.named).then((file) => {
    if (!file) {
      const why = navigator.onLine === false ? unkept(UNPLAYED.offline) : UNPLAYED.unfiled;
      return say(button.closest(".sl-list"), failing(request.sounds.game, why));
    }
    request.bank = file;
    button.closest(".sl-sound")?.querySelector(".sl-unfiled")?.remove();
    press(button, request);
  });
}

// whatever the lists have sounding or on its way, let go
export function hushSounds() {
  presses?.stop();
  mark();
}

// whatever a part of the page has sounding or on its way, let go
export function hushIn(part) {
  if (part.querySelector('.sl-play[aria-pressed="true"]')) hushSounds();
}

function noted(text, id) {
  const note = document.createElement("span");
  note.className = "sl-note";
  note.id = id("note");
  note.textContent = text;
  return note;
}

// where a sound's button stands before its notes as marks, each saying its note where it is pointed at
function marked({ marks, notes }) {
  const made = document.createElement("span");
  made.className = "sl-marked";
  for (const [at, mark] of marks.entries()) {
    const one = document.createElement("span");
    one.className = "sl-mark";
    one.setAttribute("aria-hidden", "true");
    one.dataset.tip = notes[at];
    one.textContent = mark;
    made.append(one);
  }
  return made;
}

function button({ key, label, named, as, title }, request, described) {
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
    level.textContent = ` · ${as}`;
    made.append(level);
  }
  if (named) made.setAttribute("aria-label", named);
  made.setAttribute("aria-describedby", described.join(" "));
  shown(made);
  made.onclick = () => press(made, request);
  return made;
}

// where a sound's other recordings stand beside it, each by its level's name after one lead-in
function others() {
  const made = document.createElement("span");
  made.className = "sl-also";
  const lead = document.createElement("span");
  lead.className = "sl-lead";
  lead.setAttribute("aria-hidden", "true");
  lead.textContent = "also in";
  const takes = document.createElement("span");
  takes.className = "sl-takes";
  made.append(lead, takes);
  return made;
}

// a group's heading over its sounds, a silence they share under it, each sound's notes beside it and
// a button for each other recording of it, each press asking of the index and the file of the bank
// its sound is voiced in, a sound with no
// note described by the list's quiet element
function build(groups, sounds, held, quiet, id) {
  return groups.map(({ name, note, sounds: listed }) => {
    const group = document.createElement("div");
    group.className = "sl-group";
    group.setAttribute("role", "group");
    const head = document.createElement("div");
    head.className = "sl-ghead";
    head.id = id("group");
    head.textContent = name;
    group.setAttribute("aria-labelledby", head.id);
    group.append(head);
    const shared = note && noted(note, id);
    if (shared) group.append(shared);
    for (const sound of listed) {
      const row = document.createElement("div");
      row.className = "sl-sound";
      row.dataset.entry = sound.entry;
      const own = sound.notes.length ? noted(sound.notes.join(" · "), id) : null;
      const marks = sound.marks.length ? marked(sound) : null;
      if (marks) own.classList.add("sl-said");
      const ones = sound.request ? [sound, ...sound.also] : [];
      // offline, the list says once what the device keeps none of
      const unfiled =
        ones.every((one) => held.has(one.request.bank)) || navigator.onLine === false
          ? null
          : noted(failing(sounds.game, UNPLAYED.unfiled), id);
      unfiled?.classList.add("sl-unfiled");
      const also = ones.length > 1 ? others() : null;
      for (const [at, one] of ones.entries()) {
        const banked = one.request.bank;
        const described = [own, held.has(banked) ? null : unfiled, shared].filter(Boolean);
        const request = { sounds, ...one.request, named: banked, bank: held.get(banked) };
        const by = described.length ? described.map((n) => n.id) : [quiet];
        const made = button(one, request, by);
        made.classList.toggle("sl-take", at > 0);
        if (at) also.lastChild.append(made);
        else if (marks) marks.prepend(made);
        else row.append(made);
      }
      if (marks) row.append(marks);
      if (also) row.append(also);
      if (!sound.request) {
        const unplayed = document.createElement("span");
        unplayed.className = "sl-unplayed";
        unplayed.textContent = sound.label;
        row.append(unplayed);
      }
      if (own) row.append(own);
      if (unfiled) row.append(unfiled);
      group.append(row);
    }
    return group;
  });
}

// what a list offers of each maker and the banks' files that came, or null where the index failed
async function listed(G, makers, lvl, path, record) {
  const sounds = await loadSounds(G.id);
  if (!sounds) return null;
  const offers = makers.map((maker) =>
    cardSounds(
      entriesFor(G.id, maker, makers[0]),
      sounds,
      pristineLevels(G),
      maker,
      lvl,
      path,
      standsOf(G.id, maker),
      record,
    ),
  );
  const named = offerBanks(offers.flat());
  const files = await Promise.all(named.map((bank) => loadBank(sounds, bank)));
  const held = new Map(named.flatMap((bank, n) => (files[n] ? [[bank, files[n]]] : [])));
  return { sounds, offers, held, whole: held.size === named.length };
}

// the sounds of makers as a card offers them from a place or none, in the voice of the record it is
// opened from or none, filled once their files are in
export function soundList(
  G,
  makers,
  lvl,
  path,
  { host = "card", filled = null, record = null } = {},
) {
  const list = document.createElement("div");
  list.className = "sl-list";
  list.dataset.game = G.id;
  const why = document.createElement("div");
  why.className = "sl-why";
  why.setAttribute("role", "status");
  // what a button with no note is described by, so its title is its hover's alone
  const quiet = document.createElement("span");
  // a list's ids its own, whatever order the lists beside it fill in
  const at = ++named;
  let given = 0;
  const id = (kind) => `sl-${at}-${kind}-${++given}`;
  quiet.id = `sl-${at}-quiet`;
  quiet.hidden = true;
  list.append(why, quiet);
  const key = `${G.id} ${makers.join(",")} ${lvl?.short} ${path?.id} ${voiceOf(G.id, makers, record)}`;
  list.dataset.key = `${key} ${G.release?.name ?? ""}`;
  const fill = ({ sounds, offers, held }) => {
    why.textContent = "";
    for (const group of list.querySelectorAll(".sl-group")) group.remove();
    const lists = makers.flatMap((maker, n) => cardList(G.id, maker, offers[n], host));
    why.before(...build(lists, sounds, held, quiet.id, id));
    filled?.(list);
  };
  // offline, asked for again once the connection is back
  const wait = (line) => {
    why.textContent = unkept(line);
    for (const other of stalled.keys()) if (!other.isConnected) stalled.delete(other);
    stalled.set(list, () => ask(true));
  };
  // an asking begun offline that fails with the connection back is asked again
  const ask = (began = navigator.onLine === false) =>
    listed(G, makers, lvl, path, record).then((got) => {
      const offline = navigator.onLine === false;
      if (got) {
        if (got.whole) keep(key, got);
        fill(got);
        if (!got.whole && offline) wait(UNPLAYED.unheld);
      } else if (soundsOutdated(G.id)) why.textContent = UNPLAYED.updated;
      else if (offline) wait(UNPLAYED.away);
      else if (began) ask();
      else why.textContent = unlisted(host);
    });
  if (G.release) why.textContent = UNPLAYED.released;
  else if (typeof AudioContext !== "function") why.textContent = UNPLAYED.mute;
  else if (landed.get(key)?.sounds === soundsHeld(G.id)) fill(landed.get(key));
  else {
    why.textContent = LOADING;
    ask();
  }
  return list;
}

// the lists a part shows, by what each lists, so its rebuild puts each back as it stood
export const shownLists = (part) =>
  new Map([...part.querySelectorAll(".sl-list")].map((list) => [list.dataset.key, list]));

export function putBack(part, lists) {
  for (const fresh of part.querySelectorAll(".sl-list")) {
    const kept = lists.get(fresh.dataset.key);
    if (kept && kept !== fresh) fresh.replaceWith(kept);
  }
}

// one sound of a maker's as a card lists it from a place, by the index, voiced alone
const listingOf = (G, maker, entry, sounds, lvl, path) =>
  cardList(
    G.id,
    maker,
    cardSounds(
      cardsOf(G.id, maker).filter(({ id }) => `${maker} ${id}` === entry),
      sounds,
      pristineLevels(G),
      maker,
      lvl,
      path,
      standsOf(G.id, maker),
    ),
  )
    .flatMap((group) => group.sounds)
    .find((sound) => sound.entry === entry);

// what keeps a sound from being named where its game's index did not come
const listless = (G) =>
  soundsOutdated(G.id)
    ? UNPLAYED.updated
    : navigator.onLine === false
      ? unkept(UNPLAYED.unheld)
      : unlisted("search");

// one sound's press as search offers it beside its hit: a glyph named for the level it plays as in
// from where its game stands, `at` giving that place, resolved again as it is pressed, or the note of
// a sound no level's sounds hold; what keeps it from playing is said on the line `holder` holds
export function soundPress(G, maker, entry, at, holder) {
  const press = document.createElement("span");
  press.className = "sl-press";
  const made = document.createElement("button");
  made.type = "button";
  made.className = "sl-play";
  const glyph = document.createElement("span");
  glyph.className = "sl-glyph";
  glyph.setAttribute("aria-hidden", "true");
  made.append(glyph);
  // the sound from where its game stands now, the button named for it
  const now = (sounds) => {
    const sound = listingOf(G, maker, entry, sounds, ...at());
    if (!sound.request) {
      const note = document.createElement("span");
      note.className = "sl-note";
      note.textContent = sound.notes.join(" · ");
      press.replaceChildren(note);
      return null;
    }
    made.dataset.sound = sound.key;
    const play = sound.as ? `Play as in ${sound.as}` : "Play";
    made.title = [play, sound.title, sound.voiced].filter(Boolean).join(" · ");
    made.setAttribute("aria-label", sound.as ? `${sound.label}, as in ${sound.as}` : sound.label);
    shown(made);
    if (made.parentNode !== press) press.replaceChildren(made);
    return sound;
  };
  const named = () =>
    loadSounds(G.id).then((sounds) => (sounds ? now(sounds) : say(holder, listless(G))));
  made.onclick = async () => {
    ready();
    say(holder, "");
    // in hand while its files come, so a second press lets it go and another's takes its place
    const mine = presses.wait(made.dataset.sound, holder);
    mark();
    if (!mine) return;
    const sounds = await loadSounds(G.id);
    const sound = sounds && now(sounds);
    const bank = sound ? await loadBank(sounds, sound.request.bank) : null;
    if (presses.held() !== mine) return;
    if (!bank) {
      hushSounds();
      if (!sounds) return say(holder, listless(G));
      if (!sound) return;
      const why = navigator.onLine === false ? unkept(UNPLAYED.offline) : UNPLAYED.unfiled;
      return say(holder, failing(G.id, why));
    }
    const request = { sounds, ...sound.request, named: sound.request.bank, bank };
    const asked = presses.press(sound.key, request, holder);
    mark();
    if (asked === "unheard") say(holder, UNPLAYED.mute);
  };
  return { press, named };
}

// a press a part holds that none of its buttons is the press of any more, let go
export function hushStray(part) {
  const held = presses?.held();
  if (held?.kept !== part) return;
  for (const made of part.querySelectorAll(".sl-play")) if (made.dataset.sound === held.key) return;
  hushSounds();
}

// a list's files kept for its place, and those kept by an index no longer its game's let go
function keep(key, got) {
  for (const [other, kept] of landed)
    if (kept.sounds !== soundsHeld(kept.sounds.game)) landed.delete(other);
  landed.set(key, got);
}

// the connection back: each list still shown that could not list is asked for again, and a press's
// line cleared
function online() {
  const was = [...stalled];
  stalled.clear();
  for (const [list, ask] of was) if (list.isConnected) ask();
  for (const why of document.querySelectorAll(".sl-why"))
    if (why.textContent.startsWith(UNPLAYED.offline)) why.textContent = "";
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
    if (over.state !== "failed") return;
    const { kept, why } = over;
    // a why with no line is a table of an older page's beside this list
    const line =
      why === "offline" ? unkept(UNPLAYED.offline) : (UNPLAYED[why] ?? UNPLAYED.unloaded);
    say(kept, why === "offline" || why === "unloaded" ? failing(kept?.dataset.game, line) : line);
  });
  window.addEventListener("online", online);
}
