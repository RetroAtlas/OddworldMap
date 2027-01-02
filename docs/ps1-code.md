# The PlayStation's own code

How a port of the console's behaviour is held to the discs' own code, and what every port shares:
the interpreter and what it leaves out, how what a compiled function hands its calls and which object a routine is are read with no run, the driver that runs every check over the discs a folder holds, and how the next port is held the same way.
Each subject has a file of its own, listed below, which opens on what it holds.

- The decomp is the PC build's source, so where the viewer has to move as the console does, the routine is read off the disc ([format-gotchas.md](format-gotchas.md) records what differed).
  A reading is a claim until the disc's code has run beside it, and the tools here are that run, in three links:
  an interpreter of the console's processor, a model of the routine in Python that the interpreter's run of the disc's code is compared with, and the model's runs, which the viewer's unit test holds the JavaScript port to.
  The comparison needs a disc and is run by hand; the unit suites need none, and hold the port's numbers to the model's over the tables the viewer ships.
  What the console's sound chip makes of what it is handed is on no disc, so the model of that is held to captures of a console's own voice instead.

## A file a subject

- [ps1-listing.md](ps1-listing.md): a disc's code as text, an object's factory and its tables, and what a listing of either does not say of itself.
- [ps1-objects.md](ps1-objects.md): any object run whole with nobody playing, what it draws and asks told a tick at a time, with no model of it.
- [ps1-hintfly.md](ps1-hintfly.md), [ps1-fallingitem.md](ps1-fallingitem.md), [ps1-well.md](ps1-well.md) and [ps1-lcd.md](ps1-lcd.md):
  four objects' routines, each run beside the model of it, with what a pass of its check leaves open and what it does not hold, and which readings of the runs its port's unit tests hold are the map's, the hint fly's, the falling item's with the render every animated object is drawn by, the wells' with their leaves and the LCD screens'.
- [ps1-flight.md](ps1-flight.md): the flights of a falling item's bursts, the evil fart and a slap lock's whirlwind, which time their sounds.
- [ps1-voice.md](ps1-voice.md), [ps1-reverb.md](ps1-reverb.md) and [ps1-spu.md](ps1-spu.md):
  each game's voicing of an effect, of a note with no row and of a sequence's note, its set-up of the reverb, and the model of what the console's sound chip makes of them, with [ps1-voice-runs.md](ps1-voice-runs.md) for the runs the voice's port and the SPU's are held to.
- [ps1-soundcalls.md](ps1-soundcalls.md), [ps1-classes.md](ps1-classes.md) and [ps1-sequencer.md](ps1-sequencer.md):
  the census of the calls each game's code makes for a sound, the class routines and the library's sequencer.

## The interpreter

- [tools/oddmap/r3000.py](../tools/oddmap/r3000.py) is the console's two megabytes of RAM at `0x80000000`, its registers and the instructions compiled code is made of.
- An executable's text loads at the address its header names and an overlay at the one its message table gives (`Image` in [exe.py](../tools/oddmap/exe.py) reads either by address).
  An Oddysee overlay opens 0x68 bytes before the executable's file ends, over its padding, so the executable is loaded first.
- The interpreter runs compiled code and nothing else, which is what lets it leave out the load delay (a compiler never reads a register in the instruction after its load), the overflow traps and a branch in another's delay slot.
  There are no coprocessors, no hardware registers, no interrupts and no BIOS:
  an instruction or an address it does not have is a `Fault` naming the instruction's address, as are a word off its boundary and a run past `limit` instructions.
- `text_codes` in exe.py keeps a reader of its own for the fonts' measuring routines:
  a leaf run over the memory it is handed, refusing any read beyond it, which a whole machine of zeroed RAM would let through.
- `tools/tests/test_r3000.py` holds every instruction to what the console does with it, bar the load delay and the trap left out, over hand-assembled code.
  A hint fly's run executes a part of them alone, so for the rest that file is all there is.

## Reading compiled code with no run

- Two readers say of a game's compiled code what no run is needed for, and neither is a matter of any one object's:
  the pass of [tools/oddmap/flow.py](../tools/oddmap/flow.py) says what a function hands the calls it makes, and [tools/oddmap/objects.py](../tools/oddmap/objects.py) says what code a game links, where its routines lie, what objects it makes and which tables are whose.
- The pass keeps the frame a slot at a time and drops a branch out of its routine, and the census on it takes a routine's callers as all that reach it.
  Each can say a number the console need not hold, and none does in a row of the base discs' ([114](../backlog/item-114-disc-checks-run-as-one.md) has the cases and the measure).
- The code a game links is its executable and every overlay a path's record names (`objects.Linked`), each a `Unit` over what it is loaded beside.
  The overlays a record names are the ones `path_overlays` reads ([format-gotchas.md](format-gotchas.md) has how):
  Oddysee's one, and Exoddus's four, the overlay of its classes, which loads where every overlay with messages does, and three small ones that load at another address.
  The first of the three holds the path's factories, which a table in the classes' overlay names by type of record, through the word at 24 of the path data, where Oddysee keeps the table itself at 28.
  Where the small ones load is told by those tables: the one address at which the most of a table's factories begin a routine, more than half of them, the same for every table.
  An overlay two discs hold is to be the same on both, and one a record names that no disc holds is refused.
- A table of virtual functions is two words of nothing and then pairs of a small word and a routine's address (`objects.slots`), and the routine that stores one into an object, at the place every object keeps its table, makes that object and stores its type at its start (`objects.makers`);
  the place is the offset most such stores are made at, 12 in Oddysee and 28 in Exoddus.
  A factory makes an object where it is the object's maker, where it calls the object's constructor, the maker that stores the table into the object it is handed, and where it calls another factory of its path's table that makes one.
- A table goes (`Linked.names`) by the records whose factory makes its object, by the decomp's names for the types of record, or else by the decomp's word for the type its maker stores ([decomp.md](decomp.md)'s cache of enum labels), a type of none naming nothing;
  where a factory makes objects of several types, its record goes by the type of the one whose constructor it calls last, and each other by its type's word.
  `AbeStart`'s factory is the one in either game: it makes the pause menu where there is none and then Abe, so the pause menu goes by `pause menu` and Abe by `AbeStart`.
- The names are the decomp's, for a type of record and for a type of object, and stand as far as the decomp's order is the console's.
  An object no path's factory makes whose constructor leaves the storing of its type to a routine it calls, as Exoddus's grenade does, goes by none, and a routine reached through a pointer is tied to nothing.

## Every check over the discs

- [tools/disc_checks.py](../tools/disc_checks.py) runs every check that reads a disc over the discs a folder holds, each found by its SHA-1 as [releases.json](../tools/data/releases.json) lists it whatever it is named:
  the base discs of both games, and with `--releases` every release of them the folder holds.
  The checks are the tools that run a disc's own routines beside the models of them, over every set of discs, and over the base discs the one that holds what the map draws of an object to what the discs draw of it ([ps1-objects.md](ps1-objects.md)) and those that make again what the site keeps, the census of the calls for a sound, the emit of the sound and the sprite sheets, each to give the committed files byte for byte.
  The SPU's check reads no disc and is not among them.
- The cells the driver's table (`DIFFER`) names differ by design.
  The sequencer's three runs by hand that mute a channel differ on Oddysee's USA Rev 1, Europe and Japan, whose library is an older build ([ps1-sequencer.md](ps1-sequencer.md)), and the LCD screens differ in every overlay of both Japanese releases, whose executables measure and cut a message by codes of their own ([ps1-lcd.md](ps1-lcd.md)).
- `--quick` runs each check of a disc's own routines over the base discs by its cheapest real path (`QUICK`), which says that each check still starts on a disc and little of what it holds, and is none to record.
  The builder's suite runs the same pass where the builder's variables name the discs (`OnDiscs` in `tools/tests/test_disc_checks.py`), so that on a machine with them the suite fails the day a check stops starting, which no test over a made-up executable shows:
  each check's own tests hand it a stand-in where it opens a disc.
- `--record` writes what ran into `tools/data/disc_checks.json`, a line a check and a set of discs:
  its verdict, the data the run opened under `tools/data` and `public`, and a digest of the check's sources, its tool's file, every module under `tools/` that its imports reach and that data.
  Each Python a check starts notes the files it opens there, so no check has to say what it reads.
- `python3 tools/disc_checks.py --stale` takes no folder and names each check whose sources are no longer the ones a line of the record was run on, which a change to a model, to a finder or to a module the checks share leaves so until the check is run again, and a test of the builder's suite skips, naming the same.
  So does a change to the data: an edit of the catalogue or a rebuild of a game's map leaves the emit's line stale, and one to the table of animations the sheets'.
  No test fails on it: one that did would bind every change under `tools/oddmap` to a machine with the discs.

## The next port

- Read the routine off its overlay or the executable with [tools/disc_code.py](../tools/disc_code.py) ([ps1-listing.md](ps1-listing.md)):
  what the decomp calls the object's functions are the slots of its table of virtual functions.
- Write the model beside `hintfly.py`:
  the object's fields under names of their own, a step a tick, and a `World` of whatever it shares with the game, with every table the disc holds passed in rather than read.
- Find the routines by a shape only they have (data only they index, the slot that names them, what they call and are called by) and refuse any other shape by the part that is off, so that each overlay and each release runs with no address given.
- Decide callee by callee what runs and what is answered, and run whatever rolls the dice:
  a call answered at its entry hides every roll beneath it, as the engine's player rolls a pitch for a sound given none.
  Find the globals a routine writes with `stores`.
- Compare every field after every tick under inputs that reach every branch, counting what was reached, and put the state a run cannot be relied on to reach there by hand.
- Run the check over every release's disc too.
  A number one of them has otherwise is read off its code and handed to the model with the tables, as the hint fly's `spelling` is, and every other number stays the model's constant, so that a disc differing in one fails.
- Change the model one line at a time and see the check fail on each before believing a pass, and ask of each change it passes whether a run could have reached it.
- Have the trace write the model's runs over the tables the viewer ships as a file under `tests/fixtures/`, a case a line ([tools/oddmap/fixture.py](../tools/oddmap/fixture.py)), have the port's unit test read it and make every run in it, and have a test in the builder's suite write it again and compare its bytes, as the sequencer's do, so the two cannot part unseen.
- An object drawn as an animation needs no model of its render:
  `render.code` finds the routine's parts from the slot after the object's update, `render.Console` runs the disc's over an object laid out as its own constructor leaves it, with `LAYOUT` naming where each game keeps what the routine reads, `render.by_hand` stands it where placed ones do not reach, `render.Console.draws` asks no more than whether the render goes on to the drawing, for a frame cut ready from a sheet, and the port's model is only of what is the object's own.
- What a port shares with the others stands apart from each of them.
