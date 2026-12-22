# The census of the PlayStation's calls for a sound

How the census of the calls each game's code makes for a sound finds its routines by their shape and reads each call's arguments, its dice in their order, its object and the conditions on the object's record it is made under, and how its rows of numbers are held to the calls the pinned decomp's source makes.
[ps1-code.md](ps1-code.md) has what every port shares.

## The census of the calls for a sound

- [tools/oddmap/soundcalls.py](../tools/oddmap/soundcalls.py) reads, without running any of it, every call a game's code makes to the routines that play a sound effect or a sequence, which [tools/oddmap/soundcode.py](../tools/oddmap/soundcode.py) finds by their shape, and [tools/sound_calls.py](../tools/sound_calls.py) writes what it reads as a committed table a game ([sound.md](sound.md) has what a row holds and what it does not, [builder.md](builder.md) the file).
  It stands on the two readers of compiled code ([ps1-code.md](ps1-code.md#reading-compiled-code-with-no-run)): the pass says what a call is handed, and the objects' tables whose the call is.
- No address is written down.
  `soundcode.code` starts at the table of effects, as the voice's finder does.
  The routines that build the table's address are the game's calls for an effect, and what they call are its two players:
  the mono player is the one two of them call and nothing else, the one of the two that hands it 0x7FFF for both ends of the pitch being the plain call and the other the call at a pitch;
  the player at two sides is the one a third calls and nothing else;
  and the fourth, which calls both players, sides a sound by the camera.
  Both players make the same three calls, the first of them the library's key-on and the one that makes no call the roll of the dice.
  Of what else calls the key-on, the one that rolls plays a note with no row, and the other, a key-on with no row and no roll, is to have no caller.
  The byte the roll loads by name is the dice's cursor, and the dice are the one run of 256 bytes that holds every byte once, as the build finds them.
  What each routine is handed is the module's own table, read on the base discs:
  a call takes an effect's number and a volume, or two sides, the call at a pitch a pitch after them and the call by the camera a direction, and each ends on the object that asks, in Oddysee, or on its scale, in Exoddus, but for Oddysee's call by the camera, which takes neither;
  a player takes a row's address, and the note a bank, by the number the library opened it under, a program and a note, and then a volume, or two sides, and the two ends of a pitch.
  A class's routine is one that `classes` in [sound.py](../tools/oddmap/sound.py) finds indexing a class's table by its word, each copy in its own unit at its own address ([sound.md](sound.md)), and what it is handed is the module's own table as well (`HANDED`), by its table's short name:
  its word, which is to be the argument it indexes its table by, and as each takes them a volume, a pitch, its object and the Scrab's direction, the fifth, on the stack.
  A shape that is off is refused by naming the part.
- The routines that play a sequence `soundcode.sequenced` finds from the table of sequences, which `sequences` in [sound.py](../tools/oddmap/sound.py) finds by its names.
  The routine called with the table's address is the loader of a level's sequences, which keeps the address at a word, storing its first argument there by name.
  Of the routines that load the word by name, the two whose calls are seven, the first and the third alike, are the game's two players, which make the same seven:
  the library's test that a sequence plays, its stop, the test again, its close, its open, its change of a sequence's volumes and its play.
  The one of the two that hands the change of volumes its own fourth argument plays at two sides, and the other at the volume the table gives the sequence.
  Of the other routines that load the word, the one whose calls are the players' first two is the game's stop of a sequence, and the one whose calls are their first and sixth its change of a sequence's volumes.
  What each is handed is the module's own table (`SEQUENCED`), read on the base discs:
  the sequence's place in the table, which each reads by its low sixteen bits;
  for a player then the times it is to play, none for good, and for the player at the table's volume a word that has the sequence played over while it plays or for the player at two sides the two;
  and for the change of volumes the two.
  Each player first tests the address the loader gave the record and plays nothing at none.
  The other routines that load the word are the game's test that a sequence still plays, which plays nothing and is not read, its stop of every sequence, a pause and a replay of one that nothing on either base disc calls, and three more on each disc, Oddysee's close of the sequences that have ended, which nothing calls, among them.
  A shape that is off is refused by naming the part.
- A call is a `jal`, and a routine that plays an effect reached any other way is refused: jumped to, or its address held as a word or built.
  A class's routine is read in its own unit and in every unit loaded above it, wherever its address names it, so that a routine an overlay links at an address another overlay holds something else at is read in its own overlay alone, and is refused in the same way.
  So is a call in a routine that holds a word no compiled code does, a load or a store through the register of nothing, which is what a pointer reads as, since where the routine begins is then not known.
  A call is told apart by its routine's words and its place in them, so a call many overlays link is one row;
  and the executables of a game's discs may differ only outside the routines that call for a sound, Exoddus's two differing in one word, the number of the disc.
- A call whose arguments read a table of entries in its unit by an index made of one field of the object its routine is handed, by which the routine reads another field of the same entry too, and whose routine's own tests leave some entry no way to the call, is read entry by entry (`Census.tabled`):
  the table runs from the lowest field read by the index to the first address past its first entry that the unit's code names, but for what the routine alone names, and for each entry the routine is walked to the call with the index at the entry's place and what the table's entries and the copies of a class's table in the unit and those it is loaded over hold read off the unit (`flow.ways`), so that a test of the index or of a field of the entry leads one way alone, and the call's arguments are what each way an entry comes by hands, together.
  A row a player is handed that lies in a copy of a class's table is said by the class's short name and its place there.
  That is Exoddus's main menu, whose frame table of 49 entries of twelve bytes names each entry's speaker in the half at four and its sound in the byte at six, and which leaves before its switch on the speaker where the index is none, the first entry's, and where an entry's sound is -1:
  its call of the voice routine is read as the words 3, 4, 5, 6, 11, 12, 17 and 25 to 27, its Slig's speech as 0 to 3 and 5 to 8 and its Glukkon's as 0 to 4 and 6 to 8, and its two calls of the player at two sides on its overlay's copies of the Scrab's and the Paramite's tables as the Scrab's rows 0 and 8 at their own volume a side, 55 and 110, and the Paramite's rows 0, 1, 2 and 5 at 127 a side and their own pitch, and 0 at a pitch of 64 too.
- An argument that is the function's own is followed to its callers, two calls up at the most (`Census.followed`), the callers in its unit and in every unit loaded above it, as Exoddus's factories are above its classes:
  the numbers they hand and the rolls between two numbers are what the argument is one of, and whatever else a caller hands, or the lack of a caller by name, leaves the argument standing as its own.
  A class's call's word that a caller loads through the object it hands the routine first is that load (`Census._through`):
  a field of the object as the object holds it, or, through a pointer the object keeps, a value of the table the pointer points into, at a place the census leaves computed, where every store of the pointer in the code of the objects the caller is handed, in its unit and those it is loaded over, is none, which nothing reads through, or what a routine that makes no call and takes one path returns (`Unit.returned`), an address a unit holds plus arithmetic of the routine's own arguments, the same address for every store, the table's places as far apart as the most the address moves by for a step of each argument divides (`Census.pointed`).
  That is Exoddus's Mudokon, whose sound routine its callers hand its word as a number, as the angry worker's answer it keeps at 0x160, or as the half its pointer at 0x188 points to, which every store makes of a mood and what it answers to by the routine at B2.OVL 0x800b2908 and its copy in each overlay, into its table of responses, eight moods of seventeen places eight bytes apart.
- What a call's arguments hand together is read off each way to it walked alone (`Census.joint`, with `flow.ways`), for a call that hands two or more of its effect, row, word, sequence, volume, pitch, sides and the two ends of a player's pitch each one of several:
  of those, the ones every way hands as a number, an effect or a row of its routine's own, each way's values together, where two or more are such and the ways hand each the values the pass joins for it.
  On the base discs 15 of Oddysee's rows and twelve of Exoddus's have it:
  the levers' and the pull rings' sides with their effects, the falling item's, the Security Orb's, Oddysee's Elum's sides and the two ends of its steps' pitch, three of AbeStart's calls in Oddysee and two in Exoddus, Oddysee's for mounting the Elum among them, Exoddus's Shrykull, its main menu's calls of its Paramite's rows by the two ends of their pitch and of its Scrab's by their sides, and a Mudokon's word with its volume;
  and of a sequence, the voice routine's whistles and Oops, and in Exoddus its Stop it, each at the sides it plays it at, the loops of the next screens, each at sides of its own, and Oddysee's Mudokons' chant once at 30 or 50 a side.
  On the base discs eleven rows of Oddysee's and 20 of Exoddus's hand two or more of those arguments each one of several and have none.
  In all but one a way hands one of them otherwise:
  the rows, volumes, sides and pitch ends of 26 calls of a player inside the class routines, which those read off their tables by the word they are handed or take from what they are handed, an Oddysee lift Mudokon's voice at a pitch it loads beside its word, an Exoddus Mudokon's voice at a roll and a pitch of its field, Oddysee's bells at their field's arithmetic, and Exoddus's crawling Slig's button, its effect read out of a table of its overlay by two fields of its own and its sides worked out of those.
  In the last, Oddysee's bullet, the ways are past `WAYS` walks.
- The dice a routine takes are its calls of the roll, each with its two ends, and the bytes it reads inline, which are the loads from the dice by an index made of the engine's cursor:
  a routine that reads the dice by a cursor of its object's own, as a hint fly's does, takes none of the engine's.
  `soundcalls.orders` gives the orders they are taken in on the way to a call, by every path from the routine's entry that passes each block once at the most, so that a loop is passed through once;
  past `ORDERS` orders the dice are none the table keeps.
  Nor are they where a routine on some way to the call first calls one that takes the engine's dice (`Census.dicing`), by calling the roll, by reading a byte of the dice inline or by calling such a routine, at any depth, whose order no reading of the routine's own gives.
  The game's calls for an effect and its players are not counted so, the pitch a player rolls being said by the row of the call that asks for it.
- A routine belongs to an object by the object's tables (`Census.owners`).
  A routine a table of virtual functions names is the object's by its slot, of which the first five go by what the decomp has every object open on, the destructor, the update, the render, the screen change and the stopping of its audio, and a later one by its number;
  a routine that stores the table into the object it is handed, and is neither the destructor nor called by it, is the object's constructor;
  and any other routine belongs to the objects whose routines lead to it by the fewest steps, `NEAR` at the most, a step being a call, the building of the routine's address, or the naming of the part of a table of an object's own routines that the routine lies in.
  So the loops of the next screens are the Slig's alone:
  the one routine of the executable that plays them, the Slogs', the Paramites', the meat saws' and the Fleeches' among them, is led to from the Slig's constructor within the steps, and the routine that starts the sounds of the next screens' records, which leads to it too, from no object's table.
  And Oddysee's music controller is built by no record and its maker stores no type the census reads, so its table goes by no name:
  of its sequence rows, those the pause menu's update reaches too stand under the pause menu, and the rest under none, where Exoddus's goes by the decomp's word for its type.
- A routine is handed first the objects that lead to it (`Census.handed`).
  One its tables name, or its constructor, is handed that object;
  and any routine is handed, besides, what each routine that leads to it is handed:
  a caller by name that hands it the caller's own first argument and, for a routine that is no object's own, one that builds its address or names the table of an object's own routines it lies in.
  A caller by name that hands a routine that is no object's own anything else leaves what it is handed unknown, and a routine nothing leads to, or a constructor nothing calls by name, is handed nothing.
- A row gives a sound's volume, pitch or sides as its object is made (`constructed`) where one loads a field of what its routine is handed first and that comes to numbers (`Census.made`):
  the field at the numbers the object's constructors store there, the ones something calls by name with the routines they hand the object to, a store of an argument followed to its callers and a field of a caller's object as that object is made, as a Slog its hut makes takes the hut's scale.
  It is a field as the object begins and no more:
  so a death smoke's pitch, 2200 times its creature's scale, is 1100 and 2200, the scales a creature is made at, where the routine that calls for an Oddysee Mudokon's shrinks that scale as it runs, and the Z ball's is the −800, −400 or 0 its constructor stores by its record.
- A row gives the conditions on its object's record every way to the call passes (`under`) where the way compares with a number a field the object keeps of its record (`Census.under`):
  the fields are the halves of the record handed second that the object's constructors store into the object handed first, each by the name the type's schema gives the word the half lies at past the record's header (`Census.recorded`), and the comparisons the `beq` and `bne` of two registers that every way to the call's block passes, on the side that leads to it.
  On the base discs four of Oddysee's rows are so, the hub doors' tune in the four builds of the door's update, and eight of Exoddus's, the door's seven and the bird portal's tune as it hands over the Shrykull.
- `python3 tools/sound_calls.py --game AO`, or `AE`, takes the discs from the builder's variables or from `--disc` and writes the game's table under `tools/data`, or under `--out`;
  `--where` prints instead every place the calls of an object, an effect or a sequence lie at, by unit and address, for whoever goes on to read one, and `--table CALL FIRST LAST` the bytes the table a call reads its word out of holds between two indexes in each unit linking the call, as an Exoddus Slig's words at motions 20 to 31, alike in all 33 overlays that link its speech, or for a word its callers read through a pointer their object keeps the values the word's load reads at the places of the table the pointer points into, as the Mudokon's 136 answers, alike in all 35 overlays that link its sound routine.
  A run is a function of the discs and of the decomp's cached names, and a second writes the same bytes; Oddysee's takes about a minute and Exoddus's about three.
  The census is of the base discs: Oddysee's is 4,370 calls in 28 units and Exoddus's two 7,737 in 49.
  - Oddysee:
    the executable and 27 overlays, its tables kept at 12;
    4,370 calls, with six more that are the routines' own, told apart as 692 rows in 316 routines, of which the executable holds 97 with 222 of the rows and one is linked into as many as 25 overlays.
    160 are of the plain call, 129 of the call at a pitch, 27 of the call by the camera, four of the call at two sides, twelve of the players and one of the note, 86 of the routines of a sequence, 30 of the player at the table's volume, 28 of the player at two sides, 26 of the stop and two of the change of volumes, and 273 of the classes' routines:
    91 of the movement's, 80 of the voices', 23 of the Elum's, 22 of the Slig's speech, 20 of the Slog's, 14 of the Scrab's, 12 of the Slig's moves and 11 of the Paramite's.
    The routines:
    plain 0x8003897c, at a pitch 0x80038ae0, at two sides 0x80038a28, by the camera 0x80038b90, the players 0x8004b4e0 and 0x8004b880, the note 0x8004b6d4, the players of a sequence 0x8004bcac and 0x8004bf84, its stop 0x8004c4c0 and its change of volumes 0x8004c2fc, the key-on nothing calls 0x8004b21c, the roll 0x80068568, the cursor 0x8008ea90 and the dice 0x80015df8.
  - Exoddus:
    the executable, 48 overlays of classes and 142 small ones, which load at 0x800dd9e8 and hold no call for a sound, its tables kept at 28;
    7,737 calls, with five that are the routines' own, told apart as 776 rows in 379 routines, of which the executable holds 88 with 214 of the rows and one is linked into 46 overlays.
    179 plain, 161 at a pitch, 37 by the camera, four at two sides, 21 of the players and two of the note, 92 of the routines of a sequence, 23 at the table's volume, 39 at two sides, 28 of the stop and two of the change of volumes, and 280 of the classes' routines:
    74 of the movement's, 51 of the voices', 29 of the Slig's speech, 25 of the Fleech's, 24 of the Paramite's, 22 of the Slog's, 20 of the Scrab's, 19 of the Slig's moves, 12 of the Glukkon's speech and four of its steps.
    The routines:
    plain 0x80045940, at two sides 0x800459dc, at a pitch 0x80045a7c, by the camera 0x80045b1c, the players 0x800595b4 and 0x80059960, the note 0x800597b4, the players of a sequence 0x80059d84 and 0x8005a048, its stop 0x8005a548 and its change of volumes 0x8005a3a0, the roll 0x8004f354, the cursor 0x80087578 and the dice 0x80014e64.
  - 66 of the 96 types of record Oddysee names and 84 of Exoddus's 105 have a factory that makes an object.
    The rest have one that makes none, among them the zones, stops and bounds, the edges, the stones and the ways off a path, which other code reads where they stand.
    627 of Oddysee's rows and 740 of Exoddus's belong to an object, 266 and 295 of them by a slot of the object's own or its constructor.
    The 65 and 36 that belong to none lie in routines no table leads to within the steps, or under a table that goes by no name:
    36 of Oddysee's in the menu's overlay, `S1.OVL`, 25 in the executable and four in other overlays, and ten of Exoddus's in `ST.OVL`, twelve in the executable and 14 in other overlays, its grenade's among them.
    A routine no code names, that nothing calls by name, builds the address of, holds the address of as a word or names the table of an object's own routines it lies in, marks its calls `unreached` (`Census.reached`):
    on the base discs five of Oddysee's rows, in copies of `LiftPoint::StayOnFloor`, `Elum::ToKnockback` and the UXB's tick in view, whose calls their objects make inline, and a player of a sequence by its place, and eight of Exoddus's, in copies of `MovingBomb::BlowUp`, `FlyingSlig::ToSpottedEnemy`, `Door::PlaySound`, `UXB::PlaySFX` and its grenade's countdown, the background music's stop and the same player.
- What the census does not read, by what it is:
  when a call is made, which no row holds, the test about it, its owner and its cadence being a routine's own to run;
  an argument that is computed, as a side of the Slog's player inside its routine in Oddysee, whose ways hand more values than the pass keeps;
  which of the several values an argument is one of goes with which of another's where a way to the call hands one of them otherwise than as a number of its routine's own, reaches one only back through a block it passed or the ways are past `WAYS` walks;
  what a field holds at the call, which a row gives only as its object is made;
  the rows a class's routine plays for the word it is handed, which its own code says and the census runs none of;
  the order of the dice a routine takes beneath a call on the way, whose row has none, and the pitch the player of an earlier call on the way rolls, which that call's row says and the later row's dice leave out;
  a number a routine compares its own argument with and replaces it for on that branch, which the census follows to the callers that hand the argument all the same, so that a Greeter's call of the Slig's speech hands 232, the 1000 its callers ask for cut to a byte, which the routine replaces with a word of the frame counter's;
  a routine reached through a pointer, which is no step, so that an object's own routines beyond its tables' are its by the calls that lead to them alone;
  and the names, which stand as far as the decomp's do.
- What it does not read:
  the game's test that a sequence still plays, its stop of every sequence, its pause and replay of one and the three other routines that load the table's word;
  an overlay no path's record names, which on the base discs are Oddysee's `C1.OVL` and `D6.OVL` and Exoddus's `TL.OVL`;
  what loads Exoddus's second and third small overlays;
  and any release.
- `tools/tests/test_soundcalls.py` holds the finder with each of its refusals, those of the routines of a sequence among them, the orders of the dice and the dice taken beneath a call, the census of the made-up game whole, what is followed to a routine's callers, a word a caller reads through its object, a field of it or out of the table a pointer it keeps points into, and left as it is where the caller hands the routine another object, reads a table or another's pointer, or the pointer is stored otherwise too, by the executable among it, into another table or as no table's address, the owners, a routine no code names, the objects a routine is handed and a call's numbers as its object is made, the calls of a class's routine of the executable's and of two overlays that link one at one address, each read in its own unit, with the routine reached otherwise than by a call and the one indexing its table by another argument than its word refused, what a menu hands from a table of entries, entry by entry, its words by the case of its switch and the rows of a class's table it hands a player with their sides, and the calls of other shapes it leaves as read, a sequence said by its name, the tool and what `--table` prints of a table's bytes and of a pointer's table, and `tools/tests/test_soundcalls_committed.py` the committed tables to their shape, the class tables to their lengths with the words handed past them, the sequences beside the calls with those no level's file holds, and both to the cache of the decomp's rows.
  What the tables hold is a run's on the discs.

## The census held to the decomp

- [tools/oddmap/pccalls.py](../tools/oddmap/pccalls.py) holds the census to the calls the pinned decomp's source makes, a second reading of the same calls by another route ([decomp.md](decomp.md) has their cache), over the routines both name:
  the four calls for an effect of the main table, the two players of a sequence and the classes' routines.
  A call is said by what it is called for, an effect by its word and a class's word or a sequence by its place, and by the numbers handed after it (`NUMBERS`):
  a volume, with a pitch for the call at a pitch, the two sides for the call at two, the times a sequence plays, with its sides for the player at two, and for a class's routine the volume and the pitch its routine takes.
- `parted` gives where the two part, each way.
  A row of the census of numbers alone, one effect, word or sequence and each number one number, is to be a call of the decomp's for the same thing, a number the call does not write, a variable or anything worked out, standing for any.
  And a call of the decomp's of numbers alone, which names one thing and writes each number, is to be a row of the census's for the same thing:
  a row that lists several holds each of them and what a row has no one number for stands for any, but a row with no one word for what it is called for is no call's.
- Where they part stands in the module's two lists, `CONSOLE` for the census's rows and `PC` for the decomp's calls, each parting by its routine, what it is called for and its numbers, with why:
  the one place they stand together.
  `tools/tests/test_pccalls.py` holds the committed census and the committed cache to them with no disc and no checkout, so that nothing parts that is not listed and nothing listed has stopped parting, and holds the reader over source made up.
- What a pass leaves open.
  Rows and calls are compared by routine and numbers alone, whatever object or source file they lie in, so a call read into another object's routine passes, as does one read at the numbers of another call for the same thing.
  A call the decomp makes through a variable, a routine of its class's or a table writes no number and holds no row, and a row that lists several is held only as far as a call of the decomp's is one of them.
  Of the rows of the routines compared, moving one of a row's numbers by one fails the test for 441 of Oddysee's 651 and 483 of Exoddus's 723, and taking a row out for 106 and 117, the others standing behind a row of the same numbers in another routine;
  of the cache's calls, taking one out fails it for 110 of Oddysee's 715 and 122 of Exoddus's 755.
