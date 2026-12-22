# The PlayStation's voice of an effect

Each game's voicing of an effect, of a note with no row and of a sequence's note, found in its executable and run beside its model:
an effect over every row of its table, a note with no row over every call of it its census names and every row's note, and a sequence's note over every note of the sequences its census names, in every bank a level loads.
[ps1-voice-runs.md](ps1-voice-runs.md) has the runs the model's port is held to.
[ps1-code.md](ps1-code.md) has the interpreter the checks run in and what every port shares.

## The voice of an effect and its check

- [tools/oddmap/voice.py](../tools/oddmap/voice.py) models how each game voices an effect, a note with no row and a sequence's note, from the game's call for an effect or for a note with no row, or the sequencer's key-on of a note, to the words the SPU is handed for each voice.
  The two games link other builds of the sound library, and one model answers for both:
  `BUILDS` names what a game's build has apart from the other's, and a `World`, like each function of the law the builds answer apart, takes the game.
  A `World` is what a call shares with the game and the library:
  the dice and the cursor every roll of the engine's moves, the banks opened, each as [sound.py](../tools/oddmap/sound.py) reads one, with the ones a row's block counts, the library's 24 voices, and what a vertical blank has yet to hand over.
  It holds the words of the machine besides, which the law reads and no call hands it, each as the voices' set-up leaves it:
  the library's mono word, its damper and its hold on silent voices at none and the game's word for a varied pitch at one, and in Exoddus the library's mask of reserved voices at none.
  Its `effect`, `effect_at` and `effect_sides` are the game's calls for an effect by its number, `play` and `play_sides` the two players over a row, `play_note` its player of a note with no row, `key_on` and `change` the library's key-on and its change of a voice's pitch, `key_on_note` its key-on of a sequence's note, handed what the sequence's record holds of the channel's volume and of the sequence's two, `key_off`, `key_off_note` and `key_off_kind` its key-off of a voice by its place, of a note and of a sequence's voices, `stop` the game's stop of the voices of a mask, `allot` the library's allocator and `blank` its hand-over at a vertical blank;
  a `Voice` is a voice's record, the velocity of the last sequence's note that keyed it among it, with the six words kept for its registers.
  The law stands apart as functions an emit or a port can ask:
  `tones`, the slots of a program a note keys, `pitch` and `sides`, each of a game, and `body`, `repitch`, `bend`, `balance` and `main`, which are one for both.
  [sound.md](sound.md) has the law in full, and says of each term what Exoddus's has otherwise.
- The dice are a disc's own, and so is what the machine holds either side of its pitch table (`around`), which a pitch off an end of the table reads.
  The check hands the model those halves off the machine, and again after every blank and every word set by hand, a library keeping words of its own there:
  Exoddus's has its mask of reserved voices before the table, and after it what the SPU library keeps of the voices keyed.
  The table is the model's constant, so a disc whose table differed is refused rather than passed on one of its own.
  `rate` and `gain` are held to no disc: what the SPU makes of a pitch is its model's, below, and what it makes of a side its published description.
- No address is written down, and no overlay is asked the way in:
  `code` in [tools/oddmap/voicecode.py](../tools/oddmap/voicecode.py) starts at the table of effects, which `sound.table` finds by its rows, and a shape is one both builds answer to but where it names a game.
  The routines that build the table's address are the game's calls for an effect, and what they call are its two players:
  the mono player, which two of them call and nothing else, the one of the two that builds the pitch asking for a row's own being the call at that pitch, and the player at two sides, which a third calls and nothing else;
  the call by the camera is the one of the game's calls that calls both.
  Both players make the same three calls:
  the roll of the dice calls nothing, the library's key-on makes one call and the change of pitch two, the one word they load is where the level's banks are listed, and the one half the game's word for a varied pitch.
  Of the key-on's other callers, the one that rolls is the game's player of a note with no row.
  The key-on's call makes a volume and a pan of two sides, and its one call is the key-on proper, which makes eight:
  the bank's set-up, which the change of pitch calls too, the key-off of a note, the choice of tones, the allocator, the sample and envelope, the noise, the pitch and the two sides.
  The key-off of a note makes two calls, of which the one nothing else makes silences a voice of noise and the other keys a voice off;
  the half the key-off of a voice loads by name that the key-off of a note stores is the voice it keys off, the one of its callers that stores there its own first argument, or a copy of it, neither written over since, is the key-off by place, and the one of that one's callers that compares a number with the 24 voices is the game's stop of a mask.
  The change of pitch's other call is its pitch, and the table of halves it loads by an index, which the key-on's pitch loads too, is the pitch table.
  The half both players store by name is the guard they raise about a key-on, and the one routine that loads it is the game's routine for a vertical blank;
  its one call is the library's tick, whose first call is the flush, and of the flush's callers the one that ends on it sets the voices up, handed their count by its one caller.
  The one routine that builds the blank routine's address starts the game's sound, and its last call sets the main volume, with the two sides it hands it.
  Of the halves the set-up stores by name, the one that the two sides and the noise both load and the flush loads neither whole nor by a byte is the library's mono word, and the one that the sample and envelope load and the key-on proper does not is its damper;
  of the bytes it stores by name, the one that the flush loads and the allocator does not is the library's hold on silent voices.
  The allocator is where the builds are told apart:
  Oddysee's makes one call, which silences the noise, and loads no word by name, and Exoddus's makes none and loads one, its mask of reserved voices, so that an executable is found under its own game alone.
  The one routine that stores a register at the word the players load loads a level's banks, each by the routine it calls twice running;
  of that one's calls the one that goes on to test a header's form opens a bank, and the two after it send its bodies and wait for the sending's end, which asks the BIOS for an event.
  The table the flush builds or stores a half at by an index that the sample and envelope store a half at by an index is the voices' levels, each in its voice's record, whose address the base discs' flush builds whole and the flush of three of Oddysee's releases reaches by the voice's place;
  the words kept for the SPU the one both the flush and the set-up build, what changed of each voice the bytes the sample and envelope load by an index, and the dice's cursor the byte the roll loads by name.
  A shape that is off is refused by naming the part.
- The builds share little as compiled.
  Of the 26 routines the model stands for, three stand in both games' executables word for word once addresses are masked, the engine's roll, the library's key-on down to its one call and the game's stop of a mask, and the setting of the main volume does but for how it loads one number;
  the other twenty-two are compiled apart, and where one comes to another law `BUILDS` names the term.
  Exoddus's two discs hold one executable but for a byte, which lies in none of the routines found, and the finder gives both the same addresses.
- [tools/voice_verify.py](../tools/voice_verify.py) runs the two side by side, each disc's executable over the banks its own archives hold.
  Nothing it runs builds a hardware address:
  the library's start does, and is not run, and what does run reaches the SPU's registers through words of the executable that hold their address, three in Oddysee's and two in Exoddus's, a voice's being written there only at a vertical blank, from words kept in RAM.
  So the `Console`'s SPU is a page of the machine's RAM, those words turned to it; read by halves, which only a pitch off the front of Oddysee's table does, they still read as the console's.
  Oddysee's flush writes the registers itself, and Exoddus's hands them to the SPU library's routines, which run beneath it as the disc's code.
  The voices are set up by the library's own routine, handed the count its start hands it, and a bank is opened as the game's loader opens one, by the three calls the loading of a bank makes:
  first `MONK`, the bank the loader opens once and keeps beside every level's, then the level's own, the level's list of banks laid as the loader leaves it.
  Answered are the calls the sending makes, with nothing, being the transfer to the SPU's memory, and the BIOS's test of the event that ends it, with its having come.
  A sequence's note is keyed by the key-on proper as the sequencer keys one, the sequence's record laid where the library's table of sequences names it for the note's kind, which `seqcode.code` finds with the key-off of a sequence's voices ([the sequencer](ps1-sequencer.md#the-sequencer-and-its-check)):
  the channel the note is of, its volume among the others' laid at 3, and the sequence's two volumes.
  What the tool lays out apart for the two builds is a voice's record, 52 bytes in Oddysee's and 54 in Exoddus's, with where each keeps what the model names (`LAYOUTS`), a sequence's record, 172 bytes and 176, with where each keeps what the key-on reads (`NOTED`, which a test holds to the sequencer's check's layouts), the row a player is handed, and what a call is handed of the object that sounds, which is the object in Oddysee and its scale in Exoddus.
- Every call then runs whole as the disc's code:
  the game's calls, the players, the player of a note with no row, the roll of the dice, the library's key-on with the choice of tones, the allocator, the pitch and the two sides beneath it, the change of pitch, the key-on of a sequence's note, which is the key-on proper with all beneath it, the key-off of a note, the key-off by place and the key-off of a sequence's voices with the key-off of a voice beneath them, the game's stop, the setting of the main volume, and at a blank the game's own routine with the library's tick and flush under it.
  The noise, the key-off's silencing of a voice of noise and, in Oddysee, the allocator's silencing of a noise voice are refused where a run reaches them, the model holding no voice of noise.
- After every call it compares what the call answers, the dice's cursor, and of each of the 24 voices its record (whether it is on, its level, priority and age, the bank, program, note and slot it was keyed with, its pan, the kind of key-on that keyed it and the velocity of the last sequence's note that keyed it), the six words kept for the SPU and which of them have yet to be handed over.
  A voice's body is compared by its address, which is to be the body's place among its bank's bodies past the address the opening gave the first.
  After every blank it compares what each register of each voice holds on the page, the word handed or the mark the tool left there, and the voices the SPU is handed to key on, to key off and for its reverb.
  The first thing that differs is named with its bank, step and call.
- A run is a bank a level's record names, twelve on Oddysee's disc and fifteen on Exoddus's two, of which each holds fourteen, opened in a machine as the disc loads it.
  Every row of the table is called for at every volume a player hands on and at volumes either side of them, for no object or one drawn at full scale or at half;
  at its own pitch from every place of the dice's cursor, where its range is one;
  and four times over through the call at a pitch, the two players, the call at two sides and the call by the camera on the camera's own screen, at volumes, sides, ends and scales drawn from `--seed`, a third of the mono player's calls followed by the game's stop of the voices the call answered.
  The main volume is set as the game's start sets it and then to a volume drawn for each row, which no key-on is to take notice of.
  Blanks fall between the calls, a third of the voices found silent under three rows of four, so that voices are let go and given again, and none under the fourth, so that every tone takes a voice from another.
  Then each call of the player of a note with no row the census names, which keys program 0's note 36 of the bank opened first, `MONK`, at 90 in Oddysee and at 70 in Exoddus, is made as the game makes it, its voices stopped as the game stops them, and the player is called over every row's program and note in the bank at a volume and the ends of a pitch drawn, a third of them stopped so.
  Then every note the sequencer keys of the sequences the census names that the disc's archives hold, 254 of Oddysee's and 222 of each of Exoddus's discs, is keyed in the bank three times, under a kind of slot 0, 1, 5 or 15 and track 0 or 1, at a channel's volume, two volumes, a velocity and a pan drawn, a third of them then keyed off by the note and a quarter with every voice of the sequence, a blank after each finding a third of the voices silent.
- What the discs' rows and banks do not reach is put there by hand: `voice.by_hand` gives a bank made up and the steps taken over it, and says what each is for.
  The bank is one for both games, and so are the steps but for the last of Exoddus's; they open on a key-on whose pitch is read off the front of the pitch table, before any blank has fallen.
  The bank's own volume and its programs' are other than full, its tones have every pan, priority and mode, shifts past a semitone, a volume and a pan past 127, centres that read either half of the word before the pitch table, a program of sixteen tones that every note keys and a slot past its program's count;
  one program is of what the builds read apart, tones whose ranges end past note 127, centres, volumes and priorities past 127 and shifts either side of where a signed one comes to none, and two count more tones than a program has.
  The steps are rows of a program past the bank's last, of one past 127 and of a bank not open;
  volumes, sides, ends and numbers past sixteen bits;
  ends that meet, lie the wrong way round and span all of sixteen bits;
  the player of a note with no row at every program and at none, at the bank opened first and at one not open, at banks past a byte, past sixteen bits and under none, at a program past a byte, which runs into the bank, at a note past sixteen bits and at volumes either side of what it holds one to and past sixteen bits, at ends that meet, lie the wrong way round, span 255 and 256, come to none in their low sixteen bits alone and reach the greatest and the least, and at every 49th pitch of two octaves;
  the library's key-on and its change of pitch called by themselves, the key-on at sides of none, which keys its note off, and the change at a voice past the last, at one let go and with a blank between it and its key-on;
  the library's key-off of a voice by its place, past the last, at places past it whose low byte names a voice, and by sixteen bits;
  the game's stop of the voices a player answered and of masks of none, one, every other and all, past the last and of every bit, each between two key-ons the later of which may take the voices it keyed off;
  the library's key-off of a note, of an effect's kind and of others, at notes past 0x7FFF and past sixteen bits, at banks and programs past them, and at a kind, a bank and a program whose low byte is a keyed voice's and whose low sixteen bits are not;
  the library's key-on of a sequence's note at notes of four programs, at a channel's volume of none, of one, past 127 and under none, at two volumes apart either way, past 127 and past sixteen bits and at velocities and pans drawn, then at velocities of none, one, past a byte and past sixteen bits, each before a player, and at banks and programs past a byte and past sixteen bits, and its key-off of a sequence's voices of a kind whose low sixteen bits are a keyed voice's and of ones whose low byte alone is, of every kind and of an effect's;
  760 tables of voices stood by hand before a key-on, at every mix of on and off, of levels and priorities that tie, of priorities either side of none and of ages either side of sixteen bits' sign, 170 of them keyed two tones by the player of a note with no row first, each then stopped as the player answered or one of its voices keyed off by its place;
  blanks of silence run past a round after a key-on at each of its places;
  each of the four words both builds read set to one, to more and to none, under both players, the call at two sides, the library's key-on, its key-on of a sequence's note and the player of a note with no row, with blanks of silence run past a round under each;
  rows of a volume and a note past 127;
  the calls at volumes of one and two and past sixteen bits for an object at half scale, and at scales that are half a scale's in their low sixteen bits alone;
  a bank and a program past the last a library can hold, keyed at two sides and at none, and a bank not open keyed at none;
  and the main volume at eleven volumes.
  Exoddus's steps end on the two programs that count past a program's tones and on its mask of reserved voices, set to one voice, to every other, to all but one, to all, past the last and to none, each after a key-on of a note, and under each a voice changed to the two pitches read off the front of the pitch table where the base discs' library keeps the mask, that note keyed off, the voices a player answered stopped and two of a sequence's notes keyed and its voices keyed off, and then drawn over 120 more tables.
  A test of the builder's holds the steps to every line of the model's law but its refusals.
- A bank's line counts its calls, how many of them were a sequence's note and how many the player of a note with no row's, and its blanks, the voices keyed and how many of them were taken from a voice not yet let go, the voices keyed off, the calls answered with none, the rolls and the bytes of the dice they took, the voices of earlier calls changed in pitch and the voices let go.
  A disc's last line counts the instructions the runs reached of the 26 routines the model stands for, the library's key-off of a sequence's voices and the player of a note with no row among them, 2,407 of Oddysee's 2,539 and 2,492 of Exoddus's 2,673, and names what the game's start hands the main volume;
  `--unrun` lists the rest by routine.
  Of the rest, 23 in either build nothing can reach: the traps a division is compiled with, three jumps that lead nowhere and the rounding of a sum that is never under zero.
  The others, 28 of Oddysee's and 33 of Exoddus's, are what the model holds none of:
  the noise, Oddysee's allocator's silencing of a noise voice, the key-off's silencing of a voice of noise, the key-off by place's answer while the library's word about its work stands, and in the flush the letting go of a noise voice and two calls through pointers for a voice whose record holds words no key-on sets;
  and 81 of Oddysee's and 125 of Exoddus's are the call by the camera's for the screens beside the camera's own, which a card never plays.
- `python3 tools/voice_verify.py --game AO` takes the disc from `$ODDWORLD_DISC_AO` and `--game AE` both of Exoddus's from `$ODDWORLD_DISC_AE`, or a release's images by `--disc`.
  It spreads the banks over the machine's cores and exits non-zero where a line differs or will not run, and at once where a bank a level names is in no archive of the discs given;
  `--bank` narrows it, and `--bank ""` is the run by hand alone.
  Oddysee's base disc is 319,779 calls, 9,274 of them a sequence's note and 1,852 a note with no row, and 112,867 blanks in 861 million instructions, and Exoddus's two are 817,422 calls, 18,944 of them notes and 4,412 notes with no row, and 285,076 blanks in 3.3 billion.
  Every disc of [releases.json](../tools/data/releases.json) has been run, as the driver's record of what ran has it ([ps1-code.md](ps1-code.md#every-check-over-the-discs)):
  Oddysee's base and its eight releases, Exoddus's base and its six.
  Each agrees in all its lines, an Oddysee disc in thirteen and an Exoddus pair in 30, over the base's calls and blanks.
- What a pass leaves open.
  Of 370 single changes to the model, every term of either build's law among them and each term where the two part, the two games' checks fail on 357 between them, each at its run by hand, Oddysee's on 300 and Exoddus's on 334, and the thirteen they pass cannot show on a disc.
  Two thirds of a side under zero are cut toward zero, and a player holds any side under its least to its least whichever way they are cut.
  A key-on forgets a voice's silence at all sixteen places of the library's round, of which the sixteenth is written and never read.
  Exoddus's players read a row's program and note signed, and its pitch the note, where a program past 127 is answered with none and a note past 127 keys nothing whichever way either is read, which is eight of the thirteen;
  a row's block past 127 the model refuses, the console reading before its level's list, which is two;
  and a game that is neither is no disc's.
  The builder's suite, which needs no disc, fails on 362 of the 370, the eight it passes being the forgotten silence and seven of the readings of a program and a note.
  Of 62 single changes to the finder and the readers of compiled code under it the suite fails on every one and the checks on 41, the 21 they pass being parts of a shape that the three executables do not need to be told by, three of them to the index that three of Oddysee's releases store a voice's level by, and refusals none of them meets.
  Of 70 to the check itself, its layouts, its console, its run, its sweep and its steps by hand, the suite fails on 66 and the checks on 41:
  the two that pass both read a record's bank as it is, which is never under none, the two that a disc alone fails are in the reading of a disc, which no test runs, and what the checks pass and the suite fails is what a check cannot miss of itself, a step left out of its own run, how the banks are spread over the discs and the emit's and the trace's asking of the model, neither of which it runs.
  Of 67 single changes to the key-offs and the stop, 37 to the model, 16 to the finder and 14 to the check, the runs by hand of both base discs and of Oddysee's European release fail on 50 and the builder's suite on 66.
  The runs fail on every change to the law but one, which cannot show: a blank handing the voices to key on without taking out those to key off, which a key-on and a key-off keep apart.
  Among those they fail on are a place, a kind, a bank, a program and a note each told by its low byte, and Exoddus's key-off of a note keying off a reserved voice and its stop and key-off by place passing over one, which fail Exoddus's run alone.
  The eight changes to the finder the runs pass are parts of a shape the executables do not need to be told by:
  the stop taken for any caller of the key-off by place, which has one;
  a copy by an `or`, which none makes, or of any two registers;
  a store through any register;
  a register written over still taken for the first argument, three ways, no key-off by place writing over what it stores;
  and a comparison by `slti` alone, the stop's own.
  Following no copy fails the European release alone, which copies the first argument as two other releases of Oddysee do.
  The eight changes to the check the runs pass are what a check cannot miss of itself:
  what it counts, its comparison of the voices to key off, the stop of None, the stops of a bank's run, the routines it counts and its refusal of a silencing no run reaches.
  Beyond those:
  what lies either side of the pitch table is the machine's as the last blank or word set by hand left it, so a store there that neither follows would be missed;
  Oddysee's runs store nothing within those halves, and Exoddus's only what the SPU library keeps of the voices keyed, at a blank.
  One row alone of Oddysee's reaches them at its own pitch, the first of the table, at a place that holds none, and no row of Exoddus's does.
  And two banks are open in every run, so the number a third is opened under is the model's alone.
  Of 42 single changes to a sequence's note, 26 to the model and 16 to the check, the runs by hand of both base discs fail on 31, Oddysee's on 28 and Exoddus's on 31, which alone fails Exoddus's square of a note's sides, its key-off passing over a reserved voice and its record's channel, and the builder's suite on 41.
  The one neither fails is the note's volume kept in sixteen bits, which the sides read by its low byte all the same and no record keeps;
  the suite alone fails a note of a slot past the sixteen let through, which no run makes, the console reading past its table there.
  The nine changes to the check the runs pass are what a check cannot miss of itself, a volume laid at every channel, the velocity left uncompared and what the runs count, and the notes of a bank's run, which the runs by hand do not make:
  left out, keyed once, never keyed off with their sequence and taken from every sequence the discs hold.
  Of 24 single changes to the player of a note with no row, 17 to the model, 3 to the finder and 4 to the check, the runs by hand of both base discs fail on 19 and the builder's suite on 22, 22 between them.
  The two neither fails cannot show:
  the bank read unsigned, which past 0x7FFF names none the library holds, and the finder taking the callers of the change of pitch for the key-on's, which in every executable come to the same routine.
  The runs pass three more that the suite fails:
  the ends handed turned, which the roll turns back, and the check's own runs of a bank, the census's calls and every row's note left out, which the runs by hand do not make.
- What it does not hold:
  that the game calls for an effect or stops one at all, when, how loud, at what pitch and of which voices, which is each object's own;
  that a sequence's record holds the channel's volume and the two volumes a note's key-on reads there, which the sequencer's check holds of the record and this one lays by hand, and a note of a sequence in a slot past the library's sixteen, which the model refuses;
  in Exoddus a key-on of the game's own under the players' guard, which nothing on its discs calls by name;
  the call by the camera for any screen but the camera's own, which a card's press never makes;
  that a row's block is an entry of its level's list and the level's bank the one its record names, which is the loader's, the list being laid here as it leaves one;
  the address the SPU's memory gives a bank's first body;
  when a blank falls, a call being whole here where a console's blank can fall between a key-on and its change of pitch, the players raising a guard word about the key-on alone;
  the key-off by place's answer of -1 while a word the library raises about its work stands at one, which the key-off raises and clears itself and three routines the model does not stand for store besides, so that it stands at none at every call here;
  the level a voice's envelope stands at, which the SPU reports and the tool makes up;
  who sets the words, each set here by hand:
  the mono word is set and cleared by two routines of the game that the menu's overlay alone calls, `S1.OVL` in Oddysee and `ST.OVL` in Exoddus, the damper is 2 while a sequence holds its damper pedal down, the hold on silent voices the voices' set-up clears and nothing else in an executable or its disc's overlays stores by name, 29 of them on Oddysee's disc and 115 and 158 on Exoddus's two, and the word for a varied pitch and Exoddus's mask of reserved voices an executable holds at one and at none and neither it nor any of the overlays stores by name;
  the rest of a voice's record, where the library keeps the pitch the voice was keyed at, the number its tone names a body by and the half between its age and its level, both of which a key-off of a voice clears, and its program's block;
  and what the SPU makes of any word it is handed.
- `tools/tests/test_voice.py` holds the model to rows, banks, notes, notes with no row and voices worked by hand, Exoddus's terms each beside Oddysee's, and `tools/tests/test_voice_verify.py` `code` to a synthetic executable of either build and its refusals, the tool's run and its check of a bank to a console that answers as a model does and lies about one word at a time, the notes it reads and keys, the calls of the player of a note with no row it reads off the census and makes, and its `Console` to where each build keeps a word and lays a sequence's record, the latter held to the sequencer's check's layouts.
  They guard the model against a slip; only the discs prove it.
