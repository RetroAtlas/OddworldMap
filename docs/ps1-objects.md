# An object run whole on the discs' code

How an object of a game is run on the discs' own code with nobody playing:
what of the engine is there for it and what is answered in its place, what a run does not show for that, and how one is asked.
Then how what the map draws is held to such runs, which types are held and why each other is not.
How the runner and the check are built is their docstrings' to say:
[tools/oddmap/world.py](../tools/oddmap/world.py), [tools/object_run.py](../tools/object_run.py) and [tools/object_verify.py](../tools/object_verify.py), with [tools/objects.js](../tools/objects.js) for the map's side.
[ps1-code.md](ps1-code.md) has the interpreter it runs in and what every port shares, and [ps1-listing.md](ps1-listing.md) how the code a run goes through is read.

## What a run is

- A screen of a path is laid out as its camera finds it: the path's overlays over the executable, and its chunk in memory, with its records and its collision lines where the engine looks for them.
  The record goes through its path's own factory, and a tick is the engine's:
  every object's update in the order they were made, one made on the way among them, then the step of every animation, then the render of each object marked to be drawn.
- What is told of a tick is what the renders hand the GPU, a primitive at a time as the render leaves it, with its corners, its colour, its layer and its blending, and a frame's with the animation it is of.
  The calls made for a sound and the bytes taken of the dice are told beside them.
- So a run needs no model and no port, and is the first thing to ask of an object nothing is known of:
  whether its path builds it at all, what shows of it with nobody playing, when it asks for a sound, and what a field of its record changes.
  `python3 tools/object_run.py --game AE BA 1 TrainDoor` is one, and its help lists what it takes:
  a record by its place, its fields set otherwise, its corner stood elsewhere on its screen, switches on, and dice that all come to one number.
- It runs on the base discs alone.
  The engine's routines that are answered are named by their addresses there, and a release links its own elsewhere.

## What a run does not show

- **The rest of the screen.**
  One record is built, so an object that looks at its neighbours meets none: a claw no flares to carry, a lift no other stop.
  `World.build` takes each record of a screen in its turn where that is to be seen.
- **Abe.**
  He stands far to the left of the path and below it, alive, and answers every call with nothing but where he is.
  Some creatures are put to sleep by that:
  a Slog more than 750 units across from him or 390 down is neither stepped nor drawn (M3.OVL 0x800b92e4), and neither are the Scrabs and the Paramites, so `--abe -300 -140` stands him off the corner of the screen for them.
  Others turn to his side, as a Paramite and a sling Mudokon do.
- **The dice, past a sound.**
  A call for a sound is answered where it is made, and the rolls the console makes beneath it, its volume and its pitch, are not.
  Every roll after the first is so another than the console's, and an object that rolls for more than its sound is run with `--dice`, each at a few bytes, or held for what no roll moves.
- **What the GPU makes of a picture.**
  Its texels are not read, nor its palette, so two that differ in those alone are told alike.
  What a screen of text is clipped to, which is a setting of the GPU's and no picture, is left out.
- **The shadows creatures cast**, whose file is kept from them, and the colour a sprite takes of a shadow zone it stands in, which is never looked up.
- **A file a path's code loads by another way than the routines answered**, which the run names at its end as asked for and in no file its screen loads.

## What the map draws, held to it

- `python3 tools/object_verify.py --game AO`, or `AE`, runs every record a level places of the types its table (`HELD`) names and tells what the map draws of the same record at the same tick, and the two are to hand over the same pictures, for a second and a half of every record.
  It takes about a minute a game on a machine with many cores, exits non-zero where a held type parts, and is one of the checks `disc_checks.py` runs ([ps1-code.md](ps1-code.md#every-check-over-the-discs)).
  `--type` takes any type the map draws, held or not, which is how a rule or a brain is looked at while it is written.
- The types drawn last are held over records made up as well (`made`), a field at a time and over every edge of their screen on both planes, as an edit can put them, and a new kind's row says so too.
- A pass says nothing of the texels, the palette or the order within a layer, nor of the sounds, which [the census](ps1-soundcalls.md) holds.
- Where the two are let differ, each by a flag of the type's row:
  - what the console's raycast stands a row higher than the map's, or a column aside ([122](../backlog/item-122-the-row-a-raycast-stands-an-object-on.md));
  - the beam of a motion detector and the gas a countdown lets in once it is out, which the map leaves out, and the flashes of a tortured Mudokon's whole screen, left out for the harm flashes that fast can do;
  - a lift, which the map draws by its shaft's start alone and on every screen it reaches, where a run of one of its stops builds it at that stop.
- And the records of a held type that are passed over (`but`), by their path or by a field:
  - the moving bombs on a sloped track ([123](../backlog/item-123-the-consoles-walk-on-a-sloped-track.md));
  - the Scrabs of D2 P8 and D7 P11, which stand on a lift that another stop draws on the map;
  - a hole whose bees chase Abe and a Mudokon that gives Abe its ring, which wait for him on the map;
  - a hoist that keeps to its screen, of which the factory makes nothing;
  - and the lights of two paths, two background animations, the falling items of BW P4, a Glukkon of BR P16, the Scrabs of two Mudanchee paths and the Paramites of F4 P9, some of which the map has otherwise ([126](../backlog/item-126-what-else-parts-from-the-discs.md)).
- Not held, and why:
  - the wells, the hint flies and the LCD screens, which have checks of their own ([ps1-well.md](ps1-well.md), [ps1-hintfly.md](ps1-hintfly.md), [ps1-lcd.md](ps1-lcd.md));
  - the doves, the bird portals and the electric walls, which a random draw places;
  - Abe, whom a run stands in for;
  - and the types [126](../backlog/item-126-what-else-parts-from-the-discs.md) has something otherwise of, which `--type` tells record by record.
- A creature goes by the others of its type on its screen, which set it aside from them as it is built, so its row builds them with it (`beside`), as `STANDS` builds the shut trap doors whatever is stood on.
  Exoddus's Glukkons and Sligs are told in another colour than the map's, the console keeping their tint in their palette, which `tinted` passes over.
