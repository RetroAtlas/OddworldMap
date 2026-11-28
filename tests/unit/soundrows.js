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

// the calls that hand the player no pitch, which is then the effect's own row's
const UNPITCHED = ["plain", "camera"];
// the routines a statement's call can be made through
export const ROUTINES = [...UNPITCHED, "pitched"];
// whether a statement is a row's call, in everything it says
export function fits(s, row, effects) {
  if (!row.owners.some((owner) => owner.split(": ")[0] === s.object)) return false;
  if (row.routine !== s.routine) return false;
  if (!oneOf(row.effect).includes(s.effect) || !says(row.volume, s.volume)) return false;
  const pitched = row.routine === "pitched";
  if (pitched ? !says(row.pitch, s.pitch) : !UNPITCHED.includes(row.routine)) return false;
  const own = effects[s.effect].pitch;
  if (!pitched && !isDeepStrictEqual(s.pitch, own[0] === own[1] ? own[0] : own)) return false;
  const dice = [...(s.before ?? []), s.volume, ...(pitched ? [s.pitch] : [])];
  const order = dice.filter(Array.isArray).map(roll);
  const orders = "dice" in row ? row.dice : [[]];
  return orders !== null && orders.some((taken) => isDeepStrictEqual(taken, order));
}
