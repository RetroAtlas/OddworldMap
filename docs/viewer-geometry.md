# Viewer: geometry, rendering and interaction

The canvas's touch and keys, the minimap and the export controls;
the one painter and the whole-path export;
the gaps toggle and the cell grid;
what draws solid and what dotted;
barrier posts, pens and switch wiring;
the objects as sprites, where a rule follows the disc against the decomp, where the map chooses, and what the rules leave out;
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
  - What the game draws of an object asks `spriteShown`, which is the same rule but for the rocks a hoist lets fall:
    the hoists' filter is off until it is asked for, so their rocks show with the scenery's too, with nothing there to point at.
  - And an ordinary hoist is an object the game never shows whatever befalls it (`everShown`), so that with the markers off it is gone rather than kept unseen as an object of a drawn type is.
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
  - What moves by itself, by a cycle, a brain or a patrol, is in [viewer-motion.md](viewer-motion.md).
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
    - the switch-gated gas and water,
    - objects the game keeps unrendered at a fresh start (security doors, status lights, door flames, electric walls off, which is where a wall's switch reads its start state, the always-on id reading on and every other off, an id off the 256 the games keep among them, past 255 or under none, where each game's reader takes a byte of whatever memory lies beyond its table with no bound on the id and the map's off is its choice:
      both discs' updates, E2.OVL 0x800a7730 and B2.OVL 0x800a30a8, with the switch's reading at EXE 0x80044864 in Exoddus;
      Glukkons and portals waiting on a switch),
    - and anything a random draw places (a dove's scatter, an electric wall's start frame) which takes the deterministic reading instead.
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
