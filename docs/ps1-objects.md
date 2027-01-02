# An object run whole on the discs' code

How an object of a game is run on the discs' own code with nobody playing:
what of the engine is there for it and what is answered in its place, what a run does not show for that, and how one is asked.
How the runner is built is its docstrings' to say: [tools/oddmap/world.py](../tools/oddmap/world.py) and [tools/object_run.py](../tools/object_run.py).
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
  He stands far to the left of the path and below it, and answers every call with nothing but where he is.
  Some creatures are put to sleep by that:
  a Slog more than 750 units across from him or 390 down is neither stepped nor drawn (M3.OVL 0x800b92e4), and neither are the Scrabs and the Paramites, so `--abe -300 -140` stands him off the corner of the screen for them.
- **The dice, past a sound.**
  A call for a sound is answered where it is made, and the rolls the console makes beneath it, its volume and its pitch, are not.
  Every roll after the first is so another than the console's, and an object that rolls for more than its sound is run with `--dice`, each at a few bytes, or held for what no roll moves.
- **What the GPU makes of a picture.**
  Its texels are not read, nor its palette, so two that differ in those alone are told alike.
  What a screen of text is clipped to, which is a setting of the GPU's and no picture, is left out.
- **The shadows creatures cast**, whose file is kept from them, and the colour a sprite takes of a shadow zone it stands in, which is never looked up.
- **A file a path's code loads by another way than the routines answered**, which the run names at its end as asked for and in no file its screen loads.
