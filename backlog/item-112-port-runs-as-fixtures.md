# 112. The ports' runs as fixtures the models write

**Status:** open · the next port of the PlayStation's code starts with one, and the twelve that hold their numbers as literals and digests move as they are next touched, the sound's first · **Effort:** small for a new port; small each for the twelve but the press's, which is medium · **Where:** anywhere: the trace tools read the committed tables and need no disc · **Filed:** 2026-12-08, from a review of how the ports are held to their models; the counts and timings are of a review of 2026-12-07, after the sound's ports

## What and why

A port of the PlayStation's code into the viewer is held in three links. The disc's own routines run beside a Python model of them (`tools/*_verify.py`, which needs a disc); the model's runs are printed (`tools/*_trace.py`, which needs none); and the viewer's unit tests hold the JavaScript port to those runs. The last link is copied by hand: the runs are printed and their numbers written into the port's unit tests as literals, and a `PortLiterals` class in the builder's suite makes the runs again, reads the JavaScript test as text, and asserts each number's literal stands in it once ([docs/ps1-code.md](../docs/ps1-code.md)). Twelve classes do so, over seventeen unit tests: in `tools/tests/test_hintfly.py`, `test_fallingitem.py`, `test_well.py`, `test_collide.py` and `test_lcd.py`, and for the sound in `test_patrolkit_literals.py`, `test_spu_literals.py`, `test_spu_law_literals.py`, `test_spu_pool_literals.py`, `test_soundmix_literals.py`, `test_reverb_literals.py` and `test_sequencer_literals.py`, over what they share in `tools/tests/literals.py`. A run too long to paste is held by its digest, pasted into the unit test's source as the literals are: every press of the catalogue (`SCHEDULED` and `PRESSED` in `tests/unit/soundmix-press.test.js`), every body and pair of envelope words the site ships (`SHIPPED` and `CARRIED` in `spu.test.js`), every row and note a bank keys (`LAW`, `NOTED` and `LONE` in `spu-law.test.js`), every sequence the site ships (`SHIPPED` in `sequencer.test.js`).

Reading a test as text holds the wrong thing:

- A change to how a test is written fails the check with no number moved: a reflowed array, a Prettier upgrade, a number named as a constant or worked out as an expression, a local renamed. Each such case has grown the normaliser in front of the search, which collapses whitespace, undoes Prettier's spacing in brackets and, for the wells, multiplies out the `n * FP` products the test writes; the twelve classes run to 1,914 lines, with 171 more in `literals.py`. The sound's classes look into their tests' source in 247 places, 116 of them a text that has to stand there once and whole, and five tables count the times a test calls each function of its port, so a call added to a unit test fails the builder's suite.
- It holds that a literal stands somewhere in the file, not that it is the value an assertion compares: a unit test skipped with its text kept still passes its class.
- A change to a model is printed and pasted by hand, which docs/ps1-code.md writes into each port's procedure ("the runs printed and the tests' literals replaced"), and a run too long to paste is held by a sample and a count, or by a digest, which says nothing of what moved.

What it costs, at the catalogue's 1,054 entries:

- The sound's eight `test_*_literals.py` are about half the builder's suite's time on Python 3.10 and on 3.12, three quarters of that one test, which draws every press of the catalogue, 13,033, to make `PRESSED` again. It draws them through `tools/tests/pressing.py`, the card's press again in Python over the models: what the digests hold of the ports beneath a press is the models', but how a press schedules its voices is the page's own and no rule of the console's, so there the copy holds the page to itself, and with it a call's forms are read once more in Python (`pressed`, `ends`, `held_through` and `voiced` in `test_soundmix_literals.py`), so a new form is taught there too.
- 50 commits touched the ties as the sound was built, some twenty of them only because a unit test's text had moved.
- A commit that adds a sound to a card moves five literals on top, on average: the digests, the count of entries (`ENTRIES.length` in `tests/unit/soundcards.test.js`) and the count of sound files in a comment of `public/sw.js`, which `tests/unit/offline.test.js` reads, so the shipped worker's bytes move for a comment.
- Three unit tests sweep what a card offers from every path of both games, 14,115 pairs of a type and a path, where the path's place alone decides it (`placeKey` in `public/js/model/soundcards.js`): 2,198 pairs of a type and a place answer the same in a sixth of the time, and the unit suite's wall time is that of the file that holds two of them, `tests/unit/soundoffer-recount.test.js`.

## Sketch

- Each `tools/*_trace.py` writes its runs as JSON beside the viewer's tests, generated and committed and never hand-edited, pretty-printed with `indent=1` as the rest of the generated JSON is.
- The port's unit test reads the file, as `tests/unit/placement.test.js` reads the shipped data, and holds the port to every run in it rather than to a sample.
- A builder test writes the files again into a temporary directory and compares the bytes, as the reproducibility tests of `field_types_*`, `enum_labels_*` and `relive_export_*` do, and `PortLiterals` goes. A model that moves without its file then fails the builder's suite, and a file that moves without its port fails the viewer's, each in the commit that moved it.
- A run held by a digest is written a line a case: a press by its entry, its bank and the end of its rolls, a body by its file, a row by its bank. The presses' two digests give way to that snapshot, so a diff names the press that moved and a failure its inputs.
- The pins that only count go: the count of entries, the count in the worker's comment with the assertion that reads it, the cap beside it staying, and the count beside the sequencer's digest; the exact number of interleavings the press's walk makes (`tests/unit/press.test.js`) becomes a floor.
- The three sweeps take one path a place, the offer made once for the three, with one test that a path's offer is its place's.
- docs/ps1-code.md's procedure for each port and its `PortLiterals` paragraphs say so; [docs/testing.md](../docs/testing.md) names the folder; CLAUDE.md's list of what is generated and committed gains it.

## Shipped

**The sequencer's port.** `tools/sequencer_trace.py --fixture` writes `tests/fixtures/sequencer-runs.json` through `tools/oddmap/fixture.py`, which sets a case a line under each list's name: the four timings, the chunk cut short of its track's end with the words it is refused in, the 25 chunks made up, the 84 runs by hand over them, four runs beside those, and the 37 sequences the site ships run the seven ways an exemplar is, 259 runs where one digest and a count stood. `tests/unit/sequencer.test.js` reads the file and makes every run in it, 112 lines where it was 269, and holds that the file leaves out no sequence the site's indexes name; `tools/tests/test_sequencer_trace.py` writes the file again and compares its bytes, and `test_sequencer_literals.py` is gone with its 102 lines.

Where it parted from the sketch:

- A case carries everything its run is handed, the blank a sequence is played again or stopped at among it, so the unit test makes no plan of its own and works out no half of a lap. What it still holds of its own is how a run is made of the port's calls.
- The four runs the unit test made of its own are the trace's (`BESIDE`), a file the test reads having nowhere to keep a test's own.
- A case is one line where the sketch had `indent=1` throughout: the 347 runs, the timings and the chunks are 389 lines, and a diff names the case that moved by its line.

## To weigh

- A hand-worked case that says what the code does, such as the hint fly's runs over a three-letter alphabet, reads better as literals and stays one. What a file replaces is the copied output.
- A file written again without its diff being read hides a change to a model as a pasted literal does. The byte compare catches a model that moved without its file, never a file accepted unread.
- The folder: `tests/fixtures/` holds one such file already, `relive-digests.json`, which `tools/relive_export.py --digests` writes, `tools/tests/test_relive_export.py` writes again and compares, and `tests/unit/reliveexport.test.js` reads; `tests/unit/fixtures.js` names the geometry the unit tests share.
- A file is data rather than a test, so `tests/unit/sizes.test.js` does not cap it; a sweep's run is bounded by its ticks, and stays small enough to read as a diff. The presses' snapshot is the one that does not: a line a press is 13,033 lines.
- The byte compare makes the models' runs again, so the fixtures end the pasting and the reading of source and leave the suite's time where it is. What shortens it is the press's reference. Without `pressing.py` the snapshot is the port's own, and a slip in new glue goes into it unseen, where a second hand in another language would likely have differed; with it, the drawing of every press can run where a model or the press moves and not at every commit, by a stamp of the sources a file was made from.
- `tests/unit/sequencer.test.js` is nearest: its tables of runs are generated, kept from Prettier and compared whole by `test_sequencer_literals.py`, a few statements alone looked up as text beside them, so it goes first.
