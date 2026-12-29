# 119. Seams for the computations a browser test still holds

**Status:** open · each is a job of its own, taken when its module is next worked on · **Effort:** small each: a seam, a unit test and the browser assertion retired · **Where:** viewer

**Filed:** 2026-12-21, from the list [docs/testing.md](../docs/testing.md) kept of them.

## What and why

A check lives where what it checks is computed: a unit test holds anything a module computes, and a browser test only what only a browser shows.
Where a DOM-bound module computes something no unit test can reach, a browser test holds it, at a browser test's cost on every run.

## The computations

A computation in a DOM-bound module that no unit test can reach stays in the browser until the module gives it a seam, and the commit that adds or keeps such an assertion says so;

- `export.js`'s file names (the graph's come from `graphsvg.js`, which `graphsvg.test.js` holds),
- the object permalink's origin in `navigate.js`,
- the picker's placing of an added object on one of the path's screens in `editpanel.js`,
- the Display store's drop-at-default rule in `sidebar.js`,
- the carried copy and the records it draws (`holding` in `render.js`),
- the records a frame of the running clock leaves stepped, each with its screen (`paintSprites` in `spritepaint.js`),
- the landing ring standing still while motion is reduced (`animateFlash` in `render.js`, `paintFlash` in `overlays.js`),
- a body that failed asked for again on a press (`bytesFor` in `sound.js`)
- and the audio graph (`mixer` in `ui/audio.js`, which is nothing without a browser's audio context) are held that way, but for what `mixer.test.js` holds over a stand-in for a context:
  a bus's count of a voice whose source says twice that it has ended, which no browser does when asked, and the nodes a voice is played through by what it is handed.

## Closing one

The module hands the computation out as a function a unit test calls in bare Node, a unit test holds it, and the browser assertion that replayed it is retired as a replay is:
the code it protected is disabled first and the unit test seen to fail.
