# The census of the PlayStation's calls for a sound

What the census of the calls each game's code makes for a sound refuses and what it leaves unread, the cases on the discs that some of its readings answer to, how it is run, and how its rows of numbers are held to the calls the pinned decomp's source makes.
How the finder, the census and its holding to the decomp are built is their docstrings' to say:
[tools/oddmap/soundcode.py](../tools/oddmap/soundcode.py), [tools/oddmap/soundcalls.py](../tools/oddmap/soundcalls.py) and [tools/oddmap/pccalls.py](../tools/oddmap/pccalls.py).
[ps1-code.md](ps1-code.md) has what every port shares.

## The census of the calls for a sound

- [tools/oddmap/soundcalls.py](../tools/oddmap/soundcalls.py) reads, without running any of it, every call a game's code makes to the routines that play a sound effect or a sequence, which [tools/oddmap/soundcode.py](../tools/oddmap/soundcode.py) finds by their shape, and [tools/sound_calls.py](../tools/sound_calls.py) writes what it reads as a committed table a game ([sound.md](sound.md) has what a row holds and what it does not, [builder.md](builder.md) the file).
  It stands on the two readers of compiled code ([ps1-code.md](ps1-code.md#reading-compiled-code-with-no-run)): the pass says what a call is handed, and the objects' tables whose the call is.
- No address is written down.
  `soundcode.code` starts at the table of effects, as the voice's finder does.
  A shape that is off is refused by naming the part.
- The routines that play a sequence `soundcode.sequenced` finds from the table of sequences, which `sequences` in [sound.py](../tools/oddmap/sound.py) finds by its names.
  Each player first tests the address the loader of a level's sequences gave the record and plays nothing at none.
  The routines that load the word that loader keeps the table at are, beside the four the census reads, the game's test that a sequence still plays, which plays nothing and is not read, its stop of every sequence, a pause and a replay of one that nothing on either base disc calls, and three more on each disc, Oddysee's close of the sequences that have ended, which nothing calls, among them.
  A shape that is off is refused by naming the part.
- A call is a `jal`, and a routine that plays an effect reached any other way is refused: jumped to, or its address held as a word or built.
  A class's routine is read in its own unit and in every unit loaded above it, wherever its address names it, so that a routine an overlay links at an address another overlay holds something else at is read in its own overlay alone, and is refused in the same way.
  So is a call in a routine that holds a word no compiled code does, a load or a store through the register of nothing, which is what a pointer reads as, since where the routine begins is then not known.
  A call is told apart by its routine's words and its place in them, so a call many overlays link is one row;
  and the executables of a game's discs may differ only outside the routines that call for a sound, Exoddus's two differing in one word, the number of the disc.
- A call whose arguments read a table of entries by an index made of a field of its routine's object, whose own tests leave some entry no way to the call, is read entry by entry (`Census.tabled`).
  That is Exoddus's main menu, whose frame table of 49 entries of twelve bytes names each entry's speaker in the half at four and its sound in the byte at six, and which leaves before its switch on the speaker where the index is none, the first entry's, and where an entry's sound is -1.
- A class's call's word that a caller loads through the object it hands the routine first is that load (`Census._through`), a field of the object or, through a pointer the object keeps, a value of the table the pointer points into (`Census.pointed`).
  That is Exoddus's Mudokon, whose sound routine its callers hand its word as a number, as the angry worker's answer it keeps at 0x160, or as the half its pointer at 0x188 points to, which every store makes of a mood and what it answers to by the routine at B2.OVL 0x800b2908 and its copy in each overlay, into its table of responses, eight moods of seventeen places eight bytes apart.
- The dice a routine takes are its calls of the roll, each with its two ends, and the bytes it reads inline, which are the loads from the dice by an index made of the engine's cursor:
  a routine that reads the dice by a cursor of its object's own, as a hint fly's does, takes none of the engine's.
- A routine belongs to an object by the object's tables (`Census.owners`).
  A routine a table of virtual functions names is the object's by its slot, of which the first five go by what the decomp has every object open on, the destructor, the update, the render, the screen change and the stopping of its audio, and a later one by its number;
  a routine that stores the table into the object it is handed, and is neither the destructor nor called by it, is the object's constructor;
  and any other routine belongs to the objects whose routines lead to it by the fewest steps, `NEAR` at the most, a step being a call, the building of the routine's address, or the naming of the part of a table of an object's own routines that the routine lies in.
  - So the loops of the next screens are the Slig's alone:
    the one routine of the executable that plays them, the Slogs', the Paramites', the meat saws' and the Fleeches' among them, is led to from the Slig's constructor within the steps, and the routine that starts the sounds of the next screens' records, which leads to it too, from no object's table.
  - And Oddysee's music controller is built by no record and its maker stores no type the census reads, so its table goes by no name:
    of its sequence rows, those the pause menu's update reaches too stand under the pause menu, and the rest under none, where Exoddus's goes by the decomp's word for its type.
- `python3 tools/sound_calls.py --game AO`, or `AE`, takes the discs from the builder's variables or from `--disc` and writes the game's table under `tools/data`, or under `--out`;
  `--where` prints instead every place the calls of an object, an effect or a sequence lie at, by unit and address, for whoever goes on to read one, and `--table CALL FIRST LAST` the bytes the table a call reads its word out of holds between two indexes in each unit linking the call, as an Exoddus Slig's words at motions 20 to 31, alike in all 33 overlays that link its speech, or for a word its callers read through a pointer their object keeps the values the word's load reads at the places of the table the pointer points into, as the Mudokon's 136 answers, alike in all 35 overlays that link its sound routine.
  A run is a function of the discs and of the decomp's cached names, and a second writes the same bytes; Oddysee's takes about a minute and Exoddus's about three.
- On the base discs the finder puts the routines at:
  - Oddysee:
    plain 0x8003897c, at a pitch 0x80038ae0, at two sides 0x80038a28, by the camera 0x80038b90, the players 0x8004b4e0 and 0x8004b880, the note 0x8004b6d4, the players of a sequence 0x8004bcac and 0x8004bf84, its stop 0x8004c4c0 and its change of volumes 0x8004c2fc, the key-on nothing calls 0x8004b21c, the roll 0x80068568, the cursor 0x8008ea90 and the dice 0x80015df8.
  - Exoddus:
    plain 0x80045940, at two sides 0x800459dc, at a pitch 0x80045a7c, by the camera 0x80045b1c, the players 0x800595b4 and 0x80059960, the note 0x800597b4, the players of a sequence 0x80059d84 and 0x8005a048, its stop 0x8005a548 and its change of volumes 0x8005a3a0, the roll 0x8004f354, the cursor 0x80087578 and the dice 0x80014e64.
- What the census does not read, by what it is:
  - when a call is made, which no row holds, the test about it, its owner and its cadence being a routine's own to run;
  - an argument that is computed, as a side of the Slog's player inside its routine in Oddysee, whose ways hand more values than the pass keeps;
  - which of the several values an argument is one of goes with which of another's where a way to the call hands one of them otherwise than as a number of its routine's own, reaches one only back through a block it passed or the ways are past `WAYS` walks;
  - what a field holds at the call, which a row gives only as its object is made;
  - the rows a class's routine plays for the word it is handed, which its own code says and the census runs none of;
  - the order of the dice a routine takes beneath a call on the way, whose row has none, and the pitch the player of an earlier call on the way rolls, which that call's row says and the later row's dice leave out;
  - a number a routine compares its own argument with and replaces it for on that branch, which the census follows to the callers that hand the argument all the same, so that a Greeter's call of the Slig's speech hands 232, the 1000 its callers ask for cut to a byte, which the routine replaces with a word of the frame counter's;
  - a routine reached through a pointer, which is no step, so that an object's own routines beyond its tables' are its by the calls that lead to them alone;
  - and the names, which stand as far as the decomp's do.
- What it does not read:
  the game's test that a sequence still plays, its stop of every sequence, its pause and replay of one and the three other routines that load the table's word;
  an overlay no path's record names, which on the base discs are Oddysee's `C1.OVL` and `D6.OVL` and Exoddus's `TL.OVL`;
  what loads Exoddus's second and third small overlays;
  and any release.

## The census held to the decomp

- [tools/oddmap/pccalls.py](../tools/oddmap/pccalls.py) holds the census to the calls the pinned decomp's source makes, a second reading of the same calls by another route ([decomp.md](decomp.md) has their cache), over the routines both name:
  the four calls for an effect of the main table, the two players of a sequence and the classes' routines.
- Where they part stands in the module's two lists, `CONSOLE` for the census's rows and `PC` for the decomp's calls, each parting by its routine, what it is called for and its numbers, with why:
  the one place they stand together.
  `tools/tests/test_pccalls.py` holds the committed census and the committed cache to them with no disc and no checkout, so that nothing parts that is not listed and nothing listed has stopped parting, and holds the reader over source made up.
- What a pass leaves open.
  Rows and calls are compared by routine and numbers alone, whatever object or source file they lie in, so a call read into another object's routine passes, as does one read at the numbers of another call for the same thing.
  A call the decomp makes through a variable, a routine of its class's or a table writes no number and holds no row, and a row that lists several is held only as far as a call of the decomp's is one of them.
