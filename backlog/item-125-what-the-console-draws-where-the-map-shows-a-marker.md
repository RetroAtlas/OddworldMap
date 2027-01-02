# 125. What the console draws where the map shows a marker

**Status:** shipped 2027-01-02 · all five, each held to the discs by a row of `tools/object_verify.py` · **Effort:** small to medium each · **Where:** viewer, with one sprite rebuild a game;
a disc machine for each kind's run

**Filed:** 2027-01-01, from a sweep of both games made once the stars over the Stockyards, which the PC build draws none of, turned out to be drawn on the PlayStation.

## What and why

The kinds drawn lately were taken from the catalogue of sounds ([109](item-109-sound-effects.md)), which never asks about one that makes none, and others were passed over on the PC build's word, as waiting on a switch or drawing nothing.
So every placed object the map draws no picture of was built on the discs by its path's own factory, and what its render hands the GPU was read wherever the object is marked to be drawn.
Five more kinds are drawn there with nobody playing.

## Findings

| Kind | Placed | What the console draws |
|---|---|---|
| Hoists that lead off the top of a screen (`hoist_type` 2) | 157 in Oddysee, 247 in Exoddus | little rocks that trickle from them and fall, in Oddysee one every five to fifty updates and sparks in Rupture Farms (`DRPROCK.BAN`, `DRPSPRK.BAN`) |
| Oddysee's bee nests | 4 | the bees about each from its first update, five at three of them and one at the last, before its switch sends the rest |
| Exoddus's train doors | 3 | the door sliding shut as its screen loads, four frames of two updates, and shut from then on (`TRAINDOR.BAN`) |
| Exoddus's gas countdowns | 20 | the whole of its time, standing, in the boards' font |
| Exoddus's meters | 6 of 13 | Bonewerkz's, filled from the start: a gauge of nineteen bars; the Mines' seven draw nothing until something counts |

- The rocks are what the hoist's own card tells a visitor to look for.
- Looked at and right as they are:
  the eight Glukkons that wait for their switch, whose objects are marked as not to be drawn, and the door flames, gas, water, explosion sets and hidden boards, which hand the GPU no picture.
- Each was run for a few seconds on its disc's own code, which `tools/object_run.py` does again for any record of them ([docs/ps1-objects.md](../docs/ps1-objects.md)).

## Sketch

- The nests first, which are one more maker for the brain the sacks and the hole share (`public/js/engine/bees.js`).
- The countdowns write in the font the death clocks do (`public/js/engine/lcd.js`), and the meters want a quad shaded from corner to corner, which the painter has no way to lay.
- The rocks and the doors want their art, gathered into one rebuild a game.
- The 404 hoists are the one kind placed thickly enough to weigh on a paint, which is to be measured on the busiest path.

## Shipped

The nests went with *Fly the bees about Oddysee's nests*, the countdowns with *Write the time on Exoddus's gas countdowns*, the meters with *Show the dials of Exoddus's meters* behind *Let a brain hold shaded polygons*, the train doors with *Slide Exoddus's train doors shut*, and the rocks with *Let rocks trickle from the hoists that lead off their screen*.
Every record the levels place of them, and records an edit can make, hand over the discs' own pictures on the discs' own updates.

- **The polygons are filled by the map and not by the canvas**, whose soft edges would show as seams between nineteen laid side by side, by the rule a console's own captures hold.
- **The rocks' art lies on `Particles`**, as every effect's does, and the doors' apart.
  The one rebuild of Exoddus's `Particles` carries the art two findings of [126](item-126-what-else-parts-from-the-discs.md) want as well.
- **The rocks show with the scenery's filter as well as the hoists' own**, which is off until it is asked for and would have hidden them from everybody.
  Nothing answers where they fall, and an ordinary hoist is still gone with the markers off.
- **They weigh nothing on a paint.**
  The 20 hoists of Oddysee's R1 P15 have some thirty rocks in the air and take 11 microseconds an update between them, half of what the path's other objects do.
- **What only an edit reaches is drawn too**: a countdown or the mine's alarm set going as its screen opens, a hoist moved over the edge of its screen, two train doors on one screen.
- None of the five makes a sound a visitor would hear missing but the bees, and [109](item-109-sound-effects.md) has what each asks for.
