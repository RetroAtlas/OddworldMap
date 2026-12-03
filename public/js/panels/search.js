// Global TLV search: scope bar, grouped results, keyboard navigation.

import { esc, extrasText } from "../model/util.js";
import { fieldEntries } from "../model/fields.js";
import { objectMessages } from "../model/messages.js";
import { parseQuery, queryTerms, matchesQuery, rankFor } from "../ui/searchquery.js";
import { matchPlaces } from "../data/placesearch.js";
import { soundHits } from "../data/soundsearch.js";
import { GAME_IDS, loadGame, loadSoundCards, pendingGames, releaseGames } from "../data/data.js";
import { searchClear, searchInput, searchResults, scopeBar, typingIn } from "../ui/dom.js";
import { CLOSE_SVG } from "../ui/icons.js";
import { pathVisible } from "../data/pathvisible.js";
import { state } from "../data/state.js";
import { fieldPrefsFor, getSettings } from "../data/settings.js";
import { addGame, jumpToPlace, jumpToTlv } from "../navigation/navigate.js";
import { pathIn } from "../model/model.js";
import { isAdded, isEdited } from "../data/edits.js";
import { releaseNote } from "../data/release.js";
import { ADDED_NOTE, EDITED_NOTE } from "../config.js";
import { LOADING, soundCardsIn, unlisted } from "../model/soundcards.js";
import { hushStray, soundPress } from "./soundlist.js";

const HIT_CAP = 1500,
  GROUP_MAX = 8;
let searchTimer = null;
let cataloguing = false; // a query waiting on the sounds' catalogue to land
let waiting = null; // the sound's hit a click waits on its game's dataset to open, with what it says
const naming = new Set(); // each sound's press of the results, to be named again from a new place
let searchScope = "all"; // all | game | level | path (relative to the current selection)

// one cache per representation and dataset: the blob varies only with the raw
// flag and with the release whose words a sign reads (an object a release leaves
// alone stands in both), so WeakMap keys need no invalidation as datasets come and go
const searchTextCache = { raw: new WeakMap(), pretty: new WeakMap() };

// search matches the full field set regardless of the user's display prefs, so
// any field is findable even when it isn't shown by default. The game keys each
// value transform by the field's per-game type; raw follows the display setting
// so a query matches whichever representation the user sees (raw ints or words).
// A sign's own words join the blob, so a remembered slogan finds the board.
function tlvSearchText(t, G, P, raw) {
  const byData = raw ? searchTextCache.raw : searchTextCache.pretty;
  let cache = byData.get(G);
  if (!cache) byData.set(G, (cache = new WeakMap()));
  let s = cache.get(t);
  if (s === undefined) {
    const game = G.id;
    const says = (objectMessages(G, t, P) ?? []).map((m) => m.text).join(" ");
    s = (t.name + " " + extrasText(t, " ", { mode: "all", game, raw }) + " " + says).toLowerCase();
    cache.set(t, s);
  }
  return s;
}

function scopeAccepts(h) {
  if (searchScope === "game") return h.G === state.data;
  if (searchScope === "level") return h.G === state.data && h.L === state.lvl;
  if (searchScope === "path") return h.G === state.data && h.L === state.lvl && h.P === state.path;
  return true;
}

function placeInScope(c) {
  if (searchScope === "game") return c.G === state.data;
  if (searchScope === "level") return c.G === state.data && c.lv === state.lvl.short;
  return searchScope !== "path"; // the one place in path scope is where you stand
}

function scopeLabel() {
  return {
    all: "everywhere",
    game: state.data.id,
    level: `${state.data.id} · ${state.lvl.short}`,
    path: `${state.data.id} · ${state.lvl.short} P${state.path.id}`,
  }[searchScope];
}

function updateScopeBar() {
  if (!state.data || !state.lvl || !state.path) return;
  const held = [...scopeBar.children].indexOf(document.activeElement); // the rebuild drops the focus
  scopeBar.innerHTML = "";
  for (const [key, label] of [
    ["all", "All"],
    ["game", state.data.id],
    ["level", state.lvl.short],
    ["path", "P" + state.path.id],
  ]) {
    const b = document.createElement("button");
    b.textContent = label;
    if (searchScope === key) b.classList.add("on");
    b.onclick = () => {
      searchScope = key;
      updateScopeBar();
      runSearch(searchInput.value);
    };
    scopeBar.appendChild(b);
  }
  if (held >= 0) scopeBar.children[held].focus();
}

// mark every occurrence of every term, merging overlaps, escaping each segment
function highlight(text, terms) {
  const lower = text.toLowerCase();
  const ranges = [];
  for (const term of terms) {
    if (!term) continue; // indexOf("") would never advance
    for (let i = lower.indexOf(term); i >= 0; i = lower.indexOf(term, i + term.length))
      ranges.push([i, i + term.length]);
  }
  if (!ranges.length) return esc(text);
  ranges.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const [s, e] of ranges) {
    const last = merged[merged.length - 1];
    if (last && s <= last[1]) last[1] = Math.max(last[1], e);
    else merged.push([s, e]);
  }
  let out = "",
    pos = 0;
  for (const [s, e] of merged) {
    out += esc(text.slice(pos, s)) + "<mark>" + esc(text.slice(s, e)) + "</mark>";
    pos = e;
  }
  return out + esc(text.slice(pos));
}

function hitButton(h, terms) {
  const b = document.createElement("button");
  b.className = "rowbtn hit";
  let ex = extrasText(h.t, " ", fieldPrefsFor(h.G.id));
  // the index matches every field but the row shows only the visible ones; a
  // hit on a hidden field would look inexplicable, so append what matched
  const visible = `${h.t.name} ${ex}`.toLowerCase();
  const missing = terms.filter((term) => !visible.includes(term));
  if (missing.length) {
    const matched = fieldEntries(h.t, {
      mode: "all",
      game: h.G.id,
      raw: getSettings().showRawValues,
    })
      .map(([k, v]) => `${k}=${v}`)
      .filter((s) => missing.some((term) => s.toLowerCase().includes(term)));
    if (matched.length) ex += (ex ? " " : "") + matched.join(" ");
  }
  b.innerHTML =
    `<span class="loc">${h.L.short} P${h.P.id}</span> ${highlight(h.t.name, terms)}` +
    (isEdited(h.t)
      ? ` <span class="ex"><span class="edited">${esc(isAdded(h.t) ? ADDED_NOTE : EDITED_NOTE)}</span></span>`
      : "") +
    (state.show.release && releaseNote(h.G, h.t)
      ? ` <span class="ex"><span class="released">${esc(releaseNote(h.G, h.t))}</span></span>`
      : "") +
    (ex ? ` <span class="ex">${highlight(ex, terms)}</span>` : "");
  b.onclick = () => jumpToTlv(h.G, h.L, h.P, h.t);
  return b;
}

function placeButton(c, terms) {
  const b = document.createElement("button");
  b.className = "rowbtn hit";
  // the code answers whole terms only, so marking every term inside it would
  // claim a match the query never made
  const codeTerms = terms.filter((term) => c.tokens.includes(term));
  const ex = [c.pa != null && c.levelName, c.nickname, c.section].filter(Boolean).join(" · ");
  b.innerHTML =
    `<span class="loc">${c.G.id} · ${highlight(c.label, codeTerms)}</span>` +
    (c.name ? ` ${highlight(c.name, terms)}` : "") +
    (ex ? ` <span class="ex">${highlight(ex, terms)}</span>` : "");
  b.onclick = () => jumpToPlace(c.G, c.lv, c.pa, c.cam);
  return b;
}

// the types a dataset places, whose sounds' hits open their cards
const placedCache = new WeakMap();
function placedIn(G) {
  let types = placedCache.get(G);
  if (!types)
    placedCache.set(
      G,
      (types = new Set(G.levels.flatMap((L) => L.paths.flatMap((P) => P.tlvs.map((t) => t.name))))),
    );
  return types;
}

// a sound's hit opens its type's card of the game in hand at the sound, or else its game's library at
// its maker, once that game's dataset has landed; its press plays it from where its game stands
function soundRow(s, terms) {
  const row = document.createElement("div");
  row.className = "sh-sound";
  const b = document.createElement("button");
  b.className = "rowbtn hit";
  b.dataset.opens = `${s.game} ${s.entry}`;
  b.innerHTML =
    `<span class="loc">${s.game} · ${highlight(s.name, terms)}</span> ${highlight(s.label, terms)}` +
    ` <span class="ex">${highlight(s.group, terms)}</span>`;
  b.onclick = () => openHit(s, b);
  row.append(b);
  const G = s.game === state.data.id ? state.data : state.games.find((g) => g.id === s.game);
  if (G && !G.release && typeof AudioContext === "function") {
    const at = () => (G === state.data ? [state.lvl, state.path] : [null, null]);
    const { press, named } = soundPress(G, s.maker, s.entry, at, searchResults);
    naming.add(named);
    row.append(press);
  }
  return row;
}

// a sound's hit opened, or where its game's dataset is still coming, said to wait for it and opened
// once it lands
function openHit(s, b) {
  const G = state.games.find((g) => g.id === s.game);
  if (G) {
    waiting = null;
    const card = s.game === state.data.id && placedIn(state.data).has(s.maker);
    const detail = card
      ? { type: s.maker, sound: s.entry, opener: b }
      : { game: s.game, maker: s.maker, sound: s.entry, opener: b };
    return window.dispatchEvent(
      new CustomEvent(card ? "typecard-open" : "soundlibrary-open", { detail }),
    );
  }
  const hit = (waiting = {
    line: `${s.game} is still loading; this sound opens as soon as it lands.`,
  });
  soundLine(hit.line);
  releaseGames();
  loadGame(s.game).then((got) => {
    if (waiting !== hit) return;
    if (!got) {
      waiting = { line: `${s.game} did not load. Reload the page to try again.` };
      return soundLine(waiting.line);
    }
    waiting = null;
    soundLine("");
    addGame(got);
    openHit(s, b);
  });
}

// the Sounds group's one line, which a press's failure and a hit waiting on its game say
function soundLine(text) {
  const why = searchResults.querySelector(".sh-why");
  if (why) why.textContent = text;
}

// a group's heading over its first rows, the rest behind a button, `shown` called as they are brought
function renderGroup(label, rows, make, line = null, shown = null) {
  const head = document.createElement("div");
  head.className = "listhead shead";
  head.innerHTML = `<span>${label}</span><span>${rows.length}</span>`;
  searchResults.appendChild(head);
  if (line) searchResults.appendChild(line);
  rows.slice(0, GROUP_MAX).forEach((r) => searchResults.appendChild(make(r)));
  if (rows.length <= GROUP_MAX) return head;
  const rest = rows.slice(GROUP_MAX);
  const btn = document.createElement("button");
  btn.className = "showmore";
  btn.textContent = `show ${rest.length} more`;
  btn.onclick = () => {
    rest.forEach((r) => searchResults.insertBefore(make(r), btn));
    btn.remove();
    shown?.();
  };
  searchResults.appendChild(btn);
  return head;
}

function runSearch(q) {
  naming.clear();
  drawResults(q);
  renameSounds();
}

// the Sounds group's line, saying what a hit waiting on its game says while it waits
function groupLine(text = waiting?.line ?? "") {
  const why = document.createElement("div");
  why.className = "sl-why sh-why";
  why.setAttribute("role", "status");
  why.textContent = text;
  return why;
}

function drawResults(q) {
  searchResults.innerHTML = "";
  q = q.trim();
  if (q.length < 2) {
    searchScope = "all";
    updateScopeBar();
    return;
  }
  releaseGames();

  const orGroups = parseQuery(q);
  const terms = queryTerms(orGroups);
  const raw = getSettings().showRawValues;
  const hits = [];
  let hidden = 0; // matches on paths the demo setting keeps out of the map
  outer: for (const G of state.games)
    for (const L of G.levels)
      for (const P of L.paths) {
        const shown = pathVisible(P);
        for (const t of P.tlvs)
          if (matchesQuery(tlvSearchText(t, G, P, raw), orGroups)) {
            const h = { G, L, P, t };
            if (!scopeAccepts(h)) continue;
            if (!shown) {
              hidden++;
              continue;
            }
            hits.push(h);
            if (hits.length >= HIT_CAP) break outer;
          }
      }

  const places = [];
  for (const c of matchPlaces(state.games, orGroups, terms, state.data)) {
    if (!placeInScope(c)) continue;
    if (c.pa != null && !pathVisible(pathIn(c.G, c.lv, c.pa))) {
      hidden++;
      continue;
    }
    places.push(c);
  }

  // a query run before the catalogue lands is run again as it does, for the sounds it brings
  if (!soundCardsIn() && !cataloguing) {
    cataloguing = true;
    loadSoundCards().then((got) => {
      cataloguing = false;
      if (!got) soundLine(unlisted("search"));
      else if (state.path && searchInput.value.trim().length >= 2) runSearch(searchInput.value);
    });
  }
  const sounds = soundHits(
    searchScope === "all" ? GAME_IDS : [state.data.id],
    orGroups,
    terms,
    state.data.id,
  );

  // group by context: current path, then current level, then per game
  const groups = [];
  const byKey = {};
  const group = (key, label) =>
    byKey[key] || (byKey[key] = groups[groups.push({ label, hits: [] }) - 1]);
  if (state.path) group("p", `${state.data.id} · ${state.lvl.short} P${state.path.id}`);
  if (state.lvl) group("l", `${state.data.id} · ${state.lvl.short}`);
  for (const G of [state.data, ...state.games.filter((G) => G !== state.data)])
    group("g" + G.id, G.id);
  for (const h of hits) {
    if (h.G === state.data && h.L === state.lvl && h.P === state.path) group("p").hits.push(h);
    else if (h.G === state.data && h.L === state.lvl) group("l").hits.push(h);
    else group("g" + h.G.id).hits.push(h);
  }

  if (places.length) renderGroup("Places", places, (c) => placeButton(c, terms));

  for (const g of groups) {
    if (!g.hits.length) continue;
    g.hits.sort((a, b) => rankFor(a.t.name, terms) - rankFor(b.t.name, terms));
    renderGroup(g.label, g.hits, (h) => hitButton(h, terms));
  }

  const more = document.createElement("div");
  more.className = "more";
  const perGame = state.games
    .map((G) => `${G.id} ${hits.filter((h) => h.G === G).length}`)
    .join(" · ");
  // the Places and Sounds headings carry their own counts, so this one stays about objects,
  // and has to say so where places or sounds are the only thing on screen or sounds may yet come
  const none = places.length || sounds.length || !soundCardsIn() ? "no object hits" : "no hits";
  const summary = hits.length
    ? `${hits.length}${hits.length >= HIT_CAP ? "+" : ""} hit${hits.length === 1 ? "" : "s"}` +
      (searchScope === "all" ? ` — ${perGame}` : ` in ${scopeLabel()}`)
    : searchScope === "all"
      ? none
      : `${none} in ${scopeLabel()}`;
  // named only where a pending game is in scope: a scoped search is confined to
  // the game in hand, which has landed by definition
  const waiting = searchScope === "all" ? pendingGames() : [];
  // a hit the map won't take you to would look like a hit gone missing
  more.textContent =
    summary +
    (waiting.length ? ` — ${waiting.join(", ")} still loading` : "") +
    (hidden ? ` — ${hidden} hidden in demo paths` : "") +
    (searchScope === "all" ? "" : " — ");
  if (searchScope !== "all") {
    const widen = document.createElement("span");
    widen.className = "widen";
    widen.textContent = "search everywhere";
    widen.onclick = () => {
      searchScope = "all";
      updateScopeBar();
      runSearch(searchInput.value);
    };
    more.appendChild(widen);
  }
  searchResults.appendChild(more);

  if (sounds.length) {
    const row = (s) => soundRow(s, terms);
    const head = renderGroup("Sounds", sounds, row, groupLine(), renameSounds);
    // what stands over the sounds says that they are there, with a way down to them
    if (places.length || hits.length) {
      const jump = document.createElement("button");
      jump.className = "showmore";
      jump.textContent = `${sounds.length} sound${sounds.length === 1 ? "" : "s"} below`;
      jump.onclick = () => {
        head.scrollIntoView({ block: "start" });
        searchResults.querySelector(".sh-sound .hit").focus({ preventScroll: true });
      };
      searchResults.prepend(jump);
    }
  } else if (!soundCardsIn()) searchResults.appendChild(groupLine(LOADING));
}

// keyboard: "/" focuses search, Esc clears, arrows walk results, Enter jumps
let activeHit = -1;
function visibleHits() {
  return [...searchResults.querySelectorAll(".hit")];
}
function setActiveHit(i) {
  const hits = visibleHits();
  hits.forEach((b) => b.classList.remove("active"));
  activeHit = Math.max(-1, Math.min(i, hits.length - 1));
  if (activeHit >= 0) {
    hits[activeHit].classList.add("active");
    hits[activeHit].scrollIntoView({ block: "nearest" });
  }
}
function clearSearch() {
  searchInput.value = "";
  searchClear.hidden = true;
  runSearch("");
  setActiveHit(-1);
}

function onKey(e) {
  if (e.key === "/" && !typingIn(e.target)) {
    e.preventDefault();
    window.dispatchEvent(new CustomEvent("menu-toggle", { detail: { open: true } }));
    searchInput.focus();
    searchInput.select();
    return;
  }
  if (document.activeElement !== searchInput) return;
  if (e.key === "Escape") {
    clearSearch();
    searchInput.blur();
  } else if (e.key === "ArrowDown") {
    e.preventDefault();
    setActiveHit(activeHit + 1);
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    setActiveHit(activeHit - 1);
  } else if (e.key === "Enter") {
    // the hit opens what holds the keyboard next, which the key's own press is not to reach
    e.preventDefault();
    const hits = visibleHits();
    (hits[activeHit] || hits[0])?.click();
  } else {
    activeHit = -1;
  }
}

// each sound's press of the results named from where its game stands, for rows just drawn, a new place
// or a connection come back, and a press none of them is the press of any more let go
function renameSounds() {
  Promise.all([...naming].map((named) => named())).then(() => hushStray(searchResults));
}

export function initSearch() {
  window.addEventListener("selection-changed", () => {
    updateScopeBar();
    renameSounds();
  });
  window.addEventListener("online", () => {
    if (!waiting) soundLine("");
    renameSounds();
  });

  searchInput.addEventListener("input", () => {
    searchClear.hidden = !searchInput.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => runSearch(searchInput.value), 160);
  });

  // a dataset landing behind the boot one brings hits of its own, which the
  // summary has been promising were still coming. The boot game is announced
  // before anything is selected, and runSearch groups its hits around a selection
  window.addEventListener("games-changed", () => {
    if (state.path && searchInput.value.trim().length >= 2) runSearch(searchInput.value);
  });
  // the mark turned on or off adds or takes away the release's words on a hit
  window.addEventListener("show-changed", (e) => {
    if (e.detail.key === "release" && state.path && searchInput.value.trim().length >= 2)
      runSearch(searchInput.value);
  });
  // an edit stands a path as new objects, whose text the index has yet to read
  window.addEventListener("data-changed", () => {
    if (state.path && searchInput.value.trim().length >= 2) runSearch(searchInput.value);
  });

  // field-display settings change what result rows show or how values render (raw
  // vs prettified, the show-more mode, per-type picks), and the demo setting which
  // paths are searched at all; re-render an active search
  window.addEventListener("settings-changed", (e) => {
    const key = e.detail?.key;
    if (
      (key === "rawValues" ||
        key === "fieldPrefs" ||
        key === "fieldPicks" ||
        key === "demoPaths") &&
      searchInput.value.trim().length >= 2
    )
      runSearch(searchInput.value);
  });

  searchClear.innerHTML = CLOSE_SVG;
  searchClear.onclick = () => {
    clearSearch();
    searchInput.focus();
  };

  window.addEventListener("keydown", onKey);
}
