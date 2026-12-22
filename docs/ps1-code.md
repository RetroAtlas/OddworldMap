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

- [ps1-hintfly.md](ps1-hintfly.md), [ps1-fallingitem.md](ps1-fallingitem.md), [ps1-well.md](ps1-well.md) and [ps1-lcd.md](ps1-lcd.md):
  four objects' routines, each found by its shape and run beside the model of it, and how the model's runs are the numbers its port's unit test holds, the hint fly's, the falling item's with the render every animated object is drawn by, the wells' with their leaves and the LCD screens'.
- [ps1-flight.md](ps1-flight.md): the flights of a falling item's bursts, the evil fart and a slap lock's whirlwind, which time their sounds.
- [ps1-voice.md](ps1-voice.md), [ps1-reverb.md](ps1-reverb.md) and [ps1-spu.md](ps1-spu.md):
  each game's voicing of an effect, of a note with no row and of a sequence's note, its set-up of the reverb, and the model of what the console's sound chip makes of them, with [ps1-voice-runs.md](ps1-voice-runs.md) for the runs the voice's port and the SPU's are held to.
- [ps1-soundcalls.md](ps1-soundcalls.md), [ps1-classes.md](ps1-classes.md) and [ps1-sequencer.md](ps1-sequencer.md):
  the census of the calls each game's code makes for a sound, the class routines and the library's sequencer.

## The interpreter

- [tools/oddmap/r3000.py](../tools/oddmap/r3000.py) is the console's two megabytes of RAM at `0x80000000`, its registers and the instructions compiled code is made of.
  `load` puts bytes where the console loads them, `call` runs a function with up to four arguments to its return and gives what it leaves in `v0`, and the readers and writers (`r8` to `s32`, `w8` to `w32`) lay out and read back whatever the function works on.
- An executable's text loads at the address its header names and an overlay at the one its message table gives (`Image` in [exe.py](../tools/oddmap/exe.py) reads either by address).
  An Oddysee overlay opens 0x68 bytes before the executable's file ends, over its padding, so the executable is loaded first.
- It runs compiled code and nothing else, which is what lets it leave out the load delay (a compiler never reads a register in the instruction after its load), the overflow traps and a branch in another's delay slot.
  There are no coprocessors, no hardware registers, no interrupts and no BIOS:
  an instruction or an address it does not have is a `Fault` naming the instruction's address, as are a word off its boundary and a run past `limit` instructions.
- `stubs` cuts a routine off from the rest of the game:
  where the code calls or jumps to an address named there, the caller's own function answers, given the machine once the delay slot has run, and what it returns is `v0`, or `RUN` to let the function run after all, its arguments seen.
  The function `call` is handed always runs, the stubs are the ones set as the call begins, and a stub may not call in its turn.
  Which callees run as the disc's code and which are answered is the port's decision: the engine's arithmetic runs, and what reaches for the hardware or the objects around it is answered.
- A set in `stores` gathers every address the code stores to, which is how the globals a routine writes are found without reading for them.
- An instruction is decoded once, into a function, and decoded again if anything is stored or loaded over it.
  A run is a few million instructions a second.
- `text_codes` in exe.py keeps a reader of its own for the fonts' measuring routines:
  a leaf run over the memory it is handed, refusing any read beyond it, which a whole machine of zeroed RAM would let through.
- `tools/tests/test_r3000.py` holds every instruction to what the console does with it, bar the load delay and the trap left out, over hand-assembled code.
  A hint fly's run executes thirty-five of its fifty-six instructions, so for the rest that file is all there is.

## Reading compiled code with no run

- Two readers say of a game's compiled code what no run is needed for, and neither is a matter of any one object's:
  the pass of [tools/oddmap/flow.py](../tools/oddmap/flow.py) says what a function hands the calls it makes, and [tools/oddmap/objects.py](../tools/oddmap/objects.py) says what code a game links, where its routines lie, what objects it makes and which tables are whose.
- `flow.run` walks a function's blocks from its entry and keeps, for every register and every slot of its frame, a value:
  a number, one of the function's own arguments, what a call returned, a byte, half or word loaded through a value, from an address the code names or from a table by an index, arithmetic over those, or a cut to a byte or a half.
  Where two paths meet a value is one of the several they carry, `FEW` at the most, past which it is many and stays so;
  a block is walked once for each joint value of what it computes from that is one of several, the registers, slots of its frame and hi and lo it reads before it writes them, as long as those come to `JOINT` walks at the most, and its walks are joined, so that a value it reads twice is the same value both times, as a lever's side is in `((side << 4) - side) << 2`, its product by 60, where two values the ways into it leave are each one of their own;
  arithmetic nested past `DEEP` is given up, bar the address a sum or a load starts on, and the engine's 16.16 product, which compiled code works out of the two words of a product, is one value, `*.`;
  so is a product by a number, however compiled code works it of a value's shifts, sums and differences;
  a quotient by a number, `/` or `/u`, where compiled code works it as the high word of a product with a magic number shifted down, the dividend added past 31 bits and its sign taken off, as the dividend with its sign added shifted down, or as a branch on its sign that adds a shift's low bits first, the two ways joining as the quotient, the number held to the quotient cut toward zero at numbers sampled about its multiples;
  a remainder by a number, `%` or `%u`, the dividend less its quotient times the number;
  and a value shifted up and down by a half or a byte, a cut;
  a call leaves the registers it may use computed, and so every slot whose address a call was handed, but for what the routine called stores through the address it is handed first, where the space the pass runs in says what that is (`Unit.kept`, for a routine that makes no call and stores off its frame there alone, and that takes one path or is the engine's quotient of two 16.16 numbers, `/.`, the routine that stores there once, divides unsigned and builds the 24 bits past which it takes a divisor a byte at a time), which is how the engine's routines for its product and its quotient hand them back.
  A jump through a register leads wherever the table it was loaded from says, for as long as the table's words lie in the function and no further than the number its index is held under, where an unsigned comparison of the index with a number comes ahead of the shift that makes it a place of the table.
  What it answers is the state each call is made in, from which `flow.argument` reads the call's arguments, the first four in their registers and the rest at the foot of the caller's frame, with what the function stores off its frame, what it loads, and its blocks with where each leads.
  The pass takes every path of a function as one that may be taken, runs nothing and reads no memory but the frame, so a load is said by where it is made and never by what lies there.
  Where the values two ways into a block leave are to stay together, `flow.ways` walks each way to a call alone, from the function's entry and through each block once at the most, as the census's orders of the dice pass a loop once, and gives the state the call is made in on each:
  a block is walked once for each state it is entered in and each set of the blocks ahead of it toward the call that the way has passed, which is all a way past it depends on, so that ways alike past a branch are one and no way is lost to another entering a block alike, only blocks that lead to the call are walked, a frame's slot whose address the function puts in a register anywhere is unknown past a call on every way as the pass has it (`Flow.taken`), and past `WAYS` walks the ways are none.
  Told what a value comes to, a way leads on from a branch whose two values come to numbers only where the comparison takes it, and from a jump through a register that comes to a number, or to a word a load reads, only to the place it names, which is how the census walks a routine once for each entry of a table it reads.
  And `flow.returned` gives what a function whose blocks each lead one way at the most returns, in its own arguments, the register it returns in as the walk leaves it past the return, which `Unit.returned` asks of a routine that makes no call.
- The code a game links is its executable and every overlay a path's record names (`objects.Linked`), each a `Unit` over what it is loaded beside.
  The overlays a record names are the ones `path_overlays` reads ([format-gotchas.md](format-gotchas.md) has how):
  Oddysee's one, and Exoddus's four, the overlay of its classes, which loads where every overlay with messages does, and three small ones that load at another address.
  The first of the three holds the path's factories, which a table in the classes' overlay names by type of record, through the word at 24 of the path data, where Oddysee keeps the table itself at 28.
  Where the small ones load is told by those tables: the one address at which the most of a table's factories begin a routine, more than half of them, the same for every table.
  An overlay two discs hold is to be the same on both, and one a record names that no disc holds is refused.
- A routine begins past the return of the one before it and the words of nothing after that, where a call that opens a frame lands, which is what finds a routine that follows data, where a path's table says a factory does, or where a call of a path's overlay of factories lands in its overlay of classes, which is what finds a constructor that follows the classes' data and that only a factory calls.
  It goes by its own words (`Unit.shape`), twelve characters of the SHA-1 of them with what linking moves masked (`objects.linking`):
  the target of a jump or a call, the half of an address a `lui` gives a register and the half an instruction through that register completes it with.
  So a routine many overlays link is one.
- A table of virtual functions is two words of nothing and then pairs of a small word and a routine's address (`objects.slots`), and the routine that stores one into an object, at the place every object keeps its table, makes that object and stores its type at its start (`objects.makers`);
  the place is the offset most such stores are made at, 12 in Oddysee and 28 in Exoddus.
  A factory makes an object where it is the object's maker, where it calls the object's constructor, the maker that stores the table into the object it is handed, and where it calls another factory of its path's table that makes one.
  A table goes (`Linked.names`) by the records whose factory makes its object, by the decomp's names for the types of record, or else by the decomp's word for the type its maker stores ([decomp.md](decomp.md)'s cache of enum labels), a type of none naming nothing;
  where a factory makes objects of several types, its record goes by the type of the one whose constructor it calls last, and each other by its type's word.
  `AbeStart`'s factory is the one in either game: it makes the pause menu where there is none and then Abe, so the pause menu goes by `pause menu` and Abe by `AbeStart`.
  A table is the same object's in every unit that links it, a table being told by its routines' words.
  A table of an object's own routines is a run of pairs of 0xFFFF0000 and a routine's address (`objects.members`).
- The names are the decomp's, for a type of record and for a type of object, and stand as far as the decomp's order is the console's.
  An object no path's factory makes whose constructor leaves the storing of its type to a routine it calls, as Exoddus's grenade does, goes by none, and a routine reached through a pointer is tied to nothing.
- `tools/tests/test_flow.py` holds the pass over functions assembled by hand, what one of one path returns among it, and `tools/tests/test_objects.py` the units, what a routine returns, the tables, the makers and a game's linking over a game made up in each game's layout (`tools/tests/linked.py`).
  They guard the readers against a slip; what a game's code holds is a run's on its discs.
## Every check over the discs

- [tools/disc_checks.py](../tools/disc_checks.py) runs every check that reads a disc over the discs a folder holds, each found by its SHA-1 as [releases.json](../tools/data/releases.json) lists it whatever it is named:
  the base discs of both games, and with `--releases` every release of them the folder holds.
  `--game`, `--set`, a set being `base` or a release's code, and `--check` narrow what runs.
  The checks are the nine tools that run a disc's own routines beside the models of them, over every set of discs, and over the base discs the two that write what the site keeps, the census of the calls for a sound and the emit of the sound, each to write the committed files again byte for byte.
  The SPU's check reads no disc and is not among them.
- Each check is its own tool run as by hand, and the driver prints a line a check and a set of discs, the set by its discs' Redump entries, with the seconds it took:
  `agrees`, or `differs` where the driver's table (`DIFFER`) has the check differ by design and it does so in the words the table gives, the lines that hold the table's text being as many as the check's last line counts.
  Anything else is told with the check's last lines, and the run exits non-zero:
  a check that fails, one that will not start, one that writes other bytes than the committed ones, and one that agrees where the table has it differ.
  `--logs` keeps what each check printed, a file a check and a set of discs.
- Five cells differ by design.
  The sequencer's three runs by hand that mute a channel differ on Oddysee's USA Rev 1, Europe and Japan, whose library is an older build ([ps1-sequencer.md](ps1-sequencer.md)), and the LCD screens differ in every overlay of both Japanese releases, whose executables measure and cut a message by codes of their own ([ps1-lcd.md](ps1-lcd.md)).
- `--jobs` runs so many checks at a time, and a check that spreads itself over the machine's cores runs alone whatever it says.
- `--quick` runs each of the nine over the base discs by its cheapest real path (`QUICK`), one overlay, table, bank or sequence and the reverb's whole, as many at a time as `--jobs` says:
  a minute and a half on fourteen cores, which says that each check still starts on a disc and little of what it holds, and is none to record.
  The builder's suite runs the same pass where the builder's variables name the discs (`OnDiscs` in `tools/tests/test_disc_checks.py`), so that on a machine with them the suite fails the day a check stops starting, which no test over a made-up executable shows:
  each check's own tests hand it a stand-in where it opens a disc.
- `--record` writes what ran into `tools/data/disc_checks.json`, a line a check and a set of discs:
  its verdict and a digest of the check's sources, its tool's file and every module under `tools/` that its imports reach.
  A run of some checks or sets replaces their lines alone, and a cell that fails is not recorded.
  The committed record is whole, the nine over every set of discs [releases.json](../tools/data/releases.json) lists and the two that write over each game's base, 141 lines, which a test with no disc holds to the driver's table, each verdict what the table expects.
  A sweep of them is some two hours on fourteen cores, three hours and twenty minutes of the checks' own time, the base discs' cells half an hour of it.
- `python3 tools/disc_checks.py --stale` takes no folder and names each check whose sources are no longer the ones a line of the record was run on, which a change to a model, to a finder or to a module the checks share leaves so until the check is run again, and a test of the builder's suite skips, naming the same.
  The digest is of code alone, so a change to the data a check also reads, the catalogue or a game's map data under the emit, leaves no line stale.
  No test fails on it: one that did would bind every change under `tools/oddmap` to a machine with the discs.

## The next port

- Read the routine off its overlay or the executable:
  the load address falls out of the message table's pointers, a function runs to its `jr ra`, and what the decomp calls the object's functions are the slots of its table of virtual functions.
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
- What a port shares with the others stands apart from each of them:
  the interpreter, exe.py's readers of compiled code (a function's `entry` and `end`, its `calls` and the constant one passes as an `argument`, the `words_loaded`, `halves_loaded` and `bytes_loaded` by name and the `halves_stored` and `bytes_stored` by name, the register an instruction's result is `written` to, what a function `steps` its registers on by and what is `added` to a word it loads, and `one`, which refuses a shape by the part that is off), the engine's 16.16 arithmetic, its product and its quotient, in [tools/oddmap/fixed.py](../tools/oddmap/fixed.py) and its test of a ray against a path's lines in [tools/oddmap/collide.py](../tools/oddmap/collide.py), each with the pairs and rays a check asks a disc for by hand, the instructions a test assembles its synthetic overlay and executable from, in `tools/tests/synthetic.py`, what a function hands the calls it makes and which object a routine is, read with no run, in [tools/oddmap/flow.py](../tools/oddmap/flow.py) and [tools/oddmap/objects.py](../tools/oddmap/objects.py), and what a check reads off a game's discs before it runs any, in [tools/oddmap/records.py](../tools/oddmap/records.py):
  the overlays a disc's paths load with the address a path's own loads at, the fullest copy of each level's archive, the camera whose list holds each record of a path, and every object of the types asked for as the path chunks hold it, each chunk read by the executable's own record of its path, and an object that its camera's list and the builder's rule file apart refused.
  The chunk of animations an object's constructor asks for is found in those archives by `render.art`.
