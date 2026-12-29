# 112. The ports' runs as fixtures the models write

**Status:** shipped 2026-12-10 · every port is held to a file of runs its trace writes, thirteen of them, the sequencer's, the reverb's, the allocator's, the brain kit's roll, the raycast, the wells', the LCD screens', the falling item's, the hint fly's, the SPU's, the voice's law, the map's pass and the press, and no test of the builder's reads a test of the viewer's;
the pins that only counted are gone and the sweeps of what a card offers take a path a place.
The next port of the PlayStation's code starts with a file · **Effort:** small for a new port · **Where:** anywhere:
the trace tools read the committed tables and need no disc · **Filed:** 2026-12-08, from a review of how the ports are held to their models;
the counts and timings are of a review of 2026-12-07, after the sound's ports

## What and why

A port of the PlayStation's code into the viewer is held in three links.
The disc's own routines run beside a Python model of them (`tools/*_verify.py`, which needs a disc);
the model's runs are printed (`tools/*_trace.py`, which needs none);
and the viewer's unit tests hold the JavaScript port to those runs.

The last link is copied by hand:
the runs are printed and their numbers written into the port's unit tests as literals, and a `PortLiterals` class in the builder's suite makes the runs again, reads the JavaScript test as text, and asserts each number's literal stands in it once ([docs/ps1-code.md](../docs/ps1-code.md)).
Twelve classes do so, over seventeen unit tests:
in `tools/tests/test_hintfly.py`, `test_fallingitem.py`, `test_well.py`, `test_collide.py` and `test_lcd.py`, and for the sound in `test_patrolkit_literals.py`, `test_spu_literals.py`, `test_spu_law_literals.py`, `test_spu_pool_literals.py`, `test_soundmix_literals.py`, `test_reverb_literals.py` and `test_sequencer_literals.py`, over what they share in `tools/tests/literals.py`.

A run too long to paste is held by its digest, pasted into the unit test's source as the literals are:
every press of the catalogue (`SCHEDULED` and `PRESSED` in `tests/unit/soundmix-press.test.js`), every body and pair of envelope words the site ships (`SHIPPED` and `CARRIED` in `spu.test.js`), every row and note a bank keys (`LAW`, `NOTED` and `LONE` in `spu-law.test.js`), every sequence the site ships (`SHIPPED` in `sequencer.test.js`).

Reading a test as text holds the wrong thing:

- A change to how a test is written fails the check with no number moved: a reflowed array, a Prettier upgrade, a number named as a constant or worked out as an expression, a local renamed.
  Each such case has grown the normaliser in front of the search, which collapses whitespace, undoes Prettier's spacing in brackets and, for the wells, multiplies out the `n * FP` products the test writes;
  the twelve classes run to 1,914 lines, with 171 more in `literals.py`.
  The sound's classes look into their tests' source in 247 places, 116 of them a text that has to stand there once and whole, and five tables count the times a test calls each function of its port, so a call added to a unit test fails the builder's suite.
- It holds that a literal stands somewhere in the file, not that it is the value an assertion compares: a unit test skipped with its text kept still passes its class.
- A change to a model is printed and pasted by hand, which docs/ps1-code.md writes into each port's procedure ("the runs printed and the tests' literals replaced"), and a run too long to paste is held by a sample and a count, or by a digest, which says nothing of what moved.

What it costs, at the catalogue's 1,054 entries:

- The sound's eight `test_*_literals.py` are about half the builder's suite's time on Python 3.10 and on 3.12, three quarters of that one test, which draws every press of the catalogue, 13,033, to make `PRESSED` again.
  It draws them through `tools/tests/pressing.py`, the card's press again in Python over the models:
  what the digests hold of the ports beneath a press is the models', but how a press schedules its voices is the page's own and no rule of the console's, so there the copy holds the page to itself, and with it a call's forms are read once more in Python (`pressed`, `ends`, `held_through` and `voiced` in `test_soundmix_literals.py`), so a new form is taught there too.
- 50 commits touched the ties as the sound was built, some twenty of them only because a unit test's text had moved.
- A commit that adds a sound to a card moves five literals on top, on average:
  the digests, the count of entries (`ENTRIES.length` in `tests/unit/soundcards.test.js`) and the count of sound files in a comment of `public/sw.js`, which `tests/unit/offline.test.js` reads, so the shipped worker's bytes move for a comment.
- Three unit tests sweep what a card offers from every path of both games, 14,115 pairs of a type and a path, where the path's place alone decides it (`placeKey` in `public/js/model/soundcards.js`):
  2,198 pairs of a type and a place answer the same in a sixth of the time, and the unit suite's wall time is that of the file that holds two of them, `tests/unit/soundoffer-recount.test.js`.

## Sketch

- Each `tools/*_trace.py` writes its runs as JSON beside the viewer's tests, generated and committed and never hand-edited, pretty-printed with `indent=1` as the rest of the generated JSON is.
- The port's unit test reads the file, as `tests/unit/placement.test.js` reads the shipped data, and holds the port to every run in it rather than to a sample.
- A builder test writes the files again into a temporary directory and compares the bytes, as the reproducibility tests of `field_types_*`, `enum_labels_*` and `relive_export_*` do, and `PortLiterals` goes.
  A model that moves without its file then fails the builder's suite, and a file that moves without its port fails the viewer's, each in the commit that moved it.
- A run held by a digest is written a line a case: a press by its entry, its bank and the end of its rolls, a body by its file, a row by its bank.
  The presses' two digests give way to that snapshot, so a diff names the press that moved and a failure its inputs.
- The pins that only count go:
  the count of entries, the count in the worker's comment with the assertion that reads it, the cap beside it staying, and the count beside the sequencer's digest;
  the exact number of interleavings the press's walk makes (`tests/unit/press.test.js`) becomes a floor.
- The three sweeps take one path a place, the offer made once for the three, with one test that a path's offer is its place's.
- docs/ps1-code.md's procedure for each port and its `PortLiterals` paragraphs say so;
  [docs/testing.md](../docs/testing.md) names the folder;
  CLAUDE.md's list of what is generated and committed gains it.

## Shipped

**The sequencer's port.**
`tools/sequencer_trace.py --fixture` writes `tests/fixtures/sequencer-runs.json` through `tools/oddmap/fixture.py`, which sets a case a line under each list's name:
the four timings, the chunk cut short of its track's end with the words it is refused in, the 25 chunks made up, the 84 runs by hand over them, four runs beside those, and the 37 sequences the site ships run the seven ways an exemplar is, 259 runs where one digest and a count stood.
`tests/unit/sequencer.test.js` reads the file and makes every run in it, 112 lines where it was 269, and holds that the file leaves out no sequence the site's indexes name;
`tools/tests/test_sequencer_trace.py` writes the file again and compares its bytes, and `test_sequencer_literals.py` is gone with its 102 lines.

**The reverb's port.**
`tools/reverb_trace.py --fixture` writes `tests/fixtures/reverb-runs.json`:
the output volume of 14 depths, 16 runs over presets and inputs made up, the unit's run over 8 of the site's calls, the frames a voice is drawn for, keyed off at and run past, and the frames Studio Large's response lasts, samples told by their count, digest, first that sounds and peak.
`tests/unit/reverb.test.js` reads it, 284 lines where it was 334, and `tools/tests/test_reverb_trace.py` writes it again and compares its bytes, in the eleven seconds the class took;
`test_reverb_literals.py` is gone with its 119 lines and its count of how often the test asks the port each thing.

**The allocator's port.**
A trace of its own, `tools/pool_trace.py`, keeps the 56 runs of a pool with the step language they are written in, which the test's class had read out of the test's source, prints a run given on its command line, and writes `tests/fixtures/pool-runs.json` with `--fixture`:
each run by what it is handed, what its steps answer and every voice's record as it leaves them, where a digest of the records stood, with the library as each game's set-up leaves it, the games it is refused for and two pools given voices apart.
`tests/unit/spu-pool.test.js` reads it, 101 lines where it was 716, and `tools/tests/test_pool_trace.py` writes it again and compares its bytes;
`test_spu_pool_literals.py` is gone with its 152 lines, the whole of the test's `run` it matched as text among them.

**The brain kit's roll.**
`tools/voice_trace.py --fixture` writes `tests/fixtures/roll-runs.json`, the engine's roll over eleven pairs of ends on dice made up, which `tests/unit/kit.test.js` reads and `tools/tests/test_voice_trace.py` writes again and compares;
`test_patrolkit_literals.py` is gone.
The trace's `--fixture` takes the file by its name.

**The raycast.**
`tools/well_trace.py --fixture` writes `tests/fixtures/collide-runs.json`, the lines and the 24 rays of the first group set by hand with where the model has each cross, which the `raycastFixed` test of `tests/unit/collide.test.js` reads and `tools/tests/test_collide.py` writes again and compares.
The rays lose the comment each carried in the test; `collide.by_hand` says what each is for.

**The wells' port.**
`tools/well_trace.py --fixture` writes `tests/fixtures/well-runs.json`:
each game's sweep of every camera, the five flights held move by move with the tick before two wells' first leaf, the place a leaf of Oddysee's is drawn at, and the sums of two cameras of several wells, the wells and ticks the trace's (`FLIGHTS`, `QUIET`, `DRAWN`, `SUMS`).
The tests of `tests/unit/well.test.js` over the shipped data read it and `tools/tests/test_well.py` writes it again and compares;
its `PortLiterals` is gone with the products of `FP` it multiplied out of the test's source.

**The LCD screens' port.**
`tools/lcd_trace.py --fixture` writes `tests/fixtures/lcd-runs.json`, four screens' runs and each game's screens watched for 1,500 ticks, the screens the trace's (`RUNS`);
the tests of `tests/unit/lcd.test.js` over the shipped data read it, and `tools/tests/test_lcd.py` writes it again and compares, its `PortLiterals` gone.

**The falling item's port.**
`tools/fallingitem_trace.py --fixture` writes `tests/fixtures/fallingitem-runs.json`:
each game's sweep, where two items wait, how far down each game draws one, and the gates the render makes of an item made up, which the test's class had run over constants of its own.
The sweep of `tests/unit/sprites.test.js` and the gate's test of `tests/unit/fallingitem.test.js` read it, the second holding that its item is the one the file was made over, and `tools/tests/test_fallingitem.py` writes it again and compares, its `PortLiterals` gone.

**The hint fly's port.**
`tools/hintfly_trace.py --fixture` writes `tests/fixtures/hintfly-runs.json`, the thirteen runs the test's class had listed beside the test, each by what it is for.
`tests/unit/hintfly.test.js` holds the port's run of each to the file whole, where it had held the parts each test named, 238 lines where it was 354, and `tools/tests/test_hintfly.py` writes the file again and compares, its `PortLiterals` gone.

**The SPU's port.**
A trace of its own, `tools/spu_trace.py`, keeps the six bodies and every table of words, pitches and flags the test had made up, which its class had read out of the test's source block by block, and writes `tests/fixtures/spu-runs.json`:
418 shipped bodies a line each where one digest of the lines stood, 111 pairs of envelope words likewise, and the rows of each of the test's tables in the shape it had them, the rule each made-up pair shows moved from a comment into its row.

`tests/unit/spu.test.js` reads it, 420 lines where it was 809, its tests and their order as they were, and holds that the file leaves out no body and no pair the site ships;
`tools/tests/test_spu_trace.py` writes it again and compares its bytes in the time the class took, and `test_spu_literals.py` is gone with its 343 lines.

The count of frames a voice sounds for, the map's reading, moved from the builder's tests' helper into the trace, where the press's reference and the last class that reads tests now take it from.

**The voice's law.**
A trace of its own, `tools/law_trace.py`, keeps the test's tables of notes, volumes, sides and pitches and the seven tones it had made of the hum's, which its class had read out of the test's source, and writes `tests/fixtures/law-runs.json`:
a line for each of the 2,918 pairs of a sound and a bank it is asked for under where one digest a game stood, a line a bank, the count and the digest of its lines, for the programs and notes its file keys, as a sequence's note and as a note with no row, where one digest a game stood over 16,440 lines of each, and the rows of each of the test's tables in the shape it had them.

`tests/unit/spu-law.test.js` reads it, 526 lines where it was 907, its tests and their order as they were, and holds that the file leaves out no pair and no bank the site ships;
`tools/tests/test_law_trace.py` writes it again and compares its bytes, in a third of the time the class took, and `test_spu_law_literals.py` is gone with its 474 lines.
Where the test holds two answers of the port's against each other or a refusal, and no number, the trace asks the same of the model as it writes.

A line as `JSON.stringify` writes it and the digest of lines moved from the builder's tests' helper into `tools/oddmap/fixture.py`, where a trace can take them.

**The map's pass.**
The class that read the four tests of `soundmix.js` and `press.js` held two things, and what a pass hears and starts is the first:
a trace of its own, `tools/pass_trace.py`, over the hint fly's, the LCD screens' and the voice's, writes `tests/fixtures/pass-runs.json`, 95 lines:
the askings of a swarm at rest and of two a path places, two screens' ticks, the voices an asking comes to in a bank, each whole where the test had held its rate and its gain, the bodies eight banks play of what can be heard, a body's buffer, and three tones made of the hum's.

`tests/unit/soundmix.test.js` and `tests/unit/soundmix-pass.test.js` read it, the bodies' hashed names gone from the second with 113 of its lines, and `tools/tests/test_pass_trace.py` writes it again and compares its bytes.
The sounds that can be heard and the envelopes the map plays are stated in the trace, which a brain that states a new sound now edits where it had edited the test and the class that counted its rows.
The class keeps the three tests of the press.

**The press.**
The press's reference, `tools/tests/pressing.py`, and the class's own reading of a call's forms (`pressed`, `ends`, `held_through`, `voiced`) are one tool, `tools/press_trace.py`, which writes two files.
`tests/fixtures/press-runs.json` is the snapshot:
the 13,294 presses the two digests stood over, a line a press with the banks it is the same in named together, 3,909 lines, and a line for each of the 2,148 voices they draw with the digest of its frames, so a difference names the press or the voice and tells a schedule that moved from a drawing;
with them the call held, re-keyed and made late, the body that goes round, and the three sequences the test had made up, their voices a line each where a digest stood.

`tests/fixtures/press-edges-runs.json` is the bank `tests/unit/soundmix-edges.test.js` had made up, with its five sequences' voices a line each.
The depths a press is heard through went into the reverb's file, where `tests/unit/soundmix-reverb.test.js` reads them.

`tests/unit/soundmix-press.test.js` and `tests/unit/soundmix-edges.test.js` read the two files, the first holding that its file leaves out no press and no voice;
`tools/tests/test_press_trace.py` writes both again and compares their bytes and keeps the reference's own tests;
and `test_soundmix_literals.py`, `literals.py` and `pressing.py` are gone with the last text the builder's suite read out of a unit test.

**The pins that only count.**
The count of the catalogue's entries in `tests/unit/soundcards.test.js` and the count of sound files in the worker's comment, with the assertion in `tests/unit/offline.test.js` that read it out of `public/sw.js`, are gone, the cap beside it still held above both games' sound;
the number of sequences the walk of two presses makes in `tests/unit/press.test.js` is a floor.
The count beside the sequencer's digest went with the digest.

**The sweeps.**
The three tests that swept what a card offers from every path of both games, 14,115 pairs of a type and a path, take the first path of each place, a level's own and its ender's part, 2,198 pairs (`PLACES` in `tests/unit/soundfiles.js`), and a fourth holds every path's offer to its place's.
`tests/unit/soundoffer-recount.test.js` runs in 16 seconds where it took 34 and the unit suite in 28 where it took 38, the press's file its longest now.

Where it parted from the sketch:

- A case carries everything its run is handed, the blank a sequence is played again or stopped at among it, so the unit test makes no plan of its own and works out no half of a lap.
  What it still holds of its own is how a run is made of the port's calls.
- The runs a unit test made of its own are its trace's, a file the test reads having nowhere to keep a test's own:
  the sequencer's four (`BESIDE`), and the reverb's sixteen with the presets and inputs they are made of and the calls it runs (`OWN`, `VOICES`, `made`), which the test's class had read out of the test's source.
- A press is a line with the banks it is the same in named together, and a voice drawn a line of a table of its own.
  A line a press with every bank apart and each voice's digest in it, as sketched, came to 6.5 MB; the file is 2 MB and holds the same, every line the two digests were of made again from it.
- The class that read the four tests of `soundmix.js` and `press.js` was two ties, the pass and the press, so the twelve became thirteen.
- A case is one line where the sketch had `indent=1` throughout: the 347 runs, the timings and the chunks are 389 lines, and a diff names the case that moved by its line.

## To weigh

- A hand-worked case that says what the code does, such as the hint fly's runs over a three-letter alphabet, reads better as literals and stays one.
  What a file replaces is the copied output.
- A file written again without its diff being read hides a change to a model as a pasted literal does.
  The byte compare catches a model that moved without its file, never a file accepted unread.
- The folder:
  `tests/fixtures/` holds one such file already, `relive-digests.json`, which `tools/relive_export.py --digests` writes, `tools/tests/test_relive_export.py` writes again and compares, and `tests/unit/reliveexport.test.js` reads;
  `tests/unit/fixtures.js` names the geometry the unit tests share.
- A file is data rather than a test, so `tests/unit/sizes.test.js` does not cap it; a sweep's run is bounded by its ticks, and stays small enough to read as a diff.
  The presses' snapshot is the one that does not: 6,125 lines, read by the entry a change touches.
- The byte compare makes the models' runs again, so the fixtures end the pasting and the reading of source and leave the suite's time where it is.
  What shortens it is the press's reference.
  Without `pressing.py` the snapshot is the port's own, and a slip in new glue goes into it unseen, where a second hand in another language would likely have differed;
  with it, the drawing of every press can run where a model or the press moves and not at every commit, by a stamp of the sources a file was made from.
  No stamp is built: the compare draws every press at every run of the builder's suite, half a minute in a pool of processes.
- `tests/unit/sequencer.test.js` is nearest:
  its tables of runs are generated, kept from Prettier and compared whole by `test_sequencer_literals.py`, a few statements alone looked up as text beside them, so it goes first.
