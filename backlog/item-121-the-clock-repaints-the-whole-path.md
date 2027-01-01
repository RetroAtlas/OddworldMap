# 121. The scene's clock repaints the whole path

**Status:** undecided · which of three remedies is worth its code · **Effort:** small to medium · **Where:** viewer

**Filed:** 2027-01-01, from a review of the live map before its defaults turned on, measured again on the tree as it stands.

## What and why

The map opens with its objects drawn and its patrols walking, so the scene's clock runs on every visit, and each of its 30 ticks a second asks for a whole paint.
`paint` in `public/js/painter/render.js` then draws every screen and every record of the path, whether the view shows them or not, and on a path where nothing moves at all.
A phone or a laptop on battery pays that for as long as the page is in front.

## Findings

The share of the main thread the page is busy for, over six seconds at 1280 by 720 and a pixel ratio of 2, in the suite's Chromium with no screen attached:

| View | The clock running | Stopped |
|---|---|---|
| The view the map opens on, R1 P15 | 18% | 0% |
| Exoddus's Mines P4, opened whole | 29% | 0% |
| The same path at zoom 1 | 18% | 0% |
| Exoddus's credits, where nothing moves | 12% | 0% |

- Where anything moves, a quarter to a third of it is the page's own code, and the rest the canvas's work, which a browser with a screen can hand to the GPU:
  the same review read 9% and 18% for the first two in Chrome on a desktop, at an earlier tree.
- At zoom 1 the view holds a few of that path's screens, and costs more than half of what the path whole does.

## The remedies

- **Skip what is out of the view.**
  `paint` already has the view's rectangle on its frame and the effects' text is skipped by it.
  A record's drawn box is known as it is painted, but a brain steps as it is asked for its state, so one skipped catches up in a single ask when it comes into view, and the sound's pass asks for its own.
- **Let the clock stand on a path nothing of moves**, as it stands for a hidden tab, the tick kept.
  What moves is a question to the records the path builds, and an edit or a switch of the filters asks it again.
- **Stop the clock after some minutes without input**, resuming where it stood at the next.
  A map left open on a second screen would stand still, and go silent where the sound is on.

The first helps every paint, panning among them; the second is the cheapest and costs nothing anybody sees.
`npm run pixels` proves that either draws as before at the tick it paints, and no later one.

## Unverified

No phone and no battery was measured, and nothing says how much of a paint each remedy takes away.
