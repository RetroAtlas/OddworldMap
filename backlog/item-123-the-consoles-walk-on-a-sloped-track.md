# 123. The console's walk on a sloped track

**Status:** open · Oddysee's bats and moving bombs first, whose routine is read · **Effort:** small · **Where:** viewer; a disc machine for Exoddus's routine

**Filed:** 2027-01-01, from the walk that leads a swarm of bees up its track ([109](item-109-sound-effects.md)).

## What and why

What rides a line goes a stride further along it on every update, and the console works out how far that is from the line's length, by a root taken in six steps that comes out over the true one on a short line.
So it goes slower up and down a slope than along the flat, and the map's `moveOnLine`, which takes the whole stride, runs ahead of it.
No floor of either game slopes; the tracks the bats and the moving bombs ride do.

## Findings

- The routine is Oddysee's executable's (EXE 0x80066b18), ported as `moveOnLineFixed` in `public/js/engine/linewalk.js` for the bees and the lift Mudokon and held there to random walks over made-up lines.
  It falls short only on a line of at most 180 units across and down together, by 4% on a slope of 60 by 30, and keeps 16.16 throughout, so a long line costs a fraction a step.
- With it in `moveOnLine`'s place 47 of Oddysee's 51 bats and 9 of its 35 moving bombs are off their place on the map by a unit or more within a minute, the furthest by 363.
- Nine bats were run on the disc, the four of the Stockyards' first path and five of Scrabania's sixth: with the console's walk the map has each on the same spot at every update, to the last fraction.
  With its own, those of the Stockyards are a unit off by the fiftieth update and up to 363 units off within 200, and one of Scrabania's by the 342nd.
- Four of Exoddus's moving bombs ride such tracks too.
  Its routine is unread.

## Sketch

`moveOnLine` takes the console's walk for Oddysee, in raw 16.16 in and out, and for Exoddus once its own is read and run.
The walkers' lists (`node tools/walkers.js`) and the sounds stated by where a walker stands (`node tools/stated.js`) are made again with it.
