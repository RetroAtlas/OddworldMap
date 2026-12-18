// The PlayStation's sequencer as each game links it, a vertical blank at a time. Imports nothing.

export const RATE = 60; // the blanks a second the games' tick mode counts on an NTSC console
const CHANNELS = 16;
const MINUTE = 60_000_000; // a tempo's microseconds in a minute
const PLAYING = 0x1,
  STOPPING = 0x4;
const NOTE = 0x90,
  CONTROL = 0xb0,
  PROGRAM = 0xc0,
  BEND = 0xe0,
  META = 0xff;
const END = 0x2f; // the meta event that ends a track
const VOLUME = 7; // the controller of a channel's volume
const FIRST = 15; // where a chunk's first delta lies, past its header
const RUN_OUT =
  "a sequence whose bytes end before its track does, which the library reads on past and loops on for good";
const WORD = 2 ** 32;

// what a game's build of the sequencer has apart from the other's
const BUILDS = {
  AO: { gate: false, deaf: true, byte: false, quiet: true, rewinds: false },
  AE: { gate: true, deaf: false, byte: true, quiet: false, rewinds: true },
};

function build(game) {
  if (!Object.hasOwn(BUILDS, game))
    throw new Error(`${game}'s is no build of the library the port knows`);
  return BUILDS[game];
}

const signed = (value, bits) => {
  const low = value & (2 ** bits - 1);
  return low >= 2 ** (bits - 1) ? low - 2 ** bits : low;
};

// [a delta, where the next byte lies], seven bits a byte while a byte's top bit is set
function varlen(body, at) {
  let value = 0;
  for (;;) {
    if (at >= body.length) throw new Error(RUN_OUT);
    const byte = body[at++];
    value = value * 128 + (byte & 0x7f);
    if (!(byte & 0x80)) return [value, at];
  }
}

// [the beats a minute, a blank's step in tenths of a tick, the blanks a slow sequence waits or -1]
export function timing(resolution, tempo, rate = RATE) {
  let whole = Math.floor(MINUTE / tempo);
  const left = MINUTE % tempo;
  const bpm = tempo >> 1 < left ? whole + 1 : whole;
  const product = (resolution * bpm) % WORD;
  const minute = 60 * rate;
  const tenths = (product * 10) % WORD;
  if (tenths < minute) {
    const slow = Math.floor((10 * minute) / product);
    return [bpm, slow, slow];
  }
  whole = Math.floor(tenths / minute);
  return [bpm, minute >> 1 < tenths % minute ? whole + 1 : whole, -1];
}

// a sequence as the library keeps one, opened over a chunk's bytes, or a thrown error for a refusal
export function open(body, game, rate = RATE) {
  const own = build(game);
  if (body.length < FIRST) throw new Error(RUN_OUT);
  if (body[0] !== 0x53 && body[0] !== 0x70)
    throw new Error(
      "no sequence: its first byte is neither S nor p, which the library's open reports and opens all the same",
    );
  if (body[7] !== 1)
    throw new Error(`a sequence of version ${body[7]}, which the library's open refuses`);
  const resolution = (body[8] << 8) | body[9];
  const tempo = (body[10] << 16) | (body[11] << 8) | body[12];
  const [bpm, step, slow] = timing(resolution, tempo, rate);
  const [delta, first] = varlen(body, FIRST);
  const seq = {
    own,
    body,
    bpm,
    step,
    slow,
    left: 127,
    right: 127,
    mute: 0,
    repeat: 0,
    first,
    at: first,
    countdown: 10 * delta,
    firstDelta: 10 * delta,
    flags: 0,
  };
  reset(seq);
  return seq;
}

function reset(seq) {
  seq.program = Array.from({ length: CHANNELS }, (_, channel) => channel);
  seq.pan = new Array(CHANNELS).fill(64);
  seq.channel = seq.status = seq.played = 0;
}

// the library's change of a sequence's two volumes, each held to 127, Oddysee's taking none for one
export function volumes(seq, left, right) {
  const least = seq.own.quiet ? 1 : 0;
  [seq.left, seq.right] = [left, right].map((side) => Math.min(side & 0xffff || least, 127));
}

// the library's play of a sequence, as many times over as it is handed, none for good
export function play(seq, repeat) {
  seq.repeat = signed(repeat, seq.own.byte ? 8 : 16);
  seq.flags = PLAYING;
  seq.played = 0;
  if (seq.own.rewinds) seq.at = seq.first;
}

// the library's stop of a sequence: [the key-off of every voice it keyed]
export function stop(seq) {
  seq.flags = STOPPING;
  seq.countdown = seq.firstDelta;
  seq.at = seq.first;
  reset(seq);
  return [["off"]];
}

const byteOf = (seq) => {
  if (seq.at >= seq.body.length) throw new Error(RUN_OUT);
  return seq.body[seq.at++];
};

function delta(seq) {
  const [value, at] = varlen(seq.body, seq.at);
  seq.at = at;
  return 10 * value;
}

function note(seq, calls, key, velocity) {
  const ch = seq.channel;
  if (seq.own.gate && !velocity) calls.push(["key_off", seq.program[ch], key]);
  else if (!((seq.mute >> ch) & 1) && !(seq.own.deaf && !seq.left))
    calls.push(
      velocity
        ? ["key_on", seq.program[ch], key, velocity, seq.pan[ch]]
        : ["key_off", seq.program[ch], key],
    );
}

// the end of a track: back to the first event while plays are left, else every voice keyed off
function ended(seq, calls) {
  const bits = seq.own.byte ? 8 : 16;
  seq.played = (seq.played + 1) & (2 ** bits - 1);
  if (!seq.repeat || signed(seq.played, bits) < seq.repeat) {
    seq.at = seq.first;
    seq.countdown = 0;
    return;
  }
  seq.flags = STOPPING;
  calls.push(["off"]);
  seq.countdown = seq.step;
}

const hex = (n) => `0x${n.toString(16)}`;

// one event read and done, with running status
function event(seq, calls) {
  const byte = byteOf(seq);
  let data;
  if (byte & 0x80) {
    seq.channel = byte & 15;
    if ((byte & 0xf0) === 0xf0) {
      seq.status = META;
      const meta = byteOf(seq);
      if (meta !== END)
        throw new Error(
          `a meta event ${hex(meta)}, whose handler no sequence of the discs reaches`,
        );
      return ended(seq, calls);
    }
    if (![NOTE, CONTROL, PROGRAM, BEND].includes(byte & 0xf0))
      throw new Error(`a status ${hex(byte)}, which the library reads and does nothing with`);
    seq.status = byte & 0xf0;
    data = byteOf(seq);
  } else {
    data = byte;
    if (seq.status === META)
      throw new Error(
        "a data byte under the running status of a track's end, which the library reads as a meta event's type",
      );
    if (![NOTE, CONTROL, PROGRAM, BEND].includes(seq.status))
      throw new Error("a data byte with no status of an event before it, which the library drops");
  }
  if (seq.status === NOTE) {
    const velocity = byteOf(seq);
    seq.countdown = delta(seq);
    note(seq, calls, data, velocity);
  } else if (seq.status === PROGRAM) {
    seq.program[seq.channel] = data;
    seq.countdown = delta(seq);
  } else if (seq.status === BEND) {
    calls.push(["bend", seq.program[seq.channel], byteOf(seq)]);
    seq.countdown = delta(seq);
  } else {
    const value = byteOf(seq);
    if (data !== VOLUME)
      throw new Error(`controller ${data}, whose handler no sequence of the discs reaches`);
    calls.push(["volume", seq.program[seq.channel], value, seq.pan[seq.channel]]);
    seq.countdown = delta(seq);
  }
}

// a vertical blank: what the library's voices are asked, in order
export function tick(seq) {
  const calls = [];
  if (seq.flags & PLAYING) {
    if (seq.countdown - seq.step > 0) {
      if (seq.slow > 0) seq.slow--;
      else if (seq.slow === 0) [seq.slow, seq.countdown] = [seq.step, seq.countdown - 1];
      else seq.countdown -= seq.step;
    } else {
      let due = seq.countdown;
      for (;;) {
        event(seq, calls);
        if (seq.countdown) {
          due += seq.countdown;
          if (due >= seq.step) break;
        }
      }
      seq.countdown = due - seq.step;
    }
  }
  if (seq.flags & STOPPING) {
    calls.push(...stop(seq));
    seq.flags = 0;
  }
  return calls;
}

// whether a sequence stands still, neither playing nor stopping
export const still = (seq) => !seq.flags;

// the library's test that a sequence plays, which a stop's call ends a blank ahead of its standing still
export const playing = (seq) => !!(seq.flags & PLAYING);
