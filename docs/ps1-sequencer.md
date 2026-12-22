# The PlayStation's sequencer

The library's sequencer, found by its shape and run beside its model over every sequence of each disc, with the trace of its model's runs its port's test holds.
[ps1-code.md](ps1-code.md) has the interpreter the checks run in and what every port shares.

## The sequencer and its check

- [tools/oddmap/sequencer.py](../tools/oddmap/sequencer.py) models the sound library's player of a sequence as each game links it:
  a `Sequence` opened over a chunk's bytes for a game at its console's blanks a second, with its `volumes`, `play`, `stop` and `tick`, a vertical blank at a time, each answering the calls it makes of the library's voices in their order, a note keyed on with the sequence's kind, its bank, the channel's program, the note, the velocity and the channel's pan (`key_on`), a note keyed off (`key_off`), a bend by its high byte (`bend`), controller 7's change of a program's volume with the channel's pan (`volume`) and every voice of the sequence keyed off (`off`).
  The two games link other builds of the library, and `BUILDS` names the six places they part.
  Its fields carry the names the check compares a record by.
  What no sequence of the discs reaches it refuses, by `Refused`, which carries what the library's open answers where the open is what refuses;
  `run` plays a sequence through, and `by_hand` gives chunks made up, each with its runs, each a `Plan`, and the refusal the model is to make of them, for what the discs' sequences do not reach, with `chunk`, `notes` and `vlq` to make one.
  [sound.md](sound.md) has the rules, each with what holds it.
- No address is written down.
  `code` in [tools/oddmap/seqcode.py](../tools/oddmap/seqcode.py) starts from the game's players of a sequence, which `soundcode.sequenced` finds from the table of sequences ([the census](ps1-soundcalls.md#the-census-of-the-calls-for-a-sound)), and from the library's tick, which the voice's finder finds as the one call of the game's routine for a vertical blank.
  The players' seven calls are the library's test that a sequence plays, its stop, the test again, its close, its open, its change of a sequence's two volumes and its play.
  The tick makes nine, its flush, then one for each flag of a record it tests, the tempo's routine twice, the first of the rest stepping a sequence that plays and the last stopping one that ended.
  The step's one call is the countdown and the countdown's the dispatcher, whose call that makes none reads a delta and whose other ends a track.
  The five words the dispatcher loads by name, running, are the handlers of a note, a program, a bend, a meta event and a controller, which the open is to store;
  the open's call that reads a delta reads a header, and its other reports what is no sequence.
  The bend's other call is the voices' bend, and the word the controller's handler loads on its branch for 7 is controller 7's handler, whose other call is the voices' change of a program's volume.
  The call the stop of a sequence that ended and the end of a track share keys off a sequence's voices, and the end's other call chains a sequence to the next.
  The routine that builds the blank routine's address starts the game's sound:
  its call handed sixteen sequences and a track sizes the library's table of them at the area it hands it, and its call handed 0x1000 sets the tick mode, whose one call is the video mode;
  the address the table's size and the tick both build is the table of the sequences' records.
  The loader's first call is the hash it gives a record by its name, and the hash's one call is a name's length, the BIOS's.
  A shape that is off is refused by naming the part.
  On the base discs the players are Oddysee's 0x8004bcac and 0x8004bf84 and Exoddus's 0x80059d84 and 0x8005a048, the open 0x800757b8 and 0x80070aac, the tick 0x800742b8 and 0x8006f39c, the dispatcher 0x80074e5c and 0x800700cc and the table of records 0x801f17e0 and 0x801f0df8.
- [tools/sequencer_verify.py](../tools/sequencer_verify.py) runs the two side by side.
  Its `Console` loads the executable into a machine whose SPU is a page of its RAM, as the voice's check does, and sets the library up as the game's start does, the voices by their own set-up, the table of sequences at the game's own area and the tick mode, the video mode answered as an NTSC console's, for 60 blanks a second, or a PAL one's, for 50;
  the voices' key-on, key-off of a note, bend, change of a program's volume and key-off of a sequence's voices are answered by recording what each is handed, the flush and the open's report with nothing, and a chaining is a difference.
  A sequence's record is laid out apart for each build, 172 bytes in Oddysee's and 176 in Exoddus's (`LAYOUTS`), a size the table's size is to step by.
  Every chunk of every sequence file a level names that the disc's own archives hold, a name's bytes alike in every file that holds it, is laid in RAM, opened, given its volumes, played and stepped, the library's own tick called each blank, and after the open, the play, every play again and every blank every call it makes of the voices is compared in its order, with every field of the record the model names:
  where it reads, its first event, its running status and channel, each channel's program, volume and pan, the repeat count and the plays, the resolution, the bank, the step and its base, the slow count, the beats a minute and their base, the countdown, the two volumes, the flags, the byte the test that it plays reads, the mute mask and the next sequence.
  Each sequence is run five times:
  once at full volumes;
  twice over, at volumes drawn from `--seed` past a byte, past 127 or of none, behind sequences opened ahead of it and in a bank drawn, and played again at a blank drawn while it plays;
  for good, stopped by the library's stop after two laps and a half and played once more after it stands still;
  once at a PAL console's rate;
  and once stopped and played again in a blank drawn.
  The runs by hand are `by_hand`'s, and of them the model refuses five:
  at the open the two it says the disc's open opens or refuses, which the disc's is to answer so, and as they play the three that reach a tempo's meta event, a data byte before any status and a status 0x80;
  a refusal of any run its chunk does not say the model is to refuse, or none where it does, is a difference.
  And the loader's hash is run over every name of the table beside the model's, `seq_hash` in [sound.py](../tools/oddmap/sound.py), and over seven names made up (`MADE_UP`), on five of which, none ending in `.SEQ`, the decomp's hash parts from the disc's, so that the check shows the model following the disc where no name of the tables can.
- `python3 tools/sequencer_verify.py --game AO` takes the disc from `$ODDWORLD_DISC_AO` and `--game AE` both of Exoddus's from `$ODDWORLD_DISC_AE`, or a release's images by `--disc`, runs each disc's executable over the sequences its own archives hold, spread over the machine's cores, and exits non-zero where a run differs or will not run;
  `--sequence` narrows it by name.
  On the base discs every sequence agrees in every call and every field:
  Oddysee's 159 over 795 runs and 1,360,279 blanks, 182,568 calls, 89,423 notes keyed and 88,971 keyed off, 318 stops and 477 plays again, in 597 million instructions;
  Exoddus's 134 on its first disc and 140 on its second, over 670 and 700 runs and 1,525,080 and 1,556,609 blanks, 371,778 and 391,700 calls, in 705 and 714 million.
  Of the 42 runs by hand 37 agree on each executable and the model refuses the five its chunks say, and the loader's hash is the model's for every name, Oddysee's 164 and Exoddus's 143, and for the seven made up.
  Every disc of [releases.json](../tools/data/releases.json) has been run, as the driver's record of what ran has it ([ps1-code.md](ps1-code.md#every-check-over-the-discs)):
  Oddysee's eight releases and Exoddus's six.
  On each every sequence agrees in every call and every field, over the base discs' runs, blanks and calls, and the loader's hash is the model's for every name and the seven made up;
  the runs by hand agree on every Exoddus release and on five of Oddysee's.
  On three of Oddysee's, USA Rev 1 (67997), Europe (702) and Japan (18872), the three runs that mute a channel differ and the other 34 agree:
  their library is an older build, which reads a sequence's left volume first, keys a note of a velocity of none off before it reads the channel's mute bit and keeps the mute mask two bytes lower, where the base's keeps the velocity it last keyed.
  Only a channel muted by hand shows it, the open being the one routine of either base executable that writes a record's mute mask, and that with none, so the check fails on those three for runs no game makes.
- What a pass leaves open.
  Of 53 single changes to the model, every rule and each of the six places the builds part among them, the checks of Oddysee's disc and Exoddus's first, each run over the sequences the census names, two pieces of its music and the runs by hand, fail on 50 between them, Oddysee's on 45 and Exoddus's on 46, each build's terms on its own disc, and the builder's suite, which needs no disc, on the same 50.
  The three neither fails no run can show:
  a meta event leaving the channel as it was, a status byte always following a rewind and the stop setting the channel back;
  the end of a track raising no ended flag, which the blank's stop clears before anything reads it;
  and the plays left to count past a half or a byte, which every use of them masks.
  Of 62 single changes to the finder and the check, the suite fails on 59 and the same two checks, each run over four or five sequences, the runs by hand and the hash, on 30.
  The 32 the checks pass are ten parts of a shape the executables need no telling by, the tick's count of calls and its tempo's routine twice, the handlers' spacing, every handler stored by the open, the size of the table told by its sixteen alone, its area handed by name, the table of records built by the tick too, an address's `addiu` taken off its `lui`'s own register, the 7 controller 7's branch is compared with loaded off zero and the dispatcher loading no word but the five handlers, the last three of which the suite passes as well;
  what no run reaches, a note or a kind past a byte and a table of fewer than sixteen, no run opening past four;
  and what a check cannot miss of itself, a field left uncompared, the calls compared by their count, the countdown read unsigned, the record left uncompared after a play again, a run ended with something still to be done to it, a play again, a stop or the PAL run made at another blank or rate, a name's bytes left unheld, the open's answer to a refusal, the open and the play asking the voices nothing, a refusal its chunk does not say taken and one it says left unasked, the runs by hand and the names made up left out of what fails, the names made up cut to two the decomp's hash agrees on and the hash's misses left unlisted.
- What it does not hold:
  when a blank falls, which is the hardware's, the library counting 60 a second by the tick mode the games set and 50 on a PAL console;
  what the voices do with a bend and with controller 7, which the check answers and no model holds, the music's alone, no sequence an object plays bending or changing a controller;
  the re-voicing of the sequence's sounding voices at a change of its volumes and at a play, which runs as the disc's code with none sounding;
  the tick's other flags, a crescendo, a decrescendo, the tempo's two, a pause and a replay, whose routines no run reaches;
  Exoddus's loop point, which a controller no chunk holds sets and its play puts back to the first event, and a chained sequence, which nothing the discs hold reaches, both refused;
  the slow mode, reached by hand alone, no chunk of the discs being slow;
  and the game's side of the players, which the census reads.
- [tools/sequencer_trace.py](../tools/sequencer_trace.py) prints the model's runs as JSON for a port of the sequencer to be held to, as the other models' traces print theirs.
  Over the discs `--disc` names, or the builder's variables, it gives every sequence the census names that they hold by its plain run's digest, and in full the runs of six exemplars, each chosen for what it exercises, `GUN` for a delay before its first note, `OHM` for three channels, `POSITIV9` for nine notes at once, `FLEECHES` for a first delay, `D1AMB` for bends and `SV_2_1` for controller 7, each the discs hold run plain, twice over, played again halfway through its first lap while it plays, stopped and played again in one blank there, for good stopped by the library's stop after two laps and a half, at a PAL console's rate and at volumes past a byte.
  `--sequence` runs the sequences named under the `--repeat`, `--left`, `--right`, `--rate` and `--stop` given, and `--hand` the runs over the chunks made up, each with what is done to it later and the refusal its chunk says the model is to make, which need no disc.
  `--fixture` writes the runs the viewer's port is held to into the file named, with neither a disc nor a game.
  A run is the beats a minute and the step its open sets, the two volumes its play leaves, the blank it stood still at, how often the library's test answered that it plays, asked after each thing done to it later and after each blank's tick, and its calls, each its blank, what it asks of the voices and what it hands them, the sequence's kind and bank being the caller's and left out;
  its digest is the SHA-1 of the calls as compact JSON, which a port in JavaScript makes of its own as they stand.
  `tools/tests/test_sequencer_trace.py` holds it over chunks made up and over a disc's sequences held by a stand-in that holds all six exemplars, and the port's runs as the file committed has them.
- `tools/tests/test_sequencer.py` holds the model over sequences worked by hand, each game's build beside the other's, a play while it plays and a stop and a play in one blank among them, and the chunks made up with the refusal each says;
  `tools/tests/test_seqcode.py` the finder over a synthetic executable, with each shape it refuses;
  and `tools/tests/test_sequencer_verify.py` the check's run against a console that answers as the model does and lies about one word at a time, its plays again and stops, the five runs of a sequence, the runs by hand failing where the model refuses one otherwise than its chunk says, the hash over the names made up, the sequences a disc holds, the record as each build lays it out and the tool.
  They guard the model against a slip; only the discs prove it.

## The runs the sequencer's port is held to

- The viewer's port of the model is [js/engine/sequencer.js](../public/js/engine/sequencer.js) ([viewer-sound.md](viewer-sound.md) has what it ports and what it leaves out).
  `tests/unit/sequencer.test.js` holds it to the trace:
  its `run(game, body, plan)`, a sequence opened at a rate, given its volumes, played the times the plan says and stepped a blank at a time with what the plan does to it later, played again, stopped and played in one blank or stopped for good at a blank, is the trace's run of the same, its `playing` asked where the trace asks the model's test, a call as the trace prints it, with the sequence's kind and bank left out, and the digest of the calls the trace's.
  The runs are a file the trace writes, `tests/fixtures/sequencer-runs.json` (`--fixture`, through [tools/oddmap/fixture.py](../tools/oddmap/fixture.py)), generated and never edited by hand, a case a line, each run by what it is handed and what the model makes of it, its calls by their count and their digest:
  the runs by hand, 84 over the 25 chunks `by_hand` makes, each with the refusal its chunk says the model is to make, which the port makes in the model's words;
  four beside them over those chunks (`BESIDE`), a volume of none handed to the library's change of volumes and a first delta waited again after a stop and a play in one blank, in either game;
  the beats a minute and the step of four timings, by their resolution, tempo and rate;
  the chunk cut short of its track's end with the words it is refused in;
  and every sequence the site ships, run the seven ways the trace runs an exemplar.
  The test reads the file, makes every run in it and holds that it leaves out no sequence the site's indexes name, and `tools/tests/test_sequencer_trace.py` writes the file again and compares its bytes, so a model that moves without its file fails the builder's suite and a file that moves without its port the viewer's.
- A change to how the console's sequencer is read goes model first, then the check against the discs, then the file written again and its diff read, and the port last.
- The law of a sequence's note and the pool's key-offs are held as the rest of the voice's port is ([the runs the voice's port is held to](ps1-voice-runs.md#the-runs-the-voices-port-is-held-to)):
  `tests/unit/spu-law.test.js` holds `keyedNote` to the model's key-on of a note over every program and note each game's banks' files key, some thirteen hundred of Oddysee's and two thousand of Exoddus's, at five notes the law's trace makes up, a velocity, a pan, a channel's volume and the two volumes each, one whose volume the key-on cuts to none and one it keeps in a byte, by the digest the test takes of each bank's lines, a line a note, which `voice_trace.py`'s `note` gives and `law_trace.py` writes into its file a bank a line, and `tests/unit/spu-pool.test.js` the key-offs of a note and of a sequence's voices over five of its runs of a pool, a kind and a program past sixteen bits among them.
- What a press plays of a sequence is held to a reference of the models':
  [tools/press_trace.py](../tools/press_trace.py) plays a sequence as the press does, the model's sequencer run a blank at a time, each tone of a note a key-on of its own in the model's library, the places a key-off finds read off the library's own records, each level the model's envelope run to the frame the SPU is read at and none from the body's end, a voice's start, key-off and cut by the blanks the SPU is handed them at;
  it keys a note with no row through the model's player of one in a bank opened first, as the game's loader opens `MONK`, which `tools/tests/test_press_trace.py` holds to `voice_trace.py`'s `lone`, keyed off at its hold.
  `tests/unit/soundmix-press.test.js` holds `pressSequence` over three sequences the trace makes up, played in Oddysee's Stock Yards bank:
  a note of four tones, two of one tone sharing a body, one keyed off in the blank it is keyed in, one of a body that goes round and a burst that fills the pool, its voices cut where later tones take their places, with two more once the pool has let its voices go, 35 voices;
  a loop of two notes held and stopped at sides past the player's hold, 13;
  and the burst keyed off in the blank its last note took a sounding voice's place in, refused.
  `tests/unit/soundmix-edges.test.js` holds it over five sequences played in a bank the trace makes up, each built so that one rule of the pool decides which voice is cut:
  a tone cut by another of its note where it is keyed, left out;
  a note never keyed on, the voice whose place it took left uncut and cut by the next tone of the place;
  and a place told free or taken by the level the SPU reports of it a blank behind, silent from the frame its body ends on, and released from two frames before its key-off.
  Each voice is told by its body, pitch, sides, envelope words, send, start, key-off, cut and the count of the frames it is drawn for, a line a voice in the files the trace writes ([ps1-voice-runs.md](ps1-voice-runs.md#the-runs-the-voices-port-is-held-to)).
  The reference reads a voice's frames off the steps the model's envelope runs, as many as the SPU's trace's walk counts one at a time, which `test_press_trace.py` holds over every tone of Oddysee's Stock Yards bank whose body ends, at two pitches and three key-offs, over a body that goes round and over two of its own at a count's edges, one falling silent as its body ends and one keyed off past its end;
  and it makes the schedule of every press of the catalogue apart from the voices drawn, a line a press and a line a voice, so that a difference tells which of the two moved, the schedules in a pool of processes and each voice the presses play drawn once in another, the longest first.
  It plays every call of a sequence the catalogue states in each bank its index carries the sequence in.
