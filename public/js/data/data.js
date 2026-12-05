// The site's JSON payloads and when each is fetched: first paint waits on the
// game the link names, and the other is let go behind the first view.
// No DOM, so it stays importable in bare Node.

import { RELEASE_CODE } from "../config.js";
import { parseHash } from "../model/model.js";
import { applyStoredEdits, hasStoredEdits, reportUnapplied, setLevelShort } from "./edits.js";
import { armFieldData } from "../model/fields.js";
import { setSoundCards } from "../model/soundcards.js";
import { materializeRelease } from "./release.js";

// the games in canonical order; the first is what a visit boots on when
// nothing names one
export const GAME_FILES = { AO: "map_data_ao.json", AE: "map_data_ae.json" };
export const GAME_IDS = Object.keys(GAME_FILES);
export const knownGame = (id) => Object.hasOwn(GAME_FILES, id);
// the games whose sound the page plays, each by its index
export const SOUND_FILES = { AO: "sounds_ao.json", AE: "sounds_ae.json" };

export async function loadJson(file, init) {
  try {
    // no-cache revalidates (ETag/304) so rebuilds still show up immediately,
    // but an unchanged file is not re-downloaded
    const r = await fetch(file, { cache: "no-cache", ...init });
    if (r.ok) return await r.json();
  } catch {
    /* tolerate a missing file */
  }
  return null;
}

// the catalogue of the sounds each type's card offers, asked for as a card first needs it rather
// than on the first view's way: once a visit, a fetch that brought none forgotten so the next asks
// again
let soundCards = null;
export function loadSoundCards() {
  soundCards ??= loadJson("soundcards.json").then((raw) => {
    if (raw) setSoundCards(raw);
    else soundCards = null;
    return !!raw;
  });
  return soundCards;
}

// read from the hash text alone: a parse costs nothing, and the answer is needed
// before there is any geometry to resolve the rest of the link against
export function bootGame(hash, stored) {
  for (const h of [hash, stored]) {
    const id = h ? parseHash(h)?.game : null;
    if (id && knownGame(id)) return id;
  }
  return GAME_IDS[0];
}

const started = new Map(),
  settled = new Set();

// one fetch per dataset however many callers ask, so a permalink into a game
// still in flight awaits that fetch rather than starting a second
export function loadGame(id) {
  let p = started.get(id);
  if (!p)
    started.set(
      id,
      (p = loadJson(GAME_FILES[id])
        .then((d) => (d && d.levels && d.levels.length ? d : null))
        .then(withStoredEdits)
        .finally(() => settled.add(id))),
    );
  return p;
}

// the releases the site carries beside each game's base, fetched once, a failed
// fetch forgotten so the next ask retries
let releaseIndex = null;
export function loadReleaseIndex() {
  releaseIndex ??= loadJson("releases.json").then((d) => {
    if (!d) releaseIndex = null;
    return d;
  });
  return releaseIndex;
}

// a release's dataset, stood up over the base as it shipped: one per game and
// release however many callers ask, a failed one forgotten so the next ask
// retries. The level map a changed object's destinations derive through rides
// the editor sidecar, fetched only for an overlay that changes objects
const releases = new Map();
export function loadRelease(id, code) {
  if (!knownGame(id) || !RELEASE_CODE.test(code)) return Promise.resolve(null);
  const key = `${id}:${code}`;
  let p = releases.get(key);
  if (!p) {
    p = Promise.all([loadGame(id), loadJson(`release_${id.toLowerCase()}_${code}.json`)])
      .then(async ([base, overlay]) => {
        if (!base || overlay?.game !== id || overlay.code !== code) return null;
        const objects = Object.values(overlay.paths ?? {}).some((e) => e.objects);
        const side = objects ? await loadEditorData(id) : null;
        if (objects && !side) return null;
        return materializeRelease(base, overlay, side?.level_short ?? {});
      })
      .then(withStoredEdits)
      .then((R) => {
        if (!R) releases.delete(key);
        return R;
      });
    releases.set(key, p);
  }
  return p;
}

// the deltas saved on this device apply before anything sees the dataset: every
// dataset passes through here, so none reaches the page un-applied. The level
// map they derive destinations through rides the editor sidecar, and the field
// tables they are validated against are awaited too, or a delta a rebuild
// un-labelled would slip through whenever the dataset outran the boot's own
// fetch of them. A table that did not load validates against nothing, so it
// refuses like a missing sidecar: nothing applies and the page is told
async function withStoredEdits(d) {
  const code = d?.release?.code ?? "";
  if (!d || !hasStoredEdits(d.id, code)) return d;
  const [side, fd] = await Promise.all([loadEditorData(d.id), loadFieldSidecars(d.id)]);
  if (side && fd.fieldTypes && fd.enumLabels) {
    setLevelShort(d.id, side.level_short);
    armFieldData(d.id, fd.fieldTypes, fd.enumLabels);
    applyStoredEdits(d);
  } else reportUnapplied(d.id, code);
  return d;
}

// the field-type and enum-label pair, one fetch per game shared between the
// boot's own use and the validation above
const fieldSidecars = new Map();
export function loadFieldSidecars(id) {
  let p = fieldSidecars.get(id);
  if (!p) {
    p = Promise.all([
      loadJson(`field_types_${id.toLowerCase()}.json`),
      loadJson(`enum_labels_${id.toLowerCase()}.json`),
    ]).then(([fieldTypes, enumLabels]) => ({ fieldTypes, enumLabels }));
    fieldSidecars.set(id, p);
  }
  return p;
}

// the games a visit is not looking at wait to be asked for until they are let
// go, by the first view standing complete or by whoever reaches for them
let letGo;
export const gamesReleased = new Promise((done) => (letGo = done));
export const releaseGames = () => letGo();

// the games that have neither landed nor been given up on
export const pendingGames = () => GAME_IDS.filter((id) => !settled.has(id));

// the editor data is a viewer surface nobody uses until they ask for it, so it
// is fetched on the first use rather than at boot; one fetch per game however
// many uses follow, and a fetch that came back with nothing is forgotten so the
// next ask is a real retry rather than the first failure repeating.
const editorData = new Map();
export function loadEditorData(id) {
  let p = editorData.get(id);
  if (!p) {
    p = loadJson(`relive_export_${id.toLowerCase()}.json`).then((d) => {
      if (!d) editorData.delete(id);
      return d;
    });
    editorData.set(id, p);
  }
  return p;
}

// the sprite sheets and their animation table are fetched on the first ask, one
// fetch per game, a failed one forgotten so the next ask retries
const spriteData = new Map();
export function loadSprites(id, low) {
  let p = spriteData.get(id);
  if (!p) {
    p = loadJson(`sprites_${id.toLowerCase()}.json`, low ? { priority: "low" } : null).then((d) => {
      if (
        !d?.anims ||
        !d.sheets ||
        typeof d.sheets !== "object" ||
        Array.isArray(d.sheets) ||
        !Array.isArray(d.shared)
      ) {
        spriteData.delete(id);
        return null;
      }
      return d;
    });
    spriteData.set(id, p);
  }
  return p;
}

// what the page takes for granted of a game's index of its sound and of a bank's file, which a file
// of another format refuses
export const SOUND_FORMAT = 5;
const whole = (part) => !!part && typeof part === "object" && !Array.isArray(part);

const outdated = new Set(); // the games a file of another format than the page's came for
function moved(d, game) {
  if (Number.isInteger(d?.format) && d.format !== SOUND_FORMAT && d.game === game)
    outdated.add(game);
}
export const soundsOutdated = (id) => outdated.has(id);

// a game's index of its sound, one fetch a game and none for a game without, a failed one forgotten
const soundData = new Map();
const soundHeld = new Map(); // a game's index as the last ask of it that brought one answered
export function loadSounds(id) {
  if (!Object.hasOwn(SOUND_FILES, id)) return Promise.resolve(null);
  let p = soundData.get(id);
  if (!p) {
    p = loadJson(SOUND_FILES[id]).then((d) => {
      const shaped =
        [d?.levels, d?.banks, d?.sounds, d?.unbuilt].every(whole) &&
        (d.around === undefined || whole(d.around));
      if (d?.format !== SOUND_FORMAT || d.game !== id || typeof d.volume !== "number" || !shaped) {
        moved(d, id);
        soundData.delete(id);
        return null;
      }
      soundHeld.set(id, d);
      return d;
    });
    soundData.set(id, p);
  }
  return p;
}

// a game's index as the last ask of it that brought one answered, or null before one has
export const soundsHeld = (id) => soundHeld.get(id) ?? null;

// an index asked for again where a file it names has gone missing, as after a deploy that renamed
// it under a page holding the index it had: once for each index, a re-ask that brought none
// forgotten, and the game's next ask answered with the new one
const reasked = new WeakMap();
export function refreshSounds(sounds) {
  let p = reasked.get(sounds);
  if (!p) {
    soundData.delete(sounds.game);
    p = loadSounds(sounds.game).then((fresh) => {
      if (!fresh) reasked.delete(sounds);
      return fresh;
    });
    reasked.set(sounds, p);
  }
  return p;
}

// a bank's file, one fetch a file, a failed one forgotten; a file is refused that is not of the
// game and the bank asked for, and one named for its bytes is never revalidated
const bankData = new Map();
function bankFile(game, bank, file) {
  let p = bankData.get(file);
  if (!p) {
    p = loadJson(file, { cache: "default" }).then((d) => {
      const shaped = Array.isArray(d?.tones) && whole(d?.keys);
      if (d?.format !== SOUND_FORMAT || d.game !== game || d.bank !== bank || !shaped) {
        moved(d, game);
        bankData.delete(file);
        return null;
      }
      return d;
    });
    bankData.set(file, p);
  }
  return p;
}

// the file of a bank an index names, none for a bank it names none for, and where the file has gone
// missing the one the index asked for again names instead
export function loadBank(sounds, bank) {
  const file = sounds.banks[bank];
  if (typeof file !== "string") return Promise.resolve(null);
  // offline a file that did not come is no sign of a newer index, so the one held is kept
  return bankFile(sounds.game, bank, file).then((held) =>
    held || globalThis.navigator?.onLine === false
      ? held
      : refreshSounds(sounds).then((fresh) => {
          const other = fresh?.banks[bank];
          return typeof other === "string" && other !== file
            ? bankFile(sounds.game, bank, other)
            : null;
        }),
  );
}

// a file's bytes, or null where it did not load; a file named for its bytes is never revalidated
export async function loadBytes(file) {
  try {
    const r = await fetch(file);
    if (r.ok) return new Uint8Array(await r.arrayBuffer());
  } catch {
    /* tolerate a missing file */
  }
  return null;
}
