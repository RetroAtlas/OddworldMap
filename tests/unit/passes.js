// What the tests of a pass share: the hum's swarm as a path places it, a mixer that keeps what is
// asked of it, and a pass over records made up, through banks made up.

import { readFileSync } from "node:fs";
import { soundPass } from "../../public/js/chrome/soundmix.js";
import { BRAINS, play } from "../../public/js/engine/patrolkit.js";
import { tones } from "../../public/js/engine/voice.js";
import { armFieldData } from "../../public/js/model/fields.js";
import { drawX, drawY } from "../../public/js/model/geometry.js";
import { centerCam, worldCam } from "../../public/js/model/model.js";
import { spriteDraws } from "../../public/js/rules/sprites.js";
import { creature } from "./creatures.js";
import { pitches } from "./fixtures.js";

export const pub = (f) =>
  JSON.parse(readFileSync(new URL(`../../public/${f}`, import.meta.url), "utf8"));
const data = { AO: pub("map_data_ao.json") };
export const sprites = pub("sprites_ao.json");
export const SOUNDS = pub("sounds_ao.json");
// the models' runs the pass is held to, a file tools/pass_trace.py writes
export const RUNS = JSON.parse(
  readFileSync(new URL("../fixtures/pass-runs.json", import.meta.url), "utf8"),
);
// the file of a bank keying a row the tones given
export const filed = (row, held) => ({
  tones: held,
  keys: { [`${row.program}/${row.note}`]: held.map((_, n) => n) },
});
armFieldData("AO", pub("field_types_ao.json"), pub("enum_labels_ao.json"));
const place = (g, short, id) => {
  const lvl = data[g].levels.find((l) => l.short === short);
  return { lvl, path: lvl.paths.find((p) => p.id === id) };
};
export const [PACKED] = pitches(data.AO.geometry);
export const DESKTOP = [1030, 720];

// the camera of a canvas whose middle stands on a draw point, and the view a paint has of it
export const camAt = (x, y, z, [cw, ch]) => centerCam({ x, y, z }, cw, ch);
export const viewOf = (cam, [cw, ch]) => ({ x: cam.x, y: cam.y, w: cw / cam.z, h: ch / cam.z });

// the body the hum plays in the Stock Yards' bank, and that bank's file
export const { LONG } = RUNS.bodies;
const YARDS = pub(SOUNDS.banks.E1SNDFX);
// the swarm a path places, by its place in the path's list, as the rules make its record
export const placed = (short, id, index) => {
  const { lvl, path } = place("AO", short, id);
  const [record] = spriteDraws(data.AO, lvl, path, path.tlvs[index], sprites);
  const cam = worldCam(Math.trunc(record.x), Math.trunc(record.y), path, data.AO.geometry);
  return { lvl, path, record, cam };
};
export const [HUM] = tones(SOUNDS.sounds.HintFly, YARDS);

// a mixer that keeps what is asked of its buses, in the order asked, and apart the main volumes they
// are given
export const mixer = () => {
  const asked = [];
  const mains = [];
  const bus = (name) => ({
    cut: (...args) => asked.push([name, "cut", ...args]),
    level: (...args) => asked.push([name, "level", ...args]),
    main: (...args) => mains.push([name, ...args]),
    play: (voice) => asked.push([name, "play", voice]),
    release: (...args) => asked.push([name, "release", ...args]),
    send: (...args) => asked.push([name, "send", ...args]),
  });
  return { asked, mains, bus };
};
export const PAD = 2; // the frames of silence a grid ends on
export const BUFFER = { length: RUNS.buffer.frames + PAD };
// a pass's scene at a tick: a placed swarm as a paint leaves it, the view's middle on its point
export const sceneOf = (
  { path, record, cam },
  tick,
  zoom = 1,
  buffers = new Map([[LONG, BUFFER]]),
) => {
  const at = camAt(drawX(record.x, PACKED), drawY(record.y, PACKED), zoom, DESKTOP);
  return {
    stepped: new Map([[record, { set: sprites, tick, patrolAt: tick, cam }]]),
    view: { ...viewOf(at, DESKTOP), z: zoom },
    path,
    layout: PACKED,
    sounds: SOUNDS,
    bank: YARDS,
    buffers,
  };
};

// a record whose brain asks for the hum as often as its tick is listed for
BRAINS.asker = (st, now, rnd) => {
  for (let n = st.p[st.tick] ?? 0; n > 0; n--) play(st, rnd, "HintFly", 30);
};
export const asker = (asks) => creature(null, "asker", asks);
// a tone of the hum's of a priority and a body, keyed at the hum's own pitch or an octave over it
const toned = (priority, file = "long", octave = 0) => ({
  ...HUM,
  priority,
  file,
  centre: HUM.centre - 12 * octave,
});
const row = (count, tone) => Array.from({ length: count }, () => tone);
// a game's index whose hum is the shipped row, and by name the files of banks made up, each keying
// the hum the tones given
export const [OF_AO, OF_AE] = ["AO", "AE"].map((game) => ({ ...SOUNDS, game }));
export const MADE = Object.fromEntries(
  Object.entries({
    LOW: [toned(0)],
    NINE: [toned(0, "nine")],
    NINETEEN: [toned(0, "nineteen")],
    OCTAVE: [toned(0, "eighteen", 1)],
    PAIR: [toned(5), toned(5)],
    UNLOADED: [toned(0, "missing"), toned(0)],
    FULL: row(24, toned(127)),
    RISING: [{ ...toned(0), adsr1: 0x34ff }],
    EASED: [{ ...toned(0), adsr2: 0xdfeb }],
    UNEASED: [{ ...toned(0), adsr2: 0xdffe }],
    DRAWN: [{ ...toned(0), adsr1: 0xc0ff, adsr2: 0xdffe }],
    FADING: [{ ...toned(0), adsr1: 0x81af }],
    FALLING: [{ ...toned(0, "long", 1), adsr2: 0xdfa0 }],
    ROUND: [{ ...toned(0, "round"), repeat: true, adsr2: 0xdfed }],
    SWELLING: [{ ...toned(0, "round"), repeat: true, adsr1: 0x34ff, adsr2: 0xdfed }],
    RINGING: [{ ...toned(0, "round", 1), repeat: true, adsr2: 0xceab }],
    BOTH: [{ ...toned(0, "round"), repeat: true, adsr2: 0xdfed }, toned(0)],
  }).map(([name, held]) => [name, filed(SOUNDS.sounds.HintFly, held)]),
);
// a body's buffer by the vertical blanks it lasts at its grid's own rate, 735 frames a blank
export const BODIES = new Map(
  Object.entries({ long: 1000, nine: 9, eighteen: 18, nineteen: 19, round: 8 }).map(
    ([file, blanks]) => [file, { length: 735 * blanks }],
  ),
);
// the two frames the body that goes round comes again between, two short of its buffer's end
export const LOOPS = new Map([["round", [1470, 5878]]]);
// a pass over records that stand on the first swarm's screen with the view on it, through a bank
// made up by its name or a bank's file
export const STOOD = placed("E1", 1, 44);
// a view whose listener is another screen of their path, and one zoomed out past any listener
const { view: HOME } = sceneOf(STOOD, 0);
const other = STOOD.path.cams.find((cam) => cam !== STOOD.cam);
export const AWAY = {
  ...HOME,
  x: ((other.cell % STOOD.path.w) + 0.5) * PACKED.cellW - HOME.w / 2,
  y: (Math.floor(other.cell / STOOD.path.w) + 0.5) * PACKED.cellH - HOME.h / 2,
};
export const FAR = { ...HOME, z: 0.1 };
export const passAt = (mix, memo, tick, bank, records, sounds = OF_AO, when = 0, view = HOME) =>
  soundPass(
    mix,
    memo,
    {
      stepped: new Map(
        records.map((record) => [
          record,
          { set: { anims: {}, dice: [] }, tick, patrolAt: tick, cam: STOOD.cam },
        ]),
      ),
      view,
      path: STOOD.path,
      layout: PACKED,
      sounds,
      bank: MADE[bank] ?? bank,
      buffers: BODIES,
      loops: LOOPS,
    },
    when,
  );
// what was asked of the mixer but its level, in order: +3 a voice played in place 3, ~3 that place
// let fall, -3 that place cut, -all every voice cut
export const laid = (mix) =>
  mix.asked
    .filter(([, what]) => what !== "level")
    .map(([, what, of]) =>
      what === "play"
        ? `+${of.key}`
        : what === "release"
          ? `~${of}`
          : of === undefined
            ? "-all"
            : `-${of}`,
    )
    .join(" ");
