// Records no level places, made of those the levels do: what an edit can set of an object, for the
// tests that hold a rule, a brain or a statement to its object's code and not to what is placed.

import { valueMap } from "../../public/js/model/fields.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { data, sheets } from "./spriterecords.js";

// a path set on the other plane: every object's scale turned, and every line's plane with it
export const turned = (path) => ({
  ...path,
  lines: path.lines.map(([x1, y1, x2, y2, type]) => [x1, y1, x2, y2, type < 8 ? type ^ 4 : type]),
  tlvs: path.tlvs.map((t) =>
    [0, 1].includes(t.fields?.scale)
      ? { ...t, fields: { ...t.fields, scale: 1 - t.fields.scale } }
      : t,
  ),
});

// every placed path of a game, and each again on the other plane
export const everyPath = (g) =>
  data[g].levels.flatMap((lvl) =>
    lvl.paths.flatMap((path) => [
      { lvl, path, turned: false },
      { lvl, path: turned(path), turned: true },
    ]),
  );

// each record of each object of a path, with the object it is drawn of
export const recordsOf = (g, lvl, path) =>
  path.tlvs.flatMap((t) => spriteDraws(data[g], lvl, path, t, sheets[g]).map((r) => ({ t, r })));

// an object with one field set another way: each value its game labels for the field, and the
// always-on id for a field that names a switch
export function reshaped(g, t) {
  const out = [];
  for (const [field, held] of Object.entries(t.fields ?? {})) {
    const values = new Set(Object.keys(valueMap(g, t.name, field) ?? {}).map(Number));
    if (field.includes("switch")) values.add(1);
    values.delete(held);
    for (const value of values) out.push({ ...t, fields: { ...t.fields, [field]: value } });
  }
  return out;
}

// a path with one of its objects in another's place
export const swapped = (path, t, other) => ({
  ...path,
  tlvs: path.tlvs.map((o) => (o === t ? other : o)),
});

// a game's sprites with a path's own links and Abe's start under another level's name, for the path's
// objects drawn as that level draws their types
export function under(g, lvl, path, as) {
  const set = sheets[g];
  const named = (held) => ({
    ...held,
    [as.short]: { ...held?.[as.short], [path.id]: held?.[lvl.short]?.[path.id] },
  });
  return as === lvl ? set : { ...set, links: named(set.links), abe: named(set.abe) };
}

// the levels of a game that draw a type another way than a level does, one for each way: by the
// art, the colour and the layer the type's first placed object is drawn in under each level's name
const LOOKS = { AO: new Map(), AE: new Map() };
export function drawnApart(g, lvl, t) {
  let looks = LOOKS[g].get(t.name);
  if (!looks) {
    const look = (as) =>
      JSON.stringify(
        spriteDraws(
          data[g],
          as,
          lvl.paths.find((p) => p.tlvs.includes(t)),
          t,
          sheets[g],
        ).map((r) => [r.anim, r.rgb, r.layer, r.blend, r.semi]),
      );
    looks = new Map(data[g].levels.map((as) => [as, look(as)]));
    LOOKS[g].set(t.name, looks);
  }
  const seen = new Set([looks.get(lvl)]);
  return data[g].levels.filter((as) => !seen.has(looks.get(as)) && seen.add(looks.get(as)));
}

// the animations only a made-up record draws: no placed record's rule or brain reaches them
export const EDIT_REACHED = {
  AO: new Set([
    "AO_FallingRock_Waiting", // a rock whose switch is set to the always-on id
    "Explosion_Rock", // the debris of such a rock
    "FallingMeat_Falling", // a slab of meat set on the always-on id
    "Mudokon_LeverUse", // a ring Mudokon set to act without its password
    "Slig_ReloadGun", // a slig set to stand facing a wall, past its reload timer
    "Slig_ReloadGun@StockYardsSlig",
    "Swinging_Ball_Fast", // a swinging ball set to another speed
    "Swinging_Ball_Slow",
  ]),
  AE: new Set([
    "CrawlingSlig_Idle", // a crawling slig whose state is set awake
    "Mudokon_Idle@BlindMud", // a blind Mudokon set to stand
    "Scrab_JumpAndRunToFall", // a scrab whose scale leaves it no floor
    "Tortured_Mudokon_Released", // a tortured Mudokon whose release switch is the always-on id
    "Tortured_Mudokon_Zap", // one whose kill switch is
  ]),
};
