# 122. The row a raycast stands an object on

**Status:** open · every object its constructor drops onto a floor by the console's own raycast, in one change · **Effort:** small in code, wide in what it moves:
some 3,500 pictures by a row, and every placement a test pins · **Where:** viewer;
a disc machine to hold each kind

**Filed:** 2027-01-01, from the runs that held the kinds of object the map had no brain for to the discs ([109](item-109-sound-effects.md)).

## What and why

Whatever rests on a floor is put there by the raycast its constructor makes.
The console keeps that in 24.8 and cuts its products and quotients short, so the crossing comes out a few 256ths over the line, and the render cuts the point to a whole row:
the picture stands on the row above the floor's own.
The map's `raycastDown`, `raycastDiag` and `raycast` are exact, so it stands a row lower there than in the game.

A row is little to see and much to count: it is most of what rests on a floor in either game, and the last thing between a screenshot of the map and the console's own frame.

## Findings

- `raycastFixed` in `public/js/engine/collide.js` is the disc's routine, ported and held for the wells' leaves.
  With it in the constructors' place 580 of Oddysee's 3,107 pictures and 2,977 of Exoddus's 5,652 stand on another row, always the one above.
  The bird portals lead in both (308 and 693), then Exoddus's Mines (456), levers (310), slam doors (185), doors (157), UXBs (126), Slurgs (120) and work wheels (111), and the Mudokons and Sligs of both (401 and 324).
  The moving bombs of both games and Oddysee's sling Mudokons move a column too.
- Run on the discs, 244 objects on fifteen paths, of nine kinds in Exoddus and eight in Oddysee, each built by its path's own factory:
  the console stands 243 on the row the ported raycast gives, and 34 on the map's.
  The last, Rupture Farms' Mudokon at 7646,296, stood at no height in the run, which built it with none of its screen: it stands on a trap door its camera builds before it.
- What is held to its screen by the test of a frame is refused a frame a row sooner by it, which is the one place the two disagree for the lift Mudokon.

## Sketch

- The rules' raycasts go through `raycastFixed`, its answer kept with its fraction, as the console keeps the object's point.
- A brain's own raycasts, where a walker falls or is stood again, are read on the disc kind by kind before they follow.
- `npm run pixels` names the views that move, and each is to move by the row alone.
