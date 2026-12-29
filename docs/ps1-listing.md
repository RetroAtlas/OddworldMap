# Reading a disc's code

What a listing of a game's code does not say of itself:
where a routine is taken to begin and end, how a place in one is cited, what the arguments listed of a call are, which ways to an address no listing finds, and how an object's routines are reached from its record.
What [tools/disc_code.py](../tools/disc_code.py) can be asked is its help's to say.
It stands on the readers of compiled code [ps1-code.md](ps1-code.md#reading-compiled-code-with-no-run) describes, and what a port does with a reading is there too ([The next port](ps1-code.md#the-next-port)).

## A routine and a place in it

- A routine runs from past the return ahead of it, or from where a path's table or a call that lands on the opening of a frame says one begins, to its first return.
  The opening of a frame is no sign of that by itself: a fifth of either game's routines open none, and about a tenth open theirs some instructions in.
  - So the cut can be wrong, and `--range` lists what it is asked for whatever the cut:
    the library's stubs that jump to the BIOS hold no return, and neither does code that ends on a `break`, as the program's start does and the trap a table names for a function its class leaves out, so each lists as one with whatever follows it;
    data amid an executable's code, as Oddysee's tables of factories, lists as one with the routine past it;
    two routines of the library's a game, written by hand, branch past a return of their own and list as two each;
    and a unit's first routine has no return ahead of it, so where nothing says where it begins it lists with the data the unit opens on, and its shape is of that data too, as in a quarter of Oddysee's units and over half of Exoddus's, though where it is longer than two words `--shape` tells it there by those another unit has of it.
- Data lists as instructions that mean nothing, and no line marks it:
  a unit opens on the tables and the text of its code and may end on more, an executable holds some amid its code, and a pattern finds in them whatever reads as what it asks for.
  A place found `in no routine` lies past its unit's last return, where all is data.
- An address is one build's.
  What is cited where another disc is to be read is the place, the routine's shape and how far into it, as [the census's rows](sound.md) and the curated sounds write a call.
  A shape is a routine's own words, so short routines alike but for what linking moves share one, as the factories of Oddysee's gas emitter and lift mover do.
- What a listing says of a routine is read on the disc, and what is made of it, a model or a port, is held by nothing until a run of the routine agrees.

## What a call is handed

- The arguments listed of a call are what its registers and the foot of the frame hold, whether or not the routine called takes so many:
  one left from an earlier use is listed as one set for the call is, and one the pass does not know is left out.
  Where the ways to the call differ every value is listed, `computed` for one the pass does not know, as whatever a loop's first call leaves is to its second, and past sixteen values the argument is left out too.
- The words at the foot of the frame are listed up to the first that is not known or is stored in parts, so a call can take more than are listed:
  the one that sets an object's animation up in Oddysee takes six (EXE 0x80020644), and lists with four at the most wherever the fifth is a resource just loaded.
- A call listed bare is one the pass never comes to:
  where nothing leads, in a routine listed behind a stub, or in one listed with the data its unit opens on, whose calls `--shape` lists with what they are handed.

## What reaches an address

- A call through a pointer names no address, so an object's routine is found by the words that hold it, which are its table's, and seldom by a call.
  Neither does a load off a base that a register already holds, so a word amid a table is looked for by the address its code builds, the table's.
- An overlay's address is that of every overlay loaded where it is, so one is looked for in its own overlay, in what the overlay's paths load beside it and in the executable, whose tables name routines of whichever overlay is loaded, as those that make a thrown rock.
  A word found outside the overlay can so be another's, which takes its turn at the address.
- In Exoddus a class's code is called from beside its overlay, where the factories lie ([ps1-code.md](ps1-code.md#reading-compiled-code-with-no-run)):
  of the routines a factory calls in the classes' overlay, the constructors among them, fewer than one in ten are called from that overlay too.

## An object's routines

- The way from a record to a motion is three questions:
  `--factory` for the routine its path builds it by, with the constructor and the table of virtual functions of what that makes, `--motions` with the address of the update in that table for the tables the update picks from, and `--routine` for the motion.
- A path's table has a bare return for the factory of a type it builds nothing of, so whether the console builds a placed object is its own path's table's to say.
  A factory can also load files and make nothing, as a hand stone's does, and as a door's does on half of Oddysee's paths, or leave the making to a routine it calls, as that of Oddysee's type 70 does the Elum's (F1.OVL 0x800a7a54).
- `--table` says how far into a table each function is named, so a call through the word twenty into an object's is of its update.
  An animation keeps a table too, which names what decodes it, draws it and cleans it up, and `--table` numbers those.
  Exoddus's sixth, the decomp's `VGetSaveState`, is a class's own in the second of the path's small overlays, but for Abe's and two more, and the classes' overlay does not reach it there.
- The tables of an object's own routines can stand end to end and read as one, as the Mudokon's brains and motions do, so a motion's number is counted from where the code picks one from and not from where the run of them begins.
  An object's update is what picks from them, but for Oddysee's `SlingMudokon`, whose slots 25 and 26 do.
  A table its own overlay picks nothing from is counted from its run's start, as the brains of Exoddus's Paramite, which are picked as a save loads (LP.OVL 0x800df7ec), and a creature may have none, as Oddysee's Glukkon.
- An object names what it is drawn as by how far into its resource the animation's table lies, and [tools/disc_anims.py](../tools/disc_anims.py) lists each with its ordinal:
  a constructor hands one to the call that sets the animation up, as the swinging ball's does by its speed (F2.OVL 0x800c5410), and a creature keeps a word a motion by the motion's number, as the Slig does (F1.OVL 0x800d02a8 and MI.OVL 0x800a31b0).
  The file and the resource's id are in the factory's calls, a BND's ids as the address of a list of them.
  Where a camera's own file brings the resource they name none of the object's own:
  the id is in the constructor's call ahead of the one that sets the animation up, as in that of Oddysee's `SlingMudokon` (L1.OVL 0x800c61a4), and `--id` tells which file has it.
- An overlay can hold a motion as a bare return where others link its routine, and what the motion would do or sound is reached on none of the overlay's paths.

Where the ports begin, on the base discs:

| | Oddysee | Exoddus |
|---|---|---|
| The Mudokon's brains and its motions | F3.OVL 0x800cf888 and 0x800cf908 | MI.OVL 0x800dc7a0 and 0x800dc7f0 |
| The Paramite's motions | F3.OVL 0x800cfb04 | PV.OVL 0x800d81c8 |
| The Paramite's brains | | PV.OVL 0x800d83d8 |
| The Glukkon's motions | | B1.OVL 0x800d2048 |
| The drill's sparks | | MI.OVL 0x800a6c60 |
| An animation set, its frame at -1 and the flags of its end cleared | EXE 0x80063cbc | EXE 0x80018fdc |
| The product of two 16.16 numbers, cut toward minus infinity | EXE 0x80068a10 | EXE 0x8004f7fc |
| Their quotient, cut toward zero for a divisor under 256.0 in size | EXE 0x80068780 | EXE 0x8004f56c |
