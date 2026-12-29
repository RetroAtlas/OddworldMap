# The PlayStation's reverb

Each game's set-up of the reverb and a level's depth at every change of level, found and run beside the model of them over every level record and every depth, its preset held to the published one, and how the reverb's runs, over the site's voices and presets of the test's own, are the numbers its port's test holds.
How the finder, the check and the trace are built is their docstrings' to say:
[tools/oddmap/reverbcode.py](../tools/oddmap/reverbcode.py), [tools/reverb_verify.py](../tools/reverb_verify.py) and [tools/reverb_trace.py](../tools/reverb_trace.py).
[ps1-code.md](ps1-code.md) has the interpreter the checks run in and what every port shares.

## The reverb's set-up and its check

- [tools/oddmap/reverbcode.py](../tools/oddmap/reverbcode.py) finds where an executable sets the SPU's reverb up and reads the table of presets it sets it from.
  The model of the set-up is small and lies in two places:
  the depth's law, `depth` in [voice.py](../tools/oddmap/voice.py), and the preset the start sets, as `preset` reads it off the table;
  which of the reverb's routines the start and the loader call, with what, and what each call leaves the SPU's registers holding are the check's `started`, `loading` and `holds`.
  [sound.md](sound.md) has the set-up and the depth's law, and [format-gotchas.md](format-gotchas.md) the table.
- No address is written down.
  `code` starts from the start of the game's sound and the loader of a level's banks, which `code` in [voicecode.py](../tools/oddmap/voicecode.py) finds.
- [tools/reverb_verify.py](../tools/reverb_verify.py) runs the disc's code in the console of [voice_verify.py](../tools/voice_verify.py), whose SPU is a page of the machine's RAM and whose voices are set up by the library's own routine, with the control register at 0xC000, which the library's initialisation of the SPU leaves it at and which is not run.
- `python3 tools/reverb_verify.py --game AO` takes the disc from `$ODDWORLD_DISC_AO` and `--game AE` both of Exoddus's from `$ODDWORLD_DISC_AE`, or a release's images by `--disc`.
  Each disc runs the level records whose banks its archives hold, a record whose bank no disc given holds is refused, and the tool exits non-zero where a line differs or will not run.
  Every disc of [releases.json](../tools/data/releases.json) has been run, as the driver's record of what ran has it ([ps1-code.md](ps1-code.md#every-check-over-the-discs)).
  Each agrees in every line:
  every executable sets the same preset, Studio Large, mode 4 with its work area from 0xF204, every change of level reloads, and every release's records name its base's banks at its base's depths.
- What a pass leaves open:
  of the finder, parts of a shape the three executables do not need to be told by and refusals none of them meets;
  of the depth's law and the reader of a record, a depth of none taken as under none, which comes to none either way, and a record's depth read signed, which no record past 0x7FFF reaches;
  of the model, the terms no run of a disc reaches, an argument under none, a depth past 0x7FFF, which no record holds, and the clearing's mode, which is every disc's type;
  and of the check, what the builder's suite passes in `opened`, which only a disc's executable reaches:
  the list read as the sequence file's word, which both base discs fail at the change between two levels of one sequence file, and another mode's preset handed on, which the published comparison and the start's run fail.
- What it does not hold:
  - the type at any mode but the start's, of none or under none, and the reverb on while its type changes, the start setting the type with the reverb off;
  - the two handlers of a sequence's events that set the type and the depth, which the game's sequence players build into their table of handlers and which no event of either disc's sequences reaches, read and not run;
  - the level change, which calls the loader with the two words of the record of the level it goes to whenever the level's id changes and branches past the call where it does not, on the base discs Oddysee's at 0x8003c50c and Exoddus's at 0x80049738;
  - the allocator after a play-through's changes of level, each level being run from a fresh machine with `MONK` and its own bank alone and the run of levels with no bank opened;
  - the shutdown, which turns the reverb off and its depth to none, read and not run;
  - the SPU's initialisation, whose control register is set by hand;
  - what the transfer writes of the SPU's memory and of the registers of a transfer, answered;
  - and the network the SPU runs over the work area, which no disc holds.

## The runs the reverb's port is held to

- The viewer's port of the reverb's model is [js/engine/reverb.js](../public/js/engine/reverb.js) ([viewer-sound.md](viewer-sound.md) has what it ports and what it leaves out).
  [tools/reverb_trace.py](../tools/reverb_trace.py) prints the models' runs over the tables the viewer ships for a game, as JSON.
- Two readings in the tool are the map's and not the models'.
  A voice's side multiplies its frames by the side over 0x4000, cut down, as the SPU's published description has a fixed volume and as no model holds, a voice's two sides and the mix lying past the voice's ring;
  and the voices sent to the reverb are summed whole into its input, each side apart, the sum the model's input stage takes and holds.
- `tests/unit/reverb.test.js` holds the port to the trace's runs, the file `tests/fixtures/reverb-runs.json`, which `--fixture` writes.
- What no model answers for is the page's own, and `reverb.test.js` holds it:
  a bus's voices, which carry the main volume's gain, taken back to the SPU's integers over it and what the unit gives handed back under it, and the network standing still once none of its input has come for four seconds, past Studio Large's linear response, the integer network's own tail resting at its last bit, a block handed no channel and one handed channels of nothing but zeros alike, Chromium 151 and WebKit 26.5 handing a send no voice has joined two channels of zeros where Firefox 153 hands it none, which `reverb.test.js` holds a block at a time against the port's unit, no model answering for either;
  and the processor that runs them in a worklet, which `reverb.test.js` registers as a worklet's scope would, holding that it says it runs once made and nothing where its network is refused, runs a bus's blocks through the unit and stops at the time it is told.
