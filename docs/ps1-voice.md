# The PlayStation's voice of an effect

Each game's voicing of an effect, of a note with no row and of a sequence's note, found in its executable and run beside its model:
an effect over every row of its table, a note with no row over every call of it its census names and every row's note, and a sequence's note over every note of the sequences its census names, in every bank a level loads.
How the model, the finder and the check are built is their docstrings' to say:
[tools/oddmap/voice.py](../tools/oddmap/voice.py), [tools/oddmap/voicecode.py](../tools/oddmap/voicecode.py) and [tools/voice_verify.py](../tools/voice_verify.py).
[ps1-voice-runs.md](ps1-voice-runs.md) has the runs the model's port is held to.
[ps1-code.md](ps1-code.md) has the interpreter the checks run in and what every port shares.

## The voice of an effect and its check

- [tools/oddmap/voice.py](../tools/oddmap/voice.py) models how each game voices an effect, a note with no row and a sequence's note, from the game's call for an effect or for a note with no row, or the sequencer's key-on of a note, to the words the SPU is handed for each voice.
  Each says its term of the law in its own words, with what Exoddus's has otherwise.
- The dice are a disc's own, and so is what the machine holds either side of its pitch table (`around`), which a pitch off an end of the table reads.
  The check hands the model those halves off the machine, and again after every blank and every word set by hand, a library keeping words of its own there:
  Exoddus's has its mask of reserved voices before the table, and after it what the SPU library keeps of the voices keyed.
  The table is the model's constant, so a disc whose table differed is refused rather than passed on one of its own.
  `rate` and `gain` are held to no disc: what the SPU makes of a pitch is its model's ([ps1-spu.md](ps1-spu.md)), and what it makes of a side its published description.
- No address is written down, and no overlay is asked the way in:
  `code` in [tools/oddmap/voicecode.py](../tools/oddmap/voicecode.py) starts at the table of effects, which `sound.table` finds by its rows, and a shape is one both builds answer to but where it names a game.
  A shape that is off is refused by naming the part.
- [tools/voice_verify.py](../tools/voice_verify.py) runs the two side by side, each disc's executable over the banks its own archives hold.
  Nothing it runs builds a hardware address:
  the library's start does, and is not run, and what does run reaches the SPU's registers through words of the executable that hold their address, three in Oddysee's and two in Exoddus's, a voice's being written there only at a vertical blank, from words kept in RAM.
  So the `Console`'s SPU is a page of the machine's RAM, those words turned to it; read by halves, which only a pitch off the front of Oddysee's table does, they still read as the console's.
  Oddysee's flush writes the registers itself, and Exoddus's hands them to the SPU library's routines, which run beneath it as the disc's code.
  The noise, the key-off's silencing of a voice of noise and, in Oddysee, the allocator's silencing of a noise voice are refused where a run reaches them, the model holding no voice of noise.
- What the discs' rows and banks do not reach is put there by hand: `voice.by_hand` gives a bank made up and the steps taken over it, and says what each is for.
  A test of the builder's holds the steps to every line of the model's law but its refusals.
- `python3 tools/voice_verify.py --game AO` takes the disc from `$ODDWORLD_DISC_AO` and `--game AE` both of Exoddus's from `$ODDWORLD_DISC_AE`, or a release's images by `--disc`.
  It spreads the banks over the machine's cores and exits non-zero where a line differs or will not run, and at once where a bank a level names is in no archive of the discs given;
  `--bank` narrows it, and `--bank ""` is the run by hand alone.
- What a pass leaves open:
  what lies either side of the pitch table is the machine's as the last blank or word set by hand left it, so a store there that neither follows would be missed;
  Oddysee's runs store nothing within those halves, and Exoddus's only what the SPU library keeps of the voices keyed, at a blank.
  One row alone of Oddysee's reaches them at its own pitch, the first of the table, at a place that holds none, and no row of Exoddus's does.
  And two banks are open in every run, so the number a third is opened under is the model's alone.
- What it does not hold:
  - that the game calls for an effect or stops one at all, when, how loud, at what pitch and of which voices, which is each object's own;
  - that a sequence's record holds the channel's volume and the two volumes a note's key-on reads there, which the sequencer's check holds of the record and this one lays by hand, and a note of a sequence in a slot past the library's sixteen, which the model refuses;
  - in Exoddus a key-on of the game's own under the players' guard, which nothing on its discs calls by name;
  - the call by the camera for any screen but the camera's own, which a card's press never makes;
  - that a row's block is an entry of its level's list and the level's bank the one its record names, which is the loader's, the list being laid here as it leaves one;
  - the address the SPU's memory gives a bank's first body;
  - when a blank falls, a call being whole here where a console's blank can fall between a key-on and its change of pitch, the players raising a guard word about the key-on alone;
  - the key-off by place's answer of -1 while a word the library raises about its work stands at one, which the key-off raises and clears itself and three routines the model does not stand for store besides, so that it stands at none at every call here;
  - the level a voice's envelope stands at, which the SPU reports and the tool makes up;
  - who sets the words, each set here by hand:
    the mono word is set and cleared by two routines of the game that the menu's overlay alone calls, `S1.OVL` in Oddysee and `ST.OVL` in Exoddus, the damper is 2 while a sequence holds its damper pedal down, the hold on silent voices the voices' set-up clears and nothing else in an executable or its disc's overlays stores by name, 29 of them on Oddysee's disc and 115 and 158 on Exoddus's two, and the word for a varied pitch and Exoddus's mask of reserved voices an executable holds at one and at none and neither it nor any of the overlays stores by name;
  - the rest of a voice's record, where the library keeps the pitch the voice was keyed at, the number its tone names a body by and the half between its age and its level, both of which a key-off of a voice clears, and its program's block;
  - and what the SPU makes of any word it is handed.
