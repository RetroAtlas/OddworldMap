# 22. Level music on the live map

**Status:** open · nothing built of its own;
three slices after the checkpoint of every sound on demand ([111](item-111-every-sound-on-demand.md)), on its data shape, voice, sequencer with a sequence's note and file, and reverb, which stand, and on the reader and mixer of the sound effects ([109](item-109-sound-effects.md)), the last beside the live map's creatures · **Effort:** large in all, the sequencer, the note's law and the reverb standing in [111](item-111-every-sound-on-demand.md) · **Where:** a disc machine for each slice, then the viewer;
every release's discs only for the releases' sound, an item of its own, which takes the music's too

## What and why

Play the current level's music behind an opt-in setting of its own:
its loop under the calm pieces of its score, and the pieces its creatures raise, as the game sounds with nobody playing, wherever the level's paths are browsed.
It stands on what every sound on demand ([111](item-111-every-sound-on-demand.md)) built for its cards:
the index and the files the sound is served in, a sequence's among them, the voice whole, the sequencer with the library's key-on and key-offs of a note, and the reverb.

## Findings

The discs store *sequenced* music, not streamed audio:
each level's LVL holds a SEQ bank (`R1SEQ.BSQ`) played through a VAB instrument bank (`RFSNDFX.VH` / `.VB`), and the path→sequence mapping lives in the level's SoundBlockInfo.
Playing it means either rendering SEQ+VAB to OGG **offline** (feasible with PSX SEQ/VAB tooling:
PSF conversion, vgmstream, or the alive_reversing audio path;
moderate effort) and hosting per-level clips, or a JS SPU+SEQ synth in the browser, which is very hard and not worth it.


Read off the pinned decomp (the PC build) and the three base discs; an address is the PlayStation's code.
Of the above, the mapping is by level id and the synth is what the effects build.

- **Music is a level's.**
  A level record names a bank, a BSQ, a reverb depth and a loop, loaded where the level id changes (`Map::GoTo_Camera`), which starts the controller over.
- **Three things play.**
  `BackgroundMusic` loops one sequence a level for good.
  The calm rule (`UpdateAmbiance_47F0B0`) plays a piece a slot from up to three stages by the time since arrival, Oddysee rolling among up to five off the engine's dice.
  The typed rule (`UpdateMusic_47F260`) plays what is asked of it.
  Their tables stand in both executables as the decomp has them.
- **Where they lie on the discs**, read there and run nowhere; the tables are the decomp's byte for byte, less the closing row it adds.

  | What, in the executable | Oddysee | Exoddus |
  |---|---|---|
  | `BackgroundMusic`'s update, which starts no loop on level 0, path 1, screen 10, the menu's | 0x8004c8b4 | 0x8005a924 |
  | The blank's count, which every rule below reads halved | 0x80039fc8 | 0x8004718c |
  | The calm rule | 0x80038f80 | 0x80046044 |
  | The typed rule | 0x8003918c | 0x80046270 |
  | The update that runs both and lets a type lapse | 0x8003969c | 0x800466c8 |
  | `PlayMusic`, which a creature calls | 0x80039d30 | 0x80046e6c |
  | A placed trigger as it is built, and its update | 0x8003a0fc, 0x8003a344 | 0x800472d8, 0x80047458 |
  | The stages, a row a level: three of a bound, a first piece and a last | 0x8008ce10 | 0x80085b50 |
  | The pieces, a row each: its sequence and its slot in units | 0x8008cc24 | 0x8008597c |
  | The types' tables | from 0x8008cfd0 | from 0x80085c40 |
  | The beat a typed piece changes on, a byte a level | | 0x80085dd8 |
  | The sequences' names and volumes | 0x8008b28c | 0x80084840 |
  | What the voices do with a bend | 0x8007cb58 | 0x8007720c |
  | What they do with controller 7, a channel's volume | 0x8007d5d0, not read: no sequence of its carries one | 0x80077e6c |
- **Creatures ask with nobody about**, each call under its own test:
  the camera's reach (`Map::GetDirection`) for a walking Slig, a patrolling Scrab, Paramite or Glukkon and an awake Slog, its own screen for a Fleech, none at a Slig's or flying Slig's leg ends.
  Exoddus answers with one of two tensions; Oddysee with type 4, 7 or, for a Scrab or Paramite, 11: one piece, then the calm rule on its first stage.
  A type lapses 160 units after its last asking.
  As placed, a typed piece would stand on 178 of Oddysee's 603 screens and 398 of Exoddus's 999, its demo paths apart.
- **What each asks for**, the PC build's but for the two calls whose addresses stand here:

  | Who asks, and when | Its test | Oddysee | Exoddus |
  |---|---|---|---|
  | A Slig walking or turning (Exoddus's MI.OVL 0x800c8438, 0x800c8e40) | the camera's reach | type 4 | the first tension |
  | The same at a leg's ends | none | type 4 | the first tension |
  | A flying Slig as a leg starts | none | not placed | the first tension |
  | A Scrab or a Paramite on patrol, every tick | the camera's reach | type 11 | the first tension |
  | A Glukkon on patrol, every tick | the camera's reach | asks for nothing | the first tension |
  | An awake Slog standing idle (Oddysee's E2.OVL 0x800c3c80) | the camera's reach | type 7 | the second tension |
  | An alert Fleech, which asks for none off its screen | its own screen | not placed | the second tension |

  The first tension and type 4 are a level's own piece of 3.7 to 10.7 s (`MI_4_1`, `BAEND_4`), the second tension another of 5.3 s (`_7_1` or `_8_1`);
  type 7 is `ALL_4_1`, 5.9 s, as is type 11's one piece, `FE_4_1` and `DE_4_1` in the two escapes.
- **Two pieces Exoddus's console plays otherwise than its decomp**, read on the disc:
  a roll that answers the first piece of the table plays it (EXE 0x80046608), where the decomp drops it, and a secret area's long piece plays at 127 (0x8004648c), where the decomp has 80.
- **Five placed triggers sound with nobody playing, all Oddysee's.**
  Exoddus's 34, on 25 paths, are each a secret area's long piece by touch, its update testing the controlled character's point against the trigger's rect (EXE 0x80047458).
  Oddysee's class tests no rect (EXE 0x8003a344, its set-up at 0x8003a0fc), so that one placed to answer a touch plays its `music_delay` in updates after it is built, and one on a switch once the switch reads on.
  Of its 27, on 20 paths, 22 wait on a switch a fresh game holds off;
  F4 P9's and D7 P11's play the secret area's piece 15 updates after their screen is built, and F1 P1's, D1 P1's and R6 P6's, on the always-on switch, a chase as it is built, for 70, 55 and 56 updates.
- **The console's sequencer is not the PC's.**
  It ticks on the vertical blank, 60 a second, its tempo rounded to whole beats a minute and its step to a tenth of a tick, and the controller counts the same blanks halved:
  wall time, where the map's clock stands for six reasons (`syncMotion`), Animate off and the graph among them.
  Both discs' open, play and tick routines, run in `r3000.py` beside a 40-line model, agree on every event of every sequence.
- **A bend moves the voices sounding and nothing after them**, read on both discs:
  a voice of the sequence, the bank and the channel's program, `b` being the event's second byte, goes `(b - 64)` times its tone's byte 13 over 63 semitones from its own note above the centre, and times byte 12 over 64 below it.
  Nothing is kept on the sequence, so a note keyed under a standing bend starts at its own pitch, as 8 notes of `D1AMB` and 127 of `D2AMB` are, and a tone whose two bytes are 0 never moves.
- **Controller 7 makes the sounding voices' sides again**, read on Exoddus's disc:
  over the same voices, the velocity each was keyed at times the new value over 127, then the channel's volume for the notes to come.
  It passes over the voices the mask of reserved ones names (0x8009efd8).
- **What its voices are**, by the SPU's published envelope: a loop under a calm piece holds 16 at most and under a mood 20, so a pool of 24 is never full and no figure exercises its rule.
  Of the 174 tones Oddysee's loops and calm pieces play and the 228 of Exoddus's, 142 and 212 send to the reverb and 13 and 13 loop, and half of them play at a quarter of their body's rate or less.
  The banks rank them under the effects: a priority of 5 or less on 107 of Oddysee's and of 10 or less on 131 of Exoddus's, where most effects have 127.
- **Bytes**, distinct bodies over both games: the loops reach 105, 421 KB; with the gameplay levels' calm pieces 196, 781 KB; with the moods 230, 875 KB, 385 to 820 KB beyond the effects' 346.
  A level's loop and calm pieces are 17 to 111 KB, a game's sidecar 33 to 152 as the slices land, the whole score 1,209 (255 sequences).

## The work, in slices

Held across them all:

- **The key is the game's level id**: a path's level, or its ender where the path carries a `section`, read by code, never by identity, which an edit swaps.
  Inside one the music plays on;
  a change of id stops the old level's voices and starts the new loop and stages over from the opening stage once their files are in, a level left before they land starting nothing.
- **The clock is the audio context's**, read as the console's: 60 ticks a second to the sequencer, 30 units to the controller, a release's by its `hz`.
  A pump on a timer lays the next second of notes on it, the past dropped; a hidden tab suspends it.
- **The files wait for the view** (`viewComplete`; at boot `gamesReleased`): then the index's entries for the level and its loop's and calm pieces' files, a piece sounding only with all its bodies in.
  The music takes the shape [111](item-111-every-sound-on-demand.md) gives the sound as it stands:
  an index a game and a file a bank, a sequence a file named for its bytes, and a body a file named for its bytes (`sounds/<game>/<hash>.vb`), shared with the effects.
  With the setting off a visit asks for none of it, unless the map is kept on the device, which keeps the music's files with the rest of the sound's.
- **One bus beside the effects'** under the same `SOUND_GAIN`, no zoom on it, with 24 voices of its own under the console's allocator, sending to the reverb at the level's depth.
  It plays in edit mode, under the graph and with the clock stopped, and is silent in an embed, where a body failed, and on a release until the releases' sound:
  its row in Settings says why, a toast once as it falls silent.
- **The setting** is `music`, off, a row beside the effects' `sound` under the Sound heading, kept as every setting is:
  at a later visit the music begins at the visit's first click or key, faded in, under a toast naming its row.
- **Each slice** has its cost measured on a phone beside the effects' and moves `docs/sound.md`, `viewer-sound.md`, `viewer.md`, `testing.md` and the changelog, CLAUDE.md with a module, `ps1-code.md` and `format-gotchas.md` with a disc read;
  the first also `builder.md`, `decomp.md` and `viewer-boot.md`.

**1. The level's loop**: what `BackgroundMusic` plays whatever the creatures do, 18 sequences, six bending, through 105 bodies.
Stands on the index and the bank files of [111](item-111-every-sound-on-demand.md) (its M2), its envelope and key-off (M3), its sequencer with a sequence's note (M6) and its reverb (M7).
Needs the discs.

- *Tools.*
  `sound.py` reads each level's loop off its record;
  `--emit-sound` writes it into the index, with its sequence and bodies as that item's files, the emit's refusal of a bend and of a channel's change of volume lifted once the voices' answer to them is ported, and that item's check of the sequencer runs over the loops' sequences as they ship.
- *Engine.*
  `model/score.js` reads a path's record.
  The sequencer, which opens a chunk and answers each blank with the calls it makes of the voices, and a note's tones and sides (its velocity times its channel's volume and its sequence's two, squared in both games) are that item's (`engine/sequencer.js`, `keyedNote` in `engine/voice.js`);
  the music's own are a window of blanks laid ahead on the clock and what the voices do with a bend and a channel's change of volume, which the port answers as calls and the cards' sequences never make.
- *Viewer.*
  `chrome/musicmix.js`, pure and in `PURE_FILES`, turns a clock reading into what to lay:
  the window's notes with their key-offs, tones, rates and sides, a bend's new rates for the voices sounding, the past dropped, the pool's rule, keep or replace by the key.
  `chrome/music.js` (`initMusic` behind `initSound`) is the timer, the fetches, the nodes and a kept setting's fade and toast; `ui/audio.js` gains the bus, the setting `music`, off, one `bind`.
- *Tests.*
  Unit: `musicmix.test.js` what it lays, adjacent windows laying each event once, `score.test.js` a path's record and the index's entries for it; the builder's suite the emit's.
  Browser:
  nothing of the music asked for with the setting off, in an embed or before the view stands complete;
  voices laid ahead after a click;
  a path change inside a level keeps them, one across levels replaces them.

**2. The calm pieces**: the stages over the loop on the gameplay levels, 101 sequences more, on nothing more of [111](item-111-every-sound-on-demand.md)'s.
Needs the discs.

- *Tools.*
  `tools/oddmap/music.py` models the calm rule, run beside both discs' routines (0x80038f80, 0x80046044) under a clock and the dice;
  the index gains the stages, the pieces' slots and repeats, and the controller's volume (70 and 100, the discs' own).
- *Engine and viewer.*
  `engine/musiccontrol.js` answers a music time with the piece that stands and when it began:
  the stage by the time since arrival (each stage's own bound in Oddysee, their running sum in Exoddus), the roll off a cursor into the sprite sidecar's `dice`, started where the arrival hands it.
  `musicmix.js` gains a volume controller's new sides for the voices sounding (854 in Mudanchee's opening stages).
- *Tests.*
  Unit: `musiccontrol.test.js` to the trace, a level kept and a level changed; `musicmix.test.js` the controller.
  Browser: the calm bodies asked for with the loop's.

**3. The moods**, last, once they have been confirmed by ear over the calm pieces: the typed rule under the effects' listener.

- A request is heard as a sound is, by its call's test, an untested one bound to its screen:
  a state on the brain where it is made every tick, an event where once, named by a word, never a type's number.
- `chrome/sound.js` makes its one pass a frame with either setting on and keeps the requests heard, none in edit mode;
  `musiccontrol.js` holds the typed slot:
  owner, rank, the lapse, the owner's request for none, the calm slot off or on by the type's row, Exoddus's change on the beat (0x80046270;
  the decomp waits for the piece's end), Oddysee's type 11 (0x80039458).
- The moods land class by class with the live map's creatures ([109](item-109-sound-effects.md)), whose census reads a class's music call beside its sounds;
  a mood's bodies (94 KB in all) are asked for with a path whose creatures can ask.
- Unit: the typed slot in `musiccontrol.test.js`, a class's requests beside its walk.
  Browser: the piece changes as the listener's screen takes a Slig's.

## Decided

- **What is served**: what the map plays, as the disc's bytes, a slice at a time.
  The whole score at once (272 bodies, 1,209 KB) or the 29 banks as they stand (11.9 MB) would have saved an emit or two and a selection rule in the builder, and served the chase, possession and death pieces nobody hears or, with the banks whole, Abe's voice and every unused instrument;
  recordings (about 57 minutes, 14 to 28 MB) would have been the soundtrack as files, which is what the ruling under Ruled out named, with Oddysee's rolled picks frozen.
  [106](item-106-wayback-complete-copies.md) is still undecided, and its verdict has to say whether its captures take the sound files and the sidecars:
  a capture of a default visit holds none, the setting being off, while every file submitted by name would stand in the Wayback Machine, past the reach of the README's takedown address.
- **The setting**:
  two, both off, under a Sound heading in Settings, the objects' sounds (`sound`) and the level's music (`music`), each kept as every setting is, the music fading in at a later visit's first click or key under a toast naming its row.
  One switch would have played the score for whoever asks for the ticks; a setting kept for the visit alone would have been the store's first of its kind, switched on again at every visit.
  The cost is music that starts unasked, mid-browse, perhaps under a screen reader's speech, which the fade and the toast soften.
- **How loud, and where**: steady at every zoom, wherever the page shows, at the game's own balance.
  On the effects' zoom and stopped clock a path opened whole on a desktop (the median fit is 0.43) would have played 7 dB down, one opened under 0.12 not at all, and a visitor with Animate off or motion reduced would never have heard it;
  a level or a control of its own would have left the game's balance for one of the map's.
  The cost lies below the artwork's own size, where the effects fall away under a steady music.
  Should the effects prove lost under the music even at that size (by the law as read they sit 22 to 39 dB under a full voice before the zoom), a `MUSIC_GAIN` beside `SOUND_GAIN` is the smallest answer.
- **A change of level**: the game's, a stop and a start over from the opening stage.
  Entering at the steady stage would have dropped two of the three stages the game plays; a crossfade would have sounded two levels at once, which the game never does, and doubled the voices.
  The cost:
  hops faster than every 21 to 53 s hear opening stages alone, a press of Shuffle changes level 94 times in 100, and a step between a level's base and ender paths (13 Exoddus paths in five levels) starts the same loop over.
- **The moods**: built, as the last slice.
  Calm for good would have left the calm rule alone on the screens where the game plays a typed piece, over a third of them.
  The cost is music that turns as the view's middle crosses onto a creature's screen and falls back 5.3 s after the last asking, the game's own behaviour and perhaps more than a browsing map wants, which is to be confirmed by ear over the calm pieces.
- **After every sound on demand**:
  the music follows the checkpoint of [111](item-111-every-sound-on-demand.md), whose cards need the sequencer, a sequence's note and the reverb first, for some forty sequenced sounds, and it takes them as they stand, with that item's index and files;
  its order beside the live map's next sounds ([109](item-109-sound-effects.md)) is decided there.
  Built between the effects' slices, the music would have built them on its own needs alone, for the cards' sequences to rework.
  The cost: the level's music waits behind seven milestones.

## Ruled out

- **Serving the soundtrack**, as filed:
  "Hosting the actual soundtrack is direct distribution of copyrighted audio: even behind a toggle, the files are served from the site. Not worth it for a fan project", to revisit "only with explicit licensing".
  Lifted with the effects, whose samples are bodies of the same banks, so the reason covered both or neither; the exposure it names stands, and what is served is kept to what the map plays.
- **The music after every effects slice**:
  the ambience would wait behind the creatures, the longest slice, and the held voice, the sequenced effects and the reverb would be built without the music's needs, to be reworked.
- **The PC build's sequencer**: it steps on wall milliseconds, drops the volume controllers and bends by a range of its own.
- **One pool of 24 voices with the effects**, the console's: its rule weighs every voice at one moment, the music being laid a second ahead.
- **What waits on Abe or a camera's arrival**:
  the chases, possession, death, the jingles, the Elum's pieces, every placed trigger (Oddysee's five that fire as built among them) and its sting for a neighbour it has not built;
  the map builds a path whole.

## Unverified

- Nothing was heard and no browser or phone was run.
  A sequence's note runs through the key-on beside both discs for the sequences the census names ([111](item-111-every-sound-on-demand.md)), none of the music's own among them.
  Of the SPU, on neither disc, the decoder, the interpolator and the envelope are a model held to a console's captures and to the asserts of its envelope's tests ([109](item-109-sound-effects.md), [111](item-111-every-sound-on-demand.md)), and the reverb's network is its published description alone.
  Which gestures wake a kept setting was measured for the effects', whose listeners the music is to share ([109](item-109-sound-effects.md)), in two desktop browsers and on no phone.
- The controller has run nowhere:
  its routines and `BackgroundMusic` were read on both discs, the level change on neither, and every creature's call but the Exoddus Slig's walk and the Oddysee Slog's idle is the PC build's.
- No release's disc was read: whether the stages of the ten at 25 frames a second stretch is open.
- Which of several creatures asking in one tick holds the type was not followed:
  the rule is `PlayMusic`'s owner over the order the game updates its objects in, which is taken to be the order a path stores them.
- FD P2 and BW P9 are entered by the doors of both their level and its ender, so that they play the base's music is the map's own reading.
- The menu drives its music from code that was not read; it and the credits keep the loop alone.
