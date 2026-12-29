# 114. The disc checks run as one

**Status:** shipped 2026-12-10 · one driver runs every disc check over the discs a folder holds and records what ran, the builder's suite opens a disc where the builder's variables name one, and a test holds the census's rows of numbers to the pinned decomp's calls · **Effort:** small each:
some hundred lines of driver with its table and its record, and a cache of the decomp's calls with one test · **Where:** a disc machine for the driver;
anywhere for the census's test, with the decomp checkout once for its cache · **Filed:** 2026-12-08, from a review of 2026-12-07 that ran every disc check, both censuses and both emits over the base discs and the checks over five releases', and compared the census's rows with the pinned decomp's calls

## What and why

What the map says of the console rests on tools that read a disc:
the checks that run a disc's own routines beside the models of them (`tools/*_verify.py`), the census of the calls each game's code makes for a sound (`tools/sound_calls.py`) and the emit of the site's sound (`tools/build_map.py --emit-sound`).
CI has no disc, so no suite runs any of them: each is run by hand, one tool and one set of discs at a time, and what ran stands as prose in [docs/ps1-code.md](../docs/ps1-code.md).
Two things follow.

A check a commit breaks stays broken unseen.
The builder's suite holds each check over a made-up executable and hands it a stand-in where it opens a disc, so nothing in it reaches the line that does:
as the sound was built, a change to what `opened` in `tools/voice_verify.py` answers left `tools/reverb_verify.py` unable to start through eighteen commits, every test passing, until a run on a disc showed it.
The model was right throughout, and only a run could say so.

And no test holds a row of the census to anything but the census.
The catalogue's calls were written from its rows and the counts the tests pin were taken from its output, so a row read wrong the same way in every copy, or a call missed, passes:
a call deleted from a committed table, with its line of `tools/data/soundcards_out.json` and the one count that pins it, fails nothing.
The pinned decomp is a second reading of the same calls by another route, and where both give numbers they agree almost everywhere.

## Findings

Measured on the base discs and five releases', on an Apple M4 Pro of fourteen cores under Python 3.10.

- **Everything reproduces.**
  Every count docs/ps1-code.md states of the voice, reverb, class, sequencer, flight, LCD, hint fly and SPU checks came out to the digit, the reverb's once it could start;
  both censuses are the committed `tools/data/sound_calls_{ao,ae}.json` byte for byte;
  and both emits write the committed indexes and all 484 files under `public/sounds`, into an empty folder and over the committed one alike.
- **One pass over the base discs**, those eight checks with both censuses and both emits, is 28 minutes of wall time on a machine mostly free and 51 on a loaded one, two hours of processor time either way.
  The class and flight checks, the census, the reverb and the emit each wait on one core, 17 of the 28 minutes.
  Every release, nine sets of Oddysee's discs and seven of Exoddus's, extrapolates to 14 hours of processor time and two and a half to four and a half of wall time, a release's run costing what its base's does.
- **Two checks fail by design on five sets of discs.**
  `tools/sequencer_verify.py` exits 1 on three of Oddysee's releases, whose library is an older build that keeps a channel's mute mask elsewhere, for three runs by hand that mute a channel, which no game does;
  `tools/lcd_verify.py` exits 1 on both Japanese releases, whose executables measure and cut by codes of their own, which the model does not take.
  A sweep cannot go by exit codes alone.
- **An Exoddus pair runs twice what one disc holds.**
  Its two executables differ in one byte, the disc's number, and the voice, class, sequencer and reverb checks run both, the LCD's five overlays under both:
  about 28 of the pair's 74 minutes of processor time.
- **The census against the decomp.**
  Of the 1,059 rows of the main table, the classes and the sequences' players whose arguments are each one number, 1,044 have the same call in the pinned decomp, found by a regular expression over its source in a third of a second;
  the 15 others are each explained, four of them where the console is not the PC build.
  The decomp makes 13 calls of the main table with numbers that no row of the census could be, the PC build's own.

## Sketch

- **A driver** under `tools/`, with a table of each check's arguments a game:
  it finds the discs it is to run in a folder by their SHA-1s (`find_discs` in `tools/oddmap/releases.py`), runs every check over each, timed, prints a line a check and a set of discs, and exits non-zero on anything its table does not expect, the five cells that fail by design among what it expects.
- **What ran, written down**: for each check and set of discs, by its Redump entry, the verdict and a digest of the sources the check imports, generated and committed as the rest of `tools/data` is.
  It takes the place of the days docs/ps1-code.md gives its sweeps, and a test with no disc can then say that a check's sources have moved since it last ran.
- **A test that opens a disc where there is one**:
  skipped where `$ODDWORLD_DISC_AO` and `$ODDWORLD_DISC_AE` name none, as the tests over the SPU's captures skip with no checkout of them, and else running each check's cheapest real path, the reverb's whole in a few seconds, the voice's run by hand, one sequence, one overlay, so that on a disc machine the suite fails the day a check stops starting.
- **The census held to the decomp**:
  a cache of the decomp's calls for a sound beside the other decomp caches under `tools/data`, read off the pinned checkout as they are, and one test with no disc:
  every row of the census whose arguments are numbers is a call of the cache and the reverse, or stands in a list, by name and with its reason, of where the console is not the PC build.
  That list is the one place the partings stand together.

## Shipped

**The driver.**
`tools/disc_checks.py` runs the nine tools that run a disc's own routines beside the models over every set of discs a folder holds, each found by its SHA-1, and the census and the emit over the base discs, each to write the committed files again;
it prints a line a check and a set of discs and exits non-zero on anything its table does not expect.
A check that spreads itself over the cores runs alone, and `--jobs` says how many of the others run at a time.
The five cells that differ by design stand in its table with the words each differs in:
the sequencer's on Oddysee's USA Rev 1, Europe and Japan, and the LCD's on both Japanese releases, Abe a GoGo's by the screen's cut and Abe '99's by an entry past the font's table.

**What ran, written down.**
`tools/data/disc_checks.json`, a line a check and a set of discs with a digest of the check's sources:
141 lines, the nine over all sixteen sets and the census and the emit over the two bases, 136 that agree and the five that differ.
The sweep that wrote it took two hours and ten minutes on fourteen cores beside other work, three hours and twenty minutes of the checks' own time, the base discs' cells 32 minutes of it.
The flight's check had been run on no release before, and agrees on each.
`--stale` names the checks whose sources have moved since they ran, and a test of the suite skips naming the same; no test fails on it, as this item weighed.

**A test that opens a disc.**
`--quick` runs each of the nine over the base discs by its cheapest real path, and `OnDiscs` in `tools/tests/test_disc_checks.py` runs the same pass where `$ODDWORLD_DISC_AO` and `$ODDWORLD_DISC_AE` name the discs:
a minute and a half of the suite on fourteen cores and some 400 seconds of processor time, since the class and the flight checks link a game in 40 to 70 seconds whatever they are narrowed to.
The change that once left the reverb's check unable to start fails it while the reverb's own tests pass.

**The census held to the decomp.**
`tools/oddmap/pccalls.py` reads the pinned decomp's calls of the four calls for an effect, the two players of a sequence and the classes' routines into `tools/data/pccalls_{ao,ae}.json`, a line a call as written, and `tools/tests/test_pccalls.py` holds the committed census to them.
Of Oddysee's 508 rows of numbers alone 506 are a call of the decomp's, and of Exoddus's 551, 540; of the decomp's 587 and 618 calls of numbers alone all but six and eight are a row.

The 13 rows and 14 calls that part stand in the module's two lists, each with why and each read on the discs or in the decomp's source:
the console's Mudokons call a sequence for a whistle, its UXB calls for its tick itself, Exoddus's console keeps a rolling rock whose factory the decomp leaves unwritten and the memory card's pages, its moving bomb hums no quieter with the hero far off, in both games, and its hero says word 16 as a Fleech's bite kills him where the PC build's laughs;
the PC build has a page that takes a save's name off a keyboard and Exoddus's timed mine, a class no overlay links.

Of the rows of the routines compared, moving one of a row's numbers by one fails the test for 441 of Oddysee's 651 and 483 of Exoddus's 723, and taking a row out for 106 and 117, the others standing behind a row of the same numbers in another routine;
of the cache's calls, taking one out fails it for 110 of Oddysee's 715 and 122 of Exoddus's 755.

**Where the sketch guessed otherwise.**
The SPU's check is not among the driver's, since it reads no disc and the suite runs it where its captures' checkout is.
The Exoddus pair's second executable still runs whole, and the five cells still differ rather than agree told of their builds: both stand under To weigh.

## To weigh

- A record a test holds binds a change to a model or a finder to a disc machine, where today only what reads new data off the discs needs one.
  A test that names the checks whose sources have moved and fails nothing keeps the record honest at no such cost.
- The five cells could leave the table: the sequencer's model told of the older build, and the LCD's check saying in a line that it does not take the Japanese releases' codes, each exiting 0.
- The second executable of an Exoddus pair could run only where the byte that differs is among those a run read, which the interpreter can tell; time is not what constrains the checks today.
- A call the decomp makes through a variable, a wrapper or a table matches no number, so the list of partings is for the rows that part, and a row the expression cannot reach is held by neither.

## Grown since filing

**What the census's pass takes for granted.**
In three ways the pass over a routine (`tools/oddmap/flow.py`) and the census on it can say a number the console need not hold, each shown on code assembled by hand and none reaching a row of either base disc:

- The frame is kept a slot at a time.
  A slot beside one whose address a call was handed keeps its value, though the call may have written both, as any slot does past a store through the frame's address and an index;
  a byte or a half stored into a word stands for the whole of it or leaves it as it was, and a word stored unaligned is not seen.
  Under two stricter rules every row of Oddysee's hands what it did, and two of Exoddus's 776, both its bullet's, lose a volume that is right.
- A branch out of the routine is dropped, so a function with two returns would be read in halves.
  No routine of either base that makes a call for a sound has one: what has is data read as code, and two routines a game of the library's that are written by hand.
- An argument followed to a routine's callers is taken as one of theirs, though a table may name the routine too.
  On both bases the one argument so followed into a routine a table names is its first, the object, which the census says as `arg0`.

A call of the library's key-on from an overlay would be missed, its callers being read in the executable alone.
Neither base makes one: each executable calls it at four places and no overlay does.

They bear on [117](item-117-a-releases-own-sound.md), whose census is to read every release's discs, where none of this has been measured.
