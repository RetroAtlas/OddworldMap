# Sound: what the discs hold of it, how it is read, and the law it is voiced by

The reader of a game's banks, level records, tables of effects and sequences:
how a level's record, its bank and a table of effects meet, why an effect is a row and goes by its word, how a class's table is read where its routine indexes it, how a sequence goes by its name and is the chunk its level's sequence file holds under it, the one id a sound goes by, why a level is its id and not its archive, and what the reader keeps of a record.
The law by which each game voices an effect, a note with no row and a sequence's note, call by call, from the tones a note keys to a voice's pitch, sides, envelope words and body, with how it keys its voices off, sets its reverb up and writes a level's depth, and what of that is the sound chip's published description and on no disc.
What the SPU makes of a body, a pitch and a voice's envelope words, rule by rule, each with what holds it, the captures of a console's voice, the asserts of its envelope, the published description alone or nothing, and what its reverb makes of the voices sent to it, the published description's network with what that leaves unsaid the model's.
How the library's sequencer plays a sequence's bytes, rule by rule, each with what holds it.
What of all that the site is written, what of the law the index and the banks' files carry, and what the emit refuses so that a port may take it for granted.
And the census of the calls each game's code makes for an effect or a sequence: what a row holds and does not, and how each sound a brain states is held to a row.
How the map plays it is in [viewer-sound.md](viewer-sound.md).

## The reader of a game's sound

[tools/oddmap/sound.py](../tools/oddmap/sound.py) reads a game's sound as its discs hold it.
It is a reader alone: what the site is written of a game's sound is `sounds.py`'s, below.
Three readings meet in a bank.
`levels` gives each level's record off the executable, by level id: the bank the level loads, its sequence file and its reverb depth; `records` gives where each record lies.
`bank` gives a bank's programs, tones and bodies from the `.VH` and `.VB` a record names, which lie in the level's archive (`archives` in `records.py` gives the fullest copy of one).
And `table` gives a table of effects as the executable holds it, with `effect` the row that goes by a word.
The formats, and where the decomp's copies differ from the discs', are in [format-gotchas.md](format-gotchas.md); the cache of the decomp's rows is in [decomp.md](decomp.md).

- **An effect is a row, not a recording.**
  A row names a program and a note, and what it keys is whichever tones of that program hold the note in the bank the level loaded.
  An effect therefore has no sound of its own to look up:
  one row keys other tones, other bodies or nothing from one bank to the next, and whatever is said of an effect's sound is said of a row and a bank together.
- **An effect goes by its word.**
  The two games number their effects apart (`SligShoot` is row 6 of Oddysee's main table and row 5 of Exoddus's), so a row's number means nothing outside its own table:
  `effect` takes the word, and refuses one that several rows go by.
- **A class's table is read where its routine indexes it** (`classes`, with `class_row` the row in a place, refused past the table's length).
  Abe, the Mudokons and the creatures play rows of tables of their own, eight in Oddysee and ten in Exoddus, each under a short name curated a table:
  `move` and `voice`, Abe's and the Mudokons' movement and voices, `sligmove` and `sligspeak`, `slog`, `scrab`, `paramite`, Oddysee's `elum`, and Exoddus's `fleech`, `glukstep` and `glukspeak`.
  A routine indexes a table where it hands the mono or the stereo player a row at the table's address plus an index made of one of its own arguments, the word it is handed, or plus one made of none of them and of nothing it loads where it takes that argument through a switch, as the two movement routines and Oddysee's Elum's do;
  the game's calls for an effect index the table of effects so and are passed over, and a routine that indexes a table by what it loads, as Exoddus's main menu indexes two by its frame table, is no class's.
  A table runs from that address to the first past its first row that its unit's own code names, built whole or loaded or stored there by name, but for what the routines that index it alone name and what lies in a row a class's routine hands a player whole, and an overlay's last runs to the overlay's end.
  It is the class's whose decomp rows more than half of its rows are, under the decomp's words for them, and every copy of a class's table holds the same rows.
  No routine checks a bound, each indexing its table by its word's low byte, so a row past the length is whatever lies there.
  On the base discs that is Oddysee's eight tables, 118 rows in 60 copies, two in its executable and 58 in its overlays, and Exoddus's ten, 161 rows in 125 copies, two in its executable and 123 in its overlays;
  [format-gotchas.md](format-gotchas.md) has where the disc's tables part from the decomp's, and [decomp.md](decomp.md) the cache of the decomp's rows, which `tools/data/class_names.json` names where the decomp names none ([curated-data.md](curated-data.md)).
- **A sequence goes by its name, and is the chunk its level's sequence file holds under it.**
  `sequences` gives the executable's table of sequences, each record whole, and `chunks` a sequence file's chunks, each by the one name of the table whose hash, `seq_hash`, is its id, as the game's loader takes them;
  a chunk of another tag, or one that no name or two names hash to, is refused.
  So a sequence the table names is whatever the BSQ of the level it plays in holds under its name, or nothing where the BSQ holds none, and the discs hold a name's chunk alike in every BSQ that holds it ([format-gotchas.md](format-gotchas.md)).
- **A sound goes by one id wherever it is named** (`soundId` in [js/model/soundid.js](../public/js/model/soundid.js)):
  a main table's row by its word, with `#` and the row's place after it where several rows go by the word, as the census writes `PossessEffect#21`;
  a row of another table by that table's short name, curated a table, and the row's place, `voice/3`;
  a sequence by `seq/` and its name;
  and the note keyed with no row by `note/` and a name of its own.
  So a word one row goes by is its own id, and the live map's words stand as they are.
  The census, the brains' statements and the cards' catalogue name a sound so, and [tests/unit/soundid.test.js](../tests/unit/soundid.test.js) holds the grammar and every effect either census names to a main table's row.
- **A level is its id, not its archive.**
  An Exoddus ender shares its base's archive and name and loads another bank, so the records are keyed by level id, and which bank a path sounds through is asked of the id it is played under, never of the archive its screens lie in.
  The reader can only number the records from the first one it finds, so `levels` takes the game's own names by id (`level_short`) and refuses a record standing in another level's place.
- **Nothing of a record is dropped, or read as more than it is.**
  A header, a program and a tone come back as every field of their records, the reserved ones among them, each number unsigned, and a bank's tones as all sixteen slots of each program that has any, the spare ones too.
  Which of them a note keys is the library's rule and no part of the reader.

## The law each game voices a sound by

[tools/oddmap/voice.py](../tools/oddmap/voice.py) is how each game voices an effect, a note with no row and a sequence's note:
a model of a game's calls and players, of the library's key-on beneath them and of its key-on of a sequence's note, held to the discs' own code by `tools/voice_verify.py` ([ps1-voice.md](ps1-voice.md)).
The two games link other builds of the sound library, and the model takes the game wherever the builds part (`BUILDS`).
The site is written none of its answers, only what it reads, for a port to answer from.
The law below is Oddysee's, and a term that Exoddus's has otherwise ends on a sentence that says how; a term with none is one law for both.
Every division is cut down unless the term says otherwise:

### The game's calls and its players

- **A call for an effect** names a row by the low byte of its number.
  Given no volume, in its low sixteen bits, for an object at half scale, it asks for two thirds of the row's volume, cut toward zero;
  the call at two sides asks for two thirds of each side for such an object, whatever the sides.
  A call at a pitch hands the pitch as both ends of the range.
  Exoddus's calls are handed the scale itself, where Oddysee's are handed the object.
  Its two that hand one volume take none for the row's own first and ask for two thirds of whichever stands, so that a volume a call is given is lowered for an object at half scale too, and two thirds that come to none, as of a volume of one, are the row's own once more.
- **A player** takes a volume of none for the row's own and holds a volume, or each of two sides, between 10 and 127.
  An end of the pitch range handed as 0x7FFF is the row's own, each end apart.
  It keys the row's program and note in the bank the row's block counts in the level's list, and then, where either end is not zero, rolls a pitch between them and changes each voice the key-on answered with to it.
  A row that keys nothing rolls all the same.
  Where the game's word for a varied pitch is none the player neither rolls nor changes, and answers nothing whatever was keyed or refused; the executable holds the word at one.
  Exoddus's mono player holds a volume between 1 and 127, and its player at two sides each side between 10 and 127 as Oddysee's does.
  Its row is eight bytes, of which a player reads the block, the program, the note and the volume signed:
  a volume past 127 is under none and is held to 1, a note past 127 keys nothing, and a program past 127 runs into its bank's number, which then names no bank.
- **The player of a note with no row** keys a program's note in a bank the call names by the number the library opened it under, through the key-on the players key a row's through, one routine in either game:
  it hands the key-on the bank above the program, which a program past a byte runs into, the key-on reading the bank by its low sixteen bits, signed;
  it holds a volume between 10 and 127 for both sides, so that one of none in its low sixteen bits is 10 and no row's own, Exoddus's holding it from 10 where its mono player holds it from 1;
  and where either end of its pitch is not none in its low sixteen bits it rolls between them, 0x7FFF an end like any other, and changes each voice the key-on answered with to the roll, as the players do.
  Where the game's word for a varied pitch is none it neither rolls nor changes and answers nothing.
  The game keys one note so, the hum of a change of level or of a change through a movie, but for one into the credits and a movie's within the menu, or in Oddysee within the boardroom, at 90 in Oddysee and at 70 in Exoddus (EXE 0x8003b0a4 and 0x8004812c), and stops it as the change ends:
  program 0's note 36 in the bank the level's loader opens first, before a level's own, and never closes, `MONK`, which every change of level leaves open as bank 0.
  Oddysee keys it once a change, and Exoddus again where a change plays its movie before it loads the next screen, its swap effect 11, a door's or a path change's wipe 8 and the Brewery ender's, once that movie has played (EXE 0x800490f0);
  its other movies, a door's wipe 0, an express well's, a bird portal's and the menu's, play once the change has loaded and the hum has stopped.
- **The roll** is the engine's:
  no byte of the dice where the ends meet, the ends turned where they lie the wrong way round, one byte for a span under 256, `low + byte % (span + 1)`, and else two, read as one signed number of sixteen bits, the first byte the high, whose remainder by `span + 1` keeps the number's sign, so that a roll over a wide range lands as far under its low end as above it.
- **A pitch** is in 128ths of a semitone.
  Of none or more it is `pitch >> 7` semitones and `pitch & 127` above them; under zero it is `~(-pitch >> 7)` semitones and `(pitch - 1) & 127`, a 128th low.

### The library's key-on and its voices

- **The key-on** takes the larger side for the volume and makes a pan of the other:
  64 where they are alike, `(right << 6) / left` where the right is the smaller, `127 - (left << 6) / right` where the left is.
  It answers -1 for a bank that is not open or a program past the bank's last with tones;
  else, at a volume of none, both sides none in their low sixteen bits, it keys off the note as an effect's, below, and answers how many voices it keyed off;
  and else keys every tone the note keys:
  of the program's first slots, as many as the program counts tones, each whose key range holds the note's low byte, in their order.
  Each tone is given a voice, and the mask of the voices given is the answer, or -1 where any tone found none.
  Exoddus's reads the program's count of tones and the note signed, so that either past 127 keys nothing.
- **A sequence's note** is keyed by the key-on proper, which the key-on above ends in, handed by the sequencer the kind its sequence's voices are keyed under, the sequence's slot with its track's number above it, the bank, the program, the note, the velocity and the channel's pan, and reading in the sequence's record the channel's volume and the sequence's own two.
  Its volume is `velocity * channel's volume / 127`, the velocity by its low sixteen bits, cut toward zero and kept in a byte, and its pan the channel's by its low byte.
  It answers -1 for a bank or a program as the key-on does, keys the note off as an effect's at a velocity of none, whatever the volume would come to, and else keys the tones as the key-on does.
  A slot past the library's sixteen reads past its table of sequences, which the model refuses.
- **A voice is given** by the allocator:
  the first that is off and silent;
  else, of the voices whose priority is no higher than the tone's, the lowest in priority, then in the level of its envelope, then the one keyed longest ago;
  none where every voice ranks higher.
  A later tone of a key-on can so take the voice an earlier one was just given.
  Every voice ages by one as a tone is given a voice, and the one given starts at none with the tone's priority.
  Exoddus's passes over the voices of a mask it keeps, its reserved voices, which do not age either;
  the executable holds the mask at none, and neither it nor any overlay of the two discs stores it by name.
  And it reads the tone's priority signed, where both builds rank a voice against the tone's priority, and then against the lowest met, by its low sixteen bits:
  a priority under none is a bar every voice ranks under.
- **A voice is keyed** with its tone's two envelope words as the bank has them, the second with the library's damper added in sixteen bits, a word that stands at none unless a sequence holds its damper pedal down, when it is 2;
  the body the tone names by its low byte, and for a tone that names none the bank's second;
  its bit among the voices sent to the reverb set where the tone's mode holds 4 and cleared where it does not;
  its kind, the kind of key-on that keyed it, an effect's, 33, or a sequence's note's, the sequence's, by its low sixteen bits;
  the velocity of a sequence's note, which a voice keyed by an effect keeps from the last note that keyed it;
  its bit set among the voices to key on at the next blank and cleared among those to key off;
  and its level taken to stand at 0x7FFF until the SPU reports one.
- **A voice is keyed off** by its place, by its note, by a mask or with its sequence.
  The library's key-off of a voice by its place answers -1 for a place of 24 or more in its low sixteen bits, and else keys the voice off and answers none.
  Its key-off of a note keys off every voice keyed by a key-on of the kind, the bank, the program and the note it names, each told by its low sixteen bits, and answers how many;
  a voice keyed off already is keyed off and counted again.
  A voice's note is read signed and the note named not, so a voice keyed at a note past 0x7FFF is never keyed off so, and the voices' set-up leaves each voice of the kind -1 and of bank, program and note none, which a key-off of those keys off.
  The game's stop keys off by its place each of the 24 voices whose bit its mask sets, and answers nothing, and the library's key-off of a sequence's voices keys off every voice whose kind, told by its low sixteen bits, is the sequence's, and answers nothing either.
  A voice keyed off is no longer on, its bit set among the voices to key off at the next blank and cleared among those to key on, so that of a key-on and a key-off of a voice between two blanks the later is what the SPU is handed;
  its level is the SPU's to bring down, the allocator counting the voice free only once the SPU reports it silent.
  Exoddus's key-offs of a note and of a sequence's voices pass over its reserved voices, and its key-off by place and its stop do not.

### A voice's pitch and its two sides

- **Its pitch** counts `steps = note + 60 - centre` semitones, the note by its low byte.
  The octave is `steps / 12` cut toward zero and the semitone what is left, and the word is the half of the pitch table at `semitone * 16 + min(shift >> 3, 15)`, moved up `octave - 5` bits, of which sixteen are kept, or down `5 - octave`, the count of bits taken by its low five.
  The table is 192 halves, `0x1000 * 2 ^ (place / 192)` cut down.
  A note under its tone's centre by more than five octaves, and not by whole ones, reads before the table, whatever the executable holds there.
  Exoddus's reads the note, the centre and the shift signed:
  a centre past 127 counts 256 semitones high, which keys the one such tone its levels' banks hold, the waterfall's of centre 133 in FeeCo Depot's two, at a pitch of none;
  and a shift from 128 to 248 is fifteen sixteenths and one from 249 on none.
- **A changed pitch** counts `(fine + shift) >> 3` sixteenths, the fine part being the pitch's 128ths; sixteen and more carry one semitone to the note, and the rest is not held to fifteen.
  So a voice moves in sixteenths of a semitone, a pitch of 1 to 7 changing nothing of a tone of no shift, and the change is made only of a voice still keyed with the bank, the program and the note the player names, sounding or not.
  A player answered with -1 asks it of all 24 voices, and so changes the voices of earlier calls of the same row.
  Exoddus's change reads the centre and the shift as they are, as Oddysee's does, so a tone keyed by a shift it read signed is changed by the shift unsigned.
- **Its two sides** begin as one level, `volume * bank's volume * 0x3FFF / 127²` and then `level * program's volume * tone's volume / 127²`, the volume by its low byte;
  a sequence's note's are then `level * left / 127` and `level * right / 127`, by the sequence's two volumes.
  Three pans follow, the tone's, the program's and the caller's: one under 64 lowers the right to `right * pan / 63`, any other the left to `left * (127 - pan) / 63`.
  Where the library's mono word is exactly one, which the game sets from its menu, both sides are then the larger of the two.
  Each side is then squared over 0x3FFF.
  A product is kept in 32 bits and a side in sixteen, which no bank of the disc comes near: its greatest side is 0x3FFF.
  Exoddus's leaves an effect's sides as they are and squares only a sequence's note's, so that on a bank and a program of full volume a centred side is `volume * 0x3FFF / 127` and then `level * tone's volume / 127`:
  a tone of 100 at a volume of 35 is 0xDE3 a side, where Oddysee's square would leave 0x303.
  It reads the volume, the program's and the tone's signed, the bank's as it is, cuts the first quotient toward zero and takes the second of the product's low 32 bits.

### What the library hands the SPU

- **At a vertical blank** the library takes the level the SPU reports of each voice, hands the SPU the words that changed of each voice, the voices to key off, the voices to key on of the rest and the ones sent to the reverb, and lets go of a voice that stood silent at the last blank of each of the first fifteen places of a round of sixteen, which is the fifteenth blank running that finds it silent, or the sixteenth.
  It lets none go while the byte it keeps for that, its hold on silent voices, is not none:
  the voices' set-up clears the byte, and nothing else in either game's executable or overlays stores it by name.
  Exoddus's library hands a side in fifteen bits, its hand-over going through the SPU library's own routines.
- **The main volume** the game hands the library, 127 a side in Oddysee and 100 in Exoddus, is set in the SPU's main volume as `volume * 129` in fifteen bits, 0x3FFF and 0x3264.
  No key-on reads it and no voice's side holds it.
- **The reverb** is set up by the library as the game's start and its loader of a level's banks ask it, one law for both games ([ps1-reverb.md](ps1-reverb.md#the-reverbs-set-up-and-its-check) holds it to both executables).
  The start sets the reverb's depth to none, its type to 4 and turns it on.
  The type writes the reverb's 32 registers as the fifth row of the library's table of ten presets holds them, the published description's Studio Large word for word, and its work area's start, 0xF204 in eights of bytes, so that the work area runs from 0x79020 to the end of the SPU's memory, 0x6FE0 bytes;
  it leaves the output volume at none.
  A level's depth, the half at +16 of its record, is written as the loader loads the level's banks:
  it turns the reverb off, sets its depth to none, clears the work area with none, loads the banks, sets the level's depth and turns the reverb on.
  The level change calls the loader whenever the level's id changes and at no change of path within a level, handing it the list of banks and the depth of the record of the level it goes to, and every record names a list of its own, even where two levels load one bank, so every change of level turns the reverb off, clears its work area and writes the new level's depth, Rupture Farms to its return and a menu to the credits among them.
  Handed the list it loaded last the loader touches nothing, which no change of level does.
  A depth is taken by its low sixteen bits, signed, and both output volumes are set to `depth * 0x7FFF / 127`, cut toward zero, in sixteen bits (`depth`):
  the levels' 16, 23, 24 and 32 are 0x1020, 0x172E, 0x1830 and 0x2040.
  The reverb's turning on refuses where its work area lies in memory the library has handed out, and no level's banks reach it, each opened beside `MONK` from a fresh library as the game's loader opens them.
  Which voices it hears is the key-on's, a voice's bit among those sent to the reverb.
- **What the SPU makes of a word** is on neither disc, and `rate` and `gain` say it of a pitch and of a side in a port's terms.
  A pitch of 0x1000 plays a body at 44,100 samples a second, so a voice's rate is `pitch * 44100 / 4096` hertz, and no faster than a pitch of 0x3FFF gives, where the SPU's model below holds its step;
  no row of the table is keyed past 0x2000 at its own pitch.
  A side under 0x4000 is a fixed volume that multiplies a sample by `side / 0x4000`, and the main volume's word multiplies the sum of the voices the same way;
  a word from 0x4000 on is a negative volume or a sweep.
  What is said here of a side is the SPU's published description alone.
  So a port needs a voice's pitch for its rate, its two sides over 0x4000 for its gains, and one more gain for the game, 0x3FFF over 0x4000 in Oddysee and 0x3264 in Exoddus.

## What the SPU makes of a voice

[tools/oddmap/spu.py](../tools/oddmap/spu.py) is what the SPU makes of a body, a pitch and a voice's two envelope words, and of the voices sent to its reverb:
a model of its decoder, of its interpolator, of its envelope and of its reverb's network, in the integers the SPU keeps.
None of it is on a disc.
`tools/spu_verify.py` holds it to a console's own voice, over the captures another project's test suite keeps and the asserts that suite's tests of the envelope make of the levels they read ([ps1-spu.md](ps1-spu.md)), and each rule below says what holds it:
those captures, those asserts, the SPU's published description alone, which is the sound chapter of [psx-spx](https://psx-spx.consoledev.net/soundprocessingunitspu/), or nothing.
The site is written none of its answers, only a body as the disc holds it.
The rules:

### The decoder: a body's blocks, filters and flags

- **A body is blocks of sixteen bytes**, 28 samples each: a byte of shift and filter, a byte of flags and fourteen of nibbles, a byte's low nibble first.
  A nibble is signed, stands in a sample's top four bits and is moved down by the shift, the first byte's low four bits.
  Of a shift past twelve a nibble's top bit alone is read, moved down eight.
  The captures hold every shift; the published description, in what it says of a CD's audio, takes a shift past twelve for nine, which misses 118 samples of the one capture that has them.
  The discs' bodies use shifts 0 to 12.
- **A filter adds a share of the two samples before**, by the first byte's high four bits: of the last one and of the one before it none, 60 and none, 115 and -52, 98 and -55, or 122 and -60 64ths.
  Each product is cut by five bits, the two are summed and the sum is halved, so a bit is kept under each product and dropped from their sum.
  The sample is then held to sixteen bits, and the held sample is what the next two read.
  A filter past the fifth adds nothing.
  The captures hold each of these, and the cuts on no other word:
  the published description gives the arithmetic for a CD's audio, the two products and 32 summed and divided by 64, and has the SPU's as reportedly the same, which misses 1,081 samples of five captures with the quotient cut down and 1,152 with it cut toward zero, and each product cut by six bits apart misses 648 of four.
  The discs' bodies use the five filters and no other.
- **A key-on leaves the filter the two samples the voice last decoded.**
  Four captures open on a filtered block, and the model has them only with two samples carried into the key-on, which the check finds in each among the samples of the body's own loop, the last two of a word of four, the voice having gone round the body since its upload;
  with none carried they miss 289 samples.
  No body of the discs can show it: every one opens on a block of no filter, no shift and no sound.
- **A block's flags** end a voice, send it round and say where to.
  A voice plays through the first block flagged 1 and is then silent, or, where that block is flagged 2 as well, goes on from the last block flagged 4 by then, the filter's two samples carried over the jump.
  A block flagged 2 alone is passed like any other.
  The captures hold an end with and without the 2, a jump back to a block past the first, and a 2 alone;
  that it is the last of several blocks flagged 4 is the published description's alone, no capture and no body of the discs flagging more than one.
  A body with no end, one that goes round with no block flagged 4 and a flag past the low three bits are refused:
  the voice would play on into whatever lies after the body, go back to wherever it was last sent, or do what nothing says.

### The counter, the interpolator and a frame's level

- **A voice's counter** starts at none on the frame drawn from the body's first four samples and steps by the pitch after each frame's sample, 0x1000 a sample.
  Its bits from the twelfth up count the samples passed, so a frame is drawn from the sample the counter has come to and the three after it, and the eight bits under those are the interpolator's index.
  The captures hold the start and the step at seven pitches from 0x800 to 0x3000, and of the index its high four bits, their pitches walking sixteen of its 256 places.
  A pitch is held under 0x4000, which no capture reaches:
  the published description's line holds it to 0x4000, under a comment that ends its range on 0x3FFF, and the captures' suite has every pitch from 0x4000 on play exactly as 0x3FFF does in the same run, by a test that keeps no capture and that its history names three models of console for.
- **The interpolator** weighs a frame's four samples by four words of a table of 512: at an index `i` the words at `0xFF - i`, `0x1FF - i`, `0x100 + i` and `i`, from the oldest sample to the newest.
  Each product is cut by fourteen bits, the four are summed and the sum is halved.
  The captures hold the order and the cuts, over 64 of the table's words:
  the published description's cut of each product by fifteen bits misses 1,291 samples of 28 captures, and a cut of the products' sum by fifteen 1,365 of 29.
  The table is the published description's, and its other 448 words stand on that alone.
- **A level multiplies a frame's sample**, as a part of 0x8000, cut down, the level being the one the voice's envelope stands at in that frame (`heard`).
  The captures hold it at each level their voices' envelope gives them.

### The envelope

- **An envelope is four phases from a key-on**, each stepping at a rate of its own:
  an attack from none up to 0x7FFF, a decay down to the sustain level, a sustain until a key-off, rising or falling, and a release down to none.
  The first word holds the attack's mode, shift and step from its top bit down, then the decay's shift and in its low four bits the sustain level;
  the second the sustain's mode, direction, shift and step from its top bit down, and in its low six bits the release's mode and shift.
  The captures' voices are keyed at 0xF and 0x1FC0: a linear attack of shift none and step 7, a decay of shift none, the sustain level 15, a sustain of all ones and a linear release of shift none.
  The asserts key 39 pairs of words (`Envelope`).
- **A voice is drawn at no level for its first two frames**, and its envelope's first step falls on its third (`QUIET`), four samples after the SPU services the key-on (`LATCH`).
  The captures hold the two frames.
  The four samples are the captures' suite's measurement of a key-on's timeline, made on three models of console by a test that keeps no capture, which has the key-on serviced 1.9 to 3.0 samples after the write that keys it.
  The asserts hold the sum alone, the first step 5 to 9 samples past the edge their key-on is written after;
  the check takes the service at 2 or 3 samples past the edge, the write landing within a sample of it, and so holds the first step to 2 to 7 samples after the service, every one of which passes.
  A key-on starts the envelope from none, which for a voice keyed over one still sounding is the published description's alone.
- **A step adds 7 less its field where the level rises and the field less 8 where it falls**, moved up as many bits as its shift falls short of eleven, and past shift eleven one comes every `2 ** (shift - 11)` samples (`rate`).
  The captures hold the field none rising at shift none;
  the asserts the fields 0 to 3 rising and 0 and 3 falling, the step at shifts 0, 1, 10, 11 and 12, and the period at shifts 12, 14, 15, 16, 23 and 24.
  That a period comes to 0x8000 samples at shift 26 and stays there past it, and an exponential rise's past 0x6000 at shift 24, the published description's gain of one sample in 0x8000 being held there, is the published description's alone, no assert stepping past shift 24 rising or 16 falling.
- **Steps fall on a clock every voice shares**, on the samples at which it comes to a whole number of a phase's period, and where it stands is the caller's (`clock`).
  The published description has each voice count its own steps from its phase's start;
  the captures' suite's test of two voices keyed 2 to 21 samples apart at attack shifts 15 and 16 has the later voice step on the earlier's samples, where a count of its own would put each step up to 21 samples after.
  That every period keys off the one clock, the exponential rise's fourfold one among them, and how the clock wraps, a period always dividing 0x8000, are the model's;
  the asserts hold at every one of 32 places in a period of 32 samples, so no place of the clock is held.
- **A level is held to 0x7FFF rising and to none falling.**
  The captures hold the top, and the asserts both.
- **An exponential rise past 0x6000 is slowed to a quarter**: under shift ten by its step, at ten by its step and its period each halved, and from eleven by its period.
  The asserts hold the last, at attack shift 12 and sustain shifts 12 and 14, and where it starts, a rise slowed from 0x5000 or 0x7000 missing them.
  Under shift twelve it is the published description's alone, as is its starting past 0x6000 rather than at it, no capture and no assert keying an exponential rise under shift 12:
  every tone the site ships rises so at shift none, and its fifth frame, 0x7E00, stands on that alone.
- **An exponential fall takes the level's share of its step**, the step times the level over 0x8000 cut down, a rounding the published description leaves unsaid.
  The captures hold it at 0x7FFF, which falls to 0x3FFF and not 0x4000, and the asserts down a decay and a sustain to steps of one.
- **The attack hands over to the decay on the sample after it reaches 0x7FFF**, and the decay to the sustain after a step that leaves the level under the sustain level, `(N + 1) * 0x800`.
  The captures hold the one frame at 0x7FFF;
  the asserts the levels 0, 7, 11, 14 and 15, among them a decay that comes to 0x800 exactly and goes on to 0x7FF and one that stands at 0x7FF7 after a single step.
  That the test follows the step and is strict is the asserts', the published description saying neither.
- **A rate of all ones never steps**: an attack or a sustain of shift 31 and step 3, and a release of shift 31, which has no step.
  The captures and the asserts hold the sustain's, the captures over 512 frames and the asserts over 15 reads, some 0.17 seconds;
  past that it is the published description's alone, as are the attack's, no capture or assert keying an attack of shift 31, a rate of shift 31 and a smaller step stepping, and of a release its word beside a comment in the suite's sources that a release of shift 31 does not fall in three seconds on a console.
- **A key-off starts the release on the next sample, whatever the phase** (`key_off`).
  The asserts hold it from the sustain, and from the attack or the decay it is the published description's alone.
  The asserts' runs find the SPU acting on a key-off 1 to 4 samples past the edge of the read it is written after, which the model takes as the next sample.
- **A voice that ends is silent** from the frame after the first whose counter has passed all but twelve of its body's samples, so that at a pitch of 0x1000 or under its body's last eight are never drawn from.
  One capture holds it, at a pitch of 0x1000, and there it cannot tell that rule from an end taken up eleven samples short and silent in its own frame; at any other pitch the rule is the model's alone.
  The two part by three frames at the hint fly's 0x400.
  Its envelope is muted on that frame, the level none and the phase the release (`mute`), the published description's end and mute:
  the samples are none from there already, so no capture tells it, and the level a voice that has ended stands at is the published description's alone.

### The reverb's network

- **The reverb is the published description's alone, and what it leaves unsaid the model's** (`Reverb`, `outputs`, `unit` and `response`).
  The captures' suite keeps no capture of it at its pin:
  its two tests of the work area are skipped, the captures they are to compare never checked in, and its two programs of a final mix keep their results in prose alone.
  So no rule of the network is held to a console, and each says whose it is.
- **Its registers** are the 32 from 0x1F801DC0 by the published names (`REVERB`), a volume signed and an address counting eights of bytes from the buffer's place, a displacement counting from its source;
  the work area runs from its start to the end of the SPU's memory, an address past its end wrapping to its start, and the buffer's place begins at its start (the description's).
  An address past a whole ring goes round it again (the model's, the description saying only that an address is wrapped within the area).
  The discs set Studio Large with its work area from 0xF204 ([ps1-reverb.md](ps1-reverb.md#the-reverbs-set-up-and-its-check)).
  What the description prints word for word, the registers' names by their addresses, Studio Large and the taps below, [published.py](../tools/oddmap/published.py) holds apart from the model, and the check of the discs and the model's tests are held to it.
- **A side's turn** (`tick`) is the published formula:
  the input times vLIN;
  the same side's reflection, `[mLSAME] = (Lin + [dLSAME] * vWALL - [mLSAME - 2]) * vIIR + [mLSAME - 2]`, and the other side's, which reads the other side's displacement, `[mLDIFF] = (Lin + [dRDIFF] * vWALL - [mLDIFF - 2]) * vIIR + [mLDIFF - 2]`;
  the early echo, `vCOMB1 * [mLCOMB1] + vCOMB2 * [mLCOMB2] + vCOMB3 * [mLCOMB3] + vCOMB4 * [mLCOMB4]`;
  and two all-pass filters, each taking `vAPF * [mLAPF - dAPF]` off what it is given, writing what is left at mLAPF and giving that times vAPF with `[mLAPF - dAPF]` added.
  The right's is the left's with the sides turned.
  Its reads and writes come in the order the description's account of the SPU's memory at work gives them:
  the same side's wall, the sample before its reflection and the other side's displacement read, the same side's reflection written, the sample before the other side's and the first echo read, the other side's written, the other three echoes and both filters' taps read, and the two filters written;
  so a read sees no write that comes after it in the turn, where the formula alone would have each line see the lines above it, and a filter of no volume gives what it wrote eight frames to an eighth of bytes of its displacement before, a whole ring before at a displacement of none.
  Studio Large reads no place in a turn that the turn writes before it, so on the discs' preset the two orders give one network.
- **A write is held to sixteen bits and a product divided by 0x8000** (the description's), and how is the model's:
  a product is shifted down fifteen bits, cut down, every sum stands whole until it is written, so that an all-pass filter multiplies what it wrote as it stood before its hold, and what a side gives is held to sixteen bits before its output volume.
  Over the voices the site ships that are sent to the reverb and sound, 976 of Oddysee's and 1,256 of Exoddus's told apart by body, pitch, sides, envelope and depth, the rows each drawn as a press asks and the notes each bank keys at full volume and centred, a held voice keyed off after 1.5 seconds and drawn for 2.5, through Studio Large at its level's depth on both turns over the voice and a second of its tail, the integer network parts from the linear by 88.7 and 87.8 dB under full scale at the median, and by as little as 29.5 and 26.6 dB on such a note in Scrabania Escape and in Mudanchee Vault.
- **A volume of -0x8000**, which every published example but Reverb off has for vLIN and vRIN, multiplies as minus one, though the description's note on its one bug, a vIIR of -0x8000 whose writes come out negated, has it that the like might hold of other volumes (the model's):
  the wet's polarity alone hangs on it.
  A vIIR of -0x8000 the model refuses rather than follows.
- **Each side takes its turn on a cycle of 44,100 Hz of its own**, and the buffer steps a sample on after the right's, from the work area's end back to its start (the description's);
  the left's turns are the even cycles (the model's).
  So a sound reaches a side's network on its own turn or on the other's, and a voice's wet is one of two by the parity it is keyed on.
- **The input and the output are resampled by the published 39 taps** (`FIR`, the description's, which gives the taps alone), and how is the model's:
  each tap a part of 0x8000;
  a side's input to 22,050 Hz by the taps over its samples up to its turn, the voices' sum taken whole and the sample the taps give held to sixteen bits;
  and its output back to 44,100 Hz with what the side gives doubled on its turn and none on the other's, so that it passes at unity, and never held, a full-scale step coming back past sixteen bits.
- **One figure of a console's reaches the output.**
  The captures' suite's prose has a console's final mix (2026-10-07) of a work area of noise at ±0x2000 read with the reverb off through filters of no volume, at output volumes of 0x4000 and 0x2000 and a main volume of 0x3FFF:
  an RMS of 3,984 and 1,992 and peaks of 8,508 and 4,254.
  Over that program's registers, work area and pattern the model gives an RMS of 3,956 and 1,978 and peaks of 7,762 and 3,881, every other frame ±4,096 and ±2,048 exactly.
  The figure holds the output's gain at unity within 0.7%, where an output stuffed with none and not doubled gives 1,978 and one held between its turns and not doubled 3,609.
  And it refutes the shape of the model's resampling back:
  of samples of ±0x1000 the published taps give a frame between the side's turns 7,785.5 at the most, whatever their order, so no gain that brings the RMS to 3,984 brings the peak past 7,878, and an emulator the same prose has at the model's RMS, 3,957, matches the console on about half its samples.
  So the output's resampling back is the model's, which holds that figure's gain within 0.7% and not its peaks.
- **The output volume** multiplies what a side gives (the description's).
  `unit` answers before the main volume, which a port is to scale the reverb's output by as it scales the voices, the output going "to Mixer" as the description draws it, which moves Exoddus's wet by 2.1 dB and Oddysee's by nothing.
- **The reverb off**, the control register's bit clear, writes nothing and passes the two reflections over, every read going on, its writes become reads (the description's).
- **The response** (`response`) is the linear network's answer to a sample of one at an output volume of one, every product whole and no write held, cut after its last sample at or over 1/0x8000 once a whole ring of the work area has stayed under it and refused past twenty seconds (the model's end).
  A side's input first sounds where the nearest of its echoes reads one of its reflections, eight frames to an eighth of bytes, and 19 frames later where it lands off the side's turn:
  Studio Large's at 1,896 and 1,915 frames on the left and 2,291 and 2,272 on the right, its left lasting 111,404 frames and its right 111,764.

### What the model of the SPU leaves out

- **Not modelled**:
  the samples from a key-on to its service, the first frame standing six or seven frames into the captures' rings;
  a voice's two sides, the published description's alone, and the mix of the voices and the reverb under the main volume, which the description does not describe and which the page takes as DuckStation's reading of its order has it ([viewer-sound.md](viewer-sound.md));
  noise, a pitch modulated by another voice, and a sweep.
  By the model the hint fly's two envelope words, 0x80FF and 0xDFE0, give its level none for two frames, then 0x3800, 0x7000 and 0x7E00, then 0x7FFF for 1 to 16 frames by where the clock stands and 0x7FF7 from there to the note's end;
  0xDFE3, which one bank has for the second, differs only after a key-off, which the effect never gets.

## How the library's sequencer plays a sequence

[tools/oddmap/sequencer.py](../tools/oddmap/sequencer.py) is how the library plays a sequence:
a model of its sequencer, from a chunk's bytes to the calls it makes of the library's voices a vertical blank at a time, held to each disc's own by `tools/sequencer_verify.py` ([ps1-sequencer.md](ps1-sequencer.md#the-sequencer-and-its-check)).
The two games link other builds of it, and the model takes the game where they part (`BUILDS`); a rule that names no game is one for both.
The site is written none of its answers.
Each rule says what holds it: the shipped chunks, every one of both games' run five ways on each base disc, the runs by hand over chunks made up, or nothing.
The rules:

- **A chunk is opened** in the first of the library's sixteen slots that is free, its first byte to be S or p and the low byte of its version 1:
  a version other than 1 the open refuses, answering -1, and a first byte other than either it reports and opens all the same.
  Then the ticks a quarter note and the tempo, and every channel stands at the program of its own number, a volume of 127 and a pan of 64, the countdown at the first delta.
  The shipped chunks hold the open; the two refusals are the runs by hand's, the second run behind two sequences opened ahead, so that the slot it takes shows it opened, and the model refuses both.
- **The beats a minute are the tempo's, rounded**, `60,000,000 / tempo` with a half going down, and a blank's step, in tenths of a tick, is `10 * ticks a quarter note * beats / (60 * rate)`, rounded the same way, the rate being 60 blanks a second where the video mode is an NTSC console's and 50 where it is a PAL one's.
  Where the product falls short of `60 * rate`, the sequence is slow: its step is `600 * rate / (ticks * beats)`, and it waits as many blanks before each tenth.
  A delta of so many ticks is counted as ten times as many tenths.
  The shipped chunks hold the rule at 480 ticks a quarter note, each at both rates;
  a half in either rounding, a step of exactly a blank's worth and a slow sequence at both rates are the runs by hand's, no chunk of the discs being slow.
- **A blank steps a sequence that plays**:
  where the countdown less a step stays above none the countdown loses the step, a slow sequence counting its blanks instead, and else every event then due is done, those a delta of none apart at once, and what is left of the step is carried.
  A sequence whose stop is raised is then stopped.
  The shipped chunks hold it.
- **An event is read with running status**.
  A note is its velocity, then the next delta, then the note keyed on at the channel's program and pan, or off at a velocity of none.
  Oddysee's reads the channel's mute bit and drops the note where it is set or where the sequence's left volume is none;
  Exoddus's keys a note of a velocity of none off before it reads the mute bit, and drops a note on nothing else.
  Three of Oddysee's releases link an older build, which reads the left volume first and the mute bit after a note of no velocity is keyed off, and keeps the mute mask elsewhere ([ps1-sequencer.md](ps1-sequencer.md#the-sequencer-and-its-check));
  nothing in either game mutes a channel.
  A program change sets the channel's program, a bend hands the voices its high byte with the channel's program, and controller 7 hands the voices' change of a program's volume the value and the channel's pan and keeps the value as the channel's volume.
  The shipped chunks hold notes, programs, bends, which six ambiences have, and controller 7, which four pieces of Exoddus's music have, running status among them;
  running status of every kind, a pan stood on one channel beside another at the centre, under a note and controller 7, a muted channel, a mute bit just above a channel that sounds and a volume of none are the runs by hand's.
- **The end of a track counts a play**:
  while plays are left, or for good, the sequence goes back to its first event at once and keys nothing off, and after the last it plays no more, keys off every voice of its kind, raises its stop and sets its countdown to a step, and the blank's stop keys them off again.
  The repeat count and the plays are signed halves in Oddysee's build and signed bytes in Exoddus's, whose open leaves a count of 1 where Oddysee's sets none.
  The shipped chunks hold one play, two and for good; counts past a byte are the runs by hand's.
- **A change of a sequence's two volumes** takes each by its low sixteen bits and holds it to 127, Oddysee's taking none for one where Exoddus's keeps it.
  **The stop**, the library's, which the game's stop calls, or a sequence's that ended, plays it no more, keys off every voice of its kind and leaves it as its open did but for its two volumes and its repeat count.
  The shipped chunks hold both; volumes of 0x8000 and past sixteen bits and a stop at a sequence's first blank are the runs by hand's.
- **A play** clears the sequence's end and its stop, takes the repeat count, raises the play and sets the plays to none.
  Exoddus's puts the read position back to the first event as well, the countdown left as it stands, where Oddysee's leaves it where it stood, so that played again while it plays Exoddus's reads its first event next and Oddysee's goes on.
  Every chunk of the discs is played again while it plays, stopped and played again in one blank and played again after a stop on each base disc, and the runs by hand do each of the three.
- **Refused**, and on no chunk of the discs:
  a meta event other than the end of a track, a controller other than 7, a status of an event the library reads and does nothing with, 0x80, 0xA0 or 0xD0, a data byte with no status of an event before it, which the library drops, or under a track's end's, which it reads as a meta event's type, a sequence chained to another, and one whose bytes end before its track does, which the library reads on past and loops on for good, as the disc's code does over a track cut short, the port refusing it as the model does so that no press does the same.
  The runs by hand reach a tempo's meta event, a data byte before any status and a status 0x80 on the disc's code, which goes on where the model stops;
  the check fails a run by hand the model refuses otherwise than its chunk says.
- **Not modelled**:
  what the voices make of a bend and of controller 7, a sequence's sounding voices made over at a change of its volumes and at a play, the tick's other flags, Exoddus's loop point, which a controller no chunk holds sets and its play puts back to the first event, and when a blank falls, the library's count of 60 a second standing for it.

## What the site is written and what the emit refuses

[tools/oddmap/sounds.py](../tools/oddmap/sounds.py) writes the site what it serves of a game's sound, for the sounds the site's catalogue lists a card offering, each in the banks under which a record that makes it stands, those of the records of its type the console builds that meet its condition in a place it is made in, or for a maker no record of which shows where it stands, the records of the types the catalogue says it stands by and the paths it says a level's own code makes it on, or every place but those it names ([curated-data.md](curated-data.md)), and for a sound the map's brains and cycles state the bank as well of every path whose factories build a type that states it, where the console's code makes the sound whatever an edit places there, and of every path on which the map places such a type, whatever its factories build:
the game's index of its sound, a file for each bank the index names, a file for each body those name and a file for each sequence the index names ([builder.md](builder.md) has how the emit is run and checked, what of the catalogue ships and what puts a body on the site).
The viewer voices an effect and a sequence from the index and a bank's file alone, so whatever the law above and the sequencer read is carried there, or is refused by the emit wherever it is not what a port takes for granted.
A bank under which nothing asks for an effect is neither carried for it nor read, so nothing is refused of it:

- **Carried.**
  In the index, the game it is of, by its key: the two games voice a row by other laws, and the index is what says which.
  Each sound by its id, its row whole, with the banks it is asked for under split into those whose file keys a tone of it (`in`) and those where it keys none (`silent`);
  a sequence by its name, its chunk as its level's sequence file holds it in a file of its own, named for its bytes, and the volume the table of sequences gives it, which the player at the table's volume plays it at, keying in a bank whatever its notes key there where the sequence file of every place it is asked for in under the bank holds its chunk, which on the discs is alike in every file that holds it ([format-gotchas.md](format-gotchas.md)), and none where none does;
  a note with no row by its id, `note/` and a name of the map's own, with its bank by the name of its file, `MONK`, which a level's loader opens first, before the level's own, and never closes, so that the calls of its player the census names key it as bank 0 whatever level is loaded, and the program and note those calls hand, keyed in `MONK` or silent there whatever bank its records stand under.
  Each level's bank and its reverb depth, with those of the ender that shares its archive, and the preset the game's start sets the reverb to, its mode, its work area's start and its 32 registers by their published names, as `reverbcode` reads it off each executable;
  each bank's file;
  the paths on which the map places a type that asks and whose factories build none of it, as the census of the game's calls has them (`unbuilt`);
  and the volume the game's start hands the library, of which the SPU's main volume is `volume * 129` in fifteen bits.
  In a bank's file, the tones each row's program and note key there, a note's in `MONK`, and each program and note a carried sequence's notes key over its first two laps, as the model of the sequencer plays it, a channel's program standing from its first lap on, as `tones` in `voice.py` picks them and in the order the key-on takes them, so a port keys the list as it stands and reads no program's count, each tone once however many rows key it.
  Each tone as its bank's whole record:
  the law reads its priority, the bit of its mode that sends a voice to the reverb, its volume, pan, centre and shift and its two envelope words, and the rest goes with them.
  Each tone's body, by `file`:
  the one `body` gives its voice, which for a tone that names none is its bank's second;
  and whether that body goes round, by `repeat`, which the live map reads to refuse a tone that goes round under a release that would never end a voice of it.
  A sound whose envelope moves before a key-off, whose body goes round or whose pitch is rolled over two bytes of the dice is carried as any other, each a press's to play;
  the index's `format`, 6, is what a loader may take for granted of it and a bank's file, and `test_sounds.py` holds it beside what an index carries, so that carrying more of what a port plays fails until the format moves, where a field a loader of the format passes over, as the preset is to one of 4, does not move it.
- **Refused of the reverb's preset**:
  a vIIR of -0x8000, whose writes the published description has negated and which the model refuses, and a place the network reads or writes past a whole ring of its work area from the buffer's, which the model takes round the ring again where the description says only that an address is wrapped within the area, with what the model refuses beside, a work area off the SPU's memory.
  A port of the network so meets nothing the model reads by a choice of its own.
  Both games set Studio Large, whose nearest place, the left's same-side reflection, lies four halves short of its ring, and `test_sounds_committed.py` holds each game's committed index to it as [published.py](../tools/oddmap/published.py) holds it.
- **Refused of a row**: a block other than 0, the only one known to count the level's own bank; and a program or a note past 127, so that no reading of either by its low byte matters.
- **Refused of a note**:
  an id a call names that is no call of the player of a note with no row the census names, an id whose calls hand more than one bank, program and note, or one the census reads as no number, and a bank other than 0, the only one known to be `MONK`;
  discs whose archives hold no `MONK`, two that differ or one of its two files alone;
  and, of its program and note in `MONK`, what is refused of a row.
- **Refused of a sequence** (`noted`):
  what the model of the sequencer refuses, at its open or as it plays, so that a port of it meets nothing the discs do not hold;
  a bend and a change of a channel's volume, what the voices do with either being held by no model;
  a record of the table of another block than 0;
  one the places under a bank hold apart, the sequence file of one holding it and another's not, or two files holding other chunks under its name;
  and of each note what is refused of a row of its program and note at no pitch but its own, which a note is keyed at.
- **Refused of a bank, where the row keys a tone in it**: a bank's own volume other than 127, and a program's volume other than 127 or pan other than 64.
  With those a voice's level is `volume * 0x3FFF / 127` and then `level * tone's volume / 127`, and the program's pan lowers neither side.
  Every bank a level of either game loads is so, in each of its programs that have tones.
- **A pitch read off the pitch table is the word the executable holds there.**
  A tone's pitch, at the row's note or changed by any pitch its roll lands on or a call of the catalogue's hands its player, a roll's range of 256 or more reaching as far under its low end as above it, the roll taking two bytes of the dice, reads a half of the table at a place, and off either end of the table the half-word the executable holds at that place, 176 places under it and 16 over it being all a pitch can reach (`BEFORE`, `AFTER` in [voice.py](../tools/oddmap/voice.py)).
  The emit reads them off the executable at the table the voice's finder locates, the discs' executables agreeing on every one (`neighbours` in [sounds.py](../tools/oddmap/sounds.py)), and the index carries every one by place (`around`), so that a port keys a tone as the console does at any pitch:
  a call may hand its player the pitch a field of its record holds, a Mudokon's voice pitch, which an edit sets to any of sixteen bits', and a pitch more than five octaves under a tone's centre, and not by whole ones, reads one of the 176 places under the table.
  Some of those places hold words the library writes as the game runs, so the emit leaves out every place a store of the executable's code writes by name, through the register a `lui` has set or one an `addiu` or an `ori` of it then made the whole address in, as far as its routine's return (`stored` in [exe.py](../tools/oddmap/exe.py)), but where each such store writes there the half-word the executable holds, a store of the zero register or of a number set just ahead of it, and but for a place the program's start alone writes:
  the emit runs the start in the interpreter, from the executable's entry to its first call (`started`), and carries what it leaves at a place every store by name to which is one of that run's, the heap's base and in Exoddus its size, -64 to -61 under Exoddus's table (0x2078, 0x801F, 0xCF80 and none) and 206 and 207 over Oddysee's.
  That leaves out nine places about Oddysee's table, eight within 14 under it and one over it, and fourteen about Exoddus's, ten within 66 under it and the four over it.
  A tone that reads one left out at its row's note, in its row's roll or at a pitch a call of the catalogue's states is refused, which leaves those places to the pitch a record's field holds, and there a port keys the voice at a pitch of none, at which it stands on its body's first samples.
  Read in the discs' code, that is the console's own to the ear at each of the eighteen under the two tables, each holding a number the game's start leaves for good, which the law's shift of five bits or more brings to a pitch of three at the most, a voice as good as still.
  Each game sets the library's tick mode once, to none under its flag (Oddysee's EXE 0x8004b294, Exoddus's 0x80059368), and starts the library once after it (0x8004b2ac, 0x80059380);
  at that mode the library's start (0x80078464, 0x8007344c) clears the word it would keep a handler in and the two bytes beside it, sets a third to 127 and hangs no routine on the vertical blank, so the flag of the routine it would hang stays none;
  the mode's word is none and its flag one, and Exoddus's -66 is a flag its start-up sets to one.
  So the map's none is a choice at the byte of 127 alone, -5 under Oddysee's table and -7 under Exoddus's, where the console keys a pitch of three, one or none.
  The four over Exoddus's table, which the SPU library writes at its start and as voices are keyed, and the one over Oddysee's, a flag the start-up sets, no pitch a record's field holds reaches.
  What the scan cannot see is a store through a pointer handed to a routine or loaded from memory, or by an index off a base:
  of a carried place it says only that no store by name writes it, and the check's runs ([ps1-voice.md](ps1-voice.md)) saw none within those halves but the SPU library's over Exoddus's table.
  The places the catalogue's pitches read are words nothing writes:
  in Oddysee, -131, -99, -83 and -51 lie in the library's presets of the reverb, -38 and -35 in its template of a voice's words, which its set-up copies to the SPU, and -3 in the high half of a word it sets to none or one, always none;
  in Exoddus, -38 and -35 lie in the template too, -51 in a high half nothing writes, and -131, -99, -83 and -3 in words nothing reaches by name.
  `tools/tests/test_sounds.py` holds the places left out over an executable made up, `tests/unit/sounds.test.js` each committed index to every place but those, and the law's runs the port to the model at every pitch of sixteen bits ([ps1-voice-runs.md](ps1-voice-runs.md)).
- **Refused of a tone**:
  a volume or a pan past 127, under which no product passes 32 bits and no side 0x3FFF, as no tone of the banks the levels load has;
  and what the model itself refuses, a tone of noise, one of a body its bank lacks and a program that counts more than sixteen tones.
  A pitch a call hands from outside its row's range is the port's own to hold to the table.
- **Refused of Exoddus's as of Oddysee's, and of a tone three bytes more.**
  Exoddus's build reads signed some bytes that Oddysee's reads as they are, and none of them reaches a port otherwise than Oddysee's would.
  Its row's four bytes are read signed by the reader as by the game, so a block, a program or a note past 127 stands under none and is refused with the rest, and a volume past 127 is in the index as the number under none the game takes it for, which a player holds to its least.
  A program whose count of tones reads under none keys nothing, and its list is empty.
  A tone's volume past 127 is refused of both games.
  What is left is a tone's priority, its centre and its shift, and a tone with one of them past 127 is refused of Exoddus alone:
  the banks its levels load hold two such tones, the waterfall's in FeeCo Depot's two, of no effect the site carries.
  A side so made is at most 0x3FFF, which the fifteen bits its blank hands on hold whole, and its first quotient is of no number under none.
  So a port of Exoddus's law has from the index and its banks' files what one of Oddysee's has, and of its own only what the law says of the calls and the players:
  a volume held from 1, two thirds of one for an object at half scale, and a side left unsquared.
- **Refused of a body**: one that is no whole blocks, and one `decode` in `spu.py` refuses, so that the viewer's decoder meets no body the tree cannot play.
- **Refused of the executable**:
  a library set up with other voices than the model's 24, a pitch table other than the model's, which `code` in `voicecode.py` refuses, and a main volume of two unlike sides.
- **Taken as the model has them**:
  the words of the machine that no call hands the law, the library's mono word, its damper and its hold on silent voices at none and the game's word for a varied pitch at one, as the voices' set-up leaves them, and Exoddus's mask of reserved voices at none, as its executable holds it.

## The census of each game's calls for a sound

[tools/oddmap/soundcalls.py](../tools/oddmap/soundcalls.py) is the census of the calls each game's code makes for an effect or a sequence, which `python3 tools/sound_calls.py` writes as `tools/data/sound_calls_{ao,ae}.json` ([builder.md](builder.md)):
every call to the routines that play one, in the executable and in every overlay a path's record names, with what the call is handed as far as compiled code says it.
Nothing of it is run: [ps1-soundcalls.md](ps1-soundcalls.md#the-census-of-the-calls-for-a-sound) has how the routines, the calls and their objects are found and what the reading leaves open.
It is what a sound's numbers are taken from where no model runs the object's code, and what every statement of a brain's or a cycle's is held to.

### What a row holds

- **A row is a call**, told apart by the routine it lies in and its place there:
  `function`, the routine by its own words, and `at`, the call's place in bytes from the routine's entry, with `linked`, the units that link the routine, `EXE` or an overlay.
  So a call many overlays link is one row.
  `routine` is what is called:
  `plain`, `pitched`, `sided` or `camera`, the game's four calls for an effect by its number, at the row's own pitch, at a pitch, at two sides and sided by the camera;
  `mono` or `stereo`, the two players beneath them, called with a row's address;
  `note`, the player of a note with no row;
  `seq` or `seqsides`, the game's two players of a sequence, at the volume the table of sequences gives it and at two sides, `seqstop`, its stop of a sequence, and `seqvolume`, its change of a sequence's two volumes;
  or a class's routine, by its table's short name, `voice` or `slog`.
  After it stand the call's arguments under their names, in their order:
  `effect`, `volume` or `left` and `right`, `pitch`, `direction`, and Oddysee's `object` or Exoddus's `scale`;
  a player's `row`, `volume` or sides, and the two ends of its pitch, `low` and `high`;
  the note's `bank`, by the number the library opened it under, which its player hands the key-on above the program where the players hand it the bank a row's block counts in the level's list, `program` and `note`;
  a sequence's `sequence`, a player's `repeat`, the times it is to play, none for good, and the player at the table's volume `restart`, which while the sequence plays has it played over again, or a player's and the change of volume's `left` and `right`;
  and a class's routine's `word`, with the `volume`, `pitch`, `object` and `direction` it takes of them, as the census's tables of what each is handed have them (`SEQUENCED`, `HANDED`).
- **An argument is as much as the code says.**
  A number is a literal.
  A list is the several the argument is one of, by the path taken to the call or by the caller, numbers first.
  Words are whatever else:
  `roll(18, 24)`, what the engine's roll between those ends returned;
  `byte`, a byte of the dice read inline;
  `arg1`, the routine's own second argument where its callers do not settle it;
  `call@120`, what the call 120 bytes into the routine returned;
  a load, by its kind and where it is made, `h[arg0+0xf8]` a half through the routine's first argument, `bu[0x8008ea90]` a byte at an address of the executable's, `hu[0x80089950 + arg1]` a half of a table by an index, with `overlay` for an address in an overlay, which every overlay links elsewhere;
  arithmetic over those, `*.` the engine's 16.16 product and `/.` its quotient, `/` and `%` a quotient and a remainder by a number, cut toward zero, `/u` and `%u` unsigned ones, and `s16(…)` and its like for a cut to a half or a byte;
  and `computed` for what the pass does not keep.
  An `effect` is the effect's word, by the low byte of the number handed, with the row's place after a word several rows go by (`PossessEffect#21`);
  a `row` is the word of a row of the main table, a class's short name and the row's place where it lies in a copy of the class's table (`scrab/8`), `row(…)` with the six numbers of a row of another, or `rows[…]` for a row of a table by an index;
  a `sequence` is the name the table of sequences gives the sequence in the place the low sixteen bits of the number handed say, less its file's extension, or the number where that is past the table;
  and a `word` is the number a class's routine is handed, the place of the row it plays in most classes' tables and a case of its switch in the movement routines' and Oddysee's Elum's, which play rows of their own picking, and where a caller hands it a load through the object it hands the routine first, it is that load, a field of the object, or a half or byte of the table a pointer the object keeps points into, at a place left computed, as an Exoddus Mudokon's sound routine is handed the answer it keeps as an angry worker, `u8(h[arg0+0x160])`, and its answer out of its table of responses, `u8(h[overlay + computed])`.
  Where a routine reads a call's arguments out of a table of entries by a field of its object, and its own tests leave some entry no way to the call, each argument is what the entries hand it, entry by entry, along the ways each comes by:
  Exoddus's main menu takes each speaker's words from its frame table so, leaving before its switch for its first entry and for an entry whose sound is -1, and the rows and sides its horned and spider beasts' pages hand the player at two sides.
  A volume of 0 asks for the row's own, and a player's end of 32767 for the row's own end.
- **`constructed` gives the sound's numbers as its object is made**, where its `volume`, `pitch`, `left` or `right` loads a field of the object its routine is handed and comes to numbers with that field at the numbers the object's constructors store there:
  a death smoke's pitch, `(0x8980000 *. w[arg0+0xb4])` cut to its whole part, is `[1100, 2200]`, and the Z ball's, `h[arg0+0xe2]`, is `[-800, -400, 0]`.
  It is a field as the object begins and no more, which a routine may change before the call, as an Oddysee Mudokon shrinks under its death smoke;
  a call several overlays link has it where every overlay's row has it, each number all of theirs.
  A statement that says what the loads its numbers are worked out of hold as the call is made, a catalogue's call's `reads` ([curated-data.md](curated-data.md)), has its numbers worked out of the row's arithmetic at those values instead, every one of them, as a bell counts its strikes down before each.
- **`joint` gives what the arguments that are each one of several hand together, a way each**:
  `of`, those of its `effect`, `row`, `word`, `sequence`, `volume`, `pitch`, `left`, `right`, `low` and `high` that every way to the call hands as a number, an effect or a row of its routine's own, and `values`, what each way hands of them in that order, said as the row says them, where two or more are such and the ways hand each the values the row lists.
  A Security Orb's call is at 35 and a pitch of 720 or at 55 and 700, never 35 and 700, Oddysee's falling item's is `FallingItemHit` at 110 and -1536 or `MeatsawUp` at 80 and -400, and Exoddus's main menu plays its spider beast's `paramite/0` at a pitch of 64 or at the row's own and its `paramite/1`, `paramite/2` and `paramite/5` at their own, both ends alike, and its horned beast's `scrab/0` at 55 a side and `scrab/8` at 110;
  and the routine that starts the loops of the next screens plays each at sides of its own, Exoddus's `PATROL` at 45 and 15 either way round or at 45 a side, where Oddysee's plays it at 55 in place of 45.
  A call several overlays link has it where every overlay's row reads the same arguments together, its ways all of theirs.
  Where it is missing, which of an argument's values goes with which of another's is not read:
  a way hands one of them otherwise, as what the routine's callers hand it, a load or a roll, or reaches a value only back through a block it passed, or the ways are past `WAYS` walks ([ps1-soundcalls.md](ps1-soundcalls.md#the-census-of-the-calls-for-a-sound)).
- **`under` gives the conditions on its object's record every way to the call passes**, each `[field, "is" or "not", number]`:
  a comparison with a number of a field of the object its routine is handed first that the object's constructors store from the record they are handed, by the name the record's schema gives it, on the side that leads to the call.
  The hub doors' tune is made where a door's `start_state` is 2 in Oddysee and where its `door_type` is 2 in Exoddus, and Exoddus's bird portal's as it hands over the Shrykull where its `portal_type` is 2.
  It reads a field the constructors copy from the record and a comparison on the way to the call within its routine, no more, so the Glukkon's laugh as it appears and the Paramite's entrance, made under conditions outside its reading, are stated off their routines by hand;
  a call several overlays link has it where every overlay's row has it, the conditions they all share.
- **`dice` are the orders the routine takes the engine's dice in on the way to the call**, a list an order, each of the rolls and bytes in turn;
  a call with none has no `dice`, and one that paths reach both with and without a roll has an order for each.
  They are the dice taken before the call, and a player rolls its pitch after them, between the ends it is handed, or between the row's own where a call hands it none and the row's two ends differ;
  what the player of an earlier call on the way rolls is that call's row's to say, and in no `dice`.
  `dice` are `null` where the census cannot tell the orders:
  where they are more than it keeps, and where on some way to the call the routine first calls one that takes the engine's dice, by the roll, by a byte read inline or by a call of its own at any depth.
- **`owners` are the objects the call belongs to**:
  the record whose factory makes the object, by its type's name, or for an object no path's factory makes, or that a record's factory makes ahead of an object of another type, the decomp's word for its type, in lower case, as the pause menu `AbeStart`'s factory makes ahead of Abe;
  and after a colon the routine's part in it, `update`, `render`, `destructor`, `screen change` or `stop audio`, `slot 13` for a later slot of the object's table of virtual functions, `constructor`, or `under` one of those for a routine that the object's own lead to.
  A call no object's routines lead to has none, and one in a routine no code names, which nothing calls by name, builds the address of, holds the address of as a word or names the table of an object's own routines it lies in, has `unreached`, `true`:
  a copy of a routine whose calls its object's code makes inline, which nothing reaches, or a routine nothing calls.

### What stands beside the calls, and what no row holds

- **Beside the calls** the table has `effects`, each effect a row names as the disc's table has it, its volume and the two ends of its pitch, which is what a volume of 0 and a call that hands no pitch come to;
  `sequences`, each sequence a row names with its `place` in the table of sequences, which is the number the game's code plays it by, the `volume` the table gives it, which the player at the table's volume plays it at, and the sequence `files` of the levels that hold its chunk, none where no level's does, a game's players playing nothing of a sequence whose record the loader gives no chunk;
  `classes`, each class's table by its short name as the disc holds it at its length, each row its volume and the two ends of its pitch, so that the lengths stand with no disc and a word handed past one is in sight;
  `paths`, each path's overlay of `classes` and the overlay its `factories` lie in, which in Oddysee is the same one;
  and `builds`, for each overlay of factories, the types of record it makes an object for, of those some call belongs to.
  A record on a path whose factories make nothing for its type is never built on the console, whatever the map draws: the 13 of Oddysee's 28 hint flies whose overlay links no hint fly are so.
- **What no row holds**:
  the rows a class's routine plays for the word it is handed, which `tools/oddmap/classes.py` models and `tools/class_verify.py` holds to every copy of every class's routine on the discs ([ps1-classes.md](ps1-classes.md#the-class-routines-model-and-its-check));
  and when the call is made.
  The test about a call, which of an object's screens and states it fires in and how often, is the routine's to run and no reading of its arguments, so it is the decomp's where no model runs the code beside it, as the hint fly's and the LCD screens' models do, or the disc's own update has been run for it, as a UXB's, a Mine's and a motion detector's were ([viewer-geometry.md](viewer-geometry.md#objects-as-themselves-the-sprites)).
  And an argument that is computed is read off the routine `--where` finds, as is what a field holds at the call.

### How a statement is held to a row

- **A statement is held to a row** by `tests/unit/soundcalls.test.js`, through the fit of `tests/unit/soundrows.js` that holds the catalogue's calls too, which takes a call at two sides by each of its sides, a pitch picked by a byte by the row's words for it worked at every byte, a number by what the row gives as its object is made or works out of the values a statement says its loads hold, a load through a load, a quotient or a remainder by a number, cut toward zero as the console's are, and the engine's 16.16 quotient and product among it, a roll by the ends its arithmetic comes to at those values, the arguments a row reads together by one way's values together, each effect the dice pick among on a way of its own with the statement's other values, and of the catalogue's a call that takes no dice by a row whose orders of dice the census cannot tell, a press rolling on dice of its own, a call of a sequence's player by its routine, its sequence, one the row lists, or either of the two the bomb takes in turn, the same bytes, which the census writes as the remainder by two of the count each game's executable keeps and steps at each call (`TURNS`), the times it plays, whether it starts one still playing over where the statement says so, and its sides, a number the row lists or the ends of the one roll the row works both out of, the arguments the row reads together by one way's values, its sequence among them, and its maker one of the row's owners, a type the routine that starts the next screens' sounds hands the call by its type (`NEXT`, the decomp's `Start_Sounds_for_TLV`, the census owning that call to the Slig alone) or, for a call of what a record's object lets go, a sleeper's Z's as it pops or a piece of a burst's as it bounces, a type its maker's card stands by (`LET_GO`), or, for a call of an object a record's object builds and carries with it, a Greeter's motion detector's, the type that carries it (`CARRIED`), and a call of a class's routine by its routine and its word, one the row lists, the words a byte picks in the order the row's words for it name them at every byte, a byte among the row's own arguments where the census cannot tell its dice, or, where the row reads it off the object, the object's own and one of the words its object's code stores there (`SET_TO`), what else it is handed by the row's values, a pitch a record's field holds by the place its object keeps the field as it is made (`FIELDS`), one the object is made with by a load off the object and one its caller picks by a byte by the row's words for it, one rolled from a pitch its object is made with by the row's roll from that load to so much above it (`MADE`), taken after the rolls before it, one stepped less what a record's field holds by the row's roll times its step less that field's load (`lessOf`), rolled after the volume, and the dice its caller takes before it as an order of the row's, the rows the routine plays held to the model of the class routines and not here ([ps1-classes.md](ps1-classes.md#the-class-routines-model-and-its-check)):
  each statement is to be a call the table has under its object, or under what it lets go, the Z for its pop and the burst for a bounce, in the executable or in the overlay of classes of every path whose factories build its type, whatever the levels place there:
  the routine, the effect, the volume as a number or a roll's ends, the pitch as the number or roll the call at a pitch hands, or for a call that hands none the ends of the effect's own row, and the statement's rolls, the ones before and then the volume's, a volume left to the brain taking the roll its row works it out of, as an order the row's dice are taken in.
  A row whose order of dice the census cannot tell holds no brain's statement, but for a call the test names with the type whose brain states it (`READ`), on a reading of its routine:
  there a statement is to roll only what the row makes among its own arguments, each once, as one of the catalogue's is.
  What a statement leaves to the brain is to be something the row has computed.
  Where a path's overlay holds no such call the statement is listed in the test by path (`STUBBED`), as read on the discs, an overlay holding a motion of a class's as a bare return:
  Exoddus's B4.OVL and BH.OVL, the Brewery's paths 4 and 14, the Slig's motions 32 and 33, its sleep and its waking from it (0x800d1280 and 0x800c5e44 on), B4.OVL linking no Z either, and Oddysee's D1.OVL and D3.OVL, Scrabania's, the Mudokon's motions 16 to 50 and 54 to 62, its scrubs and its sit-chant among them (D1.OVL 0x800b47f4 on and 0x800b4944, as D7.OVL, F1.OVL and F4.OVL hold them, whose factories build no Mudokon).
  The console's Slig set asleep there, or its Mudokon set to scrub, runs an empty motion and makes no sound, where the map sounds one an edit sets so, its bank keying the sound for the level's other paths;
  no level places one.
  The records the levels place that sound are counted by type, each statement that names a record's type being one of its brain's, a brain that records of several types run stating for each, and a type whose building the census cannot tell being taken as built wherever it is placed;
  one whose path's factories build no object for it is listed by path and count (`UNBUILT`), drawn and sounded all the same until [backlog item 108](../backlog/item-108-unbuilt-hint-flies.md) is decided, and one that is not listed, or a listing with no such record, fails.
  Every statement but a stop of a sequence is to be asked within 240 updates by a record of its object, as placed, with its path set on the other plane, or with one of its fields set to another value its game labels or a switch of its own to the always-on id, but one that waits on a chant, which is named.
  A cycle's statement gives numbers alone, a record with no brain having no brain to give a pitch and no dice to roll, unless its kind names the dice its askings roll on, and then it may state its effect, its volume and its pitch each as a roll;
  it is to be a call of its object's update itself;
  every kind that asks is to state, and what each record of such a kind asks by, through eight seconds of updates, is to be a statement of its own kind and game, each of which some record asks by, over every placed path and each again set on the other plane.
