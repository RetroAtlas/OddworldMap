# Viewer: what moves by itself

The cycles that are arithmetic on the clock's tick, the brains and the dice they roll, what each kind does by one, the creatures on patrol, what a brain gives off, and what each of them leaves out.
Where a sprite stands and how it is painted is [viewer-geometry.md](viewer-geometry.md)'s, and what a cycle or a brain sounds [viewer-sound.md](viewer-sound.md)'s.

## The cycles

- A motion detector's laser runs a cycle, arithmetic on the scene's tick with no state kept (`laser` in `resolveRecord`), and its tick is the update's count:
  tick t draws the laser where its detector's t-th update since the camera built it leaves it, and tick 0 where the constructor does, on the left edge of its rect for a direction of none and on the right for any other (E2.OVL 0x800a4944 and M5.OVL 0x800a6564, read on the discs, where the decomp knows 0 and 1 alone).
  The discs' own code was run for it once in `tools/oddmap/r3000.py`:
  each overlay that holds the class built every detector its game places from the record's own bytes by its constructor and ran its update 1,200 ticks with nothing alive to meet the laser, and the cycle has the laser where every run leaves it at every tick and asks tick for tick as every run does.
  - A detector whose `disable_switch_id` a fresh game reads as on, the always-on id, shows no laser and makes no sweep and no blip, its flare standing:
    both discs' updates clear the laser's render flag and return ahead of the sweep while that switch reads on (E2.OVL 0x800a4ca0 and M5.OVL 0x800a698c, read on the discs), Exoddus's where no Greeter carries the detector.
- A UXB's light runs a cycle on the same count (`uxb`).
  - The light before a pattern's first green is red whichever way the engine's flag for it stands:
    a constructor leaves that flag as it finds it in memory the console's own allocator hands out (Oddysee's clears it in its two Stockyards levels), but the flag only chooses which of the two ticks the update asks to have sounded, and the palette is the one the set-up loaded until an update loads the green.
  - Before a pattern's first green the tick the cycle asks for is the red one, the map's reading, where the console's is the flag's:
    a UXB whose pattern opens on a digit of two or more, 6 of Oddysee's 16 armed ones and 50 of Exoddus's 62, asks for the green tick under its red light for as long as the flag reads clear and for the red one where it reads set, and from its first green on the flag is the light's.
    No armed UXB of Oddysee's Stockyards, where the flag is known, opens on such a digit.
  - The discs' own code was run for it once in `tools/oddmap/r3000.py`:
    Oddysee's executable and each overlay of Exoddus's two discs that holds the class built every armed UXB its game places, and ten patterns no placed one has, from the record's own bytes by its constructor, then ran its update 600 ticks, once with the flag clear and once with it set;
    the cycle shows the animation, the frame and the light's palette every run leaves at every tick, and asks tick for tick what every run of the placed ones asks with the flag set, and with it clear but before the first green.
  - What the run also shows is left as it was:
    the console draws the flash through whatever palette the light last loaded, so the flash that follows a green light is green, about a third of the flashes the placed patterns give, and the map draws every flash in the light's own red, the sheets carrying the flash in that palette alone.
- A Mine's body runs a cycle that moves nothing (`mine`):
  its loop stands as a plain loop's does, two frames held four ticks each over the flash's two held two, and the cycle is there to say what the Mine's update asks for.
  The discs' own code was run for it once in `tools/oddmap/r3000.py`:
  Oddysee's executable and each overlay of Exoddus's two discs that holds the class built every Mine its game places from the record's own bytes by its constructor, then ran its update 400 ticks with the word free and the Mine on the camera's window, and the cycle asks tick for tick as every run does.
  Run a camera at a time too, the Mines of its list built and updated in the list's order from a free word, the first listed alone asks, on every camera of either game that holds a Mine.
- A swinging ball runs a cycle that moves it between layers (`swing`, which `layerAt` reads):
  its update sets it in front of the scenery or behind it, layers 36 and 22, 17 and 3 in the background, by the frame the last step left it in, and each frame stands a tick sooner than a loop's, its constructor having stepped it once (F2.OVL 0x800c533c and 0x800c5558).
  - One whose point lies off its screen is gone from its first update, and so is one on any level but the Paramonian Temple, the only one whose paths load its art.
- Oddysee's light effects (the glows and the door and hub lights) pulse on one shared timer, whose level is the colour each is drawn in, all three channels alike, but for the flint glow, the one switchable light, which pulses in red alone until its switch is thrown and in green after.
  A glow is as wide and as high as its `size` about its record's corner, and a door's light or a hub's as large as its art from that corner, a door's six units on, the art's own offset read for none.
  That is their update and their render (R1.OVL 0x800a65a0 and 0x800a68d4).
- An animation that does not loop plays once and stays on its last frame with no cycle at all, which is how Exoddus's train door slides shut from its first update (BA.OVL 0x800cfc08 and 0x800cfdc4).
  The console waits only while Abe steps through a door, and keeps one place for all of a path's, so those of a screen stand where the last built does.

## The brains

- The objects that act on their own run the decomp's brains (`BRAINS` and `MOTIONS`, declared in patrolkit.js and filled by the brain modules), stepped a tick at a time in the engine's own order, the brain and then the motion of whatever it left current, reading the last-frame flag and frame the previous tick's animation step left behind.
  - A device's stroke is the brain's offset from the record's anchor, so a saw blade or a drill stands at its rest position in the rule and travels in the brain.
  - The dice are the game's:
    `Math_NextRandom` walks a 256-byte table the sidecar carries off the executable, from a seed, and the seed is the one reading in it, the object's place in its path's list, since the game's is wherever its global counter stood when the screen loaded;
    a class with its own index into the table (the Slog, the Fleech) walks a second copy of the seed.
    - A camera's Fleeches roll on the one cursor the console keeps for them all (a byte of the overlay's, SV.OVL 0x800dbb90, which its code steps at 23 places and clears at none, read on the disc):
      the map starts it at the place of the first Fleech the camera's list holds, a choice as every seed is, each hanging one takes a byte of it for its swing as it is built, every one takes a byte in its turn of the first update, those placed asleep and those hanging too (the patrol brain's opening state, 0x800b03f8, read on the disc), and those on patrol then roll on in the list's order, each in its turn of an update, so a record's brain steps the others on patrol beside its own, those the list holds after it a tick behind (`peer`).
    - The wells are the one class read a camera at a time:
      the game keeps one index for every well and one for every leaf, and only one camera's are alive at once, so the wells a camera builds that let leaves go roll the seed between them, a roll each a tick in the order its list holds them, their leaves take the second copy, and the seed is the place of the first of those wells.
  - A fresh game's switches read off except id 1, which always reads on, and a device that writes its own switch is answered from a table of its own.
  - What one creature does to another is left out, each brain stepping as though no other creature stood in its path.
- A new brain is a module beside the others:
  it registers its `BRAINS` entry, the `MOTIONS` entries keyed by the animations it chains and, where its construction sets state, a `STARTS` entry into the tables patrolkit.js declares, with each sound it makes stated in `SOUNDS` ([viewer-sound.md](viewer-sound.md)), and brains.js imports it so that it loads;
  the kind's rule hands the record to it through `brain`, or through `patrol` in spritekit.js for a creature walking the lines;
  its animations join `tools/data/sprite_anims.json` under a family by [docs/builder.md](builder.md)'s rules;
  `tests/unit/motion.test.js` pins what it does at given ticks, and `tests/unit/sprites.test.js` holds the rest, failing a sidecar animation no record reaches within its window and a record parked on an animation that neither loops nor is a listed one-shot, so an animation the brain never plays stays out of the sidecar.
- A brain whose object steps its own animation, by a hold it rolls or a frame it sets, keeps in `frame` the one each tick leaves it on.
- A walker that stops covering ground, or turns about where it stands, joins a list a test holds ([builder.md](builder.md)).

## What each kind does by its brain

What is said here to follow a disc's code is held to it for every type `tools/object_verify.py` has a row for:
each placed record, and for most of them records an edit can make, is run on that code beside what the map draws of it, a picture and an update at a time, and [ps1-objects.md](ps1-objects.md) has what of them is not held.

- The drill is stepped as its disc's code steps it:
  in sixteen bits of a fraction, its speed's code of 250 read as 0x3333 of a unit, a stroke begun on the update that finds the frame count at its timer, where the PC build waits until past it, and its sparks set off from where its point last stood by the stroke its update leaves it in, by its speed and two more on its way out, where the PC build takes two off, by its speed on its way back and on the update that turns it back.
  - On the update that ends the stroke, whose rest is rolled ahead of them, the console's routine takes the offset from a register it sets only in a stroke, which its caller leaves holding the drill's own address (MI.OVL 0x800a6cc4 and 0x800a71f8, read on the disc), so the pair is thrown by the low half of an address the allocator decides, which, were every such half as likely, is a thousand units off or more for all but about three addresses in a hundred and off the drill's own screen for all but under one:
    the map rolls that pair and draws none, a choice, where the PC build throws it at the drill's own point.
- Oddysee's crouched scrubber sets its first two timers as absolute frames the counter is long past, so its first scrub stands alone and its first break opens with a turn, and the port keeps the quirk.
- The awake Slog's two idle timers and the flag its head-raise sets are memory no constructor writes in either game, so the console's Slog starts on whatever was there:
  a timer under the frame count growls, or scratches, from its first idle update, one over it not until the count comes to it, and a flag found set holds its first growl on its fourth frame.
  The map takes both timers as long past and the flag as clear, a choice, so that its first idle update growls and its next scratches, but where the roll its idle makes ahead of both raises its head.
- The Slog is stepped as its disc's code steps it:
  Exoddus's constructor ends on the object's own update, so the brain's first state is spent as the Slog is built and its first update, its timers taken so, growls (B3.OVL 0x800c6ba0), where Oddysee's first update is that state;
  a growl after a woof stops its animation on its fourth frame and puts the growl timer a dozen frames on, which brings the next growl, and Oddysee's growl sets the animation stepping again once that timer is past, so the frame stands fourteen updates, where Exoddus's update sets it stepping on the next, so it stands two (D3.OVL 0x800b8bb8, B3.OVL 0x800c79e0);
  and Oddysee's return to idle from a raised head rolls a timer nothing reads off the Slogs' own dice, a byte Exoddus's does not take (D3.OVL 0x800b716c).
- A patrolling Paramite waits, turns or draws a hiss as both discs' code has it with nobody for it to see (the idle states of its patrol, Oddysee's F3.OVL 0x800ba328 and Exoddus's PV.OVL 0x800ba70c, each wait on an animation's end a test of the last-frame bit, as the decomp has it), and is stood on its grid as it returns to its idle from either, where the turn's end and the hiss's call MapFollowMe (`followMe`;
  F3.OVL 0x800c0ac0 and 0x800c1b94, PV.OVL 0x800c3534 and 0x800c518c):
  Exoddus's is built on its grid and stays, and Oddysee's, built where its record puts it, moves up to twelve units onto it as its first turn or hiss ends, within the cell of the camera that builds it, its place in its stack kept.
  The way it faces as it is built is the map's, both constructors turning it by where Abe stands.
- Oddysee's background Glukkon rolls on its first update for a timer nothing reads, and goes back to its idle once its line's animation is done (`st.m.done`), the flag the console's animation step sets as it passes the last frame, a frame's hold after the last frame first shows, where the PC build tests for the last frame (R6.OVL 0x800aba8c and 0x800abccc, EXE 0x80064c40).
- A rock sack and a bone bag sway by an animation whose hold their constructors clear, each frame standing the two to ten updates they roll as they find the last one's run out (F1.OVL 0x800b9848 and 0x800b9aa8, MI.OVL 0x800c1efc and FD.OVL 0x800a636c), on layer 27 at either scale, where a meat sack keeps its animation's hold and its scale's layer.
- A star over Oddysee's Stockyards or its Return burns low for two to eight updates and flares for four to eight, over and over, each as its rolls have it and as bright as another makes it (E1.OVL 0x800a5b80).
  - It is three pixels by four, half clear, laid from its record's corner with its art's own offset read for none, by a routine of its own (E1.OVL 0x800a5e00) that the PC build leaves empty, so that no star shows there.
  - The overlays of the Stockyards' first four paths and of its Return's build every light effect as a star, whatever its type (E1.OVL 0x800c6e70), so that eight their records call glows are among the 39.
    The Stockyards' sixth path and the farms have the door lights' factory, which makes of a star an object that draws nothing.
- Oddysee's ring Mudokon says hello once, sixty updates after it is built, and stands from then on (F1.OVL 0x800b7160), as nobody answers it.
  One an edit sets to act without its password pulls the lever before it from its first update, its lever staying as it is.
  The two placed to give their rings so, in Rupture Farms' return, chant from theirs on the console and ring Abe; the map stands them, a choice, there being nobody to give a ring to.
- The Mudokon at the Beehive's lift walks in as far as its record has it once 120 updates are out, and says its hello sixty after it stands (F1.OVL 0x800b7320 and 0x800b3de8), on patrol, so that the Patrols toggle holds it in place.
  - It walks by the console's own routine (`linewalk.js`), which covers less than its stride on a slope, the square root there being six steps of an iteration that wants more;
    the other walkers' `moveOnLine` takes the whole stride.
  - One that comes on a wall stands there for good and says nothing.
  - One whose floor ends stands at the edge until the rest of its way is counted down, a choice:
    the console plays the fall of ABEEDGE.BAN there, a file this Mudokon's constructor never asks for, over the walk's, and hangs it where it left the floor.
- An Exoddus alarm whose switch reads on as its screen loads reddens it in rounds of forty updates, in four steps up to a red of a hundred added at a quarter, held for seventeen, and four down, for as long as its record has it last (BW.OVL 0x800cd3fc and 0x800cd55c).
  - The second of a screen ends on its first update, the console keeping one alarm at a time.
  - The console's goes on reddening whichever screen Abe walks to next on its path, where the map leaves it on its own.
- A hoist that leads off its screen lets rocks fall from about its top in both games, and any other hoist nothing:
  each falls faster by six tenths of a unit an update, bounces once off the floor under it and falls on through until it is off the screen, where a roll has picked which of three it is and another the wait until the next.
  - Oddysee makes an object of each, with no end to how many, and bounces them off walls too (EXE 0x80036a80 and 0x80036e48);
    Exoddus keeps four at most in the hoist itself and draws them with no test of a frame (EXE 0x800417f8 and 0x80041c40).
  - In Rupture Farms and its return they are sparks, the file those paths' factories load, and the Board Room's loads none, so nothing falls there.
    An edit's hoist falls as its level's would, a choice where the level places none.
- An Exoddus slap lock shakes for as long as it holds its ghost, first 26 to 33 updates after it is built and then 26 to 281 after each shake, and one that gives invisibility pulses a green ring from forty units over its foot on every sixty-fourth of the frame count, ghost or none (NE.OVL 0x800b09d4 and 0x800b0ca8).
  - Its ghost is gone where the tomb's switch of its second reads on.
  - Where a path's overlay builds no ring the console pulses none (EXE 0x8004a934): every path that holds a lock has one that does, and the map pulses it wherever an edit puts a lock, a choice.
- An Exoddus tortured Mudokon runs its body's loop from a frame rolled as it is built, and each update that finds it on its seventh rolls:
  two times in three it goes back to its first, and else it goes on through its shock, an arc, the electric wall's own loop, behind it from there to its last (BG.OVL 0x800b72f0 and BI.OVL 0x800bb67c).
  - The arc is there as it is built too, until the body first comes to its last.
  - One whose kill switch reads on shakes by an animation of its own and goes on sparking, and one whose release reads on falls for five updates and is gone, its tears and its arc with the first of them.
  - Its own render lays its tears and its arc with no test of a frame, so those are cut by their screen alone.
  - The console lights the whole screen as each shock starts and one time in eleven on each update through it: four to seven times a second on the screens that hold them, up to fourteen in one.
    The map leaves the flashes out, a choice: web accessibility guidelines allow three a second (WCAG 2.3.1), past which a flash can set off a seizure.
- An Exoddus web line runs a flare down itself, the chant orb at three tenths, two units an update or one in the background, from its top once the wait it rolls as it is built is out and again from there past its foot (PV.OVL 0x800d5f08 and 0x800d6a24).
  The console adds it ahead of the line and so over it, which is why it is a record of its own before the line's (0x800d6490).
  It stands upright there, where the PC build swaps its axes.
- Oddysee's death clock counts two minutes down from its first update where its switch reads on, in the tally boards' font and palette (R6.OVL 0x800a6004 and 0x800a631c), under an alarm of its own that reddens its screen in the same rounds as Exoddus's from the third, added whole (0x800a4ddc), unseen in the Stockyards.
  - It stands at none for three seconds and starts over, a choice: the console ends Abe then, 3,690 updates on, and his path begins again with him.
  - The gas it lets in at none is left out with all gas.
  - One whose switch reads off stands at two minutes, and runs with one on its screen that reads on, the console keeping one start for them all.
    The start is the whole path's there, so that a waiting clock Abe comes to late is running; the map reads each screen as its camera freshly loaded.
- Exoddus's gas countdown writes its record's own time the same way (FE.OVL 0x800a3e90 and 0x800a4424), and stands at the whole of it until its switch reads on, which none placed does at a fresh start.
  - One an edit sets on the always-on id counts from its first update in whole seconds of what is left (0x800a410c), with every other on its screen, under an alarm the first of them sets off for as long, its red a quarter of Oddysee's.
    One whose stopping switch reads on holds them all at the whole of theirs.
  - It starts over three seconds past none, as the death clock does, and lets in no gas.
- An Exoddus meter stands full where its record starts it so and its switch reads off, as six of the thirteen do, its dial nineteen polygons side by side over its corner (B3.OVL 0x800a9284 and 0x800a9730), and is not drawn otherwise.
  - One of fewer bars than none, which only an edit makes, runs the mine's alarm from its first update (M7.OVL 0x800ae870 and 0x800a3024), and where the last of a screen is one each of them writes the time left.
    It stands at none once it is out, without the shaking the console's ends in, and is written whole past 99 minutes, a choice, where the console's letters overrun the memory it keeps for five.
  - One of no bars stops the console as it is built, and the map draws it as any other, a choice.
- Oddysee's sling Mudokon is out of sight until its fifteenth update, a flare burning at its feet from the twelfth, and shows itself as magenta is added over its screen for that one (L1.OVL 0x800c6d00).
  It then has a word for each digit of its two codes, one every forty updates as its idle comes round to its first frame (0x800c687c), or one alone where its record has it ask for them.
  - It stands on the foreground's floor at either scale, its constructor looking for one before it reads its scale (0x800c6120), and one that finds none or stands off its screen is gone from its first update.
  - Its turn to Abe as it appears is left out, and so are the flare's first two frames where it burns at a screen's very top.
- Oddysee's bees fly by one brain for all the honey sacks, nests and holes of a screen (`bees.js`), since the console keeps four swarms alive at once, of fifteen bees at most, where the PC build keeps two of twenty-five (F1.OVL 0x800c988c).
  - A sack keeps five about its point and lets a drip fall at the first target its camera lists, on its ninety-first update and every ninety-one after (F1.OVL 0x800b0030 and 0x800b0384);
    a nest keeps as many about its corner as its record says (`amount_of_bees`, F1.OVL 0x800cb320);
    the hole in the Paramonian Temple sends a swarm up the track its rect crosses on its interval, unless a ball lies over its corner (F3.OVL 0x800c61b4).
  - A bee turns for the swarm's point by a quarter of the way every sixth update and rolls how far it goes each way (F1.OVL 0x800c9ce0), and the first drawn is the swarm's own picture with the rest its copies, in its colour (F1.OVL 0x800cae04).
    The point is led along its track by the console's own walk in 16.16 (`linewalk.js`, EXE 0x80066b18), since a fraction dropped there has a bee elsewhere within a hundred updates.
  - A hole set to send its bees after Abe sends none, nor does a nest whose switch reads on (F1.OVL 0x800cb478), and a swarm that comes on a creature the console would have it chase goes on its way, which none placed meets.
    A sack is drawn wherever an edit puts it, a choice, where the console has its art on the two screens whose camera files carry it.
- A falling item waits at its rect's top in both games, whichever cell that lies in, and is drawn by that test too, in the frames that reach the screen of the camera that builds it (the brain's `seen`, which `resolveRecord` asks of the frame it is about to show;
  [ps1-fallingitem.md](ps1-fallingitem.md) has how both are held to the discs' own code):
  a crate's frames carry a bounding rect ending seven to ten units above the item's point, which their art reaches, so a crate hanging less than that into its screen shows nothing, and a rock one frame of whose standing art ends short of the screen is gone for that frame.
- The LCD screens (`LCDScreen`, `LCD`) scroll their messages in the game's own font, by the `lcd` brain in [js/engine/lcd.js](../public/js/engine/lcd.js), a port of the screen's update and render as the PS1 overlays run them rather than as the decomp has them, the decomp's numbers being the PC build's ([docs/format-gotchas.md](format-gotchas.md) has the facts and where they were read).
  A board whose fixed message and whole random range are blank returns no record and runs dark, present unseen like an open door.
  The console ticks such a board once, at its first update, and the map, which has no record of it, does not: 20 of Oddysee's 45 and 4 of Exoddus's 64, of which the console builds 14 and 4.
- A hint fly spells its message while Abe chants, by the `hintfly` brain as the PS1 overlays run it ([docs/format-gotchas.md](format-gotchas.md) has where the decomp differs, [ps1-hintfly.md](ps1-hintfly.md) how the brain is held to the disc's own code).

## The creatures on patrol

- The creatures on patrol run the same machinery with a world under them (`patrol` in spritekit.js), behind the dependent Display toggle `show.patrols` (key `b`), which stays greyed while the objects are not shown or the setting is off.
  - That world holds two walls for each slam door a fresh game's switches hold shut, as the door's constructor adds them to the path's lines (SV.OVL 0x800d3bbc), each standing from a walker's first update whichever camera's list holds it, as all the map lays in a walker's world does, a choice, where the console builds one only as its camera loads, so that which stand there hangs on where the player has been.
  - A trap door's rule draws it closed or open by the test its constructor lays its floor by, its start state another than its switch's (R1.OVL 0x800d0334 and BA.OVL 0x800cff24, read on the discs).
  - A moving bomb carried over the void between Oddysee's screens keeps the engine's slip of reading the vertical skip's velocity against x.
  - `tlvAt`, the rectangle probe for a bound, a stopper or a slam door, is taken over the whole path where the engine takes it over the camera cell's own list.
  - In Oddysee a side of a Slig's zone that no bound gives reads zero, as the decomp clears the zone before its scan, and a Slig that no bound matched at all takes the decomp's hack values 12809 and 6405, where the console's constructor stores nothing to the zone but what its scan matches, in memory its allocator hands over as it finds it (D1.OVL 0x800c44ec, EXE 0x8007fabc), and so walks such a Slig by whatever was there:
    three are so placed, and Scrabania's, a stopper within its reach either way, turns about where it stands whatever the zone holds;
  - Exoddus's constructor leaves a missed side the same way (B1.OVL 0x800c6f00, EXE 0x8006ec90), and the map reads it as zero:
    of the seventeen so placed three, a stopper within their reach either way, turn about where they stand whatever the zone holds, nine more turn about where they stand or where the first thing to their left stops them, and five of the Bonewerkz come on a wall they would walk through and stand at it reloading.
    The console's Slig does one of a few such things by what its memory held, and never stands still.
  - Where a motion has carried an Exoddus Scrab into an enemy stopper its update puts it back across, by the first two words of the first object its point's camera lists at its point, a way and a switch that reads on, which are the stopper's own where it stands first there and another object's where that one does, the word after a first field of four bytes or an only field being none, as in every record the discs hold (SV.OVL 0x800caf3c to 0x800cb01c and 0x800cc14c, with the search of one camera's list at EXE 0x8005cbf4, read on the disc, as the decomp has it;
    Oddysee's makes no such test by the decomp), so that one knocked back into a stopper behind it is held short of it and one walking where such words lie walks on the spot, which no placed Scrab does.
  - Of Exoddus's Fleeches 22 of the 90 on patrol climb a hoist within their first 600 updates, one of them two hoists, and a hoist the raised head no longer finds over it, which every placed one does, is climbed as the brain first found it, a choice.
  - The Slurg creeps a unit every other tick with no floor following, pauses on its rolled timer in its turning art without turning, and turns at a Scrab bound at its own point, a wall six units ahead or an edge, its start_direction naming the way it does not go first.
  - The Greeter's three records (body, flare, laser) each run the whole brain and read their own part of it, the body timing every part, the flare and the laser each looping its own animation on from the Greeter's first tick, being objects of their own whose animations nothing sets again (the detector's update, FD.OVL 0x800ac960, calls for none, read on the disc, and the decomp's laser has no update), the laser riding along and sweeping two units a tick between the ends of its reach with fifteen-tick waits, through a word as through its roll, the detector's update lighting both while the Greeter patrols or turns and leaving them as they are while it speaks (FD.OVL 0x800acdac, read on the disc).
  - The Bat hangs its ticks_before_moving, takes off accelerating 1.8 a tick along its track and, where the game removes it at the chain's end, returns to its perch as a fresh screen would show it.
  - The flying Slig's motions are the map's own chain over the PC build's animations (`FLY_MOTIONS`), which parts from the console's, in these three ways among others:
    one that starts straight up from rest is drawn idle as it rises, where the console starts it through an animation of its own, on the sheets and undrawn ([format-gotchas.md](format-gotchas.md));
    one that sinks and is pushed up plays its turn-round into its rise, where the console's ends its descent or levels out and keeps the turn-round for a push away from its facing (BA.OVL 0x800ae3e8, read on the disc);
    and one at rest turns on its turn's last frame, where the console's pushed sideways turns on its fifth (BA.OVL 0x800ae140, read on the disc).
  - What the patrols leave out, each stated:
    a Fleech's death of a fall of over 300 units, 150 at half scale, which none placed falls, so that one an edit builds so high lands as any other;
    the fall at a line's end;
    the Scrab's walk-to-run transitions, which only a chase asks for, and its death in a DeathDrop its walk enters, a yell and a death its update makes of one at its point;
    and the Elum, which exists only once Abe has reached its start.

## What a brain gives off

- A brain may give off effects, read back by `resolveEffects` and painted with the records on layers of their own, clipped to the camera an effect names or else the one its point falls in.
  The sit-chanting Mudokon lets its first chant orb go as it is built, its constructor ending on a call of its update (L1.OVL 0x800ae754, read on the disc).
  A Fleech's tongue is read on the disc, the render at SV.OVL 0x800ab5b0 and each frame's point off `FLEECH.BAN`, but for when a frame's point is taken, which is the decomp's.
  A Z, its burst and a strike's sparks are lines of whole pixels ([js/painter/lines.js](../public/js/painter/lines.js)), their corners the discs' render routines' and their steps an emulator's, held to frames of both running games.
  What stays out, each gated on a switch or a player: gas and water, the bees a nest sends after Abe, and the leaves of a well whose switch a fresh game holds off.
- An ability ring's pulse is a band between two edges, spreading four units an update, its colour three quarters of the last's at each, and gone past fifty units or off its screen (SV.OVL 0x800c849c, the Exoddus overlay's own).
  Its corners are the console's, sixteen of them, thirty-two past fifty units wide and sixty-four past a hundred and fifty, held to 111 rings its render laid on the disc at both scales, and the painter fills the band whole where the console lays a polygon a side.
- A brain may hold a `tint` as well, a colour added over the whole of the screen it names, as both games lay a plain tile over the picture (EXE 0x80057228 in Exoddus, read on the disc).
- And it may hold `faces`, polygons of four corners each with a colour, which stand over what is behind them.
  They are filled pixel by pixel ([js/painter/faces.js](../public/js/painter/faces.js)) as the console's GPU fills them, held to 266 pixels of its captures in nugget's `tests/gpu/raster`, but that a shade is kept whole where the console keeps five bits of it.
