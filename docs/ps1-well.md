# The PlayStation's wells and their leaves

How the wells' port is held to the discs' own code:
what its check takes to run, what a pass of it leaves open and what it does not hold, and which readings of the runs its port's unit tests hold are the map's.
How the model, the check and the trace are built is their docstrings' to say:
[tools/oddmap/well.py](../tools/oddmap/well.py), [tools/well_verify.py](../tools/well_verify.py) and [tools/well_trace.py](../tools/well_trace.py).
[ps1-code.md](ps1-code.md) has the interpreter the checks run in and what every port shares.

## The wells, their leaves and their check

- A leaf's flight stands on two routines of the executable's that are no matter of the leaf's, and their models stand apart for the next port:
  the test of a ray against a path's lines, in 24.8 with every product and quotient cut toward zero, in [tools/oddmap/collide.py](../tools/oddmap/collide.py), and the quotient of two 16.16 numbers, in fixed.py beside the product.
  [format-gotchas.md](format-gotchas.md) has where the decomp's are the PC build's.
- `World.tick` is a pass of the engine's loop, which is no routine a check can call.
  Each executable's main loop walks the game's list of objects against the list's live size, so that an object made during a pass has its turn in it, passes over one that is dead or not to update, spends a tick of an object's delay or else calls its update, and takes the dead out afterwards, each one's place handed to the list's last.
  The model makes that pass over a list of its own and so does the check's console, so the order the leaves take their bytes of the dice in is that reading of the loop on both sides, compared with nothing.
- Each leaf is stood in the frame its age gives it and run through the executable's render, and whether the render goes on to the drawing is compared with `render.render`;
  the quad is not, Exoddus's leaf being cut ready from a sheet, a frame the drawing does not take as `render.Console` lays an animation out.
- Two of the runs made up by hand stand the window at the path's origin and let leaves go on its left edge and under its top, where a leaf within a unit past the origin is still on the window, its place being cut toward zero;
  a run made up for that is refused where none of its leaves gets there.
- `python3 tools/well_verify.py --game AO`, or `AE`, takes the discs from the builder's variables or from `--disc`, spreads the cameras over the machine's cores and exits non-zero where a line differs or will not run;
  `--ticks` shortens the placed cameras' runs.
  The discs run and what is left unrun are as for the falling item's check, and each agrees, every routine run being the base's once addresses are masked.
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

## The runs the wells' port is held to

- Three readings in the trace are the map's and live in the tool, not the model:
  a camera is read as freshly loaded, both cursors on the place among its path's objects of the first of its wells that lets leaves go, where an overlay starts them at 4 and 8;
  a well lets leaves go where a fresh game has it do so, told to and on no switch or the one that always reads on;
  and a leaf is its well's own, which the game's list of objects does not say.
- The runs the tests of `tests/unit/well.test.js` over the shipped data are held to are a file the trace writes, `tests/fixtures/well-runs.json` (`--fixture`, which takes the file by its name), generated and never edited by hand.
  The tests read the file and make every run in it, and `tools/tests/test_well.py` writes the file again and compares its bytes, so a model that moves without its file fails the builder's suite and a file that moves without its port the viewer's.
- The rays the port's raycast is held to are a file the trace writes, `tests/fixtures/collide-runs.json` (`well_trace.py --fixture`, which takes the file by its name), generated and never edited by hand.
  The second group, over lines of kinds past 15 and past 31, is the model's alone: the port asks for a line's kind by name, which is its low five bits for every kind a path holds.
- What the port's tests hold over a camera and dice of their own, the rule's over records made up, and what the browser shows, is tied to nothing:
  they are the port's arithmetic on inputs no disc holds, which the runs above hold on the inputs the discs do.
  Neither are a leaf's layer and tint, which the model has from the disc and no run prints, nor the frame it stands in, which is the map's.
- A change to how the console's wells or their leaves are read goes model first, then the check against the discs, then the files written again and their diffs read, and the port last.