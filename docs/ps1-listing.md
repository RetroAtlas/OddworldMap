# Reading a disc's code

What a listing of a game's code does not say of itself:
where a routine is taken to begin and end, how a place in one is cited, what the arguments listed of a call are, and which ways to an address no listing finds.
What [tools/disc_code.py](../tools/disc_code.py) can be asked is its help's to say.
It stands on the readers of compiled code [ps1-code.md](ps1-code.md#reading-compiled-code-with-no-run) describes, and what a port does with a reading is there too ([The next port](ps1-code.md#the-next-port)).

## A routine and a place in it

- A routine runs from past the return ahead of it, or from where a path's table or a call that lands on the opening of a frame says one begins, to its first return.
  The opening of a frame is no sign of that by itself: a fifth of either game's routines open none, and about a tenth open theirs some instructions in.
  So the cut can be wrong, and `--range` lists what it is asked for whatever the cut:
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
