// The LCD screens, the Mudokon tally boards, the clocks and the meters: what the game
// writes in the font off the disc, and a meter's dial. A port of the objects' update and
// render as the PS1 overlays run them rather than as the decomp has them, its
// numbers being the PC build's: a screen's pen steps a fixed count of pixels a
// tick, a character is spent once the step has carried it off and the
// message's end hands over to the next, and it ticks as the place its message
// is cut at by the panel's right edge moves; a board writes its counts
// right-aligned a row at a time; and the render rolls every glyph's colour
// afresh each frame.
// No DOM, so it stays importable in bare Node.

import { reddened } from "./alarm.js";
import { BRAINS, SOUNDS, STARTS, randomRange, sound, switchGet } from "./patrolkit.js";

// every message opens on this many spaces, which the sidecar leaves out
export const LCD_LEAD = 31;
// pixels a tick
export const LCD_SPEED = { AO: 2, AE: 3 };
// a glyph's colour is 127 a channel, each rolled this far either way every frame
export const LCD_FLICKER = 50;
// the two palettes a screen alternates at every message's end, RGB555 with index
// 0 clear: the first draws the letters green, the second red
export const LCD_PALETTES = {
  AO: [
    [
      0x0000, 0x8001, 0x8401, 0x8420, 0x8021, 0x8420, 0x8421, 0xce65, 0xe739, 0xb18c, 0x8e60,
      0xce64, 0xce65, 0x98d7, 0xa114, 0xd818,
    ],
    [
      0x0000, 0x8001, 0x8401, 0x8420, 0x8021, 0x8420, 0x8421, 0x8405, 0xe739, 0xb18c, 0x9413,
      0xce64, 0xce65, 0x98d7, 0xa114, 0xd818,
    ],
  ],
  AE: [
    [
      0x0000, 0x8001, 0x8401, 0x8420, 0x8021, 0x8420, 0x8421, 0xce65, 0x8c65, 0xb18c, 0x8e60,
      0xce64, 0xce65, 0x98d7, 0xa114, 0xd818,
    ],
    [
      0x0000, 0x8001, 0x8401, 0x8420, 0x8021, 0x8420, 0x8421, 0x8405, 0x8c65, 0xb18c, 0x9413,
      0xce64, 0xce65, 0x98d7, 0xa114, 0xd818,
    ],
  ],
};
// the tally boards' palette, one for both games, its letters red
export const STATS_PALETTE = [
  0x0000, 0x8001, 0x8401, 0x8420, 0x8021, 0x8420, 0x8421, 0xce65, 0x8c65, 0xb18c, 0x9413, 0xce64,
  0xce65, 0x98d7, 0xa114, 0xd818,
];
// what a board counts down from: Oddysee's one total, the literal its render
// subtracts the counters from, and Exoddus's Mudokons per level by level id,
// the table every overlay that links the board carries, an ender id holding
// its base level's count
export const AO_MUDOKONS = 99;
export const AE_MUDOKONS_IN_LEVEL = [0, 75, 10, 5, 14, 26, 49, 14, 31, 90, 90, 5, 26, 49, 31];
// a board's rows sit this far apart and end this far right of its corner
export const TALLY_ROW = 16;
export const TALLY_EDGE = { AO: 22, AE: 33 };
const NO_GLYPH = [0, 0, 0, 0];
const SPACE = 0x20;
// the last code the executable's cut of a message reads as a glyph
const CUT_PRINTED = 0x7a;
// the first code a game's cut reads as a button, and how far past the code it finds the glyph
const CUT_BUTTON = { AO: [0x08, 84], AE: [0x07, 137] };

// a code point's glyph: a printable counts from 31 below it, a button code from
// 137 above; anything else has none
export function glyphOf(code) {
  if (code >= 0x21 && code <= 0xaf) return code - 31;
  if (code >= 0x07 && code <= 0x1f) return code + 137;
  return -1;
}
// a code's glyph in a font: a release that reads its codes its own way carries
// how, the rest read as glyphOf does
export const codeGlyph = (font, code) => (font.codes ? (font.codes[code] ?? -1) : glyphOf(code));
// a string as the glyphs the engine draws for it, an escape byte and the byte
// after it reading as one
export function glyphRun(font, text) {
  const run = [];
  for (let i = 0; i < text.length; i++) {
    const escape = font.escapes?.[text.charCodeAt(i)];
    if (escape && i + 1 < text.length) run.push(escape[text.charCodeAt(++i)] ?? -1);
    else run.push(codeGlyph(font, text.charCodeAt(i)));
  }
  return run;
}
// a glyph's [x, y, w, h] on the font's texture; one past the table draws nothing
export const glyphRect = (font, g) => font.glyphs[g] ?? NO_GLYPH;
// how far the pen moves past a glyph: its width and the gap, or the space
export const advance = (font, g) =>
  g < 0 ? font.glyphs[1][2] : glyphRect(font, g)[2] + font.glyphs[0][2];
export const advanceOf = (font, code) => advance(font, codeGlyph(font, code));
// a string's width as the engine measures one, the gap after every glyph counted
export const measureOf = (font, text) =>
  glyphRun(font, text).reduce((w, g) => w + advance(font, g), 0);
const fontTall = (font) => Math.max(...font.glyphs.map((g) => g[3]));

const flicker = (st, rnd) =>
  [0, 0, 0].map(() => 127 + randomRange(st, rnd, -LCD_FLICKER, LCD_FLICKER));

const fixedId = (p, st) => (p.fixed2 !== null && switchGet(st, p.sw) ? p.fixed2 : p.fixed1);

// every message id a board reaches at a fresh start
export function lcdIds(p) {
  const ids = [fixedId(p, { sw: {} })];
  const [a, b] = p.pool;
  for (let id = Math.min(a, b); id <= Math.max(a, b); id++) ids.push(id);
  return ids;
}

// a message opens on the lead in whatever code its release spaces with
function show(st, id) {
  const { font, table } = st.p;
  const raw = table[id] ?? "";
  st.msg = raw ? String.fromCharCode(font.lead ?? SPACE).repeat(LCD_LEAD) + raw : "";
  st.run = glyphRun(font, st.msg);
  st.pos = 0;
  st.cw = advance(font, st.run[0] ?? -1);
}

// a screen's tick as its update calls for it: no volume, which asks for the row's own
const tick = (game, object) => ({
  game,
  object,
  routine: "plain",
  effect: "LCDScreen",
  volume: 0,
  pitch: 0,
});
const TICK = (SOUNDS.lcd = { AO: tick("AO", "LCDScreen"), AE: tick("AE", "LCD") });

// how far the executable's cut moves its pen past a code, not always as far as the draw does
function cutStep(game, font, code) {
  const [button, past] = CUT_BUTTON[game];
  if (code >= 0x21 && code <= CUT_PRINTED) return advance(font, code - 31);
  if (code >= button && code <= 0x1f) return advance(font, code + past);
  return advance(font, -1);
}

// where the executable cuts the message: at its first character whose pen
// has come to the panel's right edge, or at its end
function cutAt(st) {
  const { font, x1, x2 } = st.p;
  let x = x1 - st.xo;
  let at = st.pos;
  while (at < st.msg.length && x < x2) x += cutStep(st.game, font, st.msg.charCodeAt(at++));
  return at;
}

// the update's sound, asked as the cut moves and stands on no space, by Exoddus
// at every other move; a place is a message's text and how far into it
function ask(st, rnd) {
  const at = cutAt(st);
  if (st.cut && st.cut[0] === st.msg && st.cut[1] === at) return;
  st.cut = [st.msg, at];
  if (st.game === "AE") st.odd ^= 1;
  if (st.msg.charCodeAt(at) !== SPACE && (st.odd || st.game === "AO"))
    sound(st, rnd, TICK[st.game]);
}

STARTS.lcd = (st) => {
  st.xo = 0;
  st.n = 0;
  st.pal = 0;
  st.cut = null;
  st.odd = 0;
  show(st, fixedId(st.p, st));
};

BRAINS.lcd = (st, now, rnd) => {
  const p = st.p;
  st.xo += LCD_SPEED[st.game];
  if (st.xo > st.cw) {
    st.xo -= st.cw;
    st.pos++;
    if (st.pos >= st.run.length) {
      st.n++;
      let id;
      if (st.n === 1) id = randomRange(st, rnd, p.pool[0], p.pool[1]);
      else {
        st.n = 0;
        id = fixedId(p, st);
      }
      show(st, id);
      st.pal ^= 1;
    } else st.cw = advance(p.font, st.run[st.pos]);
  }
  // a font that reads its codes its own way is cut by an executable of its own
  if (!p.font.codes) ask(st, rnd);
  const run = [];
  let x = p.x1 - st.xo;
  for (let i = st.pos; i < st.run.length && x < p.x2; i++) {
    const g = st.run[i];
    if (g >= 0) run.push({ g, x, dy: 0, rgb: flicker(st, rnd) });
    x += advance(p.font, g);
  }
  st.text = {
    kind: "text",
    x: p.x1,
    y: p.y,
    clip: [p.x1, p.x2],
    box: [p.x1, p.y, p.x2 + 1, p.y + fontTall(p.font)],
    palette: LCD_PALETTES[st.game][st.pal],
    run,
  };
};

STARTS.tally = (st) => {
  const { x1, y1, font, lines, edge } = st.p;
  st.rows = [];
  let left = x1 + edge;
  lines.forEach((text, row) => {
    let x = x1 - measureOf(font, text) + edge;
    left = Math.min(left, x);
    for (const g of glyphRun(font, text)) {
      if (g >= 0) st.rows.push({ g, x, dy: row * TALLY_ROW });
      x += advance(font, g);
    }
  });
  st.box = [left, y1, x1 + edge, y1 + (lines.length - 1) * TALLY_ROW + fontTall(font)];
};

BRAINS.tally = (st, now, rnd) => {
  const p = st.p;
  st.text = {
    kind: "text",
    x: p.x1,
    y: p.y1,
    clip: null,
    box: st.box,
    palette: STATS_PALETTE,
    run: st.rows.map((r) => ({ ...r, rgb: flicker(st, rnd) })),
  };
};

// a time of so many seconds written from a clock's corner, its minutes in so many digits at least and
// each glyph's colour rolled
function writeTime(st, rnd, left, digits = 2) {
  const { x1, y1, font } = st.p;
  const two = [Math.trunc(left / 60), left % 60].map((n, k) =>
    String(n).padStart(k ? 2 : digits, "0"),
  );
  const run = [];
  let x = x1;
  for (const g of glyphRun(font, two.join(":"))) {
    run.push({ g, x, dy: 0, rgb: flicker(st, rnd) });
    x += advance(font, g);
  }
  const box = [x1, y1, x, y1 + fontTall(font)];
  st.text = { kind: "text", x: x1, y: y1, clip: null, box, palette: STATS_PALETTE, run };
}

// Oddysee's death clock counts two minutes down from the first update that finds its switch on, under
// an alarm, stands three seconds at none and starts over, Abe and his path with him having ended
const SECOND = 30;
const LINGER = 3 * SECOND;
const COUNT = 120;
const ALARMED = COUNT * SECOND;
BRAINS.deathClock = (st, now, rnd) => {
  const { runs, alarm } = st.p;
  const since = runs ? (st.tick - 1) % (ALARMED + LINGER) : 0;
  writeTime(st, rnd, Math.max(COUNT - Math.trunc(since / SECOND), 0));
  st.tint = alarm && since > 0 && since <= ALARMED ? reddened(since - 1, 1, alarm) : null;
};

// Exoddus's gas countdown counts its record's own time down the same way, in whole seconds of what
// is left, the time it has run for read as a word that turns over
const TURNS = 0x10000;
const signed = (n) => (n << 16) >> 16;
BRAINS.gasCountdown = (st, now, rnd) => {
  const { time, runs, alarm } = st.p;
  const ends = time + LINGER < TURNS / 2 ? time + LINGER : TURNS;
  const since = (st.tick - 1) % ends;
  writeTime(st, rnd, Math.max(Math.trunc((time - (runs ? signed(since) : 0)) / SECOND), 0));
  st.tint = alarm && since <= signed(time) ? reddened(since - 1, 3, alarm) : null;
};

// a meter's dial stands as its record has it built
BRAINS.meter = (st) => {
  st.faces = st.p;
};

// the mine's alarm as Exoddus's meters write it: each of a screen in turn sets one off, with its own
// seconds, or hides the time they all share, of which every one set off takes a tick an update
STARTS.mineAlarm = (st) => {
  st.left = 0;
  st.alarms = 0;
  st.shown = false;
};
BRAINS.mineAlarm = (st, now, rnd) => {
  for (const seconds of st.p.meters) {
    if (seconds !== null && !st.shown) {
      st.left = (seconds * SECOND) >>> 0;
      st.alarms++;
    }
    st.shown = seconds !== null;
  }
  st.left = Math.max(st.left - st.alarms, 0);
  writeTime(st, rnd, Math.trunc(st.left / SECOND), 1);
};
