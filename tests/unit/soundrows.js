// Whether a sound stated in the terms of a game's call is a row of the census of its calls for one.

import { isDeepStrictEqual } from "node:util";

// what a row has for an argument: a number, words, or the several it is one of
export const oneOf = (held) => (Array.isArray(held) ? held : [held]);
const roll = ([low, high]) => `roll(${low}, ${high})`;
const ROLL = /^roll\(-?\d+, -?\d+\)$/;
// a statement's number or roll is among them; one left to the brain is neither
const says = (held, s) =>
  s === undefined
    ? oneOf(held).some((v) => typeof v === "string" && !ROLL.test(v))
    : oneOf(held).includes(Array.isArray(s) ? roll(s) : s);

// arithmetic as the census writes it, worked at a byte, and NaN for what it writes otherwise
const TERM = /^(byte|-?\d+|0x[0-9a-f]+|([su])(8|16)\(|\()\s*/;
const OPERATOR = /^(>>>|>>|<<|[-+&|^*])\s*/;
const APPLY = {
  "+": (a, b) => a + b,
  "-": (a, b) => a - b,
  "&": (a, b) => a & b,
  "|": (a, b) => a | b,
  "^": (a, b) => a ^ b,
  "*": (a, b) => Math.imul(a, b),
  "<<": (a, b) => a << b,
  ">>": (a, b) => a >> b,
  ">>>": (a, b) => a >>> b,
};
function worked(text, byte) {
  let at = 0;
  const take = (pattern) => {
    const found = text.slice(at).match(pattern);
    if (found) at += found[0].length;
    return found;
  };
  function term() {
    const found = take(TERM);
    if (!found) return NaN;
    if (found[1] === "byte") return byte;
    if (found[2]) {
      const v = term();
      if (!take(/^\)\s*/)) return NaN;
      const bits = Number(found[3]);
      const low = v & ((1 << bits) - 1);
      return found[2] === "s" && low >> (bits - 1) ? low - (1 << bits) : low;
    }
    if (found[1] !== "(") return Number(found[1]);
    const a = term();
    const op = take(OPERATOR);
    const b = term();
    return op && take(/^\)\s*/) ? APPLY[op[1]](a, b) : NaN;
  }
  const v = term();
  return at === text.length ? v : NaN;
}

// a pitch picked by a byte: the row's words at each byte name the values in turn
const picks = (held, s) =>
  Array.isArray(s?.of) &&
  oneOf(held).some(
    (v) =>
      typeof v === "string" &&
      v.includes("byte") &&
      Array.from({ length: 256 }, (_, b) => worked(v, b) === s.of[b % s.of.length]).every(Boolean),
  );

// whether a statement's number, roll or pick is one value a row lists
export const plays = (held, s) => s !== undefined && (says(held, s) || picks(held, s));

// the calls that hand the player no pitch, which is then the effect's own row's
const UNPITCHED = ["plain", "camera", "sided"];
// the routines a brain's statement can be made through
export const ROUTINES = ["plain", "camera", "pitched"];
// whether a statement is a row's call in everything it says, a number the row's own or as made; a
// row whose dice the census cannot tell holds none, or where `untold` one that takes no dice
export function fits(s, row, effects, untold = false) {
  if (!row.owners.some((owner) => owner.split(": ")[0] === s.object)) return false;
  if (row.routine !== s.routine || !oneOf(row.effect).includes(s.effect)) return false;
  const has = (what) =>
    says(row[what], s[what]) ||
    (row.constructed?.[what] !== undefined && says(row.constructed[what], s[what]));
  const sided = row.routine === "sided";
  if (sided ? !has("left") || !has("right") : !has("volume")) return false;
  const pitched = row.routine === "pitched";
  if (pitched ? !has("pitch") && !picks(row.pitch, s.pitch) : !UNPITCHED.includes(row.routine))
    return false;
  const own = effects[s.effect].pitch;
  if (!pitched && !isDeepStrictEqual(s.pitch, own[0] === own[1] ? own[0] : own)) return false;
  const dice = [
    ...(s.before ?? []),
    ...(sided ? [] : [s.volume]),
    ...(s.picked ? ["byte"] : []),
    ...(pitched ? [s.pitch] : []),
  ];
  const order = dice.flatMap((d) =>
    Array.isArray(d) ? [roll(d)] : d === "byte" || d?.of ? ["byte"] : [],
  );
  const orders = "dice" in row ? row.dice : [[]];
  if (orders === null) return untold && !order.length;
  return orders.some((taken) => isDeepStrictEqual(taken, order));
}
