# 114. The disc checks run as one

**Status:** open · nothing built: a driver that runs every check over the discs it is given and writes what ran, and a test that holds the census's rows of numbers to the pinned decomp's calls · **Effort:** small each: some hundred lines of driver with its table and its record, and a cache of the decomp's calls with one test · **Where:** a disc machine for the driver; anywhere for the census's test, with the decomp checkout once for its cache · **Filed:** 2026-12-08, from a review of 2026-12-07 that ran every disc check, both censuses and both emits over the base discs and the checks over five releases', and compared the census's rows with the pinned decomp's calls

## What and why

What the map says of the console rests on tools that read a disc: the checks that run a disc's own routines beside the models of them (`tools/*_verify.py`), the census of the calls each game's code makes for a sound (`tools/sound_calls.py`) and the emit of the site's sound (`tools/build_map.py --emit-sound`). CI has no disc, so no suite runs any of them: each is run by hand, one tool and one set of discs at a time, and what ran stands as prose in [docs/ps1-code.md](../docs/ps1-code.md). Two things follow.

A check a commit breaks stays broken unseen. The builder's suite holds each check over a made-up executable and hands it a stand-in where it opens a disc, so nothing in it reaches the line that does: as the sound was built, a change to what `opened` in `tools/voice_verify.py` answers left `tools/reverb_verify.py` unable to start through eighteen commits, every test passing, until a run on a disc showed it. The model was right throughout, and only a run could say so.

And no test holds a row of the census to anything but the census. The catalogue's calls were written from its rows and the counts the tests pin were taken from its output, so a row read wrong the same way in every copy, or a call missed, passes: a call deleted from a committed table, with its line of `tools/data/soundcards_out.json` and the one count that pins it, fails nothing. The pinned decomp is a second reading of the same calls by another route, and where both give numbers they agree almost everywhere.

## Findings

Measured on the base discs and five releases', on an Apple M4 Pro of fourteen cores under Python 3.10.

- **Everything reproduces.** Every count docs/ps1-code.md states of the voice, reverb, class, sequencer, flight, LCD, hint fly and SPU checks came out to the digit, the reverb's once it could start; both censuses are the committed `tools/data/sound_calls_{ao,ae}.json` byte for byte; and both emits write the committed indexes and all 484 files under `public/sounds`, into an empty folder and over the committed one alike.
- **One pass over the base discs**, those eight checks with both censuses and both emits, is 28 minutes of wall time on a machine mostly free and 51 on a loaded one, two hours of processor time either way. The class and flight checks, the census, the reverb and the emit each wait on one core, 17 of the 28 minutes. Every release, nine sets of Oddysee's discs and seven of Exoddus's, extrapolates to 14 hours of processor time and two and a half to four and a half of wall time, a release's run costing what its base's does.
- **Two checks fail by design on five sets of discs.** `tools/sequencer_verify.py` exits 1 on three of Oddysee's releases, whose library is an older build that keeps a channel's mute mask elsewhere, for three runs by hand that mute a channel, which no game does; `tools/lcd_verify.py` exits 1 on both Japanese releases, whose executables measure and cut by codes of their own, which the model does not take. A sweep cannot go by exit codes alone.
- **An Exoddus pair runs twice what one disc holds.** Its two executables differ in one byte, the disc's number, and the voice, class, sequencer and reverb checks run both, the LCD's five overlays under both: about 28 of the pair's 74 minutes of processor time.
- **The census against the decomp.** Of the 1,059 rows of the main table, the classes and the sequences' players whose arguments are each one number, 1,044 have the same call in the pinned decomp, found by a regular expression over its source in a third of a second; the 15 others are each explained, four of them where the console is not the PC build. The decomp makes 13 calls of the main table with numbers that no row of the census could be, the PC build's own.

## Sketch

- **A driver** under `tools/`, with a table of each check's arguments a game: it finds the discs it is to run in a folder by their SHA-1s (`find_discs` in `tools/oddmap/releases.py`), runs every check over each, timed, prints a line a check and a set of discs, and exits non-zero on anything its table does not expect, the five cells that fail by design among what it expects.
- **What ran, written down**: for each check and set of discs, by its Redump entry, the verdict and a digest of the sources the check imports, generated and committed as the rest of `tools/data` is. It takes the place of the days docs/ps1-code.md gives its sweeps, and a test with no disc can then say that a check's sources have moved since it last ran.
- **A test that opens a disc where there is one**: skipped where `$ODDWORLD_DISC_AO` and `$ODDWORLD_DISC_AE` name none, as the tests over the SPU's captures skip with no checkout of them, and else running each check's cheapest real path, the reverb's whole in a few seconds, the voice's run by hand, one sequence, one overlay, so that on a disc machine the suite fails the day a check stops starting.
- **The census held to the decomp**: a cache of the decomp's calls for a sound beside the other decomp caches under `tools/data`, read off the pinned checkout as they are, and one test with no disc: every row of the census whose arguments are numbers is a call of the cache and the reverse, or stands in a list, by name and with its reason, of where the console is not the PC build. That list is the one place the partings stand together.

## To weigh

- A record a test holds binds a change to a model or a finder to a disc machine, where today only what reads new data off the discs needs one. A test that names the checks whose sources have moved and fails nothing keeps the record honest at no such cost.
- The five cells could leave the table: the sequencer's model told of the older build, and the LCD's check saying in a line that it does not take the Japanese releases' codes, each exiting 0.
- The second executable of an Exoddus pair could run only where the byte that differs is among those a run read, which the interpreter can tell; time is not what constrains the checks today.
- A call the decomp makes through a variable, a wrapper or a table matches no number, so the list of partings is for the rows that part, and a row the expression cannot reach is held by neither.
