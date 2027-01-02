# 126. What else parts from the discs

**Status:** open · what the map lacks first, each a small change of its own · **Effort:** small each, medium together · **Where:** viewer; a disc machine to hold each

**Filed:** 2027-01-02, from the first run of `tools/object_verify.py` over every type the map draws.

## What and why

`python3 tools/object_verify.py --type <type>` lays what the map draws of every placed record of a type beside what the discs' own code draws of it ([docs/ps1-objects.md](../docs/ps1-objects.md)).
Most types agree to the pixel and are held there.
The rest were run with Abe alive to the right of the screen, each record with the others of its type on its screen and every roll of the dice coming to one, and what parts within their first two seconds is listed here.

## Findings

What the console draws and the map does not:

| Kind | Placed | What is missing |
|---|---|---|
| Exoddus's foot switches | 102 | sparks and a burst of them on the tenth update and every 24 from there, as the switch's light comes round |
| Exoddus's brew machines | 13 | how many brews are left, two digits in the boards' font |
| The flying Sligs | 37 | a puff of exhaust every four updates or so that they fly (`VAPOR.BAN`) |
| Oddysee's Paramites that wait on a web | 6, all on F4 P9 | the thread each hangs by |

What the map draws and the console does not:

- 47 glows of Oddysee's lights, 5 on F2 P2 and 42 on R2 P16: the path's factory for a light there is a bare return (F3.OVL 0x800cc380, RA.OVL 0x800ce740), so none is built.
- The two background animations of BR P8, at 45,325 and 106,324: no file their screen loads holds the resource they ask for, 1206, and each ends on its first update.
- What only just reaches over the edge of a screen, which the console's test of a frame refuses and these rules do not ask for:
  11 of Exoddus's 181 drills, 9 of Oddysee's 43 Paramites and 4 of its 51 bats, a few rows of each.

What both draw, otherwise:

- Five of Oddysee's 19 meat saws start their blade's frames over as it reaches its height, where the map's goes on through them.
- Four falling items of BW P4 fall an update ahead of the map's.
- A Mudokon's first bout: 92 of Oddysee's 110 go on scrubbing where the map's turn about, and the first bout of 118 of Exoddus's that chisel is eleven updates shorter than the map's.
  The orbs about eleven of Oddysee's that chant start on another frame.
- Somewhere in those two seconds, 102 of Exoddus's 281 Sligs and 18 of Oddysee's 144, 16 of Exoddus's 72 Slogs, 14 of its 189 Fleeches, 6 of its 21 Greeters, 57 more of its 379 Mudokons, and one each of its Glukkons and its Scrabs.

Oddysee's other Sligs, Slogs and Scrabs, Exoddus's Slurgs, Paramites, Glukkons and Scrabs, and the Glukkons behind the glass of the Board Room agree.

## Sketch

- The foot switches and the brew machines are the two a visitor would miss: the sparks are those a strike throws already, with a burst, and the digits are in the font the boards and the clocks write in.
- The sheets carry the art of the switches' burst and of the Sligs' exhaust already (`DeathFlare_2` and `Vaporize_Particle` in `SHIPPED_AHEAD`), so neither needs a rebuild.
- The lights and the background animations are left undrawn by what the path builds and its screen loads, a fact of the path rather than of the record, as the stars over the Stockyards are (`starlit`).
- A kind goes into `HELD` as it agrees, and what [docs/ps1-objects.md](../docs/ps1-objects.md) says of it goes.
