# The PlayStation's hint fly

How the hint fly's port is held to the discs' own code:
which of its numbers are a disc's and which the model's, what its check takes to run, what a pass of it leaves open and what it does not hold, and which readings of the runs its port's unit test holds are the map's.
How the model, the check and the trace are built is their docstrings' to say:
[tools/oddmap/hintfly.py](../tools/oddmap/hintfly.py), [tools/hintfly_verify.py](../tools/hintfly_verify.py) and [tools/hintfly_trace.py](../tools/hintfly_trace.py).
[ps1-code.md](ps1-code.md) has the interpreter the checks run in and what every port shares.

## The hint fly's model and its check

- The dice, the alphabet and the messages are a disc's own (`tables`), as are the three numbers a word is laid out and held by, read off its code (`spelling`):
  a step of a letter's grid, a letter's cell and the hold.
  The engine's quarter wave and the routines' other numbers, the swarm at rest and the pause before a word among them, are the model's constants, as they are the viewer's, so a disc where one differed would fail the check rather than pass on a number of its own.
- The model keeps for each sound the pitch that reaches its voice:
  the one its fly gives it, one the player rolls over the sound's own range where the fly gives none, and none at all where the fly gives a pitch of zero, the player changing no voice then.
  The check holds it to the disc's as the semitones and 128ths that `bend` in [voice.py](../tools/oddmap/voice.py) makes of it, which is what the change is handed.
- `python3 tools/hintfly_verify.py` takes the disc from `$ODDWORLD_DISC_AO`, or a release's image by `--disc`, spreads the messages over the machine's cores and exits non-zero where an overlay differs or will not run;
  `--overlay` and `--message` narrow it.
  Every Oddysee disc has been run, the base's and the eight releases' ([releases.json](../tools/data/releases.json)), as the driver's record of what ran has it ([ps1-code.md](ps1-code.md#every-check-over-the-discs)), and each agrees in all of its eleven overlays, on the base's numbers but for Abe a GoGo, which agrees on its own;
  each runs all 36 messages but the Spanish edition, which leaves unrun the one whose comma its alphabet has no letter for.
- What a pass leaves open:
  two steps of the console's that change nothing in any state a run reaches, the scatter stopping at the first fly already looping and the flies a word leaves over being set looping as it forms, which the model keeps because the disc has them;
  what the dice never give a looping fly's sound, the dice being a table:
  the fly's three rolls take three bytes running, 60 of the table's places roll the sound at all, and none of them is two before the byte that rolls a pitch of none, which the player would still hand the voice, or before the two that would tell the range it rolls over from one a pitch shorter, so those are held over dice made up in `tools/tests/test_hintfly.py` and by `tools/voice_verify.py`, which rolls the sound's row from every place of the disc's;
  and what no message run on any disc reaches, a letter outside the alphabet, a word of nothing inside a message and arithmetic past its range, which `tools/tests/test_hintfly.py` holds instead.
- What it does not hold:
  that a path's overlay builds the object at all, which is its factory table's matter;
  where the constructor puts the point;
  the event that marks the object dead, which the update asks for before all else and the check answers with none;
  a sprite's frame, layer and blend, the render being compared by its corners alone;
  what the library makes of a key-on or of a change of pitch, both answered here and run in the voice's check ([ps1-voice.md](ps1-voice.md));
  and that the tables the viewer ships are the disc's, which is the build's.

## The runs the port is held to

- `tests/unit/hintfly.test.js` holds the viewer's brain to the trace's runs:
  the test's `run(hint(id, at, screen, seed, tables), ticks, flips, shots)` is `hintfly_trace.py <id> <ticks> --chant <flips> --shots <shots> --seed <seed>`, with `--at` the hint's point less its screen's corner and `--release jp` where the tables are the Japanese release's, whose dots, cells and hold are its own;
  `line`, `sum`, `rolls`, `own`, `dice`, `shots` and `sounds` mean the same on both sides and the test's `words` are the ticks of the tool's;
  and the two swarms at rest are `--shots` with no `--chant`, under any message.
- The chant it runs under is the map's and lives in the tool, not the model:
  a hint with no message hears none, and one that has spelled every word of its message lets go by itself as the last word's hold ends and is heard again once the swarm is at rest, where the console's goes on while Abe chants.
  The word a run's sounds stand under is the tool's as well:
  the model has the number an overlay passes for the flies' sound, and the tool names the row the decomp's table of effects has in that place ([decomp.md](decomp.md)).
  The frame a fly's sprite shows, its layer and its blend are the viewer's own too, and come from no run.
- The runs are a file the trace writes, `tests/fixtures/hintfly-runs.json` (`--fixture`), generated and never edited by hand, a run a line.
  The test reads the file and holds the port's run of each to it whole, and `tools/tests/test_hintfly.py` writes the file again and compares its bytes, so the builder's suite fails when the model moves without its file and the viewer's when the file moves without the port, with no disc.
  `rolls` folds both dice cursors after every tick because where they end hides a roll that differs and is made up later.
  What the test holds over dice of its own, a looping fly's pitch rolled as none, a bound fly's given as none and the last byte of each range, which the shipped dice never roll the first fly, the model's own test works by hand.
- A change to how the console's hint fly is read goes model first, then the check against the disc, then the file written again and its diff read, and the port last.