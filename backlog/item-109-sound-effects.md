# 109. Sound effects on the live map

**Status:** open · the first two slices stand, heard beside the game at their permalinks with `SOUND_GAIN` at 1:
with the setting on, Oddysee's hint flies hum and both games' UXBs, Mines, LCD screens and motion detectors tick on the map, and a press against the map's own UXB tick and the map's hum ducking under a press confirmed by ear against the game as remembered, as [111](item-111-every-sound-on-demand.md) records;
and the first part of what follows them stands, what the console sounds with nobody playing of everything the brains and cycles already run, each object from the state its record places it in, on the frames read off both discs' code, through its level's reverb and with no pool of voices;

the second part has begun:
the kinds of object the map did not animate are drawn, each to the disc's own run and asking for nothing yet, and left are the neighbouring screens' sounds behind a hearing rule that carries where an asking is made, those kinds' sounds, which want nothing of that rule, and the moments that want brain work · **Effort:** large:
a creature's kind of motion or a kind of object a commit, as the first part went · **Where:** a disc machine for each sound's reading and emit, then the viewer

**Filed:** 2026-11-26, from a read of what a map with nobody playing would sound like and of how the PlayStation voices an effect, made with the read for the level's music ([22](item-022-level-path-music.md)).

## What and why

The live map ([94](item-094-live-map.md)) runs the brains and cycles on the engine's clock.
It is heard as the game is from one screen, quieter as the view zooms out, behind a setting that is off until asked for, and it sounds what the console sounds with nobody playing, every object taken from the state its record places it in.
Every sound of both games on demand, from a type's card, a library and search, is [111](item-111-every-sound-on-demand.md), which built first what the rest of the live map's sounds stand on, the voice whole, the class tables, the sequencer and the reverb.
The level's music is [22](item-022-level-path-music.md), on the same reader, decoder, voice law and mixer.

## Findings

Read off the pinned decomp, the three base discs and the shipped data; an address is the PlayStation's code.
Every figure in this item outside its Shipped sections is of those two days, but for how the catalogue divides and what the section on what it rests on takes from them, and a count of objects is of the objects as placed, not of those that sound at a fresh start;
the drills alone are counted running, the 92 of Exoddus's 181 that the map's own brain moves within 900 ticks of a fresh scene.

- An effect is a row, not a recording: an `SfxDefinition` names a program, a note, a volume and a pitch range, played on the bank its level loaded (`SFX_SfxDefinition_Play_4CA420`).
  Rows reach different tones in different banks (173 of Oddysee's 204, 111 of Exoddus's 255), some none: the hint fly in Scrabania Escape's, the drill in three of Exoddus's five ender banks.
  A body repeats across banks, and 13 of the effects' 107 distinct bodies are bodies the music's loops and calm pieces play too.
- Who is heard is an object's life and its call's test.
  A camera builds its own screen's objects alone;
  at a screen change the hint fly, security orb, drill and placed motion detector die, a falling item unless falling, an electric wall once `Map::GetDirection` has no answer for it, a Slig only with its path.
  A call plays untested, on the camera's screen alone (`Is_Point_In_Current_Camera`) or by `GetDirection`, which adds the four orthogonal neighbours at two thirds, a side's far channel at two ninths (`SFX_Play_46FC20`), or a creature class's fade.
- The PlayStation's voice arithmetic is not the decomp's PC code:
  pitch differs by over 1% for 1,727 of 4,421 resolved tones, and Oddysee squares a side's volume where Exoddus leaves an effect linear, so the hum sits 25 to 34 dB under a full voice.
  The main volume is 127 in Oddysee and 100 in Exoddus, set by both sound inits (0x8004b254, 0x80059328) and both resets (0x8004af44, 0x8005900c), where the decomp has 100 for both.
  A key-on builds no hardware address, but the library reaches the SPU through three words of the executable that hold its address, and hands a voice's registers over only at the vertical blank, from words it keeps in RAM:
  `r3000.py` runs one whole with those words turned to a page of its RAM.
- Oddysee's library is set up for 24 voices (0x80075670), which effects and music share through one allocator (0x8007bc74):
  the first voice that is off and silent;
  else, among the voices whose priority is no higher than the new tone's, the lowest priority, then the lowest envelope level, then the oldest;
  none where every voice ranks higher.
- The reverb's preset is data:
  type 4 on both discs (0x8007a51c and 0x80074c6c, each handing the mode to the routine that indexes a preset table by 68 bytes a row) selects row 4 of the table both executables hold (0x800a1ab8, 0x8009f708), word for word the published "studio large".
  A level's record names the depth (16 or 23 in Oddysee; 16, 24 or 32 in Exoddus) and a tone's mode bit sends its voice there.
- The map steps every brain of the path in every paint (`paintSprites`) and replays them (`brainAt`); nothing announces a stopped clock (`syncMotion`) or a scene started over.
  Only the hint fly's sounds, the debris bounce's rolls and the two rolls a well's leaf is made with, for its sound, are the console's:
  every other number of a call is the PC build's, and some dozen calls' rolls go unspent, as the leaf's two do.
- **How the catalogue divides.**
  The cards of both games name 1,112 sounds as the first part leaves them, each classed by a reading:
  the decomp read for a group of types at a time, and every class read again against the decomp, the discs' code and the map's brains.
  A class is a reading all the same:
  three sounds classed as waiting on an action sound with nobody playing, Exoddus's electric wall as something comes near in the background and its Slig's reload and cocking.

  | Class | Sounds |
  |---|---|
  | On the map | 161 |
  | Made only as Abe or another object acts | 754 |
  | Of an object only an action makes: the Elum, bullets, grenades, rocks, the Shrykull and the pause menu | 104 |
  | Made with nobody playing and not on the map | 93 |

- **What those 93 want.**

  | What it wants | Sounds | Of what |
  |---|---|---|
  | A statement alone, for a kind the map has drawn since | 36, of 19 kinds | the orbs and claws, Oddysee's fires, gas, Z balls, honey sack, bees and death clock, the alarms, the boom machines, the sacks and the bone bag, the slap locks, the web lines, the tortured, sling, lift and ring Mudokons |
  | A verdict first | 7 | Abe's and the menus' |
  | A loop raised for the screen beside | 30 | each game's Sligs (6) and Paramites (3), Oddysee's Slogs (6) and meat saws (3), Exoddus's Fleeches (3) |
  | Work on a brain the map runs | 9 | Exoddus's crawling Slig awake (5) and the Glukkon that appears in a flash, Oddysee's Slig running and landing and its Scrab falling to its death |
  | Nothing, for it plays nothing | 11 | the four rumbles of Exoddus's falling item, whose tone no bank it stands in keys, and its Slogs' panting and their six loops from the screen beside, whose sequences no file holds |
- **What the kinds drawn want to be sounded.**
  Each was built by its path's own factory and run on the base discs beside the map's, and the calls it made are these, by the update counted from the one that follows its screen's load.
  The gas asks for nothing until a clock has run out, where the map starts the clock over, so its two stay off the map.
  The rocks of a hoist and Exoddus's train doors ask for nothing.

  | Kind | Placed | Its call | The updates it falls on |
  |---|---|---|---|
  | Security orbs, and Exoddus's two claws | 24 in Oddysee, 216 in Exoddus | `SecurityOrb` at 55 and a pitch of 700, in the background at 35 and 720, Exoddus's there at half scale | each that finds its animation on the third, seventh or eleventh frame: 10 to 13, 26 to 29 and on by sixteen |
  | Oddysee's claws | 26 | `SecurityOrb` at 55 and -300 | each twentieth |
  | Oddysee's fires | 9 of its 57 background animations | `LoudFire` at its row's own, kept, and stopped as the fire ends | the first alone |
  | Boom machines | 16 and 3 | `RedTick` at 25 and -1200 | the two in ten that find its button lit: 8 and 9, 18 and 19 and on |
  | Rock sacks, meat sacks and bone bags | 19 and 24 | `SackWobble` at 24, its pitch rolled from -2400 to -2200 | each that finds it on its third frame rolls a byte, under 40 sounding, once a stay on that frame |
  | Oddysee's swinging balls | 6 | start position 0: `ZBall` at 50 and -800, then `SackWobble` at 40 and -3200; 1: `ZBall` at 50 and -400; 2: none | 15 and 16, 21 and 22, 43 and 44, 49 and 50 and on; 1 and 2, 27 and 28, 55 and 56 and on |
  | Oddysee's bees, about a sack or a nest or from the hole | 7 | `Bees1` or `Bees2`, rolled, at a volume rolled 16 to 22 | twice an update a swarm, each where a roll of 0 to 100 is under 40 |
  | Its honey drips | 2 sacks | `HoneyDrip` at its row's own | 106 and each ninety-first after, which finds the drip on its eighth frame; F2 P2's too, whose drips no screen shows |
  | Its ring Mudokons | 9 of 11 | the Mudokon's hello, its voice 3 at 300 | 61 |
  | Its lift Mudokon | 1 | a footstep on the walk's sixth frame and its fifteenth, then the hello | 130 and 139, then 207 |
  | Its sling Mudokons | 4 | `MenuNavigation` at 45 and 400, then a word a digit of its codes: `WHISTLE2` for a 1, `WHISTLE1` for a 2, its voice 7 for a 3 and 8 for a 4, at 300, and nothing for another; one that asks for the code, as none placed does, `PossessEffect` at -600 and its voice 9 | 12, then 80 and each fortieth after; 1 and 48 for one that asks |
  | Its death clocks | 5 of 6 run | `RedTick` at 55 and -1000, and `Alarm` at its row's own from the alarm it makes | 31 and each thirtieth after; 2, 6, 42, 46 and on by forty |
  | Exoddus's gas countdowns | 20, none running until an edit starts one | the death clock's two | 2 and each thirtieth after until it is out; 2, 6, 42, 46 and on by forty |
  | Its meters | 13, none that asks but one of an edit's fewer bars than none | `RedTick` at 55 and -1000, from the mine's alarm it sets off | 30 and each thirtieth after until it is out |
  | Exoddus's alarms | 2 of 11 | `SecurityDoorDeny` at its row's own | 1, 5, 41, 45 and on by forty, the second of a screen on 1 alone |
  | Its web lines | 25 | `WebDrop1` or `WebDrop2`, rolled, at a volume rolled 40 to 80 | each that starts the flare again from its top |
  | Its slap locks | 53 of 59 | `SpiritLockShake` at its row's own | each that starts a shake; the ring of one that gives invisibility is silent |
  | Its tortured Mudokons | 10 | `ElectricZap` at 70 with each shock, one time in two beside a cry, voice 9 or 16 at 127, and voice 22 at 100 one time in nine as its body is found on its last frame, each pitched within 100 over one its constructor rolls from 800 to 1000 | by its own rolls, a shock every 34 updates or so |

- **Who hears those.**
  None of these calls is made by the camera, and none sides or fades, the voices and the footsteps among them, and every one of their makers ends with the screen that builds it, its own slot for a change of screen or its update run on the discs for it, but for these:
  an alarm once it goes, Exoddus's and the death clock's, which sounds over its whole path, and a hole's swarm and a falling honey drip for as long as they last.
  The map, whose listener has newly arrived, hears each on its own screen, as it hears the kinds it has.
  So these sounds want nothing of the hearing rule below, and can be stated before it or after.
  - The bees' buzz and the alarm's call are on cards of their own, `bee swarm` and `alarm`, since an object the records name makes each of those.
  - The rolls are to come off the dice a brain sounds on, apart from those that move it, as the brains that sound already have them.
- **The next screens' loops.**
  As a change of screen ends, and after a pause, by the decomp, each game stops every loop it started for a screen beside and starts them anew:
  for the screens to the left, to the right, above and below in turn, each record there neither built nor spent starts its kind's sequence, unless that kind already plays for that side, above and below being one side.
  Oddysee asks first whether a camera stands there, and walks every camera's list for a record whose top-left lies in that screen's rect, the rect's edges among it (EXE 0x8003e114 and 0x8003defc);
  Exoddus takes the list of that cell, whether a camera stands there or not (EXE 0x8005b254 and 0x8005d0c8).

  What starts them (0x8004cd1c and 0x8005ad8c) knows a Slig on patrol or asleep, a Slog awake or asleep, a Paramite, a Scrab, which has no sequence, Oddysee's meat saw, and Exoddus's Fleech asleep or hanging (its record's halves at +20 and +32).

  The scans and the starts are read on the discs, where Oddysee's left has a table of its own and not the right's, a slip of its decomp's.
  By where the records stand, demo paths apart, 238 of Oddysee's 603 screens would hear such a loop, 315 loops in all, and 291 of Exoddus's 999, 356 in all, which no run of the scans has held.
  Unread on the discs is the sleeping Slig built off its camera's window, which by the decomp dies at its first update and starts its loop as it goes.
- **The flying Slig's motions** chain by one table (BA.OVL 0x800d2314, under the update at 0x800a94bc and the move at 0x800af7a0), read on the disc:
  - going down (0x800ae3e8) it turns about only where it is pushed sideways away from its facing, and once no longer pushed down it levels out where pushed sideways and else ends its descent;
    that turn (0x800ae77c) flips it at its last frame and goes on by the same tests;
  - going up (0x800ae924, with its turn at 0x800aed04) mirrors it;
  - its turn at rest (0x800ae140), where pushed sideways, flips it at its fifth frame and goes on down, up, or level, level by a quick turn where it then faces away from the push, and else as it had faced by `M_TurnToHorizontalMovement`, an animation the sheets carry ahead of it;
    where not pushed it flips at its last frame and starts down, starts up or rests.

## The work, in slices

Held across them all:

- **The listener is the game's camera, newly arrived**, on the screen nearest the view's middle, judged edge to edge so the Gaps toggle elects no other, and only while that screen shows in the view (`showing`).
  A sound belongs to the screen the painter clips its object to, a creature's that has walked in from the next screen among them;
  the listener hears its own screen's and no other's, what the console plays of a neighbour's at two thirds and to its side being the second part's.
  An untested call, which the game plays anywhere on the path, is bound to its screen.
- **The zoom is the effects' gain**: 1 from the artwork's own size up, the zoom below it, nothing under `SPRITE_ZOOM`, the zoom below which a path waits to fetch its sprites.
  It rides the effects' bus, under the one master both buses share, which stands at `SOUND_GAIN` in `config.js`.
- **What is not drawn is not heard**: a hidden category, patrols off, a stopped clock, the graph, which cut the effects alone while the music plays on.
  The effects are silent too on a release and in an embed, which is someone else's page (Settings is reachable there), where a press on a type's card plays all the same, being the visitor's own request.
  Where nothing can sound the setting's row says why, a line under it as Edit objects carries its count; a toast raised from the dialog would lie under its scrim.
- **A one-shot is an event, a held sound a state.**
  A brain stamps a one-shot with its tick beside `fx` and drops it three ticks on, so a late frame plays no burst;
  what the game keys once and holds stands on the state, for a listener, a body or a first click that comes late.
  A brainless record answers from the tick, which is to be the console's count of its updates: a cycle found off that count is put right first, in a commit of its own.
  Never a callback.
- **A sound's rolls are on dice of their own.**
  A brain that is drawn doing what it rolls for reads its dice at a cursor kept for its sounds (`voiced` in `patrolkit.js`), which starts where its own does, so a sound stated moves no walk and draws as before (`npm run pixels`).
  The hint fly's hum rolls as its model does, on the brain's own, and a brainless record that rolls walks a seeded cursor, as `lightLevel` does.
- **The bar**:
  the first slice runs the disc's code beside its model, and holds what the SPU makes of a body and a pitch, which no disc has, to captures of a console's voice;
  later ones read each call's effect, volume, pitch and dice off the disc by a census of the players' callers (`tools/sound_calls.py`), a test holding every sound the shipped data gives to its table.
  When a call fires the second slice took from runs of its four objects' updates on the discs;
  what follows it takes it from a reading of the object's routines on both discs, whole, each named by its address where the docs state the moment, and from a run only where a model of the routine stands in the tree.
  The docs say of each such claim how it is known:
  a walk no run has held beside the console's is the stepper's, a start the console reads off memory nothing set is the map's choice, and a reading of the decomp alone is said to be that.
- **Docs**:
  every slice moves `docs/sound.md` and `docs/viewer-sound.md`, as the music's do, `docs/viewer.md`, `docs/viewer-motion.md` and the changelog, `testing.md` with a spec or a test file, CLAUDE.md with a module, `ps1-code.md` and `format-gotchas.md` with a disc read;
  the first also `builder.md`, `decomp.md`, `viewer-boot.md` and the rights wording of the README, `LICENSE` and About, which names sound once, for effects and music alike, and moves again in the commit of [111](item-111-every-sound-on-demand.md) that first ships a body only a card plays.
  None needs art or a map rebuild.

**1. The hint flies hum**:
the whole chain on the one sound held to the console, one tone and two bodies, 4.5 KB, built to carry the music as well, so it may land as two series, the tools (reader, emit, model, verify) and then the viewer.
The console builds and sounds 14 of the 28 swarms; [108](item-108-unbuilt-hint-flies.md)'s 13 hum while the map draws them.

- *Tools.*
  `tools/oddmap/sound.py` reads a level's VH and VB and finds the effect tables on the disc by their rows as the decomp has them, cached under `tools/data`.
  `build_map.py --emit-sound` writes `sounds_ao.json` (an effect's row;
  its tones by bank, each the bank's whole 32-byte record with its body's name:
  volume, pan, centre and shift, key range, priority, mode with its reverb bit, the two envelope words, the two bend ranges;
  a path's bank with its level's reverb depth;
  the game's main volume) and a file a body, `sounds/ao/<hash>.vb`, the disc's ADPCM named for its bytes, removing from the folder what no sidecar or committed overlay names;
  `tools/data/sound_effects.json`, curated, names what ships.

  `tools/oddmap/voice.py` models the players and the key-on beneath them, the tones a row keys, the voice each is given, its pitch, sides, envelope words and body, and `tools/voice_verify.py` runs the disc's own beside it;
  `tools/oddmap/spu.py` models the SPU's decode of a body and its interpolator, and `tools/spu_verify.py` holds it to a console's captures;
  and `tools/voice_trace.py` prints the two models' runs over the sidecar and the bodies, which the port is held to ([docs/ps1-code.md](../docs/ps1-code.md)).
- *Engine*, bare Node.
  `hintfly.js` carries a fly's pitch, step and reset, no dice moving.
  `resolveSounds` in `motion.js`, beside `resolveEffects`, answers a record's one-shots, what it holds and the generation its ticks count in, the scene's or the patrols'.
  `engine/spu.js` decodes a body and gives a tone's rate and sides, the game's main volume multiplied in, so that one `SOUND_GAIN` set on Oddysee leaves Exoddus at its own level (`ui/audio.js` can read neither `config.js` nor a sidecar);
  `engine/hearing.js` is the game's rule.
  An effect goes by its word (`"HintFly"`), never its number.
- *Viewer.*
  `paintSprites` leaves the records a live paint stepped beside `movedBy`; `syncMotion` announces the clock it decides.
  `chrome/soundmix.js`, pure and in `PURE_FILES`, elects the listener and turns what is heard into voices.
  `chrome/sound.js` (`initSound` after `initRender`) makes one pass on `frame-due`, the stepped records read and the listener elected, whenever `sound` or `music` is on, starts effect voices only under `sound` and, once the moods land, keeps the requests the listener hears for `chrome/music.js`;
  it cuts a record whose generation moved and the effects' voices as the clock stops, and asks through `data.js` for the bodies its path's rows name, a failure kept until a deliberate retry.

  `ui/audio.js` is the context and its limiter, made at a visit's first click or key:
  a master, handed its level by the module that asks for a bus, over the effects' bus, whose dry and wet inputs sit behind the bus's gain, which takes the zoom (the wet joins the dry until the reverb lands);
  the music's bus joins beside it.
  It counts its voices by bus for the tests, and suspends the context while the tab is hidden, resuming it on return.

  The setting `sound`, off, is one `bind` and a row under a Sound heading of its own, where `music` joins it.
- *Tests.*
  Unit:
  `hintfly.test.js` holds each run's sounds to the trace (`PortLiterals`), `spu.test.js` a shipped body's decode and `spu-law.test.js` the model's rates and sides, `soundmix.test.js` the listener, the gain and the cuts, both to the trace's runs where they hold a number of the models' (`PortLiterals`), `sounds.test.js` the sidecar and the folder, held to exactly the bodies the sidecars and committed overlays name and each file's bytes to its name;
  the builder's suite holds the reader, the models and the trace.
  Browser only:
  no sound file asked for with `sound` off (the map not kept on the device) or in an embed;
  a voice started after a click;
  the effects' count empty once the Objects toggle stops the clock;
  a hidden tab leaves the context suspended and a return resumes it.

**2. What ticks**: the UXBs (85), Mines (385), LCD screens (109) and motion detectors (32), one-shots with no dice.
Needs Exoddus's emit, its linear law in `spu.js` checked on its disc, the census, and a path's bank: its ender's where the path carries a `section`, else the base's.
The emit needs to be told who asks: banks key the four with nothing near to ask for them, so a tone ships for a bank only where the map places an object the curated file has ask for its effect.

`resolveSounds` reads cycles off the tick, a Mine's body on one of its own, which asks on four updates running of every eight and not once a loop;
`soundmix.js` lets one Mine a screen tick, the first its camera builds, both games' rule for a camera with no past, and keeps the effects a pool of 24 voices under the console's allocator, one function in `spu.js` that the music's own pool of 24 uses too, its test of the envelope's level telling no voice from another until [111](item-111-every-sound-on-demand.md) brings the envelope.
Unit: `motion.test.js`, `soundmix.test.js`.

An LCD screen's tick is no cycle of the tick's:
its brain asks for it where the console's update does, as the place its message is cut at by the panel's right edge moves onto anything but a space, in Exoddus at every other such move, held to a model run beside both discs' code (`lcd.test.js`).

**What follows** the two slices on the live map is the rest of what the console sounds with nobody playing, and nothing that waits on a switch or on Abe:
the bird portal's opening, which follows a chant, Exoddus's gas and waterfall, which stand on switches, and its mine car, which is Abe's, among what does.
Its first part is in, as the Shipped section has it: every moment of a creature or an object the brains and cycles already run, one shot, kept or played as a sequence.
The second part is planned here and sized once the first stands.
What the site serves is [111](item-111-every-sound-on-demand.md)'s rule, as Decided has it.

- **The kinds of object the map did not animate** are drawn with what moves them on the console, as the Shipped section has it, and state no sound yet.
- **Hearing the next screens** comes ahead of the sounds that stand on it, which are those of the creatures and the electric walls, the meat saws and the drills, and of none of the kinds drawn since:
  an asking carries where it is made and hearing is keyed by its statement, so that a call by `GetDirection` is heard from a screen beside its own at two thirds and to its side, a class's routine fades its creature, and the loops the game raises for a neighbouring screen's creatures (`Start_Sounds_for_TLV`) play, a loop passing over a kind whose record stands on the screen in view, since the map runs those and hears them where they are drawn.
  The electric walls (135) and Oddysee's meat saws (19) are heard so from a neighbour on the console.
- **The moments that want brain work first**, a port of the motion and then its sound:
  a crawling Slig awake, a Slig or a Scrab that falls where its floor ends, Oddysee's Slig at a run, the Glukkon that appears in a flash and the flying Slig's motions as the console chains them.
- **What the map leaves out that an edit reaches**, or in the last case a placed object, each ported as the work comes to it:
  - a Fleech that falls over 300 units, 150 at half scale, dies by the decomp and lands on the map:
    its death wants its motion (`Fleech_DeathByFalling`, on the sheet), its blood, its brain's end, its two cries (census `d72142afa115@128` and `@140`) with their twins at half scale, and an emit;
  - a Paramite waiting on its web or hidden drops once its switch reads on and its delay is out, by the decomp, and has no brain on the map:
    it wants the web, the drop, the landing and its patrol, with their sounds, none of the 20 so placed in Oddysee and the 36 in Exoddus standing on the always-on switch;
  - a Scrab whose walk enters a DeathDrop yells and dies (SV.OVL 0x800cc1a0, read on the disc, and Oddysee's by the decomp) and walks on on the map;
  - an electric wall buzzes for any living object within fifty units of it (E2.OVL 0x800a7814 and B2.OVL 0x800a3168, read on the discs), and on the map for none it draws nothing of, an open slam door, a Glukkon waiting on its switch, a bomb hidden until its alarm and a Paramite hidden until it drops:
    each wants a body with no art, its rect while unseen still to be read;
  - an object looks for a bound, a stopper or a slam door in the list of the camera at the point it asks about, and on the map over the whole path (`tlvAt`);
  - Mudanchee Vault's path 6's Slurg spawner, the one spawner on the always-on switch, builds a Slurg every 200 updates until it has built five, by the decomp, and none on the map.
- **The console's test of a frame**, which one routine makes for every animated object:
  a frame is drawn only where the rect its animation gives it meets the window of the camera in view (`tools/oddmap/render.py`, run on the discs).
  The map makes it for a falling item, a well's leaves and every kind a rule hands the camera that builds it, which the kinds drawn since are, and for nothing else:
  at a fresh start 13 of Exoddus's Paramites show one row of their art and four of its drills seven at the top of a screen where the console draws nothing, and nothing of Oddysee's does.
  A drill ends with its screen and can be handed it; a creature that outlives its own wants the test by the screen it is drawn in.
- **The sounds of the kinds drawn**, each stated once, on the updates the findings list:
  what hums, the security orbs and the claws, whose tone is the moving bomb's and whose keeping the kit already has, and Oddysee's nine fires;
  then the rest of that table, a kind a commit, none waiting for the next screens.
- **What one object does to another** with nobody playing, an electric wall's zap and a Scrab's fight among it, waits on the objects answering each other ([113](item-113-objects-answer-each-other.md)).
- **Whole walks run on the discs**, a class at a time:
  its constructor, its bound scan and its update in `r3000.py` beside the brain, a check in the tree with a trace, so that the tick a creature's frame falls on is held and not the frame alone.
- **The readings' models and the survey of the catalogue**, which classed every entry by whether it sounds with nobody playing, come into the tree as traces whose `--fixture` writes the runs a test holds, as the ports' runs are kept ([112](item-112-port-runs-as-fixtures.md)).
  Of the survey's classes the tree has those of the types with no sound on the map (`UNSOUNDED` in `tests/unit/soundcards-census.test.js`).
- **The music's moods** ([22](item-022-level-path-music.md)) read a class's calls to `MusicController::PlayMusic` beside its sound calls (the type, the call's test and the requests for none), and a brain stamps the request by a word, as it stamps a sound, a type's number meaning different things in the two games (the Slog's is 7 in Oddysee and 5 in Exoddus).
  No census reads them yet, the creatures' sounds having come ahead of the music.
- **A pass's budget**:
  under a millisecond a frame on the busiest Exoddus path with the CPU slowed four times, which the pass meets on average, 0.39 to 0.61 ms on Necrum Mines' fourth path in headless Chromium 151, its 95th percentile 0.9 to 1.1 ms, and the cost measured on a phone, the effects' voices alone and beside the music's.
- **What it shares** with [97](item-097-draw-the-shipped-ahead-sprites.md), which draws what the sheets carry ahead of their brains, and with [110](item-110-switches-come-alive.md), whose switches are to bring their own sounds, is settled as it is planned.
- **Offline and releases**:
  the sound files are kept offline since the fourth milestone of [111](item-111-every-sound-on-demand.md);
  a release in hand is silent, the music too, a release's sound being [117](item-117-a-releases-own-sound.md).

## Shipped

**The reader** (`tools/oddmap/sound.py`), the first of the first slice's tools.
It reads a bank as the PlayStation's library opens one, the header, the 128 programs, the sixteen tones of each program that has any and the bodies by the number a tone names one by, with every field of every record kept;
each level's record off the executable, by level id, the bank the level loads, its sequence file and its reverb depth;
and a table of effects as a disc holds it, found by the rows the decomp has for it, which `tools/data/effects_{ao,ae}.json` cache as the other decomp caches are kept, with an effect going by its word.
`tools/tests/test_sound.py` holds each over bytes written by hand, and [docs/sound.md](../docs/sound.md), [docs/format-gotchas.md](../docs/format-gotchas.md) and [docs/decomp.md](../docs/decomp.md) hold what the code does not say of itself.

Read through it off the three base discs, a tone taken as keyed where it is among its program's first slots, as many as the program counts tones, and its key range holds the row's note, which is how both libraries pick a program's tones (0x8007d51c in Oddysee, 0x80077d9c in Exoddus):

- 13 banks in Oddysee and 16 in Exoddus, `MONK` one of each, with 5,136,736 and 6,755,088 bytes of bodies.
  The banks the levels load have 13 to 57 programs with tones, 51 to 225 tones with a body and 45 to 179 bodies: 551, 2,000 and 1,457 over Oddysee's twelve, 420, 2,845 and 2,222 over Exoddus's fifteen.
  Every bank's own volume is 127 and its pan 64, as is every program's that has tones, and a tone's mode is 0 or 4.
- 14 level records in Oddysee and 16 in Exoddus, each naming the bank, the sequence file and the reverb depth the decomp has for it.
- 113 rows in Oddysee's main table, the decomp's byte for byte, and 122 in Exoddus's, one of them other than the decomp's: `SligShoot` is on program 2, where the decomp has 39.
  Of Oddysee's rows 12 key a tone in none of the twelve banks its levels load, 92 in some and 9 in every one; of Exoddus's, 9, 92 and 21 over its fifteen.
- The hint fly's row, program 27 and note 60, keys one tone, its program's only one, in eight of Oddysee's banks, and none in `D2ENDER`, `F2ENDER`, `RFENDER`, `OPTSNDFX` or `MONK`, where program 27 has no tones.
  The tone's body is one of 2,272 bytes in six of the eight and one of 2,240 in `D2SNDFX` and `MLSNDFX`, and its record is the same in all eight but for the body's number and, in `D1SNDFX`, the second envelope word, 0xDFE3 where the others have 0xDFE0.

Where the sketch was wrong:

- A table cannot be found by every one of its rows as the decomp has them, Exoddus's differing in one.
  It is found at the one place where more than half of them lie, and what is read there is the disc's.
- An effect's word is not always one row's: `Empty` is the word of 13 Oddysee rows and 7 Exoddus ones and `PossessEffect` of 2 and 3, so a word several rows go by is refused.
- A level's id is its record's place in the executable's array, which a reader can count only from the first record it finds, so each record is held to the name the game numbers its place by.
- Exoddus's test level has a record on the disc, which the decomp fills with the Mines' bank and a sequence file of its own: it points at no bank and names an empty file.
- The library does not find a program's tones by the program each tone names.
  Its open, the same routine in both executables, numbers each program by how many before it have tones, and that number is the block a key-on reads;
  on the discs every tone's own name for its program agrees with it.

**The voice's model and its check** (`tools/oddmap/voice.py`, `tools/oddmap/voicecode.py`, `tools/voice_verify.py`), the second of the first slice's tools, for Oddysee.
The model answers what a call for an effect keys:
the game's calls and its two players over a row, their clamps, their roll and the change of pitch it brings, and beneath them the library's key-on, the tones a note keys, the voice the allocator gives each, its pitch, its two sides, its envelope words, its body and its bit for the reverb, then what a vertical blank hands the SPU and which voices it lets go;
four words of the machine that the law reads and no call hands it are the model's state, the library's mono word, its damper and its hold on silent voices and the game's word for a varied pitch.

The check finds the players and the library's routines in the executable by their shape, from the table of effects down, and runs them in `r3000.py` beside the model, comparing every word the model keeps of every voice after every call and what the SPU is handed after every blank.

`tools/tests/test_voice.py` holds the model to rows and voices worked by hand and `tools/tests/test_voice_verify.py` the finder to a synthetic executable, and [docs/sound.md](../docs/sound.md), [docs/ps1-code.md](../docs/ps1-code.md) and [docs/format-gotchas.md](../docs/format-gotchas.md) hold the law, the check and where the decomp's voice is the PC build's.

Run on Oddysee's disc:

- The disc's code and the model agree on every word over the twelve banks the levels load and a thirteenth made up by hand:
  293,238 calls and 100,664 blanks, 158,541 voices keyed, in 800 million instructions.
  The runs reach 1,985 of the 2,090 instructions of the 19 routines the model stands for; the rest are traps and dead jumps, a sequence's note, the key-off and the noise.
  Of 273 single changes to the model the check fails on 271, and the two it passes cannot show.
- Of the 1,356 pairs of a row and a bank, 688 key nothing, 9 are answered with none, the row's program lying past the bank's last, 569 key one tone, 54 two, 13 three, 14 four and 9 six.
  No side of any of them passes 0x3FFF, the fullest a side can be, so none comes to a negative volume or a sweep.
  32 rows roll their pitch, 18 hold one and 63 have none; `Eating1` and `Eating2` alone roll over a span of 256 or more.
- The hint fly's row keys its one tone at a pitch of 0x400, which is 11,025 samples a second by the SPU's published description, and 32 pitches from 0x3C6 to 0x438 over the row's own range, 10,400 to 11,628 a second;
  over pitches from -260 to 260, 66 from 0x38C to 0x47D.
  Its two sides are alike: at the volumes 18 to 30, 0x149, 0x16E, 0x196, 0x1BF, 0x1EB, 0x219, 0x249, 0x27A, 0x2AE, 0x2E4, 0x31C, 0x356 and 0x392 of 0x3FFF, and at the row's own 50, 0x9EB.
  Its voice is sent to the reverb.
- The game's start hands the library a main volume of 127 a side, set in the SPU's main volume as 0x3FFF.
  No key-on reads it: the check sets it anew for every row and no voice's word moves.

Where the sketch was wrong:

- The check prints no runs for a port.
  Those are a trace's, as the other ports have theirs, and come with the port.
- The model is more than the tone choice, pitch and sides:
  an effect passes through a player, which clamps, rolls and re-pitches, and a tone's voice is the allocator's to give, so both are modelled, with the blank that hands the words over.
- A player rolls its pitch where the row keys nothing, so a sound's roll is spent whatever the bank holds.
- A changed pitch moves a voice in sixteenths of a semitone: the 255 pitches of the hint fly's range come to 32.
- The law reads four words that no call hands it.
  Where the library's mono word is one both sides of a voice are the larger of the two, its damper is added to a voice's second envelope word, where the byte it keeps as its hold on silent voices is not none a blank lets no voice go, and where the game's word for a varied pitch is none a player neither rolls nor changes and answers nothing.
  The model holds each as the voices' set-up leaves it, and the check sets each by hand.
- A call answered with none, a tone having found no voice, has the player change the pitch of all 24 voices, and so of every voice still keyed with the row's bank, program and note from an earlier call.
- The engine's roll over a span of 256 or more is not the decomp's: it takes two bytes of the dice as one signed number and keeps its remainder's sign, landing as far under its low end as above it.
  `randomRange` in patrolkit.js rolls such a span as the decomp does; the cursor ends alike and the number does not.
- A pitch read off either end of the pitch table reads what the executable holds there, so the model is handed those halves with the dice.
  At its own pitch one row alone reads there, the first of the table, in nine banks, at a half that holds none.
- Exoddus's library is another build:
  of the 19 routines the model stands for only the engine's roll and the library's key-on, down to its one call, stand in its executable word for word, so its law is read and run anew, not carried over.

**The pitch of the hint fly's sound** (`tools/oddmap/hintfly.py`, `tools/hintfly_verify.py`, `tools/hintfly_trace.py`), ahead of the engine's part.
The hint fly's model keeps, for each sound the swarm asks, the pitch that reaches its voice:
its fly's own, one the engine's player rolls over the row's range where the fly gives none, or none at all, the player changing no voice for a pitch of zero.
The check answers the library's key-on with a voice and compares what the player hands the change of that voice's pitch, the trace prints each run's sounds under the word the effect goes by, and `tools/tests/test_hintfly.py` holds the three over dice made up by hand ([docs/ps1-code.md](../docs/ps1-code.md)).

Run on Oddysee's disc:

- The disc's code and the model agree in each of the eleven overlays over the same 36 messages:
  5,372 sounds an overlay, 2,552 at a pitch the player rolls, 1,381 at their fly's, from -251 to 239, and 1,439 at none, 26 of those from a fly bound for its dot whose own pitch was rolled as none, in 3.1 billion instructions.
  Of 15 single changes to what the model sounds the check fails on 13, and the two it passes cannot show on the disc's dice.
- A looping fly's three rolls take three bytes of the dice running, so its sound is one of 60 pairs of a volume and a pitch, one for each place whose byte rolls under 20 of a hundred.
  Their pitches run from -122 to 123 and none is 0, 127 or -127.

Where the sketch was wrong:

- A sound's pitch is not always a number.
  A fly on its dot, and one bound for it whose own pitch was rolled as none, asks at a pitch of zero, for which the player changes no voice, where a pitch the player rolled as none it would still hand on.

**The hint fly's brain says what it sounds** (`public/js/engine/hintfly.js`, `patrolkit.js`, `motion.js`), the first of the first slice's engine.
The brain carries each fly's pitch with its step and its reset, and says every asking of the hum as an event:
the effect's word, the brain's tick, the volume the player is handed and the pitch that reaches the voice, or none.
`play` in `patrolkit.js` is the engine's player as far as a brain meets it, the stepper drops an event three ticks on, and `resolveSounds` answers a record's events with the generation their ticks count in.
No roll moved and nothing draws otherwise.
`tests/unit/hintfly.test.js` holds each run's sounds to the model's trace through `PortLiterals`, `tests/unit/motion.test.js` the seam, the drop and the generations, and [docs/viewer-sound.md](../docs/viewer-sound.md) says how a brain says a sound and what a reader is answered.

Measured:

- The test's eleven runs hold 1,070 askings: 367 at a pitch the player rolls, from -122 to 123, 303 at their fly's own, from -181 to 229, and 400 at none.
  A swarm at rest asks 22 times in 100 ticks.
- In a page, over 258 ticks of the Free-Fire Zone's hint with the pointer resting on it from the 77th, `resolveSounds` answered the 72 askings of the model's trace of that hint, read a frame at a time and none more than two ticks after its stamp, the console clean.

Where the sketch was wrong:

- `resolveSounds` answers no held sound, no brain holding one.
- An answer leaves out an event stamped ahead of the tick asked.
  A stopped clock asks tick 0, which a brain answers a step on, its first tick's rolls made, and a hum stamped there is not the stopped map's to play.
- A sound's roll over a span of 256 or more is still the decomp's in the viewer: `play` rolls as `randomRange` does.
  The hint fly's range is 254 wide; the slice that brings a wider one brings the console's roll.


**What a live paint leaves** (`public/js/painter/spritepaint.js`, `render.js`, `standsAt` in `placement.js`, `worldCam` in `model.js`), the first of the first slice's viewer.
`paintSprites` is told whether its paint is a frame of the running clock, and such a paint leaves in `stepped`, beside `movedBy`, every record it asked at its tick, in the path's order:
what it asked each with, the set, the scene's tick and the patrols', and the camera of the path the record stands on.
A record's screen is told by the point the painter takes its clip from, so the two cannot part.
A paint that is not live leaves none, an export's putting the last frame's back, and a hidden category's records and the carried object's are not among a live one's.
Nothing draws otherwise.

`tests/browser/stepped.spec.js` holds what each kind of paint leaves and a screen by each way one is told, `tests/unit/placement.test.js` the point a record stands at, `tests/unit/drawspace.test.js` the camera a world point lies on, and [docs/viewer-geometry.md](../docs/viewer-geometry.md) and [docs/viewer-sound.md](../docs/viewer-sound.md) say which records are left, how a screen is told and how a reader asks.

Measured, over every record the rules make of the shipped data, the patrols on from the scene's start:

- At a scene's first tick Oddysee's 3,010 records are told their screen by their anchor (2,713), by the foot of the span they are tiled over (86), by the camera they name (128) and, drawing nothing themselves, by where they were placed (83);
  Exoddus's 5,520 by 4,511, 250, 423 and 336.
  All 28 hint flies stand on their window's screen, and every record that names a camera on the camera that lists its object.
- No Oddysee record stands on no camera, and two Exoddus ones do:
  the top wheels of the lifts of Brewery paths 1 and 7, hung at their pulleys in the row of cells above the lift's own, where the path holds no camera.
  48 of Oddysee's tiled records and 90 of Exoddus's cross more than one row of screens.
- Within 900 ticks 23 Oddysee records and 102 Exoddus ones stand on more than one screen, each of them on patrol, and one leaves its path's grid, the laser of a FeeCo Depot Greeter, for 134 ticks.
- The records stand until the next paint:
  half a second after the system's answer stopped the clock, which asks for no paint, the last frame's 144 at the mouth of the Mines still stood, and the next paint left none.
- A live paint of the path with the most records, 265 on Necrum Mines' fourth, takes 4.1 ms in a headless browser with the records left and without.
  In headless Chromium 151 at the suite's size with the whole path in view it took 2.1 ms at the median, 8.5 to 9.3 ms with the CPU slowed four times and 13.1 to 13.6 ms slowed six times, the sound pass after it 0.52 to 0.61 ms and 0.78 to 0.83 ms on average;
  under a Pixel 5's emulation, at its opening screen, 7.8 to 8.1 ms and 11.9 to 12.5 ms with 0.39 to 0.44 ms and 0.60 to 0.66 ms, every tick painted and no task reaching 50 ms.
- `npm run pixels` draws alike against the parent, and 5 of its 30 views differ once a tiled record is clipped by the top of its span.
  Of 51 single changes to what is left, the spec and the two unit tests fail on 48, and the three they pass cannot show:
  an export's paint taken for a live one, whose records are put back, the clear ahead of that, and a camera a record names put ahead of its tiled span, which no record has both of.

Where the sketch was wrong:

- The screen the painter clips an object to is not always one, nor always there.
  A rope is clipped to every screen its span crosses and left with the one its foot hangs on, its anchor, which only sets where its tiles hang, lying in a row it is not drawn on for 112 of Exoddus's 250.
  A record that draws nothing at a tick, as a hint fly's never does, is clipped to none and left with the one it was placed on.
  And a record anchored in a cell with no camera is left with none.
- A live paint cannot be told by its tick, a scene's first being 0 as a stopped clock's is, so `paint` tells `paintSprites`.

**The clock's announcement** (`syncMotion` in `public/js/painter/spriteart.js`), the second of the first slice's viewer.
`syncMotion` says the clock it decides when the decision changes, and only then: `clock-changed` on the window, `detail: { running }`, sent once the engine's clock and the patrols' stand as decided.
`tests/browser/motion.spec.js` holds a stop, a start and the silence of a sync that changes nothing, and [docs/viewer-geometry.md](../docs/viewer-geometry.md) says when it is said.

Seen in a page:

- A stop is said as the Objects toggle, the Animate or the Reduce motion setting, the world graph, a hidden tab, its `document.hidden` stubbed, or the system's answer takes the clock away, and as a path is opened whose sprites have yet to stand;
  a start as one of them gives it back, straight from the flip.
  A place's first start is said from inside the paint that first stands its sprites, a boot's among them, so what listens must not paint in answer.
  The patrols' flip, a pan with its hash write, and a path opened that has stood before, whose scene starts over under a running clock, say nothing.
- A `show-changed` listener reads the clock as it stood before an Objects flip: `syncShow` hands the flip to `syncMotion` once the event has gone out.
- A trace of seven boots against the parent differs only in the four lines by which each boot names `syncMotion`, registered where it was, by its own source.
  The boots run with motion reduced, so none starts the clock and none says it.
  Of 15 single changes to the announcement the three tests fail on every one.

**The SPU's model and its check** (`tools/oddmap/spu.py`, `tools/spu_verify.py`), the third of the first slice's tools.
The model answers what the SPU makes of a sample body and a pitch, which is on neither disc:
a body's ADPCM decoded to its samples, the block a voice ends on and where one that goes round comes back to, and the voice a frame at a time through the interpolator as its counter steps, in the integers the SPU keeps, with the frame a voice that ends is silent from.

The check holds it to the 31 captures of a console's voice that the test suite of nugget, the PCSX-Redux project's PlayStation library, keeps:
it reads the captures, and the body and the pitch each one's test keys, off a checkout at a pinned revision, nothing of that project's being in the tree.

`tools/tests/test_spu.py` holds the model to blocks and voices worked by hand, the tool's reader to sources and captures of its own and the pin to checkouts made on the spot, and [docs/sound.md](../docs/sound.md) and [docs/ps1-code.md](../docs/ps1-code.md) hold the rules, each with what holds it, the check, and on whose word the captures are a console's.

Run, the checkout at its pin:

- The model has every sample of all 31 captures, 4,128 of which 3,762 are not silent:
  29 from a key-on, one taken long after its key-on and one silent, at seven pitches from 0x800 to 0x3000, over filters 0 to 7 and 15, every shift and the flags 0 to 4 and 6, with a frame past a loop's jump in 29 and an end without repeat in one.
  Each capture's first sample is the voice 512 frames on, the ring having come round.
  Four captures open on a filtered block and are the model's only with two samples carried into the key-on, in each the last two of a word of four of the body's own loop.
- Other readings miss samples where they fit best:
  the published line for a CD's audio, which the description has as reportedly the SPU's, 1,081 of five captures, or 1,152 with its quotient cut toward zero;
  each product of the filter cut by six bits apart, as Mednafen 1.32.1 and DuckStation and PCSX-Redux decode, 648 of four;
  a shift past twelve taken for nine, 118 of one;
  the published interpolator, each product cut by fifteen bits, 1,291 of 28, and the products' sum cut by fifteen 1,365 of 29.
- Of 290 single changes to the model the check fails on 248 and `test_spu.py`, which needs no checkout, on 289;
  the 42 the check passes are what the captures do not reach and what it never asks of the model, as the bullet after this one lists them, and the one that neither fails on cannot show.
  Of 385 to the check itself `test_spu.py` fails on 361, and the 24 it passes change nothing that is compared.
- What a pass of the check leaves open.
  Of 290 single changes to the model's decoder and interpolator the check fails on 248.
  The 42 it passes are what the captures do not reach and what the check never asks of the model:
  - a pitch's hold, their greatest pitch being 0x3000, with a pitch's bits past sixteen and its lowest, every one of theirs being even;
  - the index's low four bits;
  - under a shift past twelve, a nibble whose top bit is clear read as one in place of none, which their level halves away;
  - which of several blocks flagged 4 a loop goes back to, a block flagged both to start and to end, and the three refusals, no body of theirs being flagged so;
  - what a filter that has decoded nothing holds, none of theirs being so where a filter reads it;
  - an end at any pitch but 0x1000, the other reading [docs/sound.md](../docs/sound.md) names among them;
  - and `decode`, the place a loop goes back to, `digest`, a voice asked for with no count of frames, and the silence it is given past its end.

  `tools/tests/test_spu.py`, which needs no checkout, fails on 289 of the 290, and the one neither fails on cannot show: a block's slice run on past the sixteen bytes that are all a block reads.

  Of 80 single changes to the envelope the check fails on 53, the captures on 20 of them, the asserts on 47 and the test of two voices on 4.
  The 27 it passes are what neither reaches and what the check never asks of the model:
  - a rate of all ones stepping past the asserts' 0.17 seconds, an attack of all ones stepping, a release of shift 31 stepping and a shift of 31 never stepping whatever its field, none of which an assert keys;
  - an exponential rise from 0x6000 rather than past it, one slowed otherwise under shift 12, six ways, and a period held to 0x4000 samples, which no assert reaches either;
  - an attack handed over a step short of the top, no assert reading a slow attack's end;
  - a key-off left unheard in the attack or the decay, the asserts keying off from the sustain alone;
  - the decay, the sustain or the release counting its steps from its own start, each alone and the three together, which is the published description's count of a voice's own and which the asserts pass as they pass the one clock, so that past the attack nothing tells the two apart;
  - the mute, three ways, a key-off a frame late and no mute where a voice ends, which no test of the envelope and no sample of the captures shows, the samples being none where the mute falls;
  - and the clock a sample on and the first step three or five samples after the key-on's service, which the search takes up.

  The asserts hold the first step at 5 to 9 samples past the edge alone, so that with the service 2 or 3 samples past it the first step passes anywhere from 2 to 7 samples after the service, and fails at 1 and at 8;
  the four stand on the suite's test of a key-on's timeline alone.

  `tools/tests/test_spu_envelope.py` with `test_spu.py`, needing no checkout, fails on 79 of the 80, and the one neither fails on cannot show:
  the mute `heard` hands the envelope, where the samples are none.

  Of 70 single changes to the check's reading of the tests of the envelope, its search of the timelines, its run of the test of two voices and its verdicts, the two test files fail on 66 and the check at the pin on 17, and the 4 neither fails on change nothing at the pin or in what the tests give:
  a macro written out with no space about it, which runs no two words together there;
  the two voices serviced off the grid of two samples, which step on the same samples wherever each is serviced, the clock being one;
  their lag bounded at twice its bound, no later step falling between the two;
  and the later voice polled before its key-on, when it has run no sample.

  Of 385 single changes to the check's reading and comparing of the captures the suite fails on 361, and the 24 it passes change nothing that is compared:
  the frames a capture taken late is looked for at, moved by one, the bound on a loop's laps, the order the sources and the pairs are tried in, defaults that read as none either way, a frame worked out past the last compared, and the like.
- Of 71 single changes to the network of the reverb's model `tools/tests/test_spu_reverb.py` fails on 70, and the one it passes changes nothing:
  the reflections reckoned with the reverb off, which writes nothing either way.
- Off the three base discs, through `sound.bank`:
  660 distinct bodies, 328 of them in Oddysee's banks, 345 in Exoddus's and 13 in both, 2,544,832 bytes in 159,052 blocks, 4,435,788 samples through the blocks they end on.
  640 end and 20 go round, each with one block flagged as its start;
  11 of the 20 go back to a filtered block and decode their second lap otherwise than the first, in 91 to 358 samples, and their third as the second.
  Every body opens on a block of no filter, no shift and no sound;
  the filters are the five, the shifts 0 to 12 and the flags 0, 1, 2, 3, 4 and 6, with 8,023 blocks flagged 2 alone;
  16 samples of seven bodies are held to sixteen bits.
- The hint fly's body of 2,272 bytes, in six banks, decodes to 3,948 samples and the one of 2,240, in two, to 3,892, the SHA-1 of the samples, sixteen bits each with the low byte first, beginning 504a9fc3445d and a02efb3cfe52.
  By the published line for a CD's audio 3,604 and 3,504 of them would differ, by at most 52 and 47.
  A voice of each at the 0x400 its row keys is 15,745 and 15,521 frames, the first 108 and 100 of them silent, with its frames' SHA-1 beginning 30f21cc526ec and 6a6ead18b5cd, and over the row's own range of pitch 14,929 to 16,691 and 14,717 to 16,453 frames.
  By the published interpolator 10,762 and 10,614 of those frames would differ, by at most 2.

Where the sketch was wrong:

- The slice took the SPU's published description as it stood, and the description is not the console's:
  its line for a block's filter is a CD's and misses the captures, its interpolator cuts each product where the console keeps a bit under it, and its hold of a pitch at 0x4000 is 0x3FFF by the captures' suite.
  `engine/spu.js` follows the model.
- A voice does not start on its body's first sample: its first frame is drawn from the first four, and its first two frames are multiplied by none.
- A voice that ends does not play its body out.
  At a pitch of 0x1000 it falls silent with eight samples unplayed, and where it does at the hint fly's pitches is the model's own carrying of that, the other reading that fits the one capture ending a voice three frames later at 0x400.
- A key-on does not still the decoder's filter, which no body of the discs can show, every one opening on a block of no filter.

**The emit** (`tools/oddmap/sounds.py`, `build_map.py --emit-sound`, `tools/data/sound_effects.json`), the last of the first slice's tools.
`--emit-sound` reads a game's discs and writes its sound sidecar and a file for each sample body the sidecar names, for the effects the curated file names and no other, Oddysee's `HintFly` the first, a game it names nothing for being written nothing, which the tool says before it asks for a disc.

The sidecar holds the main volume the game's start hands the library, each level's bank and reverb depth, and each effect's row with the tones it keys in the banks it is asked for under, a tone its bank's whole record with its body's file.
A body is the disc's bytes as its bank's sizes cut it, named for twelve hexadecimal characters of their SHA-1, and a run first removes from the game's folder what neither its sidecar nor an overlay of the game names.
What the law reads beside the sidecar is refused wherever a port could not take it for granted, and a body the SPU's model refuses is not shipped.

`tools/tests/test_sounds.py` holds the emit over banks, rows, levels and a site made up by hand, `tests/unit/sounds.test.js` the committed sidecar, every path of the map to its level's bank and the folder to exactly the bodies named, each to its name, and [docs/builder.md](../docs/builder.md) and [docs/sound.md](../docs/sound.md) say what is written, removed, carried and refused.

Run, the emit on Oddysee's disc and the counts over all three:

- `sounds_ao.json` is 4,662 bytes and the two bodies 4,512: `e65f2a6fe42f.vb`, 2,272, and `70dce2fd71b6.vb`, 2,240, each its bank's cut whole, the block past the one it ends on with it.
  A scratch build's sidecar and folder are the committed ones byte for byte, and a second run's.
- The hint fly's row keys its one tone in eight of the twelve banks the levels load.
  Nine levels play through one of those and five through a bank that holds no such tone, Paramonia Escape, Scrabania Escape, the Board Room, the credits and the menu:
  69 of the map's 74 paths and 27 of its 28 hint flies stand on a bank with the tone, and Scrabania Escape's one fly on none.
- The main volume is 127 a side, found by the shape of the game's start as the voice's check finds it, with the library set up for the model's 24 voices.
- Nothing the emit refuses of a bank or a tone is in a bank a level of either game loads:
  Oddysee's twelve and Exoddus's fifteen are each of volume 127, their 551 and 420 programs with tones each of volume 127 and pan 64, and none of their 2,000 and 2,845 counted tones passes 127 in volume or in pan.
  `Eating1` and `Eating2` in both main tables and five more rows of Exoddus's roll their pitch over a span of 256 or more, which the emit refuses for as long as the viewer rolls such a span as the PC build does.
  Of the 113 rows of Oddysee's main table it would refuse those two and the first, which reads before the pitch table; 12 key no tone in any bank and the other 98 would pass.
- Of 180 single changes to the emit and to the tool's switch `test_sounds.py` fails on 178, and the two it passes cannot show:
  a level's record goes by the level's own name, and a file's name is compared whole.
  Of 130 to the committed sidecar, the folder, an overlay and the map's data `sounds.test.js` fails on 129 and the builder's suite on the one left, an effect more than the curated list names.
- Every one of the 660 bodies of the three discs is whole blocks.
  Of the 640 that end, 628 carry one block past the one they end on, flagged 7 and filled with one byte, one carries three and 11 none; the 20 that go round end on their last.

Where the sketch was wrong:

- The sidecar has a bank by level, not by path.
  A path's bank is its level's, or its level's ender's where it carries a `section`, which `sounds.test.js` holds every path of the map to.
- A bank under which an object asks for an effect its row keys nothing in is listed with no tones, so that the game's own silence there is told from a bank the sidecar does not answer for.
- Not all the law reads is carried.
  A bank's own volume and a program's volume and pan are refused where they would lower or pan a voice, as none on the discs does, with a pitch that reads off the pitch table over the row's own range and a row whose roll the viewer does not make as the console does.
- The emit is a step of its own and no part of a build: a rebuild of the map writes no sound.
- A body is named in the sidecar by its path under the site, and a document names a body wherever a string of it is such a path, so what a run keeps for an overlay rests on nothing of an overlay's shape.

**The hint flies heard** (`public/js/engine/spu.js`, `hearing.js`, `public/js/chrome/soundmix.js`, `sound.js`, `public/js/ui/audio.js`, `loadSounds` and `loadBytes` in `data.js`, the `sound` setting), the rest of the first slice's viewer.
With "Sound effects" on, a visitor is played what the hint flies' brains ask for.

`spu.js` ports the SPU's model and the voice's over what the sidecar carries, and draws a body once onto a grid that a browser plays along a line;
`hearing.js` is the game's rule of who hears;
`soundmix.js` elects the listener, hears what a paint stepped, each asking once, and makes a pass of it on a mixer it is handed;
`sound.js` makes that pass a frame on the page's mixer, asks for a path's files and says under the setting's row why nothing sounds;
and `audio.js` is the graph, a master and a clip at full scale over a bus a name, on a context that a visit's first click or key makes and a hidden tab rests.

`tests/unit/spu.test.js`, `spu-law.test.js`, `hearing.test.js`, `soundmix.test.js` and `data.test.js` hold what the pure modules compute, `tests/browser/sound.spec.js` the wiring and, rendered on an offline context, the graph, and [docs/viewer-sound.md](../docs/viewer-sound.md), [docs/viewer.md](../docs/viewer.md), [docs/viewer-boot.md](../docs/viewer-boot.md) and [docs/viewer-geometry.md](../docs/viewer-geometry.md) say the rest.

One thing of the slice followed it: `SOUND_GAIN`, set at 1 by ear on the hum.

Measured, the browser being the suite's Chromium on a muted device:

- The port beside the models, over what `sound.py` reads of the three discs:
  the 660 distinct bodies as decoded, 4,435,788 samples, with 1,280 grids and 2,000 voices of them, 63,459,697 frames;
  and Oddysee's thirteen banks beside `voice.py`, 705,120 calls of the player and 6,374,726 comparisons.
  Nothing differs.
- A grid of four frames to a sample is 62,988 bytes of floats for the body of 2,272 and 62,092 for the one of 2,240, each drawn in a fifth of a millisecond.
  Over the 32 pitches the row's range changes the hum to, the line a browser reads along it lies 53.8 dB under the SPU's own frames at the least and 54.1 at the median, and at the keyed 0x400 it is those frames;
  a grid of two gives 43.4, of eight 58.5 at twice the bytes, and the body's voice played raw 32.0.
  In a context of 48,000 Hz the frames lie within 0.00002 of full scale of that line.
- No flip of the Gaps toggle elects another listener, there or back:
  over every path of both games from both pitches, on lattices of 5.6 to 12.6 million view middles at six sizes and zooms of the canvas, and on the middles set on the lines between cells and windows, 790,036 of them at the least.
  With the gaps shown, Oddysee's elected screen is out of a view that shows another on 25.0% of the views of a 1030 by 720 canvas at zoom 1, 41.6% at zoom 2 and 4.3% at 0.43, and on 29.5%, 36.1% and 2.0% of a phone's 390 by 664 at zooms 1, 0.43 and 0.12;
  packed, and in Exoddus either way, on under 2% of each.
- Thirty seconds of the Free-Fire Zone's hint at its link (`#AO/E1/1/5476/186/1.00`), the pass driven a tick at a time on an offline context at `SOUND_GAIN` 1:
  198 askings and as many voices, peaking at -25.66 dBFS with an RMS of -39.84.
  Chanted to from its tenth tick, 318, -18.28 and -33.69.
  At Monsaic Lines' fifth path (`#AO/L1/5/2490/734/1.00`), through the other body, 197, -26.12 and -39.86.
- The page itself at that link over a minute, a kept setting woken by one click:
  395 voices started in 1,800 ticks, where the model asks 396 times, each ended and none cut, seven sounding at once at the most and 2.37 on average, the console clean.
  It starts as many a tick with the gaps shown, at zooms 0.43 and 0.12 and on a phone's 390 by 844, and none on the European release, in an embed, with the objects or their animation off, on Exoddus, at zoom 0.10, under the world graph, with the Displays hidden and with the setting off;
  an embed and a visit with the setting off make no context, and those two, a release and Exoddus ask for no file.
- The graph on an offline context:
  a voice comes out at its sides' gains times the bus's level and the master's;
  the clip delays nothing and hands on what lies under full scale to within 0.00000006;
  a voice cut at the crest of a full-scale tone of 100 Hz, or at the hum's loudest frame, leaves no step between two frames over the signal's own, 0.0142 and 0.137;
  a level halved at that crest leaves none either and stands within a hundredth of the change 50 ms on;
  a voice is made in 6 µs, and 24 of the hum sounding together render at 39 times real time.
  A `DynamicsCompressorNode` at its defaults delays everything 264 frames and lifts a quiet signal 3.7 dB.
- A returning visitor: what the page as it stood before had stored (`owm:settings`, `owm:view`, `owm:lastloc`) is read and left byte for byte, the Sound row unticked and no context made.
  With the setting kept, a later visit makes no context and raises no toast before its first click, and its first voice starts a tenth of a second after it.
- In CI's image (`mcr.microsoft.com/playwright:v1.62.1-noble`, run as arm64) the 38 tests of `sound.spec.js` pass in 9 s, the slowest in 2.6.
  In Playwright's WebKit 26.5 a kept setting is woken by a click, by a key, by a tap on a touch screen and by the row's own switch, and the hidden tab's stub suspends the context and a return resumes it.
- A trace of seven boots against the parent differs in fourteen lines a boot, all of them added:
  the five listeners of the unlock and the tab's, the six `initSound` registers, and the Sound row's mark and handler.
  `npm run pixels` draws alike against the parent, and `npm run styles` differs in the new section alone in every state, its seven elements in each of seven reads, but for What's New, which lists the feed's new entry as well.
- Of 589 single changes, 404 to the port, the rule of who hears, the listener and what a pass hears, and 185 to the pass on a mixer, the silences, the graph, the page's side, the loaders, the setting, its markup and the boot, the two suites fail on 561.
  The 28 they pass cannot show there.
  Seven are the port's:
  a comparison behind an earlier return, a shift of none either way, a second guard against no screen, a product's same low bits two ways, an index's bits under a cut that keeps them, a hold at the value held to, and a centred pan more.

  Of the rest:
  a voice's two gains where one would do, the wet input for the dry and the dry for the wet, which join, a level set again and a wake while the context runs, which do nothing;
  the pointer's lift, the touch's end and the click, each covered by the others and by a mouse's press and a key;
  the master's level, which stands at 1 and which nothing reads back;
  how long a hidden tab's context is given, and that it is given any;
  the line written though nothing moved, shown at first or left unindented;
  `initSound` called ahead of the painter, which would hear a frame late;
  and four answered elsewhere, an ended voice left connected, a bank kept across a sidecar, a failed body caught, and what a quiet pass hears, which is thrown away.

Where the sketch was wrong:

- The pass is `soundmix.js`'s, `soundPass` on a mixer it is handed, and not `sound.js`'s: a module that reads the page imports in neither bare Node nor a page that has not booted, and the pass computes.
  `sound.js` keeps the live scene, the files and the row, and a render imports the pass with no page under it.
- The limiter is a clip at full scale and no compressor, which would have delayed every voice and lifted the quiet ones under a level set by ear.
- A spec cannot show that a click was needed, Playwright's own `evaluate` counting as a gesture, and nothing hides a page in its browser.
  The spec holds the page's own rule instead, no context before one of its listeners hears an event, reads a press of Escape over the protocol alone, and hides the tab by a stub of `document.hidden`.
- A click or a key is five events, not two:
  a mouse's press carries the browser's leave to play and a finger's touch-down does not, a pan of the map ends in no click, and a key pressed in an open dialog is stopped by the dialog's trap for every listener wired behind it, so the listeners stand in the capture phase from `initSound`, ahead of them all.
- One `bind` is not all a setting takes: its default beside the others', its row, and the bind's own dispatch of `settings-changed`.
- The bodies a path asks for are its level's bank's, for every effect the sidecar carries that the page has a test to hear by, whatever stands on the path.
- The row says why for a state of the page and not for a path.
  On a path where nothing sounds, as on 32 of Oddysee's 74 and 80 of Exoddus's 117, it says nothing, and the setting's own words say what sounds.
- The listener's rule costs silence with the gaps shown, by the figures above: whether it should then be the nearest screen as drawn is undecided.
- A buffer needs no context, so a body is drawn onto its grid as it lands, whether or not a click has come.
- Where the page learns which games it plays is `SOUND_FILES` in `data.js`, held to the sidecars the site carries.

**The port's tests tied to the models' runs** (`tools/voice_trace.py`, `PortLiterals` in `tools/tests/test_spu_literals.py`, `test_spu_law_literals.py` and `test_soundmix_literals.py`), the trace the first slice's tools name and the tie its tests name.
The trace prints what the two models make of what the site ships, with no disc:
for a game every effect in every bank and every body, for an effect's word and a bank the game's call at the volumes and pitches asked, each voice with the rate and the gains a browser plays it at, and for a body's file its samples, its voices at the pitches asked and its grids.

`PortLiterals`, a class for each unit test, makes every such run that `tests/unit/spu.test.js`, `tests/unit/spu-law.test.js` and `tests/unit/soundmix.test.js` make, holds each number the tests have of the models to its run and counts the runs.
What the site's tones and bodies cannot show the tests hold over bodies and tones of their own, and `PortLiterals` reads those out of the tests' sources and asks the models themselves, so that a model and the port's tests cannot part unseen, over what the site ships or over what the tests make up.

The port's tests move where the tie needs them:
the sweep of every pitch digests its words, the voices of the first swarm placed stand once, in a table, and three cases join the port's tests for terms the port shares with the models that no test of it asked, a body a filter opens, a pitch whose sixteenth bit is set over a low part under the fastest and a right side whose square passes 32 bits.

`tools/tests/test_voice_trace.py` holds the tool's own readings over a sidecar and bodies made up, and [docs/ps1-code.md](../docs/ps1-code.md) says how a test's case is the tool's arguments, which readings are the map's and what no model answers, which alone stays tied to nothing.

Measured:

- The runs the two tests make over what the site ships:
  112,181 calls of the player over the hint fly's row that differ, 112,125 of them the sweep of every pitch from -4607 to 0x7FFF in three banks, whose 37,375 words a bank the port's test digests;
  the two bodies decoded, with 20 voices of them at ten pitches and 4 by a count of frames;
  and three runs of the hint fly's model, a swarm at rest through 80 ticks and the two placed through 20.
  Over the tests' own bodies and tones the tie asks the models 422 things more:
  43 decodes, streams and voices of the six bodies made up and of bodies of flags alone, 14 shapes, 31 answers of the interpolator, the counter and a voice's end, 247 pitches, 63 volumes, sides and words, 20 calls of the player and what a browser plays of 4 voices altered.
  The tie adds three seconds to the builder's suite, two and a half of them the sweep.
- Changed one at a time, 1,584 of the 2,430 numbers, digests and names in the two tests fail the tie, 1,434 of 1,675 in `spu.test.js` and 150 of 755 in `soundmix.test.js`.
  Of the 846 it passes, 519 change nothing the unit tests hold either, an input moved to where port and model answer as before or a word of a title, and the 327 the unit tests alone fail on are what no model answers:
  in `spu.test.js` the fineness a grid is refused for and the silence it ends on (4), and in `soundmix.test.js` the listener (93), the pass (91), the hearing (82), the zoom's gain (14), the silences' lines (11), a level's bank (8), the files of a sidecar made up (8), the files the test reads and the middle of its view (8), the paths that place the two swarms (7) and a buffer's channel (1).
  Each of 234 runs taken out, a row of a table or a call, fails it.
- Of 290 single changes to the SPU's model the tie fails on 279, and on 230 by the shipped bodies alone, which end, at shifts under ten, with no sample held, no filter past the fifth and none opening a body.
  The 11 it passes are what the port leaves out, a level's multiply (6) and the two samples a key-on leaves the filter (4), and a block read on past its sixteen bytes, which cannot show.
- Of 801 to the voice's model it fails on 415, and on 309 by the shipped row alone, whose one tone is whole, centred and of no shift.
  Of the 386 it passes, 169 are in what the port leaves out or is handed, the game's calls for an effect, the player at two sides, the roll and a blank;
  49 in the allocator past the first voices of a library that sounds nothing else;
  and 168 in what no sidecar carries, the emit refusing it instead, a bank's and a program's volume and pan, a program's count of tones and a tone's range of keys, the mono word, the damper, the word for a varied pitch, what lies about the pitch table and a body's number, in the words the library keeps that no port reads, whether a voice is on, its level, age, pan and note, the reverb's word past a voice's own bit and what a blank is to hand over, in refusals no call of the tests reaches, and in changes that cannot show.
- Of 185 to the trace its own tests fail on 157; the 28 they pass are the ends a roll is made between, any that are not both none, fields of a bank that the model never reads, and what prints alike.

Where the sketch was wrong:

- The model's player cannot be asked for a voice at a pitch: it rolls one between two ends.
  The viewer parts the two, a brain rolling and the port taking what the roll came to, so the trace hands the model's player its roll, and the roll itself is the hint fly's runs to hold.
- `soundmix.test.js` holds numbers of the models' too, a swarm's askings and the rate and gain of the voices they come to, so the tie reads both tests and takes the askings from the hint fly's trace.
- The body a voice plays is not the model's to print over a sidecar:
  the model names a body by its number in a bank, which no sidecar carries, so the trace gives the file listed with the tone, and that the file is that body is the emit's test to hold.
- A trace over what the site ships reaches a third of `spu.test.js`'s tests.
  The rest hold the port over bodies and tones of their own, for what the site's centred tones and bodies that end lack, so the tie reads those out of the tests and asks the models for them directly, with no run of the tool between.

**Oddysee's hold on silent voices** (`holding` in `tools/oddmap/voice.py`, `tools/oddmap/voicecode.py`, `tools/voice_verify.py`), the fourth of the words the law reads beside a call.
A byte of the library's has a vertical blank let no silent voice go for as long as it is not none, the silence counted all the same.
The model holds it at none, as the voices' set-up leaves it;
the finder takes it for the byte the set-up stores by name that the flush loads and the allocator does not;
and the check sets it by hand to one, to more and to none, with blanks of silence run past a round under each.
`tools/tests/test_voice.py` holds a blank under it, `tools/tests/test_voice_verify.py` the finder's shape, the steps and how wide the tool stores each word, `tools/tests/test_exe.py` the reader of a byte stored by name, and [docs/sound.md](../docs/sound.md) and [docs/ps1-code.md](../docs/ps1-code.md) state it.

Run on Oddysee's disc:

- The disc's code and the model agree over 293,262 calls and 100,736 blanks, 158,583 voices keyed, in 800 million instructions, the run by hand being 2,406 calls and 3,548 blanks of them, and the runs reach the 1,985 of 2,090 instructions they reached without the byte's steps:
  the flush's branch about the letting go lands on instructions it falls through to.
- The byte is 0x801effc4.
  Nothing but the voices' set-up (0x8007b104) stores it by name, in the executable or the 29 overlays, and nothing but the flush (0x8007ab20) loads it.
- Of 284 single changes to the model the check fails on 282, and the two it passes are the two that cannot show.
  Of 22 to the byte's term, its finder, its steps by hand and the tool's store of it, the builder's suite fails on every one and the check on 16:
  the six it passes are steps left out of its own run, a store a byte too wide and two parts of the shape that this executable does not need to tell the byte by.

**Exoddus's voice in the model and its check** (`tools/oddmap/voice.py`, `tools/oddmap/voicecode.py`, `tools/voice_verify.py`), the first of the second slice's tools.
One model answers for both games: the two link other builds of the sound library, and where the builds part a function of the law takes the game and `BUILDS` names the term.

Exoddus's reads signed the bytes of a row, a program and a tone that Oddysee's reads as they are;
its mono player holds a volume to 1 at the least;
its calls take a volume of none for the row's own and ask two thirds of whichever stands for an object at half scale;
it leaves an effect's sides unsquared;
its blank hands a side in fifteen bits;
and its allocator passes over the voices of a mask, the fifth of the words its law reads beside a call.

The finder's shapes are ones both executables answer to, the allocator telling a build from the other, and the check lays out apart what the builds keep apart, a voice's record, the row a player is handed and what a call is handed of the object that sounds, and runs each disc's executable over the banks its own archives hold.

`tools/tests/test_voice.py` holds each of Exoddus's terms beside Oddysee's, `tools/tests/test_voice_verify.py` the finder over a synthetic executable of either build, the two layouts and a check of each game's over a console that answers as a model does, and [docs/sound.md](../docs/sound.md) states Exoddus's law beside Oddysee's, term by term, with [docs/ps1-code.md](../docs/ps1-code.md) and [docs/format-gotchas.md](../docs/format-gotchas.md) for the check and for where the decomp's Exoddus voice is the PC build's.

Nothing under `public/` moves with the model: Exoddus's sound reaches the site with its emit.

Run on the three discs:

- Exoddus's two discs' code and the model agree on every word over the fifteen banks its levels load, fourteen in each disc's archives, and a bank made up by hand:
  758,914 calls and 260,002 blanks, 520,847 voices keyed, in 3.1 billion instructions.
  The runs reach 2,002 of the 2,143 instructions of the 19 routines the model stands for;
  the rest are the traps and dead jumps Oddysee's build has too, a sequence's note with the square of its sides, the key-off and the noise.
  Oddysee's disc agrees over 293,523 calls and 101,016 blanks, 158,859 voices keyed, in 800 million instructions, its run by hand being 2,667 calls and 3,828 blanks where Exoddus's is 3,109 and 4,057.
- The two discs' executables differ in one byte (0x800630c8), outside every routine found, and the finder gives both the same addresses:
  the calls at 0x80045940, 0x80045a7c and 0x800459dc, the players at 0x800595b4 and 0x80059960, the library's key-on at 0x80073dbc with the key-on proper at 0x8007594c, the allocator at 0x8007615c, the pitch at 0x800763ec, the sides at 0x80076d3c, the change of pitch at 0x8007432c and the flush at 0x8007516c.
  The words the law reads beside a call are 0x801f1e70, the mono word, 0x801f1e28, the damper, 0x8008a66c, the word for a varied pitch, 0x801f1eb8, the hold on silent voices, and 0x8009efd8, the mask of reserved voices;
  a voice's record is 54 bytes where Oddysee's is 52.
- Of the 1,830 pairs of a row and a bank, 108 are answered with none, 451 key nothing, 1,164 key one tone, 85 two and 22 four, 1,422 tones in all, every one in a bank and a program of full volume and no pan;
  no side of any passes 0x3FFF.
  34 rows roll their pitch, 24 hold one and 64 have none; `Eating1`, `Eating2`, `SlurgStop`, `MinecarStuck`, `WebDrop1`, `WebDrop2` and `SpiritLockShake` roll over a span of 256 or more.
  No tone is keyed off the pitch table, at its row's own pitch or anywhere in its row's range.
- No row of the main table holds a byte past 127, and of all the tones the levels' banks count, two hold a byte the builds read apart:
  the tone `WaterFall` keys, program 7 at note 73, has a centre of 133 in FeeCo Depot's two banks, `FEECO` and `FEENDER`, which Exoddus's key-on reads as 123 under none and so keys at a pitch of none, where the centre read as it is gives 0x80.
  The row has no pitch range, so no change of pitch follows the key-on.
- The game's start hands the library a main volume of 100 a side, which it sets in the SPU's main volume as 0x3264.
- Exoddus's build pads a function with words of nothing, and a function's `entry` (`tools/oddmap/exe.py`) lies past them.
  With that read so, the hint fly's check on Oddysee's disc and the falling item's and the wells' on all three print what they printed without it.
- Of 370 single changes to the model the two games' checks fail on 357 between them, Oddysee's on 300 and Exoddus's on 334, and the builder's suite on 362;
  the eight that pass both cannot show, a key-on's forgetting of a silence at the sixteenth place of the round and seven readings of a row's program and note past 127, which are answered alike whichever way they are read.
  Of 62 to the finder and the readers of compiled code under it the suite fails on every one and the checks on 41, and of 70 to the check itself the suite on 66 and the checks on 41:
  two read a record's bank as it is, which is never under none, and two are in the reading of a disc, which a disc alone fails.

Where the sketch was wrong:

- The second slice's linear law is more than a side left unsquared.
  A port of Exoddus's voice also reads a row's and a tone's bytes signed, holds the mono player's volume to 1 where Oddysee's holds 10, takes two thirds of a volume a call is given for an object at half scale, and meets a tone that is keyed at a pitch of none.
- Neither of Exoddus's discs holds every bank: disc 1's archives lack `BRENDER` and disc 2's `PVENDER`.
  The check runs each disc's executable over the banks its own archives hold and refuses a bank that no disc given has.
- What lies either side of the pitch table is the machine's, not the image's alone:
  Exoddus's library keeps its mask of reserved voices before the table and the SPU library its word of the voices keyed after it, so the check hands the model those halves off the machine, again after every blank and every word set by hand.

**The detectors' lasers on the console's time** (`laser` in `public/js/engine/motion.js`), ahead of the second slice, which reads a detector's blip off the tick.
A sweeping laser stands eighteen ticks at each end where the cycle had sixteen, a period of 2n + 34 for a sweep of n steps where it ran 2n + 30.
The eighteen are the update's, the same in both games' `MotionDetector` as the decomp has it and as the discs do:
the update after the one that brings the laser to an end finds it there and sets a timer of fifteen frames, the first that finds the frame past the timer turns it, and the next moves it.
`tests/unit/motion.test.js` holds the cycle, and [docs/viewer-motion.md](../docs/viewer-motion.md) states it with what was run.

Run on the three base discs, in `tools/oddmap/r3000.py`:

- Each overlay that holds the class, `E2.OVL` and `E3.OVL` of Oddysee and fifteen of Exoddus's over its two discs, built every detector its game places, 12 and 20, from the record's own bytes by its constructor and ran its update 1,200 ticks, the first on the frame after the one it was built on, with nothing alive and no camera swap running.
  Every overlay leaves a detector's laser alike.
- The 30 that sweep stand eighteen ticks at each end at every turn, and the two of Bonewerkz's Executive Office Approach, which have no speed, stand where they were built.
  The cycle as it stood had none of the 30 where the disc leaves it from tick n + 16 on, two ticks further ahead at each end:
  a laser of the Stockyards Entrance, 1305 to 1618 at 812 256ths a tick, comes to rest on ticks 99, 215, 331 and 447 on the disc, where the map had 99, 213, 327 and 441.
- An update asks for the blip on the tick after its laser comes to rest, n + 1 and every n + 17 from there: 238 askings of Oddysee's 12 and 324 of Exoddus's 18 in the 1,200 ticks.
- Of 29 single changes to the cycle the unit test fails on every one.

Where the sketch was wrong:

- The slice's one-shots roll no dice, so nothing was to land ahead of them.
  The cycle a blip is read off was not on the console's time, and a tick lands first as a roll does.

**The UXBs' lights on the console's time** (`uxb` in `public/js/engine/motion.js`), ahead of the second slice, which reads a UXB's tick off the light coming on.
The cycle ran a tick ahead of the update:
it flashed on ticks 0 and 1 of every twelve and lit on tick 2, where both games' `UXB` updates, in the decomp and on the discs, set the flash on the first update of every twelve, counted from the camera's building, and the light on the third.
The flash now follows updates 1 and 2 and the light the third, tick 0 draws the light as the constructor's set-up leaves it, red, and the flash stands on its second frame at its second tick, the light's own picture a row higher, where the cycle held its first, the bright bar, through both.
`tests/unit/motion.test.js` holds the cycle, and [docs/viewer-motion.md](../docs/viewer-motion.md) states it with what was run.

Run on the three base discs, in `tools/oddmap/r3000.py`:

- Oddysee's executable and each overlay of Exoddus's two discs that holds the class, six by name, built every armed UXB its game places, 16 and 62, from the record's own bytes by its constructor, under the record's own level and with the set-up of its light run over the chunk the light's frames are cut from, then ran its update 600 ticks, the first on the frame after the one it was built on, with nothing colliding and the UXB on the camera's window;
  after each update the executable's own pass over the animations stepped the light.
  Ten patterns no placed UXB has ran beside them: digits of none, a nine, and lengths and patterns out of range.
  Every overlay leaves a UXB alike.
- Every run sets the flash on updates 1, 13 and each twelfth on and the light on 3, 15 and on, the flash standing on its first frame after the one and on its second after the next, and the cycle now shows the animation, the frame and the light's palette each run leaves at every tick.
  As it stood it showed at tick t the animation a run leaves after update t + 1, the flash on its first frame both times:
  the pair of Necrum Mines' Tunnel 1, whose pattern reads 21, first come on green at tick 15 on the disc, where the map had 14.
- An update asks for its tick as it sets the light, on updates 3, 15 and on, at a volume of 35: 800 askings of Oddysee's 16 and 3,100 of Exoddus's 62 in the 600 ticks.
- Which tick it asks for is a flag's, and the flag is not the light's.
  A constructor leaves it as it finds it, Oddysee's clearing it in its two Stockyards levels, and an update writes it only as it loads a palette, the green or the light's own;
  what a constructor finds is the console's to say, both executables' allocation being a call of the BIOS's own allocator, which no disc holds.
  Oddysee's factories take a UXB's room from that call.
  Built with the flag clear and with it set, a UXB's animations, frames and palettes are the same at every tick, and the first one or two askings differ for the 6 of Oddysee's 16 and the 50 of Exoddus's 62 whose pattern opens on a digit of two or three:
  the green tick with the flag clear and the red with it set, under a light that is red either way.
- The console draws the flash through whatever palette the light last loaded, so the flash that follows a green light is green:
  524 of the 1,600 ticks of flash of Oddysee's 16 in the run, and 2,256 of the 6,200 of Exoddus's 62.
  The map draws every flash in the light's own red, the sheets carrying the flash in that palette alone, which is left as it was.
- Of 46 single changes to the cycle the unit test fails on 44, and the two it passes cannot show:
  the pattern's place reckoned a tick late, which differs only on a flash's first tick, where no colour is drawn, and the answer past a pattern's last digit, which nothing reaches.

Where the sketch was wrong:

- The cycle a UXB's tick is read off led the console's update by a tick, so it landed first, as the laser's did.
- A tick is not always the colour of its light.
  Before a pattern's first green the light is red and the tick asked for is the flag's, which no code on the discs sets there.

**A tone where its object stands** (`standing` and `asked` in `tools/oddmap/sounds.py`, `tools/data/sound_effects.json`), ahead of the second slice's emit:
each of its four effects is keyed by banks under which nothing asks for it, the ticks by the menus' bank through two bodies of 49,648 bytes, so a row's tones in every bank a level loads would bring bodies nothing on the map plays.

The curated file says under each effect's word which types of object ask for it, and the emit reads off the committed map which types stand under which bank:
an effect's tones answer for exactly the banks under which one of its types is placed, a refusal is made only of a bank so asked, and a type the map places nowhere fails the emit.

`tools/tests/test_sounds.py` holds the rule over a map made up by hand and, with no disc, the committed sidecar to the committed map and the curated file, `tests/unit/sounds.test.js` the hint fly's tones to the banks of the levels that place one, and [docs/builder.md](../docs/builder.md) says what puts a body on the site.

Run on Oddysee's disc:

- The 28 hint flies stand under seven banks:
  Scrabania's (8), the Stockyards' (7), Monsaic Lines' and the Paramonian Temple's (4 each), Paramonia's (3) and the Stockyards Return's and Scrabania Escape's (one each), the last keying nothing.
  The hint fly's tones answer for those seven.
  Rupture Farms' bank and the Scrabanian Temple's key the row with no hint fly placed under them, and three banks more neither key it nor have one.
  With the row's tones in all twelve the sidecar would be 5,954 bytes, its levels, its row, the tones of the six banks left and the two bodies byte for byte these;
  a scratch build's files are the committed ones, and a second run's.
- In a page, the suite's Chromium on a muted device, the hum's voices over 1,200 ticks at the Free-Fire Zone's link (`#AO/E1/1/5476/186/1.00`) and over 600 at Monsaic Lines' fifth path (`#AO/L1/5/2490/734/1.00`) are 264 and 135 either way, counted twice with the tones in all twelve.
  A path of Rupture Farms asks for the sidecar alone, where with the tones in all twelve it asks for a body no hint fly there plays.
- Of 55 single changes, 35 to the rule in the emit, 11 to the curated file and 9 to the committed sidecar and map, `test_sounds.py` fails on every one and `sounds.test.js` on the 9.

Where the sketch was wrong:

- The curated file cannot name effects alone.
  What ships is what the map plays, and that an effect's row keys a tone in a bank some level loads says nothing of whether anything there asks for it.
- The emit is no function of the discs and the curated file alone:
  it reads the committed map, so a rebuild that moves what asks for an effect is followed by an emit, which the builder's suite holds with no disc.
- A type is taken to ask wherever one of it is placed.
  Whether a placed object ever asks, a dark screen or a defused bomb, is the viewer's rules' to say, the emit carrying its sound wherever such a record stands, and an object a visitor's edit adds under a bank where the map places none of its type asks and is not heard.

**A path asks for what the page can hear** (`audible` in `public/js/engine/hearing.js`, `bodyFiles` in `public/js/chrome/soundmix.js`), ahead of the second slice's emit, whose effects reach the sidecar before the rule of who hears them.
A path asks for the bodies its bank plays of the effects that have a test in the hearing's table and of no other, so a sidecar carries an effect ahead of its test with the page asking for none of its bodies.
`tests/unit/hearing.test.js` and `tests/unit/soundmix.test.js` hold the two, and the tie of `tools/tests/test_soundmix_literals.py` reads the effects heard off the table, for the files it holds a bank to.
The sidecar's one effect has its test, so the page asks for what it asked for.

**Oddysee's ticks, its screens' effect and its detectors' on the site** (`tools/data/sound_effects.json`, `public/sounds_ao.json`, `public/sounds/ao/`), the first of the second slice's emit.
The curated file has Oddysee's UXBs ask for `GreenTick`, its Mines and UXBs for `RedTick`, its LCD screens for `LCDScreen` and its motion detectors for `MenuNavigation`, and the emit writes each row with its tones for the banks those stand under, through four bodies more.
The page sounds as it did.
`tests/unit/sounds.test.js` holds each row, every field of every tone and each body by literal, and each effect's tones to the banks of the levels that place what asks for it.

Run on Oddysee's disc:

- `sounds_ao.json` is 17,611 bytes and the six bodies 16,384:
  the hint fly's two, `c26623e8284f.vb`, 3,152, the red tick's, `98d040cbc914.vb`, 3,584, the green's, `ace85db58d6d.vb`, 3,008, the screens', and `53dadcc3cf51.vb`, 2,128, the detectors'.
  Each of the four plays the one body wherever it is keyed.
  A scratch build's files are the committed ones, and a second run's, and the emit refuses nothing of them.
- The four are asked for under 21 pairs of an effect and a bank and keyed under 20, a tone each:
  `RedTick` under nine banks, by 152 Mines and 22 UXBs;
  `GreenTick` under the eight of those where a UXB stands;
  `LCDScreen` under Rupture Farms' bank, by 44 screens, and under the Stockyards', by one, where the row keys nothing, its program having tones in Rupture Farms' bank and its ender's alone, so that screen asks and is silent as Scrabania Escape's hint fly is;
  and `MenuNavigation` under the two Stockyards banks, by 12 detectors.
  A tone of an effect is one record from bank to bank but for its priority, 127, 90 or 84 for a tick, its bit for the reverb, its volume, 127 or 100 for a tick, its second envelope word and its body's number.
- What the banks key with nothing near to ask is not on the site:
  the two ticks in the menus' bank, through bodies of 9,552 and 40,096 bytes that no file holds, and, of the bodies shipped, the green tick in Monsaic Lines' bank, the screens' effect in Rupture Farms' ender and the detectors' in ten banks, in none of which the sidecar has a tone.
- By the model over the sidecar (`tools/voice_trace.py`), a tick at the volume of 35 the decomp has for its call is a side of 0x303 through a tone of volume 100 and 0x4DC through one of 127, 26.5 and 22.4 dB under a full voice, the red at a pitch of 0x1000 and the green at 0x2000;
  a screen's effect at its row's own 13 is 0xAB, 39.6 dB under;
  and a detector's at its row's own 50 is 0x9EB at a pitch of 0x20F, 16.2 under.
- In a page the hum's voices over the same ticks at the same two links are 264 and 135, and the Free-Fire Zone's path, whose bank keys three of the four, asks for the sidecar and the hint fly's body alone.
- Of 727 single changes, 645 to the committed sidecar, 46 to the folder, 26 to the curated file, 5 to the hearing's table and the list beside it and 5 to the map, the three suites fail on 722, `sounds.test.js` on 696 of them.
  The five they pass change no bank an effect is asked for under:
  a type more for the green tick that stands only where a UXB does, and the UXB taken from the red tick or a type added to it, a Mine standing under every bank where a UXB does.

**Exoddus's emit, and a path's bank** (`read_sound`, `standing` and `keyed` in `tools/oddmap/sounds.py`, `tools/data/sound_effects.json`, `public/sounds_ae.json`, `public/sounds/ae/`), the rest of the second slice's emit.
`--emit-sound` writes Exoddus's sidecar and bodies off its two discs, for the four effects the curated file has its UXBs, its Mines, its LCD screens, `LCD` in its data, and its motion detectors ask for.

A level's record carries under `ender` the bank and the reverb depth of the ender that shares its archive, and a path plays through that bank where it carries a `section` and through its level's own where it does not, which is how the emit reads what stands under a bank.

A bank is read from every disc's copy of its archive that holds it, the copies held to agree.
Of what Exoddus's build reads signed, a tone's priority, centre and shift past 127 are refused, the rest reaching a port as Oddysee's does.

`tools/tests/test_sounds.py` holds the reading, the rule and the refusals over discs, archives and a map made up by hand, `tests/unit/sounds.test.js` every path of both games to its bank by count and Exoddus's levels with their enders, its rows, every tone and its bodies by literal, and [docs/sound.md](../docs/sound.md), [docs/builder.md](../docs/builder.md) and [docs/format-gotchas.md](../docs/format-gotchas.md) say the rest.

Run on the three discs:

- `sounds_ae.json` is 14,446 bytes and its four bodies 11,872:
  `2af77889bef7.vb`, 3,152, the red tick's, `e8ae0d059b73.vb`, 3,584, the green's, `8ce23076abc3.vb`, 3,008, the screens', and `546ddd396871.vb`, 2,128, the detectors'.
  A scratch build's files are the committed ones, as are a second run's and a run with the discs the other way round, and Oddysee's emit writes what it wrote, byte for byte.
- The main volume is 100 a side, and the 16 level records are the same on both discs.
  Five enders share their base's archive, the two vaults', FeeCo Depot's, the Barracks' and Bonewerkz's, each naming a bank of its own at its base's depth.
- Every path resolves to a bank.
  Of Exoddus's 117, 13 carry a section and play through an ender's bank, one in the Mudomo Vault's, four in the Mudanchee Vault's, three in FeeCo Depot's, two in the Barracks' and three in Bonewerkz's;
  104 play through their level's own, the Brewery's 28 and the Mudomo Vault's 14 the most.
  Of Oddysee's 74, 23 play through Rupture Farms' bank and one through each of the three enders'.
  Two paths of a section place what asks: the Barracks' path 11, seven Mines, and Bonewerkz's path 14, two Mines and two detectors.
  The discs' destinations name the 13 under an ender's id alone, and two paths more under both their level's id and its ender's, FeeCo Depot's path 2 and Bonewerkz's path 9, which carry no section and play through the base's bank:
  the first places four Mines, whose red tick is one record and one body in both of FeeCo Depot's banks, and the second none of the four.
- The four are asked for under 21 pairs of an effect and a bank and keyed under every one, a tone each:
  `RedTick` under nine banks, by 233 Mines and 63 UXBs;
  `GreenTick` under the four where a UXB stands, the Mines', Necrum's, the Barracks' and the Brewery Ender's;
  `LCDScreen` under four, by 64 screens, 56 of them in the Mines;
  and `MenuNavigation` under four, by 20 detectors.
  A tone of an effect is one record in every bank but for its body's number and, for the detectors' in the Mines' bank, its second envelope word.
  No file is kept off, each effect playing its one body wherever it is keyed;
  the tones of 33 pairs are, the red tick's in five banks, the green's in ten, the screens' in seven and the detectors' in eleven, where nothing stands to ask.
- A type is taken to ask wherever one of it stands, which answers under two banks for what no placed object comes to ask:
  Oddysee's green tick under the Stockyards' bank, whose three UXBs are placed switched off, and Exoddus's detectors' effect under Bonewerkz's ender's, whose two detectors have no speed and never come to an end.
  Neither brings a body.
- The two discs hold 13 of the 15 banks the levels load, and `MONK`, the same bytes on both.
  `PVENDER` lies in disc 1's `PV.LVL` alone and `BRENDER` in `BM.LVL`, which disc 2 alone has, so the emit refuses either disc alone.
- The two games' bodies of each of the four are one size and decode to the same samples, 5,488, 6,244, 5,236 and 3,696, and differ in the 14 bytes that fill the block past the one they end on, 0x07 in Oddysee's and 0x77 in Exoddus's:
  eight files of 23,744 bytes, where the samples are four bodies'.
- By the model over the sidecar (`tools/voice_trace.py`), a tick at the volume of 35 the decomp has for its call is a side of 0xDE3, 13.3 dB under a full voice, the red at a pitch of 0x1000 and the green at 0x2000;
  a screen's effect at its row's own 6 is 0xC3, 38.5 under;
  and a detector's at its row's own 25 is 0xC99 at a pitch of 0x20D, 14.1 under, and 0x810 at the 16 a call asks for one at half scale.
- The emit refuses nothing of the four in either game.
  Asked of every row of each main table in every bank a level names, it would refuse 33 of Oddysee's 1,356 pairs, the wide roll of `Eating1` and `Eating2` in every bank and the first row's read off the pitch table in nine, and 107 of Exoddus's 1,830, the wide roll of seven rows in every bank and, by the refusal that is Exoddus's alone, the waterfall's tone of centre 133 in FeeCo Depot's two banks.
- In a page the hum's voices over the same ticks at the same two links are 264 and 135, and the Mines' first path, with a kept setting and every category shown, asks for no file.
- Of 898 single changes, 50 to the emit's reading of the discs, of a section and of what Exoddus's build reads signed, 761 to the committed sidecar, 32 to the folders, 30 to the curated file, 20 to the map and 5 to the page's games and the list beside them, the suites fail on 894, `test_sounds.py` on each of the 50 and `sounds.test.js` on 812.
  The four they pass change nothing that ships: a type more for the red tick that stands only where a Mine or a UXB does, three ways, and the word a section carries, which nothing reads.
  Of 26 more that make of one game alone a refusal the emit makes of both, `test_sounds.py` fails on every one.

Where the sketch was wrong:

- Exoddus's emit is no run over a disc: neither disc holds every bank, so it reads both and takes a bank from whichever copy of its archive holds it.
- A file named for its bytes is not shared by the two games where they hold one sound.
  The four differ in a block no voice comes to, and each game's folder holds its own.
- Exoddus's row needs no refusal of its own.
  The reader takes its four bytes signed, as the game does, so what a signed reading changes of a row is in the sidecar as the game has it or is refused with Oddysee's.

**The census of the calls for a sound** (`tools/sound_calls.py`, `tools/oddmap/soundcalls.py`, over `tools/oddmap/flow.py` and `tools/oddmap/objects.py`), the bar's reading of every later slice.
A run reads a game's executable and every overlay a path's record names with nothing run, finds the routines that play an effect by their shape from the table of effects down, and writes `tools/data/sound_calls_{ao,ae}.json`:
a row a call, told apart by the words of the routine it lies in and its place there, with what the call is handed as far as compiled code says it, a number, one of several, a roll by its ends or words for what is computed, the orders its routine takes the engine's dice in on the way to it, the objects it belongs to and the units that link it;
beside the rows, each effect they name as the disc's table has it, each path's overlays, and the types of record each overlay of factories builds.
When a call is made is in no row.

[docs/sound.md](../docs/sound.md) says what a row holds and does not, [docs/ps1-code.md](../docs/ps1-code.md) how the calls and their objects are found and what the reading leaves open, and `tools/tests/test_flow.py`, `test_objects.py` and `test_soundcalls.py` hold the readers over code assembled by hand and the committed tables to their shape and to the cache of the decomp's rows.

Run on the three base discs:

- Oddysee's executable and 27 overlays make 1,682 calls, 333 told apart in 154 routines, and Exoddus's executable and 48 overlays 4,054, 404 in 188, its 142 small overlays making none.
  A second run of each, Exoddus's discs handed the other way round, writes the same bytes.
- 284 of Oddysee's rows and 343 of Exoddus's give every sounding argument as a number, a word or a row;
  59 and 87 have one that is one of several, 21 and 30 one that is computed, and 22 of each a roll among their arguments.
  67 and 106 have `dice`:
  for 28 and 66 of them the census cannot tell the orders, their routine first calling one that takes the engine's dice on some way to the call, and the other 39 and 40 take the dice on the way, 15 and 21 of them in more orders than one and none in more than the table keeps.
- 302 and 375 belong to an object, 205 and 206 by a routine of the object's own table or its constructor.
  The 31 and 29 that belong to none are the menus', routines reached through a pointer, and objects that go by no name, Exoddus's grenade among them.
- The second slice's calls.
  A UXB's update hands the plain call the green tick or the red at a volume of 35, its constructor the green, and the routine at its slot 13, in Exoddus 14, either, all at 35;
  a Mine's update the red at 35;
  an LCD screen's update its effect at 0, which asks for the row's own, 13 in Oddysee and 6 in Exoddus, after a roll between two of the screen's fields on one of its two ways to the call;
  and a detector's update its blip at 0, the row's 50 and 25, and `Zap2` at 45, Exoddus's blip alone through the call that sides a sound by the camera.
  None rolls a volume or hands a pitch, and the own pitch of each of the five rows is none.
- The records the console never builds, by the tables:
  13 of Oddysee's 28 hint flies, [108](item-108-unbuilt-hint-flies.md)'s, four of its 51 Bats, six of its 45 LCD screens and 18 of its 137 Doors stand on paths whose factories make nothing for them, and of Exoddus's one of five Abe starts and 15 of 452 Doors.
- Of 1,568 single changes made by rule to the three modules their tests fail on 1,550, and the 18 they pass cannot show:
  nine move an address or a mask by a bit that alignment or a shift drops, eight a default, a bound or a depth past what any routine reaches, and one drops the slots a state of the pass is kept in, which changes nothing it answers.

**A brain states its sounds** (`SOUNDS` and `sound` in `public/js/engine/patrolkit.js`, `public/js/engine/hintfly.js`), so that what the port sounds can be read off the engine with no page run.
Each sound a brain makes stands in `SOUNDS` under the brain's name as the game's own call for it:
the game, the record whose object asks, the effect's word, the rolls its code makes on the way that are none of the call's arguments, and a volume and a pitch, each a number or a roll's two ends, the pitch left out where it is the brain's own to give.
A brain asks through `sound`, which rolls a volume stated as a roll and hands the engine's player the rest, so the volume and the pitch a sound is asked at are its statement's.

The hint fly's three are stated so, a looping swarm's, a bound fly's and the one on its dot, and asked as before:
`tests/unit/hintfly.test.js` holds its runs unchanged, `npm run pixels` draws alike against the parent, and `tests/unit/motion.test.js` holds `sound` by a brain of its own.
A page at the parent and at the change asks alike, tick for tick: 18,392 times over 3,000 ticks of each of the 28 swarms, and 30,212 with each chanted, 17,147 of those a bound fly's or a dotted one's.
[docs/viewer-sound.md](../docs/viewer-sound.md) says what a statement holds.

**Every stated sound held to the census** (`tests/unit/soundcalls.test.js`).
For each shipped record whose rules give it a brain that states a sound, every statement is to be a call the game's table has under the record's object, in the executable or in the overlay of classes the record's path loads:
the effect, the volume as a number or a roll's ends, the pitch the call hands or, where it hands none, the two ends of the effect's own row, and the statement's rolls as one of the orders the row's dice are taken in;
a pitch left to the brain is to be one the row has computed.
No module but the kit takes the engine's player, and every sound a shipped record asks for over its first 240 updates is one its own statements make, in effect, volume and pitch.

A record whose path's factories build nothing for it is listed in the test by path and count, and a record unlisted or a listing with no record fails:
the list is [108](item-108-unbuilt-hint-flies.md)'s 13 hint flies, on ten paths.

What the test cannot hold is when a brain asks, and that it makes the rolls it states ahead of a call, which a brain's runs hold where a model answers them, as the hint fly's do.

- The hint fly's three statements fit its two rows, in the eleven overlays that link its class:
  a looping swarm's the plain call, after a roll of 0 to 100 and then the volume's of 18 to 24, at the row's own pitch of -127 to 127, and a bound fly's and the dotted one's the call at a pitch, after the roll of a hundred and a volume's of 24 to 30, at a pitch the row has as none or computed.
- Of 89 single changes, to a statement in each thing it says, to how the brain and the kit ask, to the committed Oddysee table a row, an argument, an owner, a unit, a path or a factory's build at a time, and to how a brain could ask with no statement, the test fails on 76, and the hint fly's runs, `motion.test.js` or `soundmix.test.js` on 11 more, which change what is asked and not what is stated.
  The two that pass change no sound: the dotted fly's pitch of none left to a brain that gives none.


**A statement names its routine** (`SOUNDS` in `public/js/engine/patrolkit.js`, `public/js/engine/hintfly.js`, `tests/unit/soundcalls.test.js`), ahead of the second slice's askings:
a motion detector's blip is one effect at one volume through the plain call in Oddysee and through the call that sides a sound by the camera in Exoddus, which no statement could say.

A statement holds `routine`, the call its sound is made through by the census's word for it, `plain`, `pitched` or `camera`, and fits a row of that routine alone, where one whose pitch was its row's own fitted the plain call and the call by the camera alike.
The hint fly's three name theirs, a looping swarm's the plain call and a bound fly's and the dotted one's the call at a pitch, and are asked as before, a routine being nothing the engine's player is handed.

Of 14 single changes to the three statements and to the test's reading of a routine the test fails on 13, and the one it passes cannot show: a routine the test does not read fits no row.
[docs/viewer-sound.md](../docs/viewer-sound.md) says what a statement holds.

**A record with no brain asks by the tick** (`ASKS` and `resolveSounds` in `public/js/engine/motion.js`), the way the second slice's cycles are to say what they sound.
`ASKS` holds, under a cycle's kind, what the update of such a record asks the engine's player for at a tick, one of the statements the kind makes in `SOUNDS` or nothing, and `resolveSounds` answers a record of a kind that asks as it answers a brain's:
the askings of the tick asked and the two before it, from the first update on and none ahead, each made through the kit's `sound` so that an event is the player's own, in the scene's generation, the patrols on or off.
The page hears and draws as it did.

`tests/unit/motion.test.js` holds the answer over a cycle of its own and `tests/unit/soundmix.test.js` that a pass hears and cuts such a record as it does a brain's, and the two fail on each of 23 single changes to the answer;
[docs/viewer-sound.md](../docs/viewer-sound.md) and [docs/viewer-motion.md](../docs/viewer-motion.md) say the rest.

**The UXBs' ticks** (`uxb` in `ASKS` and `SOUNDS` of `public/js/engine/motion.js`, `uxbCycle` in `public/js/rules/hazardrules.js`), the first of the second slice's askings.
An armed UXB's light asks for its tick as both games' update does:
as it sets the tick light, on the third update of every twelve, through the plain call at a volume of 35, for `GreenTick` where the light coming on is green and for `RedTick` where it is red.
Before a pattern's first green, where the console asks by the flag its constructor leaves as its allocator hands it, that is the red tick, the tick of the light the map draws.

The cycle carries its game, so a record asks by its own game's statements, and `tests/unit/soundcalls.test.js` holds a cycle's statement to its object's update's own row of the census, to numbers alone, and what every shipped record of such a kind asks by, through eight seconds of updates, to its own kind and game.

`tests/unit/motion.test.js` holds placed UXBs of both games to the ticks the discs' update asks on, and [docs/viewer-motion.md](../docs/viewer-motion.md), [docs/viewer-sound.md](../docs/viewer-sound.md), [docs/sound.md](../docs/sound.md) and [docs/testing.md](../docs/testing.md) say the rest.

Measured:

- Beside the discs' run of the UXB's update (made again against this tree:
  the constructor from each record's bytes and the executable's pass over the animations, 600 ticks), the cycle asks tick for tick what the update asks with the flag set, for every armed UXB the games place:
  800 askings of Oddysee's 16 and 3,100 of Exoddus's 62, each at 35.
  With the flag clear the two differ before a pattern's first green and nowhere else, for the 6 and the 50 whose pattern opens on a digit of two or more.
- In a page with the setting kept and woken by a key, the suite's Chromium on a muted device, over 300 ticks:
  on the screen of To the Board Room that holds a UXB and ten Mines (`#AO/R6/6/1464/1200/1.00`) the path's four lights ask 100 times, 68 for the red tick and 32 for the green, no voice starts and the page asks for the sidecar alone;
  in the Barracks' Block 2 Worker Camps (`#AE/BA/5/3559/1420/1.00`) eleven lights ask 275 times, no voice starts and no file is asked for;
  and at the Free-Fire Zone's hint (`#AO/E1/1/5476/186/1.00`) 66 voices of the hum start, the console clean in each.
- `npm run pixels` draws alike against the parent.
  Of 40 single changes to the four statements, to how the cycle asks and to the game its rule hands it, the two tests fail on every one, and the census's test on each of the update's rows taken out of either table.

**The Mines' ticks** (`mine` in `ASKS` and `SOUNDS` of `public/js/engine/motion.js`, the two Mine rules of `public/js/rules/hazardrules.js`), the second of the second slice's askings.
A Mine's body runs a cycle of its own, which moves nothing and says what the Mine's update asks for:
`RedTick` through the plain call at a volume of 35, at either scale, on every update that finds the body on its loop's second frame.
Each Mine's asking is stated as if it held the game's word for the Mine that sounds; which Mine of a screen does is the hearer's.
`tests/unit/motion.test.js` holds placed Mines of both games, at both scales, to the updates the discs' own update asks on, with the frame the body shows the tick before, and `tests/unit/soundcalls.test.js` the two statements to the `Mine` rows;
[docs/viewer-motion.md](../docs/viewer-motion.md) and [docs/viewer-sound.md](../docs/viewer-sound.md) say the rest.

Run on the three base discs, in `tools/oddmap/r3000.py`:

- Oddysee's executable and each overlay of Exoddus's two discs that holds the class, 24 by name and 35 images, built every Mine its game places, 152 and 233, from the record's own bytes by its constructor, under the record's own level and path, with the two constructors beneath it and the set-up of its two animations run over the chunks their frames are cut from;
  its update then ran 400 ticks, the first on the frame after the one it was built on, with nothing colliding, no event out, the word that names the Mine that sounds free and the Mine on the camera's window, and after each update the executable's own pass over the animations stepped the two the set-ups had listed.
  A decode was given no room in video memory, so it stepped a frame and unpacked nothing.
  Every image leaves a Mine alike.
- An animation is built on no frame with a count of one.
  The first update finds the body so, the pass after it stands the body on its first frame for four ticks, and updates 6, 7, 8 and 9 find the second:
  every Mine asks on those and on four running of every eight from there, 199 times in the 400 ticks, 30,248 askings of Oddysee's Mines and 46,367 of Exoddus's, and on no other update.
  The flash steps a frame every other tick beside it.
- Every asking is handed the red tick at a volume of 35, with no object in Oddysee and a scale of one in Exoddus, whatever the Mine's scale, 20 of Oddysee's and 12 of Exoddus's standing at half.
  No run left a Mine to go, and each ended with the word on its Mine.
- Run a camera at a time, the Mines of its list built in the list's order and updated in it from a free word, in Oddysee's executable and one overlay of Exoddus's:
  on each of the 54 cameras of Oddysee's that hold a Mine and the 62 of Exoddus's, 30 and 48 of them holding several and the fullest 10 and 17, the first listed alone asks and the word ends on it.
  With the first listed stood off the camera's window, none of an Oddysee camera's asks, the first holding the word, and the second listed of an Exoddus camera's does.
- The cycle asks tick for tick what every run of a Mine alone asks.
  In a page with the setting kept and woken by a key, over 300 ticks on the screen of To the Board Room that holds ten Mines (`#AO/R6/6/1464/1200/1.00`), the path's 22 bodies and four lights ask 3,356 times between them, 32 of those for the green tick, no voice starts and the page asks for the sidecar alone;
  on the screen of the Brewery's Zulag 13 that holds seventeen (`#AE/BR/20/934/380/1.00`) the path's 17 bodies ask 2,516 times, no voice starts and no file is asked for.
- `npm run pixels` draws alike against the parent.
  Of 29 single changes to the two statements, to how the cycle asks and to the two rules, the two tests fail on every one, and the census's test on the update's row taken out of either table.

Where the sketch was wrong:

- A Mine does not tick once a loop of its body.
  The update asks on every update that finds the second frame, which stands four ticks: four askings running, a tick apart, of every eight.
- A Mine's body is no plain loop to the engine: with nothing but its animation to tell it by, it runs a cycle of its own that draws as the loop did.

**The motion detectors' blips** (`laser` in `ASKS` and `SOUNDS` of `public/js/engine/motion.js`, the detector's rule in `public/js/rules/hazardrules.js`), the third of the second slice's askings.
A sweeping detector's laser asks for `MenuNavigation` on the update after the one that brings it to rest at an end, at the far end and the near in turn, at a volume of none, which asks for the effect's own:
Oddysee's through the plain call and Exoddus's through the call that sides a sound by the camera, which each game's statement says by its `routine`.
The two of Bonewerkz's Executive Office Approach, which have no speed, are on no cycle and ask for nothing.

`tests/unit/motion.test.js` holds placed detectors of both games to the ticks the discs' update asks on, at either end, and `tests/unit/soundcalls.test.js` the two statements to the `MotionDetector` rows, Oddysee's the plain call's and Exoddus's the camera's;
[docs/viewer-motion.md](../docs/viewer-motion.md) and [docs/viewer-sound.md](../docs/viewer-sound.md) say the rest.

Measured:

- Beside the discs' run of the detector's update (made again against this tree with what each call is handed kept:
  every placed detector built by its constructor and run 1,200 ticks in each overlay that holds the class, two of Oddysee's and fifteen of Exoddus's over its two discs), the cycle asks tick for tick as every run does:
  238 askings of Oddysee's 12 and 324 of Exoddus's 18 that sweep.
  Every asking is handed a volume of none.
  Oddysee's goes to the plain call (0x8003897c) with no object, and Exoddus's to the call by the camera (0x80045b1c) with the detector's own scale, one in every run, and the direction the run answered the game's question of the camera with, the camera's own screen.
- A volume of none reaches `spu.js` as the row's own:
  through `voices` an asking of the detector's at 0 comes to the voice that the same asking at the row's 50 comes to and not to the voice of one at 51, in each of the Stockyards' two banks a side of 0x9EB at a pitch of 0x20F.
  `keyed` takes a volume of none for the row's, and `hearing.js` hands on the volume asked as it is for every effect it tests.
- In a page with the setting kept and woken by a key, over 300 ticks:
  on the screen of Free-Fire Zone IV Revisited that holds three detectors and two Mines (`#AO/E2/4/3512/240/1.00`) the path's six lasers ask 40 times, no voice starts, and the page asks for the sidecar and the hum's body, which its level's bank plays for a swarm on another screen;
  in the Mines' Tunnel 6 (`#AE/MI/5/984/650/1.00`) eight lasers ask 36 times, no voice starts and no file is asked for.
- The steps of a sweep are one function for what is drawn and what is asked: `npm run pixels` draws alike against the parent, and the tests of the drawn cycle stand untouched.
  Of 32 single changes to the two statements, to how the cycle asks, to the sweep and to the game its rule hands it, the two tests fail on every one, and the census's test on the update's row taken out of either table.

**A sidecar says its game** (`sidecar` in `tools/oddmap/sounds.py`, `public/sounds_ao.json`, `public/sounds_ae.json`, `loadSounds` in `public/js/data/data.js`, `committed` in `tools/voice_trace.py`), ahead of the port of Exoddus's law, which is to voice a sidecar by its own game's law and by no other.
The emit writes `game`, the game's key, at the head of the sidecar;
the loader refuses a sidecar that says another game than the one it was asked for, as it refuses one of another shape;
and the trace refuses to print one.
`tools/tests/test_sounds.py` holds the emit and each committed sidecar to its game, `tests/unit/sounds.test.js` each sidecar to the game its file is named for, `tests/unit/data.test.js` the loader and `tools/tests/test_voice_trace.py` the trace, and [docs/builder.md](../docs/builder.md) and [docs/sound.md](../docs/sound.md) say what is carried.

Run on the three discs:

- `sounds_ao.json` is 17,626 bytes and `sounds_ae.json` 14,461, each the file it was with the one line more, and no body moved.
  A scratch build's files are the committed ones, as are a second run's and Exoddus's with its discs the other way round.
- Of 18 single changes, to the emit's line, to the two committed sidecars, to the loader's test and to the trace's, the four tests fail on 17.
  The one they pass, a loader that takes Oddysee's key for every game's, fails `tests/unit/data.test.js` where the page asks for both games' sidecars.

**Exoddus's law in the port** (`public/js/engine/spu.js`, `voices` in `public/js/chrome/soundmix.js`, `tools/voice_trace.py`), the port the second slice needs.
`spu.js` voices either game's sidecar by that game's law, and is told the game by the sidecar:
`keyed` and `asked` take the sidecar whole with an effect's word and read its `game`, so no caller hands the game beside the sidecar, and one that names no game the port knows is refused.

Beside Oddysee's law stands each term of Exoddus's that a port can meet:
its mono player's hold of a volume from 1 and its row's own volume read signed;
the note and a tone's volume, centre and shift read signed as a voice is keyed;
the two sides left unsquared, their product taken by its low 32 bits;
and the call above the player, `asked`, which takes a volume of none for the row's own and asks two thirds of whichever stands for an object at half scale, where Oddysee's asks two thirds of the row's own alone.
A voice keyed at a pitch of none is answered like any other, at a rate of none.

The trace prints a call for an object at half scale (`--half`).
Nothing a visitor hears moves: the hum is voiced as it was.

`tests/unit/spu-law.test.js` holds the port over both sidecars and over tones of its own and `tests/unit/soundmix.test.js` that a pass voices an asking by its sidecar's game, `PortLiterals` (`tools/tests/test_spu_law_literals.py`, `test_soundmix_literals.py`) holding the numbers of both to the models' runs, and [docs/viewer-sound.md](../docs/viewer-sound.md) and [docs/ps1-code.md](../docs/ps1-code.md) say the rest.

Measured:

- The port beside the model, over the three discs as the emit reads them:
  every row of each main table that the emit would take, in every bank a level or its ender names, 1,323 pairs of a row and a bank in Oddysee's twelve banks and 1,723 in Exoddus's fifteen, through the call and the player at 144 volumes for an object at full scale and at half, and changed to every pitch of the row's own range and to 24 more.
  That is 436,383 calls of Oddysee's, keying 245,966 voices, and 551,764 of Exoddus's, keying 433,275.

  With them the law's functions over tones made up, every centre and nine shifts and every shift and nine centres at every note of a byte, every volume and ten pans and every pan and seven volumes of a tone at every volume of a byte, a volume held from each game's least, two thirds of every volume of sixteen bits and more, and what a call asks its player for over rows of 64 own volumes:
  19,754,264 comparisons of Oddysee's law and 19,985,245 of Exoddus's.
  Nothing differs, and each of three single changes to the port, to the hold, to the signed byte and to the square, does.
- Over those pairs no tone is keyed at a pitch of none or changed to one within its row's range, the lowest keyed being 0x80;
  the waterfall's tone in FeeCo Depot's two banks, which the emit refuses, is the only one either game's levels key so.
  In the suite's Chromium a source at a rate of none stands on its buffer's first frame for as long as it is rendered and does not end.
  Chromium 151, Firefox 153 and WebKit 26.5 play one so where that frame is silence, as the first frame of every buffer the map and a press draw is, Firefox playing a first frame that is not silence as a slow drift away from it.
- In a page the hum's voices over the same ticks at the same two links are 264 and 135, each path asking for the files it asked for, and the Mines' first path asks for none.
- Of 71 single changes to the port's law, every term in which the two games part and the telling of the game among them, the two unit tests fail on 69, and the two they pass cannot show:
  a shift's count cut down as a signed number, and its cut to sixteen bits, where the count is held to fifteen either way.
  Of 47 to the model's law the tie fails on 44, and the three it passes are what the port leaves out:
  a blank's hand-over of a side in fifteen bits, and a row's program and note, with the tones a note keys, read signed.
  Of 50 to the numbers and the calls of the two unit tests the tie fails on every one.

Where the sketch was wrong:

- The slice's linear law is not all a port of Exoddus's voice has of its own.
  The call above the player parts too, in what it takes a volume of none for and in which volume it lowers for an object at half scale, so the port has the call, where it had the player down.
- `keyed` takes a sidecar and an effect's word where it took a row, the game being the sidecar's to say.
- A voice keyed at a pitch of none is no refusal.
  The console keys it, silent on its body's first samples and holding a voice, and the port answers it at a rate of none, which never ends by itself: what plays it is to let it go by its pool.

**The allocator in the port** (`pool`, `allot` and `blank` in `public/js/engine/spu.js`), for the pool of 24 voices the second slice keeps the effects in and for the music's own.
`allot` is the library's allocator as `tools/oddmap/voice.py` has it, one function over a pool its caller keeps:
the first voice that is off and silent;
else, of the voices whose priority is no higher than the tone's, the lowest in priority, then in level, then the one keyed longest ago;
none where every voice ranks higher.
The voice it gives is left as a key-on leaves one, on, at the level a keyed voice is taken to stand at, of the tone's priority and of no age, its silence forgotten, and every voice a tone can be given is a key-on older.
The tone's priority is read by the pool's game, signed in Exoddus's, and Exoddus's mask of reserved voices is the pool's, at none.

`blank` is what the model's vertical blank does to a pool: it takes the level the caller says of each voice and lets go of a voice that has stood silent through the library's round.
A pool is made for the game a sidecar says it is (`pool`), so the effects' pool and the music's each call the one function with a pool of their own.
Nothing a visitor hears moves.

`tests/unit/spu-pool.test.js` holds it over 42 pools of its own, `PortLiterals` in `tools/tests/test_spu_pool_literals.py` each of those runs to the model's `World`, and [docs/viewer-sound.md](../docs/viewer-sound.md) and [docs/ps1-code.md](../docs/ps1-code.md) say the rest.

Measured:

- The port beside the model over 20,000 pools made up at random, half of them under a mask and 10,032 of Exoddus's, each of 24 voices stood at random and put through up to 40 steps:
  225,706 tones, 15,101 of them given none and 49,413 a voice that was on, and 1,860,399 blanks, with the place given and every voice's record compared after every step, 39,830,819 words.
  Nothing differs, and each of five single changes to the port does.
- Of 91 single changes to the port's allocator, its blank and its pool, every clause of the rule among them, the unit test fails on 89, and the two it passes cannot show:
  a tie of priorities tested as no higher than the bar, which only a voice that is not under the bar reaches, and the age of a voice that wins by its age kept unsigned, such an age being above none.
  Of 60 to the model's allocator, its blank and what its key-on leaves a voice, the tie fails on every one.
  Of 24 to the unit test's runs and its reading of them the tie fails on 22, and the two it passes move a step to where port and model answer as before.

Where the sketch was wrong:

- The console's allocator is not all a pool takes of the library.
  A voice is free only once a blank has let it go, and a voice given is on only as the key-on marks it, so the port has the blank's letting go beside the allocator and leaves the voice it gives keyed.
- A voice's level is its caller's to say and not the allocator's to test, so what the test of the level tells apart before the envelope lands is settled where the pool is kept:
  a caller that says an ended voice silent has it taken ahead of the sounding voices of its priority, and given first once the round has let it go.

**Every body the site ships in the port's test** (`tests/unit/spu.test.js`, `PortLiterals` in `tools/tests/test_spu_literals.py`).
The port's test decoded two bodies off the site, the hint fly's, and the eight more that the second slice's emits brought, four a game, were held by their names and sizes alone.
A table of every body the two sidecars name holds the port's decode of each to the samples of `tools/oddmap/spu.py` and the grid a browser plays of it to the model's voice, and the tie makes each of those runs over its own game's tables and counts the rows against the bodies the site ships.
The two games' bodies of each of the four effects decode alike, sample for sample, as their emit found.
Of 11 single changes to the two tables the tie fails on every one.

**The LCD screens' model and its check** (`tools/oddmap/lcd.py`, `tools/lcd_verify.py`), ahead of the second slice's sounds, which were to take when a screen ticks from the decomp.
On the PlayStation a screen's update asks the executable where its message is cut at the panel's right edge, the first character whose pen has come to the edge or else the message's end, and asks for its sound as that place moves onto anything but a space, Oddysee at every such move and Exoddus at every other move, a move onto a space counted.

The model is a screen as its constructor leaves it and its update a tick at a time, the step, the character carried off, the next message by a pick of the dice and the fixed one by turns, with the executable's measure of a character and its cut of a message beneath.

The check finds the constructor and the update in an overlay by their shape, from the table of messages, runs them in `r3000.py` beside the model, a screen at a time in the memory the disc loads, and compares every field after every tick, with the dice's cursor and what the game's call for a sound is handed, holding the update to store nowhere else in the screen.

`tools/tests/test_lcd.py` holds the model over a font and messages of its own, the finder over a synthetic overlay and executable and the check's run to a console that answers as the model does and is told a lie at a time, and [docs/ps1-code.md](../docs/ps1-code.md) and [docs/format-gotchas.md](../docs/format-gotchas.md) say the rest.

Run on the three base discs:

- The discs' code and the model agree on every field after every tick in each of the seven overlays of Oddysee's disc that hold the routines and that its paths load, and in each of the fifteen of Exoddus's two, ten by name.
  An Oddysee overlay runs the 45 screens the game places and 47 made up, 241,538 ticks, in which the cut moves 25,912 times and 18,353 of the moves ask, 604 of them at a message's end;
  an Exoddus one the 64 placed and 84 made up, 335,796 ticks, 78,677 moves and 27,706 askings, 822 at an end, with 27,852 moves left unasked on an even one.
  Every text of each table is shown, 38 and 70, in 8.6 billion instructions in all.
- For every asking the engine's player hands the library's key-on the row's own volume, 13 a side in Oddysee and 6 in Exoddus, takes no byte of the dice and changes no voice's pitch.
- Oddysee's cut finds a button's glyph 84 past its code, as the decomp's draw has it for the PC build's font, and so 9 across, where the codes 0x08 to 0x0f are drawn 14 to 19:
  the ticks after such a button come early on nine of the 25 Oddysee screens that show anything.
  The first screen of Rupture Farms' Before Packaging (`#AO/R1/15/1456/175/1.00`) asks on tick 87 where the drawn widths would have 91.
- 20 of Oddysee's 45 screens and 4 of Exoddus's 64 hold blank messages alone.
  The console asks once of each it builds, at the first update, a blank message's end being all there is of it:
  14 of the 20, the six on path 16 of Rupture Farms Return standing where no factory builds one, and the 4.
  Four of Oddysee's other screens and five of Exoddus's open on a blank message and ask at their first update too.
- A button code past the twelve the font draws is measured past the font's table, where Exoddus keeps the count of the screens that share its font and the font's record.
  No message carries one, and the model refuses it.
- Of 132 single changes to the model the check fails on 119 and `test_lcd.py` on every one.
  The 13 the check passes cannot show:
  seven are refusals and their bounds, and six the discs cannot tell apart, the font's z being as wide with its gap as a space, every entry Oddysee's cut could find a button at being 9 across, the check's seeds being bytes, Oddysee's record holding no switch, no camera standing 32,768 units from a panel, and Oddysee's code keeping no word for its moves.

  Of 134 made by rule to the check's console the run on the discs fails on 111 and the suite on 13 more;
  the ten both pass change what nothing compared reads, where spare memory points, what a constructor is handed of its record's place, what a palette's room and the key-on are answered with and the value a switch is written on with, or Oddysee's offset, which moves both edges alike, the reset between a worker's screens, and a guard no disc trips.

  Of 305 made by rule to the rest of the check, the finder and the readers the suite fails on 302, the three it passes moving a scan or a mask past what alignment lets show.
- `tools/hintfly_verify.py` prints what it printed before the reader of the table's place was parted from `lead_table` in messages.py.

Where the sketch was wrong:

- The slice took when a call fires from the decomp, and an LCD screen's is the PC build's there:
  the decomp's Oddysee cut answers the last character short of the edge and never the end, and its Exoddus one the text's start once all of it is short of the edge.
- The slice's one-shots take no dice, and the tick takes none, but its update picks the next message on one of its two ways to the call, so which ticks follow a message's end hang on the dice.
- A screen that shows nothing is not silent on the console.

**The LCD screens' brain says its tick** (`public/js/engine/lcd.js`, `tools/lcd_trace.py`, `PortLiterals` in `tools/tests/test_lcd.py`), the fourth of the second slice's askings and the one a brain makes.
After its step the `lcd` brain finds where the console's executable would cut its message, by the cut's own measure of a code, and where that place has moved asks for `LCDScreen` through the kit's `sound`, by a statement a game that `soundcalls.test.js` holds to the update's row of the census:
the plain call at no volume, which asks for the row's own, and no pitch.
The pick of the next message stays the brain's own roll, a statement saying a roll by numbers alone.
A screen under a release's font that reads its codes its own way asks for nothing.
No roll moved and nothing draws otherwise.

`tools/lcd_trace.py` prints the model's runs over what the site ships, `tests/unit/lcd.test.js` holds the brain to them, and `PortLiterals` makes the same runs and looks the test's numbers up;
[docs/ps1-code.md](../docs/ps1-code.md), [docs/viewer-sound.md](../docs/viewer-sound.md) and [docs/viewer-motion.md](../docs/viewer-motion.md) say the rest.

Measured:

- The brain's scroll needed no correction.
  Over every screen that shows anything, 25 of Oddysee's and 60 of Exoddus's, its step, its place in its message, the message's length, its palette, its turn and its dice's cursor after each of 4,000 ticks are the model's, the model's cursor moved three bytes for every glyph the map draws, and so is every asking.
- The test holds four screens through 1,000 ticks, 114, 95, 88 and 82 askings, and every screen through 1,500: 4,337 askings of Oddysee's 25 and 7,793 of Exoddus's 60.
- In a page with the setting kept and woken by a click, the suite's Chromium, over 105 ticks of the scene:
  the first screen of Rupture Farms' Before Packaging (`#AO/R1/15/1456/175/1.00`), the one there that opens on a blank message (`#AO/R1/15/9560/657/1.00`) and one of the Mines' Tunnel 1 (`#AE/MI/1/1261/635/1.00`) each ask on the ticks of the model's trace of it, read a frame at a time through `resolveSounds` and none more than two ticks after its stamp;
  no voice starts, Oddysee's page asks for the sidecar alone and Exoddus's for no file, the console clean in each.
- `npm run pixels` draws alike against the parent.
- Of 68 single changes to the brain's new code the unit tests fail on 64, and the four they pass change no asking:
  Oddysee's statement used for both games, which ask alike, a pitch of the brain's own handed with a statement that states one, a word Oddysee flips and never reads, and a blank message kept as one space.
  Each of 76 single changes to the numbers the test holds of the model fails the tie, and of 131 made by rule to the trace its tests fail on 127, the four they pass being the tool's own path, its call as a script and the address its first message is laid at.

Where the sketch was wrong:

- `resolveSounds` was to read the slice's one-shots off the tick.
  An LCD screen's tick hangs on its step, its message and its font, so it is an event of its brain's, as the hint fly's hum is.
- A statement cannot say the roll on the way to the screen's call, whose ends are two fields of its record: the brain makes it, as it did, and the statement fits the row's way that rolls nothing.
- The map cannot tick a screen whose messages are all blank, having no record of it, where the console ticks each one it builds once.

**The effects' pool in the pass** (`soundPass` and `quietPass` in `public/js/chrome/soundmix.js`), the pool of 24 voices the second slice keeps the effects in.
A pass gives each tone it is to start a place of the library's 24 by the console's allocator (`allot` in `spu.js`), at the tone's priority, and plays its voice on the bus under that place:
a tone given none is not played and is counted, and one given the place of a voice still held takes it, what was keyed there cut.

The pool lives on the engine's ticks, two of the console's blanks to a tick, run ahead of a pass's voices:
a voice is taken to sound from its tick through its body's length at its rate, at the one level a keyed voice is taken to stand at, to be silent from the first blank at or past its end and to be let go by `blank`'s round, and a record cut is silent to the pool from its cut.
The pool starts over where the scene's ticks began again, with a sidecar of another game and after a quiet pass.

Nothing a visitor hears moves: every tone of the hum is given a place.
`tests/unit/soundmix-pass.test.js` holds it by the keys a mixer is asked to play and to cut, and [docs/viewer-sound.md](../docs/viewer-sound.md) says the rest.

Measured:

- The pure pass a tick at a time on a mixer that keeps what is asked of it, over 1,800 ticks on the screen of each of Oddysee's 28 swarms:
  11,051 askings heard and 10,659 voices started, the 392 of Scrabania Escape's swarm keying nothing, seven sounding at once at the most and eight held, none refused and no place taken.
- In a page with the setting kept and woken by a key, the suite's Chromium run headless, over 300 ticks at the Free-Fire Zone's hint (`#AO/E1/1/5476/186/1.00`) and at Monsaic Lines' fifth path (`#AO/L1/5/2490/734/1.00`):
  everything the page asks of its effects' bus, each voice with its buffer, rate, sides and key, is what the pure pass asks over the same frames, line for line, 66 voices at each, the console clean.
- Of 61 single changes to the pool's keeping, every clause of it and each call that joins the pass to the allocator and its blank among them, the unit tests fail on 58, and the three they pass cannot show:
  a pool made at tick none and blanked up to its first pass, which moves the round by an even count of blanks;
  a sounding voice said to stand at half the level, which takes it ahead of a voice the pass keyed as its age already does;
  and a memo made with no word for its pool.

Where the sketch was wrong:

- The pool cannot be kept by the audio's own `ended`:
  a pass is pure, stepped on an offline context by a render and on no context by its tests, so a voice's end is reckoned from the tick it was keyed at and its body's own length.
- A voice is not free as its body ends.
  The library holds it, on and silent, through its round of blanks, seven and a half or eight ticks, so a pool holds more voices than sound, and a tone that finds none free takes a held one only by the allocator's rule.
- A voice is played under its place in the pool, where the hum's was played under its record, so a record's voices are cut place by place.

**A path's bank in the page** (`bankOf` in `public/js/chrome/soundmix.js`, `standing` in `public/js/chrome/sound.js`), ahead of Exoddus's sounding.
A path sounds through its level's own bank, or through the bank of the ender the sidecar lists under its level where the path carries a `section`, and the page keeps the bank and the bodies it plays by the path in hand, where it kept them by the level.
`tests/unit/soundmix-pass.test.js` holds the rule over the shipped paths, Exoddus's 117 by the count that sound through each of its fifteen banks, 13 of them through an ender's, and over levels with no ender, and fails on each of nine single changes to it.

**What ticks, heard in both games** (`public/js/engine/hearing.js`, `hear` in `public/js/chrome/soundmix.js`, `SOUND_FILES` in `public/js/data/data.js`, `public/js/chrome/sound.js`, the setting's description in `public/index.html`), the rest of the second slice.
With "Sound effects" on, a visitor is played the ticks of both games' armed UXBs and Mines, the ticks of their LCD screens and the blips of their motion detectors, and Exoddus sounds.

`hearing.js` has a test for each of the four effects, heard whole on its object's own screen and nowhere else;
`hear` passes over every Mine but the first the path lists on its screen;
`SOUND_FILES` names Exoddus, so the page asks for its sidecar and for the bodies a path's bank plays;
and the line the setting's row had for a game that did not sound is gone with the branch behind it.

`tests/unit/hearing.test.js` and `tests/unit/soundmix.test.js` hold who hears each, over shipped screens of both games, `tests/unit/soundmix-pass.test.js` the voice each comes to, `tests/unit/soundcalls.test.js` that no shipped record at half scale states a call handed its object's scale, `tests/unit/data.test.js` the games asked for, and `tests/browser/sound.spec.js` the wiring;
`PortLiterals` in `tools/tests/test_soundmix_literals.py` holds the voices, the files and the screens' ticks to the models' runs.
[docs/viewer-sound.md](../docs/viewer-sound.md), [docs/viewer.md](../docs/viewer.md) and [docs/testing.md](../docs/testing.md) say the rest.

Run on the three base discs, in `tools/oddmap/r3000.py`:

- A UXB's update makes one call ahead of its call for a tick, handed the UXB's own point, and asks for the tick only where that call answers that the point is on the camera's window.
  Over every armed UXB the games place and ten of patterns made up, each built by its constructor with the flag clear and set and run 60 ticks:
  260 such calls in Oddysee's executable and 720 in each of nine overlay files of Exoddus's two discs, with as many askings where the call is answered yes and none where it is answered no.
- The Mines a camera at a time, again:
  on each of the 54 cameras of Oddysee's that hold a Mine and the 62 of Exoddus's the first listed alone asks, and the Mine the map hears, the first the path lists on a screen by the painter's camera, is the first of the disc's own list for that camera on all 116, as is the whole order.
- A placed motion detector dies at a screen change in both games:
  Oddysee's own routine for one, in its two overlays, sets the bit that ends an object and tests nothing, and Exoddus's, in fifteen overlay files, sets it where its search for the detector's owner finds none, which run as the disc's own code over the memory the disc loads finds none for a placed detector's owner.
  An LCD screen's routine sets the bit and tests nothing, over every placed screen in each of the eight overlays of Oddysee's and the fifteen of Exoddus's that hold it.
- Exoddus's call that sides a sound by the camera (0x80045b1c), run with its two players answered:
  for the camera's own screen it hands the mono player the row at the volume given, a volume of none being the row's own, 25 for the detectors' effect, and two thirds of either for an object at half scale, 16;
  for the screen above or below, two thirds of that;
  for the one to the left or the right, the player at two sides at two thirds and two ninths;
  and for any other direction it calls neither.
  Oddysee's (0x80038b90), run the same way, takes two thirds and two ninths of the volume it is given and nothing of its row, so a volume of none goes to its players as none whatever the direction, where the mono player takes none for the row's own.

Measured:

- Over 18,000 ticks on each screen that holds a record that sounds, 109 of Oddysee's and 138 of Exoddus's, the pure pass on a mixer that keeps what is asked of it:
  674,845 askings heard of Oddysee's and 668,722 voices started, the rest keying nothing in their level's bank, and 748,374 of Exoddus's, each a voice;
  eleven voices sounding at once at the most in Oddysee and sixteen held, where a swarm hums beside a Mine, and six and eleven in Exoddus;
  none refused and no place taken.
  With every swarm chanted to throughout, Oddysee has fourteen sounding and 23 held, a place short of full.
- The same pass again once the Mudokons' strokes and chisels, the Sligs' steps, turns and snores and the sleepers' Zs sounded too, over every screen an asking is heard on with the patrols on, the demos' copies of paths among them, 234 of Oddysee's and 410 of Exoddus's:
  1,177,037 askings heard of Oddysee's and 1,168,931 voices started, 1,893,066 and 1,893,057 of Exoddus's;
  21 voices sounding at once at the most in Oddysee and 22 in Exoddus;
  and all 24 places held at some tick on eight of Oddysee's screens and thirty of Exoddus's.

  There 718 tones of Oddysee's and 1,619 of Exoddus's take a held place, all but 28 and 20 of them the place of a voice whose body had ended, those 48 each cutting a scrubber's stroke as it sounds, and three strokes of Oddysee's and nine of Exoddus's are refused, on five screens between them (E1P02C08, R2P04C03, BWP07C20, BAP10C04 and BRP10C11).

  Alone on a screen a Slig on patrol holds nine places as it turns, a Mine eight and a scrubber three.
  With the patrols off Oddysee has twelve sounding and 22 held at the most and no place taken.
  The swarms' screens stand as they did.
- In a page with the setting kept and woken by a key, the suite's Chromium run headless, over 1,800 ticks at each of eight screens, a UXB's, several Mines', an LCD screen's and a detector's of each game:
  everything the page asks of its effects' bus is what the pure pass asks over the same frames, line for line, the listener the screen meant at every pass and the console clean.

  A UXB of Scrabania (`#AO/D1/6/2488/1680/1.00`) starts 150 voices, 100 red ticks and 50 green;
  the eight Mines of a Paramonian Temple screen (`#AO/F2/6/440/720/1.00`) 900, one Mine's;
  a Rupture Farms screen (`#AO/R1/15/1464/240/1.00`) 197;
  a Stockyards detector (`#AO/E1/6/1464/240/1.00`) 15;
  a UXB of the Mines (`#AE/MI/5/3559/120/1.00`) 150, 100 and 50;
  Zulag 13's seventeen Mines (`#AE/BR/20/934/380/1.00`) 899;
  a Mines screen (`#AE/MI/1/4684/900/1.00`) 155;
  a Brewery detector (`#AE/BR/3/2059/380/1.00`) 11;
  and the five UXBs of Block 2 Worker Camps (`#AE/BA/5/3559/1420/1.00`), which tick together, 755.
  At the Free-Fire Zone's hint (`#AO/E1/1/5476/186/1.00`) the Mine on the swarm's screen ticks under the hum.
- Over six seconds at a screen of each game, To the Board Room's (`#AO/R6/6/1464/1200/1.00`) and Block 2 Worker Camps':
  106 and 75 voices start as the page stands, as many with the gaps shown, at zoom 0.43 and on a phone's 390 by 844, and none on the European release, in an embed, with the objects or their animation off, under the world graph, with the hazards hidden, at zoom 0.10 and with the setting off;
  an embed and a visit with the setting off make no context, and those two and a release ask for no file.
  A visitor who kept the setting and the place sounds after one key, makes no context before it, and has what the page stored left byte for byte.
- One voice as a browser plays it, its body's grid along a line at its rate and gain, at `SOUND_GAIN` 1 and before the zoom:
  a red tick is 124 ms, its strongest partial at 1,480 Hz, peaking 27.1 dB under full scale in six of Oddysee's banks, 23.0 in five and 15.9 in Exoddus;
  a green tick 71 ms, at 4,212 Hz, 27.2, 23.0 and 16.0;
  a screen's tick 118 ms, at 2,299 Hz, 40.3 and 41.2;
  a detector's blip 649 and 652 ms, at 331 and 330 Hz, 16.7 in both.
- Thirty seconds of each of the eight screens and of Block 2 Worker Camps' five UXBs, the pass driven a tick at a time on an offline context, no sample clipped and no tone refused:
  Oddysee's UXB peaks 27.1 dB under full scale over 75 voices, its Mines 22.8 over 448, its screen 35.9 over 98 and its detector 16.7 over 7;
  Exoddus's UXB 15.9 over 75, its Mines 15.8 over 448, its screen 41.2 over 76 and its detector 16.7 over 5;
  and the five UXBs, five voices at once, 1.9 over 375.
- In CI's image `tests/browser/sound.spec.js` passes, 38 tests of 38.
- `npm run pixels` draws alike against the parent, and `npm run styles` names the Sound section and its description, a line taller, in all 34 of its states, and the feed's entry in the one that shows What's New, and nothing else.
- Of 55 single changes to the tests of who hears, the Mine that sounds, the games asked for and the calls that join them, the unit tests fail on each;
  of 9 to the tests' literals, `PortLiterals` on each.

Where the sketch was wrong:

- One Mine a screen is not a rule of the camera the listener stands on alone.
  Each screen's Mines have their first, whichever screen is heard, and the Mine that sounds is told by the path's order among what a paint stepped, so a Mine hidden or taken away hands the tick to the next.
- The four effects need no rule of their own in `hearing.js`:
  each is heard on its own screen, as the hum is, for a reason of its own, and what Exoddus's call by the camera adds, a neighbour's two thirds, cannot arise for a detector, which dies at a screen change.
- No asking carries its object's scale.
  The one call of the slice that is handed it, Exoddus's detectors', would ask two thirds for a detector at half scale, and the map places none, which a test holds in place of the term.
- Oddysee's hint flies are not alone on their screens:
  a swarm that shares its screen with a Mine or a UXB is heard under their ticks, as at the Free-Fire Zone's hint, and the two together bring the effects' pool nearest to full.

**Every voice in a place of its own** (`soundPass` in `public/js/chrome/soundmix.js`), in place of the effects' pool in the pass.
A pass starts every voice it hears under a place of its own, a count that only rises, and keeps it by that place with its record from its tick to its body's end at its rate, for a record's cut and for the voices' starting over;
it runs no allocator and no blanks, and answers no count of tones refused.
The allocator's port stands as it was, for a press.

Measured, the pass driven a tick at a time through the page's own mixer on an offline context in the suite's Chromium, ten minutes of each of the nine screens on which the pool had refused a tone or cut a sounding voice, with what the same render made of the pool:

- The Stock Yards' four Bats beside a swarm (`#AO/E1/3/440/720/1.00`):
  25,558 voices where the pool started 25,199, refused 359 and cut 2,200;
  21 sounding at once at the most;
  the output peaks 17.2 dB under full scale, where it peaked 18.0.
- Mudomo Vault's eleven Fleeches (`#AE/PV/7/1309/640/1.00`): 9,287 voices, 26 sounding at once at the most.
  The voices' sum passes the level its bus holds it to, by 3.4 dB at the most, for 676 frames of the ten minutes;
  under the pool it passed it for 681, so the hold there is the cries' own, eleven Fleeches crying together, and no work of the pool's.
- Of the other seven, one frame of one Brewery screen (`#AE/BR/10/2809/1160/1.00`) passes the hold, by 0.2 dB, where it peaked 0.05 dB under it;
  Bonewerkz's (`#AE/BW/7/559/380/1.00`) peaks 0.9 dB under it and the rest 3 dB and more.

Where the earlier record was wrong:

- A pool kept as the console keeps it does not make the map sound as the console does.
  The pool's choices follow from what asks for voices together, and on the map that is never the console's:
  nothing takes voices for music or for Abe, every object of a screen starts at the same moment, and what the console does once the map does again, so that where a pool cut a voice the cut was the map's.

**What the brains and cycles already run, heard** (`SOUNDS` in `public/js/engine/patrolkit.js` and each brain's module, `ASKS`, `KEEPS` and `DICE` in `public/js/engine/motion.js`, `TESTS` in `public/js/engine/hearing.js`, `public/js/chrome/soundmix.js`, `public/soundcards.json`), the first part of what follows the two slices.
With the setting on the map sounds, in each game that has it:

- the Mudokons' scrubbing, Exoddus's chisellers' strokes, its sad workers' sighs and its angry ones' lines, and Oddysee's sit-chanting Mudokons' chant;
- the Sligs' steps and turns, an Exoddus Slig's reload, the flying Sligs' propellers, and the snores of the sleeping Sligs, crawling Sligs, Slogs and Fleeches with the pop of each sleeper's Z, both games' Zzz spawners' among them;
- the awake Slogs' barks, growls and scratch and Oddysee's panting;
- the Paramites' turns and panting;
- the Slurgs' stops;
- the Scrabs' steps, howls and shrieks and an Exoddus Scrab's knockback;
- the Greeters' words, wheel and laser;
- the Fleeches' crawls and cries, a landing, a tongue's shot and a swing's thump on a wall;
- the Bats' calls and squeak;
- Exoddus's Glukkons' chuckles, laughs and steps and the Board Room's Glukkons' lines;
- the wells' leaves;
- a falling item's rush of air and its debris's bounces, the two hums of Oddysee's humming item, its smash in the farms and Exoddus's landing;
- Oddysee's meat saws' hums and strokes;
- an Exoddus drill's hum through its stroke and the stroke's ends;
- the moving bombs' hum;
- the doves' cooing, a waiting bird portal's doves' and the portal's own coo;
- and the electric walls' sparks, with their buzz at what lives beside them.

A creature in the background sounds as its routine voices one there.
*How each sound is known*, below, holds each brain's statements, the frames they fall on and how each is known, and the catalogue marks each entry the map sounds.

- **A statement is the game's own call**, held three ways:
  key for key to its card's entry (`tests/unit/soundcards.test.js`), to the census's row in the code its record's path loads (`tests/unit/soundcalls.test.js`), and by its askings to what a pass hears of shipped screens (`tests/unit/soundmix-screens.test.js`, `soundmix-objects.test.js`).
  The kit states a main table's call, a class's call at two sides or at one volume, a call of the movement routine's, a call by the camera from a side, a call of a sequence's player and its stop, an effect, a volume or a pitch as a roll or as a byte's pick, a pitch as its record's field, and a call whose voices its object keeps, stops, keys again or makes only where it keeps none.
- **Where the sketch was wrong.**
  No table of the live map's sounds was made:
  the catalogue's entries and the census hold each statement, and the reading that shows a sound is made with nobody playing stands in the doc beside its brain.
  When a sound fires is a reading's and not a run's, as Decided has it.
  The creatures came ahead of the music's moods.
  A sequence's notes are keyed in places of their own, the map keeping no pool.
  And nothing is heard from a neighbouring screen.

**The walks the sounds fall on** (`followMe` and the brains' modules under `public/js/engine`, `patrol` in `public/js/rules/spritekit.js`).
The frames a creature sounds on are its walk's, so each walk was read on the discs before its sounds were trusted, and the brains walk as the console's routines do.

`followMe` is the console's `MapFollowMe`, the grid snap and Oddysee's carry across the gap between screens, on the updates a routine calls it;
Exoddus's Glukkons, both games' Sligs and Scrabs and Exoddus's Fleeches walk their floors by it, with the walls of a shut slam door and the floors of a closed trap door and of a lift at rest in their world;
a Fleech lies down to sleep, drops where it stands on no floor and climbs a hoist it comes under by its tongue;
and a flying Slig flies its track, an awake Slog and an Exoddus drill step, as their discs' code has each.
A chime lock's ball and a bird portal's doves move by the routines the console calls, the one the decomp names a cosine giving minus a sine.

The routines were read and a few run; no whole walk has been held beside the console's, so the tick a frame falls on is the stepper's.
[docs/viewer-motion.md](../docs/viewer-motion.md) and [docs/format-gotchas.md](../docs/format-gotchas.md) hold each walk and where the PC build parts from it.

Found on the way and filed apart:
what one object does to another ([113](item-113-objects-answer-each-other.md)), the hum at a change of level ([116](item-116-level-change-hum-on-the-live-map.md)), a release's own sound ([117](item-117-a-releases-own-sound.md)) and the shadow zones' darkening ([118](item-118-shadow-zones-darkening.md)).

**The live map through its level's reverb** (`soundPass` in `public/js/chrome/soundmix.js`, `public/js/chrome/sound.js`, the `reverb` setting).
A pass sends the effects to the reverb its path's level names, the console's network in a worklet, one for a game, a bank and a level and made anew at a change of level, behind a Reverb switch in Settings that is on until switched off;
where the worklet does not come the map sounds dry.

**Sequences on the live map** (`engine/sequencer.js` under `soundPass`).
A brain states a call of a sequence's player and the pass plays it as the library does, the sequencer's port stepped two blanks a tick and each note in a place of its own, one record of a sequence a screen, so that a second call starts it over or lets it be as the call says, and what its object's update or destructor stops the pass stops as its listener leaves the screen.
The Bats' squeak, the Slogs' scratch and panting, the Paramites' panting, the doves' cooing, the chant and the farms' chipper play so.

**Voices under their envelopes, kept and let fall** (`rise`, `under`, `fall` in `public/js/chrome/soundmix.js`, `public/js/ui/audio.js`).
A tone whose attack rises is played under a gain that follows it, and one whose level moves after its attack under its envelope whole;
a brain stops the voices a call keyed and the pass lets them fall by their tone's release;
a tone whose body goes round sounds until its brain's stop, its sequence's key-off or its listener's move lets it fall, and a call keyed again lets its last fall.
Still refused, and keyed by nothing the map states: an attack that never ends or that rises ahead of a level that moves, and a body that goes round under a release that never brings it to none.
Sweeps of every shipped drill and bomb hold that no voice that goes round is held past its release once its record's screen is left (`tests/unit/soundmix-round.test.js`);
a kept voice that ends, a falling item's air, plays out as the console's does.

**The walkers that stop covering ground.**
`node tools/walkers.js` lists them, and those that turn about where they stand, and `tests/unit/walkers.test.js` holds the two lists of each game, so that a change that moves one is accounted for here.
Stepped 20,000 ticks from a fresh scene, a patrolling walker is flagged where the ground it covers in its last window of 2,000 ticks, or in any, is under a quarter of its widest window's, one whose widest is under 40 units left aside.
Twenty-one are, fourteen of them as the two slices left them, each the level's own doing by a reading of the console's routines, the map's choice among what the console may do where it reads memory nothing set, or a gap of the map's:
the fall where a floor ends, which the second part ports, and what one object does to another ([113](item-113-objects-answer-each-other.md)):

- Seven Oddysee Sligs.
  Rupture Farms' path 20's and Rupture Farms Return's path 15's stand at a line's end, the fall the map leaves out.
  The Stock Yards' path 2's, kept on its second screen by a stopper that stops what walks left, paces a hundred units between it and its right bound;
  Paramonia's path 9's, at half scale, meets a stopper facing the other way first and turns for good between it and its left bound;
  Paramonia's path 5's bounds stand 74 units apart, so each side stops it where it stands;
  and Scrabania's path 7's has two pairs of bounds under its id, the console's scan keeping the last, the next screen's, so that with a stopper on its other side it turns for good:
  the stopper's routine and the constructor's scan read on the disc.

  Rupture Farms Return's path 16's has no bound that matches it, so the console walks it by what its memory held and the map by the two far bounds the PC build gives one, a choice:
  it turns about at the stopper to its right, where the console's turns about at one stopper or the other while that memory shuts one side, where it stands while it shuts both, and paces between the two while it shuts neither.
- Three Oddysee Scrabs stand at a floor's end, the fall the map leaves out:
  the Stock Yards' path 6's and one of the Scrabanian Temple's path 4 at a gap with nothing over it, the other of that path at a lift's shaft whose lift starts at its upper stop.
- Five Exoddus Sligs.
  Two of Slig Barracks' path 1 walk onto the trap door beside their ledge and then turn about for good, between a bound or a wall and a stopper set against their way back.
  The Bonewerkz's path 2's and the Brewery's paths 1's and 7's are short of a bound, a side the console leaves to memory and the map reads as none, a choice:
  the first stands at a wall, reloading, and the other two turn about where something stops them.
- Five Exoddus Fleeches.
  Necrum's path 4's and Mudomo Vault's path 12's pace a ledge their climb leaves them on, a wall at one end and the ledge's own at the other, and three of Mudanchee Vault's path 1 lie down and sleep for good, as the console's do with nobody about.
- Slig Barracks' path 5's moving bomb, which rolls to its track's end and stays; the console's goes off against a Mudokon on its way ([113](item-113-objects-answer-each-other.md)).

A walker that never covers 40 units is on a list of its own where it turns about over 50 times in the 20,000 ticks.
Eighty-seven do, where they stand and from their first tick, a Slurg's beat and a Fleech's round on a short floor among them by their own code.
Seventy turned so as the two slices left them and still do: 16 Oddysee Sligs, 19 of Exoddus's, 19 Slurgs, 11 Fleeches, two flying Sligs, two Greeters and a Glukkon.

The seventeen new since are ten Exoddus Sligs (Slig Barracks' path 1's places 32 and 58, the Brewery's path 17's 56, 76, 131 and 147 and its path 19's 58 and 62, Necrum Mines' path 2's 38 and 43) and seven Fleeches (Mudomo Vault's path 13's places 8 to 11, Mudanchee Vault's path 2's 2 and 17 and its path 3's 29).
The ten Sligs are short of a bound, a side the console leaves to memory and the map reads as none, a choice:
three turn where they stand whatever that memory holds, a stopper within reach either way (Necrum Mines' place 38, Slig Barracks' 58 and the Brewery's path 17's 56), and the other seven only by the map's reading, where with the side to their right open they would stand and reload, turn about further on or pace.
The seven Fleeches were each looked at against their ledges, walls and stoppers and turn so for the level's own reasons.

**What the voice's check counts and what single changes show of it** (`tools/voice_verify.py`).

- The builds share little as compiled.
  Of the 26 routines the model stands for, three stand in both games' executables word for word once addresses are masked, the engine's roll, the library's key-on down to its one call and the game's stop of a mask, and the setting of the main volume does but for how it loads one number;
  the other twenty-two are compiled apart, and where one comes to another law `BUILDS` names the term.
  Exoddus's two discs hold one executable but for a byte, which lies in none of the routines found, and the finder gives both the same addresses.
- A disc's last line counts the instructions the runs reached of the 26 routines the model stands for, the library's key-off of a sequence's voices and the player of a note with no row among them, 2,407 of Oddysee's 2,539 and 2,492 of Exoddus's 2,673, and names what the game's start hands the main volume;
  `--unrun` lists the rest by routine.

  Of the rest, 23 in either build nothing can reach: the traps a division is compiled with, three jumps that lead nowhere and the rounding of a sum that is never under zero.
  The others, 28 of Oddysee's and 33 of Exoddus's, are what the model holds none of:
  the noise, Oddysee's allocator's silencing of a noise voice, the key-off's silencing of a voice of noise, the key-off by place's answer while the library's word about its work stands, and in the flush the letting go of a noise voice and two calls through pointers for a voice whose record holds words no key-on sets;
  and 81 of Oddysee's and 125 of Exoddus's are the call by the camera's for the screens beside the camera's own, which a card never plays.
- Oddysee's base disc is 319,779 calls, 9,274 of them a sequence's note and 1,852 a note with no row, and 112,867 blanks in 861 million instructions, and Exoddus's two are 817,422 calls, 18,944 of them notes and 4,412 notes with no row, and 285,076 blanks in 3.3 billion.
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

**What the census counts on the base discs** (`tools/sound_calls.py`, `tools/oddmap/soundcalls.py`).

- What a call's arguments hand together is read off each way to it walked alone (`Census.joint`, with `flow.ways`), for a call that hands two or more of its effect, row, word, sequence, volume, pitch, sides and the two ends of a player's pitch each one of several:
  of those, the ones every way hands as a number, an effect or a row of its routine's own, each way's values together, where two or more are such and the ways hand each the values the pass joins for it.

  On the base discs 15 of Oddysee's rows and twelve of Exoddus's have it:
  the levers' and the pull rings' sides with their effects, the falling item's, the Security Orb's, Oddysee's Elum's sides and the two ends of its steps' pitch, three of AbeStart's calls in Oddysee and two in Exoddus, Oddysee's for mounting the Elum among them, Exoddus's Shrykull, its main menu's calls of its Paramite's rows by the two ends of their pitch and of its Scrab's by their sides, and a Mudokon's word with its volume;
  and of a sequence, the voice routine's whistles and Oops, and in Exoddus its Stop it, each at the sides it plays it at, the loops of the next screens, each at sides of its own, and Oddysee's Mudokons' chant once at 30 or 50 a side.

  On the base discs eleven rows of Oddysee's and 20 of Exoddus's hand two or more of those arguments each one of several and have none.
  In all but one a way hands one of them otherwise:
  the rows, volumes, sides and pitch ends of 26 calls of a player inside the class routines, which those read off their tables by the word they are handed or take from what they are handed, an Oddysee lift Mudokon's voice at a pitch it loads beside its word, an Exoddus Mudokon's voice at a roll and a pitch of its field, Oddysee's bells at their field's arithmetic, and Exoddus's crawling Slig's button, its effect read out of a table of its overlay by two fields of its own and its sides worked out of those.
  In the last, Oddysee's bullet, the ways are past `WAYS` walks.
- The census is of the base discs: Oddysee's is 4,370 calls in 28 units and Exoddus's two 7,737 in 49.
  - Oddysee:
    the executable and 27 overlays, its tables kept at 12;
    4,370 calls, with six more that are the routines' own, told apart as 692 rows in 316 routines, of which the executable holds 97 with 222 of the rows and one is linked into as many as 25 overlays.
    160 are of the plain call, 129 of the call at a pitch, 27 of the call by the camera, four of the call at two sides, twelve of the players and one of the note, 86 of the routines of a sequence, 30 of the player at the table's volume, 28 of the player at two sides, 26 of the stop and two of the change of volumes, and 273 of the classes' routines:
    91 of the movement's, 80 of the voices', 23 of the Elum's, 22 of the Slig's speech, 20 of the Slog's, 14 of the Scrab's, 12 of the Slig's moves and 11 of the Paramite's.
  - Exoddus:
    the executable, 48 overlays of classes and 142 small ones, which load at 0x800dd9e8 and hold no call for a sound, its tables kept at 28;
    7,737 calls, with five that are the routines' own, told apart as 776 rows in 379 routines, of which the executable holds 88 with 214 of the rows and one is linked into 46 overlays.
    179 plain, 161 at a pitch, 37 by the camera, four at two sides, 21 of the players and two of the note, 92 of the routines of a sequence, 23 at the table's volume, 39 at two sides, 28 of the stop and two of the change of volumes, and 280 of the classes' routines:
    74 of the movement's, 51 of the voices', 29 of the Slig's speech, 25 of the Fleech's, 24 of the Paramite's, 22 of the Slog's, 20 of the Scrab's, 19 of the Slig's moves, 12 of the Glukkon's speech and four of its steps.
  - 66 of the 96 types of record Oddysee names and 84 of Exoddus's 105 have a factory that makes an object.
    The rest have one that makes none, among them the zones, stops and bounds, the edges, the stones and the ways off a path, which other code reads where they stand.
  - 627 of Oddysee's rows and 740 of Exoddus's belong to an object, 266 and 295 of them by a slot of the object's own or its constructor.
    The 65 and 36 that belong to none lie in routines no table leads to within the steps, or under a table that goes by no name:
    36 of Oddysee's in the menu's overlay, `S1.OVL`, 25 in the executable and four in other overlays, and ten of Exoddus's in `ST.OVL`, twelve in the executable and 14 in other overlays, its grenade's among them.
  - A routine no code names, that nothing calls by name, builds the address of, holds the address of as a word or names the table of an object's own routines it lies in, marks its calls `unreached` (`Census.reached`):
    on the base discs five of Oddysee's rows, in copies of `LiftPoint::StayOnFloor`, `Elum::ToKnockback` and the UXB's tick in view, whose calls their objects make inline, and a player of a sequence by its place, and eight of Exoddus's, in copies of `MovingBomb::BlowUp`, `FlyingSlig::ToSpottedEnemy`, `Door::PlaySound`, `UXB::PlaySFX` and its grenade's countdown, the background music's stop and the same player.

**The kinds of object the map did not animate, drawn** (`sack.js`, `bees.js`, `linewalk.js`, `passwordmudokon.js`, `alarm.js`, `webflare.js`, `slaplock.js`, `torturedmudokon.js` and the clocks of `lcd.js` under `public/js/engine`, `held` and the rules under `public/js/rules`), the first of the second part.
[docs/viewer-motion.md](../docs/viewer-motion.md#what-each-kind-does-by-its-brain) has what each does, how it is known and what of it is a choice.

- The security orbs, Oddysee's fires, the boom machines, the meat sacks and Exoddus's claws ran as the console's do already, and took the test of a frame alone.
- Left out, each a choice:
  the flashes the tortured Mudokons light their screens with, four to seven a second where accessibility guidelines allow three;
  the gas, and the clock's end, which starts it over;
  the chant and the ring of the two Mudokons of Rupture Farms' return that give theirs unasked;
  and the turn to Abe of the sling Mudokons.
- Each is held to the base discs by [tools/object_verify.py](../tools/object_verify.py):
  its path's own factory and the updates after it stepped in `r3000.py` beside the map's brain, as placed, with its fields set otherwise, at both scales and across the edges of its screen, every picture agreeing on every update but for the row a raycast stands its object on ([docs/ps1-objects.md](../docs/ps1-objects.md)).
- Found on the way and filed apart:
  the row a raycast stands an object on ([122](item-122-the-row-a-raycast-stands-an-object-on.md)), the console's walk on a sloped track ([123](item-123-the-consoles-walk-on-a-sloped-track.md)) and a build that goes on past a camera its decoder fails on ([124](item-124-a-camera-the-decoder-fails-on.md)).

## Decided

- **When a sound fires is read off both discs' code, and run only where a model stands**:
  each moment's routine read whole in both games, its frames, its tests and its numbers stated with an address, and the docs saying of each claim how it is known.
  A run of every object's update beside its brain, as the sketch had it, wanted a harness a class before any sound;
  the reading found where the console parts from the decomp, the Glukkon's strides, which the decomp rounds, a flying Slig's pause and its start upward, the drill's stepping and its sparks, the awake Slog's hold on a growl and the word a crawling Slig's snore picks, and gave each frame.
  It can take a routine by the decomp's name for it: the one named a cosine gives minus a sine, which a run of the disc's routine beside the map's found.
  And it cannot give the tick a frame falls on in a walk, which a whole walk run on the discs is to hold, in the second part.
- **Where the console and the PC build part, the map follows the console**, but for the flying Slig's motions, the map's own chain until the second part ports the console's, and where the console reads memory nothing set, what it may do is worked through and the map's is named a choice, a Greeter's wheel's beat before its first turn, a meat saw built on its way up, the awake Slog's timers, a Slig short of a bound and the phase of a beat that waits on the game's frame count among them.
- **A sound's rolls are on dice of their own**: rolling them on the brain's own cursor, each unspent roll landing first in a commit that pinned its walks again, was the sketch's rule and gave way.
  Neither order is the console's, whose one cursor a screen's objects share, and a cursor of the sounds' own leaves every walk where it stood, so a sound's commit is proven to draw as before.
  The cost is dice on two rules.
- **Every object is drawn and sounded from the state its record places it in**:
  a sleeper the console wakes with nobody playing sleeps on and snores, eleven crawling Sligs and a Slog as their screen loads and four Fleeches at a Scrab's howl or shriek on their screen or its coming near, which is the decomp's alone, and the twelve Slogs it sets on Abe keep their posts.
  The map shows a level as it is placed, every screen as an arrival with no past finds its records;
  what an object does to another, or a switch to an object, is [113](item-113-objects-answer-each-other.md)'s and [110](item-110-switches-come-alive.md)'s to bring.
- **A creature that walks in is heard where it is drawn**:
  hearing only the records the listener's own camera builds, as a camera with no past would, was the other rule, and would have silenced a creature seen walking in.
  The second part's loops pass over a kind whose record stands on the screen in view, so that nothing sounds twice.
  How many sounds a creature makes off the screen that builds it is to be measured as that hearing is built.
- **The map sounds in edit mode**: it was silent there, an edit starting the scene over under whatever was sounding.
  An edit's restart cuts every voice with the records it replaces, so the scene sounds again from its first tick, and an object set where no level sets one can be heard as it is placed.
- **The live map is heard through its level's reverb**, behind a switch of its own that is on:
  the console sends there every tone of Exoddus's that the brains play and most of Oddysee's, so a dry map parted from the console in nearly every sound.
- **A sound the map cannot yet play as the console plays it waits for what it needs**, built first in a commit of its own:
  the Bats' call for a tone whose attack rises, Exoddus's falling item's landing for a level that falls after its attack, the hums for a body that goes round.
  Half a sound is not shipped.
- **The second part opens with drawing the kinds of object the map does not animate yet, and their sounds wait for hearing the next screens**:
  a sound stands on who hears it, so one stated ahead of that rule would be stated twice, where what moves an object does not.
- **The live map keeps no pool of voices**: every tone it starts sounds, none refused and none cut by another, and a card's press keeps the console's 24, where a sequence's notes cut each other by it.
  A Bat that flies once, as the console's does, would have spared the Stock Yards' hum and left the screen empty for whoever came after its five seconds, with Mudomo Vault's Fleeches as they were.

- **A sum that reaches the clip is left as it is**:
  where many voices sound together, the Board Room's six Glukkons speaking or Mudomo Vault's eleven Fleeches crying, their sum passes the level the bus holds it to for a few frames at a time.
  It was heard so on those screens and the level found right, so no voice is lowered for it and no new sound is measured against it.
  Ten minutes of each, rendered offline through the page's own mixer and reverb in Chromium 151.0.7922.34, pass it by 2.83 dB at the most in the Board Room, in 4,650 of 26.5 million frames on its busier side, about a tenth of a second in all, and by 2.72 dB in Mudomo Vault, in 39;
  dry they pass it by 2.65 and 2.50 dB, in 4,318 frames and in 34, so it is the voices that reach it and not the reverb.
- **The site serves the games' sound as [111](item-111-every-sound-on-demand.md) has it**:
  what the map or a card plays, as the disc's bytes, every sound the games' code reaches in each bank where one of its makers stands, each level's own recording kept, about 1.5 MB of sample bodies over both games once every sound is on demand and no bank whole, beside the 385 KB the music's loops add, 733 with its calm pieces and 820 with its moods.
  The bodies the map plays alone came to the effects' 346 KB of ADPCM (107 bodies distinct over both games;
  350 KB is the sum by game), which kept every whole bank off the site;
  a card's every sound puts from 39 to 92% of a level's bank there, the menus' apart, every spoken line of both games among it.

  Serving the games' sound lifts the ruling [22](item-022-level-path-music.md) records:
  its reason, that the files are served from the site, covered effect samples as written, since they are bodies of the banks the score plays through.
  The exposure it named stands, beside a site that already serves every screen, sprite, font and line of text off the discs as an unofficial fan project with a takedown address.

  [106](item-106-wayback-complete-copies.md) is still undecided, and its verdict has to say whether its captures take the sound files, the indexes and the banks' files:
  with both settings off, the map not kept on the device and no card's sounds opened a visit fetches none of them, and a body only on a press, so a capture of a default visit holds none, while submitting every file under `public/` by name, as that item sketches, would put them in the Wayback Machine, past the reach of the README's takedown address.
- **The spoken lines ship with the effects**: the Greeters' Slig lines, the Glukkons' and the sad and angry workers'.
  Leaving them out would have cost those alone, and spared the releases' sound the voices of the releases that differ, which [100](item-100-regional-releases.md) records for Oddysee's four localized editions and both Japanese releases and leaves unsaid for Exoddus's four.
- **The objects' sounds and the level's music are two settings, both off, under a Sound heading in Settings** (`sound` and `music`), beside the reverb's switch, which is on.
  One switch would have played the score for whoever asks for the ticks, and every Slig's step for whoever wants the ambience.
- **The listener is one screen**, the one nearest the view's middle, heard as the game's camera hears it:
  a falloff by distance would have been smooth as the view pans, on a radius of the map's own invention, where the camera's rule steps at each screen's edge.
- **The zoom is the effects' gain**: it costs a desktop's median opening, at 0.43, some 7 dB.
- **The first slice is the hint flies' hum alone**: the UXB's tick would have been heard in both games at once, on the PC build's numbers.
- **What followed waited on every sound on demand**:
  the live map's next sounds were planned at the checkpoint of [111](item-111-every-sound-on-demand.md), on the envelope, the loops and the key-off, the class tables, the sequencer and the reverb that item built first for its cards.
  The creatures interleaved from its third milestone would have grown the map sooner and put the library, the voices and the sequences weeks later.
  The cost: the live map gained no sound until then.

## Ruled out

- **Serving nothing and reading the visitor's own disc image in the page**:
  a browser port of the disc and LVL readers and a file picker over images of half a gigabyte and more, for silence on nearly every visit and in every embed.
- **No sound without a licence from the rights holder**, as [22](item-022-level-path-music.md) had it: nothing to build, and this item shelved.
- **A pack a family** in place of a file a body:
  every slice that adds a body rewrites its pack, each rewrite permanent weight in the repository, where a file named for its bytes is written once and shared by banks, slices, effects, music and any release that keeps the bytes.
- **Everything in view as the listener**: past 24 sources on 13% of screens at zoom 0.25, and different on a phone and a desktop for one link.
- **On by default, a Display toggle, a volume control**: sound is how the app behaves across visits, and the device has a volume.
- **Sounds that wait on a switch or on Abe**:
  levers, doors, lifts, flames, the falling item's second stream;
  the work that throws a switch is to bring its sounds, which [110](item-110-switches-come-alive.md) does not plan yet.

## What it rests on

- The first two slices were heard beside the game at their permalinks with `SOUND_GAIN` at 1, the hum at rest rendering at an RMS of -39.8 dBFS through the page's own pass and graph:
  by the sides Oddysee's check holds the hum sits 25 to 34 dB under a full voice, and by the volumes the decomp has for their calls Oddysee's ticks sit 22 to 27 under and an LCD's about 39, before the zoom.
- Of each game's voice, run by `tools/voice_verify.py`:
  the two players and the third, which takes a bank, a program and a note and no row, the three calls that hand them a row, the call that sides a sound by the camera and the library beneath them, its key-on of a sequence's note and its key-offs, with the library's mono word, its damper, its hold on silent voices and the game's word for a varied pitch set by hand as the voices' set-up leaves them, and in Exoddus the library's mask of reserved voices.
  Read and not run: in Exoddus a key-on of the game's own under the players' guard (0x800592f0), which nothing on its discs calls by name, and the noise, which nothing plays.
  That a vertical blank can fall between a key-on and the player's change of pitch, keying the voice a blank early at its unchanged pitch, is read off the players' guard word.
- That block 0 of an effect's row is the bank its level's record names is read off each game's loader (0x8004b3e4 in Oddysee, 0x800594b8 in Exoddus):
  it opens `MONK` once from an entry of its own, where that has no number yet, and then each entry of the level's list, writing into each the number the library's opening answers, and a player takes its row's block for an entry of that list and the number there for its bank.
- Of the SPU, in neither source:
  its decoder, its interpolator and its envelope are a model held to 31 captures of a console's voice and to the asserts its suite's tests of the envelope make, a console's on the word of the repository that keeps them;
  what neither reaches, a voice's two sides, the reverb's network and the mix among it, is the published description's or the model's, rule by rule in [docs/sound.md](../docs/sound.md).
- Of the calls, the census reads every call's volume and pitch off the discs' code with nothing run.
  When a call is made was run on the discs for the hint fly's sounds, the four that tick, the wells' leaves and the falling item's constructor;
  for every other sound the map states it was read in the object's routines on both discs, at the addresses *How each sound is known* gives, below, which says where a claim stands on the decomp alone or is the map's choice, and no run holds the tick a frame falls on in a creature's walk.
  Who is heard, each life and test, was read on the discs where it gives an address and is the decomp's elsewhere, and what the console plays from a screen beside the camera's the map leaves out.

  The ticks a detector's laser comes to rest on, which its blip follows, are the console's, run on the discs, as is what the blip's call is handed but for the direction Exoddus's is sided by, which the run answered.
  So are the updates a UXB's light comes on at, which its tick follows;
  which of the two ticks one asks for before its pattern's first green, where the pattern opens on a digit of two or more, hangs on a flag that its constructor leaves as the console's allocator hands it, and the map asks for the red one.
  And so are the updates a Mine asks on, run with the executable's own pass over its animations, and which Mine of a camera's asks where the camera has no past.

  And so are the ticks an LCD screen asks on, its constructor and update run on the three discs beside a model and on every release's, each agreeing but the two Japanese releases', whose executables measure and cut by codes of their own;
  the three rolls its render makes for each glyph it draws are read off both games' code.

  And so is who hears the four, run on the three discs:
  a UXB's test of the camera's window, the Mines a camera at a time, a placed detector's and an LCD screen's death at a screen change, and each game's call that sides a sound by the camera.

  Beneath the calls each game's voice law was run, its allocator with it, and the discs were read for the levels' reverb depths, and with the music both sound inits and resets, the reverb's type and preset, the sequence tables' names and volumes (in both executables byte for byte, 0x8008b28c and 0x80084840) and the sequencer, read and run on both discs beside a model.
- Of the sequencer:
  the byte SsIsEos returns (Oddysee 0x80075770) is cleared at a sequence's last end, so it means still playing;
  where the library sees PAL its tick is 50 a second with the step computed for that rate, so a sequence's tempo holds (read in Oddysee and run at 50 on the base discs);
  and the blank's callback skips the sequencer's tick while a key-on is in hand, the effects' players setting the same guard word (0x8008dad6 in Oddysee, 0x8008a66a in Exoddus), which the models leave out.
- The page was run in the suite's Chromium, in CI's image and in Playwright's WebKit, a tab hidden by a stub;
  the specs of a press, the reverb's wiring, the library and the offline download in Chromium 151, Firefox 153 and WebKit 26.5, every failure leaning on what only Chromium gives Playwright and passing once read another way;
  and presses played cleanly on a phone with its silent switch on.
  Which clicks and keys carry a browser's leave to play is measured in Chromium and WebKit, a touch screen by their emulation of one.
- What the port's tests hold that no model answers stands on those tests alone:
  the fineness a grid is refused for and the silence it ends on, the listener, the zoom's gain, what a pass hears, cuts and starts, and the rule of who hears.
- Of Exoddus's law in the port, the effects its sidecar carries meet the hold from 1, in the LCD screens' volume of 6, and the sides left unsquared;
  what its build reads signed and its call for an object at half scale are held over tones and calls made up, no row or tone the site carries holding a byte past 127 and no object the map sounds being asked for at half scale.
- The port's allocator is held over pools made up, and a press keeps one;
  the live map keeps none, so what the console's pool would refuse or cut on a crowded screen the map sounds, which no run of a disc holds;
  and of the law about a pool the port leaves out the change of pitch a player makes of every voice of its row where a tone finds no voice.
- No release's disc was read for sound.
- Of the census:
  every row is a reading of compiled code that nothing runs, which agrees with a console's code run where a model runs the routine it lies in, the hint fly's, the LCD screens', the class routines' and the sequencer's;
  what it reads and what it leaves open are [docs/ps1-code.md](../docs/ps1-code.md)'s;
  an overlay no path's record names is not read, and no release's disc was.

## How each sound is known

What each brain and each record with no brain states, who hears each sound and what the map's grid plays of an envelope, each with how it is known:
the address it was read at on a disc, what stands on the decomp alone and what is the map's choice.

### What each brain states

The hint fly's brain and the LCD screens' say what they do held to a model of the console's ([ps1-hintfly.md](../docs/ps1-hintfly.md), [ps1-lcd.md](../docs/ps1-lcd.md)).

The Mudokons' scrubbing brains say their two strokes on the frames their motions call for them on, a standing scrubber's on its loop's first and sixth and a crouched one's on its third and seventh, and none on the update that finds the animation newly set, whose frame counter stands at -1, before its first frame:
each read off both discs' code, where a motion compares its animation's frame and where an executable sets an animation.

Exoddus's chiseller says its stroke with its sparks, on an update that finds its chisel on its last frame and the game's frame count odd, by a call handed the Mudokon's scale, which its disc's code says likewise.

A worker of Exoddus's placed sad says its sigh and one placed angry its line through the Mudokon's voice routine, each on the update that starts its speaking, the sigh as the hold of a worker its own roll stood up at a break runs out and the line as the listening brain's first state finds that worker standing, at the one volume the routine hands the player where its call hands it none, the row's own, 90 for the sigh and 127 for the line, and at the pitch its record's voice pitch gives, one of none changing nothing, as its disc's code has it;
the console first turns an angry worker to face Abe, which the map leaves out, having no Abe, and its routine plays two thirds of the row for a Mudokon at half scale, 60 and 84, which its brain states for a worker there, though no level places one in a mood.

Oddysee's sit-chanting Mudokon says its chant by the player of a sequence at two sides, `seq/MUDOHM` played once at 50 a side, at 30 for one at half scale, on every update that finds the sequence not playing by the library's test, the update its constructor ends on among them:
the motion it sits in makes the test and the call (L1.OVL 0x800ae3a4, the test EXE 0x8004c298), its brain sets that motion on its first update and nothing a fresh game holds moves it on (0x800b2ad4), a change of screen marks one not placed to persist dead (0x800afd70) and its destructor stops the sequence while that motion stands (0x800af1d0), each read on the disc.
So the brain states that stop too, and a screen's chanters, the eleven of the Monsaic Lines three to a screen or one alone, start the chant once between them and again as it ends.

The Slig's brain says a step on its walk's sixth and fifteenth frames and its turn on every update of the turn, through its class's routine, at the two sides the routine hands the player on the camera's own screen, both discs' code saying the same of the frames;
a Slig at half scale states the sides the routine lowers them to, Oddysee's half its row's volume and two thirds of that and Exoddus's two thirds, as the model of the class routines has them ([ps1-classes.md](../docs/ps1-classes.md)).

An Exoddus Slig's brain says its reload through the same routine on the two updates that find the reload on its second frame and its gun's cock on the two that find it on its fifth, at the row's 60 a side and the 40 the routine lowers them to for one at half scale, as its disc's code has it (B1.OVL 0x800beb14);
a Slig reloads where it would walk into a wall a grid ahead and its stand's timer is past, and Oddysee's reload makes no call (D1.OVL 0x800bf58c).

A sleeping Slig's brain says its snore through the same routine, in on the frame counter's multiples of sixty and out twenty frames past them, the two updates it lets a Z go on, as both discs' code has it;
a sleeper in the background states what the routine makes of its row there, 40 a side in Exoddus and 20 in Oddysee, where no level places one.

A sleeping Slog's brain says its snore through its own class's routine on the same two updates, its snore on the first and its snore again on the second, at the row's 70 a side, as both discs' code has it;
Exoddus's three in the background state the same sides and the pitch its routine raises the snore to, 1,524, where Oddysee's routine reads no scale and plays the row as it is.
One of Exoddus's, FeeCo Depot's on FDP04C19, whose anger switch is the always-on id, the console wakes as its screen loads, and the map snores it on.

An awake Slog's brain says

- its bark through the same routine on every update that finds its head-raise on its first frame, the update after the one that sets it and, where the idle it leaves stood on its own first frame, that one too, the motion running there on the animation still set, though not on an Exoddus Slog's first update, which comes ahead of every frame, the game's main loop building a screen's objects after a frame's updates and its pass over the animations and ahead of the count's step (EXE 0x80044bfc, the map's screen change called at 0x80044f84, read on the disc), at the row's 100 a side and a pitch the player rolls over the row's range;
- its growl on the update that finds the growl on its fourth frame after a bark, once a bark, which may be the update that sets the growl, as the idle stands on its fourth, at the row's 60 a side;
- and the growl its head comes down on, on the update that finds the head-raise on its last frame, where a roll of 0 to 100 comes under 30, at the row's 50 a side, as both discs' code has each (D3.OVL 0x800b7600 and 0x800b8ba8, B3.OVL 0x800c8444 and 0x800c9aa4).

Exoddus's thirteen in the background state the same sides and each pitch 1,524 higher, the bark's roll with it, and Oddysee's routine reads no scale.
Twelve of Exoddus's, whose anger switch is the always-on id, the console sets on Abe as their screen loads, and the map leaves them at their posts, sounding as the rest do.

An awake Slog says its scratch by the player of a sequence at its table's volume, `seq/SSCRATCH` played once and started over where it still plays, whatever the Slog's scale, on each update that finds the scratch on its fifth frame, and on the update that sets the scratch too where the idle it leaves stood on its own fifth, as both discs' code has it (D3.OVL 0x800b8b3c, B3.OVL 0x800c9a38);
the console keeps one record of the sequence, so one Slog's scratch starts over another's of its screen.

Oddysee's Slog says its panting by the same player, `seq/PANTING` played once and let be while it still plays, on every update that runs its idle motion, so on none that sets a bark, a growl or a scratch nor on the one such a motion ends on, and only where the Slog's point lies in the camera in view, as its disc's code has it (D3.OVL 0x800b7684):
the rule tells its brain whether its record's point lies in its own cell's camera (`inCamera` in [js/engine/collide.js](../public/js/engine/collide.js), the console's test, EXE 0x8003b5c8, read and run beside it), so nine of the ten awake ones pant, end to end, and the one of Rupture Farms Return's path 18, 49 units past its window's end, never does.
Exoddus's Slog makes the same call (B3.OVL 0x800c84f0), and no file of Exoddus's holds the sequence, so its brain states none.

A sleeping crawling Slig's brain says its snore through the Slig's routine with each Z, every 32 frames, out on the frame counter's multiples of 64 and in 32 frames past them, as its disc's code has it, where the PC build says out where the frame counter over 25, cut whole, is odd;
one in the background states two thirds of its row's volume a side, 40, though none of Exoddus's 23 sleeps there.
Eleven of them, whose panic switch is the always-on id, on Slig Barracks' screens BAP04C08, BAP07C03, BAP07C08 and BAP07C10, the console wakes as their screen loads, and the map snores them on.

A sleeping Fleech's brain says its snore through its own class's routine, in on its sleep's first frame and out on its fifth, on an update that finds the frame counter a multiple of four and none that finds the sleep newly set, as the first update of a Fleech placed asleep does, its constructor setting the sleep's animation (SV.OVL 0x800a8cb8 on, read) and that update coming ahead of every frame, on the ground or hanging, as its disc's code has it;
those asleep in the background, on the ground or hanging, state two thirds of their row's volume a side, though no level hangs one there.

Four of them, on the ground of Mudanchee Vault's screens SVP06C16, SVP06C21, SVP09C06 and SVP14C06, whose can-wake switch is the always-on id, their wake switch an id nothing sets, the decomp wakes at the first howl or shriek on their screen or as a Scrab comes within eight grids of them on their level, read in the decomp alone, and the map, which draws an object from the state it is placed in, snores them on.

A Fleech that lies down to sleep on its patrol says the same snore by the same statements once it sleeps, the one motion's routine breathing for both, and lets its Zs go from where it lies (SV.OVL 0x800ae468, read on the disc):
the four of Mudanchee Vault's screen SVP01C05, the first of them asleep 121 updates in.

A patrolling Paramite's brain says its turn through its own class's routine, once a turn, on the update that finds the turn on its first frame, at the row's 40 a side and the pitch the routine gives it, -520, as both discs' code has it;
Oddysee's routine reads no scale, and Exoddus's plays two thirds of the row for a Paramite at half scale, 26 a side, which its brain states for one there, though none that patrols stands there.

A Paramite pants by the player of a sequence at its table's volume, `seq/PARAPANT` played once and let be while it plays, on every update that finds its point in the camera in view, ahead of its brain and whatever its motion, as both discs' updates have it (F3.OVL 0x800bdec8, PV.OVL 0x800be698):
one on patrol asks of the point the update before left it at, and one with no brain, waiting in view or hidden to drop on its web, asks by its cycle's kind where the rule found its point there, a hidden one's the point Exoddus's constructor builds it at, twenty units up or a grid to a side by its entrance, on a floor a probe 24 units down from there finds (PV.OVL 0x800bec84).
So 33 of Oddysee's 43 pant, on 21 screens, three on patrol and seven that wait standing beside their windows, and 83 of Exoddus's 84 on 46, the hidden one of Mudomo Vault's path 5 being built into a cell that holds no screen.

The update's other branch stops the sequence where the Paramite's point is out of the camera and no other Paramite's is in it (F3.OVL 0x800beec4, PV.OVL 0x800bfa6c), and a Paramite's screen change marks it dead at a change of path, level or overlay alone (F3.OVL 0x800bf2ec, Exoddus's EXE 0x8005e070), so the brain states that stop and the pass makes it as its listener leaves a panting screen for one that holds none in its camera ([below](../docs/viewer-sound.md#what-is-heard-and-the-voices-it-becomes)).

Oddysee's update also marks dead a Paramite placed to go when far away, once Abe is more than 1,536 units across or 480 up or down from it (F3.OVL 0x800be010 to 0x800be0d8, read on the disc), and its destructor stops the panting, so the console's panting starts over now and then as Abe climbs Paramonia Escape's path 9, whose 22 Paramites are all placed so;
the map, which has no Abe, plays it on, a choice.

A Slurg's brain says its stop by the plain call on the two updates that find its turning art on its first frame, as the pause of its timer begins and as it turns back at a bound, a wall or an edge, and on none that sets the art, at the row's own volume and a pitch the player rolls over the row's range, as its disc's code has it.

A Scrab's brain says

- its step through its own class's routine on four frames of its walk, the fourth, the ninth, the fourteenth and the nineteenth in Oddysee and the fourth, the eighth, the fourteenth and the nineteenth in Exoddus, on the first, the sixth, the eighth and the thirteenth of its run and on the sixth, the tenth and the twelfth of its turn, Oddysee's walk and run ahead of their stride and Exoddus's after it, where its probe has found no wall, at one roll of 40 to 50 for both sides, which its motion makes and hands the routine, and a pitch the player rolls over the row's range;
- its howl on the updates that find the howl on its third frame, which stands two, both of them in Oddysee, each at a pitch its motion rolls anew, and in Exoddus the one that finds the frame count odd, at the row's 110 a side;
- and in Exoddus its shriek on the update of the two its shriek's fifth frame stands that finds the frame count odd, at the row's 55 a side and its own pitch, which Oddysee's patrol never asks for, as both discs' code has each.

An Exoddus Scrab knocked back off a wall says the movement routine's thud on the update that finds its knockback on its first frame, at the 80 its motion hands the routine and a pitch the player rolls between the 400 it is handed and the row's own 1, and its own hit on the third frame, at the row's 60 a side and a pitch the player rolls over the row's range (SV.OVL 0x800d2a18).

The routine halves the volume of a Scrab at half scale, cut whole, so one in the background states a step of 20 to 25 a side, which its brain makes of the same roll of 40 to 50, a howl of 55, a shriek of 27 and a hit of 30, and the movement routine plays the thud of one at two thirds, 53.

A Greeter's brain says a word through the Slig's speech routine on the update that finds its timer run out and stops it to speak, the word the frame count's remainder by four names, Hi, Here boy, Get him or its laugh, at the 100 a side and the pitch of 700 its call hands the routine, as its disc's code has it;
its two at half scale state the two thirds of that a side the routine plays them at, and of the three records a Greeter is drawn as, its body's alone asks.

Its wheel's squeak it says by the call by the camera from the direction of its own point, at 10 and a pitch the player rolls over the row's range, on every update of its patrol that finds the frame count less the frame of its last turn a multiple of fourteen, a frame its turn alone writes, as its disc's code has it (NE.OVL 0x800b1b58 and 0x800b3038), the call handed the Greeter's scale, so that its two at half scale state it as one made at half.
Until a Greeter first turns the count is from memory nothing set, which the map reads as none:
a choice among the beats the console's may keep until then, and every Greeter placed has turned within its first hundred updates.

Its detector, the record its flare is drawn as, says its laser's blip by the call by the camera from its own point, at a volume of none, the row's own, on each update that finds the laser at an end of its sweep, as a motion detector's does, the one update sweeping both (FD.OVL 0x800ace24), the call handed the detector's scale, so that the two in the background state it as one made at half.

An awake Fleech's brain says its crawl through its own class's routine once a loop, on the update that finds the crawl on its fifth frame, after its stride and only where it still crawls, the routine rolling the row among three and then one roll of ten either way about the row's 70 for both sides, at a pitch the player rolls over the row's range;
and its cry on patrol on every update that finds the cry on its first frame, the two that frame stands and, ahead of them, the update its brain starts the cry on where the idle it replaces stood on its own first frame, the motion running that update on the animation still set, which a Fleech's update sets anew only once its brain and then its motion have run (SV.OVL 0x800a9704, read), at the row's 30 a side, as its disc's code has each.

The routine plays two thirds of a volume, cut whole, for a Fleech at half scale, so one in the background states a crawl of 40 to 53 a side, which its brain makes of the same roll of 60 to 80, and a cry of 20.

A Fleech that falls says its landing through the same routine on the update that finds the landing on its first frame, at the row's 100 a side, 66 in the background, and a pitch the player rolls from 256 to 384, as its disc's code has it (SV.OVL 0x800ae718).
One that climbs a hoist says its tongue's shot on the update that puts the tongue to the hoist's point, at the row's 55 a side, 36 in the background, with no pitch of its own, and the landing's word on each update its swing meets a wall (SV.OVL 0x800aaef8 and 0x800aecf8).

A Bat's brain says its call by the plain call on every update of its flight that finds it on a frame that is a multiple of three, its first among them, ahead of its move and so on the update that carries it off its line's end too, the effect rolled between its two rows and then a volume of 20 to 26, at a pitch the player rolls over the row's range, as its disc's code has it;
the map flies a Bat again from its perch where the console removes it at its line's end, so there its calls come again.

Its squeak it says by the player of a sequence at its table's volume, `seq/BATSQUEK` played once and started over where it still plays, on each update of its flight that finds the frame count past a timer that its take-off's end sets 0 to 90 frames on and each squeak 120 to 240, after its call and ahead of its move, as its disc's code has it (F2.OVL 0x800a51f0);
the console keeps one record of the sequence, so one Bat's squeak starts over another's of its screen.

An Exoddus Glukkon's brain says a word through its own speech routine on the update that finds the word's motion on its third frame, its chuckle where the frame count stood odd as its brain asked for a word and its laugh where it stood even, at the one volume the routine plays a call that hands it none at, its row's 127, whatever its scale, the call handing the routine no object, as its disc's code has it;
and its step through its own class's routine on the third, the seventh, the eleventh and the fifteenth frames of its walk, after its stride, at the row's 25 a side and a pitch of 127 for each step its walk has made, none at its first and, past its twelfth, 127 for twelve and the count's remainder by four, the count starting over as a walk begins, which its brain keeps and gives, so that a statement of the first step and one of the rest stand for each scale, as its disc's code has it.

The routine halves the row's volume, cut whole, for a Glukkon at half scale and plays two thirds of that, so the Brewery's one in the background states 8 a side.

Oddysee's background Glukkon's brain says a line by the call at a pitch on the update that starts the line's animation, once its pause is over:
a volume rolled from 110 to 127, then a byte that picks the pitch among 200, 328, 456 and 584, then the byte whose remainder by five picks the line among four, a remainder of four saying nothing and leaving the next update to take all three again, the call handed no object, so as loud whatever the Glukkon's scale, as its disc's code has it.

A flying Slig's brain says its propeller through the Slig's routine at the end of its move, on every update whose frame count divides by three and, once the size of its speed is its top speed's, on every one whose count divides by two, the size the larger of the two whole parts of the step its move made, each cut toward zero, and half the smaller;
the word is one of three a byte's remainder picks, where the PC build's picks between two, at the row's 90 a side and a pitch the routine rolls 127 either way about 512 and 96 more for each whole unit of that size as far as eight, as its disc's code has it, so that its brain states the propeller hovering, as its card's call does, and at a pitch it gives;
one at half scale states the two thirds of the row a side the routine plays it at.
Its brain is a patrol's, so it whirs with the patrols on, where the console's whirs from its first update.

A well's brain says its leaf's call as it lets the leaf go, by the call at a pitch the leaf's constructor makes:
a volume it rolls from 19 to 24 and then a pitch from -900 to -700, the player handed the volume as rolled, where the PC build hands it three quarters of it, with no object in Oddysee and a scale of one in Exoddus, so that the call lowers nothing.
Exoddus's constructor takes seven off the volume of a leaf at half scale itself, so its wells in the background state the roll so lowered, 12 to 17, and Oddysee's takes it off at a scale no well has, as both discs' code has it.

The one brain flies the leaves of every well its camera lists, each record a copy of it, so every leaf rolls its two bytes on the dice of the brain's sounds in the order the leaves are let go, and a record asks for its own well's alone, by a statement of its own type, a local well's or an express well's.

A falling item's brain says its fall's air by the call at a pitch on the update that finds its delay spent, at 50 and a pitch of -2600, handed no object in Oddysee and a scale of one in Exoddus, whose own branch asks 25 of an item at half scale, and keeps the asking, which it stops on the update after the item lands, as both discs' code has it (R1.OVL 0x800aa6dc and 0x800aa938, PV.OVL 0x800a7380 and 0x800a76d0);
the air's body lasts some 26 updates at that pitch, so the stop reaches the air of a shorter fall alone, and cuts Exoddus's short within a frame of the engine's, where Oddysee's, whose tone's release in the farms' bank brings nothing down, plays on to its end.

Of Oddysee's the item that hums for its screen's, the first its camera builds in the two farms, says the grinder's distant hum by the plain call on every 87th frame of the game's count from the frame it was built on and its near hum on every 25th, each at 45, whatever it does and until it retires, none on its first update, the main loop building a screen's objects after a frame's updates and ahead of the count's step (EXE 0x8004e0fc and 0x8004e458);
the rule says which hums (`hums`), held to the model of the constructor ([ps1-fallingitem.md](../docs/ps1-fallingitem.md)).
Exoddus's two rumbles in the hums' place key no tone in any bank its items stand in, and its landing the map does not play.

An item of Oddysee's two farms says its smash on the update after it lands, once its fall's air is stopped, by the camera's test of its point (R1.OVL 0x800aa938 on, read on the disc, the test EXE 0x8003b5c8):
out of the camera in view, the chipper's sequence by the player at two sides, `seq/CHIPPER` once at 65 a side, then KillEffect by the call at a pitch at 90 and -700, FallingItemHit by the plain call at 33 and MeatsawUp at a pitch at 80 and -400.
In the camera it says KillEffect at a pitch at 127 and -700, then FallingItemHit by the plain call at 110, and an item of another level says FallingItemLand by the plain call at its row's own volume, then FallingItemHit at a pitch at 110 and -1536, each call handed no object and so as loud at either scale.

No placed item makes either with nobody playing, only the three of Rupture Farms Return's path 7 falling, each to land under the window of the camera that built it, so they are an edit's to hear;
that window is the one the brain tests its landing point against, the listener's camera being that one.

Exoddus's says its landing on that update too, with no test of the camera (PV.OVL 0x800a76d0 on, read on the disc, the Bonewerkz's copy alike):
FallingItemLand by the plain call at its row's own volume, handed the item's scale, then FallingItemHit by the call at a pitch at -1536, at 110 or, for an item in the background, the 55 its object picks itself.
The landing keys four tones, two of them through a decay that ends in a fall, each played under its envelope ([below](../docs/viewer-sound.md#what-is-heard-and-the-voices-it-becomes)).

A falling item says the bounces of the debris it throws as its effects are stepped (`stepEffects` in [js/engine/effects.js](../public/js/engine/effects.js)), each on the update that turns a piece back short of the eye, its depth and 300 come under 15:
a stick's or a stone's by the call by the camera, after a roll of -64 to 46 the code throws away, at a volume of the frames its burst has left times 40 over 91, cut whole, and 25 with a roll of ten either way, where the PC build divides the frames by 91 alone and makes no first roll, from the side a byte picks, the camera's left under 43, its own screen under 85 and else its right, handed no object in Oddysee and a scale of one in Exoddus, so as loud whatever its item's scale;
and a scrap of Oddysee's meat by the call at a pitch, at a volume of 50 and a pitch rolled from -900 to -300, only where the scrap's own point lies on the camera's screen, as both discs' code has each.

A burst's own rolls for a bounce stand on its item's dice as before, three a stick or a stone, and the bounce's sound rolls on the dice of the item's sounds, the roll thrown away, the volume's, the side's byte and the player's of the row's own pitch.

Oddysee's meat saw's brain says its motor's two hums on the saw's own count of its updates, from its first and whatever the saw does, the distant one on every 87th and the near one on every 25th, each at 45, and its strokes at 50, the stroke down on the stroke's second update and every eighth after it and the stroke up on its second and every tenth after it, by a timer the update that starts a stroke sets two frames on, each by the call by the camera from the direction of the saw's own point, the top of its rise, as its disc's code has it:

- the brain asks only where that point lies in the window of the camera that built the saw (`win`, the rule's to tell), the window's ends among it, as it does for every saw placed, and a saw whose rise tops out on another screen, which the console plays from there at two thirds or not at all, is a neighbour's and left out as everywhere;
- a saw built on its way up reads a timer its constructor never sets, so the console's sounds that first stroke on every tenth update at whichever of ten beats its memory held, and the map takes the timer as a stroke's end leaves it, a choice, so that its first stroke up sounds as any other.

Exoddus's drill's brain says the end of its stroke by the call by the camera, on the update that ends the stroke out and on the one that ends it back, at 50 and handed a scale of one, so as loud whatever the drill's scale, as its disc's code has it.

It hums through its stroke by the same call for its movement, at 25 and its row's own pitch (MI.OVL 0x800a71f0 on, read on the disc):
kept as a stroke starts;
on each later update of the stroke as the call the console makes only where the word it keeps the mask in is none, kept as spare, so that a stroke whose screen comes to be listened from hums from then on;
and stopped on the update that ends the stroke back, ahead of that end's own call, an update on which the map makes no call of the hum's, the console's there being keyed and stopped in one.
The drill's destructor stops the mask too, as does its change of screen, which marks the drill dead whatever the camera (0x800a7130 and 0x800a7b0c, read):
on the map that is the fall a pass gives a voice that goes round as its listener moves.

Its constructor keys the hum as well, for a drill a fresh game builds switched on, by the camera's call for the point its base constructor has left at none, which is its path's corner, and then forgets the mask (0x800a6884 to 0x800a68c8 and 0x800a6c14, with EXE 0x80025e08, read).
The game's direction of a point is the screen in view, the one above it or the one to its left only where the point lies in that screen and the console holds a camera there, and the call makes nothing of any other (EXE 0x80048628, 0x80048914 and 0x80045ddc, read), so of the 85 placed drills so built none keys it:
none is built on its path's first screen or the one under it, and the two of the Brewery's path 6 built a screen to the right of the corner have no screen there, the console keeping no camera where a path has none by the decomp alone.

A drill is built switched on where its switch's reading is what its starting off is, a drill starting on at any word of its start but none (0x800a677c to 0x800a67f8, read;
the decomp has it built so only where its switch reads on and it starts off), which the rule tells the brain of one its path's first camera builds (`built`):
the brain states the call as that drill is built, under no name, so that no stop of a stroke's lets its voice fall, and the voice goes round until its listener moves, a choice, the console's sounding on until its voice is taken or every voice is stopped.
From the screen under the corner or the one right of it the call is a neighbour's, which the map leaves out as everywhere.

A moving bomb hums by the plain call for the security orb's hum, Oddysee's handed no object and Exoddus's the bomb's scale (D1.OVL 0x800b221c on and BC.OVL 0x800b2bd8 on, read on the discs, one routine in every overlay that links it).
The game keeps a word for the bomb that hums:
a bomb's update takes it wherever it finds it free or its own, ahead of whatever its state does, and where it has it, on each update that finds its animation on its first frame or its eighth, it stops the voices its last call keyed and calls again, keeping the mask, at 55 where the update finds it in its wait at a stopper and at 80 in any other state, its wait for its switch or for an alarm among them.
An animation is built on no frame and stepped after the updates, each of the bomb's fifteen frames standing two, so the calls fall on updates 2 and 3, then 16 and 17, and so on every thirty.

Neither constructor touches the word and the destructor frees it, stopping the mask (D1.OVL 0x800b1c28 and 0x800b1fa4, BC.OVL 0x800b26e8 and 0x800b2a28, read), so of the bombs a camera with no past builds together the first its list holds hums and no other, which the rule tells each bomb (`hums`):
one on each of the 24 screens of Oddysee's and the 16 of Exoddus's that hold a bomb, a bomb that runs on 9 and 13 of them, one that waits on its switch on 13 and 3 and, on two of the Stock Yards', one that an alarm is to set off, which the console builds unseen, its animation stepping all the same, the pass over the animations testing the animate flag alone (Oddysee's EXE 0x80064a18, Exoddus's 0x80019ce8, read).

A bomb that runs asks by its brain, and one that waits, seen or unseen, by its cycle's kind, as one that runs does while the patrols are held (below).
Exoddus places no stopper, so its brain states no wait, and its call is handed the bomb's scale, where Oddysee's is handed none, so one of its bombs at half scale, where no level places one, states its hum for an object there.

What sets a bomb off is left out, a creature whose rect meets its own (Exoddus's BD.OVL 0x800ac574, read), and its hum's end with it:
by the map's own walks one bomb comes on one, the Barracks' on BAP05C25, whose rect meets a scrubbing Mudokon's on its update 411.

A sleeper's Z says its pop as it turns to its burst, twenty units over where it was let go, by the plain call the particle's own update makes there on both discs (Oddysee's D1.OVL 0x800baa94 on, Exoddus's MI.OVL 0x800c33e0 on), where the PC build's makes it as the Z dies:
it is asked as the brain's effects are stepped (`stepEffects` in [js/engine/effects.js](../public/js/engine/effects.js)), by the statement the brain that let the Z go keeps under the game's name and `pop`, and so stated for each type whose brain lets a Z go on the map, the sleeping Sligs and Slogs and the Zzz spawners of both games and Exoddus's crawling Sligs and Fleeches, those that fall asleep on their patrol among them.

No run of that code has been held beside the brains, so the ticks those frames fall on are the stepper's.

### What a record with no brain states

**A record with no brain says its sounds by the tick.**
A cycle keeps no state for an asking to be left in, so what its object's update asks for is answered from the tick alone:
`ASKS` in motion.js holds, under a cycle's kind, a function of the record, the set and a tick that answers the statement the update asks by on that tick, one the kind states in `SOUNDS` as a brain states its own, several in the order the update asks them, or nothing.

A UXB's light asks so (`uxb`):
as its update sets the tick light, on the third update of every twelve, by the plain call at a volume of 35, for `GreenTick` where the light coming on is green and for `RedTick` where it is red, which before a pattern's first green is the map's reading of a choice the console leaves to its memory.

A Mine's body asks too (`mine`):
for `RedTick`, through the plain call at 35, on every update that finds the body on its loop's second frame, which is four updates running of every eight, each Mine as if it held the game's word for the one Mine that sounds, which is the hearer's to settle.

And a motion detector's laser (`laser`):
for `MenuNavigation` on the update after the one that brings the laser to rest at an end, through the plain call in Oddysee and the call by the camera in Exoddus, at a volume of none, which is the call's way of asking for the row's own:
the event carries the 0 as the call hands it, and `keyed` in voice.js takes a volume of none for the row's, as the player does.

And a Paramite that waits, in view or hidden, to drop on its web (`panting`):
for its panting's sequence, played once and let be, on every update, where the rule found its point in the camera, as one on patrol asks by its brain.

And a dove (`flock`): for its flock's cooing, `seq/PIGEONS` played for good and stated as made under the game's flag for it, on every update, where the rule found its point in the camera.
Both discs' updates make the call while the flag is clear and set it, and mark the dove dead once its point is out of the camera in view, and its destructor stops the sequence and clears the flag (Oddysee's EXE 0x8001e564 and 0x8001e2c0, Exoddus's 0x80023ed8 and 0x80023c2c, read on the discs);
a dove lives on through a change of camera, its screen change marking it dead at a change of path, level or overlay alone (Oddysee's EXE 0x80069a18, Exoddus's 0x8005e070), so the cycle states the destructor's stop and the pass makes it a tick after its listener leaves the flock's screen ([below](../docs/viewer-sound.md#what-is-heard-and-the-voices-it-becomes)).

The index carries the sequence in Scrabania's bank, Paramonia's and the Monsaic Lines', and in Necrum's alone of Exoddus's, the levels all 29 Dove records stand in, each in its camera.
What sets a flock off, a voice or a noise with Abe near, and the stop its update makes then, is left out.

A waiting portal's six doves ask as a dove on the ground does (`orbit`), from the update that builds them and in the camera or out of it, their call stated for the portal that carries them:
the portal's first update builds them, each by a constructor that makes the call too, a circling dove's update returns ahead of the camera's test, and they die with their portal, which a change of screen kills while it waits and whose destructor marks them dead, so the stop a dove's cycle states is theirs (the portal's update, screen change and destructor, Oddysee's EXE 0x800427f0, 0x8004470c and 0x8004250c and Exoddus's B2.OVL 0x800c0c24, 0x800c282c and 0x800c09f4, with the dove's update, read on the discs).

And the portal itself, by a record that draws nothing (`coo`):
for `Dove` through the plain call at 35, Exoddus's handed the portal's scale, on its second update and then on each that finds the frame count at or past its timer, which its constructor leaves at none and its update sets a roll of 24 to 40 on each time (Oddysee's EXE 0x80042a68 and Exoddus's B2.OVL 0x800c0cf4, read on the discs), the rolls a byte each from its record's place in the dice, the map's choice as a brain's start in the dice is.
What scares a portal's doves off, a creature in reach of it or a shot, is left out with the call their flight makes.

And a bomb that hums for its camera's and runs no brain, one that waits on its switch, one that waits unseen on an alarm, through a record that draws nothing, and one that runs while the patrols are held (`hum`):
for the security orb's hum through the plain call at 80, on every update after its first that finds the bomb's animation on its first frame or its eighth, each call kept and stopping the last's voices.

And an electric wall that is on (`wall`):
for `BirdPortalSpark` through the call by the camera at 45, Exoddus's handed the wall's scale, on its first update and then on each that finds the frame count at or past its timer, which its constructor leaves at none and its update sets a roll of 24 to 40 on after each call (Oddysee's update at E2.OVL 0x800a76c8 and its constructor at R1.OVL 0x800a8b88, Exoddus's at B2.OVL 0x800a3040 and M3.OVL 0x800a5b60, each read on the discs to its end).
The call leaves its pitch to its effect's row, among whose three its player rolls one at every call, so a spark takes two bytes, its pitch's and then its timer's, from its record's place in the dice (`DICE`), the map's choice as a brain's start in the dice is.

After its spark the same update buzzes.
It walks the game's list of living objects and, for each whose rect does not touch the wall's own, its frame's taken five units down and four to either side of its point, makes the camera's call for `ElectricGateLoud` at 45, Exoddus's handed the wall's scale, on every frame whose count divides by three, where the object's rect made fifty units wider to either side meets the wall's, edges among them, and the object's health is above none;
Oddysee's passes over a grenade, and Exoddus's over a bone, a falling item, a grenade, a scrap of meat and a rock and over an object of another scale than the wall's (E2.OVL 0x800a7814 on and B2.OVL 0x800a3168 on, read on the discs, and each run beside a model of the loop over 3,000 made-up lists of objects, six frames a list, alike).

The list is of whatever is built on the living objects' constructor, which pushes it there with a health of one that none of them stores over (EXE 0x80016c4c and 0x80017ad8).
A census of the kinds of record whose factories build on it, through the constructors between, over every path's table of each executable and overlay, finds the creatures and, of what else the map draws, every mine and bomb, the lifts and the trap doors, the sacks, the security orbs and claws, in Oddysee the falling items, the rolling balls with their stoppers and the chime locks, and in Exoddus the bone bags, the mine cars, the slam doors, the door locks and the slap locks.

An object's rect is its frame's at its point, mirrored and upended with it, by the one routine each of those objects' tables names (EXE 0x800208fc and 0x80026514), and a trap door's is its record's own (D2.OVL 0x800ce77c and B1.OVL 0x800d0080, with the constructors that fill it).
The scale's word Exoddus tests is 1 or none by the record's scale, but a Slog's and a slap lock's, which is the one in front wherever they are placed (B3.OVL 0x800c6ec0, and the base's, EXE 0x80025e5c).

Each rule marks the record that is such an object's body (`lives` in a rule's `draw`):
how far it is drawn from the object's point, by the offsets its render alone adds, Oddysee's five units down, the place objects of a kind are stacked by, an Exoddus Slog's one or two and an upended slam door's 68 by its scale, where a flying Slig's twenty by its scale are its point's own, its update ending by moving it down by them and its bob (B2.OVL 0x800aa9a0 on, read);
whether its scale's word is the background's;
and the rect of one that answers its own.

The wall's rule hands its cycle the bodies of its path it may meet (`near`):
Exoddus's whose word is the wall's own, those that patrol and those built within 200 units of it across, each with whether its update comes ahead of the wall's, the camera building its objects in its list's order.
`ASKS.wall` looks at each on a third frame and states a buzz, after the spark, for each in reach, Exoddus's wall of the background saying so as its spark does, so a wall buzzes for a Slig while it walks by and, the patrols held, for one placed in reach.

Three things are the map's choices, the console's being wherever the game left them:
the frame count, a brain's, 1,000 as the scene starts;
the byte of a buzz's pitch, read from the wall's place in the dice a tick on each tick, where the console's one cursor moves with every roll of a frame;
and the frame a wall starts on, its first, where each constructor rolls it, Oddysee's among its 25 and Exoddus's among five of them, the first, the seventh, the eleventh, the nineteenth and the twenty-third (E2.OVL 0x800a74f0 on, B2.OVL 0x800a2ec4 on), the wall's rect being its frame's.

An object that touches a wall is electrocuted on the console, with a zap, which waits with what objects do to each other ([113](item-113-objects-answer-each-other.md)).

An object the game keeps among the living while it shows nothing is looked at by the animation it holds unseen, which its rule's mark names (`art`), stepped as a plain loop at its object's own point:
a Glukkon that waits on its switch, whose constructor is a living object's, builds it a full grid to the side it is to appear from whatever its scale and leaves its type none, which the wall passes over no more than a Glukkon's (BO.OVL 0x800a8e94 and 0x800a8fa4, read on the disc), a bomb that waits on an alarm, and a Paramite that waits to drop, twenty units up or a grid to a side, whose constructor clears its render flag alone (PV.OVL 0x800bec84, read).

An open slam door is not looked at, its rect being its opening animation's frame's, which the sidecar does not carry;
of those placed, the nearest to a wall that is on at its height stands 225 units off.
Nor is Abe, whom the map does not play.

[viewer-motion.md](../docs/viewer-motion.md#the-cycles) has each update with what was run of it.

### Who hears each

Every effect the map hears is heard whole on its object's own screen and nowhere else (`onItsScreen`), each for a reason of its own.
The hint fly's hum, an LCD screen's tick, a Bat's call, a line of Oddysee's background Glukkon and a well's leaf's call are calls the game makes with no test of the camera, of objects that die at a screen change.

A Bat's squeak is a call of the player of a sequence, which tests no camera either;
the library plays a squeak begun to its end whatever becomes of its Bat, and a pass plays it out for as long as the Bat's record is stepped, cutting it with the record as it cuts any voice.

A Slog's scratch is a call of that player too, of a Slog that by the decomp, which was not read on the disc for it, lives on past a change of screen within its path, where the map, whose listener has newly arrived, hears it on its Slog's own screen alone.
Its panting is a call of that player its idle motion makes only while the Slog's own point lies in the camera in view, which its brain asks of its record's point and its own cell's camera.

A Paramite's panting is a call of that player its update makes only while its own point lies in the camera in view, heard on its own screen so, and what its update stops once the camera holds no Paramite's point a pass stops as its listener leaves.

A flock's cooing is a call of that player a dove's update makes under the game's flag for it, of a dove that dies once its point is out of the camera in view, heard on its own screen so, and what its destructor stops a pass stops a tick after its listener leaves;
a waiting portal's doves make the same call wherever they circle, and die with their portal at a change of screen.

A sit-chanting Mudokon's chant is a call its motion makes with no test of the camera, of a Mudokon a change of screen kills, heard on its own screen so, and what its destructor stops a pass stops a tick after its listener leaves.
A portal's coo is the plain call, which tests no camera, of a portal that dies so.

A UXB's tick is the plain call its update makes only while the UXB's own point lies on the camera's window, and a scrubber's two strokes and a chiseller's one are plain calls its motion makes only while the Mudokon's own point does, as a Slurg's stop is one its update makes only while the Slurg's does.

A Slig's step, its turn, its reload and its gun's cock, a sleeper's snore and a flying Slig's propeller are calls of its class's routine, which plays them at the row's volume a side on the camera's own screen, lowered by its own rule for a Slig at half scale, and of a Slig on a screen beside the camera's at less and to that side:
the map hears a screen at a time, and leaves a neighbour's out.
The routine tests a flying Slig by its point twenty units up, where the map takes the screen the Slig is drawn on, so as one crosses to the screen beneath it the map hears it there a few updates sooner than the console does.

A Slog's snore, its bark and its two growls, a Fleech's snore, crawl and cry, a Paramite's turn, a Scrab's step, howl, shriek and hit and a Glukkon's step are calls of their own classes' routines, which side them the same way, as the Slig's speech routine sides a Greeter's words and the movement routine an Exoddus Scrab's thud, at one volume on the camera's own screen.

A Glukkon's chuckle and its laugh are calls of its speech routine that its motion makes only while the Glukkon's own point lies on the camera's window, played at one volume and sided by nothing.

A worker's sigh and its angry line are calls of the Mudokon's voice routine, handed no volume while the Mudokon's own point lies on the camera's window and played then at the row's own, sided by nothing;
off the window the call hands the routine a volume of 80, which it sides by where the camera lies, and the map leaves that out as it does a neighbour's.

A Z's pop is a plain call of the particle's own, made with no test of the camera, of a Z gone at a screen change and let go only on the camera's screen, a sleeper's while the sleeper's point is on it and a Zzz spawner's by a spawner that dies at a screen change;
Exoddus's is handed the particle's own scale, four tenths of its maker's and grown as it rises, which for a maker at half scale comes to 0x7fe3 to 0x81c9 at the burst over the 256 bytes of the dice and never the 0x8000 the call lowers its volume at, so a pop is asked at its row's own whatever the scale of what let it go.

A falling item's fall's air, its grinder's hums and Exoddus's landing are calls its update makes with no test of the camera, of an item that dies at a screen change unless it is falling, and its smash the calls that update picks by its point's place against the camera in view, heard on its own screen as its own camera's window picks them;
one that falls lives on past a change of screen, where the map, whose listener has newly arrived, hears it on its item's screen alone.

A bounce of a falling item's debris is a call the burst makes with no test of the camera, from a side its own dice pick, and a scrap of meat's one it makes only while the scrap's own point lies on the camera's screen;
the burst is thrown on the camera's screen, by an item that dies at a screen change unless it is falling, and the console's flies on past a change of screen for what is left of its 91 frames, where the map, whose listener has newly arrived, hears it on its item's screen alone.

A meat saw's hums and its strokes are calls by the camera from the direction of the saw's own point, which for the camera's own screen is the plain call at the volume given;
the saw lives on past a change of screen while Abe stands within 1,024 units of it across, and the console plays it then from the screen beside its own at two thirds, to its side from the left or the right and with no side from above or below, which the map leaves out as it does a neighbour's.

The end of a drill's stroke and its hum are calls by the camera from the direction of the drill's own point, of a drill that dies at every change of screen:
an update takes the direction once, of the point as the update before left it, and the brain asks only where that point lies in the window of the camera that built the drill (`win`), as every placed drill's does through its stroke, so each is the plain call at the volume given, and a stroke an edit carries over its screen's edge, which the console plays from a neighbour there, is left out as a neighbour's is everywhere.

A moving bomb's hum is the plain call, which tests no camera, of the one bomb that holds the game's word for it;
a bomb placed to persist lives on past a change of screen, Oddysee's for as long as its path is the one in view and Exoddus's while Abe stands within 750 units of it across and 520 up or down (D1.OVL 0x800b2b5c and BC.OVL 0x800b3370, read on the discs), keeping the word and humming wherever the camera goes, where the map, whose listener has newly arrived, hears the first bomb each screen's camera builds on its own screen alone.

A Greeter's wheel's squeak is a call by the camera from the direction of the Greeter's own point, so on the camera's own screen the plain call at the volume given, and from a screen beside it two thirds of that, to its side from the left or the right and with no side from above or below, which the map leaves out as it does a neighbour's.

An electric wall's spark and its buzz are calls by the camera from the direction of the wall's own point too, of a wall that lives through a change of screen within its path where the screen being left or one beside that holds its point, each game's change calling its objects' routines ahead of the camera's move (E2.OVL 0x800a7b38 and B2.OVL 0x800a3500, called from EXE 0x8003ae0c and 0x80047f7c, read on the discs), so the console plays them from a screen beside its own at two thirds, to its side from the left or the right and with no side from above or below, which the map leaves out the same way.

A Mine's is made only while the Mine is on the camera's screen, and only by the Mine that holds the game's word for the one that sounds, which is a rule over a screen's records and so the pass's, below.

A motion detector's blip is in Oddysee a plain call made with no test of the camera, of an object that dies at a screen change, and in Exoddus the call that sides a sound by the camera, which for the camera's own screen is the plain call at the row's volume, and the detector a Greeter carries makes it likewise.
That call is handed the detector's own scale and asks two thirds of the volume for one at half scale, where the ticks' and the screens' calls are handed no object in Oddysee and a scale of one in Exoddus, as a Slurg's stop is.

### What the grid plays of an envelope

**The map plays only what its grid can, under a rise where its attack rises or under its envelope where its level moves after an attack at its fastest.**
A grid holds a body at one level from its first frame to its last, so the map plays a bank's file as `onGrid` leaves it, every row that keys a tone its grid cannot play keying nothing, which `sound.js` keeps of a file as it lands:

- a tone no gain it plays a voice under follows (`moving`:
  one whose attack does not end within the minute a voice is followed for, and one whose attack rises ahead of a level that moves once it has ended, which is every level but one a decay at shift 11 or more brings into the top sustain level, there to rise or never step, where the SPU's model brings it to rest within 32 frames of its attack's end no more than 8 under the top and never moves it again, the rule refusing as well some tones the model holds as flat),
- and one a voice of which the map could not end (`endless`):
  a tone whose body goes round, by its file's `repeat`, under a release that brings a level at the top to none within no minute, an exponential one from shift 19 and one in a line from shift 21, where the slowest release the banks hold round a body takes eight seconds.

A tone whose attack is not at its fastest is played under a gain that follows its envelope (`rise`), which a pass hands its bus with the voice:
the model's level over the top at every so many frames from the key-on to the frame the attack ends, 256 steps at the most, and the seconds between the two.

The line a browser draws between two of those points lies within 0.0015 of the model's own level for every such tone the banks hold, thirteen attacks that end from a few frames to 3.5 seconds on, one of them a sound's the map states:
the Bat's second call, whose attack ends 0.13 seconds on in the Scrabanian Temple's bank and the Paramonian Temple's and 0.33 in the two Stock Yards', past its body's end, and is at its fastest in Scrabania's.
The curve is the model's from a clock of none, so an attack that steps less often than every sample lies a step's period off the pool's own clock at the most.

A tone whose level moves after an attack at its fastest, which the model brings to the top within 32 frames of its key-on, is played under its envelope too (`sustained`, which `under` picks for a voice where it has no rise and its level does not rest by the top):
the model's level over the top at every so many frames from the key-on, the top through the attack's end, to the frame the level comes to none or the last of the frames its body lasts at its rate within the minute, in 256 steps or, where the line between two points would lie more than 49 parts in 32,767 from the model's level, which is 0.0015 of the top, the frames between two halved until it lies within them;
a curve is kept for the next voice of its tone over as many frames, the last 64 made, and a voice let fall then falls from the level its envelope has brought it to, the two gains multiplied.

The banks key such tones in three sounds:
the security orb's hum, round its body, at none 2.4 seconds on, in eight of Oddysee's banks and fourteen of Exoddus's;
the low layer of the Slig's shot, which a note of the chipper's sequence keys too, falling five parts in 32,767 every 0.74 seconds, in seven of Oddysee's banks and eleven of Exoddus's, and three layers of a falling item's landing, one in the Paramonian Temple's bank, at none 21 frames on, one that decays to a sixteenth of the top over 0.41 seconds and is gone within fifteen frames more, in four banks of each game, its curve a point a frame, and one that decays to a quarter over 0.9 seconds and falls to none in 0.08 more, in five of Oddysee's banks and four of Exoddus's, its curve a point every 43 frames.
