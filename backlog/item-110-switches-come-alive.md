# 110. Switches come alive

**Status:** undecided · whether to build the rest, slice 1 standing, and three choices about a visitor's press · **Effort:** large;
slice 2 medium, the rest small to medium, each more if its port is to be held to a run of the disc's own code · **Where:** viewer;
slice 4 needs the base discs, slice 7's art three releases' too

**Filed:** 2026-11-26, from a read of 2026-11-19 over the pinned decomp, the base discs and the shipped data:
who works a switch with nobody playing, what answers to one, and how a visitor could press one.

## What and why

Exoddus places 15 angry workers: with nobody playing, 14 pull a lever again and again and one turns a wheel for good.
The map stands each in `Mudokon_Idle` beside a lever that never moves, though the pull and the turning wheel are on the sheets ([97](item-097-draw-the-shipped-ahead-sprites.md)).
Every other switch but one plate waits on Abe: the wiring overlay ([84](item-084-switch-wiring-overlay.md)) draws what each would do and nothing does it.
Both want a switch table the objects of a path share, which the engine lacks.

## Findings

The game, by the decomp at the pin;
the worker's lever states (BR.OVL 0x800bf5ac, and BM.OVL 0x800c2ae4 with its flat 90 at 0x800c2d68), the lever's update (BR.OVL 0x800d9be4), the wheel's (MI.OVL 0x800db060) and the plate's (SV.OVL 0x800da064) also by the PlayStation's code, read and not run:

- `Mudokon::Brain_8_AngryWorker` waits 30 to 45 ticks, a flat 90 after a pull in the Brewery Ender, finds the lever a grid ahead and up and calls `Lever::VPull`, never reading the answer:
  a pull every 49 to 64 ticks, every 109 in the Ender.
  One in a WorkWheel's rect starts the wheel and turns for good.
  It runs only with Abe within 750 by 520 units, a gate [94](item-094-live-map.md) sets aside for every Mudokon.
- `Lever::vUpdate` operates on the last of the pull's 11 frames and refuses a pull for 19 ticks;
  `WorkWheel::vUpdate` sets its id every tick past `activation_time` and clears it past a non-zero `off_time` (two wheels).
- The 15 stand at 14 levers, all toggles, and PV P15's wheel (4 on demo paths), whose id an invisible switch of that path writes too, once Abe stands in it.
  On played paths they drive 8 trap doors (3 through a TimerTrigger), 10 electric walls, 9 drills, 3 slam doors and 6 status lights.
  BR P1's two self-closing trap doors and BR P12's four one-stroke drills write their id off as they finish, so every pull there opens or strokes; elsewhere a pull undoes the last.
- **What each works**, the eleven on played paths, counted over the shipped data:

  | Worker | Works | Id | What reads it |
  |---|---|---|---|
  | BR P1 (900, 340) | the lever, left | 158 | trap doors at (825, 460) and (925, 460), self-closing after 10 and 5 ticks |
  | BR P1 (1750, 340) | the lever, right | 166 | a TimerTrigger of interval 1 onto 167, 168 and 170: trap doors at (1625, 460), (1700, 460) and (1775, 460) |
  | BR P5 (1025, 600) | the lever, right | 36 | trap doors at (975, 460) and (925, 460), walls at (900, 460) and (1050, 460) |
  | BR P5 (675, 860) | the lever, right | 32 | five walls, three of them on at a fresh start |
  | BR P5 (1375, 960) | the lever, left | 33 | three walls, one of them on |
  | BR P12 (2075, 320) | the lever, right | 110 | drills at (2100, 340) and (2000, 340), a stroke of 36 and 40 ticks |
  | BR P12 (1900, 320) | the lever, left | 109 | drills at (2125, 340) and (1975, 340), 48 and 32 ticks |
  | BR P14 (1300, 340) | the lever, right | 139 | slam doors at (1150, 440) and (1425, 440), shut at a fresh start |
  | BR P14 (1700, 340) | the lever, right | 137 | a slam door at (1525, 440), shut |
  | BM P1 (1250, 1380) | the lever, left | 16 | a trap door at (1350, 1500), self-closing after 120 |
  | PV P15 (1450, 340) | the wheel | 23 | five drills and six status lights, on some 8 ticks after it starts |

  The four on demo paths are copies: BR P7's work 158 and 166, BR P13's 32 and 33.
- **A pull, tick by tick**, off the code and the frame counts: the lever's sound on the pull's frame 3, the switch on its last, the 11th, the worker idle again at the 18th and the lever at the 19th.
  A worker's first wait is 30 to 45 in the Ender too, and one that finds no lever rolls its wait all the same.
- A Mudokon's constructor stands it where its rect's diagonal meets a floor, the top of a closed trap door built before it included:
  54 Exoddus Mudokons (44 on played paths, BM P1's worker one) stand on such a door and are drawn at their rect's foot, which for 50 of them (40) lies below the door's top, for 45 by 4 units.
  Oddysee's constructor does the same, and `Fleech::Init` stands a Fleech on a floor within 24 units under its rect's top, such a door included:
  R1 P15's Mudokon is drawn 7 units under its door's top and 11 Fleeches at their rect's top, 20 to 22 units above a door with no floor between, where the nine that are awake find no line to walk;
  six of the eleven are placed after their door in the path's order.
  No slice here moves those twelve.
- Nothing else works a switch unattended but one Scrab on patrol (SV P6), left out: its step onto a plate rests on 3 units and another clock.
  The rest wait on Abe: on played paths 464 of Exoddus's 476 levers, wheels, plates and rings and its 113 invisible switches, and Oddysee's 113 and 84.
  Of all those, 580 and 196 write a live id, and 151 and 136 of them reach on their own path, through its gates, nothing these slices move:
  no trap door, slam door, wall, drill, saw, status light, falling item, LCD screen or Zzz spawner.

What a circuit has to answer, read in the decomp alone:

- **The table is a level's**: 256 counters, id 0 reading 0 and id 1 reading 1, with `SwitchStates_Do_Operation` refusing both.
  A change of level clears 2 to 255 in Exoddus and 0 to 235 in Oddysee, a change of path or camera nothing, and a death puts the save's back.
- **Most of what listens reads it every update**:
  a light, a wall, either kind of door, a trap door, a drill, a saw, a falling item, a bomb, a Zzz spawner, a lift mover, a door's blocker and flame, and the spawners.
  A bird portal, Oddysee's chime lock and its lights over doors read it once, as they are built.
- **The gates compute only once built**, when their own screen is loaded, where the map has the whole path at once:
  a TimerTrigger toggles its four outputs `trigger_interval` after its input leaves the value it was built on, and again as the input returns;
  a WheelSyncer writes its output every tick from its six inputs;
  a MultiSwitchController runs its action where all six come on within `on_off_delay`, and zeroes them where they do not;
  a gate door writes the AND of its eight hubs into its own id every tick.
- **Some write their own id off as they finish**:
  a self-closing trap door (60 in Exoddus and 16 in Oddysee), a drill of behaviour 2 (8), a saw of type 2 (2), a falling item that resets (69 and 15 on a live id) and a spawner whose creature dies.
  Two of Oddysee's, R1 P20's at (1453, 712) and (1503, 712), stand open at a fresh start and close themselves by a timer nothing sets there, so what they do is open.
- **A plate** that anyone works (42 of Exoddus's 102, all four of Oddysee's) takes any living object of its scale whose point is inside its rect, and Exoddus's ignores whoever stands on it at its first update.
- **An express well's switch** also picks which of its two destinations it rides to ([docs/format-gotchas.md](../docs/format-gotchas.md)), which a press would change.

The map:

- Every brain has a switch table of its own (`freshState`'s `sw`) and steps alone (`brainAt`);
  Abe's chant, the one outside input, is a log of scene ticks per record (`setChanted`), which a replay hears.
- An animation the base gains in a family a release carries fails `CommittedOverlays` until that release is built again off its discs.
  Three Oddysee releases (Spain, France and the first USA pressing) carry Switch; none carries TrapDoor or Door, or Exoddus's Switch or Light.

## The work

Every object of a path is live at once, as the map shows every screen.
Each slice ships a changelog entry and first reads its classes off the overlays by disassembly, the decomp being the PC build's.
None is run beside a model as the hint fly, the falling item's place and the wells' leaves are ([docs/ps1-code.md](../docs/ps1-code.md)):
the lever's and the wheel's timing lies in animation flags that such a run would be answering rather than running, and `Brain_8_AngryWorker` is one case of the Mudokon's brain table.
What such a check would share stands in `tools/oddmap` all the same (`records.py`, `render.py`, `collide.py`, `fixed.py`).

Docs:
`docs/viewer-geometry.md` and `docs/viewer-motion.md` in all;
`docs/viewer.md` from 2;
`docs/testing.md` in 2, 3, 5 and 6;
`docs/viewer-panels.md` in 5 and 6;
`docs/format-gotchas.md` where an overlay parts from the decomp;
CLAUDE.md in 2 and 4, for their new module;
[97](item-097-draw-the-shipped-ahead-sprites.md)'s Shipped record in 2 and 3;
About's line on the pointer in 5.

**1. Mudokons on their trap doors.**
No art.
`VIEWS` in `tools/pixels.js` first gains BR P5, BM P1 and PV P15, a commit of its own, the matrix's 30 views holding no Brewery or Vault path.
Then `rule("AE", "Mudokon")` in `rules/mudokonrules.js` raycasts its camera's closed trap doors with the path's lines.
Unit: a pinned placement in `sprites.test.js`.

**2. The workers work.**
No rebuild; two commits.
First the circuit in `engine/motion.js`, drawing nothing new:
the records of a path whose brains name a common live id, or one another as a worker does its lever, share one table and step together, a tick at a time in the path's object order;
any other record steps alone as today.
`pathRecords` in `rules/sprites.js` builds a path's records whole and joins them, the one call `spriteRecords` makes.

Then `angryworker` in `engine/idlebrains.js` and `lever` and `wheel` in a new `engine/switchgear.js`, `rules/mudokonrules.js` finding a state 2 Mudokon's lever or wheel by the engine's probe;
the nine drills answer through `switchGet` as they stand.
Eight names leave `SHIPPED_AHEAD`.

Unit: a new `tests/unit/circuits.test.js` holds the 15 to the numbers above, a circuit without a worker to what its records draw alone, and an ask behind a circuit's tick to what the run showed.
Browser, `motion.spec.js`: a worked lever moves (the page joins its circuits).

**3. Walls and lights.**
No rebuild; `switchgear.js` and `rules/hazardrules.js`.
A brain says when its state draws nothing (`gone`), apart from hiding a frame, and `drawnAs` in `painter/kept.js` asks it at the paint's tick, where it asks today whether an object's records are all `bodiless` as an Exoddus well's are, before its test for the art:
an object whose records are all gone reads as one with none, a marker under Markers for the rest, else unseen.
A wall of either game gets a record in either state (35 of the 135 are off), gone while its id equals `start_state`.

StatusLight gets a rule and `vUpdate` whole but its red:
with its own id on it is green, steady while a listed id is off and then lit four ticks in eight, counted from the lit half so a stopped clock shows BR P25's, the one lit at a fresh start;
six of PV P15's nine come on with its wheel.

`sprites.test.js`'s sweep counts a turn between shown and gone as moving and asks no showing of a record gone throughout; `sheets.spec.js`'s list for Necrum Mines P1 gains Light.
Unit: `circuits.test.js`, `kept.test.js`.
Browser, `markers.spec.js`: a wall its brain hides paints its marker.

**4. One rebuild, and the doors the workers work.**
Base discs only.
`tools/data/sprite_anims.json` takes, each another ordinal of a file it names already, Exoddus's trap door and slam door transitions, pressed plates, ring pulls and `Status_Light_Red`, Oddysee's trap door transitions and both games' door openings;
Oddysee's Switch family stays as it is.
Then the trap door's four states, its id written back as a closing ends;
the slam door, MI P6's open at a fresh start (id 1, which always reads on);
and TimerTrigger as the first gate, a circuit member with a brain and no record, from a new `rules/gaterules.js`.
Unit: `circuits.test.js` holds BR P1's five ids.

**5. A visitor's hand on Exoddus's levers and wheels.**
After the decisions; no rebuild.
`press` in `motion.js` is a log of scene ticks per record like the chant's, emptied when the scene starts over (`resetScene`).
A lever hears one as `VPull` from the pointer's side (the left from its row) and refuses it mid-pull, its worker pulling against it all the same.
A wheel is held by one press and let go by the next, clearing its id where `turn_off_when_stopped` says; PV P15's, its place taken, takes none.
The light's red lands here (own id off, a listed one on): 71 lights list a lever's or a wheel's id.

A press is offered only while `motionRunning()`:
with the clock stopped the tool is greyed and the click lists, so with motion reduced, by the system or by Reduce motion in Settings, nothing is pressed.
`painter/spriteart.js` exports it to `chrome/interaction.js` (between follow and list), `chrome/hover.js` (the hint line and cursor), `panels/campanel.js` (a row tool) and `panels/place.js` (a start-over line).
A press answers with a toast naming what it operates and how many objects read it, the screen reader's sign too, and `paintWires` draws a wire full strength while its id reads on.

A falling item keeps its own copy of each drill in its way (`peer`; 10 pairs, all BW P4's): nothing in the Bonewerkz turns those drills' id 151 on, so no press reaches them.

`sprites.test.js` sweeps each path again with its switches pressed, which takes the press-only names off `SHIPPED_AHEAD`.
Unit: `motion.test.js` (the log replays), `circuits.test.js` (a toggle pressed twice, a refused pull).
Browser, in a spec of their own, `motion.spec.js` standing at 781 of its 800 lines:
a click and the row tool each start a pull, the tool greys with the clock stopped, starting over puts the lever back.

**6. Exoddus's plates, rings and invisible switches.**
Art from 4.
A plate is stood on by one press and left by the next;
a ring is one pull, its puller letting go at once;
an invisible switch fires once after its `delay`, from its row alone;
MultiSwitchController and WheelSyncer join the gates.
Unit: a case each in `circuits.test.js`.
Browser: the row tool on an invisible switch.

**7. Oddysee.**
Trap doors (art from 4), IdSplitter, and levers, rings and the plate pressed in their still art, their motion a rebuild that needs the three releases' discs too.
Oddysee's 84 invisible switches are in none of these slices.

After these, slices of their own:
doors opening (art from 4), lift movers, the patrols reading the scene's table, what a press makes fall or die, and the wells whose leaves wait on a switch (20 in Oddysee, 46 in Exoddus, 6 of those on demo paths).

No slice here brings a sound, and where a switch's sounds land is not planned:
[109](item-109-sound-effects.md) leaves the sounds that wait on a switch to the work that throws one, and counts a sound's rolls as its brain's.
By the decomp a lever sounds its pull, a trigger in the Mines, the Bonewerkz, FeeCo, the Barracks and the Brewery, and the sound its record names where its id changed;
a turning wheel squeaks every tenth tick at a volume it rolls.

## The decisions to make

Whether to build it as planned.
Slices 1 to 4 rest on none of the three choices below and wait on that alone.
As planned takes in two things a verdict may overrule.

- One is the bar above, no port run beside the disc's own code, where the tree holds three that are:
  a check a class, as [docs/ps1-code.md](../docs/ps1-code.md) lays out for the next port, is a model, a finder of its routines by their shape, a run on a disc machine and the port's test held to the model's numbers, and slice 1, whose constructor has been read off the PC build alone, is then more than small.
- The other is five readings that are the map's own and not the game's:
  a light's blink counted from its lit half, where the game's phase is its frame counter (slice 3);
  a lever pulled from its left when the press comes from its row, and a worked wheel taking no press (5);
  a ring's puller letting go at once, and an invisible switch firing once after its delay, where the game's arms again at once and fires again for as long as Abe stands in it (6).

**How a press is made.**
(a) A click or tap on a switch drawn as its sprite (a lever, a wheel, a plate, a ring) operates it, as a click on a door follows it, and a tool on the object's row in the screen list operates anything, invisible switches included.
(b) The row's tool alone; no gesture on the map changes.
Recommended: (a), one step on every device, the pointer standing in for Abe as it does at a hint fly.
It costs the click or tap that lists a screen today on 476 Exoddus and 113 Oddysee levers, wheels, plates and rings; (b) keeps that and costs two steps a press.
The row's tool is built either way, an invisible switch's zone being up to a screen wide and neither a keyboard nor a screen reader able to point at the map.
Under either, unless the verdict says otherwise, a press is offered only while the scene's clock runs, and the switches that ask more than a hand (Ruled out) take none, though the row's tool could write their id bare.

**What puts a press back.**
(a) The scene:
a press lasts until the path starts over (leaving and returning, a reload, an edit, Objects off and on, or a "start this path over" line the place panel shows while a press stands), and a toggle also goes back by a second press, as in the game;
nothing is stored, linked or exported, and an embed takes a press as it takes the chant.
(b) The level, for the visit, the game's own scope: presses kept in memory and replayed into each path's scene as it opens.
(c) Kept on the device or carried in the link, which is under Ruled out.

Recommended: (a), which (b) can follow.
It is what the scene does on every arrival;
a second press undoes the 180 of Exoddus's 274 levers and 36 of Oddysee's 101 that are toggles, and the panel's line is the one explicit put-back for the other 94 and 65, which a second pull does not undo in the game either.

(b) alone reaches the 75 Oddysee and 137 Exoddus consumers whose switch sits on another path, mostly doors with their flames and status lights, at the cost of a mark wherever a path stands not as shipped, an answer for ids two paths reuse (BR P1's 158 is its demo copy's too, and BR P25's hub door rewrites it every tick) and for the ranges the game wipes as Abe passes (13 ResetSwitchRange objects, Oddysee's 14 ResetPath), and a replay that skips every transition.

**What a press does to who is in its way.**
(a) Nothing, until falls and deaths are drawn as slices of their own:
a creature stays in the air over 31 of the 107 Exoddus trap doors a switch on their path opens (27 Mudokons, 11 Fleeches;
1 of Oddysee's 27), Sligs pass through six walls, ten drills run over a Slig, a Slog or a Mudokon, and a paused Slig is deaf to a lever's noise on four paths.
(b) Those switches take no press until then: no untrue aftermath, at the cost of levers that refuse by a rule a visitor cannot see, which the game has not.
Recommended: (a).
Nothing a worker drives reaches anyone, and the falls and deaths want art the sheets lack and ports, of the kind [94](item-094-live-map.md) leaves open at a line's end.

## Ruled out

- **One lockstep for every brain of a path, or private copies of the writers.**
  A lockstep steps every brain at each paint, hidden categories included; a copy of a reader that writes its id back needs every other copy.
- **A use mode, a key, or the pointer as Abe's body.**
  One more tool to exclude with ruler, route and edit; nothing for touch; a pan across an invisible switch would fire it.
- **A press kept on the device or in the link.**
  A store with marks and a forget-all, as edits have, or a link that opens on what the game never shows at a fresh start, which [42](item-042-level-editor.md) refused for edits.
- **The switches that ask more than a hand.**
  Slap locks, Glukkon switches, security doors, hand stones, the crawling Slig's button, chime locks and bell stones (107 with a live id on Exoddus's played paths, 29 on Oddysee's) want a ghost, a Glukkon, a voice or a code, and art the sheets lack.

## Unverified

- Only the worker's lever states, the lever's and the wheel's updates and the plate's with its test of who stands on it were read on the PlayStation, by disassembly and on the base discs;
  the worker's wheel states were not.
  The rest is the PC decomp's, the three constructors that stand a creature on a trap door included, where the falling item's proved the PC build's alone ([97](item-097-draw-the-shipped-ahead-sprites.md)), and nothing here is held to a run of the disc's own routine.
- Tick counts come from the code and the frame rule.
  The path's object order stands in for a camera's list: it can move a reaction by a tick, and it decides which door is built before who stands on it.
  The stagger a worker adds to other Mudokons' holds is left out.
- The new animations' ordinals and frame counts were not looked up; the decomp's slam door table may have opening and closing swapped, and Oddysee's pressed plate has no name in it.
  No release's disc was read.
- That nothing else works a switch unattended was swept over what the map walks alone, for 18,000 ticks.
- Nothing here was run in a browser, a suite or a build; what a click, a tap, the hover line and the row tools do is read off the handlers.

## Shipped

**Slice 1**, wider than it was sketched: *Stand creatures on the trap doors and lifts built under them* (7015087fc).
Every rule of either game that casts for its object's floor casts over the trap doors and the lifts at rest built before the object as well as over the path's lines, so 52 Mudokons, R1 P15's among them, four of Oddysee's Scrabs and two Slogs stand where they were drawn at their rect's edge.
The Findings' counts of who is drawn there are of the tree before it.
The pixel matrix has not gained BR P5, BM P1 and PV P15, which slice 2's first commit now wants.
