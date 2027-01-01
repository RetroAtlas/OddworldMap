# Viewer: geometry, rendering and interaction

The canvas's touch and keys, the minimap and the export controls;
the one painter and the whole-path export;
the gaps toggle and the cell grid;
what draws solid and what dotted;
barrier posts, pens and switch wiring;
the objects as sprites, where a rule, a cycle or a brain follows the disc against the decomp, where the map chooses, and what the rules leave out;
and the four alignment anchors to check a geometry change against.
A camera's cell, its 368×240 window and the slack between windows are defined in [docs/format-gotchas.md](format-gotchas.md), and drawing code reads them off `geometry` and `LAYOUT`, never from per-game literals.
Display against Settings is [docs/viewer-boot.md](viewer-boot.md)'s taxonomy.

## The canvas, the minimap and the export controls

- `body`'s `touch-action: manipulation` drops double-tap zoom, and with it the tap delay a zoomable page otherwise costs, while leaving pinch alone.
- Every keydown guard reads `typingIn` ([js/ui/dom.js](../public/js/ui/dom.js)) rather than a rule of its own, the map's keys in [js/chrome/interaction.js](../public/js/chrome/interaction.js), the panels' Escape, the world graph's capture-phase handler and search's `/` alike:
  a text-like input, a textarea or a select keeps the keys for its typing, a checkbox does not, because a click on a Display toggle or an Objects filter leaves it focused and a checkbox has no typing to protect.
- `#minimap` is deliberately not `.chrome`: an embed is exactly where orientation help is scarce.
- `#exportMenu` is the sidebar's one Export control:
  a `<details>` holding the three export buttons, closed at every boot and remembered nowhere, sitting after `#toggles` rather than inside it because an export is an action and not a Display flip.
  It opens on a click rather than a hover, since a hover has nothing for touch (the sidebar is a drawer on a phone, where the tooltips already have to filter hover events to the mouse) and nothing for the keyboard, where the summary is a disclosure button of the browser's own;
  and it stays open across a press, so a button's own progress label and dimming are in view while its export runs, which a menu closing on the click would hide.
  The world graph hides the two image exports inside it and leaves the disclosure standing for the third.
- The JSON export button (`#exportJsonBtn`, in [js/chrome/export.js](../public/js/chrome/export.js)) hands the standing path over as the level editor's document.
  It refuses rather than writing a file whose manifest holds a miss, because relive's importer aborts the process outright on a missing numeric property, and it says on the way out what the artefact costs:
  `ImportCameraAndFG1` removes every FG1 chunk unconditionally and re-adds one only from layers the JSON carries, so importing an art-free document strips the path's foreground masks.
  - Emitting the layers instead is not a builder change waiting on a rebuild, which is what this looked like from the import contract alone:
    relive's layer buffers are `u16[4][240][640]` and its masks are screen-space, while a PlayStation screen is 368 wide.
    What we could emit describes the narrower screen, so the masks cannot be derived from this data at any cost and the download says what it drops.

## The one painter and the whole-path export

- `paint` in [js/painter/render.js](../public/js/painter/render.js) is the one painter, and `draw()` is only the live canvas's call to it;
  [js/chrome/export.js](../public/js/chrome/export.js) calls it again into an offscreen canvas sized to a whole path, which is what "Export whole path" saves.
  A change to the painter or the modules it draws from that is to draw exactly as before is proven with `npm run pixels`, which finds the page's modules by name in each tree it compares ([docs/testing.md](testing.md#where-a-check-lives)).
  - Its `transients` flag gates the affordances that are the live view's alone.
    The two spotlights are why the flag exists rather than a note:
    each dims everything it is *not* focused on (a wire to 0.12, an arrow to 0.15), so exporting mid-hover would bake in a near-invisible overlay rather than a stray mark.
    The ruler and the route do render, being deliberate annotation.

## The gaps toggle and the cell grid

- The "Gaps between screens" Display toggle (`setSpacing` in [js/data/state.js](../public/js/data/state.js), off by default, key `s`) lays screens at the cell's own pitch instead of packed edge to edge, so the slack shows at the size the game addresses it.
  The transform degenerates to `dX(wx) = wx - winX`, draw space becoming world space shifted, and a screen's interior stays 1:1 either way, which is what keeps a permalink's zoom meaning the same thing in both.
  - `LAYOUT` is `GEO` with `cellW`/`cellH` standing for the pitch in force.
    Anything reading a pitch reads that rather than the data's, which is why the live callers hand it to `screenRuns` and `lineRuns`:
    the dotting has to answer to how the map is laid out now, not to how it ships.
    - `imports.test.js` fails `model.js` reaching `state.js` by any chain, and names the chain:
      a model call answers for the layout and the place it is handed, never for the layout or selection that happens to be live.
      The display filter is the one live input it keeps: `snapTarget` asks `markerShown` and `PENS.on` the way the painter and the hover test do.
    - A geometry invariant is asked at both pitches (`pitches` in `tests/unit/fixtures.js`), because the two disagree in one direction only:
      a rule that collapses the slack unconditionally is exactly right packed and short by a slack per boundary spaced, so the packed half alone can never say so.
  - The fold in `lineRuns` collapses only where the packing leaves it no draw space.
    Spaced out it is real canvas, so a line crossing the gap draws dotted across it rather than vanishing, and the marking keeps meaning what it meant: this is ground the game never renders.
    - Asked of the axes the fold crosses and no others.
      Along an axis it stays inside its window it travels real screen distance, which is none of the fold's, so a rule reading that axis keeps every descending line's crossing and packed draws it over the neighbour the fold lands on.
      Nor is the draw space worth measuring off the fold's own ends: a cut sits exactly on a cell boundary, `at(t)` puts it back an ulp low, and `Math.floor` hands back the cell before it.
  - A screen sits `winX`/`winY` inside its own cell, so `cellOrigin` steps the cell's corner back from the screen's and everything framing a cell reads it:
    the grid, the minimap, the fit's bounds (`pathFit`).
    Drawing the grid on the screen's corner instead puts the whole gap on one side and reads every leftward overhang as the neighbour's, which is what AO's +256/+120 makes obvious and AE's +0/+0 hides entirely.

## What draws solid and what dotted

- `screenRuns` ([js/model/model.js](../public/js/model/model.js)) splits a marker into the part drawn where the object really is and the part drawn over the slack between camera windows, which the packing folds onto a neighbour's artwork.
  Always on, like the background-plane treatment: it says what is being drawn rather than offering a reading, so it earns no Display toggle.
  - `whole` is the common case, and the one that must stay cheap:
    a marker inside one window, and equally one straddling windows whose runs touch, because the slack between them takes no draw space at all.
    Straddling does not settle it on its own, since a marker can cross one axis cleanly and still trail into the slack on the other: 1433 AE markers reach a second window and 978 of those come back whole.
  - Dotting whatever leaves a marker's own cell is the tempting rule and is wrong.
    In AE it would dot real screen coverage on 1506 of the 1783 markers it touches; in AO, on 1 of 1232.
    Eyeballing the rule on Oddysee, where the slack is far too wide for a marker to cross, would have said it works.
  - The runs are measured against the **drawn** extent, not the world span.
    A world span that crosses the slack is longer than what is drawn for it, so comparing the two would call every straddling marker partial.
  - The screen list and the numbers panel bucket by the world cell a marker's top-left corner falls in (`tlvCell`), never by where it is drawn, so one folded onto a neighbour's artwork is still listed under its own cell and not the neighbour's.
    The tag is what says why it is not visible there.
  - `drawSpan` frames a marker's box by the screen it covers rather than by its own two ends, and gives it the leading overhang, that screen, then the trailing one.
    Framing it end by end walks the box off the very screen it covers whenever those ends fall in different cells, which leaves the solid clip outside the box and inverts the dotting:
    the part on screen dotted, the part in the slack solid.
    The covered stretch is the drawn distance between its first and last on-screen point, never the sum of the screens under it:
    summing folds away slack the spaced layout hands real canvas, and the box stops short of its own far edge.
  - `drawBox` is that framing on both axes and `markerCentre` its middle, and every surface anchored on a marker reads them:
    the wires and connection arrows of an object whose marker is what is drawn, the rect hover tests and the ring a permalink highlights, and the ruler's snap.
    Re-deriving any of those from `dX(t.x1)`/`dX(t.x2)` puts the marker in one place and its answer in another; spaced the two agree exactly, so the disagreement only ever shows packed.
  - Pointing at a line asks `lineRuns` as well: the hover test walks the drawn pieces and the ruler snaps to the polyline's own ends.
    The straight run between a line's two transformed ends is not where a folded line is drawn, and 42 AO lines and 749 AE ones are drawn more than a unit off it.

## Barrier posts, pens and switch wiring

- `markerShown` is the one marker-visibility rule (drawing, hover and the ruler's snapping all ask it), so what is drawn is exactly what can be pointed at, and a post snaps on its line rather than its stamp's middle.
- The switch wiring overlay (`computeWiring` in [js/model/model.js](../public/js/model/model.js), reading the per-game `WIRES` table in [js/config.js](../public/js/config.js)) draws producer→consumer edges between objects whose wire fields share a live switch id — the "Switch wiring" Display toggle, on by default.
  - The near-miss to remember in the table: HandStone's `trigger_switch_id` *is* a real write (the same Abe.cpp line MovieHandStone uses) even though the stone also copies it into a field marked unused.
  - The tooltip's wiring lines describe the drawn wires — a local partner in a hidden category is neither drawn nor named, while a cross-path note names a path rather than a marker — and state only what exists, never absence:
    the table is curated from the engine's verified read/write sites, so an id can always drive something it has no evidence for.

## Objects as themselves: the sprites

- The "Objects as themselves" Display toggle (`show.objects`, on by default, key `o`) draws each placed object the game has a sprite for as that sprite instead of its marker, animating on the engine's clock while the "Animate the objects" setting (`animate`, on by default) allows:
  the sprites are a Display matter, what is drawn now, and their animation a Settings one.
  - Position is the constructor's own arithmetic, not the marker's:
    most standing objects take the rect's midpoint or corner, snap x to the engine's grid (`snapX`, 25 units at full scale and 13 at half, each game from its own origin) and raycast down to the floor (`raycastDown`, the nearest line of the asked types, foreground or background by scale), so a sprite stands on the collision line the game stands it on and not on its rectangle's bottom edge.
  - A lift is the factory's to build, not each start point's:
    a camera builds its objects in its list's order, and a LiftPoint gets no lift where one already stands within its span (Exoddus also asking for the same lift id), so where a level puts two start points on one shaft in one camera, the first the list reaches builds the lift and the other draws nothing.
    Where the two lie on two screens the map stands a lift at each, a choice, each screen showing what a camera with no past builds there, where the console keeps the one lift the first of the two cameras to load builds:
    Scrabania's path 4, the Bonewerkz's path 9 and the Brewery's ender's path 1 hold such a shaft.
    A shaft with no start point gets its lift at the first stop its path lists, where the game builds it at the stop whose camera loads first ([format-gotchas.md](format-gotchas.md)).
    - Its ropes hang where the lift's update rehangs them every tick, not where the constructor first puts them:
      a camera's objects are built at the end of a tick, so the update has run before the lift is first drawn, and Oddysee's constructor hangs the right-hand rope fifty units higher, short of the platform.
  - A drill starts on at any word of its `start_state_on` but none, as its constructor reads it (MI.OVL 0x800a678c, read on the disc), where the decomp wants the word one.
  - A meat saw stands twelve units across from its record's corner, its blade and its motor alike, as its constructor puts it (R1.OVL 0x800ada1c, read on the disc, the lines alike in each of the five overlays that link it), where the decomp has eight;
    its hums and strokes are heard from that point.
  - A door stands as its record starts it whatever its switch:
    both constructors take the always-on id as no switch (R1.OVL 0x800a7b7c and MI.OVL 0x800a5c14, read on the discs, the lines alike in each of the 45 overlays of Exoddus's that hold a door), so the ten doors Exoddus places on that id stand as the rest do.
    Exoddus's is shut at any start state but none and Oddysee's at any word of `door_closed` but none, and an Exoddus tasks door whose eight hubs all read on sets a switch of its own as it is built (MI.OVL 0x800a5c40 to 0x800a5d54), so one an edit gives eight hubs of the always-on id stands the other way from its start.
  - Oddysee adds its base render offset to where a frame draws, five units down on every physics object, which the rule context carries as `yOff` and `draw` adds unless a rule zeroes it, as the engine's classes that zero it do;
    Exoddus has none.
  - An object whose constructor sets 0x8000 of its animation's flags goes to the GPU as a raw texture, drawn in the colours its art is stored in whatever colour the object holds, so its rule states 128, where `draw` would give it the game's default.
    A background animation is one in both games (EXE 0x8001969c and EXE 0x8001c3d4, read on the discs), and a campfire's art has the sky behind it painted in, so at the default it stands in a dark box.
  - Every record is placed in the coordinates of the camera its anchor falls in and clipped to that camera's window, as the game shows an object only on the screen it stands on, unless the record names a camera of its own (`camAt`):
    - a falling item lives on the screen of the camera that builds it, the one whose object list holds it, and is gone at any camera change unless it is falling, so it shows on that screen alone, wherever its anchor lies or falls;
    - a meat saw and a drill are held to the screen of the camera that builds them as well, wherever a rise or a stroke carries their point, a drill dying at every change of camera and a saw once Abe is 1,024 units from it across;
    - and a trapdoor and a lift's platform with its bottom wheel are drawn on the screen of the camera that builds them too, where the game's render, which draws an object on the screen its frame's bounding rect meets, finds them.
      Their art stands 72 to 83 units above their point, so one whose rect starts near the foot of an Exoddus screen has its point in the cell below, which would clip the whole of it away;
      48 of Exoddus's 150 trapdoors and 48 of its 90 lifts stand so.
      A lift's top wheel stays on its pulley's own screen, the game drawing it by the pulley's point.
    - An object that goes with its camera is drawn on that camera's screen alone and only in the frames whose own bounding rect, smaller than its art, reaches it, the test both games' render makes of every animated object (EXE 0x80020330 and EXE 0x80025fb0), which a rule asks for by handing `draw` its `builtBy` as `held`:
      the discs' own code draws a boom machine, a meat sack and an orb stood across every edge of a screen, at either scale, in the same frames.
  - Within a layer the sprites lie as the game's draw list has them:
    the game adds each picture at the head of its layer's list (EXE 0x8006b31c and EXE 0x8006aaec, read on the discs), so what it adds later lies under what it added before, a later object under an earlier one and an object's later picture under its first.
    A rule lists an object's pictures in the order the game adds them, a bomb's light before its body.
    What a brain gives off is an object built later still, so it lies under every sprite of its layer, the younger under the older, as sleepers' Zs do in both running games;
    a Fleech's tongue, a hint's flies and a screen's text, which their own objects draw, stay with those.
  - The foreground masks go down among the sprites untinted, one per layer a camera's FG1 blocks draw on, or dimmed as the screens are while Dim backgrounds is on, and the FG1 toggle's tinted highlight goes over all of it:
    a mask covers the sprites of every layer below its own and lies under those of its own layer.
    That is where the game puts a full block's tile, its screen manager drawing after every object, and where a partial block lies whenever its FG1 object follows the camera's objects in the draw list, as the camera load builds them;
    the list's removals move its last entry into the hole, so the game's own order there turns on how the camera was reached, and the map takes the load's.
  - `syncMotion` in `spriteart.js` is the one place that decides whether the clock runs, answering the toggle, the two settings, `visibilitychange`, `graph-changed` and a change of the system's answer.
    It says the clock when its decision changes, and only then, as `clock-changed` on the window with `detail: { running }`, sent once the clock stands as it says:
    a stop as the toggle, a setting, the tab, the graph or the system takes the clock away, or as a path is opened whose sprites have yet to stand, and a start as one of them gives it back, or from inside the paint that first stands a place's sprites, so what listens must not paint in answer.
    A sync that changes nothing says nothing, the patrols' turn and a scene started over among them, which a record's ticks and generation tell ([viewer-sound.md](viewer-sound.md)).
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
    - The six placed were run on the disc over 170 updates at either scale and each speed, and the map has each on the same frame and layer at every one.
  - The objects that act on their own run the decomp's brains (`BRAINS` and `MOTIONS`, declared in patrolkit.js and filled by the brain modules), stepped a tick at a time in the engine's own order, the brain and then the motion of whatever it left current, reading the last-frame flag and frame the previous tick's animation step left behind.
    - A device's stroke is the brain's offset from the record's anchor, so a saw blade or a drill stands at its rest position in the rule and travels in the brain.
    - The drill is stepped as its disc's code steps it:
      in sixteen bits of a fraction, its speed's code of 250 read as 0x3333 of a unit, a stroke begun on the update that finds the frame count at its timer, where the PC build waits until past it, and its sparks set off from where its point last stood by the stroke its update leaves it in, by its speed and two more on its way out, where the PC build takes two off, by its speed on its way back and on the update that turns it back.
      - On the update that ends the stroke, whose rest is rolled ahead of them, the console's routine takes the offset from a register it sets only in a stroke, which its caller leaves holding the drill's own address (MI.OVL 0x800a6cc4 and 0x800a71f8, read on the disc), so the pair is thrown by the low half of an address the allocator decides, which, were every such half as likely, is a thousand units off or more for all but about three addresses in a hundred and off the drill's own screen for all but under one:
        the map rolls that pair and draws none, a choice, where the PC build throws it at the drill's own point.
    - The dice are the game's:
      `Math_NextRandom` walks a 256-byte table the sidecar carries off the executable, from a seed, and the seed is the one reading in it, the object's place in its path's list, since the game's is wherever its global counter stood when the screen loaded;
      a class with its own index into the table (the Slog, the Fleech) walks a second copy of the seed.
      - A camera's Fleeches roll on the one cursor the console keeps for them all (a byte of the overlay's, SV.OVL 0x800dbb90, which its code steps at 23 places and clears at none, read on the disc):
        the map starts it at the place of the first Fleech the camera's list holds, a choice as every seed is, each hanging one takes a byte of it for its swing as it is built, every one takes a byte in its turn of the first update, those placed asleep and those hanging too (the patrol brain's opening state, 0x800b03f8, read on the disc), and those on patrol then roll on in the list's order, each in its turn of an update, so a record's brain steps the others on patrol beside its own, those the list holds after it a tick behind (`peer`).
      - The wells are the one class read a camera at a time:
        the game keeps one index for every well and one for every leaf, and only one camera's are alive at once, so the wells a camera builds that let leaves go roll the seed between them, a roll each a tick in the order its list holds them, their leaves take the second copy, and the seed is the place of the first of those wells.
    - A fresh game's switches read off except id 1, which always reads on, and a device that writes its own switch is answered from a table of its own.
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
    - What one creature does to another is left out, each brain stepping as though no other creature stood in its path.
    - Oddysee's background Glukkon rolls on its first update for a timer nothing reads, and goes back to its idle once its line's animation is done (`st.m.done`), the flag the console's animation step sets as it passes the last frame, a frame's hold after the last frame first shows, where the PC build tests for the last frame (R6.OVL 0x800aba8c and 0x800abccc, EXE 0x80064c40).
    - A rock sack and a bone bag sway by an animation whose hold their constructors clear, each frame standing the two to ten updates they roll as they find the last one's run out (F1.OVL 0x800b9848 and 0x800b9aa8, MI.OVL 0x800c1efc and FD.OVL 0x800a636c), on layer 27 at either scale, where a meat sack keeps its animation's hold and its scale's layer:
      every one placed was run on the discs at both scales over dice of one byte, and the map comes to each frame on the same updates.
    - Oddysee's ring Mudokon says hello once, sixty updates after it is built, and stands from then on (F1.OVL 0x800b7160, every one run on the disc), as nobody answers it.
      One an edit sets to act without its password pulls the lever before it from its first update, its lever staying as it is.
      The two placed to give their rings so, in Rupture Farms' return, chant from theirs on the console and ring Abe; the map stands them, a choice, there being nobody to give a ring to.
    - The Mudokon at the Beehive's lift walks in as far as its record has it once 120 updates are out, and says its hello sixty after it stands (F1.OVL 0x800b7320 and 0x800b3de8), on patrol, so that the Patrols toggle holds it in place.
      - It walks by the console's own routine (`linewalk.js`), which covers less than its stride on a slope, the square root there being six steps of an iteration that wants more;
        the other walkers' `moveOnLine` takes the whole stride.
      - One that comes on a wall stands there for good and says nothing.
      - One whose floor ends stands at the edge until the rest of its way is counted down, a choice:
        the console plays the fall of ABEEDGE.BAN there, a file this Mudokon's constructor never asks for, over the walk's, and hangs it where it left the floor.
      - It was run on the disc as placed and made up, on a slope, between walls and off an edge, and the map has it at the same point along its floor at every update.
    - Oddysee's bees fly by one brain for all the honey sacks and holes of a screen (`bees.js`), since the console keeps four swarms alive at once, of fifteen bees at most, where the PC build keeps two of twenty-five (F1.OVL 0x800c988c).
      - A sack keeps five about its point and lets a drip fall at the first target its camera lists, on its ninety-first update and every ninety-one after (F1.OVL 0x800b0030 and 0x800b0384);
        the hole in the Paramonian Temple sends a swarm up the track its rect crosses on its interval, unless a ball lies over its corner (F3.OVL 0x800c61b4).
      - A bee turns for the swarm's point by a quarter of the way every sixth update and rolls how far it goes each way (F1.OVL 0x800c9ce0), and the first drawn is the swarm's own picture with the rest its copies, in its colour (F1.OVL 0x800cae04).
        The point is led along its track by the console's own walk in 16.16 (`linewalk.js`, EXE 0x80066b18), since a fraction dropped there has a bee elsewhere within a hundred updates.
      - Both were run on the disc as placed and made up, each field of the hole's record at its ends, off each edge of their screen, at both scales, beside one another and under a ball, and the map has every bee and every drip where each run has it, on the same rolls.
      - A hole set to send its bees after Abe sends none, and a swarm that comes on a creature the console would have it chase goes on its way, which none placed meets.
        A sack is drawn wherever an edit puts it, a choice, where the console has its art on the two screens whose camera files carry it.
    - A falling item waits at its rect's top in both games, whichever cell that lies in, and is drawn by that test too, in the frames that reach the screen of the camera that builds it (the brain's `seen`, which `resolveRecord` asks of the frame it is about to show;
      [ps1-fallingitem.md](ps1-fallingitem.md) has how both are held to the discs' own code):
      a crate's frames carry a bounding rect ending seven to ten units above the item's point, which their art reaches, so a crate hanging less than that into its screen shows nothing, and a rock one frame of whose standing art ends short of the screen is gone for that frame.
  - A new brain is a module beside the others:
    it registers its `BRAINS` entry, the `MOTIONS` entries keyed by the animations it chains and, where its construction sets state, a `STARTS` entry into the tables patrolkit.js declares, with each sound it makes stated in `SOUNDS` ([viewer-sound.md](viewer-sound.md)), and brains.js imports it so that it loads;
    the kind's rule hands the record to it through `brain`, or through `patrol` in spritekit.js for a creature walking the lines;
    its animations join `tools/data/sprite_anims.json` under a family by [docs/builder.md](builder.md)'s rules;
    `tests/unit/motion.test.js` pins what it does at given ticks, and `tests/unit/sprites.test.js` holds the rest, failing a sidecar animation no record reaches within its window and a record parked on an animation that neither loops nor is a listed one-shot, so an animation the brain never plays stays out of the sidecar.
  - A brain whose object steps its own animation, by a hold it rolls or a frame it sets, keeps in `frame` the one each tick leaves it on.
  - A walker that stops covering ground, or turns about where it stands, joins a list a test holds ([builder.md](builder.md)).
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
  - Oddysee's light effects (the glows and the door and hub lights) pulse on one shared timer, whose level is the colour each is drawn in, all three channels alike, but for the flint glow, the one switchable light, which pulses in red alone until its switch is thrown and in green after.
    A glow is as wide and as high as its `size` about its record's corner, and a door's light or a hub's as large as its art from that corner, a door's six units on, the art's own offset read for none.
    That is their update and their render (R1.OVL 0x800a65a0 and 0x800a68d4), run on the disc over a window of every length and over sizes to 511.
  - A brain may give off effects, read back by `resolveEffects` and painted with the records on layers of their own, clipped to the camera an effect names or else the one its point falls in.
    The sit-chanting Mudokon lets its first chant orb go as it is built, its constructor ending on a call of its update (L1.OVL 0x800ae754, read on the disc).
    A Fleech's tongue is read on the disc, the render at SV.OVL 0x800ab5b0 and each frame's point off `FLEECH.BAN`, but for when a frame's point is taken, which is the decomp's.
    A Z, its burst and a strike's sparks are lines of whole pixels ([js/painter/lines.js](../public/js/painter/lines.js)), their corners the discs' render routines' and their steps an emulator's, held to frames of both running games.
    What stays out, each gated on a switch or a player: gas, water and a nest's bees, and the leaves of a well whose switch a fresh game holds off.
  - A brain may hold a `tint` as well, a colour added over the whole of the screen it names, as both games lay a plain tile over the picture (EXE 0x80057228 in Exoddus, read on the disc).
  - A frame of the running clock, a paint of the live view while the clock runs, leaves the records it stepped for the pass that plays what they sound:
    `stepped` in spritepaint.js, beside `movedBy`, holds every record the paint asked at its tick, in the path's order, each with what it was asked with, the set, the scene's tick and the patrols', and the camera of the path it stands on.
    - That camera is the screen the painter clips the record to, both told by one point (`standsAt` in [js/painter/placement.js](../public/js/painter/placement.js), through which `cameraOf` finds the clip's):
      the one its anchor lies on, which for a creature on patrol is the one it has walked or flown onto;
      the one a record names (`camAt`), wherever its anchor lies or falls;
      for a rope tiled across screens, which is drawn on each, the one its span's foot hangs on;
      and for a record that draws nothing at that tick, a hint fly's among them, the one it was placed on.
      It is none where that point's cell holds no camera or lies off the path's grid (`worldCam` in model.js), as for the top wheel of a lift hung at its pulley in a row of cells the path holds no camera in, which two Exoddus lifts' are.
    - Any other paint leaves none:
      an export's, after which the last frame's records stand as they were (`keptBoxes`), a paint with the clock stopped, which asks every brain at tick 0 and is answered a step on, and a paint that draws no sprites.
      The records stand until the next paint, so a clock that stops finds the last frame's still there.
    - A hidden category's records are not among them, nor the carried object's and those of the copy carried, which stands in its first frame;
      a patrol's record is, while the patrols are off, where it was placed and with no tick of the patrols'.
  - The map is heard from one screen, the listener, the screen nearest the middle of the view with the screens judged as lying edge to edge, and only while that screen shows in the view ([viewer-sound.md](viewer-sound.md)).
    The cost is taken with the gaps shown.
    The slack is canvas there, a middle over it elects the screen the packing would fold it onto, and that screen need not be the one in view:
    in Oddysee, whose slack is wider than its screens, the elected screen is out of a view that shows another on a quarter of a desktop canvas's views at zoom 1 and two fifths at zoom 2, where packed, and in Exoddus either way, it is under 2% ([item 109](../backlog/item-109-sound-effects.md) has the counts).
    Such a view hears nothing.
  - The LCD screens (`LCDScreen`, `LCD`) scroll their messages in the game's own font, by the `lcd` brain in [js/engine/lcd.js](../public/js/engine/lcd.js), a port of the screen's update and render as the PS1 overlays run them rather than as the decomp has them, the decomp's numbers being the PC build's ([docs/format-gotchas.md](format-gotchas.md) has the facts and where they were read).
    A board whose fixed message and whole random range are blank returns no record and runs dark, present unseen like an open door.
    The console ticks such a board once, at its first update, and the map, which has no record of it, does not: 20 of Oddysee's 45 and 4 of Exoddus's 64, of which the console builds 14 and 4.
  - A hint fly spells its message while Abe chants, by the `hintfly` brain as the PS1 overlays run it ([docs/format-gotchas.md](format-gotchas.md) has where the decomp differs, [ps1-hintfly.md](ps1-hintfly.md) how the brain is held to the disc's own code).
  - A wire or an arrow ends in the middle of its object's `endBox` ([js/painter/placement.js](../public/js/painter/placement.js)):
    where the sprite is what is drawn of the object (`drawnAs`), the box `bodyBox` puts about it at the ticks the frame is painted at (`ticksOf`, which `paintSprites` reads too, the carried object standing in its first frame), else its marker's `drawBox`.
    - The box stands still while an animation plays:
      of each record it takes the rect that animation's frames fill on average, weighed by their areas, about the record's point, so an end moves as the record does and at a change of animation or facing, and at nothing else.
      The rectangle on show would not do, since a frame is cut to its own art and its middle jumps from one to the next, by about three units a tick for a portal's doves and nearly fifty for an electric wall, which blinks through blank frames a texel wide;
      and a wire's dots are laid out from the end it starts at, so a shaking end would shimmer along the whole of it.
  - `objectShown` in spriteart.js, the category gate plus, with the markers off, a record among the last paint's sprites, is what the marker and wire painters, the hover, the tooltip's wiring lines and the ruler's snap all judge by, so what is hidden is hidden everywhere alike.
  - What the rules leave out, each a stated gap rather than a guess:
    - the drop shadows the creatures cast,
    - the tint the console gives a sprite by the shadow zones of the screen in view, which leaves what a level hides in one standing lit,
    - the screen shake a falling item's smash sets off,
    - the creatures a falling item would hurt, none of which is in its way at a fresh start,
    - the motion detectors' beam triangles,
    - the green of a UXB's flash after its green light,
    - the switch-gated gas and water and a nest's bees,
    - objects the game keeps unrendered at a fresh start (security doors, status lights, door flames, electric walls off, which is where a wall's switch reads its start state, the always-on id reading on and every other off, an id off the 256 the games keep among them, past 255 or under none, where each game's reader takes a byte of whatever memory lies beyond its table with no bound on the id and the map's off is its choice:
      both discs' updates, E2.OVL 0x800a7730 and B2.OVL 0x800a30a8, with the switch's reading at EXE 0x80044864 in Exoddus;
      the train door, Glukkons and portals waiting on a switch),
    - and anything a random draw places (a dove's scatter, an electric wall's start frame, a tortured Mudokon's) which takes the deterministic reading instead.
  - A creature whose idle waits on Abe (a sleeping Slog's or Fleech's wake-up) stands on its spawn frame, and a sleeper the console wakes without him sleeps on, every object being drawn from the state its record places it in:
    eleven crawling Sligs whose panic switch is the always-on id and a Slog whose anger switch is, woken as their screen loads, and four Fleeches of Mudanchee Vault, which the decomp wakes at a howl or a shriek on their screen or as a Scrab comes near them.
  - A lift, which moves only when Abe rides it or a lift mover's switch sends it, stands where a fresh game builds it with both wheels still, as the engine holds them while a lift is at rest.

## Alignment anchors

- Alignment anchors for eyeballing viewer geometry changes:
  AO R2 P1 C03 — the LCDStatusBoard box sits on the LED digit panel of the Employees sign;
  AE MI P1 C24 — the HandStone box sits on the QuikSave stone.
  If object markers drift toward screen centers, a world-to-art transform regressed.
  - Both of those sit at moderate depth, where a scale error is small enough to still look aligned; a scale anchor has to be near a screen's far edge.
    Use AE SV P7 C09 with collision lines on, where the floor line lies along the walkway deck at 200 units down, and AE MI P1 C04, where the wide LCD box covers the black panel and the LCDStatusBoard covers the small square under it.
  - All four are pinned by `tests/browser/anchors.spec.js`, so CI catches the drift the eyeball once missed;
    the prose stays for looking mid-change, and the pinned numbers move only with a deliberate re-verification at these permalinks.
