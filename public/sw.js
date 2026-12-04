// Service worker: offline cache for the whole map, in two buckets with two
// disciplines. Cam artwork is cache-first — GitHub Pages re-stamps every
// file's HTTP validators on deploy, so without this each deploy makes repeat
// visitors re-download all PNGs. The app shell (page, code, data) is
// network-first with the cache as an offline fallback: online loads stay
// exactly as fresh as with no worker, and refresh the fallback as they pass.
// The builder writes this line: it is a content hash of the cameras and masks,
// so a regenerated one expires the cache and an unchanged build leaves it alone.
const CACHE_NAME = "cams-342b2d9b482c";
// a game's sprite sheets sit one per family, each named for its family and its
// pixels, outside the hash: a changed sheet arrives under a new URL, and storing
// one retires its family's others and whatever else under the game's sprites is
// no family's sheet
const SHEET = /^\/cams\/([^/]+)\/sprites\/([A-Z][A-Za-z0-9]*)\.([0-9a-f]{12})\.png$/;
const SPRITES = /^\/cams\/([^/]+)\/sprites\//;
// a release's own art sits under its code, each file named for what it is and
// for its pixels, outside the hash too: storing one retires the release's other
// files of the same name
const RELEASE_ART = /^\/cams\/([^/]+)\/([a-z]{2}(?:-r\d+)?)\/(.+)\.([0-9a-f]{12})\.png$/;
// a game's sound files, a bank's and a body's, are each named for its bytes, so
// they are kept cache-first in a bucket of their own that no camera stamp
// retires, and storing a bank's file retires that game's other files of the bank
const SOUND_FILE =
  /^\/sounds\/([a-z]{2})\/(?:banks\/([A-Z0-9]+)\.[0-9a-f]{12}\.json|[0-9a-f]{12}\.vb)$/;
const SOUNDS = "sounds-v1";
// the shell bucket self-refreshes per request, so its name never has to move;
// bumping it is only for retiring an incompatible storage scheme
const SHELL = "shell-v1";
// opt-in marker bucket, created/deleted by the page. Checked per fetch:
// unregistration can't stop a controlling worker until reload, and a
// module flag wouldn't survive an idle-worker restart
const ENABLED = "cams-on";
// has to clear the complete artwork (8761 files) of both games and every
// release, which the page can ask for outright; a cap under that would evict
// the download's own head
const MAX_ENTRIES = 10000; // ≈400 MB
// has to clear both games' complete sound (234 files); a body is never retired by name, so this
// is all that bounds what a run of deploys leaves behind
const MAX_SOUNDS = 1000; // ≈7 MB
const TRIM_SLACK = 50; // hysteresis so trim doesn't scan keys() on every put

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (
          (name.startsWith("cams-") && name !== CACHE_NAME && name !== ENABLED) ||
          (name.startsWith("shell-") && name !== SHELL) ||
          (name.startsWith("sounds-") && name !== SOUNDS)
        )
          await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});

function isCamRequest(request) {
  if (request.method !== "GET") return false;
  const url = new URL(request.url);
  return url.origin === self.location.origin && /^\/cams\/.+\.png$/.test(url.pathname);
}

function isSoundRequest(request) {
  if (request.method !== "GET") return false;
  const url = new URL(request.url);
  return url.origin === self.location.origin && SOUND_FILE.test(url.pathname);
}

// the files the app is made of; the SEO statics (og-image, robots, sitemap)
// never load into the app, so they stay out.
function isShellRequest(request) {
  if (request.method !== "GET") return false;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return false;
  return (
    /^\/(js|css)\//.test(url.pathname) ||
    /^\/[^/]+\.(html|json|svg|webmanifest)$/.test(url.pathname) ||
    /^\/(favicon-96|apple-touch-icon)\.png$/.test(url.pathname)
  );
}

async function trim(cache, max = MAX_ENTRIES) {
  const keys = await cache.keys(); // insertion order: oldest first
  if (keys.length <= max + TRIM_SLACK) return;
  for (const key of keys.slice(0, keys.length - max)) await cache.delete(key);
}

async function retireSheets(cache, request) {
  const [, game, family, name] = SHEET.exec(new URL(request.url).pathname) || [];
  if (!name) return;
  for (const key of await cache.keys()) {
    const path = new URL(key.url).pathname;
    if (SPRITES.exec(path)?.[1] !== game) continue;
    const [, , f, n] = SHEET.exec(path) || [];
    if (!n || (f === family && n !== name)) await cache.delete(key);
  }
}

async function retireReleaseArt(cache, request) {
  const [, game, code, file, name] = RELEASE_ART.exec(new URL(request.url).pathname) || [];
  if (!name) return;
  for (const key of await cache.keys()) {
    const [, g, c, f, n] = RELEASE_ART.exec(new URL(key.url).pathname) || [];
    if (g === game && c === code && f === file && n !== name) await cache.delete(key);
  }
}

async function retireBanks(cache, request) {
  const at = new URL(request.url).pathname;
  const [, game, bank] = SOUND_FILE.exec(at) || [];
  if (!bank) return;
  for (const key of await cache.keys()) {
    const path = new URL(key.url).pathname;
    const [, g, b] = SOUND_FILE.exec(path) || [];
    if (g === game && b === bank && path !== at) await cache.delete(key);
  }
}

async function soundResponse(event) {
  let cache = null;
  try {
    if (await caches.has(ENABLED)) {
      cache = await caches.open(SOUNDS);
      const hit = await cache.match(event.request);
      if (hit) return hit;
    }
  } catch {
    cache = null;
  }
  const response = await fetch(event.request);
  if (cache && response.ok) {
    try {
      await cache.put(event.request, response.clone());
      event.waitUntil(retireBanks(cache, event.request).catch(() => {}));
      event.waitUntil(trim(cache, MAX_SOUNDS).catch(() => {}));
    } catch {
      /* the response still counts even if it can't be stored */
    }
  }
  return response;
}

async function camResponse(event) {
  let cache = null;
  try {
    if (await caches.has(ENABLED)) {
      cache = await caches.open(CACHE_NAME);
      const hit = await cache.match(event.request);
      if (hit) return hit;
    }
  } catch {
    cache = null;
  }
  const response = await fetch(event.request);
  if (cache && response.ok) {
    try {
      await cache.put(event.request, response.clone());
      event.waitUntil(retireSheets(cache, event.request).catch(() => {}));
      event.waitUntil(retireReleaseArt(cache, event.request).catch(() => {}));
      event.waitUntil(trim(cache).catch(() => {}));
    } catch {
      /* the response still counts even if it can't be stored */
    }
  }
  return response;
}

// network first, cache as the offline fallback. A navigation to the app page
// stores and matches under one canonical key, so /, /index.html and /?embed=1
// all reach the same shell page offline. The put rides waitUntil so the page
// never waits on the disk write, and a redirected response is never stored:
// a navigation could not replay it.
async function shellResponse(event, key = event.request) {
  let cache = null;
  try {
    if (await caches.has(ENABLED)) cache = await caches.open(SHELL);
  } catch {
    cache = null;
  }
  try {
    const response = await fetch(event.request);
    if (cache && response.ok && !response.redirected)
      event.waitUntil(cache.put(key, response.clone()).catch(() => {}));
    return response;
  } catch (err) {
    const hit = cache && (await cache.match(key, { ignoreSearch: true }));
    if (hit) return hit;
    throw err;
  }
}

// the app page's own paths; a navigation anywhere else on the origin
// (sitemap.xml, robots.txt) must not overwrite the stored shell page
const PAGE_PATHS = [
  new URL("./", self.location).pathname,
  new URL("index.html", self.location).pathname,
];

function isAppNavigation(request) {
  if (request.method !== "GET" || request.mode !== "navigate") return false;
  return PAGE_PATHS.includes(new URL(request.url).pathname);
}

self.addEventListener("fetch", (event) => {
  if (isCamRequest(event.request)) event.respondWith(camResponse(event));
  else if (isSoundRequest(event.request)) event.respondWith(soundResponse(event));
  else if (isAppNavigation(event.request)) event.respondWith(shellResponse(event, "index.html"));
  else if (isShellRequest(event.request)) event.respondWith(shellResponse(event));
});
