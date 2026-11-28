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
