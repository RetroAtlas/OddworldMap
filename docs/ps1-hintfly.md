# The PlayStation's hint fly

How the hint fly's port is held to the discs' own code:
its routines, found by their shape and run beside the model of them over every overlay and message, and how the model's runs are the numbers its port's unit test holds.
[ps1-code.md](ps1-code.md) has the interpreter the checks run in and what every port shares.

## The hint fly's model and its check

- [tools/oddmap/hintfly.py](../tools/oddmap/hintfly.py) holds the model:
  a `World` of what the swarm shares with the game (the frame counter, the chant, the sounds asked for, each with the pitch the engine's player gives its voices, the dice and the two cursors into them), and a `HintFly` built as the constructor leaves one, with `update` a tick and `sprites` the corners the render draws from.
  Its fields carry the names the check compares by.
  The dice, the alphabet and the messages are a disc's own (`tables`), as are the three numbers a word is laid out and held by, read off its code (`spelling`):
  a step of a letter's grid, a letter's cell and the hold.
  The engine's quarter wave and the routines' other numbers, the swarm at rest and the pause before a word among them, are the model's constants, as they are the viewer's, so a disc where one differed would fail the check rather than pass on a number of its own.
- No address is written down.
  `code` finds the routines in an overlay by their shape, since each of the base disc's eleven overlays links them somewhere else and a release links its executable differently too:
  the routines that spell build the alphabet's address less the first letter's code;
  of those the update is the one a table of virtual functions names, with the render in the slot after it;
  the update calls the one that forms a word;
  its other callees are the flies' tick and, making no call, a fly's setup;
  and the one that measures the longest word is the speller called by what also sets a fly up, the constructor.
  Outside the overlay the update calls only the event query and loads only the frame counter, and the render calls the engine's drawing and loads one pointer.
  The flies' tick passes the literal 60 to the routines that make a sound, which all call the engine's player;
  of what the player calls, the one the flies' routines call too is the roll of the dice, and of the two others the first is the library's key-on and the second its change of a voice's pitch, and the one word it loads is where its sounds are kept.
  A shape that is off in one of those is refused by naming it.
  The sound routines are gathered only to reach the player, and of the engine's drawing only the call handed each fly's sprite matters to the check, its loss showing as sprites that never come.
- `spelling` reads the numbers off the routines `code` finds.
  The routine that forms a word calls the roll of the dice and one other routine of the executable, the engine's product, which it hands a step of a letter's grid, one constant at both its calls, for a dot's column and for its row;
  of what it steps a register on by in place, the stack and the address of the alphabet apart, the one number above one is a letter's cell;
  and the one number the update adds to the frame counter between forming a word and the next jump is the hold.
  A shape that is off in one of those is refused by the part as well.
  `spellings` gives them for every overlay of a disc, which is how the builder reads a release's (`release_spelling` in [tools/oddmap/release.py](../tools/oddmap/release.py)).
- [tools/hintfly_verify.py](../tools/hintfly_verify.py) runs the two side by side.
  Its `Console` loads the executable and one overlay, lays the object out in spare RAM as the constructor leaves it (the constructor itself is the engine's for the most part and is not run:
  the flies' block, the point, the message, then the disc's own measure of the longest word and setup of the twenty), and answers four kinds of call:
  the event query with the chant, the library's key-on with one voice, its change of a voice's pitch by recording what it is handed, and the engine's drawing likewise.
  The dice roll, the two waves, the fixed-point product, the sound routines and the engine's player run as the disc's code, the player seen as it is called and in the change of pitch it goes on to ask.
  The two cursors are found by what the routines store to: the one byte outside its fly that a fly's setup writes, and the one byte a roll does.
- After every tick it compares every field of the object and of every fly the swarm has reached, both cursors, each sound's volume, the pitch given it and the change of pitch the player hands the voice the key-on answered with, and each sprite's corner in the order the engine is handed them, and names the first that differs with its message and tick.
  The model keeps for each sound the pitch that reaches its voice:
  the one its fly gives it, one the player rolls over the sound's own range where the fly gives none, and none at all where the fly gives a pitch of zero, the player changing no voice then.
  The check holds it to the disc's as the semitones and 128ths that `bend` in [voice.py](../tools/oddmap/voice.py) makes of it, which is what the change is handed.
- A run is every overlay the paths load that holds an alphabet, over every message that alphabet spells, from cursors, at a point and under a chant drawn from `--seed`.
  Each message is first spelled through under a held chant, on to the word of nothing the console forms with twelve flies once the message is over and to a second, formed with no sizing left to do, then run for `--ticks` more under a chant that comes and goes, which is what breaks it in every state and lets go of words as they stand.
  What a run meets too seldom to count on is put there.
  The chant is broken once on a tick the swarm reaches a word's size, where the console lets go before it would form.
  And the last eight flies of every word, never the first, which is the one that sounds, are stood by their dots:
  four exactly a pixel off, either way across and down, which keep the speed they formed with and fly on past, and four a fraction nearer, which arrive.
  Each overlay's line counts the words formed and the ones let go of and the sounds asked, by whether the player rolled each one's pitch, was given it or was given none, and says whether all eight changes of state were seen and by what numbers it spelled.
- `python3 tools/hintfly_verify.py` takes the disc from `$ODDWORLD_DISC_AO`, or a release's image by `--disc`, spreads the messages over the machine's cores and exits non-zero where an overlay differs or will not run;
  `--overlay` and `--message` narrow it.
  The base disc is 3.1 billion instructions.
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
- `tools/tests/test_hintfly.py` holds the model to hand-worked runs over a three-letter alphabet, by the base's numbers and by others, `code` and `spelling` to a synthetic overlay and executable and their refusals, and the check's reading of a sound to a console that answers as the model does and asks its sounds otherwise.
  They guard the model against a slip; only the disc proves it.

## The runs the port is held to

- [tools/hintfly_trace.py](../tools/hintfly_trace.py) prints a run of the model as JSON, over the tables the viewer ships for the base game, with `--release` for a release of it, the numbers it spells by among them, or with `--disc` over a disc's own.
  `tests/unit/hintfly.test.js` holds the viewer's brain to such runs:
  the test's `run(hint(id, at, screen, seed, tables), ticks, flips, shots)` is `hintfly_trace.py <id> <ticks> --chant <flips> --shots <shots> --seed <seed>`, with `--at` the hint's point less its screen's corner and `--release jp` where the tables are the Japanese release's, whose dots, cells and hold are its own;
  `line`, `sum`, `rolls`, `own`, `dice`, `shots` and `sounds` mean the same on both sides and the test's `words` are the ticks of the tool's;
  and the two swarms at rest are `--shots` with no `--chant`, under any message.
  A run's `sounds` are every asking of the flies' sound, under the word the effect goes by: its tick, the volume the player is handed and the pitch that reaches the voice, left out where none does.
  The test reads them through `resolveSounds`, a tick at a time ([viewer-sound.md](viewer-sound.md)).
- The chant it runs under is the map's and lives in the tool, not the model:
  a hint with no message hears none, and one that has spelled every word of its message lets go by itself as the last word's hold ends and is heard again once the swarm is at rest, where the console's goes on while Abe chants.
  The word a run's sounds stand under is the tool's as well:
  the model has the number an overlay passes for the flies' sound, and the tool names the row the decomp's table of effects has in that place ([decomp.md](decomp.md)).
  The frame a fly's sprite shows, its layer and its blend are the viewer's own too, and come from no run.
- The runs are a file the trace writes, `tests/fixtures/hintfly-runs.json` (`--fixture`), generated and never edited by hand, a run a line:
  thirteen runs (`RUNS`), each by what it is for and what it is run under, the hint of no message over a table of one empty message and the hint of one number of its own over the base's tables with that number among them, with the states it stands in, the ticks its words form on, its corners at the ticks read, its sums, where its cursors end and its sounds.
  The test reads the file and holds the port's run of each to it whole, and `tools/tests/test_hintfly.py` writes the file again and compares its bytes, so the builder's suite fails when the model moves without its file and the viewer's when the file moves without the port, with no disc.
  `rolls` folds both dice cursors after every tick because where they end hides a roll that differs and is made up later.
  What the test holds over dice of its own, a looping fly's pitch rolled as none, a bound fly's given as none and the last byte of each range, which the shipped dice never roll the first fly, the model's own test works by hand.
- A change to how the console's hint fly is read goes model first, then the check against the disc, then the file written again and its diff read, and the port last.
