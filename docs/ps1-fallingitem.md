# The PlayStation's falling item and its render

How the falling item's port is held to the discs' own code:
its constructor with the render every animated object is drawn by, found by their shape and run beside the models of them over every overlay and placed record, and how the models' runs are the numbers its port's unit tests hold.
[ps1-code.md](ps1-code.md) has the interpreter the checks run in and what every port shares.

## The falling item, the render and their check

- [tools/oddmap/fallingitem.py](../tools/oddmap/fallingitem.py) models the falling item's constructor, which is what decides where one waits:
  a `World` of what it shares with the game (the level and path, the frame counter, whether an item already hums for the rest) and a `FallingItem` as the constructor leaves one, at its record's corner whatever the camera.
  The update, and with it the rumble, the fall and the smash, is not modelled.
- [tools/oddmap/render.py](../tools/oddmap/render.py) models what a waiting item shows, which is no matter of the item's:
  both games draw every animated object through one routine of the executable, the one an object's table of virtual functions names in the slot after its update.
  `bounding` is the frame's rect stood at the object, `side` where the engine finds that rect by the camera's window, `quad` the corners the drawing hands the GPU, and `render` the three as the routine runs them, a quad or nothing.
  A `Sprite` is what the routine reads of an object and a `Stage` what it shares with the game, with the one difference between the games' drawing, that Oddysee's upends no frame.
  [format-gotchas.md](format-gotchas.md) has where the decomp's drawing is the PC build's.
- No address is written down here either.
  `fallingitem.code` takes the update to be the one routine of an overlay that builds both the gain of a fall and the multiplier its hum's period compiles to, the second of which Oddysee's meat saw builds too;
  a table of virtual functions names it, with the executable's render in the slot after;
  and of the routines that build that table's address the constructor is the one that reads through its second argument, a record.
  Of the words the constructor loads by name, the one outside the overlay is the frame counter and the one inside names the item that hums.
  `render.code`, handed the render, takes the test of where a rect lies to be its one callee that makes a single call, the event query, and the drawing to be the one that makes calls and is called again by another callee, the shadow's render, its last call handing a quad to the ordering table;
  the address the render hands the test is the map's, and the one word it loads is the pointer it finds the camera through.
  A shape that is off is refused by naming the part.
- [tools/fallingitem_verify.py](../tools/fallingitem_verify.py) runs the two beside the disc's code, an overlay at a time with its disc's executable:
  every overlay that holds an update, eleven of Oddysee's and fifteen of Exoddus's over its two discs.
  The constructor runs with the two constructors beneath it, and every other call the three make is answered, among them the object's entry in the game's list, the animation the item asks for, its setup and its shadow.
  It builds every record the game places, 21 and 93, read off the path chunks by the executable's own records of them, with the camera whose list holds each, and a record whose camera is not the one the builder's rule files it under is refused.
  Each is built under its own camera and under another, in four levels of which two are Oddysee's farms and one its lines, with and without an item already humming, and every field the model names is compared, with what the constructor stores to outside its object and the table of functions it leaves there.
- The item so built is then drawn by the executable's render, standing in every frame of the chunk of animations its constructor asked for, which is found in the level archives by the table it was set up from and is one to an overlay whatever the level.
  What the render hands the ordering table is compared with the model's quad corner by corner, and the disc's own answer to where the frame's rect lies with the model's.
  The test and the drawing run as the disc's code, the event and the hand-over are answered, and so is everything else the render calls, the colour, the shadow and the dirty rects, with nothing.
- What placed records cannot be relied on to reach is put there.
  Three records are made up: at the other scale, at a scale that is neither, and with a rect left of the path's origin whose sides sum odd.
  And `render.by_hand` stands an object, frame by frame, either side of each edge of the window and off each of its corners, on whole and on half units, at its own scale and two others, mirrored each way;
  half a unit over the left and the top of a window away from the origin, where cutting the screen's position and cutting the world's part ways;
  in the window at each scale that puts a measure of the frame a 65536th either side of where its rounding carries, which is what holds a rounding's 0.499 to the bit;
  with its render's offsets moved;
  and hidden, made in another level, made in another path and under the event that ends a life.
  An overlay's line counts its records, builds, frames rendered and drawn, and scales, and says whether a rect was found on the window and on every side of it.
- `python3 tools/fallingitem_verify.py --game AO`, or `AE`, takes the discs from the builder's variables or from `--disc`, and exits non-zero where an overlay differs or will not run;
  `--overlay` narrows it.
  Oddysee's disc is 88 million instructions and Exoddus's two are 127 million.
  Every disc of [releases.json](../tools/data/releases.json) has been run, as the driver's record of what ran has it ([ps1-code.md](ps1-code.md#every-check-over-the-discs)):
  Oddysee's base and its eight releases, Exoddus's base and its six.
  Each agrees over as many records as the base's, an Oddysee disc in eleven overlays and an Exoddus pair in 21, every routine run being the base's once addresses are masked.
  The update, which is not run, is too but for two numbers of the Spanish Exoddus's, the table and the width of its smash's explosion, an animation that release has its own of.
  Left unrun is what no path record of the executable's names:
  an overlay no path loads ([format-gotchas.md](format-gotchas.md)), and the paths of the test level, whose archive four of the Exoddus releases carry whole.
- What a pass leaves open:
  arithmetic past sixteen bits, which no path's coordinates reach;
  and a rounding's last bit where no frame has an odd measure for it, since only an odd one can be put a 65536th either side of a carry.
  Exoddus's art has one for each of its six roundings and Oddysee's for four of its five, every frame of its items being of an even height.
- What it does not hold:
  that a path's overlay builds the object at all;
  Exoddus's second constructor, which an explosion set makes its rubble with and is handed no record;
  which animation an overlay's items stand in, which is read off the constructor and compared with nothing;
  a frame's texture, its colour on the screen and its place among the layers, the render being compared by its quad's corners alone;
  what the GPU makes of the quad;
  and that the tables the viewer ships are the disc's, which is the build's.
- `tools/tests/test_render.py` and `tools/tests/test_fallingitem.py` hold the two models to frames and records worked by hand, `by_hand` to the places it is to reach, and the two finders to a synthetic executable and overlay and their refusals.
  They guard the models against a slip; only the disc proves them.

## The runs the falling item's port is held to

- [tools/fallingitem_trace.py](../tools/fallingitem_trace.py) prints the two models' run over the tables the viewer ships for a game, as JSON:
  every placed item under the camera the builder's rule files it under, which the check above holds to the discs' own lists, with `placed`, how many there are, `screens`, each screen a waiting item is drawn on with how many, `gone`, each item drawn on some ticks of its wait and not on others, with those ticks, and `leads`, each item its constructor leaves humming for its screen's.
  `--items` adds each item's point, its scale and the rows of its screen each frame of its two arts fills.
- Four readings in it are the map's and live in the tool, not the models:
  the wait (an item on the always-on switch rumbles in its second art from the first tick until its interval is out and any other stands in its first, a frame held for its animation's count of ticks), which art a level's items stand in, the viewer's rule, the rows, the GPU's, which fills short of a quad's right and bottom edges, and which item hums, a screen's items being built together, in their path's order, by a camera that comes to it with none humming.
- The runs are a file the trace writes, `tests/fixtures/fallingitem-runs.json` (`--fixture`), generated and never edited by hand.
  For the sweep of `tests/unit/sprites.test.js` it holds the window watched, how many items each game places, the screens with their counts, the item that comes and goes with its ticks, the items that hum, each game's render offset and where two items wait (`PINNED`).
  For the gate's test in `tests/unit/fallingitem.test.js` it holds the models' run over an item made up on a screen made up (`RECT`, `WINDOW`, `PLACE`):
  the places either side of each edge, the pair at half scale, and the frames a short frame leaves undrawn;
  the test holds that its own item is that one.
  Both read the file, and `tools/tests/test_fallingitem.py` writes it again and compares its bytes, so a model that moves without its file fails the builder's suite and a file that moves without its port the viewer's.
- What the port's tests hold of the fall, the smash and the debris is tied to nothing, the update being unmodelled.
  Neither are the layer and the colour `furniturerules.js` gives an item, which the constructor's model has from the disc and no test of the port holds.
- A change to how the console's falling item or its render is read goes model first, then the check against the discs, then the file written again and its diff read, and the port last.
