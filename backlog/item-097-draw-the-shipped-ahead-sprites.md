# 97. Draw what the sheets carry ahead of their brains

**Status:** open — the falling items on the always-on switch shipped 2026-10-13, the wells' leaves 2026-11-20, Oddysee's Zzz spawners 2026-12-12, Oddysee's claws 2026-12-30, and 2027-01-01 the slap locks, the web lines' flares, the honey sacks with the bee hole, the sling and the lift Mudokons, the tortured Mudokons' arcs and the Bonewerkz alarms · **Effort:** medium in all, a small rule or brain each (the shadows also need a subtractive blend in the painter) · **Where:** viewer, `furniturerules.js` for the lever, the slap lock and the wheel, `hazardrules.js` for the detectors and the claw, `creaturerules.js` for the web line, the honey and the Scrab's fall, `mudokonrules.js` for the Mudokons, and the brain modules;
no disc

**Filed:** 2026-10-09, from an audit of every animation the map could draw at a fresh start without a player that the sheets did not ship, made so that one rebuild could carry them all (*Ship the next brains' sprites in one rebuild, ahead of the brains*).

## What and why

Each sheet rebuild re-packs and re-encodes the whole PNG, every version of which history keeps, and every visitor storing artwork downloads it again, so the sheets took 37 animations in one rebuild before any code draws them:
25 for Exoddus and 12 for Oddysee.
`SHIPPED_AHEAD` in `tests/unit/sprites.test.js` names them per game;
the test fails a listed animation that something draws, so each group below takes its names off the list in the commit that draws them, and the list ends empty.
The file, resource id and ordinal of each is in `tools/data/sprite_anims.json`.

Every behaviour below is the decomp's, read under the no-player reading [94](item-094-live-map.md) shipped: nobody in the world, a fresh game's switches (1 on, 0 and 2 to 255 off).
Reach was measured over the shipped data, with the map's own patrol walk instrumented where a brain decides it.

## The work, by what draws it

**An Exoddus scrab knocking back** (`Scrab_Knockback`).
`scrab.js` draws a stand where an Exoddus scrab meets a wall mid-walk or mid-run;
the engine's `Scrab::KnockBack_4AA530` sets it moving back at a grid over 3.5, halved, and `M_Knockback_18` moves it on its line, standing at the last frame or falling where the line has gone.
1 of the 35 patrolling scrabs knocks back within a minute (SV P2 at (53,550), twice).

**The angry worker** (`Mudokon_LeverUse`, `Lever_Pull_Left`, `Lever_Pull_Release_Left`, `Lever_Pull_Right`, `Lever_Pull_Release_Right`, `Mudokon_TurnWheelBegin`, `Mudokon_TurnWheel`, `Work_Wheel_Turning`).
Exoddus Mudokon state 2 runs `Brain_8_AngryWorker`:
30 to 45 ticks idle (90 in the Brewery Ender), then the lever a grid ahead and a grid up is pulled (`M_LeverUse`), the lever playing the pull for the side the worker stands on (`Lever_Pull_Left` for a worker on its left) and then its release, and back to idle;
a worker standing on a WorkWheel's rect instead begins turning the wheel and turns it for good, the wheel turning with it.
It keeps the normal palette; the angry one applies only while it speaks, which needs Abe.
15 workers: 13 in the Brewery and 1 in its Ender at levers, workers on both sides of their levers, and 1 at a wheel in PV P15.
A pull also operates the lever's switch.

**A fleech climbing a hoist** (`Fleech_RaiseHead`, `Fleech_Climb`, `Fleech_SettleOnGround`; one of 94's open slices).
In `Brain_Patrol_State_4` a fleech stops under a hoist whose rect covers its x 20 to 40 units above its feet (10 to 20 at half scale), facing the hoist's grab direction, then raises its head, climbs on its tongue (drawn as lines in `TongueUpdate`'s state 3, no art) and settles on the floor above.
19 of the 90 patrolling fleeches meet one within a minute of the map's walk: NE 1, PV 3, SV 15.

**A scrab falling at a line's end** (`Scrab_Landing` for Exoddus, `Scrab_AO_ToFall` for Oddysee; one of 94's open slices).
The four falls the patrol test lists.
Exoddus's SV P2 scrab leaves its line mid-run, so it falls in `Scrab_JumpAndRunToFall`, which ships, under 1.8 of gravity with its speed bleeding away, and lands 50 units down;
only a walk leads into `Scrab_WalkToFall`, which is why that one did not ship.
The three Oddysee scrabs (E1 P6 at (2551,1260), D2 P4 at (2501,299) and (4526,1242)) walk or run off into `Motion_15_ToFall` and find no floor below (E1 P6's into a death drop), so `Scrab_Landing` never comes for them and did not ship either.
The pinned master's record files `Scrab_AO_ToFall` under resource 701; the beta and the disc put it in 700's twelfth table.

**A well letting a leaf go** (`Well_Leaf`, both games).
A well with `emit_leaves` set and its switch 0 or the always-on 1 sends a leaf up on 10 ticks in 256, rolling against the game's random table from a cursor every well shares;
the leaf rises, keeping 0.8 of its speed and gaining 0.5 of fall a tick with a rolled jitter, and dies on a floor or off its screen.
It starts at `leaf_x`/`leaf_y` where they are set (in Exoddus, an offset from the path's Abe start) and at the well's own point where not.
170 Exoddus wells and 49 Oddysee ones, which is what keeps Exoddus's wells in `KEPT_UNSEEN`.

**A falling item on the always-on switch** (`AE_FallingRock_Waiting`, `FallingCrate_Waiting`, `Explosion_Rock`, `Explosion_Stick`, `AirExplosion`;
for Oddysee `FallingMeat_Waiting`, `Meat_Gib`, `Explosion_Stick`).
It waits `fall_interval` in its rumbling art, falls at up to 20 a tick (1.8 more each tick), smashes on its floor and starts over, for good:
nothing can switch id 1 off, and none sets `max_falling_items`.

The smash is a `ParticleBurst`, debris flung in three dimensions and scaled by depth for 91 ticks:
rocks (`Explosion_Rock`), or in the Bonewerkz sticks (`Explosion_Stick`) beside a blast at three quarters scale (`AirExplosion`), and in Oddysee meat and sticks;
the screen shake stays out.

23 Exoddus (6 rocks at half scale in PV P5, 17 crates in the Bonewerkz) and 3 Oddysee (R2 P7).
An Exoddus item is built by the camera holding its rect's midpoint, and each one's rect's bottom point lies on that camera's screen, so none retires after a fall as one whose point lay off it would;
the BW P4 crate at (611,1039), its corner in BWP04C03, is BWP04C06's.
It waits no lower than that camera's top edge, the constructor keeping the smaller of the rect's top and the camera's, so that is where each fall starts.

**A slap lock shaking** (`SlapLock_Shaking`).
A lock that still holds its ghost shakes once in a while: first after 25 to 32 ticks, then every 25 to 280, back to its idle art at the shake's last frame.
53 locks, 12 of which also pulse the invisibility ring every 64 ticks (polygons, no art).

**A status light on** (`Status_Light_Green`).
One light, in BR P25, sits on the always-on switch with no ids to wait on, so it shows green four ticks in eight; the other 318 stay dark at a fresh start.

**The flare running down a web line** (`ChantOrb_Particle` for Exoddus).
Each paramite web line runs a flare down itself at 2 units a tick (1 at half scale) after a rolled start of up to ten ticks, back to its top at the bottom:
the chant orb at 0.3 scale, additive, drawn with its axes swapped.
25 lines.

**The drop shadow** (`ObjectShadow`, both games; one of 94's open slices).
One frame stretched to the creature's frame width on the floor found within 240 units below it, narrowed to that line's ends, scaled down with the drop and drawn subtractively.
The classes that cast one have 1,572 placed Exoddus objects and 455 Oddysee ones.
The painter has no subtractive blend yet.

**A wired Mudokon laughing** (`Mudokon_Speak3@WiredMud`, `Mudokon_SpeakFart@WiredMud`, in `MUDPAL.BND` 532 under a flat grey of 74).
A Mudokon placed wired runs `Brain_4_ListeningToAbe`: it turns to Abe, laughs, then follows him and laughs again every 22 to 30 ticks once still.
With nobody in the world only the laughs remain, and when they fire depends on where Abe is, so this one waits on a reading chosen first, as the angry worker's turn to Abe was left out.
8 Mudokons.

**A sling Mudokon** (`Mudokon_Sling_Idle`, `Mudokon_Sling_Speak`, `DeathFlare_2`; Oddysee, no rule yet).
`Brain_1_Spawn` holds it hidden for about ten ticks, lets off the flare by its feet, and two ticks later shows it with a magenta flash over the screen;
forty ticks on, `Brain_0_GiveCode` whistles its code, a speak per note thirty ticks apart, then it waits for Abe.
Its turn to face Abe on appearing is left out as the others' are.
4 Mudokons in L1.

**A honey sack and the bee hole** (`Honey_Drip`, `Bee_Swarm`; Oddysee).
A hanging sack lets a drip fall every 90 ticks at the first drip target in its camera and keeps a swarm of five bees steering about it;
F2 P2's swarm hole sends a swarm of 20 along the path's lines every 100 ticks unless a rolling ball fills it.
2 sacks (F1 P2, F2 P2; F2's camera has no drip target, so its drips land at the origin, off the map) and 1 hole.

**A claw carrying motion detectors** (`Security_Claw_Upper_NoRotation`; Oddysee).
A claw whose camera holds motion detectors stops rotating and takes them: each detector's flare draws at the claw, a unit left and eleven up, every tick.
3 claws in E2 (P2 at (406,159), P4 at (429,186) and (3476,149)) carrying 8 detectors.
The claw's bob, 8 units on a cosine and a quarter of that on a sine, two angle steps a tick, needs no art and goes with it.

**Two single objects in F1 P2** (`Mudokon_WalkBegin`, `Mudokon_Walk`, `Slig_StandToRun`, `Slig_Running`; Oddysee, shipped ahead in the rebuild that brought the Oddysee rocks' art).
The lift Mudokon walks 64 units in 120 ticks after its camera loads (`ABEBSIC1.BAN` 55, ordinals 1 and 3), and the slig placed to chase and disappear runs off its screen at load and is removed (`SLIG.BND` 412, ordinals 11 and 1).

**Oddysee's Zzz spawners** (`SlogHut`, the decomp's Zzz spawner; no art).
All 10 breathe a Z every 60 ticks, their switches being off, which Exoddus's `zzz` brain already does.

## Shipped (2026-10-13)

**The falling items on the always-on switch** (`fallingitem.js`, their debris in `effects.js`).
Every placed falling item runs the decomp's brain and reads its switch through `switchGet`, so the 26 on id 1 move at a fresh start and the rest wait in their first art until something writes theirs:
each rumbles `fall_interval` in its second art, falls in the engine's 16.16 gaining 1.8 a tick (0.9 at half scale), smashes where the raycast meets the floor of its plane, stands back where it waited in its first art for a tick and rumbles again.

The smash throws the decomp's `ParticleBurst` from the item's own dice cursor, ported per game, and in the Bonewerkz the `AirExplosion` blast beside it;
the item and all it throws show on the screen of the camera that builds it alone.

`tests/unit/sprites.test.js` sweeps the 26 for a minute: each lands on a floor of its plane more than once, throws its debris there and starts over.

An Oddysee rock outside Rupture Farms, none of which falls at a fresh start, rumbles in `AO_FallingRock_Waiting` and bursts into `Explosion_Rock` and sticks once an edit drops it, the sheet having taken both in the rebuild that brought the F1 P2 walk-ins.

Where the sketch was wrong:

- The speed cap is asked before the gain is added, so an item that has passed 20 falls 21.6 a tick (20.7 at half scale), not 20.
- An Oddysee item is built by the camera whose cell holds its rect's corner, where an Exoddus one's holds its midpoint (every object's camera list on both discs), and the camera matters more falling than waiting:
  most items land below their own screen, PV P5's rocks at 560 under a screen ending at 500, the upper two BW P1 crates two and one screens down, R2 P7's meat at 1424 in the slack under its last screen.
  In the game they fall out of view, and their debris flies back into it from below.
- The decomp's `ParticleBurst` is the PC build's in places, and the PS1 builds' code, disassembled, is what the map follows:
  every piece asked for in both games (25 rocks or 20 sticks in Exoddus, where the decomp halves them;
  25 meat or rocks then 25 sticks in Oddysee), flung with the y speed negated in both, a depth speed whose sign one roll decides and a fresh roll sizes, so some pieces drift away from the eye, every piece on the screen drawn however large (the decomp's Exoddus bounds reach 640 and drop a piece past full size), and an item retired on any count but none.
  Beyond their art the games differ only in Exoddus scaling the depth by the burst's scale and Oddysee slowing its sticks to 0.4 and carrying pieces over the void between screens.
- A piece turned back short of the eye plays a sound the dice are rolled for, three rolls a piece (`Math_RandomRange(-64, 46)`, which the decomp comments out as unused, then the volume and the pan;
  an Oddysee meat chunk one, and only on its screen), so the debris spends the item's dice long after the smash.
- `DamageHitItems` is more than damage:
  an Exoddus item whose rect meets a drill's or a mine car's of its scale stops and smashes there, and six BW P4 crates fall through a shaft of running drills, about half their falls ending on one.
  The item reads each drill through a copy of the drill's brain stepped beside its own, in the order its camera's list updates the two, and both rects from their current frames' own bounds, which the sidecars now carry per frame (154 of Exoddus's 202 animations and 91 of Oddysee's 261 have frames whose bounds differ).
  The creatures it would hurt are never in reach: the closest any comes to an always-on item's fall is 17 units, the BW P3 Mudokon.

## Shipped (2026-11-20)

**Where a falling item waits, and when it is drawn** (`furniturerules.js`, `fallingitem.js`).
An item of either game waits at its rect's top and is drawn only in the frames whose own bounding rect reaches the screen of the camera that builds it.
At a fresh start 30 of Exoddus's 93 hang into the top of their screens while they wait (PV P5's six rocks 15 to 21 units, FD P11's nine and FD P13's nine 10, three BW P3 crates 9 to 11, the BW P4 crate at (1976,276) 16 and its two at (563,789) and (614,789) 9) and 63 show nothing;
of Oddysee's 21 only the F2 P2 rock at (2386,128) shows, eight units into its screen, and it is gone on the one frame of its standing art whose rect ends a unit short.
`tests/unit/sprites.test.js` holds both over every placed item.

Where the sketch was wrong:

- The constructor that keeps the smaller of the rect's top and the camera's is the PC build's.
  The PS1 constructor, the same code in every overlay that links the item (15 of Exoddus's 191 and 11 of Oddysee's 29), stores the record's top-left corner as the item's place and reads nothing of the camera, so the 60 Exoddus items whose rects start below their camera's top wait 1 to 21 units lower than that top, and each fall starts there.
- A waiting item is not drawn merely for reaching into its screen.
  The render both executables give every animated object first asks whether the current frame's bounding rect meets the camera's 368×240 window, and a frame's rect is smaller than its art:
  a crate's ends 7 to 10 units above the item's point, which its art reaches, so the twelve Bonewerkz crates that start no more than 5 units below their screen's top show nothing of themselves until they fall.

**The wells' leaves** (`well.js`, the rule in `furniturerules.js`, `raycastFixed` in `collide.js`).
Every well whose record says so and whose switch is none or the always-on id lets its leaves go, 49 in Oddysee on 38 screens and 170 in Exoddus on 126, and `Well_Leaf` leaves `SHIPPED_AHEAD` in both games.

The numbers are the PS1 overlays':
the well's constructor, inits and update and the leaf's constructor and update were read off `F1.OVL` and `MI.OVL`, the same code in each of the 11 Oddysee overlays and 37 Exoddus ones that link them, and run in `tools/oddmap/r3000.py`'s interpreter beside the port, every well of a camera built by its path's own factory from its record, with the executable's multiply, divide, raycast and point-in-camera test, over 1,024 ticks of each of the 164 cameras:
the two agree on the place and speed of every leaf at every tick (in Oddysee the 1,904 of the 1,960 leaves let go that outlive the tick that makes them, over 139,005 leaf-ticks, the other 56 being the D2 P3 ceiling well's below;
in Exoddus all 6,800, over 540,965), on both dice cursors, and on whether the executable's render draws each leaf.

A screen is read as its camera freshly loaded, so its wells share the game's one cursor for wells and their leaves its one for leaves, both from the seed every brain takes, the place in its path's list of the first of those wells;
each well's record flies the whole camera's leaves in a copy of its own and draws its own.

An Exoddus well, which is its screen's own art, now has a rule and leaves `KEPT_UNSEEN` for the known types whose state draws nothing, a leaf being no part of its well:
whether it lets leaves go or not it is a marker with the markers on and present unseen with them off, as before, once its game's sprite sidecar is in, and the leaves fly either way.
Until then it waits on the sidecar as every type with a rule does, where before it did not:
while the sidecar is on its way the well is off the map, with no marker, hover or follow, and where the sidecar failed it is a marker with the markers off too, where it was unseen.

The one Oddysee well that lets leaves go with no art of its own, of a type that had its rule already, is drawn as it was.
A well is pointed at over its rect alone, never over a leaf.

`tests/unit/well.test.js` holds the brain and the rule, a traced leaf of each game against the PlayStation's run and every placed well over those 1,024 ticks, and `tests/unit/kept.test.js` what a well is drawn as.

Where the sketch was wrong:

- A leaf does not die on a floor.
  It comes to rest once, on the first floor of its own plane its flight meets, and from the next tick falls on through that floor and off the foot of its screen;
  only a half-scale leaf dies on a floor, and that a foreground one.
- The cursor every well shares is rolled by each well of the camera in turn, so the wells of one screen never let go on the same roll, and the ten bytes under ten in the table's 256 fall to them by their place in the camera's list:
  on the 34 screens of two wells one lets go 14 leaves in 256 ticks and the other 6, on the 3 Exoddus screens of four 20, 8, 8 and 4, and only on the 6 screens of three ten each.
- No placed well sets `leaf_x` or `leaf_y`, all 355 holding zero in both, so every leaf starts over its own well:
  the middle of the rect, at its top in Oddysee and five below it in Exoddus, whose factory hands the constructor the rect's top plus five.
  The PS1 reads either field as set at any value but zero, where the decomp's Exoddus asks for one above zero.
- The middle is the mean of the rect's two x's.
  The decomp adds half the width scaled by 40/23 to the rect's left, the PC screen's width in a world measure, eight or nine units right of the PS1's start for a rect 24 wide.
- An Oddysee leaf leaves at its well's own exit speed, `exit_x` and `exit_y` in hundredths (2.68 left and 15 up on 27 of the 49), where Exoddus fixes 2 across and 20 up;
  and where an Oddysee exit leads down, on 2 wells, the leaf is drawn behind its well, on layer 22 or 3.
- An Exoddus leaf holds its first move a tick, standing where it is let go, and an Oddysee one moves in the tick that makes it, the engine's loop reaching an object pushed onto its list in the same pass.
- The PlayStation's fixed-point product cuts toward minus infinity, where the decomp's `Math_FixedPoint_Multiply` cuts toward zero, so the four fifths a leaf keeps of a negative speed is a raw unit lower wherever the product is not whole;
  and the PS1 raycast, kept in 24.8, puts a crossing a 256th or two off its floor.
  Both are ported as the console has them ([docs/format-gotchas.md](../docs/format-gotchas.md)); the debris bursts above still use the decomp's product.
- A well lets leaves go where `emit_leaves` is anything but zero on the PS1, and only where it is 1 in the decomp; every placed well holds 0 or 1.
- One Oddysee well, D2 P3's at (300,1056), sits in a ceiling 24 units above its screen with its exit leading down:
  each of its leaves is lost on its first move, off its screen, and none is ever seen, in the game as on the map, while it still takes its share of its screen's rolls.
- One Exoddus well, PV P4's at (600,995), stands five above its floor's own line, so each of its leaves starts on that line:
  the raycast of its first move finds the floor where the leaf stands, and it comes to rest where it is let go and drifts from there on the jitter alone, none rising as the other wells' do.

## Shipped

**Oddysee's Zzz spawners** (the rule in `creaturerules.js`, the `zzz` brain in `effects.js`).
Each of the ten `SlogHut` records lets a Z go from its record's corner while its switch is off, whenever the frame counter has passed its timer, and then sets the timer its delay on, as the decomp's update and the console's do (`ZzzSpawner::VUpdate`;
D4.OVL 0x800c44a8):
seven on a delay of 60 and one each on 45, 35 and 22, where the sketch had every one on 60.
The one in the background, in Scrabanian Temple's Bullet Run, lets go a Z of half the size on layer 20, the rest on 39.

Each Z pops aloud as a sleeper's does ([109](item-109-sound-effects.md)), the brain keeping the pop's statement for the type, which joins those the card of the sleepers' Zs stands by.
One of Rupture Farms Return's stands above its screen's window, so that screen hears three pop and shows the Zs of two, as the console does:
its render places a Z at its point less the camera's offset, which is the cell's corner and 440 across and 240 down, plus the screen's origin of 184 and 120, so this one's is drawn 33 lines above the screen's top and rises from there (R9.OVL 0x800b4e48, EXE 0x8003c7b8 and 0x800199ec, read on the disc).

`tests/unit/sprites.test.js` holds every placed spawner of both games to its corner, switch, delay, layer and scale.

**Oddysee's claws and the flares they carry** (the rules in `hazardrules.js`, `sway` in `motion.js`).
All 26 claws sway about their record's corner, two units across and eight down, half that in the background, the angle two of 256 on a tick, with both their parts at one place.
A claw whose screen has motion detectors holds its upper part still, and each one's flare hangs on it, a unit left and eleven up, on every tick: the three of E2, with eight detectors.
With two claws on a screen, which none has, the last built holds the flares, each claw setting every one of them on its own update.

The update is the disc's (E2.OVL 0x800a6390), run in `tools/oddmap/r3000.py` over the whole sway at both scales, and every place it gives is the map's to the whole unit.
What the update asks of Abe is left out: a claw creeps after him half a unit a tick within its record's width, so each stands where it is built, at the left end of that.

`tests/unit/claw.test.js` holds the sway, the flares and the claw that takes them over made-up screens.

Where the sketch was wrong:

- The bob is eight units on minus the sine and two across on the cosine, which is what the routines the decomp calls `Math_Cosine` and `Math_Sine` give ([docs/format-gotchas.md](../docs/format-gotchas.md)):
  a claw is built two units right of its record's corner and level with it, not eight units under it.

**Seven more of the entries above** (`slaplock.js`, `webflare.js`, `bees.js`, `passwordmudokon.js`, `torturedmudokon.js` and `alarm.js` under `public/js/engine`), drawn with every other kind the map had no brain for ([109](item-109-sound-effects.md)):
the slap locks, the web lines' flares, the sling Mudokons, the honey sacks and the bee hole, the lift Mudokon, the tortured Mudokons' arcs and the Bonewerkz alarms.
Each was run on the disc beside the map's, as placed and with its fields set otherwise, and [docs/viewer-motion.md](../docs/viewer-motion.md#what-each-kind-does-by-its-brain) has what each does and where it was read.

Where the sketch was wrong:

- A slap lock's ring pulses whether it holds a ghost or not: 18 of the 59 pulse it, 12 of them among the 53 that shake.
  A shake begins on the update after its roll is out, 26 to 33 from the start and 26 to 281 after each.
- A web line's flare stands upright, the swapped axes being the PC build's.
- A sling Mudokon is out of sight for fourteen updates, its flare burning from the twelfth, and its words come forty apart, each waiting for its idle to come round, one for each digit of both its codes.
- The bee hole sends fifteen bees where its record asks for twenty, the most the console gives a swarm, and the console keeps four swarms alive at once where the PC build keeps two.
- The lift Mudokon stands for its first 120 updates and walks the 64 units after them.
- A tortured Mudokon's arc stands behind it from the start too, until its body first comes to its last frame, and the body starts in a frame it rolls and goes back to its first two times in three.
  What lights the whole screen with each shock is left out, a choice, for the rate it does so at.

Of F1 P2's two walk-ins the Slig that runs off its screen is left.

## Not shipped, and why

- **Never drawn without Abe**, so the test would refuse them: `Mudokon_TurnWheelEnd` (only Abe's voice stops a wheel worker), Exoddus's `Scrab_WalkToFall` and Oddysee's `Scrab_Landing` (above).
- **Waiting on Abe:** the ring-giving Mudokons, the sick Mudokons' answers, the Glukkon switches, the seven Exoddus sligs placed to chase, the Elum, the surprise-web paramites (none on switch 1), the hand stones.
- **Waiting on a switch off at a fresh start:** all 88 door flames, the security doors, gas, water, the falling items on other ids, the explosion sets, the spawners.
  The train doors and the bee nests, counted here by the PC build, are drawn from the start ([125](item-125-what-the-console-draws-where-the-map-shows-a-marker.md)).
- **Not animations:** the LCD screens and status boards (a font), the gas countdowns and the meters.
  Oddysee's stars were counted here too, the PC build's render of them being empty; the PlayStation's is not, and they are drawn.

## No art needed

These can land whenever their brain is written, without a rebuild:

- The tortured Mudokons' zap: `Electric_Wall`, which ships, flashes behind them at frame 6, which the dice let a loop reach one time in three.
- Exoddus's Fleeches set to go to sleep, the four of Mudanchee Vault's first path: once asleep the console's breathe a Z and snore as any sleeper, where the patrol brain lays them down with neither.
- The two Bonewerkz P14 alarms on the always-on switch, a red flash over the screen.

## Measured (2026-10-08)

| Sheet | Before | After |
|---|---|---|
| Exoddus | 645,363 bytes, 1,458 rows | 722,343 bytes, 1,667 rows |
| Oddysee | 955,619 bytes, 1,878 rows | 972,239 bytes, 1,952 rows |

The map data came out byte for byte as before.
The Oddysee sheet now has 96 rows left under the builder's 2048-row cap;
the two F1 P2 walk-ins would take it to 2,037, and past the cap the sheet goes on to a second PNG, which the viewer already reads as a list.

## Measured (2026-10-13)

The rebuild that added the Oddysee rocks' waiting art (`AO_FallingRock_Waiting`, `F2ROCK.BAN` 2007 ordinal 1) and rock debris (`Explosion_Rock`, `DEBRIS00.BAN` 1105) and the two F1 P2 walk-ins took the Oddysee sheet from 972,239 bytes and 1,952 rows to two PNGs of 1,010,514 bytes and 2,043 rows and 960 bytes and 7 rows, the builder's 2048-row cap passed by seven.
The map data and the Exoddus sheet came out byte for byte as before.

## Grown since filing

One rebuild a game has put six more animations on the sheets ahead of their code:
for Oddysee the Mudokon's hello and its pull at a lever, for Exoddus a tortured Mudokon's release and its death, which only an edit reaches, all four drawn since, and the flying Slig's turn at rest onto its way and its start up from rest, which wait on its motions ([109](item-109-sound-effects.md)).

Since [99](item-099-sprite-sheets-per-family.md) the sheets are one per family, so a rebuild re-packs only the sheets of the families it changes, and the cost that had these animations ship ahead is a family's sheet rather than the whole game's.

The angry worker and the status lights have a plan of their own, undecided ([110](item-110-switches-come-alive.md)), on a switch table a path's objects share:
the worker's pull and wheel take their eight names off `SHIPPED_AHEAD` in its second slice and the lights `Status_Light_Green` in its third.
Read with that table, BR P25's is not the one light lit with nobody playing:
the wheel PV P15's worker turns sets id 23, the own id of six of that path's nine lights, which show green four ticks in eight from then on.
