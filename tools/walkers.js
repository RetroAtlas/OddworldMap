// Emits the patrolling walkers that stop covering ground and those that turn about where they stand,
// tools/data/walkers_{ao,ae}.json, a walker a line with the ground it covers and the times it turns
// about in each window of ticks. Deterministic over the brains and the shipped map data alone.
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { brainAt } from "../public/js/engine/motion.js";
import { armFieldData } from "../public/js/model/fields.js";
import { spriteDraws } from "../public/js/rules/sprites.js";

const DATA = new URL("data/", import.meta.url);
const WINDOWS = 10;
const TICKS = 2000;
const GROUND = 40; // in units, what a walker covers in its widest window at least
const TURNS = 50;

const pub = (f) => JSON.parse(readFileSync(new URL(`../public/${f}`, import.meta.url), "utf8"));

// the ground a walker covers and the times it turns about in each window, off its state at a tick
export function paced(stateAt, windows = WINDOWS, ticks = TICKS) {
  const ground = [];
  const turns = [];
  let faced = null;
  for (let w = 0; w < windows; w++) {
    let [low, high, turned] = [Infinity, -Infinity, 0];
    for (let tick = w * ticks + 1; tick <= (w + 1) * ticks; tick++) {
      const { ax, dx, x = ax + dx, flip } = stateAt(tick);
      low = Math.min(low, x);
      high = Math.max(high, x);
      if (faced !== null && flip !== faced) turned++;
      faced = flip;
    }
    ground.push(Math.round(high - low));
    turns.push(turned);
  }
  return { ground, turns };
}

// the list a walker is on, or none: `stopped` where the ground of a window is under a quarter of its
// widest, `turning` where it covers none in any and turns about more than so many times over them all
export function listed({ ground, turns }) {
  const widest = Math.max(...ground);
  if (widest >= GROUND) return Math.min(...ground) < widest / 4 ? "stopped" : null;
  return turns.reduce((sum, n) => sum + n) > TURNS ? "turning" : null;
}

function walkers(game) {
  const [data, sheets] = [pub(`map_data_${game}.json`), pub(`sprites_${game}.json`)];
  armFieldData(
    game.toUpperCase(),
    pub(`field_types_${game}.json`),
    pub(`enum_labels_${game}.json`),
  );
  const lists = { stopped: [], turning: [] };
  for (const level of data.levels)
    for (const path of level.paths)
      for (const [place, object] of path.tlvs.entries())
        for (const record of spriteDraws(data, level, path, object, sheets)) {
          if (!record.cycle?.patrol) continue;
          const pace = paced((tick) => brainAt(record, sheets, tick).state);
          lists[listed(pace)]?.push({
            path: `${level.short} P${path.id}`,
            place,
            type: object.name,
            at: [object.x1, object.y1],
            ...pace,
          });
        }
  return lists;
}

// {a file of the data folder: its text}
export function emitFiles() {
  return new Map(
    ["ao", "ae"].map((game) => {
      const lists = Object.entries(walkers(game)).map(
        ([list, held]) =>
          ` ${JSON.stringify(list)}: [\n${held.map((w) => `  ${JSON.stringify(w)}`).join(",\n")}\n ]`,
      );
      return [`walkers_${game}.json`, `{\n${lists.join(",\n")}\n}\n`];
    }),
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  const files = emitFiles();
  for (const [name, text] of files) writeFileSync(new URL(name, DATA), text);
  console.log(`wrote ${[...files.keys()].join(" and ")} into tools/data/`);
}
