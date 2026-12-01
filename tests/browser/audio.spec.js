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
