import { expect, test } from "@playwright/test";

// the page's audio graph, which only a browser has, rendered on an offline context

// a second rendered through the page's own graph, read on either side at a time of it
const RATE = 44100;
async function graph(page) {
  await page.goto("/robots.txt");
  await page.evaluate(async (RATE) => {
    const audio = await import(new URL("js/ui/audio.js", location.href).href);
    window.steady = (value, seconds = 1) =>
      audio.buffer(new Float32Array(seconds * RATE).fill(value), RATE);
    window.PREVIEW = audio.PREVIEW;
    window.rendered = async (level, lay) => {
      const context = new OfflineAudioContext(2, RATE, RATE);
      const mix = audio.mixer(context, { level });
      lay(mix);
      const out = await context.startRendering();
      const read = (side) => (seconds) => out.getChannelData(side)[Math.round(seconds * RATE)];
      return { left: read(0), right: read(1), counts: mix.counts() };
    };
  }, RATE);
}

test("a voice reaches the destination by each side's gain under its bus's level and the master's, a wet one as a dry one", async ({
  page,
}) => {
  await graph(page);
  const got = await page.evaluate(async () => {
    const alike = await window.rendered(0.8, (mix) => {
      mix.bus("effects").level(0.5);
      mix.bus("effects").play({ buffer: window.steady(1), rate: 1, left: 0.25, right: 0.25 });
    });
    const apart = await window.rendered(1, (mix) =>
      mix
        .bus("effects")
        .play({ buffer: window.steady(1), rate: 1, left: 0.2, right: 0.6, wet: true }),
    );
    return {
      alike: [alike.left(0.001), alike.left(0.5), alike.right(0.5)],
      apart: [apart.left(0.5), apart.right(0.5)],
      counts: alike.counts,
    };
  });
  for (const side of got.alike) expect(side).toBeCloseTo(0.1, 6);
  expect(got.apart[0]).toBeCloseTo(0.2, 6);
  expect(got.apart[1]).toBeCloseTo(0.6, 6);
  expect(got.counts).toEqual({ effects: { started: 1, cut: 0, ended: 1, sounding: 0 } });
});

test("what the buses sum to is clipped at full scale, and left as it is under it", async ({
  page,
}) => {
  await graph(page);
  const sums = await page.evaluate(async () => {
    const out = [];
    for (const value of [1, -1, 0.3]) {
      const got = await window.rendered(1, (mix) => {
        for (const name of ["effects", "music", "effects"])
          mix.bus(name).play({ buffer: window.steady(value), rate: 1, left: 1, right: 1 });
      });
      out.push(got.left(0.5), got.right(0.5));
    }
    return out;
  });
  [1, 1, -1, -1, 0.9, 0.9].forEach((sum, n) => expect(sums[n]).toBeCloseTo(sum, 6));
});

test("a bus's voices and its reverb's output, which carry the main volume's gain, are held at full scale ahead of it, and left as they are under it", async ({
  page,
}) => {
  await graph(page);
  const got = await page.evaluate(async () => {
    const MAIN = 0x3264 / 0x4000;
    const at = async (sides, wet = false) => {
      const out = await window.rendered(1, (mix) => {
        const bus = mix.bus("effects");
        bus.main(MAIN);
        if (wet) bus.send(1, "a", (context) => context.createGain());
        for (const side of sides)
          bus.play({
            buffer: window.steady(1),
            rate: 1,
            left: side * MAIN,
            right: side * MAIN,
            wet,
          });
      });
      return out.left(0.5);
    };
    return { past: await at([0.8, 0.8]), under: await at([0.3, 0.3]), wet: await at([0.7], true) };
  });
  expect(got.past).toBeCloseTo(0x3264 / 0x4000, 6);
  expect(got.under).toBeCloseTo((0.6 * 0x3264) / 0x4000, 6);
  expect(got.wet).toBeCloseTo(0x3264 / 0x4000, 6);
});

test("a cut voice falls to nothing over its fade from the time it is cut at, one cut ahead of its start never sounding and the others playing on", async ({
  page,
}) => {
  await graph(page);
  const got = await page.evaluate(async () => {
    let asCut;
    const one = await window.rendered(1, (mix) => {
      const bus = mix.bus("effects");
      bus.play({ buffer: window.steady(1, 2), rate: 1, left: 0.5, right: 0.5, key: "cut" });
      bus.play({ buffer: window.steady(1), rate: 1, left: 0.25, right: 0.25, key: "kept" });
      bus.play({
        buffer: window.steady(1),
        rate: 1,
        left: 0.5,
        right: 0.5,
        key: "late",
        when: 0.5,
      });
      bus.cut("cut", 0.1);
      bus.cut("cut", 0.2);
      bus.cut("late", 0.3);
      asCut = mix.counts().effects;
    });
    const every = await window.rendered(1, (mix) => {
      const bus = mix.bus("effects");
      for (const key of ["one", "two"])
        bus.play({ buffer: window.steady(1), rate: 1, left: 0.5, right: 0.5, key });
      bus.cut();
    });
    return {
      before: one.left(0.0999),
      halfway: one.left(0.1025),
      faded: [0.1051, 0.15, 0.25, 0.6].map(one.left),
      asCut,
      ended: one.counts.effects.ended,
      everyHalfway: every.left(0.0025),
      everyFaded: every.left(0.0051),
    };
  });
  expect(got.before).toBeCloseTo(0.75, 6);
  expect(got.halfway).toBeCloseTo(0.5, 2);
  for (const sample of got.faded) expect(sample).toBeCloseTo(0.25, 6);
  expect(got.asCut).toEqual({ started: 3, cut: 2, ended: 0, sounding: 1 });
  expect(got.ended).toBe(3);
  expect(got.everyHalfway).toBeCloseTo(0.5, 2);
  expect(got.everyFaded).toBe(0);
});

// a rise of three points over a tenth of a second
const RISE = { curve: [0, 0.5, 1], seconds: 0.1 };

test("a voice handed a rise sounds under its curve from its start, along the line between two of its points, and at its sides' gains from the curve's end on", async ({
  page,
}) => {
  await graph(page);
  const got = await page.evaluate(async ({ curve, seconds }) => {
    const rise = { curve: Float32Array.from(curve), seconds };
    const at = [0.025, 0.05, 0.075, 0.1001, 0.5];
    const now = await window.rendered(1, (mix) =>
      mix.bus("effects").play({ buffer: window.steady(1), rate: 1, left: 0.2, right: 0.6, rise }),
    );
    const later = await window.rendered(1, (mix) =>
      mix.bus("effects").play({
        buffer: window.steady(1, 0.5),
        rate: 1,
        left: 0.5,
        right: 0.5,
        when: 0.3,
        rise,
      }),
    );
    return {
      left: at.map(now.left),
      right: at.map(now.right),
      later: [0.2999, 0.35, 0.4001, 0.6].map(later.left),
      counts: now.counts,
    };
  }, RISE);
  const line = [0.25, 0.5, 0.75, 1, 1];
  line.forEach((share, k) => {
    expect(got.left[k]).toBeCloseTo(0.2 * share, 3);
    expect(got.right[k]).toBeCloseTo(0.6 * share, 3);
  });
  [0, 0.25, 0.5, 0.5].forEach((level, k) => expect(got.later[k]).toBeCloseTo(level, 3));
  expect(got.counts).toEqual({ effects: { started: 1, cut: 0, ended: 1, sounding: 0 } });
});

test("a voice cut within its rise falls to nothing over its fade from where its rise had brought it", async ({
  page,
}) => {
  await graph(page);
  const got = await page.evaluate(async ({ curve, seconds }) => {
    const rise = { curve: Float32Array.from(curve), seconds };
    const cut = await window.rendered(1, (mix) => {
      const bus = mix.bus("effects");
      bus.play({ buffer: window.steady(1), rate: 1, left: 0.5, right: 0.5, key: 7, rise });
      bus.cut(7, 0.05);
    });
    return { samples: [0.0499, 0.0551, 0.08, 0.5].map(cut.left), counts: cut.counts };
  }, RISE);
  expect(got.samples[0]).toBeCloseTo(0.2495, 3);
  for (const sample of got.samples.slice(1)) expect(sample).toBe(0);
  expect(got.counts).toEqual({ effects: { started: 1, cut: 1, ended: 1, sounding: 0 } });
});

test("a bus's level is set at its first and eased to from then on", async ({ page }) => {
  await graph(page);
  const got = await page.evaluate(async () => {
    const out = await window.rendered(1, (mix) => {
      const bus = mix.bus("effects");
      bus.level(1, 0);
      bus.play({ buffer: window.steady(1), rate: 1, left: 0.5, right: 0.5 });
      bus.level(0.5, 0.1);
    });
    return { before: out.left(0.0999), aConstantOn: out.left(0.11), settled: out.left(0.3) };
  });
  expect(got.before).toBeCloseTo(0.5, 6);
  expect(got.aConstantOn).toBeCloseTo(0.5 * (0.5 + 0.5 / Math.E), 4);
  expect(got.settled).toBeCloseTo(0.25, 6);
});

test("a duck eases every bus but the preview's to silence and back to its level, the preview's sounding on", async ({
  page,
}) => {
  await graph(page);
  const got = await page.evaluate(async () => {
    const was = [];
    const out = await window.rendered(1, (mix) => {
      mix.bus("effects").play({ buffer: window.steady(1), rate: 1, left: 0.5, right: 0.5 });
      mix.bus("music").play({ buffer: window.steady(1), rate: 1, left: 0.125, right: 0.125 });
      mix.bus(window.PREVIEW).play({ buffer: window.steady(1), rate: 1, left: 0.25, right: 0.25 });
      was.push(mix.ducked());
      mix.duck(true, 0.2);
      was.push(mix.ducked());
      mix.duck(false, 0.5);
      was.push(mix.ducked());
    });
    return {
      was,
      before: out.left(0.1),
      aConstantOn: out.left(0.21),
      ducked: out.left(0.45),
      back: out.right(0.8),
    };
  });
  expect(got.was).toEqual([false, true, false]);
  expect(got.before).toBeCloseTo(0.875, 6);
  expect(got.aConstantOn).toBeCloseTo(0.25 + 0.625 / Math.E, 4);
  expect(got.ducked).toBeCloseTo(0.25, 6);
  expect(got.back).toBeCloseTo(0.875, 6);
});

test("a bus first asked for while the duck is down starts ducked, the preview's sounding on", async ({
  page,
}) => {
  await graph(page);
  const heard = await page.evaluate(async () => {
    const out = await window.rendered(1, (mix) => {
      mix.duck(true, 0);
      mix.bus("music").play({ buffer: window.steady(1), rate: 1, left: 0.5, right: 0.5 });
      mix.bus(window.PREVIEW).play({ buffer: window.steady(1), rate: 1, left: 0.25, right: 0.25 });
    });
    return [out.left(0.001), out.left(0.5)];
  });
  for (const side of heard) expect(side).toBeCloseTo(0.25, 6);
});

test("a voice's handle stops that voice alone over its fade, counted once", async ({ page }) => {
  await graph(page);
  const got = await page.evaluate(async () => {
    const out = await window.rendered(1, (mix) => {
      const bus = mix.bus("effects");
      const voice = (left) =>
        bus.play({ buffer: window.steady(1, 0.9), rate: 1, left, right: left, key: "one" });
      const [cut] = [voice(0.5), voice(0.25)];
      cut.stop(0.1);
      cut.stop(0.2);
    });
    return { readings: [0.0999, 0.2, 0.75, 0.95].map(out.left), counts: out.counts.effects };
  });
  [0.75, 0.25, 0.25, 0].forEach((sum, n) => expect(got.readings[n]).toBeCloseTo(sum, 6));
  expect(got.counts).toEqual({ started: 2, cut: 1, ended: 2, sounding: 0 });
});

test("a voice's ended settles once its source has stopped, cut or played out", async ({ page }) => {
  await graph(page);
  const got = await page.evaluate(async () => {
    let handles;
    const settledAt = [];
    await window.rendered(1, (mix) => {
      const bus = mix.bus("effects");
      const voice = (seconds) =>
        bus.play({ buffer: window.steady(1, seconds), rate: 1, left: 0.5, right: 0.5 });
      handles = [voice(0.9), voice(0.5)];
      handles[0].stop(0.1);
      for (const handle of handles)
        handle.ended.then(() => settledAt.push(mix.context.currentTime));
    });
    const all = Promise.all(handles.map((handle) => handle.ended)).then(() => true);
    const settled = await Promise.race([all, new Promise((no) => setTimeout(no, 2000, false))]);
    return { settled, settledAt };
  });
  expect(got.settled).toBe(true);
  expect(got.settledAt).toHaveLength(2);
  expect(Math.min(...got.settledAt)).toBeGreaterThan(0);
});

test("a voice that has played out is cut no more by its handle", async ({ page }) => {
  await graph(page);
  const counts = await page.evaluate(async () => {
    let mixed, handle;
    await window.rendered(1, (mix) => {
      mixed = mix;
      handle = mix
        .bus("effects")
        .play({ buffer: window.steady(1, 0.2), rate: 1, left: 1, right: 1 });
    });
    await handle.ended;
    handle.stop();
    return mixed.counts().effects;
  });
  expect(counts).toEqual({ started: 1, cut: 0, ended: 1, sounding: 0 });
});

test("a bus says the last voice it played, at its level", async ({ page }) => {
  await graph(page);
  const said = await page.evaluate(async () => {
    let held;
    await window.rendered(1, (mix) => {
      const bus = mix.bus("effects");
      bus.level(0.5);
      bus.play({ buffer: window.steady(1, 0.5), rate: 1, left: 1, right: 1 });
      bus.play({ buffer: window.steady(1, 0.25), rate: 2, left: 0.25, right: 0.5, wet: true });
      held = [mix.played("effects"), mix.played("music")];
    });
    return held;
  });
  expect(said).toEqual([
    { rate: 2, left: 0.25, right: 0.5, wet: true, frames: 11025, hertz: RATE, level: 0.5 },
    null,
  ]);
});

// a network whose shortest path from input to output is a few frames: run 7 of reverb.test.js's
const SHORT = {
  vLIN: 32767,
  vRIN: 32767,
  vIIR: 16384,
  vWALL: 8192,
  vCOMB1: 32767,
  vCOMB2: 16384,
  vCOMB3: 0,
  vAPF1: 16384,
  vAPF2: 57344,
  mLSAME: 64,
  mRSAME: 192,
  dLSAME: 60,
  dRSAME: 188,
  mLCOMB1: 64,
  mRCOMB1: 192,
  mLCOMB2: 80,
  mRCOMB2: 208,
  mLCOMB3: 68,
  mRCOMB3: 196,
  mLDIFF: 80,
  mRDIFF: 208,
  dLDIFF: 204,
  dRDIFF: 76,
  mLAPF1: 16,
  mRAPF1: 144,
  mLAPF2: 18,
  mRAPF2: 146,
  dAPF1: 4,
  dAPF2: 2,
};

// a second, or as many as given, rendered through the page's graph on an offline context whose
// worklet runs the reverb's port, with a maker of its network at Studio Large or a preset given and
// an output volume
async function reverbs(page) {
  await graph(page);
  await page.evaluate(async (RATE) => {
    const [audio, reverb] = await Promise.all(
      ["ui/audio.js", "engine/reverb.js"].map(
        (file) => import(new URL(`js/${file}`, location.href).href),
      ),
    );
    Object.assign(window, { audio, reverb });
    const { registers, start } = (await (await fetch("sounds_ao.json")).json()).reverb;
    const none = Object.fromEntries(reverb.REVERB.map((name) => [name, 0]));
    window.made = 0;
    window.networkOf = (words, from, volume) => (context) => {
      window.made++;
      return new AudioWorkletNode(context, reverb.PROCESSOR, {
        outputChannelCount: [2],
        channelCount: 2,
        channelCountMode: "explicit",
        channelInterpretation: "speakers",
        processorOptions: {
          registers: { ...none, ...words },
          start: from,
          volumes: [volume, volume],
          main: 1,
        },
      });
    };
    window.network = (volume) => window.networkOf(registers, start, volume);
    // the network's run over a sample on each side on the first frame, a side each
    window.answer = ([left, right], volume, frames = RATE) =>
      reverb.reverbed(registers, start, [[left], [right]], [volume, volume], frames);
    window.pulse = (value) => audio.buffer(Float32Array.of(value, ...new Array(440).fill(0)), RATE);
    window.through = async (lay, seconds = 1) => {
      const context = new OfflineAudioContext(2, seconds * RATE, RATE);
      await context.audioWorklet.addModule(reverb.MODULE);
      const mix = audio.mixer(context, { level: 1 });
      lay(mix, context);
      const out = await context.startRendering();
      return { sides: [0, 1].map((c) => out.getChannelData(c)), sending: mix.sending() };
    };
    // the most a rendered side parts from the dry and the network's run over it at a gain
    window.apart = (side, dry, run, gain) =>
      side.reduce((most, sample, t) => {
        const want = (dry[t] ?? 0) + (run[t] / 0x8000) * gain;
        return Math.max(most, Math.abs(sample - want));
      }, 0);
    // a pulse a bus plays through its reverb, a duck down from the first or from a time and the pulse
    // played at a time: the loudest of it and how far it parts from the network's run past 0.1 s
    window.ducking = async (name, at, when = 0) => {
      const run = window.answer([0x4000, 0x4000], 0x7fff);
      const out = await window.through((mix) => {
        if (at === null) mix.duck(true, 0);
        const bus = mix.bus(name);
        bus.send(1, "here", window.network(0x7fff));
        if (at !== null) mix.duck(true, at);
        bus.play({ buffer: window.pulse(0.5), rate: 1, left: 1, right: 1, wet: true, when });
      });
      return {
        loudest: Math.max(...out.sides.map((side) => Math.max(...side.map(Math.abs)))),
        apart: out.sides.map((side, c) =>
          window.apart(side.slice(4410), [], run[c].slice(4410), 1),
        ),
      };
    };
    // a pulse through a bus's reverb, sent again at 0.2 s under a key at a share: the loudest past its
    // cut, how far it parts from the network's run at the share, what is left of it halfway through
    // the cut and past its first render quantum, what it gives before the change and what the bus
    // says of its sending
    window.changed = async (key, value = 1) => {
      const run = window.answer([0x4000, 0x4000], 0x7fff);
      let at = 0;
      const out = await window.through((mix, context) => {
        const bus = mix.bus("effects");
        bus.send(1, "here", window.network(0x7fff));
        bus.play({ buffer: window.pulse(0.5), rate: 1, left: 1, right: 1, wet: true });
        context.suspend(0.2).then(() => {
          at = Math.round(context.currentTime * RATE);
          bus.send(value, key, window.network(0x7fff));
          context.resume();
        });
        // a render quantum into the cut the page's own tasks run before the render goes on, so a
        // reverb released ahead of its fade stands released for the rest of it
        context.suspend((Math.ceil((0.2 * RATE) / 128) + 1) * (128 / RATE)).then(async () => {
          await new Promise((go) => setTimeout(go, 0));
          context.resume();
        });
      });
      // a frame halfway through the cut, and one past that quantum, whose samples the network gives at
      // full
      const half = [...run[0].keys()].find((t) => t > at + 100 && t < at + 120 && run[0][t]);
      const end = [...run[0].keys()].find((t) => t > at + 150 && t < at + 200 && run[0][t]);
      return {
        late: Math.max(...out.sides[0].slice(9483).map(Math.abs)),
        kept: window.apart(out.sides[0].slice(13230), [], run[0].slice(13230), value),
        fading: Math.abs(out.sides[0][half]) / Math.abs(run[0][half] / 0x8000),
        ending: Math.abs(out.sides[0][end]) / Math.abs(run[0][end] / 0x8000),
        before: Math.abs(out.sides[0][4410]),
        sending: out.sending.effects,
      };
    };
  }, RATE);
}

test("a wet voice reaches its bus's reverb, the network the port runs, each side its own, heard at its share of the bus's level beside the voice itself", async ({
  page,
}) => {
  await reverbs(page);
  const got = await page.evaluate(async () => {
    const out = await window.through((mix) => {
      const bus = mix.bus("effects");
      bus.level(0.5);
      bus.send(0.25, "here", window.network(0x4000));
      bus.play({ buffer: window.pulse(0.5), rate: 1, left: 1, right: 0.5, wet: true });
      bus.level(0.25, 0.5);
    });
    const run = window.answer([0x4000, 0x2000], 0x4000);
    const late = (side, c) => window.apart(side.slice(30870), [], run[c].slice(30870), 0.0625);
    const dry = [[0.25], [0.125]];
    // a frame some 2 ms into the level's change, the reverb's share of it still easing there
    const easing = [...run[0].keys()].find((t) => t > 22130 && t < 22170 && run[0][t]);
    return {
      apart: out.sides.map((side, c) => window.apart(side.slice(0, 22050), dry[c], run[c], 0.125)),
      eased: out.sides.map(late),
      easing: out.sides[0][easing] / (run[0][easing] / 0x8000),
      loud: Math.max(...out.sides[0].slice(1800, 6000).map(Math.abs)),
      sending: out.sending,
      made: window.made,
    };
  });
  for (const side of got.apart) expect(side).toBeLessThan(1e-6);
  for (const side of got.eased) expect(side).toBeLessThan(1e-5);
  expect(got.easing).toBeGreaterThan(0.1);
  expect(got.easing).toBeLessThan(0.12);
  expect(got.loud).toBeGreaterThan(0.001);
  expect([got.sending.effects, got.made]).toEqual([{ made: 1, share: 0.25, live: 1 }, 1]);
});

test("a duck holds a bus's voices out of its reverb and leaves what the reverb holds ringing", async ({
  page,
}) => {
  await reverbs(page);
  const got = await page.evaluate(async () => ({
    first: await window.ducking("effects", null),
    before: await window.ducking("effects", 0, 0.1),
    after: await window.ducking("effects", 0.02),
  }));
  expect(got.first.loudest).toBe(0);
  expect(got.before.loudest).toBeLessThan(1e-4);
  for (const side of got.after.apart) expect(side).toBeLessThan(1e-6);
});

test("the preview bus's voices reach its reverb under a duck", async ({ page }) => {
  await reverbs(page);
  const got = await page.evaluate(() => window.ducking(window.PREVIEW, null));
  for (const side of got.apart) expect(side).toBeLessThan(1e-6);
});

test("a bus with no reverb to make, or sending at none, makes none and sounds as it did", async ({
  page,
}) => {
  await reverbs(page);
  const got = await page.evaluate(async () => {
    const lay = (send) => (mix) => {
      const bus = mix.bus("effects");
      bus.level(0.5);
      send(bus);
      bus.play({ buffer: window.pulse(0.5), rate: 1, left: 1, right: 1, wet: true });
    };
    const plain = await window.through(lay(() => {}));
    const outs = [
      await window.through(lay((bus) => bus.send(0, "here", window.network(0x7fff)))),
      await window.through(lay((bus) => bus.send(1, "here", null))),
      await window.through(lay((bus) => bus.send(1, "here", () => null))),
    ];
    return {
      same: outs.map((out) =>
        out.sides.every((side, c) => side.every((s, t) => s === plain.sides[c][t])),
      ),
      sending: outs.map((out) => out.sending.effects),
      made: window.made,
    };
  });
  expect(got).toEqual({
    same: [true, true, true],
    sending: [
      { made: 0, share: 0, live: 0 },
      { made: 0, share: 0, live: 0 },
      { made: 0, share: 0, live: 0 },
    ],
    made: 0,
  });
});

test("a bus's send answers once its network says it runs, at once for one that says nothing, and no where it makes none", async ({
  page,
}) => {
  await reverbs(page);
  const got = await page.evaluate(async () => {
    let answers = null,
      first = null;
    await window.through((mix, context) => {
      const sends = [
        mix.bus("effects").send(1, "here", window.network(0x7fff)),
        mix.bus("music").send(1, "here", () => context.createGain()),
        mix.bus(window.PREVIEW).send(1, "here", () => null),
        mix.bus("voices").send(0, "here", window.network(0x7fff)),
      ];
      first = Promise.race([sends[0].then(() => "said"), Promise.resolve("waiting")]);
      answers = Promise.all(sends);
    }, 0.1);
    return { first: await first, answers: await answers };
  });
  expect(got).toEqual({ first: "waiting", answers: [true, true, false, false] });
});

test("a send under another key lets its bus's reverb go over a cut and makes another", async ({
  page,
}) => {
  await reverbs(page);
  const got = await page.evaluate(() => window.changed("there"));
  expect(got.before).toBeGreaterThan(0);
  expect(got.late).toBe(0);
  expect(got.fading).toBeGreaterThan(0.4);
  expect(got.fading).toBeLessThan(0.7);
  expect(got.ending).toBeGreaterThan(0.05);
  expect(got.ending).toBeLessThan(got.fading);
  expect(got.sending).toMatchObject({ made: 2, share: 1 });
});

test("a send at none lets its bus's reverb go over a cut and makes none", async ({ page }) => {
  await reverbs(page);
  const got = await page.evaluate(() => window.changed("here", 0));
  expect(got.late).toBe(0);
  expect(got.fading).toBeGreaterThan(0.4);
  expect(got.fading).toBeLessThan(0.7);
  expect(got.ending).toBeGreaterThan(0.05);
  expect(got.ending).toBeLessThan(got.fading);
  expect(got.sending).toMatchObject({ made: 1, share: 0 });
});

test("a send under the same key keeps its bus's reverb ringing at the new share", async ({
  page,
}) => {
  await reverbs(page);
  const got = await page.evaluate(() => window.changed("here", 0.5));
  expect(got.kept).toBeLessThan(1e-6);
  expect(got.sending).toEqual({ made: 1, share: 0.5, live: 1 });
});

test("a reverb let go hears none of its bus's voices from the change on, a network of a short path showing it within the cut", async ({
  page,
}) => {
  await reverbs(page);
  const got = await page.evaluate(async (SHORT) => {
    const { audio, reverb } = window;
    const change = 128 * 69; // a render quantum's edge
    // the network's own output from the change on, its voice playing so many frames, on channels 2
    // and 3 beside the bus's
    const heard = async (frames) => {
      const context = new OfflineAudioContext(4, 2 * change, 44100);
      await context.audioWorklet.addModule(reverb.MODULE);
      const taps = context.createChannelMerger(4);
      taps.connect(context.destination);
      const bus = audio.mixer(context, { level: 1 }).bus("effects");
      bus.send(1, "here", (made) => {
        const node = window.networkOf(SHORT, 65280, 0x7fff)(made);
        const split = made.createChannelSplitter(2);
        node.connect(split);
        split.connect(taps, 0, 2);
        split.connect(taps, 1, 3);
        return node;
      });
      const samples = Float32Array.from(
        { length: frames },
        (_, t) => (((t * 37) % 200) - 100) / 400,
      );
      bus.play({ buffer: audio.buffer(samples, 44100), rate: 1, left: 1, right: 1, wet: true });
      let at = null;
      context.suspend(change / 44100).then(() => {
        at = Math.round(context.currentTime * 44100);
        bus.send(1, "there", () => null);
        context.resume();
      });
      const out = await context.startRendering();
      return {
        at,
        sides: [2, 3].map((c) => Array.from(out.getChannelData(c).slice(change, change + 220))),
      };
    };
    const on = await heard(2 * change);
    const off = await heard(change);
    return {
      at: [on.at, off.at],
      same: on.sides.every((side, c) => side.every((sample, t) => sample === off.sides[c][t])),
      sounding: on.sides.map((side) => side.some((sample) => sample !== 0)),
    };
  }, SHORT);
  expect(got).toEqual({ at: [8832, 8832], same: true, sounding: [true, true] });
});

test("a reverb let go is told the time to stop at, answers no where it had not run, and leaves nothing of it in the graph once its cut is over", async ({
  page,
}) => {
  await reverbs(page);
  const got = await page.evaluate(async () => {
    const context = new OfflineAudioContext(2, 44100, 44100);
    await context.audioWorklet.addModule(window.reverb.MODULE);
    // a context whose nodes keep every edge between them as it is made and unmade
    const edges = new Set(),
      ids = new Map();
    const id = (node) => (ids.has(node) || ids.set(node, ids.size), ids.get(node));
    const watch = (node) => {
      const connect = node.connect.bind(node),
        disconnect = node.disconnect.bind(node);
      node.connect = (to, ...rest) => (edges.add(`${id(node)}>${id(to)}`), connect(to, ...rest));
      node.disconnect = (to, ...rest) => {
        for (const edge of [...edges])
          if (to === undefined ? edge.startsWith(`${id(node)}>`) : edge === `${id(node)}>${id(to)}`)
            edges.delete(edge);
        return disconnect(to, ...rest);
      };
      return node;
    };
    const watched = new Proxy(context, {
      get(target, name) {
        const value = Reflect.get(target, name, target);
        if (typeof value !== "function") return value;
        return String(name).startsWith("create")
          ? (...args) => watch(value.apply(target, args))
          : value.bind(target);
      },
    });
    const told = [];
    const telling = () => {
      const node = watch(window.network(0x7fff)(context));
      const post = node.port.postMessage.bind(node.port);
      node.port.postMessage = (data) => (told.push(data), post(data));
      return node;
    };
    const mix = window.audio.mixer(watched, { level: 1 });
    const bus = mix.bus("effects");
    const before = [...edges];
    const first = bus.send(1, "here", telling);
    bus.send(1, "there", telling);
    let at = null,
      last = null;
    context.suspend(0.2).then(() => {
      at = context.currentTime;
      last = bus.send(0, "there", telling);
      context.resume();
    });
    await context.startRendering();
    for (let tries = 0; tries < 100 && bus.sending().live; tries++)
      await new Promise((go) => setTimeout(go, 10));
    return {
      told: told.map((when, n) => when - [0, at][n]),
      answers: [await first, await last],
      sending: bus.sending(),
      ducking: mix.ducking(),
      edges: [
        [...edges].filter((edge) => !before.includes(edge)),
        before.filter((edge) => !edges.has(edge)),
      ],
    };
  });
  expect(got.told).toHaveLength(2);
  for (const when of got.told) expect(when).toBeCloseTo(0.005, 9);
  expect(got.answers).toEqual([false, false]);
  expect(got.sending).toEqual({ made: 2, share: 0, live: 0 });
  expect(got.ducking).toBe(1);
  expect(got.edges).toEqual([[], []]);
});
