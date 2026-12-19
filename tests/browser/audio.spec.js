import { expect, test } from "@playwright/test";
import { RATE, graph } from "./audiohelpers.js";

// the page's audio graph: its voices, its buses' levels and its duck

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

// a release of three points over a tenth of a second, to nothing
const FALL = { curve: [1, 0.5, 0], seconds: 0.1 };
const curved = ({ curve, seconds }) => ({ curve: Float32Array.from(curve), seconds });

test("a voice kept sounds under its release's curve from the time it is released at, under its rise's too, and no more past the curve's end, one not kept playing on", async ({
  page,
}) => {
  await graph(page);
  const got = await page.evaluate(async ([rise, fall]) => {
    const voice = { buffer: window.steady(1), rate: 1, key: 7 };
    const plain = await window.rendered(1, (mix) => {
      const bus = mix.bus("effects");
      bus.play({ ...voice, left: 0.2, right: 0.6, kept: true });
      bus.play({ ...voice, left: 0.1, right: 0.1 });
      bus.release(7, fall, 0.3);
    });
    const risen = await window.rendered(1, (mix) => {
      mix.bus("effects").play({ ...voice, left: 0.5, right: 0.5, kept: true, rise });
      mix.bus("effects").release(7, fall, 0.05);
    });
    const at = [0.2999, 0.325, 0.35, 0.375, 0.4001, 0.9];
    return {
      left: at.map(plain.left),
      right: at.map(plain.right),
      risen: [0.0499, 0.075, 0.1, 0.1501].map(risen.left),
      counts: plain.counts,
    };
  }, [RISE, FALL].map(curved));
  [1, 0.75, 0.5, 0.25, 0, 0].forEach((share, k) => {
    expect(got.left[k]).toBeCloseTo(0.1 + 0.2 * share, 3);
    expect(got.right[k]).toBeCloseTo(0.1 + 0.6 * share, 3);
  });
  [0.2495, 0.28125, 0.25, 0].forEach((level, k) => expect(got.risen[k]).toBeCloseTo(level, 3));
  expect(got.counts).toEqual({ effects: { started: 2, cut: 0, ended: 2, sounding: 0 } });
});

test("a voice cut within its release falls to nothing over its fade from where its release had brought it", async ({
  page,
}) => {
  await graph(page);
  const got = await page.evaluate(async (fall) => {
    const cut = await window.rendered(1, (mix) => {
      const bus = mix.bus("effects");
      bus.play({ buffer: window.steady(1), rate: 1, left: 0.5, right: 0.5, key: 7, kept: true });
      bus.release(7, fall, 0.3);
      bus.cut(7, 0.35);
    });
    return { samples: [0.3499, 0.3551, 0.38, 0.9].map(cut.left), counts: cut.counts };
  }, curved(FALL));
  expect(got.samples[0]).toBeCloseTo(0.2505, 3);
  for (const sample of got.samples.slice(1)) expect(sample).toBe(0);
  expect(got.counts).toEqual({ effects: { started: 1, cut: 1, ended: 1, sounding: 0 } });
});

// a buffer whose frames from one to another come again, the two past the later the lap's first two
const LOOP = [300, 1000];
async function looped(page) {
  await graph(page);
  await page.evaluate(
    async ([from, to, RATE]) => {
      const audio = await import(new URL("js/ui/audio.js", location.href).href);
      const frames = Float32Array.from(
        { length: to + 2 },
        (_, n) => Math.sin(0.37 * (n < to ? n : n - to + from)) / 2,
      );
      window.round = { buffer: audio.buffer(frames, RATE), frames, loop: [from, to] };
    },
    [...LOOP, RATE],
  );
}

test("a voice handed a loop plays its buffer to the loop's end and then round from the loop's start for as long as it is left, frame for frame at its buffer's rate and along the line between two frames at another", async ({
  page,
}) => {
  await looped(page);
  const got = await page.evaluate(async (RATE) => {
    const { buffer, frames, loop } = window.round;
    const [from, to] = loop;
    const out = { off: [] };
    for (const rate of [1, 0.5, 1.5]) {
      const heard = await window.rendered(1, (mix) =>
        mix.bus("effects").play({ buffer, rate, left: 1, right: 1, loop }),
      );
      let worst = 0;
      for (let n = 0; n < RATE; n++) {
        const at = n * rate < to ? n * rate : from + ((n * rate - to) % (to - from));
        const whole = Math.floor(at);
        const line = frames[whole] + (frames[whole + 1] - frames[whole]) * (at - whole);
        worst = Math.max(worst, Math.abs(heard.left(n / RATE) - line));
      }
      out.off.push(worst);
      out.counts = heard.counts;
    }
    return out;
  }, RATE);
  for (const off of got.off) expect(off).toBeLessThan(1e-6);
  expect(got.counts).toEqual({ effects: { started: 1, cut: 0, ended: 0, sounding: 1 } });
});

test("a voice that goes round ends where its rise ends at nothing, and plays on under a rise that ends above it", async ({
  page,
}) => {
  await looped(page);
  const got = await page.evaluate(
    async ([ends, holds]) => {
      const { buffer, loop } = window.round;
      const voice = { buffer, rate: 1, left: 1, right: 1, loop };
      const heard = await window.rendered(1, (mix) => {
        mix.bus("effects").play({ ...voice, rise: ends, when: 0.2 });
        mix.bus("music").play({ ...voice, rise: holds });
      });
      return heard.counts;
    },
    [FALL, { curve: [1, 0.5], seconds: 0.1 }].map(curved),
  );
  expect(got).toEqual({
    effects: { started: 1, cut: 0, ended: 1, sounding: 0 },
    music: { started: 1, cut: 0, ended: 0, sounding: 1 },
  });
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
