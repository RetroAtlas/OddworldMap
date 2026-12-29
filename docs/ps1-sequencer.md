# The PlayStation's sequencer

The library's sequencer, found by its shape and run beside its model over every sequence of each disc, with the trace of its model's runs its port's test holds.
How the model, the finder, the check and the trace are built is their docstrings' to say:
[tools/oddmap/sequencer.py](../tools/oddmap/sequencer.py), [tools/oddmap/seqcode.py](../tools/oddmap/seqcode.py), [tools/sequencer_verify.py](../tools/sequencer_verify.py) and [tools/sequencer_trace.py](../tools/sequencer_trace.py).
[ps1-code.md](ps1-code.md) has the interpreter the checks run in and what every port shares.

## The sequencer and its check

- [tools/oddmap/sequencer.py](../tools/oddmap/sequencer.py) models the sound library's player of a sequence as each game links it.
  The two games link other builds of the library, and `BUILDS` names the places they part.
  What no sequence of the discs reaches it refuses, by `Refused`, which carries what the library's open answers where the open is what refuses;
  `run` plays a sequence through, and `by_hand` gives chunks made up, each with its runs, each a `Plan`, and the refusal the model is to make of them, for what the discs' sequences do not reach, with `chunk`, `notes` and `vlq` to make one.
  [sound.md](sound.md) has what it refuses and leaves out.
- No address is written down.
  `code` in [tools/oddmap/seqcode.py](../tools/oddmap/seqcode.py) starts from the game's players of a sequence, which `soundcode.sequenced` finds from the table of sequences ([the census](ps1-soundcalls.md#the-census-of-the-calls-for-a-sound)), and from the library's tick, which the voice's finder finds as the one call of the game's routine for a vertical blank.
  On the base discs the players are Oddysee's 0x8004bcac and 0x8004bf84 and Exoddus's 0x80059d84 and 0x8005a048, the open 0x800757b8 and 0x80070aac, the tick 0x800742b8 and 0x8006f39c, the dispatcher 0x80074e5c and 0x800700cc and the table of records 0x801f17e0 and 0x801f0df8.
- [tools/sequencer_verify.py](../tools/sequencer_verify.py) runs the two side by side.
  And the loader's hash is run over every name of the table beside the model's, `seq_hash` in [sound.py](../tools/oddmap/sound.py), and over seven names made up (`MADE_UP`), on five of which, none ending in `.SEQ`, the decomp's hash parts from the disc's, so that the check shows the model following the disc where no name of the tables can.
- `python3 tools/sequencer_verify.py --game AO` takes the disc from `$ODDWORLD_DISC_AO` and `--game AE` both of Exoddus's from `$ODDWORLD_DISC_AE`, or a release's images by `--disc`, runs each disc's executable over the sequences its own archives hold, spread over the machine's cores, and exits non-zero where a run differs or will not run;
  `--sequence` narrows it by name.
- On the base discs every sequence agrees in every call and every field.
  Every disc of [releases.json](../tools/data/releases.json) has been run, as the driver's record of what ran has it ([ps1-code.md](ps1-code.md#every-check-over-the-discs)).
  On each every sequence agrees in every call and every field, over the base discs' runs, blanks and calls, and the loader's hash is the model's for every name and the seven made up;
  the runs by hand agree on every Exoddus release and on five of Oddysee's.
  - On three of Oddysee's, USA Rev 1 (67997), Europe (702) and Japan (18872), the three runs that mute a channel differ and the others agree:
    their library is an older build, which reads a sequence's left volume first, keys a note of a velocity of none off before it reads the channel's mute bit and keeps the mute mask two bytes lower, where the base's keeps the velocity it last keyed.
    Only a channel muted by hand shows it, the open being the one routine of either base executable that writes a record's mute mask, and that with none, so the check fails on those three for runs no game makes.
- What a pass leaves open:
  of the model, what no run can show, a meta event leaving the channel as it was, a status byte always following a rewind and the stop setting the channel back;
  the end of a track raising no ended flag, which the blank's stop clears before anything reads it;
  and the plays left to count past a half or a byte, which every use of them masks;
  and of the finder, parts of a shape the executables need no telling by and what no run reaches, a note or a kind past a byte and a table of fewer than sixteen, no run opening past four.
- What it does not hold:
  when a blank falls, which is the hardware's, the library counting 60 a second by the tick mode the games set and 50 on a PAL console;
  what the voices do with a bend and with controller 7, which the check answers and no model holds, the music's alone, no sequence an object plays bending or changing a controller;
  the re-voicing of the sequence's sounding voices at a change of its volumes and at a play, which runs as the disc's code with none sounding;
  the tick's other flags, a crescendo, a decrescendo, the tempo's two, a pause and a replay, whose routines no run reaches;
  Exoddus's loop point, which a controller no chunk holds sets and its play puts back to the first event, and a chained sequence, which nothing the discs hold reaches, both refused;
  the slow mode, reached by hand alone, no chunk of the discs being slow;
  and the game's side of the players, which the census reads.
- [tools/sequencer_trace.py](../tools/sequencer_trace.py) prints the model's runs as JSON for a port of the sequencer to be held to, as the other models' traces print theirs.

## The runs the sequencer's port is held to

- The viewer's port of the model is [js/engine/sequencer.js](../public/js/engine/sequencer.js) ([viewer-sound.md](viewer-sound.md) has what it ports and what it leaves out).
  `tests/unit/sequencer.test.js` holds it to the trace's runs, the file `tests/fixtures/sequencer-runs.json`, which `--fixture` writes.
- A change to how the console's sequencer is read goes model first, then the check against the discs, then the file written again and its diff read, and the port last.
- The law of a sequence's note and the pool's key-offs are held as the rest of the voice's port is ([the runs the voice's port is held to](ps1-voice-runs.md#the-runs-the-voices-port-is-held-to)).
- What a press plays of a sequence is held to a reference of the models':
  [tools/press_trace.py](../tools/press_trace.py) plays a sequence as the press does, the model's sequencer run a blank at a time, each tone of a note a key-on of its own in the model's library, the places a key-off finds read off the library's own records, each level the model's envelope run to the frame the SPU is read at and none from the body's end, a voice's start, key-off and cut by the blanks the SPU is handed them at;
  it keys a note with no row through the model's player of one in a bank opened first, as the game's loader opens `MONK`, which `tools/tests/test_press_trace.py` holds to `voice_trace.py`'s `lone`, keyed off at its hold.
  It plays every call of a sequence the catalogue states in each bank its index carries the sequence in.
