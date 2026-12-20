// Emits the sounds each game's brains and cycles state, tools/data/stated_{ao,ae}.json, each with
// the types whose records state it, a sound a line. Deterministic over the engine's statements alone.
import { realpathSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SOUNDS } from "../public/js/engine/brains.js";
import "../public/js/engine/motion.js"; // the cycles' statements

const DATA = new URL("data/", import.meta.url);

// {a file of the data folder: its text}, a game's stated sounds in order, each with its types in order
export function emitFiles() {
  const stated = {};
  for (const held of Object.values(SOUNDS))
    for (const { game, object, effect } of Object.values(held))
      for (const id of effect.roll ?? effect.of ?? [effect])
        ((stated[game] ??= {})[id] ??= new Set()).add(object);
  return new Map(
    Object.keys(stated)
      .sort()
      .map((game) => {
        const lines = Object.keys(stated[game])
          .sort()
          .map((id) => ` ${JSON.stringify(id)}: ${JSON.stringify([...stated[game][id]].sort())}`);
        return [`stated_${game.toLowerCase()}.json`, `{\n${lines.join(",\n")}\n}\n`];
      }),
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  const files = emitFiles();
  for (const [name, text] of files) writeFileSync(new URL(name, DATA), text);
  console.log(`wrote ${[...files.keys()].join(" and ")} into tools/data/`);
}
