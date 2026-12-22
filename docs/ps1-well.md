# The PlayStation's wells and their leaves

How the wells' port is held to the discs' own code:
the wells' routines with their leaves, found by their shape and run beside the model of them over every camera whose wells let leaves go, with the raycast and the quotient a flight stands on, and how the model's runs are the numbers its port's unit tests hold.
[ps1-code.md](ps1-code.md) has the interpreter the checks run in and what every port shares.

## The wells, their leaves and their check

- [tools/oddmap/well.py](../tools/oddmap/well.py) models a well's constructor and update and a leaf's:
  a `World` of what a camera's wells and their leaves share with the game (the dice and the two cursors into them, the wells' and the leaves', the path's lines, the camera's window, Abe's start, the switches written on and the list of objects), a `Well` as its constructor leaves one over a record, a `Leaf` as its constructor leaves one let go, and `update` a tick of either.
  A leaf's flight stands on two routines of the executable's that are no matter of the leaf's, and their models stand apart for the next port:
  the test of a ray against a path's lines, in 24.8 with every product and quotient cut toward zero, in [tools/oddmap/collide.py](../tools/oddmap/collide.py), and the quotient of two 16.16 numbers, in fixed.py beside the product.
  [format-gotchas.md](format-gotchas.md) has where the decomp's are the PC build's.
- `World.tick` is a pass of the engine's loop, which is no routine a check can call.
  Each executable's main loop walks the game's list of objects against the list's live size, so that an object made during a pass has its turn in it, passes over one that is dead or not to update, spends a tick of an object's delay or else calls its update, and takes the dead out afterwards, each one's place handed to the list's last.
  The model makes that pass over a list of its own and so does the check's console, so the order the leaves take their bytes of the dice in is that reading of the loop on both sides, compared with nothing.
- No address is written down.
  `well.code` takes the leaf's update to be the one routine of an overlay that hands a call 0xCCCC as its third argument and takes 127 from a number:
  the four fifths of its speed a leaf keeps, and the middle of a byte of jitter.
  A table of virtual functions names it, with the executable's render in the slot after;
  of the routines that build that table's address the leaf's constructor is the one another calls, and its caller is the well's update, which a table of its own names;
  of the routines that build that one's address the well's constructor is the one that calls into the overlay, its two inits.
  What they reach for in the executable is told by the order they call it in.
  The leaf's constructor makes eight calls: its base's constructor, the resource, the animation's setup, the product twice, the roll of the engine's dice twice, and the sound.
  Its update makes eight:
  the product twice, the quotient and the product, twice over, then the raycast and the test of a point by the camera's window, and the one word it loads from outside the overlay is the pointer to the path's lines.
  The well's update makes five:
  it opens on the event query, the one the render's test makes, and ends on the allocation and the leaf's constructor, and the switch states are the table a signed byte is loaded from by an index, by the update itself in Oddysee and in Exoddus by the one of its calls between that makes none.
  The one call the inits make beyond those is Exoddus's query of Abe's start, and each update loads one byte of its overlay by name, its cursor.
  A shape that is off is refused by naming the part.
  Eleven of Oddysee's overlays hold the routines and 53 of Exoddus's over its two discs, under 37 names.
- [tools/well_verify.py](../tools/well_verify.py) runs the model beside the disc's code a camera at a time:
  every well the camera's list holds, built by the overlay's constructor from its record's own bytes with the executable's constructors beneath it, then a pass of the loop for each of 1,024 ticks, four turns of the dice, each camera from the memory the disc loads, so that no run leans on the one before it.
  The updates and the leaf's constructor run as the disc's code, with the engine's product and quotient, its roll of the dice, its raycast and its test of a point.
  Answered are the event, with none;
  the allocation, with room of the tool's;
  the resource a leaf asks for, with the chunk of its animation, and the one a well asks for, with none, so that a well is built without its art;
  the animation's setup;
  the sound, the two rolls it is handed having run;
  the query of Abe's start, with the one given;
  and whatever else a constructor of the executable's calls.
- After the constructors and after every tick it compares both cursors, how many objects the list holds, each one's kind and its table of functions, and every field the model names:
  a well's scale, its switch, what it is told, its leaves' point and its exit's speeds, and a leaf's delay, place, speed, scale, layer, plane and tint, whether it has come to rest, the level and path it was made in and its render's offsets.
  Each leaf is then stood in the frame its age gives it and run through the executable's render, and whether the render goes on to the drawing is compared with `render.render`;
  the quad is not, Exoddus's leaf being cut ready from a sheet, a frame the drawing does not take as `render.Console` lays an animation out.
- A game's cameras are the ones whose wells let leaves go in a fresh game, 38 of Oddysee's and 126 of Exoddus's, read off the path chunks by the executable's own records of them, with the camera whose list holds each well, and each starts both cursors on the map's seed for it, the place among its path's objects of the first such well.
  A camera is run once: the cameras are dealt in turn over the overlays that hold the routines, so that every overlay runs a few, and `--overlay` runs them all in the ones it names.
- What placed records do not reach is put there by hand.
  A well of each type is run alone in its camera from a byte of the dice that lets a leaf go at once:
  with a leaf field set, each and both;
  told to let leaves go by 2 and by -1, and told not to;
  on the switch that always reads on, on another read off and written on, and on the table's last;
  at its other scale and at one that is neither;
  with its rect left of the path's origin, its sides an odd sum;
  in Exoddus with a leaf's point past sixteen bits from Abe's start;
  and, where the type has an exit, with one that leads down, at either scale, stands still, holds odd speeds or barely moves.
  Abe is started away from the path's origin under each, which Oddysee's wells are to take no notice of.
  Two more stand the window at the path's origin and let leaves go on its left edge and under its top, where a leaf within a unit past the origin is still on the window, its place being cut toward zero;
  a run made up for that is refused where none of its leaves gets there.
  And each disc's quotient and raycast are asked directly for what a flight cannot be relied on to throw them:
  the 320 pairs of `fixed.by_hand`, sizes under a whole and past it over divisors either side of 24 bits, up to a quotient past 32, under each pair of signs, and the 29 rays of `collide.by_hand`, across floors of both planes, a slope and a floor above zero, on a line's ends and a 64th off them, where a floor that starts at zero is landed on from before its start and one further on is not, and over lines of kinds past 15 and past 31, which a mask asks for by their low five bits.
- An overlay's line counts its cameras and the wells made up, their wells and ticks, the leaves let go, the ones come to rest and the ones ended on a floor of the plane in front, the ticks flown within a unit past the origin and the ticks drawn;
  a disc's line counts the pairs and rays it was asked.
- `python3 tools/well_verify.py --game AO`, or `AE`, takes the discs from the builder's variables or from `--disc`, spreads the cameras over the machine's cores and exits non-zero where a line differs or will not run;
  `--ticks` shortens the placed cameras' runs.
  Oddysee's disc is 410 million instructions and Exoddus's two are 1.7 billion.
  The discs run and what is left unrun are as for the falling item's check, and each agrees over as many cameras as the base's, an Oddysee disc in twelve lines, its eleven overlays' and its arithmetic's, and an Exoddus pair in 55, 53 overlays' and each disc's arithmetic's, every routine run being the base's once addresses are masked.
- What a pass leaves open:
  an object dead before its turn in a pass, which the loop passes over and no well or leaf can be;
  a switch off the table's 256, where the console reads whatever lies there and the model refuses;
  and a leaf at a scale that is neither of the two a well has.
- What it does not hold:
  that a path's overlay builds a well at all, and the point its factory hands one, the record's corner and in Exoddus five lower, which is read off the factories and handed to both sides, Exoddus's lying in a second overlay loaded beside the first;
  the pass of the loop, as above;
  the cursors a camera starts from, which in the game are wherever the cameras before it left them;
  the engine's dice, whose two rolls for a leaf's sound run and are compared with nothing;
  the frame a leaf stands in, its texture and its colour on the screen;
  a well's own art;
  and that the tables the viewer ships are the disc's, which is the build's.
- `tools/tests/test_well.py` holds the model to wells and leaves worked by hand, `code` to a synthetic overlay and executable and their refusals, and what the tool adds to the model;
  `test_collide.py` and `test_fixed.py` hold the raycast and the quotient to rays and numbers worked by hand.
  They guard the models against a slip; only the disc proves them.

## The runs the wells' port is held to

- [tools/well_trace.py](../tools/well_trace.py) prints the model's runs over the tables the viewer ships for a game, as JSON.
  Given the game alone it watches every camera whose wells let leaves go for 1,024 ticks:
  `wells` and `cameras`, how many there are, `screens`, how many cameras hold one such well, two, three and four, `made`, the leaves let go, `flown`, how many leaves the ticks end with between them and the sums of their x and y, `never`, the wells none of whose leaves outlives the tick that makes it, `down`, the wells whose leaves leave downward or level, and `grounded`, the others one of whose leaves never rises above where it is let go.
  Given a level, a path and the places of wells among the path's objects, it prints those wells' own leaves at the ticks `--ticks` names, each its x and y in 16.16 in the order of the game's list, and by tick how many they are with the sums of their x and y.
- Three readings in it are the map's and live in the tool, not the model:
  a camera is read as freshly loaded, both cursors on the place among its path's objects of the first of its wells that lets leaves go, where an overlay starts them at 4 and 8;
  a well lets leaves go where a fresh game has it do so, told to and on no switch or the one that always reads on;
  and a leaf is its well's own, which the game's list of objects does not say.
- The runs the tests of `tests/unit/well.test.js` over the shipped data are held to are a file the trace writes, `tests/fixtures/well-runs.json` (`--fixture`, which takes the file by its name), generated and never edited by hand.
  Of the sweeps it holds the run's length, the wells and the cameras, the leaves let go, forty a well, the screens by their wells, the three lists of wells, and every leaf at every tick, counted and its place summed, which a leaf flown otherwise on any camera would move;
  of the console's own numbers, five flights of a well's first leaf move by move (`FLIGHTS`) with the last tick two wells fly none at, the place a leaf is drawn at under Oddysee's offset, and the sums of two cameras of several wells (`SUMS`).
  The tests read the file and make every run in it, and `tools/tests/test_well.py` writes the file again and compares its bytes, so a model that moves without its file fails the builder's suite and a file that moves without its port the viewer's.
- The rays the port's raycast is held to are a file the trace writes, `tests/fixtures/collide-runs.json` (`well_trace.py --fixture`, which takes the file by its name), generated and never edited by hand:
  the lines of the first group of `collide.by_hand` and its 24 rays, of those the check asks each executable for, each with the kinds of line it asks for and where the model has it cross.
  The `raycastFixed` test of `tests/unit/collide.test.js` reads the file and asks the port for every ray in it, and `tools/tests/test_collide.py` writes the file again and compares its bytes.
  The second group, over lines of kinds past 15 and past 31, is the model's alone: the port asks for a line's kind by name, which is its low five bits for every kind a path holds.
- What the port's tests hold over a camera and dice of their own, the rule's over records made up, and what the browser shows, is tied to nothing:
  they are the port's arithmetic on inputs no disc holds, which the runs above hold on the inputs the discs do.
  Neither are a leaf's layer and tint, which the model has from the disc and no run prints, nor the frame it stands in, which is the map's.
- A change to how the console's wells or their leaves are read goes model first, then the check against the discs, then the files written again and their diffs read, and the port last.
