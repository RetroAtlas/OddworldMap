# The PlayStation's falling item and its render

How the falling item's port is held to the discs' own code:
what its check takes to run and the discs it has run, what a pass of it leaves open and what it does not hold, and which readings of the runs its port's unit tests hold are the map's.
How the models, the check and the trace are built is their docstrings' to say:
[tools/oddmap/fallingitem.py](../tools/oddmap/fallingitem.py), [tools/oddmap/render.py](../tools/oddmap/render.py), [tools/fallingitem_verify.py](../tools/fallingitem_verify.py) and [tools/fallingitem_trace.py](../tools/fallingitem_trace.py).
[ps1-code.md](ps1-code.md) has the interpreter the checks run in and what every port shares.

## The falling item, the render and their check

- The update, and with it the rumble, the fall and the smash, is not modelled.
- [format-gotchas.md](format-gotchas.md) has where the decomp's drawing is the PC build's.
- `python3 tools/fallingitem_verify.py --game AO`, or `AE`, takes the discs from the builder's variables or from `--disc`, and exits non-zero where an overlay differs or will not run;
  `--overlay` narrows it.
- Every disc of [releases.json](../tools/data/releases.json) has been run, as the driver's record of what ran has it ([ps1-code.md](ps1-code.md#every-check-over-the-discs)):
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

## The runs the falling item's port is held to

- Four readings in the trace are the map's and live in the tool, not the models:
  the wait (an item on the always-on switch rumbles in its second art from the first tick until its interval is out and any other stands in its first, a frame held for its animation's count of ticks), which art a level's items stand in, the viewer's rule, the rows, the GPU's, which fills short of a quad's right and bottom edges, and which item hums, a screen's items being built together, in their path's order, by a camera that comes to it with none humming.
- The runs are a file the trace writes, `tests/fixtures/fallingitem-runs.json` (`--fixture`), generated and never edited by hand.
  The tests of `tests/unit/sprites.test.js` and `tests/unit/fallingitem.test.js` read the file, and `tools/tests/test_fallingitem.py` writes it again and compares its bytes, so a model that moves without its file fails the builder's suite and a file that moves without its port the viewer's.
- What the port's tests hold of the fall, the smash and the debris is tied to nothing, the update being unmodelled.
  Neither are the layer and the colour `furniturerules.js` gives an item, which the constructor's model has from the disc and no test of the port holds.
- A change to how the console's falling item or its render is read goes model first, then the check against the discs, then the file written again and its diff read, and the port last.