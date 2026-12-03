import { expect, test } from "@playwright/test";
import { POLL, seedView, settle, settleArtwork, trackErrors } from "./helpers.js";

// the Free-Fire Zone hint fly, whose level's bank holds the hum's tone
const HINT = { game: "AO", level: "E1", path: 1 };
const LINK = "/#AO/E1/1/5464/174/1.00";
// a path whose details hold a note
const NOTED = { game: "AE", level: "BR", path: 5 };

const speaker = (page) => page.locator("#soundBtn");

// the hint fly's place opened with the settings a visit kept
async function opened(page, kept = {}) {
  await page.addInitScript(
    (kept) => localStorage.setItem("owm:settings", JSON.stringify(kept)),
    kept,
  );
  await page.goto(LINK);
  await settle(page, HINT);
}

// the page's context and how many voices of the map's effects it has started
const audio = (page) =>
  page.evaluate(async () => {
    const at = await import(new URL("js/ui/audio.js", location.href).href);
    return { state: at.audioState(), started: at.voiceCounts().effects?.started ?? 0 };
  });

test("a press of the speaker clicks the setting's row, which turns with it, the setting announced once a press", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.addInitScript(() => {
    window.__said = [];
    window.addEventListener("settings-changed", (e) => window.__said.push(e.detail.key));
  });
  await opened(page);
  const row = page.locator("#sSound");
  const mark = page.locator("label:has(#sSound) .st-def");
  await expect(speaker(page)).toHaveAttribute("aria-pressed", "false");
  await speaker(page).click();
  await expect(speaker(page)).toHaveAttribute("aria-pressed", "true");
  await expect(row).toBeChecked();
  await expect(mark).toHaveText("off by default");
  await speaker(page).click();
  await expect(speaker(page)).toHaveAttribute("aria-pressed", "false");
  await expect(row).not.toBeChecked();
  await expect(mark).toHaveText("");
  expect(await page.evaluate(() => window.__said)).toEqual(["sound", "sound"]);
  expect(errors).toEqual([]);
});

// the speaker as it shows the setting: pressed with its waves while on, struck through while off
async function showing(page, on) {
  await expect(speaker(page)).toHaveAttribute("aria-pressed", String(on));
  await expect(speaker(page).locator(".waves")).toBeVisible({ visible: on });
  await expect(speaker(page).locator(".slash")).toBeVisible({ visible: !on });
}

test("the speaker shows the setting as a visit before kept it, and as its row turns it", async ({
  page,
}) => {
  await opened(page, { sound: true });
  await showing(page, true);
  await page.click("#settingsBtn");
  await page.uncheck("#sSound");
  await showing(page, false);
  await page.check("#sSound");
  await showing(page, true);
});

test("a press of the speaker that turns the sound on makes the audio context, and the map sounds with no press after it", async ({
  page,
}) => {
  await seedView(page, { show: { objects: true }, cats: { screen: true } });
  await opened(page);
  await settleArtwork(page);
  expect((await audio(page)).state).toBe("none");
  await speaker(page).click();
  expect((await audio(page)).state).toBe("running");
  await expect.poll(async () => (await audio(page)).started, POLL).toBeGreaterThan(0);
});

test("with no Web Audio the map has no speaker", async ({ page }) => {
  const errors = trackErrors(page);
  await page.addInitScript(() => {
    delete window.AudioContext;
  });
  await opened(page);
  await expect(page.locator("#menuBtn")).toBeVisible();
  await expect(speaker(page)).toBeHidden();
  expect(errors).toEqual([]);
});

test("the world graph puts the speaker away with the map, and the map brings it back", async ({
  page,
}) => {
  await opened(page);
  await expect(speaker(page)).toBeVisible();
  await page.keyboard.press("v");
  await expect(page.locator("body")).toHaveClass(/\bgraph\b/);
  await expect(speaker(page)).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(speaker(page)).toBeVisible();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the speaker stands under the menu button, as large as it, clear of the chip's row and of the path's details, with nothing over it", async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.goto(`/#${NOTED.game}/${NOTED.level}/${NOTED.path}`);
    await settle(page, NOTED);
    await page.tap("#placeBtn");
    await expect(page.locator("#placePanel")).toBeVisible();
    const box = (id) => page.locator(`#${id}`).boundingBox();
    const [menu, own] = await Promise.all([box("menuBtn"), box("soundBtn")]);
    expect(own).toEqual({ ...menu, y: menu.y + menu.height + 8 });
    for (const id of ["placeBtn", "shuffleBtn", "placePanel"]) {
      const other = await box(id);
      const apart =
        own.x + own.width <= other.x ||
        other.x + other.width <= own.x ||
        own.y + own.height <= other.y ||
        other.y + other.height <= own.y;
      expect(apart, `#soundBtn and #${id}`).toBe(true);
    }
    const centre = [own.x + own.width / 2, own.y + own.height / 2];
    const uppermost = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y)?.closest("#soundBtn") != null,
      centre,
    );
    expect(uppermost).toBe(true);
    expect(errors).toEqual([]);
  });

  test("the drawer open puts the speaker away with the chip's row, and closed brings it back", async ({
    page,
  }) => {
    await page.goto(LINK);
    await settle(page, HINT);
    await expect(speaker(page)).toBeVisible();
    await page.tap("#menuBtn");
    await expect(page.locator("body")).toHaveClass(/menu-open/);
    await expect(speaker(page)).toBeHidden();
    await page.tap("#menuBtn");
    await expect(speaker(page)).toBeVisible();
  });
});
