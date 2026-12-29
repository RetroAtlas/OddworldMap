# The PlayStation's class routines

Every copy of each class's routines, found by the rows it hands a player and run over every word it takes beside the model of what it makes of a word, which a trace prints over the tables the site ships.
Held here are the model's constants, where the base discs keep what the check finds, the release that plays a sequence at volumes of its own, what a pass leaves open and what it does not hold.
How the model, the check and the trace are built is their docstrings' to say:
[tools/oddmap/classes.py](../tools/oddmap/classes.py), [tools/class_verify.py](../tools/class_verify.py) and [tools/class_trace.py](../tools/class_trace.py).
[ps1-code.md](ps1-code.md) has the interpreter the checks run in and what every port shares.

## The class routines' model and its check

- What is the game's code and not its tables is the model's constant, so a disc differing in one fails the check:
  the main table's row a movement routine's plain move asks for (`MOVEMENT`), the levels where the hero's laugh is the other (`LAUGHS`) and where a knockback lands soft (`KNOCKED`), the sequences the whistles, Oops, Stop it and All ya are, and the Paramite's pitch of -520.
  The decomp is the PC build's, and [format-gotchas.md](format-gotchas.md) has where the discs' routines part from it.
- No address is written down.
  The class routines are the ones the census finds by the rows they hand a player ([sound.md](sound.md)), every copy in its own unit, and what they call is told by what it is handed (`class_verify.code`):
  - the direction query is the one callee of the classes' routines handed the map's address and a field of the routine's own object, the camera's rect the other callee handed the map's address, and the sequence player the census's player of a sequence at two sides;
  - the level is the half at the map's address, the hero the one word the voice routine loads by name, and the creature Abe controls the one other word a class's routine loads by name, which Exoddus's Paramite's does and Oddysee's none;
  - the volume of a sequence a class's routine plays at its table's own is the byte its call of the sequence player loads by name;
  - and the volumes the voice routine plays each sequence at are read off each way to its calls of the sequence player, walked alone (`class_verify.played`), the louder for whole scale and the softer for half, which the runs hold.
  - On the base discs those are Oddysee's 0x8003b664, 0x8003b954, 0x8004bf84, 0x8008d2f8 and 0x80082214, and Exoddus's 0x80048628, 0x80048914, 0x8005a048, 0x80085df4, 0x8007e400 and 0x8007e404, with All ya, sequence 20, at 127, and the voice routine's sequences at the volumes `PLAYED` has.
  - A shape that is off is refused by naming the part.
- Where an object keeps what a routine reads of it is written down, as the voice's check writes down where an Oddysee object keeps its scale (`LAYOUTS`):
  its scale at 0xB4 in Oddysee and 0xCC in Exoddus, and in Exoddus a flying Slig's speed at 0xC4 and 0xC8, a Glukkon's step count at 0x216 and its invisibility at 0x114.
- `python3 tools/class_verify.py --game AO`, or `AE` with both discs, takes the discs from the builder's variables or from `--disc`, runs each disc's executable on the volumes its own voice routine plays each sequence at, and exits non-zero where a class differs, where a class runs no word, where the model answers nothing for a word below the one `UNSET` names, Oddysee's Slog's from 17, and where the voice routine of a disc `releases.json` names as the base plays a sequence at other volumes than `PLAYED`'s, a release's said in a line;
  `--table` narrows it.
  Every disc [releases.json](../tools/data/releases.json) lists agrees, as the driver's record of what ran has it ([ps1-code.md](ps1-code.md#every-check-over-the-discs)).
  Of those the German release's, 7741 and 10341, plays Stop it at 127 and 90 on both executables where the base discs play it at 115 and 80, and agrees told those.
- What a pass leaves open.
  - Of 55 single changes to the model, every term of each class's among them, the base discs' runs fail on 51 and the German release's on one more, the model playing Exoddus's sequences at the base discs' volumes whatever its disc plays, which on the base discs are the same;
    the three left cannot show on any disc the check runs:
    two that hand the model the volumes it is told otherwise, taking those told whole or Oddysee's sequences at the base discs' whatever is told, every disc's reading holding every sequence the model plays and every Oddysee release playing the base discs' volumes, and a Slig's move pitched from its row's high end, every row of Oddysee's table having both ends alike.
    `tools/tests/test_classes.py` fails on all 55.
  - Of 53 to the check, its finder, the reading of the volumes, its console, its sweep and its verdicts, the suite fails on 37 and with the discs' runs 48;
    the five left are two shapes the discs hold once either way, the query taken as handed any field and the rect as any other callee handed the map among others, the rect's answer, which no routine reads on the camera's own screen, and two that narrow how widely a run looks or what it compares, the dice of a rolling word at three places alone and the cursor left uncompared, which a model agreeing with the disc passes.
  - Beyond those:
    the neighbouring screens and their fades, the direction query being answered with the camera's own;
    a word past its table's length, which reads whatever lies there and Oddysee's Slog past 16 a register its caller left, the model answering such a word with nothing;
    Exoddus's main menu's routine, which hands its words from its frame table and is read by the census and not run;
    and where an object keeps its fields, which is written down.
- `python3 tools/class_trace.py AO move 5 --scale half` prints what the model makes of a call over the tables the site ships, with no disc:
  each class's rows as the committed census has them and the dice of the game's sprite sidecar.
  A sequence the voice routine plays is at the base discs' volumes, and the one a Paramite's word plays at the volume the census's table gives it.
- What it does not hold:
  when a class's routine is called and with what word, volume and object, which is the census's to read and the decomp's to time;
  which words an object's field gives, the possessed creatures' lines and a Mudokon's mood answer among them;
  what the players and the game's call make of what they are handed, which the voice's check runs;
  and what the sequence player plays, which is the sequences'.