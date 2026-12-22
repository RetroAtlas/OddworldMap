# The PlayStation's reverb

Each game's set-up of the reverb and a level's depth at every change of level, found and run beside the model of them over every level record and every depth, its preset held to the published one, and how the reverb's runs, over the site's voices and presets of the test's own, are the numbers its port's test holds.
[ps1-code.md](ps1-code.md) has the interpreter the checks run in and what every port shares.

## The reverb's set-up and its check

- [tools/oddmap/reverbcode.py](../tools/oddmap/reverbcode.py) finds where an executable sets the SPU's reverb up and reads the table of presets it sets it from.
  The model of the set-up is small and lies in two places:
  the depth's law, `depth` in [voice.py](../tools/oddmap/voice.py), and the preset the start sets, as `preset` reads it off the table;
  which of the reverb's routines the start and the loader call, with what, and what each call leaves the SPU's registers holding are the check's `started`, `loading` and `holds`.
  [sound.md](sound.md) has the set-up and the depth's law, and [format-gotchas.md](format-gotchas.md) the table.
- No address is written down.
  `code` starts from the start of the game's sound and the loader of a level's banks, which `code` in [voicecode.py](../tools/oddmap/voicecode.py) finds.
  Of their calls, the reverb's depth is the one routine both make handed two zeros;
  the loader's last call turns the reverb on, which the start makes too, and the start's one call between its depth and its turning on sets the reverb's type, handed the mode the start sets it to;
  the loader's first call turns the reverb off, and its call after its first of the depth clears the work area.
  The depth's one call writes the reverb's parameters, which the type calls too, and of the parameters' calls the one that nothing else makes writes a preset's registers.
  The turning on and off both call the reverb's enable, whose one call is the guard on the work area, which the clearing makes too, and of the clearing's other calls the one it makes three times running is the transfer to the SPU's memory and its last the wait for the transfer's end.
  The parameters load the work area's starts by an index, a word a mode, and the presets are the one table they build past those, a row of 68 bytes a mode;
  the modes are as many as the number the type holds a mode under.
  A shape that is off is refused by naming the part.
  `preset` refuses a mode past the table, a row whose first word names registers it writes alone, the rest standing as they were, and a work area that starts off the SPU's memory.
  The two games' routines are compiled apart, to one law and one shape.
- [tools/reverb_verify.py](../tools/reverb_verify.py) runs the disc's code in the console of [voice_verify.py](../tools/voice_verify.py), whose SPU is a page of the machine's RAM and whose voices are set up by the library's own routine, with the control register at 0xC000, which the library's initialisation of the SPU leaves it at and which is not run.
  The start and the loader run whole as the disc's code, every call each makes but the reverb's answered with nothing, and the clearing's transfers answered, each recorded with what it is handed.
  The preset the start sets is held to the published description's Studio Large, its 32 words and the size of its work area, as [published.py](../tools/oddmap/published.py) holds them word for word.
  For each level record whose bank the disc holds it runs the start, opens `MONK` and the level's bank by the game's own opener and allocator, as the voice's check opens them, so that the guard on the work area sees what the game's allocator has handed out, runs the loader handed the record's list of banks and its depth as the level change reads them, the word at +8 and the half at +16 of the record of the level's id, and runs the loader again on the same list.
  Then on one machine it runs the start and the loader level after level, each handed the next record's list and depth:
  the records in their order, then of every two that share a bank, a sequence file or a name the second after the first, Rupture Farms and its return, the menu and the credits and each level and its ender among them.
  It calls the type by itself after the depth at 16 and 32, and the depth at every word, each side's low sixteen bits all 65,536 of them with the other side's word above them.
- After every call of the reverb's routines it compares the call and its arguments with the model's and every register of the SPU's page with what the model has it hold, the marks the tool left where no call writes among them, and after the clearing its transfers:
  rounds of an address, a write and its bytes, from the work area's start to the end of the SPU's memory with no gap, every byte none.
  The loader run again is to call none of the reverb's routines and leave every register as it was;
  level after level it is to do it all again at every change of level, every record naming a list of its own, and the type is to leave the output volume at none whatever the depth before it.
  The first thing that differs is named with its level and call, and in the run of levels with the level before it.
- A disc's first line holds the preset its start sets to Studio Large;
  a level's line names its depth, the output volume that writes, the clearing's transfers and how far under the work area the banks opened end;
  the run of levels' line counts its changes of level, Oddysee's 21 and Exoddus's 26 and 24;
  and its last line counts the instructions the runs reached of the nine routines the model stands for, 637 of Oddysee's 917 and 626 of Exoddus's 894, which `--unrun` lists by routine:
  a type of none, under none or past the table, which the start never hands, and of the parameters an echo's feedback and delay and the reverb on while its type changes;
  the clearing's refusals and its mode of none;
  the writer's test of each register against a mask, every preset writing all 32;
  and the enable's and the guard's refusals.
- `python3 tools/reverb_verify.py --game AO` takes the disc from `$ODDWORLD_DISC_AO` and `--game AE` both of Exoddus's from `$ODDWORLD_DISC_AE`, or a release's images by `--disc`.
  Each disc runs the level records whose banks its archives hold, a record whose bank no disc given holds is refused, and the tool exits non-zero where a line differs or will not run.
  Oddysee's base disc runs its 14 records and the depth in some three seconds, and Exoddus's two their 15 each in six.
  Every disc of [releases.json](../tools/data/releases.json) has been run, as the driver's record of what ran has it ([ps1-code.md](ps1-code.md#every-check-over-the-discs)):
  Oddysee's base and its eight releases, Exoddus's base and its six.
  Each agrees in every line:
  every executable sets the same preset, Studio Large, mode 4 with its work area from 0xF204, every change of level reloads, and every release's records name its base's banks at its base's depths.
  The banks come nearest the work area in Exoddus's Spanish release, whose Bonewerkz ender's end 84 eights of bytes under it; on the base discs Monsaic Lines' end 730 under it and the Brewery's 700.
- What a pass leaves open.
  Of 114 single changes, 35 to the finder, 7 to the depth's law, 5 to `records`, the record's depth and the start and the loader `voicecode.code` returns, and 67 to the check, the runs on the two base discs fail on 52 and the builder's suite on 111, 113 between them;
  the one neither fails on, a depth of none taken as under none, comes to none either way.
  The suite fails on every change to the finder and the discs on 17, Oddysee's on one more than Exoddus's, the presets taken from the table of starts on, which Oddysee's parameters build and Exoddus's do not;
  the 18 they pass are parts of a shape the three executables do not need to be told by, eight, and refusals none of them meets, ten.
  The discs fail on 6 of the 7 to the depth's law and on 4 of the 5 to the reader, all but a record's depth read signed, which no record past 0x7FFF reaches.
  Of the 67 to the check the discs fail on 25.
  Of the 42 they pass, three are terms of the model no run of a disc reaches, an argument under none, a depth past 0x7FFF, which no record holds, and the clearing's mode, which is every disc's type;
  two set the registers the disc and the model start from alike, the control register's start and the marks left where no call writes;
  and 37 weaken the check itself, which a disc the model agrees with passes:
  a comparison or a run taken out or narrowed, a refusal never met, and the numbers and names a line gives and its count of the lines that differ.
  The suite fails on all but two of the 67, both in `opened`, which only a disc's executable reaches:
  the list read as the sequence file's word, which both base discs fail at the change between two levels of one sequence file, and another mode's preset handed on, which the published comparison and the start's run fail.
- What it does not hold:
  the type at any mode but the start's, of none or under none, and the reverb on while its type changes, the start setting the type with the reverb off;
  the two handlers of a sequence's events that set the type and the depth, which the game's sequence players build into their table of handlers and which no event of either disc's sequences reaches, read and not run;
  the level change, which calls the loader with the two words of the record of the level it goes to whenever the level's id changes and branches past the call where it does not, on the base discs Oddysee's at 0x8003c50c and Exoddus's at 0x80049738;
  the allocator after a play-through's changes of level, each level being run from a fresh machine with `MONK` and its own bank alone and the run of levels with no bank opened;
  the shutdown, which turns the reverb off and its depth to none, read and not run;
  the SPU's initialisation, whose control register is set by hand;
  what the transfer writes of the SPU's memory and of the registers of a transfer, answered;
  and the network the SPU runs over the work area, which no disc holds.
- `tools/tests/test_reverb_verify.py` holds `code` to a synthetic executable, among it calls a finder is to pass over, and each of its refusals, `preset` to the table it lays and its refusals, what the model has each call write, the check's comparisons and the lines they name, the preset's to the published Studio Large among them, its runs to that executable run in the interpreter, where the reverb's routines are plain stores and the start's and the loader's other calls, but one the depth makes too, fault where they run, a level's run, the run of levels, the type's after a depth and the depth's to a double that answers as the model does and lies about one thing at a time, and the tool;
  `tools/tests/test_voice.py` holds the depth's law to words worked by hand, among them 64 and -64, at which a cut toward zero parts from a rounding and from a cut down.
  They guard the model against a slip; only the discs prove it.

## The runs the reverb's port is held to

- The viewer's port of the reverb's model is [js/engine/reverb.js](../public/js/engine/reverb.js) ([viewer-sound.md](viewer-sound.md) has what it ports and what it leaves out).
  [tools/reverb_trace.py](../tools/reverb_trace.py) prints the models' runs over the tables the viewer ships for a game, as JSON.
  Given the game alone it is the preset the game's index carries and the depth of each bank's levels with the output volume it sets;
  `--depth`, the library's law over the words given;
  `--fixture`, with no game, the runs the port is held to, written to the file named.
  Given an effect's word and a bank it is the game's call for the effect there at its row's own volume, as `voice_trace.py` makes it:
  each voice drawn at its pitch through its envelope to its body's end, or where it would sound past two and a half seconds keyed off at a second and a half and drawn for two and a half, those sent to the reverb summed into its input, and the unit's run over that input through the index's preset at the depth of the bank's levels, for a second past it, at each parity of the frames the left takes its turns on.
  Samples are told by their count, the SHA-1 of them as 32 bits each, the reverb's output never being held to sixteen bits, the place of the first that sounds, the twelve from there, the last four and the most of any.
- Two readings in the tool are the map's and not the models'.
  A voice's side multiplies its frames by the side over 0x4000, cut down, as the SPU's published description has a fixed volume and as no model holds, a voice's two sides and the mix lying past the voice's ring;
  and the voices sent to the reverb are summed whole into its input, each side apart, the sum the model's input stage takes and holds.
- `tests/unit/reverb.test.js` holds the port to such runs:
  the output volume of 14 depths, the levels' four among them and others at a sign, past seven bits and past sixteen;
  16 runs of the trace's own (`OWN`), Studio Large's answer to a sample on either side on either turn, over a loud low square at the deepest depth and over noise with an output volume negative, and presets made up a rule at a time that Studio Large cannot show, reflections and filters a loud square holds to sixteen bits, echoes of the places their turn writes before them and a filter's back of the place the other filter writes after it, the other side's displacement read before the same side's reflection is written, the first echo before the other side's reflection is written and the third and the fourth after it, each where the two places coincide, an address past a whole ring, a filter's back before the buffer's place, input volumes of -0x8000, a vIIR of -0x7FFF and an input past sixteen bits;
  8 runs over the site's voices at their banks' depths, both games' falling item landing, the loudest that pass sixteen bits in the network, at either parity, Exoddus's falling item's hit at 24, Oddysee's bell hammer keyed off, a screen's tick and the hint fly's hum;
  that the port names the registers as each index carries them;
  what a worklet runs of it, below;
  and the two refusals.
  Each run is told by its count, its digest, the place of the first that sounds and the most of any.
  The runs are a file the trace writes, `tests/fixtures/reverb-runs.json`, generated and never edited by hand, a case a line:
  each of the trace's own runs by its preset and input with what `spu.unit` makes of them, each call it runs (`VOICES`) with the unit's run over the trace's drawing of it, each depth with `voice.depth` of it, the frames a voice is drawn for, keyed off at and run past, and the frames Studio Large's response lasts.
  The test reads the file and makes every run in it, and `tools/tests/test_reverb_trace.py` writes the file again and compares its bytes, beside holding the trace's readings over tables made up, so a model that moves without its file fails the builder's suite and a file that moves without its port the viewer's.
  The output volume a press is heard through in each bank of both games and the word of each game's main volume stand in the file too (`banks` and `mains`), by the trace's `depths` of each index, `voice.depth` and `voice.main`, and `tests/unit/soundmix-reverb.test.js` reads them there.
- Measured in the suite's pinned Chromium, 151, at 44,100 Hz, over the 396 voices the site then shipped that are sent to the reverb, 205 of Oddysee's and 191 of Exoddus's told apart by body, pitch, sides, envelope and depth, each drawn as the trace draws a call's, through Studio Large at its level's depth over the voice and a second of its tail:
  the port run as a worklet and handed each voice's two sides as the SPU's integers gives the model's every sample at the parity it runs, and handed a voice as the page plays one, its frames through a gain a side that carries the main volume, a side multiplied in floats where the SPU cuts it down, it parts from the model by 3 at the most, a median of 98.5 and 97.6 dB under full scale.
  One convolver of the linear response averaged over the two parities parts from the model by a median of 88.8 and 87.8 dB under full scale and by as little as 36.4 and 33.7 dB, 8.2 and 8.5 dB under the wet signal itself, on the falling item's landing in Scrabania Escape and in Bonewerkz, whose writes pass sixteen bits, which no linear form follows.
- What no model answers for is the page's own, and `reverb.test.js` holds it:
  a bus's voices, which carry the main volume's gain, taken back to the SPU's integers over it and what the unit gives handed back under it, and the network standing still once none of its input has come for four seconds, past Studio Large's linear response, the integer network's own tail resting at its last bit, a block handed no channel and one handed channels of nothing but zeros alike, Chromium 151 and WebKit 26.5 handing a send no voice has joined two channels of zeros where Firefox 153 hands it none, which `reverb.test.js` holds a block at a time against the port's unit, no model answering for either;
  and the processor that runs them in a worklet, which `reverb.test.js` registers as a worklet's scope would, holding that it says it runs once made and nothing where its network is refused, runs a bus's blocks through the unit and stops at the time it is told.
