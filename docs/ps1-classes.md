# The PlayStation's class routines

Every copy of each class's routines, found by the rows it hands a player and run over every word it takes beside the model of what it makes of a word, which a trace prints over the tables the site ships.
[ps1-code.md](ps1-code.md) has the interpreter the checks run in and what every port shares.

## The class routines' model and its check

- [tools/oddmap/classes.py](../tools/oddmap/classes.py) models what each class's routine makes of a word it is handed, on the camera's own screen:
  the calls it makes of the two players of a row, of the game's plain call for an effect and of the sequence player, each with what it is handed, in their order.
  A `Call` is what the routine is handed and reads of the game, its word, volume and pitch, its object's scale or none, whether the object is the hero or the creature Abe controls, the level, and in Exoddus a flying Slig's speed, a Glukkon's step count and an invisible object;
  the tables are each class's rows as the reader has them, each a volume and two ends of a pitch;
  the dice are a `voice.World`'s;
  and the volumes of a sequence are handed in too, the sequence table's for the one a Paramite's word plays, and for each the voice routine plays the two it plays it at, at whole scale and at half, the base discs' where none are handed (`PLAYED`).
  What is the game's code and not its tables is the model's constant, so a disc differing in one fails the check:
  the main table's row a movement routine's plain move asks for (`MOVEMENT`), the levels where the hero's laugh is the other (`LAUGHS`) and where a knockback lands soft (`KNOCKED`), the sequences the whistles, Oops, Stop it and All ya are, and the Paramite's pitch of -520.
  The decomp is the PC build's, and [format-gotchas.md](format-gotchas.md) has where the discs' routines part from it.
- No address is written down.
  The class routines are the ones the census finds by the rows they hand a player ([sound.md](sound.md)), every copy in its own unit, and what they call is told by what it is handed (`class_verify.code`):
  the direction query is the one callee of the classes' routines handed the map's address and a field of the routine's own object, the camera's rect the other callee handed the map's address, and the sequence player the census's player of a sequence at two sides;
  the level is the half at the map's address, the hero the one word the voice routine loads by name, and the creature Abe controls the one other word a class's routine loads by name, which Exoddus's Paramite's does and Oddysee's none;
  the volume of a sequence a class's routine plays at its table's own is the byte its call of the sequence player loads by name;
  and the volumes the voice routine plays each sequence at are read off each way to its calls of the sequence player, walked alone (`class_verify.played`), the louder for whole scale and the softer for half, which the runs hold.
  On the base discs those are Oddysee's 0x8003b664, 0x8003b954, 0x8004bf84, 0x8008d2f8 and 0x80082214, and Exoddus's 0x80048628, 0x80048914, 0x8005a048, 0x80085df4, 0x8007e400 and 0x8007e404, with All ya, sequence 20, at 127, and the voice routine's sequences at the volumes `PLAYED` has.
  A shape that is off is refused by naming the part.
  Where an object keeps what a routine reads of it is written down, as the voice's check writes down where an Oddysee object keeps its scale (`LAYOUTS`):
  its scale at 0xB4 in Oddysee and 0xCC in Exoddus, and in Exoddus a flying Slig's speed at 0xC4 and 0xC8, a Glukkon's step count at 0x216 and its invisibility at 0x114.
- [tools/class_verify.py](../tools/class_verify.py) runs the two side by side.
  Its `Console` loads the executable and the routine's unit as the console loads them, records the players, the game's calls for an effect and the sequence player as they are called, answers the direction query with the camera's own screen and the camera's rect with nothing, and runs everything else as the disc's code:
  the roll of the dice, the engine's 16.16 product and quotient, Exoddus's distance and the routine of its overlays that sides a Slig's sound, and Oddysee's Elum calling the movement routine.
  The object stands in spare RAM as the run lays it out, and another stands for the hero where the object is not it.
- A run is every copy of every class's routine over every word of its table, or of a switch on its word and two past it, at whole scale, at half, at three quarters, a scale neither, and with no object for the classes some call hands none (`NONE`, which a test holds to the census);
  at the volumes 0, 100, 1 and -100 and the pitches 0, 300 and -400 where the routine takes them;
  the Scrab's direction both ways;
  the hero and not for the voices and the movement, and the creature Abe controls and not for Exoddus's Paramite;
  the speeds, step counts and invisibility Exoddus's objects hold;
  the levels the model tests and every level at whole scale;
  and the dice at three places and, for a word that rolls, at all 256;
  every copy is run on all of those.
  It compares every call with every argument, a player's row by its class and place, and the dice's cursor after, and names the first difference with its unit, word, call and dice.
- `python3 tools/class_verify.py --game AO`, or `AE` with both discs, takes the discs from the builder's variables or from `--disc`, runs each disc's executable on the volumes its own voice routine plays each sequence at, and exits non-zero where a class differs, where a class runs no word, where the model answers nothing for a word below the one `UNSET` names, Oddysee's Slog's from 17, and where the voice routine of a disc `releases.json` names as the base plays a sequence at other volumes than `PLAYED`'s, a release's said in a line;
  `--table` narrows it.
  On the base discs every run agrees:
  Oddysee's 130,798 runs over 60 copies, 60,264 of the movement routine's, 35,568 of the Slig's speech, 20,862 of the voices', 5,832 of the Scrab's, 5,278 of the Slog's, 1,806 of the Elum's, 1,026 of the Slig's moves and 162 of the Paramite's, 34,516 of them rolling the dice and 3,294 playing a sequence, in some 45 seconds;
  and Exoddus's 770,273 on each of its two executables over 125 copies, 401,040 of the Slig's moves, 167,416 of the movement routine's, 86,400 of the Slig's speech, 53,940 of the voices', 33,579 of the Glukkon's steps, 15,552 of its speech, 5,832 of the Scrab's, 2,842 of the Fleech's, 2,052 of the Slog's and 1,620 of the Paramite's, 478,070 rolling and 3,882 playing a sequence, in some four minutes.
  Every release [releases.json](../tools/data/releases.json) lists agrees as well, as the driver's record of what ran has it ([ps1-code.md](ps1-code.md#every-check-over-the-discs)), each of Oddysee's eight in the base disc's 130,798 runs over its 60 copies and each of Exoddus's six in 770,273 on each executable over its 125.
  Of those the German release's, 7741 and 10341, plays Stop it at 127 and 90 on both executables where the base discs play it at 115 and 80, and agrees told those.
- What a pass leaves open.
  Of 55 single changes to the model, every term of each class's among them, the base discs' runs fail on 51 and the German release's on one more, the model playing Exoddus's sequences at the base discs' volumes whatever its disc plays, which on the base discs are the same;
  the three left cannot show on any disc the check runs:
  two that hand the model the volumes it is told otherwise, taking those told whole or Oddysee's sequences at the base discs' whatever is told, every disc's reading holding every sequence the model plays and every Oddysee release playing the base discs' volumes, and a Slig's move pitched from its row's high end, every row of Oddysee's table having both ends alike.
  `tools/tests/test_classes.py` fails on all 55.
  Of 53 to the check, its finder, the reading of the volumes, its console, its sweep and its verdicts, the suite fails on 37 and with the discs' runs 48;
  the five left are two shapes the discs hold once either way, the query taken as handed any field and the rect as any other callee handed the map among others, the rect's answer, which no routine reads on the camera's own screen, and two that narrow how widely a run looks or what it compares, the dice of a rolling word at three places alone and the cursor left uncompared, which a model agreeing with the disc passes.
  Beyond those:
  the neighbouring screens and their fades, the direction query being answered with the camera's own;
  a word past its table's length, which reads whatever lies there and Oddysee's Slog past 16 a register its caller left, the model answering such a word with nothing;
  Exoddus's main menu's routine, which hands its words from its frame table and is read by the census and not run;
  and where an object keeps its fields, which is written down.
- `python3 tools/class_trace.py AO move 5 --scale half` prints what the model makes of a call over the tables the site ships, with no disc:
  each class's rows as the committed census has them and the dice of the game's sprite sidecar.
  A game, a class's short name and a word are given, and what the routine is handed and reads of the game by option, as the model's `Call` holds it;
  it prints the call as the model takes it, each call it makes, a player's row by its id, `<class>/<place>`, with its volume or sides and the two ends of its pitch, the game's plain call by its effect's word with its volume and object, or a sequence by the name the census gives the sequence at its place in the table of sequences, with its repeat and sides, null where the routine reads what no call sets, and the dice's place after.
  A sequence the voice routine plays is at the base discs' volumes, and the one a Paramite's word plays at the volume the census's table gives it.
- `tools/tests/test_class_literals.py` holds every call of a class's routine the site's catalogue states ([curated-data.md](curated-data.md)) to the model over the tables the site ships, as the trace prints it:
  in every level the entry is made in, at every word it is handed, at half scale where the call says so and at full scale otherwise, at each end of a roll and each value of what else it is handed, a pitch a record's field holds at every value the placed records hold and at the ends of its word and about none, which an edit may set, a field of the word a player takes for no pitch being played at the row's own, and over every place of the dice where the routine takes them, the rows the routine plays in their order and the ends of each one's volume or sides and of its pitch, an end handed as the row's own being that end of the row's, and a sequence it plays by its name, its times and its sides;
  and the same over entries and tables made up, a word the model answers by level and one that plays a sequence among them.
  What a press plays of those rows is held as any other's ([the runs the voice's port is held to](ps1-voice-runs.md#the-runs-the-voices-port-is-held-to)).
- What it does not hold:
  when a class's routine is called and with what word, volume and object, which is the census's to read and the decomp's to time;
  which words an object's field gives, the possessed creatures' lines and a Mudokon's mood answer among them;
  what the players and the game's call make of what they are handed, which the voice's check runs;
  and what the sequence player plays, which is the sequences'.
- `tools/tests/test_classes.py` holds the model to calls worked by hand over rows and dice made up, every class of both games, and `tools/tests/test_class_verify.py` the finder over the game `linked.py` makes up, the volume its Slog's routine plays a sequence at read off the table of sequences by name among what it finds, and its refusals, the console's run and what it says of what it records, the calls a routine is run on, the check against a model that answers as the made-up routines do and told a lie at a time, and the tool.
  They guard the model and the check against a slip; only the discs prove them.
