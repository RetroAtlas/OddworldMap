# Viewer: how the map plays sound

What a brain or a record with no brain asks for and what a reader is answered:
how a brain states each sound as the game's call for it, the steps to having one state a sound, how its one-shot is an event stamped with its tick, how its pitch is settled, how a record with no brain says its sounds by the tick, and what a frame of the running clock leaves a reader to ask with.

Then of how the page plays it what its code does not say of itself:
what the ports of the voice's and the SPU's models, the reverb's and the sequencer's take for granted and leave out, with what a browser makes of a body drawn onto a grid and of a voice keyed at no pitch;
the rule of who hears;
the bank a card voices a sound in and the recording it holds;
of the pass a frame the listener, the one Mine of a screen that is heard, the place of its own each voice sounds in, the rules that are the map's own where its listener moves and the console's objects go on, what the map refuses itself of a bank's file and what the setting's row leaves unsaid;
of the press what it refuses and the level it plays at;
the page's side of it, with what a failure does;
and sound as a browser plays it, the limiter, the click or key that makes its context, the hidden tab and what of the models the page does not play.

What a function does is its comment's to say, and no list here tells it again.
What the discs hold of it, how it is read, the law it is voiced by and the census of the games' calls are in [sound.md](sound.md).

## What a brain states and what a reader is answered

In the viewer a sound begins in a brain.
A brain states each sound it makes in `SOUNDS` of [js/engine/patrolkit.js](../public/js/engine/patrolkit.js) and asks for it where its object's update does, through `sound`, which hands the statement on to `play`, the engine's player as far as a brain meets it;
what it asked is read back through `resolveSounds` in [js/engine/motion.js](../public/js/engine/motion.js), as what it gives off is through `resolveEffects`.

What each brain states is its entry in `SOUNDS`, and the frames it asks on are its module's to say;
how each call was read off the discs, with what stands on the decomp alone and what is the map's choice, is on record in [backlog item 109](../backlog/item-109-sound-effects.md), under *How each sound is known*.
That record is of the statements it lists and is added to by none: how a new statement's call was read goes in its commit's message.

Where a call waits on the game's frame count, on its parity or a remainder of it, the count is the map's, 1,000 as a screen's objects are built, where the console's is whatever the game has come to, so the phase of such a beat is the map's choice.

A record that runs no brain says its sounds by the tick, below.

### Where a sound follows the disc against the decomp, and what the map leaves out

A line a case, so that none is mended toward the PC build's source or toward the console unawares:

- A sleeping crawling Slig snores with each Z every 32 frames, out on the frame counter's multiples of 64 and in 32 frames past them (`BRAINS.crawlSleep`), where the PC build says out where the frame counter over 25, cut whole, is odd, read on the disc.
- A flying Slig's propeller is one of three words a byte's remainder picks (`SOUNDS.flyslig`), where the PC build's picks between two, read on the disc.
- A well's leaf's call hands the player the volume as rolled, 19 to 24 (`rustles` in well.js), where the PC build hands it three quarters of it, read on both discs.
- A stick's or a stone's bounce comes after a roll of -64 to 46 the code throws away, at a volume of the frames its burst has left times 40 over 91, cut whole, and 25 (`bounced` in effects.js), where the PC build divides the frames by 91 alone and makes no first roll, read on both discs.
- A sleeper's Z pops as it turns to its burst (`stepEffects`), where the PC build's makes the call as the Z dies, read on both discs (Oddysee's D1.OVL 0x800baa94 on, Exoddus's MI.OVL 0x800c33e0 on).
- A drill is built switched on where its switch's reading is what its starting off is (`built` in hazardrules.js), where the decomp has it built so only where its switch reads on and it starts off, read on the disc (0x800a677c to 0x800a67f8).
- A sleeper whose switch is the always-on id the console wakes as its screen loads, a Slog of FeeCo Depot and eleven crawling Sligs of Slig Barracks, as it sets twelve Slogs on Abe, and the map, which draws an object from the state it is placed in, snores them on and leaves the Slogs at their posts, the rules reading a record's `asleep` alone.
- An angry worker says its line and is not turned to face Abe, which the console does first (`listen` in idlebrains.js), the map having no Abe.
- A Paramite placed to go when far away pants on (`BRAINS.paramite`), where Oddysee's update marks it dead once Abe is more than 1,536 units across or 480 up or down from it and its destructor stops the panting (F3.OVL 0x800be010 to 0x800be0d8, read on the disc), a choice.
- A Bat flies again from its perch where the console removes it at its line's end, so there its calls come again (`BRAINS.bat`).
- A flying Slig whirs with the patrols on, its brain being a patrol's, where the console's whirs from its first update.
- Where the console reads memory nothing set the map takes one value, each a choice, a Greeter's count before its first turn as none (`STARTS.greeter`) and the timer of a saw built on its way up as a stroke's end leaves it (`STARTS.meatsaw`), so that its first stroke up sounds as any other.
- The hum of a drill built switched on goes round until its listener moves (`STARTS.drill`, by `built`), a choice, the console's sounding on until its voice is taken or every voice is stopped.
- What objects do to each other is left out with the sounds it makes, what sets a bomb off, what scares a flock or a portal's doves off and the zap of an object that touches an electric wall.
- What the console plays from a screen beside the camera's, at two thirds and to its side, is left out for every effect (`onItsScreen`), the map hearing a screen at a time.

### Having a brain state a sound

A step a line, by the rules the rest of this part gives:

- Find the call in the census, a row its object's update owns or leads to, and the entry of the type's card that names it, adding it where there is none ([curated-data.md](curated-data.md) has both):
  the statement is that entry's call key for key, less `call`.
- State it in `SOUNDS` of [js/engine/patrolkit.js](../public/js/engine/patrolkit.js), from the brain's own module, under the brain's name in `BRAINS` and a name of its own, one for each game that makes it:
  `SOUNDS.lcd = { AO: { game: "AO", object: "LCDScreen", routine: "plain", effect: "LCDScreen", volume: 0, pitch: 0 } }`, with `before` for the rolls its code makes on the way to the call, and no `pitch` where the brain gives it as it asks.
- Ask for it where the object's update makes the call, `sound(st, rnd, stated, own)`.
  A record with no brain states under its cycle's kind and answers the statement its update asks by from `ASKS` in [js/engine/motion.js](../public/js/engine/motion.js), a function of the record, the set and the tick, or several statements in the order it asks them, its statement numbers alone unless its kind names in `DICE`, beside it, the dice a tick's asking rolls on;
  where its update looks at another object, the function is handed a look at that object's record as the update meets it.
- Give the effect its test in `TESTS` of [js/engine/hearing.js](../public/js/engine/hearing.js), as the game tests the call against its camera ([who hears](#who-hears-a-sound)).
- Mark the entry `"map": true` in `public/soundcards.json`.
  A type's first takes the type off the list of those with no sound on the map, each by why (`UNSOUNDED` in `tests/unit/soundcards-census.test.js`).
- Run `npm test`:
  `tests/unit/soundcalls.test.js` holds the statement to its row in code each record's path loads ([sound.md](sound.md#how-a-statement-is-held-to-a-row)), counting the records that sound by game and type (`SOUNDING`) and listing those on paths that build none (`UNBUILT`), `tests/unit/hearing.test.js` holds the effect to a test, and `tests/unit/soundcards.test.js` the mark to the statements.
- Give [tools/pass_trace.py](../tools/pass_trace.py) the effect:
  in `HEARD`, and as a row of `TICKED`, or of `SIDED` where it is asked at two sides, with whether for an object at half scale and the pitch where its routine changes it, in a bank of each game that carries it, the trace writing nothing where it ticks in none, and in `HALVED` where a statement of it is made for an object at half scale.
  Write its file again, `python3 tools/pass_trace.py --fixture tests/fixtures/pass-runs.json`, and read its diff: the row's voice and the bodies each bank the file names plays of what is heard.
  `tests/unit/soundmix-pass.test.js` holds `HEARD` to `TESTS` and the port to the file.
- Run `node tools/stated.js` and emit the sound:
  a sound a brain or a cycle states is asked for under the bank of every path whose factories build its object, whatever the levels place, and `tests/unit/sounds.test.js` fails until the list of stated sounds and the index are the statements' ([curated-data.md](curated-data.md) has the emit and the files of runs it moves).
- Run the builder's suite and the browser suite, then add the entry in `public/changelog.json`, and say in the commit's message how the call was read, on a disc with its address, in the decomp alone or as a choice.

### A statement and the event its asking leaves

- **A statement is the game's own call.**
  - A brain's entry in `SOUNDS`, under the brain's name, holds each sound as the call the game's code makes for it:
    - `game` and `object`, the record whose object asks or whose brain lets go the object that does, by its type's name;
    - `routine`, the call it is made through, by the census's word for it, `plain` for the call at the row's own pitch, `pitched` for the one at a pitch and `camera` for the one that sides a sound by the camera;
    - `effect`, the effect's word, or the rows a roll lands among, the call's own or a class's routine's, or the rows of the words a byte picks among;
    - `before`, the rolls the object's code makes on the way to the call that are none of its arguments, each as its two ends, in their order;
    - `volume` and `pitch`, each a number or the two ends of a roll, the pitch left out where it is the brain's own to give as it asks, or stated as the field of the record that holds it, and the volume left out where its row works it out of what its object holds then, the brain asking by the statement with the two ends its row's roll comes to;
    - `half` where the call is made for an object at half scale, of a call that is handed its object's scale;
    - and for a call of a class's routine its `word`, with `left` and `right` in place of a volume where its routine plays it at two sides, `given` where the call hands the routine a volume or a pitch, and `reads` where its row works the word out of a load.
  - A pitch stated as two ends is the player's own roll, over the effect's row's range where the call hands the player no pitch, as the plain call and the call by the camera hand it none.
    So the rolls a sound takes are its statement's, in the game's order:
    the ones before it, the effect's, the volume's or the one side's, which the brain makes, the byte that picks a side, then the player's.
  - A statement says a roll by numbers alone, so a roll whose ends are the object's own fields stands in none:
    an LCD screen's update picks its next message between two ids of its record on one of its two ways to its call, and its statement, which has no `before`, fits the way that rolls nothing, at a volume of none, which asks for the row's own as a motion detector's does, below.
- **A one-shot is an event.**
  `play` leaves `{ effect, tick, volume, pitch }` in the brain's state, which `sound` marks `half` where its statement is and gives `sides` in place of a volume where its statement has two or it is called by the camera from a side, on a list of its own, since a brain may replace its effects whole:
  the effect's word, the brain's tick, the volume the player is handed, before it holds one between 10 and 127, and the pitch its voice is changed to, in 128ths of a semitone.
  The stepper drops an event three ticks on, so a frame come late, however many ticks it steps, is left what its last three asked and plays no burst.
- **A call whose voices the game keeps is the brain's to stop.**
  Where an object keeps the voices a call keyed, the mask the call answers, to stop them later, its brain keeps the asking it has just made under a name of its own, `keep(st, name)`, which the asking carries as `kept`, and makes the stop where the object's update does, `stop(st, name)`, which leaves `{ name, tick }` on a list beside the askings, dropped three ticks on as they are.
  A stop is of the askings kept under its name on the ticks before its own.
  Where an object makes a call again only while the word it keeps the mask in is none, the brain asks wherever that update runs and keeps the asking as spare, `keep(st, name, true)`, which the asking carries as `spare`:
  it is made only where a pass holds no voice the record keeps under the name.
- **The pitch is settled as the player settles it, on the brain's dice.**
  `play` takes the two ends of a pitch its call gives.
  Ends that meet are the pitch, and others are rolled between, a call that leaves the pitch to the effect's row passing the row's own.
  Where both are zero the pitch is `null`, the player changing no voice, which is not a pitch of zero: a roll that comes to zero is handed to the voice like any other.
  Over a span of 256 or more `randomRange` takes two bytes of the dice as one signed number, as the console does, so that a roll lands as far under its low end as above it ([format-gotchas.md](format-gotchas.md));
  the hint fly's ends are 254 apart.
- **A brain that is drawn doing what it rolls for rolls its sounds on dice of their own.**
  `voiced(st)` in patrolkit.js reads the brain's dice at a cursor kept for its sounds, which starts where the brain's own does, and such a brain hands it to `sound` in place of its own roll.
  The brain's rolls then stand where they stood before it sounded, so a sound stated moves no walk, and `npm run pixels` proves it of the commit that states one.
  The hint fly's hum rolls as its model does, on the brain's own.
- **What the game keys once and holds is no event.**
  It is to stand in the state for as long as it is held, where a reader that comes late finds it, and no brain holds one.

### A record with no brain, and an object with no record

- **A record with no brain says its sounds by the tick.**
  A cycle keeps no state for an asking to be left in, so what its object's update asks for is answered from the tick alone:
  `ASKS` in motion.js holds, under a cycle's kind, a function of the record, the set and a tick that answers the statement the update asks by on that tick, one the kind states in `SOUNDS` as a brain states its own, several in the order the update asks them, or nothing.
  - Such a record has no dice, so its statement gives numbers alone, unless its kind names in `DICE` the dice an asking makes its statement's rolls on, a function of the record, the set and the asking's tick as well.
  - A kind whose object keeps the voices its call keys, to stop them ahead of its next, names what it keeps them under in `KEEPS`, and each of its askings is then kept under that name behind a stop of it on the same tick.
  - A patrol held in place, the patrols off, asks by the kind its cycle names for its rest (`rest`), where it names one.
  - The tick is the count of the object's updates since its camera built it, which a cycle is drawn by too ([viewer-geometry.md](viewer-geometry.md#objects-as-themselves-the-sprites)), so such a record's ticks are the scene's and its generation the scene's, the patrols on or off.
- **An object the rules make no record of asks for nothing.**
  A sound is a record's, its brain's or its cycle's, so what the map draws no record of is silent whatever the console does with it:
  an LCD screen whose messages are all blank has none, and the console ticks it once, at its first update ([viewer-geometry.md](viewer-geometry.md#objects-as-themselves-the-sprites)).

### What a reader is answered and what it asks with

- **`resolveSounds(record, set, tick, patrolAt)`** answers `null` for a record that sounds nothing, one with no cycle, one whose cycle is no brain and no kind that asks, or a patrol while the patrols are off whose cycle names no kind to ask by at rest, and else `{ gen, shots, stops }`:
  the events of the tick asked and the two before it, none ahead of it, so that a stopped clock's tick 0 has none though its brain stands a step on, the stops made on those ticks, a brain's own or those of a kind that keeps its call's voices, and the generation their ticks count in, the scene's or the patrols', a patrol held in place asking on the scene's ticks in a generation of its own, so that the patrols' toggle either way starts its record over.
  Nothing announces a scene that starts over: a reader keeps the generation it last read of a record, and a new one means the record's ticks began again.
- **What to ask it with is what a frame of the running clock leaves.**
  After a paint of the live view made while the clock runs, `stepped` in [js/painter/spritepaint.js](../public/js/painter/spritepaint.js) holds every record it asked, in the path's order, with the set, the tick and the patrols' tick it asked with and the camera of the path the record stands on, the screen its sounds belong to, or none where it stands on no screen.
  A reader asks `resolveSounds` of each record with exactly what stands beside it, and a record no longer among them is one the paint no longer steps.
  - Any other paint leaves none, so a stopped clock, whose brains stand a step past the tick it asks, has nothing to be asked of once it has painted, the last frame's records standing until then;
    its stop is said, as `clock-changed` with `detail: { running }`, where a scene started over is not.
    [viewer-geometry.md](viewer-geometry.md#objects-as-themselves-the-sprites) has which records a paint leaves and how a record's screen is told.

## The port of the SPU and of each game's law

[js/engine/spu.js](../public/js/engine/spu.js) and [js/engine/voice.js](../public/js/engine/voice.js) are the viewer's port of the two models ([sound.md](sound.md)), parted as `spu.py` and `voice.py` are, over what an index and a bank's file carry and nothing else.
Whatever either refuses it refuses by a thrown error.

### The envelope and a body's grid

- **A body is drawn once, onto a grid.**
  A browser's buffer source reads a buffer along a line from one frame to the next, where the SPU weighs four samples by a table fixed to the body's own rate, so a body played raw at another rate is not the console's voice of it.
  `grid` draws the body once through the interpolator at the frames to a sample its caller hands it, `SOUND_GRID` for the map, which is the model's own `voice` at a pitch of 0x1000 over that many, as parts of one, and a voice is that buffer, made at `HERTZ`, played at its pitch over the grid's (`sounded`).
  At the hum's keyed pitch, 0x400, a grid of four plays at a rate of exactly 1 and the browser gives the SPU's own frames.
- **A grid ends on two frames of silence.**
  Past a buffer's last frame the source carries on along the line through its last two;
  with the two frames it reads from the voice's last frame down to nothing, at most 0.00001 of full scale, and then nothing.
- **A body that goes round is drawn to the lap that comes again.**
  A voice decodes such a body through the block it ends on and then round from the block it goes back to, the two samples its filter reads carried over the jump, so a lap is the one before it only where it opens on the same two.
  `grid` draws such a body from its first frame to the later sample's and then, in place of the silence, the two frames of the lap it goes on with, which are the first two of the part that comes again, so a browser's line past the loop's end reads what the loop's start holds.
- **A context of another rate plays the same buffer.**
  A context asked for 44,100 Hz may stand at its device's rate all the same, and the source then reads the buffer by the two rates:
  at 48,000 Hz its frames lie within 0.00002 of full scale of the line along the grid, and the voice ends within a twentieth of a millisecond of the SPU's.

### The law, from a game's call to a voice

- **The law is told its game by the index.**
  `keyed` and `asked` take the index whole with the sound's id, and `keyedLone` and `keyedNote` with a program and a note, and read the game off the index's own `game`, which the emit writes and the loader holds to the game it was asked for, as it holds a bank's file to the index's game and to the bank it is asked for.
  So no argument tells the game beside the index, where the two could part, and an index that names no game the port knows is refused.
- **`keyed` is the law as the emit leaves it**:
  the game's mono player at one volume and the key-on beneath it, for a sound of the index in a bank, by the bank's file (`tones`, the tones the row's program and note key there), a voice a tone in the key-on's order, each with the pitch the SPU is handed, the tone's own and then the one an event's pitch changes it to, none leaving it as keyed, its two sides, its envelope words, its bit for the reverb and its priority.
  - Exoddus's player holds a volume from 1 and takes its row's own signed, and its key-on reads the note and a tone's volume, centre and shift signed and leaves the two sides unsquared;
    of those an index brings a port the hold and the sides alone, and the rest is ported as the model has it for a tone made up.
  - `keyed` takes for granted what the emit refuses of a row, a bank and a program and the words no call hands the law as the model has them, and nothing more:
    a pitch read off the pitch table is the word the index carries at its place (`around`), as the console reads what its executable holds there, and none where the index carries none, a place the game's code writes at as it runs, which only a pitch a record's field holds can read ([sound.md](sound.md) has the choice).
- `sounded` is what a browser plays of a voice, its grid's speed and each side's gain with the gain of the game's main volume multiplied in, 0x3FFF over 0x4000 for Oddysee and 0x3264 for Exoddus by the volume each index carries, so that a level set by ear on one game leaves the other at its own.
- **A voice keyed at a pitch of none is answered like any other**, at a pitch of 0 and, by `sounded`, a rate of 0.
  The console keys it:
  its counter never steps, so it stands on its body's first four samples, silence in every body of the discs, for as long as its envelope holds it, and it holds a voice of the 24 meanwhile.
  - A source at a rate of none stands on its buffer's first frame the same way, without ending, as Chromium 151, Firefox 153 and WebKit 26.5 play one where that frame is silence, as the first frame of every buffer the map and a press draw is, and that frame is the one the SPU draws of the four samples;
    in a press to refuse the voice or leave it out would give another tone its place.
    Firefox plays a first frame that is not silence as a slow drift away from it rather than the frame, where Chromium and WebKit hold any first frame.
  - The voice never ends by itself, so a press lets it go by its pool, and the live map, which keeps no pool for it to hold a place in, starts no source for it (`start` in `soundmix.js`):
    a Mudokon an edit gives a voice pitch far under its line's own speaks at such a pitch wherever the word it reads off the table shifts down to none.
  - Exoddus's signed centre comes to such a pitch for the waterfall's tone alone, which the emit refuses, and of the pairs of a row and a bank the emit takes of the two main tables, 1,323 of Oddysee's and 1,723 of Exoddus's, no tone is keyed at none or changed to it within its row's range, the lowest keyed being 0x80;
    a pitch a record's field holds reaches it.
    Of the sequences the emit carries, the two explosions key voices at none in every bank that carries them, three of their 48 in Oddysee and two in Exoddus, their notes reading a word of none before the pitch table.

### The allocator and its pool

- **The allocator is one function over a pool its caller keeps.**
  A caller keeps what it plays by a voice's place, and a tone given the place of a voice that was on takes it: what sounded there is the caller's to cut.
  A press keeps a pool of its own, its calls' rows and its sequences' notes keyed in it together as the console keys both in its one library of 24, and the music's is to be a pool of its own too;
  the live map keeps none ([below](#what-is-heard-and-the-voices-it-becomes)).

### What is not ported of the SPU and the law

- **Not ported**:
  - the two samples a key-on leaves the filter, a body being drawn once from a still filter, which no body of the discs can tell apart;
  - a row's block, program and note as Exoddus's player reads them signed, with the tones a note read so keys, the emit refusing of either game a row that has one past 127;
  - the call that sides a sound by the camera, whose own screen hears at full scale the plain call at the call's volume, as `voice_verify.py` holds each disc's own call to the model's (`effect_camera`), and its left and right of that screen the call at two sides at two thirds and two ninths of it (EXE 0x80038c00 and 0x80038c6c in Oddysee, 0x80045bc8 and 0x80045c74 in Exoddus), which the brain kit works out, for an asking and for a press, from the side a byte picks (`sidesFrom`);
  - what a player does where a tone finds no voice and the change of pitch of every voice still keyed with its row, for the same reason;
  - the library's hold on silent voices, which a pool takes at none as the model has it;
  - and a blank's hand-over to the SPU, with a side in fifteen bits in Exoddus's, no side made of an index and its banks passing 0x3FFF.

## The port of the reverb

[js/engine/reverb.js](../public/js/engine/reverb.js) is the viewer's port of the reverb's model ([sound.md](sound.md)) and of the library's law by which a level's depth is its output volume (`depth`), over what an index carries and nothing else:
the published network over its work area in the integers the SPU keeps (`network`), its turns at 44,100 Hz with the published taps' resampling in and out and the output volume (`unit`, a frame at a time, and `reverbed` over a run of frames), every read and write in the model's order and every choice of the model's taken as the model takes it.

It refuses what the model refuses, a vIIR of -0x8000 and a work area off the SPU's memory, takes for granted what the emit refuses of a preset, and imports nothing, so a worklet loads it alone (`MODULE`):
in a worklet's scope it is the network as a processor (`PROCESSOR`), which says through its port that it runs once made, of the voices a bus sends, which carry the main volume's gain, taken back over that gain and rounded, a unit off the SPU's own on some samples where a bus multiplies a voice's side in floats that the SPU cuts down, and its output handed back under it.

Run in a worklet with stereo noise sent to it at the deepest depth it takes 2.8% of a core in the suite's Chromium and 3.6 to 4.3% in Firefox and WebKit, where a convolver of the linear response takes 5.4 to 6.5% and a gain alone 1.2 to 2.8%;
in Chromium held to a desktop's efficiency cores, which run a fixed piece of JavaScript 4.6 times slower, it takes 3.9 to 4.9%, the convolver 10.2 to 10.3% and a gain alone 2.0 to 2.7%, and every form, a gain alone among them, falls behind its clock at times.

Not ported: the reverb off, which no level sounds under, and the linear network and its response, which the model keeps for what a convolution could take of it.

## The port of the sequencer

[js/engine/sequencer.js](../public/js/engine/sequencer.js) is the viewer's port of the library's sequencer ([sound.md](sound.md)), over a sequence's bytes as the emit serves them and nothing else.
It keeps of the model's record what its rules read, under the model's names, refuses what the model refuses in the model's words, by a thrown error, and imports nothing.
Not ported: what the voices do with a bend and a channel's change of volume, which the port answers as calls, the emit refusing a sequence that makes either.

## Who hears a sound

[js/engine/hearing.js](../public/js/engine/hearing.js) is the game's rule of who hears a sound:
`heardAs(shot, screen, listener)` answers what the listener's player is handed of an asking made on a screen, or nothing.
An effect's calls are tested as the game tests them, by the effect's word, the listener being the game's camera newly arrived, to which nothing left on another screen is alive.
What has walked onto its screen is:
a record is heard on the screen it is drawn on, so a creature whose beat carries it in from the next screen is heard there, the map's choice, as the console's camera hears one it built before it moved.
Every effect the map hears is heard whole on its object's own screen and nowhere else (`onItsScreen`), each for a reason of its own.

A statement made for an object at half scale says `half`, as a card's call does, and its asking carries it:
of a main table's call the pass asks the player for what the call asks then (`asked` in [js/engine/voice.js](../public/js/engine/voice.js)), and a class's call's sides, or its one volume, and its pitch are already what its routine hands the player, which the pass tells by the asking's effect, a row of a class's table.

An effect with no test in the table is heard nowhere, which `audible` says of it:
`tests/unit/hearing.test.js` holds every effect a brain or a cycle states to having one, and of the effects an index carries no other, so a sound carried for a card alone is heard nowhere on the map.

A record is heard wherever the bank its path plays through keys its sound, whatever its path's own code builds.
The 13 hint flies of Scrabania, Paramonia and Monsaic Lines and the four Bats of Stock Yards path 4 are records the console never builds, their path's factory for the type a bare return (the Bat's at E4.OVL 0x800bbca8, read on the disc), and the map draws and sounds them as it does the rest until [backlog item 108](../backlog/item-108-unbuilt-hint-flies.md) is decided.

What an edit places is heard by the same rule:
the emit keys a stated sound under a bank only where a path that plays through it builds what states it or the levels place it there (`places` in [sounds.py](../tools/oddmap/sounds.py)), so an object placed in a level whose code builds none of its kind is silent, and one placed where another path of its level builds it is heard on a path whose own overlay builds none of it too, or holds as a bare return the motion that makes the sound, as two of the Brewery's hold the Slig's sleep and Scrabania's the Mudokon's scrubs, where the console makes nothing.

## What a type's card offers of its sounds

[js/model/soundcards.js](../public/js/model/soundcards.js) is what a type's card offers of its sounds, beside the bank a path sounds through and the lasting silences (`bankOf` and `soundless`).

- **A card voices a sound in a bank among its type's own** (`cardSounds`).
  - A call that takes a pitch of a record's field, or one stepped, or not, less what the field holds, takes the field from the record the card is opened from where that record holds it, else the default the catalogue states, every call of the sound and of each other recording of it alike, and `cardSounds` answers whose voice it is (`voice`);
    `voiceOf` is what a record holds of the fields a list's sounds take a pitch from, which keys the list's keeping.
  - A note with no row keys in the bank its call names wherever it is made, which every level leaves open, so each of its places is voiced in that bank and heard through the bank the place sounds through, which the card names as the sound's `through` and its list's request carries, and its places hold one recording;
    `voices` keys a note in the bank its index record names and in no other.
    - The console hears the hum, the one note it keys so, through its place's reverb at a change through a movie within the place and at the end of a change into it;
      at a change of level its loader turns the reverb off, sets its depth to none and clears it while the new level's banks load (EXE 0x8004b3e4 in Oddysee and 0x800594b8 in Exoddus), so that the hum starts under the reverb of the level left and sounds dry through the load, where a card, which knows of no level a change comes from, hears it through its place's throughout.
- **A sound is voiced as the recording its bank holds, with a button for each other** (`also`).
  A take is apart where its level records the sound otherwise or tunes it otherwise, the same body at another centre or shift.
  A sound of several calls is one recording in two places where every call is.
  The hint fly's Monsaic Lines bank holds its hum trimmed and encoded again, one recording with the rest, and Oddysee's ticks, a tone's volume of 100 in the banks of Rupture Farms, its ender and the two of Scrabania and 127 in the rest, differ by their level alone, so a level's encoding again of the same take is never offered, the rule finding it one recording.
  - 41 of Oddysee's sounds are recorded or tuned apart, its lift's stop three ways, in Rupture Farms, in Scrabania and in Paramonia with Monsaic Lines, and its doves in the Paramonian Temple and Paramonia Escape apart from every other level among them, and 23 of Exoddus's, the Mudokons' choking, the electric walls' zap and the security doors' siren among them.

## What a pass computes

[js/chrome/soundmix.js](../public/js/chrome/soundmix.js) is everything a pass computes.

### The listener and the zoom's gain

- **The listener is the screen nearest the view's middle**, the screens judged as lying edge to edge at their own size, whatever pitch the layout stands at (`elect`), so the Gaps toggle elects no other:
  over every path of both games and from both pitches no flip of it does.
  The elected screen is the listener only while it shows in the view (`listener`, by the painter's `showing`), and what that costs with the gaps shown is in [viewer-geometry.md](viewer-geometry.md#objects-as-themselves-the-sprites).
- **The zoom is the effects' gain** (`zoomGain`): whole from the artwork's own size up, the zoom below it, and none under `SPRITE_ZOOM`.

### What is heard and the voices it becomes

- **Each asking is heard once** (`hear`).
  A pass asks `resolveSounds` of every stepped record with what stands beside it, and keeps, for the page's life, the tick of the newest asking it has passed of each record in the record's generation (`newMemo`), whether anything heard it or not.
  So a pass with no listener, no context or no file passes its askings over, and whatever comes later starts from what is asked from then on.
- **One Mine a screen is heard.**
  The game keeps a word for the Mine that sounds: a Mine asks only where the word is free or names it, and takes it.
  A camera with no past finds the word free and builds its screen's Mines together, so the first its list holds takes the word and the others never ask, on every camera of either game that holds a Mine ([viewer-geometry.md](viewer-geometry.md#objects-as-themselves-the-sprites) has the run).
  So of the Mines a paint stepped, `hear` passes over every one but the first the path lists on its own screen, whichever screen the listener stands on, a Mine on no screen being no screen's first.
  A Mine is passed over as an asking with no listener is: one that comes to be its screen's first, the Mine ahead of it hidden or taken away, is heard from what it asks from then on.
- **Every voice sounds in a place of its own.**
  The console keeps 24 voices, and a tone that finds none free takes the place of one that ranks no higher, or is refused.
  The live map keeps no such pool: a pass starts every voice it hears beside whatever else sounds, each under a place of its own, so no tone is refused and none cuts another.
  A full pool's choices are the console's scene's, and the map's is another:
  no music and no Abe take voices, every object of a screen starts at the same moment, and a flight the console makes once comes again, so on the map its cuts would be the map's own doing.
  A card's press keeps the console's pool (below).
- **A stop lets a kept voice fall under its release.**
  The console's stop keys off each voice of the mask it is handed by its place (EXE 0x8004baa8 in Oddysee and 0x80059b90 in Exoddus), and the SPU brings the voice down by its tone's release.
  `hear` passes each stop a brain makes once, as it does an asking, with a listener or none, and a pass lets fall, once, every voice it still holds that the stop's record keeps under the stop's name from an asking of a tick before the stop's.
  - An asking kept as spare a pass passes over while it holds a voice its record keeps under the name that has yet to be let fall, and makes where it holds none, the record's askings unheard until then, the voice let fall or played out.
    The rule is the map's own:
    the console makes such a call where the word it keeps the call's answer in is none, and a call its pool refuses is answered -1 (Exoddus's key-on, EXE 0x80075e70, read on the disc), which is not none, so the console calls again for no voice refused and its stop is then one of every voice ([sound.md](sound.md)), where the map calls wherever no voice of the call sounds and stops its own.
  - A release that does not bring the level down before the body ends leaves the voice sounding to its end, as the console does:
    Oddysee's air stream's takes eight parts off the level's 32,767 every three quarters of a second.
- **A voice that goes round sounds until it is let fall, and is let fall as its listener moves.**
  Such a voice is ended by its record's brain, which stops what it keeps, by its sequence's key-off, or by the pass:
  on the first tick it hears from a screen its listener has moved to, or from none, a pass lets fall by its release every voice that goes round that it holds, whatever started it.
  The rule is the map's own: a record is heard on its own screen alone, and a voice with no end would sound on over a screen that hears nothing more of its record.
  A kept voice whose body ends is left to its end as any other is:
  a falling item's air plays out, for under a second, after its listener has moved, as the console's does, its item living through a change of camera while it falls.
- **A sequence plays as the library plays one, two blanks a tick.**
  The console keeps one record of a sequence, whoever calls for it, and so does a pass, by the sequence's word, for as long as it keeps its voices.
  - The game's player of a sequence at its table's volume (EXE 0x8004bcac in Oddysee and 0x80059d84 in Exoddus, read on the discs) passes over a call for one still playing that does not ask to start it over, stops one that does by the library's stop, which keys off every voice the sequence keyed, holds the table's volume between 10 and 127, Oddysee's reading a half unsigned and Exoddus's a byte signed, hands it to the library as both of the sequence's volumes and plays it the times asked.
  - The game's player at two sides (EXE 0x8004bf84 in Oddysee and 0x8005a048 in Exoddus, read on the discs) stops a sequence still playing by the library's stop whatever it is asked, holds each side it is handed between 10 and 127, a half signed in either game, hands the two to the library as the sequence's volumes and plays it the times asked.
  - The game's stop of a sequence (EXE 0x8004c4c0 in Oddysee and 0x8005a548 in Exoddus, read on the discs) leaves one be that does not play by the library's test and stops another by the library's stop.
    A pass makes it of each sequence an object of its game states a stop of, on the first tick it hears from a screen its listener has moved to, or from none, where it hears no call of the sequence on that tick:
    an object that stops its sequence once it is out of the camera in view, with none of its kind in it, is out of it from then, and the rule is the map's, whose listener moves where the console's objects go on updating.
    - A stop stated as its object's destructor's it makes a tick later, of a sequence that played as its listener moved, ahead of that tick's calls and whatever the new screen calls for:
      an object that dies once it is out of the camera in view is destroyed after that update, each game's main loop taking the dead out after a frame's updates and its display (Oddysee's EXE 0x8004e058 and Exoddus's 0x80044ee4, read on the discs).
- **The effects are sent to their level's reverb.**
  Where its scene hands it a maker of a reverb's network (`scene.reverb`) and its path's level (`scene.lvl`), a pass sends the effects' bus to the reverb the path's bank is heard through (`reverbOf`, a press's too) at `REVERB_GAIN`, under a key of its game, bank and level, and asks nothing while that key stands.
  So a level's reverb rings on from path to path, and a path of another level lets it go for its own, Rupture Farms and its return, which share a bank, among them:
  the game's loader, which its change of level calls where the level's id changes and passes over where it does not, turns the reverb off and clears its work area ([ps1-reverb.md](ps1-reverb.md) has what of that was run on the discs and what read).
  A `quietPass` on a mixer lets the reverb go, so nothing rings on over a page that plays nothing, which is the map's own rule, the console having no such stop.
- **The map plays only what its grid can, under a rise where its attack rises or under its envelope where its level moves after an attack at its fastest.**
  A grid holds a body at one level from its first frame to its last, so the map plays a bank's file as `onGrid` leaves it, every row that keys a tone its grid cannot play keying nothing, which `sound.js` keeps of a file as it lands.
  A sound with a tone the grid cannot play in the path's bank is silent there as a row its file keys nothing of is, as a hand stone's transition, a bell's hammer and a flint are wherever they are keyed, the only rows of the two games' banks the map keys nothing of, its bodies never asked for, so none is said not to have loaded, and the pass beneath it stays the game's, keying whatever the file it is handed keys;
  a press plays the same sound whole (below).

### One pass, and the line a silence has

- **A silence the view does not explain has a line**, which the setting's row says.
  A page plays exactly where `silence` answers nothing.
  What it does not name is not said: a hidden category, the patrols off, a hidden tab, a path whose sprites have yet to stand, a listener out of view and a path on which nothing sounds.
  Edit mode stills nothing:
  an edit swaps the path's records and starts the scene over, and the pass that follows cuts every voice the records gone had sounding, by its record or by the scene's ticks having begun again, and plays the scene from its first tick.

## What a press plays

[js/chrome/press.js](../public/js/chrome/press.js) is what a press plays, the pass's voices of what it asks keyed on a pool of its own by the pass's count of the blanks.

- **What a press plays is the call** (`pressVoices`).
  - A voice keyed at a pitch of none plays nothing, as the console's stands on its body's silent first samples, and one too slow to fall silent within the minute a press follows a sequence through, by its envelope, its body's end at its pitch or its cut, from the press's start, plays nothing either, as a voice of Oddysee's explosion keyed at a pitch of 2 and one of Exoddus's hand stone's swell at 5 would sound on for minutes, nor one that never ends, of a body that goes round which neither its call nor a later tone's cut keys off, the map's choice where the console's sounds on until its voice is taken, so that every press ends within its minute.
  - A call whose effect the index does not carry in the bank voices nothing, though the bank's file, which keys its tones by program and note for every sound the bank carries, keys its row's through another's:
    what an index carries in a bank is what the port plays as the console does.
  - A press's voices play on a bus at `PREVIEW_GAIN`, 1 in `config.js`, a press at the level the map plays one call at at full strength:
    a press is one call, as a tick or a blip the map sounds alone is, where a swarm's hum stands some 4 dB over one call's.
    That level was set by ear against the game as remembered, a press against the map's own UXB tick and the map's hum ducking under a press.
- **What a press plays is its schedule on a pool of its own** (`pressVoices`, and `pressSequence` for a sequence with nothing else keyed):
  each call made at the blank of its frame, its row's tones keyed there in the place the pool gives each (`pool`, `allot`, `blank`) under the effects' kind and keyed off at its hold or its interval, or its sequence started there under a kind of its own, the order it is called in, the sequences already playing ticking at a blank ahead of the calls made at it, as the library's blank comes ahead of the game's frame.
  - A blank's key-ons and key-offs reach the SPU at the next blank, so the pool is told at a blank of the level of the voice its place held two blanks before, its envelope's after the frames since it started, none from its body's end:
    a voice is keyed off at the frames from its start to its key-off's blank, and a tone given the place of a voice still keyed there cuts it at its own start.
  - A note keyed off in the blank it was keyed in is never keyed on, the blank handing the SPU its key-off alone, and a press refuses one whose place a voice still sounding held, the SPU being handed the new voice's words and a key-off under that voice, which no model holds.

## The page's side: one pass a frame, the files and the row's line

[js/chrome/sound.js](../public/js/chrome/sound.js) is the page's side of it, wired by `initSound`.

- **One pass a frame**, on `frame-due`, behind the painter's own listener, so that `stepped`, the view and the path are one paint's.
  - `frame-due` follows every tick of a running clock but not every paint, and the paint that stops the clock is not followed by one, so the stop is answered from its own event:
    `clock-changed` with the clock stopped cuts the effects' voices and lets go of the records the last pass held, which covers the Objects toggle, the two motion settings, the world graph, a hidden tab and a path whose sprites have yet to stand.
    The setting switched off does the same.
    The event is said from inside a paint as well, and nothing here paints in answer.
  - A `soundPass` is handed the level in hand and, while the `reverb` setting is on and once the page's context holds the reverb's worklet, the maker of a reverb's network (`network`), so the map sounds dry until the worklet is in and through its level's reverb from the first pass after:
    `worklets` is asked as a pass first sounds, and where the worklet did not come the map sounds dry until a retry, below, as it does throughout in a context of another rate than the SPU's, where `network` makes none.
- **The files.**
  A loader that meets an index or a bank's file of a format it does not know refuses it, marking its game's sound outdated for the visit, and the page is silent under the row's line that the map has been updated rather than playing it wrong, as is a page whose device keeps an older index than its loader;
  the check guards a loader of an older page, not a module of an older graph that a newer loader hands what it takes;
  of those, a press's player of an older page beside this page's `preview.js`, which hands a voice's file where the voice is due, is told, and its press said as the map having been updated, and the catalogue's module of an older page, which keeps no hold, has a held sound fail as one that did not load.
  A file that fails, like a body whose bytes are no body or a sequence's that no library opens, is kept as failed, its path silent under its line, until a deliberate retry:
  the setting switched on again, or the connection coming back (`online`).
- **The row's line** (`#soundWhy`, static markup under the setting's label, as Edit objects' count is) is written while the setting is on:
  as the dialog opens (`settings-opened`), at every `settings-changed`, at a path's selection, as a file lands or fails and as the clock's switch is said.
  A toast raised from the dialog would lie under its scrim.

## A card's press as the page plays it

[js/chrome/preview.js](../public/js/chrome/preview.js) plays a type card's sound on a press, wired by `initPreview`; the card's list is the other side of it ([viewer-panels.md](viewer-panels.md)).

- **A press is the request.**
  It plays with the `sound` setting off and in an embed, a press being the visitor's own act where the setting and the embed's silence govern what the map sounds unasked.
  A release plays none.
- **What lets a press go**:
  a press of another sound, a stop, the card or its Sounds closing, the `reverb` setting switched off, which cuts the echo a press left ringing too, a hidden tab and `pagehide`, its voices cut over the cut's fade.
- **The files are the live map's.**
  The list asks for the index and the files of the banks it voices its sounds and their other recordings in (`offerBanks`) through the live map's loaders before it lists, so a press asks for bodies alone;
  a body's bytes come through `bytesFor`, shared with the passes, a press asking again for one that failed as a deliberate retry.
  The worker keeps the sound files a visit fetches while the map is kept on the device ([viewer-boot.md](viewer-boot.md)), so a visit offline plays what was fetched before.
  A press's buffers are its own and go with it, and of a body only its bytes stay for the visit.

## Sound as a browser plays it

[js/ui/audio.js](../public/js/ui/audio.js) is sound as a browser plays it, and knows nothing of the map; what it does with a press imports in bare Node, so `tests/unit/press.test.js` holds it.

### The graph: buses, voices, a send and the limiter

- A bus counts the voices it started, cut and saw end, each once though its source says twice that it has ended, as Chromium 151's now and then does of one stopped as it plays out.
- **The limiter is a clip at full scale**, a `WaveShaperNode` over the line from -1 to 1: it delays nothing, and under full scale it hands on what it is handed, to a float's rounding.
  A `DynamicsCompressorNode` at its defaults delays everything 264 frames and lifts a quiet signal 3.7 dB, which a level set by ear through one would hold.
- **A cut voice falls to nothing over five milliseconds** (`CUT`) and stops there, and one cut ahead of its start never sounds.
  Cut at the crest of a full-scale tone of 100 Hz, or at the hum's loudest frame, it leaves no step between two frames larger than the signal's own.
- **A bus's level is set at its first and eased to from then on**, by a time constant of ten milliseconds (`EASE`):
  a level halved at that tone's crest leaves no step larger than the tone's own, and stands within a hundredth of the change 50 ms on.
- **A voice starts as its pass runs**, with no lead: the engine does not say a tick's time.

### The page's context

- **The page's context is made at a visit's first click or key**, no browser letting a page sound before one.
  `armAudio`, which `initSound` calls, listens on the window, in the capture phase, for `pointerdown`, `pointerup`, `touchend`, `click` and `keydown`, which between them are a mouse's press, a finger's lift, a pan of the map that ends in no click, and a key.
  While sound is wanted and the context is not running, the first of them that carries the browser's leave to play (`navigator.userActivation.isActive`, where the browser has it) makes the context, once, asked for at 44,100 Hz, adds to it the worklets the page is armed with (`armAudio`'s `worklets`), the reverb's port alone and only while `REVERB_GAIN` is above none, and resumes it (`ready`);
  `worklets` answers whether they are in, an add that failed being made again at the next ask.
  - `ready` answers the page's mixer once the context runs, waiting on none of its worklets, or none where the browser plays no sound, so a handler that is to play at once awaits it, having called it ahead of anything else it awaits:
    a context made in a click reads running at once in Chromium alone, Firefox's and WebKit's reading suspended until the resume settles, and one at rest reads suspended just after a resume in all three.
  - A finger's touch-down and a press of Escape carry no leave, and a context resumed without it stays pending under a warning in the console.
  - The setting's own switch wakes it too, from its change handler, which runs inside the click or the key that flipped it.
  - The listeners stand ahead of every dialog's key trap, `initSound` being called before any is wired, so a key pressed in an open dialog wakes the sound as well.
  - `audio()` answers the page's mixer only while its context runs, so no pass starts a voice on a context at rest.
- **A hidden tab's context rests.**
  The clock's stop has cut the effects by then, and the player a press, and 20 ms on (`REST`), their fades done, the context is suspended;
  as the tab shows again it is resumed, where sound is still wanted.
  Nothing hides a page in the suite's browser, so the spec stubs `document.hidden` and dispatches `visibilitychange`.

### What of the models the page does not play

- **What the page does not play of what the models hold.**
  - The limit of 24 voices on the live map, where every voice sounds in a place of its own.
  - The envelope's first frames and its rest:
    a voice whose attack is at its fastest stands at the top from its first frame, where by the SPU's model the hum's rises over its first five frames and then stays a hair under full ([sound.md](sound.md)), and one whose level rests by the top stands at the top from its attack's end, a hair over the model's rest.
  - And the mix, which the SPU's published description does not describe, follows DuckStation's reading of the console's order (its SPU's mix of a sample, `src/core/spu.cpp` at its commit e83373430efc):
    the voices' sum and what the reverb gives held at sixteen bits and then given the main volume, so that on Exoddus's loudest presses the sum is held before the main volume's 2.1 dB come off it;
    Oddysee's main volume is full, and its sum held so is the sum held after it.
    The master then holds the buses' sum at full scale.

### A press's list and its player

- **The player takes them one at a time** (`pressPlayer`).
  `ready` is called ahead of any wait, while the gesture that made the request still stands, and the request goes on after its bodies' wait only while it is still the one in hand, so the latest press wins and one stopped or superseded while its body was coming plays nothing.
  - Its voices play on the preview bus at the level it is handed, each pinned to the context's clock a lead past the time read as its draws are done (`LEAD`, 25 ms, past an audio callback of a slow device and the loop that starts them, so that no callback falls among their starts), and as many of its body's frames after that as its start gives, the mixer's duck holding the other buses down from a press's first sound until no request is in hand, so one press taking another's place leaves the map's effects silent, and the browser's audio session stands at `playback` from the first request taken until none is left, so that a phone's silent switch leaves a press heard as it leaves a video's;
    a session that refuses to be set is let be.