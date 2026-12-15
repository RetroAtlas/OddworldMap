// The page's audio graph, which only a browser has, rendered on an offline context.

export const RATE = 44100;

// a second rendered through the page's own graph, read on either side at a time of it
export async function graph(page) {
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
