# Viewer: geometry, rendering and interaction

The canvas's touch and keys, the minimap and the export controls;
the one painter and the whole-path export;
the gaps toggle and the cell grid;
what draws solid and what dotted;
barrier posts, pens and switch wiring;
the objects as sprites, from where each is placed, scaled and tinted to the clock, the cycles and the brains that move them, with what the rules leave out;
and the four alignment anchors to check a geometry change against.
A camera's cell, its 368×240 window and the slack between windows are defined in [docs/format-gotchas.md](format-gotchas.md), and drawing code reads them off `geometry` and `LAYOUT`, never from per-game literals.
Display against Settings is [docs/viewer-boot.md](viewer-boot.md)'s taxonomy.

## The canvas, the minimap and the export controls

- `#cv`'s `touch-action` is conditional on purpose:
  `none` normally, `pinch-zoom` while `body.page-zoomed` is set (`js/chrome/interaction.js` watches `visualViewport.scale`, and skips both its own pinch and a touch pointer's `setPointerCapture` in that state — capture would keep the gesture from reaching the browser, while a mouse keeps its capture or a drag released off the canvas never ends).
  - `body`'s `touch-action: manipulation` is the other half: it drops double-tap zoom, and with it the tap delay a zoomable page otherwise costs, while leaving pinch alone.
- Every keydown guard reads `typingIn` ([js/ui/dom.js](../public/js/ui/dom.js)) rather than a rule of its own, the map's keys in [js/chrome/interaction.js](../public/js/chrome/interaction.js), the panels' Escape, the world graph's capture-phase handler and search's `/` alike:
  a text-like input, a textarea or a select keeps the keys for its typing, a checkbox does not, because a click on a Display toggle or an Objects filter leaves it focused and a checkbox has no typing to protect.
  So a focused switch leaves the map its keys and Escape, a `/` typed in another field stays typing, and the map takes none of a checkbox's own keys, Space still flipping it and Enter still doing nothing on one;
  the arrows pan the map from a focused switch as from anywhere else rather than scrolling the sidebar, which PageUp and PageDown still do.
  A key that pans or zooms the map tests the hover only while the pointer is over the canvas (`onMap`, which the pointer's entry sets and its leaving clears):
  off the map the pointer rests on nothing a key could bring under it, so the key takes down a tooltip a tap or a click left up, with the overlays' focus on what it named, and writes the corner's readout itself.
- `#minimap` paints inside [js/painter/render.js](../public/js/painter/render.js) at the end of `draw()` — a second, tiny projection of the same frame, so it can never lag the view — while [js/navigation/minimap.js](../public/js/navigation/minimap.js) holds only the scrubbing, through the same `minimapScale` factor the painter uses ([js/model/opening.js](../public/js/model/opening.js), which keeps the opening view clear of the box it sizes).
  It hides itself when the whole path fits the window, yields the bottom-right corner to the numbers panel via CSS (`:has`) — and on narrow to the screen list, a bottom sheet across the same corner there — and is deliberately not `.chrome`:
  an embed is exactly where orientation help is scarce.
- `#exportMenu` is the sidebar's one Export control:
  a `<details>` holding the three export buttons, closed at every boot and remembered nowhere, sitting after `#toggles` rather than inside it because an export is an action and not a Display flip.
  It opens on a click rather than a hover, since a hover has nothing for touch (the sidebar is a drawer on a phone, where the tooltips already have to filter hover events to the mouse) and nothing for the keyboard, where the summary is a disclosure button of the browser's own;
  and it stays open across a press, so a button's own progress label and dimming are in view while its export runs, which a menu closing on the click would hide.
  The world graph hides the two image exports inside it and leaves the disclosure standing for the third.
  The browser specs open it before they press.
- The JSON export button (`#exportJsonBtn`, in [js/chrome/export.js](../public/js/chrome/export.js)) hands the standing path over as the level editor's document.
  It is the one export the world-graph mode leaves standing, by the same line the Display toggles are on:
  its two neighbours would save a canvas nobody is looking at, while this one reads the path in hand, which the diagram is highlighting.
  It refuses rather than writing a file whose manifest holds a miss, because relive's importer aborts the process outright on a missing numeric property, and it says on the way out what the artefact costs:
  `ImportCameraAndFG1` removes every FG1 chunk unconditionally and re-adds one only from layers the JSON carries, so importing an art-free document strips the path's foreground masks.
  - Emitting the layers instead is not a builder change waiting on a rebuild, which is what this looked like from the import contract alone:
    relive's layer buffers are `u16[4][240][640]` and its masks are screen-space, while a PlayStation screen is 368 wide.
    What we could emit describes the narrower screen, so the masks cannot be derived from this data at any cost and the download says what it drops.

## The one painter and the whole-path export

- `paint` in [js/painter/render.js](../public/js/painter/render.js) is the one painter, and `draw()` is only the live canvas's call to it;
  [js/chrome/export.js](../public/js/chrome/export.js) calls it again into an offscreen canvas sized to a whole path, which is what "Export whole path" saves.
  A change to the painter or the modules it draws from that is to draw exactly as before is proven with `npm run pixels`, which finds the page's modules by name in each tree it compares ([docs/testing.md](testing.md#where-a-check-lives)).
  - Its `transients` flag gates the eight affordances that are the live view's alone — the flash ring, the dashed highlight, the edit selection's outline, the ghost a drag carries it by and the dotted ghosts of the objects removed in edit mode, a hovered Slig's pen, and the connection-arrow and wire spotlights.
    The two spotlights are why the flag exists rather than a note:
    each dims everything it is *not* focused on (a wire to 0.12, an arrow to 0.15), so exporting mid-hover would bake in a near-invisible overlay rather than a stray mark.
    The ruler and the route do render, being deliberate annotation.
    A paint without the flag is no frame of the live view, so it puts back what the last one left (`keptBoxes`):
    how far each creature has walked and the rectangle each sprite was drawn in, which the hover reads and its own first frame would otherwise leave standing until the next live paint, and the records the last frame stepped.
  - The release mark is no transient:
    while `show.release` is on and the dataset is a release, the frame's `released` flag has the marker pass outline an object `releaseNotes` names in `--release-rgb` (outside the edited outline where both stand, a sprite's object through `paintMarkerNotes` as an edited one is), the objects `pathRelease(path).removed` lists painted as dotted ghosts at the base's rects, the line pass stroke the release's own lines (`pathRelease(path).lines`, by index) in the mark's colour and the base lines it drops (`gone`) dotted, and a corner tag with the release's code on every screen `isRegional` names, from the zoom the screen names show at;
    an export of a release therefore carries the mark as the live view does, and its name carries the release's code.
  - A connection stub's direction is `computeConnections`' answer in [js/model/model.js](../public/js/model/model.js), read off the dataset's own geometry so the gaps toggle cannot swing one, and the painter only draws along it:
    a path transition's stub points out of the screen it leaves toward the neighbouring screen it leads to, from the centre of its own cell's camera, or of the nearest camera where its cell has none, to the transition's own centre along the dominant axis.
    The two clauses are the two games:
    an Oddysee transition sits in its screen's slack on the side it leads to, an Exoddus one in the empty cell beside its screen, the 7×20 slack there being too small to hold one, so the cell a transition's corner falls in says nothing on its own.
    The other kinds keep the 45° diagonal, the map not knowing which way an off-path door leads.
    A stub runs from the middle of its end's box (`endBox`, below) at least to the box's edge, with the label past the tip whichever way it points:
    a transition's marker spans its whole edge zone, wider than the fixed stub length on most of them, so a stub of that length alone would end inside its own marker and leave the label lying across the dotted outline.
  - A screen a release patches is drawn as one picture (`screenOf`):
    the base's screen with the release's patches over it, composed at the screen's own size once every part has arrived and encoded back into an image, so the base's never shows alone and the picture dims and scales exactly as a whole screen does.
    The image matters once the map is zoomed out: Chromium filters a scaled-down canvas otherwise than a scaled-down image, so a composed canvas would not match the whole screens beside it.
    `preloadPath` waits for the composed picture, `artworkReady` asks for it, and the image cache's keep set counts the patches with the screen.
  - `draw()` skips an image that has not arrived and repaints when it does, which is a hole in a paint that happens once.
    `preloadPath` waits for the artwork first, the foreground masks included whatever `show.fg` says — they are a percent of the bytes, and a toggle that moved mid-preload would otherwise draw masks nothing fetched.
  - A paint asks for a path's screens in the order its view needs them (`wanted` in [js/painter/artorder.js](../public/js/painter/artorder.js), which imports in bare Node, over what [js/painter/screens.js](../public/js/painter/screens.js) says has been asked for and has come):
    the screens showing in the view at once, one with under a tenth of a side in view counting as out of it (a tenth of the view's side where the view is the smaller, zoomed in past a screen);
    then the path's sprite art, which a place yet to draw its sprites asks for only once those screens are in;
    then the rest of the path's screens, nearest the view's middle first and four at a time, so a screen beside the view lands ahead of one at the path's far end, where asked together they would share the connection and land together.
    Each arrival repaints, and that paint asks for what is due next, so the order needs no clock of its own, and a pan asks at once for whatever comes to show.
    An export's paint holds the whole path, so every screen shows in it, and `preloadPath`, `artworkReady`, the offline download and the image cache's keep set name their files themselves rather than reading what a paint asked for.
    A camera counts as asked for once every file of it has been, so a release swapped in over a path's loaded screens asks for its patches in the same order.
    A file that never settles holds back what waits on it, a screen showing in the view the sprite art and the rest, a sheet or a mask the rest;
    and two callers ask for a path's masks whatever the order, the foreground toggle's own pass and a place that has already shown its sprites.
    The first view to stand complete, the screens showing in it in and the sprite art holding nothing back (`viewComplete`), is announced once as `view-complete`, which the boot waits on before it asks for the other game's dataset ([docs/viewer-boot.md](viewer-boot.md)).
  - Waiting is not sufficient, so `artworkReady` is asked again immediately before the paint:
    a load that failed reports itself `complete` with no width, and the image cache's own eviction can drop this path's entries while another selection passes through, leaving `img()` to mint blanks the paint silently skips.
    The same stretch re-checks the path — `paint` draws whatever is standing while the canvas was sized for what was preloaded, and a held `]` autorepeats through the window listener with the button disabled.
    Nothing may await between those checks and the paint.
  - `sizedCanvas` probes the canvas with one pixel painted and read back before the real paint.
    A browser past its limit says nothing: drawing into the canvas is ignored, or the size asked for is quietly clamped, and a blank canvas encodes to a perfectly good multi-megabyte PNG.
    Failing that, the area budget is quartered and the side halved and it asks again.
  - The budget (`EXPORT_MAX_PX`/`EXPORT_MAX_DIM`) follows the pitch on screen, which is what it is for:
    packed, the largest path in either game is 14.8 MP and nothing scales, while spaced AO lays its screens at the cell's own 1024x480 and the Credits path wants 49.2 MP.
    Past either bound the image scales to fit and says so.
  - The frame is the cell grid (`pathImage` sized on it, `cellOrigin()` anchoring it), so what the packed layout draws in the slack beyond the outermost screens falls outside the image — 248 AO markers and 526 collision-line pieces, none of them covering a screen.
    Nothing with screen coverage is ever cropped, pinned in `tests/unit/map-data.test.js`, and the spaced pitch takes that ground in.
  - The filename is read before the encode, not after: an encode this size is long enough for the place it names to move under it.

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
  - Flipping it moves every draw coordinate, so `setPitch` in [js/navigation/navigate.js](../public/js/navigation/navigate.js) brackets the flip:
    the view's centre (never its corner, which would slide the view), the ruler's ends and every route waypoint are read out as world points and put back after.
    A route survives it for the same reason a shared link does, its waypoints being world points either way.
  - The fold in `lineRuns` collapses only where the packing leaves it no draw space.
    Spaced out it is real canvas, so a line crossing the gap draws dotted across it rather than vanishing, and the marking keeps meaning what it meant: this is ground the game never renders.
    - Asked of the axes the fold crosses and no others.
      Along an axis it stays inside its window it travels real screen distance, which is none of the fold's, so a rule reading that axis keeps every descending line's crossing and packed draws it over the neighbour the fold lands on.
      Nor is the draw space worth measuring off the fold's own ends: a cut sits exactly on a cell boundary, `at(t)` puts it back an ulp low, and `Math.floor` hands back the cell before it.
  - A screen sits `winX`/`winY` inside its own cell, so `cellOrigin` steps the cell's corner back from the screen's and everything framing a cell reads it:
    the grid, the minimap, the fit's bounds (`pathFit`).
    Drawing the grid on the screen's corner instead puts the whole gap on one side and reads every leftward overhang as the neighbour's, which is what AO's +256/+120 makes obvious and AE's +0/+0 hides entirely.
  - Centring a camera means centring its screen, never the cell around it (`visW / 2`, not `cellW / 2`).
    Packed the two are the same point.
  - `cellAt` returns null in the slack, so a click on bare slack opens no screen list — one landing on a marker drawn there opens the marker's own screen instead.
    Packed there is no slack to land in and the check never fires.

## What draws solid and what dotted

- `screenRuns` ([js/model/model.js](../public/js/model/model.js)) splits a marker into the part drawn where the object really is and the part drawn over the slack between camera windows, which the packing folds onto a neighbour's artwork.
  The first is solid and filled like any marker, the second hollow and dotted, and the render clips one pass to each so neither paints over the other's half of a shared edge.
  Always on, like the background-plane treatment: it says what is being drawn rather than offering a reading, so it earns no Display toggle.
  - `whole` is the common case, and the one that must stay cheap:
    a marker inside one window, and equally one straddling windows whose runs touch, because the slack between them takes no draw space at all.
    Straddling does not settle it on its own, since a marker can cross one axis cleanly and still trail into the slack on the other: 1433 AE markers reach a second window and 978 of those come back whole.
  - Dotting whatever leaves a marker's own cell is the tempting rule and is wrong.
    In AE it would dot real screen coverage on 1506 of the 1783 markers it touches; in AO, on 1 of 1232.
    Eyeballing the rule on Oddysee, where the slack is far too wide for a marker to cross, would have said it works.
  - `offScreen` is the degenerate case of no run at all: the marker covers no screen, draws wholly dotted, and its screen-list row says so.
    276 in AO, and **none** in AE, whose 7x20 of slack is too small to swallow anything whole; both pinned in `tests/unit/map-data.test.js`.
  - The runs are measured against the **drawn** extent, not the world span.
    A world span that crosses the slack is longer than what is drawn for it, so comparing the two would call every straddling marker partial.
  - The screen list and the numbers panel bucket by the world cell a marker's top-left corner falls in (`tlvCell`), never by where it is drawn, so one folded onto a neighbour's artwork is still listed under its own cell and not the neighbour's.
    The tag is what says why it is not visible there.
  - A barrier post is a single x with nothing to split, so it dots whole when `offScreen`.
  - `drawSpan` frames a marker's box by the screen it covers rather than by its own two ends, and gives it the leading overhang, that screen, then the trailing one.
    Framing it end by end walks the box off the very screen it covers whenever those ends fall in different cells, which leaves the solid clip outside the box and inverts the dotting:
    the part on screen dotted, the part in the slack solid.
    The covered stretch is the drawn distance between its first and last on-screen point, never the sum of the screens under it:
    summing folds away slack the spaced layout hands real canvas, and the box stops short of its own far edge.
    `tests/unit/map-data.test.js` sweeps the shipped data for a run drawn outside its own box.
  - `drawBox` is that framing on both axes and `markerCentre` its middle, and every surface anchored on a marker reads them:
    the wires and connection arrows of an object whose marker is what is drawn, the rect hover tests and the ring a permalink highlights, and the ruler's snap.
    Re-deriving any of those from `dX(t.x1)`/`dX(t.x2)` puts the marker in one place and its answer in another; spaced the two agree exactly, so the disagreement only ever shows packed.
  - `lineRuns` is the same rule for a collision line, cut wherever it crosses a window edge on either axis.
    Within a window the transform is a translation, so each piece lands exactly and stays straight, diagonals included, and consecutive pieces of the same kind merge so a dash pattern is not restarted mid-line.
    A line crossing the slack whole comes back as one piece, since the fold takes no draw space; only one that stops inside the slack has a piece to dot.
    1740 of AO's 2895 lines are dotted somewhere, and 812 of AE's 6645;
    both pinned in `tests/unit/map-data.test.js`, which also sweeps the shipped data for a piece that starts anywhere but where the last one ended, at either pitch — the pieces are one polyline, and a fold given draw space the packing does not have breaks it.
  - A piece in the slack takes the frame of the screen it touches rather than its own ends'.
    That is load-bearing rather than tidiness: AO's slack straddles a cell boundary, so framing end by end reverses an overhang and draws it back across most of a screen.
    `tests/unit/map-data.test.js` sweeps the shipped data for a piece that runs against its line or outruns it.
  - Pointing at a line asks `lineRuns` as well: the hover test walks the drawn pieces and the ruler snaps to the polyline's own ends.
    The straight run between a line's two transformed ends is not where a folded line is drawn, and 42 AO lines and 749 AE ones are drawn more than a unit off it.
  - The fold test asks the neighbouring **spans**, not the points bounding one.
    A line ending exactly on a window edge touches that screen at a single point and covers none of it, so what it leaves behind is an overhang;
    reading the endpoint instead would collapse 352 AE lines' overhangs into nothing.

## Barrier posts, pens and switch wiring

- Barrier markers (the `BARRIERS` table in [js/config.js](../public/js/config.js)) render as posts on the boundary the engine enforces — each stamp's top-left x, the same edge a hovered pen band ends on, so posts and band always meet — gated by the "Enemy patrol pens" Display toggle (`PENS.on`, off by default) together with the Enemies category;
  pens off, they stay ordinary meta boxes.
  `markerShown` is the one marker-visibility rule (drawing, hover and the ruler's snapping all ask it), so what is drawn is exactly what can be pointed at, and a post snaps on its line rather than its stamp's middle.
  - `patrolZone` ([js/model/model.js](../public/js/model/model.js)) shades a hovered Slig's pen.
    The engine pairs bounds to sligs by id — the bound-side key is `slig_id` in AO but `slig_bound_persist_id` in AE — over a camera window that differs per game (AO ±2, AE ±3, Slig.cpp's bound loops), each side taking its last match as the engine does.
    `sligBounds` makes that pick for the pen and the patrol alike, so the pen is the span the Slig walks, drawn wherever the pair stands, another Slig's pair included, and a side with no bound or a pair inside out pens nothing.
    Scrab bounds ship no ids, so scrabs get posts and no pen.
- The switch wiring overlay (`computeWiring` in [js/model/model.js](../public/js/model/model.js), reading the per-game `WIRES` table in [js/config.js](../public/js/config.js)) draws producer→consumer edges between objects whose wire fields share a live switch id — the "Switch wiring" Display toggle, on by default.
  - The engine keeps one switch-state array per level, reset only on level change (and at game start), so ids are level-scoped:
    same-path pairs draw as wires, and a cross-path partner reaches the hover tooltip as text ("set in P2") via `levelWiring`, which leaves demo paths out so a note never points somewhere nothing travels.
  - Ids 0 and 1 never wire: the engine hardwires them (never / always on) and producers refuse them, so a consumer's `switch_id = 1` means "always on", not a wire to something numbered 1.
  - The table is curated against the engine's actual read/write sites, and many fields named `switch_id` are not wire ends:
    Teleporter's `teleporter_switch_id`/`other_teleporter_switch_id` are the `tp#` pair numbers, a placed Slig's or FlyingSlig's spawner id is read only off spawner TLVs (AE's SligSpawner ships its own copy as `id`), and a drill or saw that writes its own id back at cycle end is group timing rather than wiring, so Drill/MeatSaw stay consumers — the cost is that a self-driven pair with no external producer (one exists in the shipped data) shows no wire.
    The near-miss to remember: HandStone's `trigger_switch_id` *is* a real write (the same Abe.cpp line MovieHandStone uses) even though the stone also copies it into a field marked unused.
  - The tooltip's wiring lines describe the drawn wires — a local partner in a hidden category is neither drawn nor named, while a cross-path note names a path rather than a marker — and state only what exists, never absence:
    the table is curated from the engine's verified read/write sites, so an id can always drive something it has no evidence for.
  - Hub doors (`DOOR_GATE`:
    AO `start_state` 2, AE `door_type` 2/3 — Door.cpp's hub/tasks-door update) AND their eight `hub_N_id`s into their own `switch_id`:
    the hubs are the gate door's inputs and its own id its output alone, since the gate rewrites that id every frame and an external feed could never hold it.
  - An edge hides with either endpoint (`objectShown` both ends), a wire ends in the middle of its object's `endBox`, as an arrow does (below, under the sprites), and a wire to a barrier post lands on the post's line, as the ruler's snap does.
  - `tests/unit/wiring.test.js` pins the per-game edge totals and cross-checks every table key against the shipped data, so a typo'd key cannot ship silently.

## Objects as themselves: the sprites

- The "Objects as themselves" Display toggle (`show.objects`, on by default, key `o`) draws each placed object the game has a sprite for as that sprite instead of its marker, animating on the engine's clock while the "Animate the objects" setting (`animate`, on by default) allows:
  the sprites are a Display matter, what is drawn now, and their animation a Settings one, how the app behaves across visits.
  [js/rules/sprites.js](../public/js/rules/sprites.js) gathers the constructors' rules ported per type and game — which animation an object stands in at construction, where its anchor is, its scale, facing, colour and draw layer, over the archive's `fields` and the path's collision lines — and returns draw records, from [js/rules/furniturerules.js](../public/js/rules/furniturerules.js), the doors and furniture, [js/rules/hazardrules.js](../public/js/rules/hazardrules.js), the hazards and machines, [js/rules/creaturerules.js](../public/js/rules/creaturerules.js), the creatures, and [js/rules/mudokonrules.js](../public/js/rules/mudokonrules.js), the Mudokons, Glukkons and the rest, each registering into the table [js/rules/spritekit.js](../public/js/rules/spritekit.js)'s kit declares beside the collision-line lists, snaps, tints and record builders they share;
  [js/engine/motion.js](../public/js/engine/motion.js) is the clock and what runs on it without a player, the cycles and the step that runs a brain a tick at a time, with the one input a brain takes, Abe's chant, over the brain and motion tables that [js/engine/brains.js](../public/js/engine/brains.js) gathers from a module per creature (`slog.js`, `slig.js`, `scrab.js`, `fleech.js`, `movingbomb.js`, `slurg.js`, `greeter.js`, `bat.js`, `glukkon.js`, `flyingslig.js`), the falling items in `fallingitem.js`, the idle brains in `idlebrains.js`, the effects in `effects.js`, the hint flies in `hintfly.js`, the LCD screens in `lcd.js` and the wells' leaves in `well.js`, each registering into the tables [js/engine/patrolkit.js](../public/js/engine/patrolkit.js) declares beside the dice, switch and patrol helpers they share, over the engine's geometry in [js/engine/collide.js](../public/js/engine/collide.js);
  `spritepaint.js`'s `paintSprites` draws the records.
  None of these modules reads the DOM, and they are tested in bare Node.
  - Position is the constructor's own arithmetic, not the marker's:
    most standing objects take the rect's midpoint or corner, snap x to the engine's grid (`snapX`, 25 units at full scale and 13 at half, each game from its own origin) and raycast down to the floor (`raycastDown`, the nearest line of the asked types, foreground or background by scale), so a sprite stands on the collision line the game stands it on and not on its rectangle's bottom edge.
  - A lift is the factory's to build, not each start point's:
    a camera builds its objects in its list's order, and a LiftPoint gets no lift where one already stands within its span (Exoddus also asking for the same lift id), so where a level puts two start points on one shaft in one camera, the first the list reaches builds the lift and the other draws nothing.
    Where the two lie on two screens the map stands a lift at each, a choice, each screen showing what a camera with no past builds there, where the console keeps the one lift the first of the two cameras to load builds:
    Scrabania's path 4, the Bonewerkz's path 9 and the Brewery's ender's path 1 hold such a shaft.
    A shaft with no start point gets its lift at the first stop its path lists, where the game builds it at the stop whose camera loads first ([format-gotchas.md](format-gotchas.md)).
    Its ropes hang where the lift's update rehangs them every tick, not where the constructor first puts them:
    a camera's objects are built at the end of a tick, so the update has run before the lift is first drawn, and Oddysee's constructor hangs the right-hand rope fifty units higher, short of the platform.
  - A drill starts on at any word of its `start_state_on` but none, as its constructor reads it (MI.OVL 0x800a678c, read on the disc), where the decomp wants the word one.
  - A meat saw stands twelve units across from its record's corner, its blade and its motor alike, as its constructor puts it (R1.OVL 0x800ada1c, read on the disc, the lines alike in each of the five overlays that link it), where the decomp has eight;
    its hums and strokes are heard from that point.
  - A door stands as its record starts it whatever its switch:
    both constructors take the always-on id as no switch (R1.OVL 0x800a7b7c and MI.OVL 0x800a5c14, read on the discs, the lines alike in each of the 45 overlays of Exoddus's that hold a door), so the ten doors Exoddus places on that id stand as the rest do.
    Exoddus's is shut at any start state but none and Oddysee's at any word of `door_closed` but none, and an Exoddus tasks door whose eight hubs all read on sets a switch of its own as it is built (MI.OVL 0x800a5c40 to 0x800a5d54), so one an edit gives eight hubs of the always-on id stands the other way from its start.
  - Scale, facing and the frame offset follow `Animation::vRender` (`frameRect` in [js/painter/placement.js](../public/js/painter/placement.js), which imports in bare Node):
    a frame draws at the anchor plus its own `x_off`/`y_off` scaled, a half-scale frame's y offset is `y·0.5 − 1` and Exoddus adds a pixel to its size, a flip mirrors the frame about the anchor, and every rounding is a truncation toward zero of `v + 0.499`, the engine's own.
    Oddysee adds its base render offset too, five units down on every physics object, which the rule context carries as `yOff` and `draw` adds unless a rule zeroes it, as the engine's classes that zero it do;
    Exoddus has none.
  - Colour is processed per object:
    the engine modulates every texel by the object's RGB with 128 neutral (per-level tint tables are code the rules carry, and a brain may set the colour for a spell, as a worker speaking in a mood's palette takes the engine's flat grey), and the texels whose CLUT entry carries the semi-transparency bit blend half and half only where the object's polygon is flagged semi-transparent, which most are and the Dove is not.
    The atlas keeps that bit as alpha 254 and `processedFrame` resolves it a frame at a time, caching each per frame, flag and colour until the path changes, so the memory follows the frames a path draws.
    Each frame is cut alone, as the game reads a sprite only inside its own rectangle:
    below zoom 1, where the painter smooths, a frame's edge repeats its own texels rather than blending in the art the packer put beside it, which any rebuild can move.
  - Every record is placed in the coordinates of the camera its anchor falls in and clipped to that camera's window, as the game shows an object only on the screen it stands on (a lift's top wheel hangs at its pulley, screens above the lift's own rect), unless the record names a camera of its own (`camAt`):
    a falling item lives on the screen of the camera that builds it, the one whose object list holds it, and is gone at any camera change unless it is falling, so it shows on that screen alone, wherever its anchor lies or falls;
    a meat saw and a drill are held to the screen of the camera that builds them as well, wherever a rise or a stroke carries their point, a drill dying at every change of camera and a saw once Abe is 1,024 units from it across;
    and a trapdoor and a lift's platform with its bottom wheel are drawn on the screen of the camera that builds them too, where the game's render, which draws an object on the screen its frame's bounding rect meets, finds them.
    Their art stands 72 to 83 units above their point, so one whose rect starts near the foot of an Exoddus screen has its point in the cell below, which would clip the whole of it away and leave a lift's ropes with nothing at their end;
    48 of Exoddus's 150 trapdoors and 48 of its 90 lifts stand so.
    A lift's top wheel stays on its pulley's own screen, the game drawing it by the pulley's point.
    A frame reaching into another cell is still transformed through its record's camera, so the slack between two screens is never folded into it, and a rope tiled across screens is drawn once per screen it crosses, clipped to each.
    Layers order the sprites back to front, the later-constructed under the earlier within a layer and an object's own overlays in the order its rule lists them.
    The foreground masks go down among the sprites untinted, one per layer a camera's FG1 blocks draw on, or dimmed as the screens are while Dim backgrounds is on, and the FG1 toggle's tinted highlight goes over all of it:
    a mask covers the sprites of every layer below its own and lies under those of its own layer.
    That is where the game puts a full block's tile, its screen manager drawing after every object, and where a partial block lies whenever its FG1 object follows the camera's objects in the draw list, as the camera load builds them;
    the list's removals move its last entry into the hole, so the game's own order there turns on how the camera was reached, and the map takes the load's.
  - The clock advances only while the objects are shown, the setting on, the tab visible, the world graph down and motion not reduced (the `reduceMotion` setting, which stands as the system asks until the visitor sets it);
    a paint with the clock stopped draws tick 0, the first frames, with every patrol at its mark;
    `syncMotion` in `spriteart.js` is the one place that decides, answering the toggle, the two settings, `visibilitychange`, `graph-changed` and a change of the system's answer.
    It says the clock when its decision changes, and only then, as `clock-changed` on the window with `detail: { running }`, sent once the clock stands as it says:
    a stop as the toggle, a setting, the tab, the graph or the system takes the clock away, or as a path is opened whose sprites have yet to stand, and a start as one of them gives it back, or from inside the paint that first stands a place's sprites, so what listens must not paint in answer.
    A sync that changes nothing says nothing, the patrols' turn and a scene started over among them, which a record's ticks and generation tell ([viewer-sound.md](viewer-sound.md)).
    The clock quantises the display rate to engine ticks, 30 a second or a European release's 25 (`setTickRate`, which a game's selection sets from its dataset), and keeps engine time across a late frame.
    `frameAt` is the frame-advance rule: frame k from tick `1 + k·fps`, loop or park.
  - A motion detector's laser runs a cycle, arithmetic on the scene's tick with no state kept (`laser` in `resolveRecord`), and its tick is the update's count:
    tick t draws the laser where its detector's t-th update since the camera built it leaves it, and tick 0 where the constructor does, on the edge of its rect its record names.
    It steps its speed, the record's `speed` in 256ths of a unit, a tick until it is at or past the far edge, a last step carrying it past where the speed does not divide the span, stands there eighteen ticks, steps back as many times to the edge it left and stands eighteen there:
    a period of 2n + 34 for a sweep of n steps.
    The eighteen are the update's, the same in both games' `MotionDetector` as the decomp has it and as the discs do:
    the update after the one that brings the laser to an end finds it there and sets a timer of fifteen frames, the first that finds the frame past the timer turns it, and the next moves it.
    That update, the one that sets the timer, asks for the detector's blip, `MenuNavigation` at no volume, which asks for the effect's own, and the cycle says so (`laser` in `ASKS`, [viewer-sound.md](viewer-sound.md)):
    on tick n + 1 and every n + 17 from there, at the far end and the near in turn.
    Oddysee's asks through the plain call and Exoddus's through the call that sides a sound by the camera, handed the direction of the detector's own point and its scale.
    The Greeter's laser is swept by the same update and stands as long by its brain, whose fifteen-tick wait is that timer.
    The discs' own code was run for it once in `tools/oddmap/r3000.py`:
    each overlay that holds the class, two of Oddysee's and fifteen of Exoddus's over its two discs, built every detector its game places, 12 and 20, from the record's own bytes by its constructor and ran its update 1,200 ticks with nothing alive to meet the laser, and the cycle has the laser where every run leaves it at every tick, the 30 that sweep and the two of Bonewerkz that have no speed and stand, and asks tick for tick as every run does, 238 askings of Oddysee's 12 and 324 of Exoddus's 18 that sweep, each handed no volume, Oddysee's no object and Exoddus's the detector's scale with the direction the run gave it, the camera's own screen.
    `tests/unit/motion.test.js` holds the cycle and `tests/unit/asks.test.js` what it asks, with placed lasers of both games among their numbers by the ticks the run gave.
    A detector whose `disable_switch_id` a fresh game reads as on, the always-on id, shows no laser and makes no sweep and no blip, its flare standing:
    both discs' updates clear the laser's render flag and return ahead of the sweep while that switch reads on (E2.OVL 0x800a4ca0 and M5.OVL 0x800a698c, read on the discs), Exoddus's where no Greeter carries the detector.
  - A UXB's light runs a cycle on the same count (`uxb`).
    Tick 0 draws the light as the constructor's set-up leaves it, red, and from the first update every twelve are a blink:
    the first sets the flash, an animation of two frames a tick each, a bright bar in a faint glow and then the light's own picture a row higher, the third sets the tick light, red or green, and it stands through the twelfth.
    The pattern says which (`pattern`, read over `pattern_length` digits, a length outside one to four read as one and a pattern of none as 11111):
    each digit is the count of red lights before a green one, the light after the green red again as it loads the next digit, so a digit of none is one red light.
    That is `UXB`'s update in both games as the decomp has it and as the discs do:
    a timer the constructor sets to the frame it runs on, two frames from the flash to the light and ten from the light to the next flash.
    The light before a pattern's first green is red whichever way the engine's flag for it stands:
    a constructor leaves that flag as it finds it in memory the console's own allocator hands out (Oddysee's clears it in its two Stockyards levels), but the flag only chooses which of the two ticks the update asks to have sounded, and the palette is the one the set-up loaded until an update loads the green.
    The update asks for its tick as it sets the tick light, the green tick or the red through the plain call at a volume of 35, and the cycle says so (`uxb` in `ASKS`, [viewer-sound.md](viewer-sound.md)):
    the tick of the light coming on.
    Before a pattern's first green that is the red tick, the map's reading, where the console's is the flag's:
    a UXB whose pattern opens on a digit of two or more, 6 of Oddysee's 16 armed ones and 50 of Exoddus's 62, asks for the green tick under its red light for as long as the flag reads clear and for the red one where it reads set, and from its first green on the flag is the light's.
    No armed UXB of Oddysee's Stockyards, where the flag is known, opens on such a digit.
    The discs' own code was run for it once in `tools/oddmap/r3000.py`:
    Oddysee's executable and each overlay of Exoddus's two discs that holds the class, six by name, built every armed UXB its game places, 16 and 62, and ten patterns no placed one has, from the record's own bytes by its constructor with the light's set-up over the chunk its frames are cut from, then ran its update 600 ticks, the executable's own pass over the animations stepping the light after each, once with the flag clear and once with it set;
    the cycle shows the animation, the frame and the light's palette every run leaves at every tick, and asks tick for tick what every run of the placed ones asks with the flag set, 800 askings of Oddysee's 16 and 3,100 of Exoddus's 62, and with it clear but before the first green.
    `tests/unit/motion.test.js` holds the cycle and `tests/unit/asks.test.js` what it asks, with placed UXBs among their numbers by the ticks the run gave.
    What the run also shows is left as it was:
    the console draws the flash through whatever palette the light last loaded, so the flash that follows a green light is green, about a third of the flashes the placed patterns give, and the map draws every flash in the light's own red, the sheets carrying the flash in that palette alone.
  - A Mine's body runs a cycle that moves nothing (`mine`):
    its loop stands as a plain loop's does, two frames held four ticks each over the flash's two held two, and the cycle is there to say what the Mine's update asks for.
    The update asks for the red tick, through the plain call at a volume of 35 whatever the Mine's scale, on every update that finds the body's animation on its second frame, and not once a loop.
    An animation is built on no frame with a count of one, and the executable's pass over the animations steps it after the objects' updates, so the first update finds no frame, the next four the first frame and the four after them the second:
    a Mine asks on its updates 6, 7, 8 and 9 and on four running of every eight from there, fifteen times a second.
    It asks only where the game's word for the Mine that sounds is free or names it, and takes the word, so of the Mines a camera builds together the first its list holds is the one that ticks;
    the cycle states each Mine's asking as if it held the word, and which one does is the hearer's to say:
    of the Mines on a screen the first the path lists is heard and no other ([viewer-sound.md](viewer-sound.md)).
    That is `Mine`'s update in both games as the decomp has it and as the discs do.
    The discs' own code was run for it once in `tools/oddmap/r3000.py`:
    Oddysee's executable and each overlay of Exoddus's two discs that holds the class, 24 by name, built every Mine its game places, 152 and 233, from the record's own bytes by its constructor, with the two constructors beneath it and the set-up of its two animations over the chunks their frames are cut from, then ran its update 400 ticks with the word free and the Mine on the camera's window, the executable's own pass over the animations stepping the two after each.
    Every run asks on those updates and no other, 199 times, handed the red tick at 35 with no object in Oddysee and with a scale of one in Exoddus, and the cycle asks tick for tick as every run does.
    Run a camera at a time too, the Mines of its list built and updated in the list's order from a free word, the first listed alone asks, on each of the 54 cameras of Oddysee's that hold a Mine and the 62 of Exoddus's, 30 and 48 of them holding several.
    `tests/unit/asks.test.js` holds what the cycle asks, with placed Mines of both games among its numbers.
  - The objects that act on their own run the decomp's brains (`BRAINS`, declared in patrolkit.js and filled by the brain modules, one per kind:
    the Mudokon work cycles, the awake Slog, the patrolling Paramite, Oddysee's meat saw and Exoddus's drill, the falling items, Oddysee's background Glukkon with its rolled lines):
    a sub-state machine over the engine's frame counter with timers rolled from dice, and the motions that chain one animation into the next at its last frame (`MOTIONS`, keyed by animation), stepped a tick at a time in the engine's own order (the brain, then the motion of whatever it left current, reading the last-frame flag and frame the previous tick's animation step left behind), an animation its brain has stopped (`st.still`) standing on its frame until the brain lets it step again.
    A device's stroke is the brain's offset from the record's anchor, so a saw blade or a drill stands at its rest position in the rule and travels in the brain.
    The drill is stepped as its disc's code steps it:
    in sixteen bits of a fraction, its speed's code of 250 read as 0x3333 of a unit, a stroke begun on the update that finds the frame count at its timer, where the PC build waits until past it, and its sparks set off from where its point last stood by the stroke its update leaves it in, by its speed and two more on its way out, where the PC build takes two off, by its speed on its way back and on the update that turns it back.
    On the update that ends the stroke, whose rest is rolled ahead of them, the console's routine takes the offset from a register it sets only in a stroke, which its caller leaves holding the drill's own address (MI.OVL 0x800a6cc4 and 0x800a71f8, read on the disc), so the pair is thrown by the low half of an address the allocator decides, which, were every such half as likely, is a thousand units off or more for all but about three addresses in a hundred and off the drill's own screen for all but under one:
    the map rolls that pair and draws none, a choice, where the PC build throws it at the drill's own point.
    The dice are the game's:
    `Math_NextRandom` walks a 256-byte table the sidecar carries off the executable, from a seed, and the seed is the one reading in it, the object's place in its path's list, since the game's is wherever its global counter stood when the screen loaded;
    a class with its own index into the table (the Slog, the Fleech) walks a second copy of the seed.
    A camera's Fleeches roll on the one cursor the console keeps for them all (a byte of the overlay's, SV.OVL 0x800dbb90, which its code steps at 23 places and clears at none, read on the disc):
    the map starts it at the place of the first Fleech the camera's list holds, a choice as every seed is, each hanging one takes a byte of it for its swing as it is built, every one takes a byte in its turn of the first update, those placed asleep and those hanging too (the patrol brain's opening state, 0x800b03f8, read on the disc), and those on patrol then roll on in the list's order, each in its turn of an update, so a record's brain steps the others on patrol beside its own, those the list holds after it a tick behind (`peer`).
    The wells are the one class read a camera at a time:
    the game keeps one index for every well and one for every leaf, and only one camera's are alive at once, so the wells a camera builds that let leaves go roll the seed between them, a roll each a tick in the order its list holds them, their leaves take the second copy, and the seed is the place of the first of those wells.
    A fresh game's switches read off except id 1, which always reads on, and a device that writes its own switch is answered from a table of its own.
    Oddysee's crouched scrubber sets its first two timers as absolute frames the counter is long past, so its first scrub stands alone and its first break opens with a turn, and the port keeps the quirk.
    The awake Slog's two idle timers and the flag its head-raise sets are memory no constructor writes in either game, so the console's Slog starts on whatever was there:
    a timer under the frame count growls, or scratches, from its first idle update, one over it not until the count comes to it, and a flag found set holds its first growl on its fourth frame.
    The map takes both timers as long past and the flag as clear, a choice, so that its first idle update growls and its next scratches, but where the roll its idle makes ahead of both raises its head.
    The Slog is stepped as its disc's code steps it:
    Exoddus's constructor ends on the object's own update, so the brain's first state is spent as the Slog is built and its first update, its timers taken so, growls (B3.OVL 0x800c6ba0), where Oddysee's first update is that state;
    a growl after a woof stops its animation on its fourth frame and puts the growl timer a dozen frames on, which brings the next growl, and Oddysee's growl sets the animation stepping again once that timer is past, so the frame stands fourteen updates, where Exoddus's update sets it stepping on the next, so it stands two (D3.OVL 0x800b8bb8, B3.OVL 0x800c79e0);
    and Oddysee's return to idle from a raised head rolls a timer nothing reads off the Slogs' own dice, a byte Exoddus's does not take (D3.OVL 0x800b716c).
    An Exoddus worker placed sad or angry rolls at each break whether to stand up and have its say, after the ten ticks' hold the engine gives a worker alerted alone (several at once are staggered further):
    the sad one sighs (`Mudokon_SpeakFart` in MUDPAL's sad palette, the blue) and goes back down to its job, and the angry one hands over to the listening brain, which with nobody to answer has it say its line (`Mudokon_Speak3` in the angry palette) and return to its job by the motion that leads back into it, its turn to face Abe left out, Abe being nowhere.
    A patrolling Paramite waits, turns or draws a hiss as both discs' code has it with nobody for it to see (the idle states of its patrol, Oddysee's F3.OVL 0x800ba328 and Exoddus's PV.OVL 0x800ba70c, each wait on an animation's end a test of the last-frame bit, as the decomp has it), and is stood on its grid as it returns to its idle from either, where the turn's end and the hiss's call MapFollowMe (`followMe`;
    F3.OVL 0x800c0ac0 and 0x800c1b94, PV.OVL 0x800c3534 and 0x800c518c):
    Exoddus's is built on its grid and stays, and Oddysee's, built where its record puts it, moves up to twelve units onto it as its first turn or hiss ends, within the cell of the camera that builds it, its place in its stack kept.
    The way it faces as it is built is the map's, both constructors turning it by where Abe stands.
    What one creature does to another is left out, each brain stepping as though no other creature stood in its path:
    the strike Exoddus's Paramite makes at a Fleech it finds in the grid ahead of it (PV.OVL 0x800bbb88), and the heed the decomp's Fleech takes of a Scrab or a Paramite of its scale two grids off, its anger raised and, facing it, its crawl stopped or itself turned about (`Fleech::IsScrabOrParamiteNear`), a reach ten of the 90 Fleeches on patrol come within in their first 6,000 updates, nine of them near a Paramite on two of Mudomo Vault's paths.
    Oddysee's background Glukkon rolls on its first update for a timer nothing reads, and goes back to its idle once its line's animation is done (`st.m.done`), the flag the console's animation step sets as it passes the last frame, a frame's hold after the last frame first shows, where the PC build tests for the last frame (R6.OVL 0x800aba8c and 0x800abccc, EXE 0x80064c40).
    A falling item waits at its rect's top in both games, whichever cell that lies in, and is drawn in the frames whose own bounding rect reaches the screen of the camera that builds it and in no other, the test the engine's render makes of an object before it draws one (the brain's `seen`, which `resolveRecord` asks of the frame it is about to show;
    [ps1-fallingitem.md](ps1-fallingitem.md) has how both are held to the discs' own code):
    a crate's frames carry a bounding rect ending seven to ten units above the item's point, which their art reaches, so a crate hanging less than that into its screen shows nothing, and a rock one frame of whose standing art ends short of the screen is gone for that frame.
    It reads its switch through `switchGet` like any other, so only the ones on id 1 drop at a fresh start:
    each rumbles its `fall_interval` in its second art, falls in the engine's 16.16 gaining 1.8 a tick (0.9 at half scale) while its speed is under 20, the cap asked before the gain so it holds 21.6 (20.7 at half), until the raycast meets the floor of its plane or, in Exoddus, its rect meets a drill's or a mine car's that its camera builds at its scale (`DamageHitItems`, which stops the fall where it stands), where it smashes and throws its debris, then stands back where it waited in its first art for a tick and rumbles again;
    it retires after the fall that spends a count it was given, any but none, or where its rect's foot lies off the screen that built it, and a switch it is told to reset it writes off, which id 1 ignores.
    A brain that meets another object reads it through `peer`:
    a copy of the other's brain stepped beside its own, which knows the state that steps it as its `host`, through the tick where the camera's list updates the other first and through the tick before where it updates it after, at the frame its last animation step left it on, its rect the engine's `boundingRect` of that frame's own bounds, which the sidecar carries per frame.
    A brain's state is stepped on from where it last stood, so a paint costs one step per brain per tick, and a tick behind it (an export's tick 0) starts the brain over.
  - A new brain is a module beside the others:
    it registers its `BRAINS` entry, the `MOTIONS` entries keyed by the animations it chains and, where its construction sets state, a `STARTS` entry into the tables patrolkit.js declares, with each sound it makes stated in `SOUNDS` ([viewer-sound.md](viewer-sound.md)), and brains.js imports it so that it loads;
    the kind's rule hands the record to it through `brain`, or through `patrol` in spritekit.js for a creature walking the lines;
    its animations join `tools/data/sprite_anims.json` under a family by [docs/builder.md](builder.md)'s rules;
    `tests/unit/motion.test.js` pins what it does at given ticks, and `tests/unit/sprites.test.js` holds the rest, failing a sidecar animation no record reaches within its window and a record parked on an animation that neither loops nor is a listed one-shot, so an animation the brain never plays stays out of the sidecar.
  - The creatures on patrol run the same machinery with a world under them (`patrol` in spritekit.js:
    the path's lines and their `links` from the sidecar, with two walls behind them for each slam door a fresh game's switches hold shut, a grid apart about its marker's middle and eighty units up from its floor, forty at half scale, as the door's constructor adds them to the path's lines (SV.OVL 0x800d3bbc), each standing from a walker's first update whichever camera's list holds it, as all the map lays in a walker's world does, a choice, where the console builds one only as its camera loads, so that which stand there hangs on where the player has been, and a floor for each trap door a fresh game builds closed, its start state another than its switch's, across its top and of its plane in Exoddus, as its constructor adds one (its rule draws it closed or open by the same test, R1.OVL 0x800d0334 and BA.OVL 0x800cff24, read on the discs), and a floor for each lift the map stands at rest, across its record's top and of its plane, as the lift's constructor adds one ([format-gotchas.md](format-gotchas.md)), its objects, and the spawn the constructor's raycast stands them on, without the stack offset, which the walk never reads), behind the dependent Display toggle `show.patrols` (key `b`), which stays greyed while the objects are not shown or the setting is off, its row and the shortcut both saying what it needs.
    A brain owns its position on a collision line and walks it with `moveOnLine` in collide.js, PathLine::MoveOnLine's port:
    a stride along the line's own direction, carried onto the linked line at either end (the TLV's `previous`/`next`, else the line whose matching end lies within eight units, Exoddus asking for the same type and Oddysee for any), and where the chain ends the creature stands at the edge, where the game would have it fall;
    in Oddysee a moving bomb's step that lands over twelve units into the void between screens is carried to twelve units short of the next screen, onto the line a probe finds there, with the engine's own `camVoidX`/`camVoidY` (the skippers the decomp runs for what is thrown, a burst's particles, the rolling ball, the Slog and the moving bombs, the bomb keeping the engine's slip of reading the vertical skip's velocity against x), so one whose bounds sit on two screens keeps the beat the bounds describe;
    one the path places in the void is never carried, the skippers expecting a point that has just stepped off a screen.
    A Slig or a Scrab crosses as the console's `MapFollowMe` carries it (`followMe` in patrolkit.js over `followX` in collide.js, EXE 0x80018180), on the updates its code calls the routine and on no other:
    within the cell of the camera in view, which the map takes to be the camera that builds the walker, one whose snapped x lies off a side of the screen, heading that way, is put a grid past the last column of the screen before or a grid short of the second column of the screen after (sixteen columns twenty-five apart from 240 at full scale, thirty of thirteen from 245 at half), and from outside that cell, its x tested unsnapped, a column further, onto the nearest line of its plane within forty units above or below;
    so it walks a few strides into the void before it is carried, and leaves neither its path's first screen leftward nor its last rightward.
    Its probes are the engine's:
    `raycast` is the nearest crossing along the ray with parallel lines never counting, `wallHit` the horizontal probe above the feet against the wall types of its plane, `onEndOfLine` the vertical probe a grid or three ahead of the snapped foot, `tlvAt` the inclusive rectangle probe for a bound, a stopper or a slam door, its ends cut to whole units as the engine is handed them, taken over the whole path where the engine takes it over the camera cell's own list.
    The Slig's zone is built once from `sligBounds`, the pair its pen shades:
    the bounds sharing its id within three cameras of its own (two in Oddysee), each side the last such bound in the path's camera order, as the engine's scan overwrites on every match.
    In Oddysee a side without one reads zero, as the decomp clears the zone before its scan, and a Slig that no bound matched at all takes the decomp's hack values 12809 and 6405, where the console's constructor stores nothing to the zone but what its scan matches, in memory its allocator hands over as it finds it (D1.OVL 0x800c44ec, EXE 0x8007fabc), and so walks such a Slig by whatever was there:
    three are so placed, and Scrabania's, a stopper within its reach either way, turns about where it stands whatever the zone holds;
    Exoddus's constructor leaves a missed side the same way (B1.OVL 0x800c6f00, EXE 0x8006ec90), and the map reads it as zero:
    of the seventeen so placed three, a stopper within their reach either way, turn about where they stand whatever the zone holds, nine more turn about where they stand or where the first thing to their left stops them, and five of the Bonewerkz come on a wall they would walk through and stand at it reloading.
    The console's Slig does one of a few such things by what its memory held, and never stands still.
    A Slig is walked as its disc's code walks it ([format-gotchas.md](format-gotchas.md)):
    `followMe` snaps it to its grid on every stand, on the first update that finds its walk on frame 5 or 14 and as a walk ends, where it stands a second time, each stand a roll of the dice;
    one that comes on a wall two strides ahead stands on that update;
    and the walk ends only at the loop's eleventh frame, so a pause armed at the zone's edge is shorter standing than its field;
    a Scrab is walked as its disc's code walks it too:
    its stride is the console's per-frame table in 16.16 at its scale, the product cut down, Oddysee's signed before the cut and Exoddus's after;
    `followMe` snaps it on every update it stands and wherever a motion ends on the next, on frames 7 and 18 of its walk, on frames 3 and 10 of its run and as its run ends;
    its bound lies a grid ahead (two at a run), Oddysee's met at its own point;
    an Oddysee Scrab stands at a wall that its stride and half as much again would reach in its walk, or its stride elsewhere, and one whose howl ends on a wall in its way holds the howl's last frame;
    an Exoddus Scrab turns from a wall a grid and a half ahead (three at a run), ends its walk for one as near on frames 5 and 15, and is knocked back off one half a grid ahead of its walk or its run, or a stride ahead elsewhere, six updates at a seventh of a grid each;
    and where a motion has carried it into an enemy stopper its update puts it back across, by the first two words of the first object its point's camera lists at its point, a way and a switch that reads on, which are the stopper's own where it stands first there and another object's where that one does, the word after a first field of four bytes or an only field being none, as in every record the discs hold (SV.OVL 0x800caf3c to 0x800cb01c and 0x800cc14c, with the search of one camera's list at EXE 0x8005cbf4, read on the disc, as the decomp has it;
    Oddysee's makes no such test by the decomp), so that one knocked back into a stopper behind it is held short of it and one walking where such words lie walks on the spot, which no placed Scrab does;
    an Exoddus Fleech is walked as its disc's code walks it as well:
    it is built on the floor a probe 24 units down from its record's corner finds among the lines there as it is built, the objects its camera's list holds after it having added none of theirs, and only then stood on its grid;
    awake, it rolls on each update for a turn about and for a cry, waits out a rolled count an update at a time and then crawls for a target a whole number of units off, the byte's share of the room its range leaves it cut toward zero, so that one facing away past its range crawls a grid further at a time;
    its stride is the console's per-frame table in 16.16, a grid to a loop, signed and then cut down at half scale;
    `followMe` snaps it on its crawl's last frame and each time it comes to rest;
    it stops on the crawl's last frame once it has come to its target or past it;
    before it sets off it asks over the whole grid ahead, from its own point, for a stopper set against its way whose switch is on and for a slam door the switches hold shut, where the PC build asks at one point;
    a wall within a grid stands it back on its grid;
    and one whose stride meets its floor's end, or a line of another kind, is put back and turns about, so that its crawl takes it off no floor;
    its idle probes across its feet on its first frame, from five units behind and above it to five ahead and one below, and one that no floor of its plane crosses there falls, as one built on none does from its second update:
    it gathers 1.8 units of its scale a tick to twenty, is tested by the engine's own raycast from ten units over where it stood, five at half scale, to where it comes, stands on its grid on the floor of its plane the ray meets, a fraction of a unit short of it as the raycast places the crossing, and is up from its landing eleven updates on, a wall of its plane on the way putting it a tick's stride back;
    and one that sets off on no floor falls from where it stands and keeps its stride, 25 sevenths of a unit a tick at the most (SV.OVL 0x800ad854, 0x800ad508, 0x800ae00c and 0x800ae718, read on the disc);
    one that comes under a hoist of its scale, to be grabbed facing as it does or either way, with its top within five and a half reaches of it, a reach being twenty units or ten at half scale, and no wall or bar between, stops what it does, turns to face the hoist's point, raises its head, backing a unit an update for four, and shoots its tongue:
    the tongue is put to the hoist's point with its sound, bent across its way by 6, -6, 3 and -3 over four updates and then held, and the Fleech climbs, 0.7 of a unit of its scale faster each update, swung from where it stood over the hoist's column and back by minus its angle's sine, the less the nearer the top, a wall of its plane in the swing's way sounding as a landing does and turning the swing about;
    at the hoist's top it stands on its point, lets the tongue go, takes the floor a probe across its feet finds and patrols about where it stands, its anger not counted down while it climbed (the brain's hoist branch and its states 9 and 10 at SV.OVL 0x800b0ab0 and 0x800b10f0, the raised head at 0x800aea1c, the tongue's update at 0x800aaef8, the climb at 0x800aecf8 and the settling at 0x800af070, read on the disc);
    22 of the 90 on patrol climb within their first 600 updates, one of them two hoists, and a hoist the raised head no longer finds over it, which every placed one does, is climbed as the brain first found it, a choice;
    one that goes to sleep lies down once its anger, two and half its record's increaser, from which every 32nd frame takes one, is under two, at once where it is built with none to spend, from its idle, so after a cry or a turn it is in, or off its crawl's last frame, through a motion of five frames that stand eight updates each, and sleeps on the update that finds it on the last, for good where nobody stirs it (SV.OVL 0x800b0e58, 0x800b0684 and 0x800ae6dc, read on the disc);
    a bomb sets off only when its switch is the always-on id 1, and Exoddus places no stoppers.
    The Slurg creeps a unit every other tick with no floor following, pauses on its rolled timer in its turning art without turning, and turns at a Scrab bound at its own point, a wall six units ahead or an edge, its start_direction naming the way it does not go first;
    the Greeter's three records (body, flare, laser) each run the whole brain and read their own part of it, the body timing every part, the flare and the laser each looping its own animation on from the Greeter's first tick, being objects of their own whose animations nothing sets again (the detector's update, FD.OVL 0x800ac960, calls for none, read on the disc, and the decomp's laser has no update), the laser riding along and sweeping two units a tick between the ends of its reach with fifteen-tick waits, through a word as through its roll, the detector's update lighting both while the Greeter patrols or turns and leaving them as they are while it speaks (FD.OVL 0x800acdac, read on the disc);
    the Bat hangs its ticks_before_moving, takes off accelerating 1.8 a tick along its track and, where the game removes it at the chain's end, returns to its perch as a fresh screen would show it;
    the Exoddus Glukkon paces between its bounds in the art set its type names, by the console's per-frame stride table, snapped to its grid on every update it stands and on its walk's first and tenth frames as the console snaps it, so that a loop of the walk covers two grids, with 30..120-tick pauses, a word or a laugh on a five-in-256 roll;
    the flying Slig rides its track as the console's update flies it, its brain's push, then its motion, then its move, in the console's 16.16 numbers:
    a push of 0x6666 a tick, from the update after its timer's, up to its max_velocity, along lines as long as the whole units the path stores for them and joined as the path links them, its point a line's start and the product of its way along by the quotient of the line's reach by that length;
    it brakes for the chain's end or a bound it cannot cross, stops on that end, pauses its patrol_pause_min and a byte's remainder by the span to its patrol_pause_max where that is the higher, and flies back, its animation following where the track leads and its bob the console's three tables.
    Its motions are the map's own chain over the PC build's animations (`FLY_MOTIONS`), which parts from the decomp's, in these three ways among others:
    one that starts straight up from rest is drawn idle as it rises, where the console starts it through an animation the sidecar does not hold ([format-gotchas.md](format-gotchas.md));
    one that sinks and is pushed up plays its turn-round into its rise, where the decomp's ends its descent or levels out and keeps the turn-round for a push away from its facing;
    and one at rest turns on its turn's last frame, where the decomp's pushed sideways turns on its fifth.
    The scene's ticks (`sceneTick`) count from when the path's sprites first appear, the clock waiting for them, as the game constructs a camera's objects the moment it loads, so every brain and cycle starts from its spawn frame on arrival;
    Objects coming on starts the scene over, and the patrols count from the scene tick Patrols came on (`patrolTick`), so a creature sets off from where it was placed and turning the toggle off and on sends every creature back to its start.
    A record on patrol is placed in the camera its anchor has walked into and clipped to that window, so it disappears into the void between Oddysee's screens and reappears in the next, as the game would show it;
    the ruler's snap keeps the TLV rectangle.
    What the patrols leave out, each stated:
    a Fleech's death of a fall of over 300 units, 150 at half scale, which none placed falls, so that one an edit builds so high lands as any other;
    the fall at a line's end;
    the Scrab's walk-to-run transitions, which only a chase asks for, and its death in a DeathDrop its walk enters, a yell and a death its update makes of one at its point;
    and the Elum, which exists only once Abe has reached its start.
    `tests/unit/sprites-patrols.test.js` walks every creature on patrol for a minute of ticks and fails one it leaves standing far from its spawn, but for the falls at a line's end it names with their reasons.
  - Oddysee's light effects (the glows and the door and hub lights) pulse on one shared timer, as the engine's DoorLight does:
    at rest between windows, brightening and dimming on a half sine over each window, the rest and the window rolled from the dice (`lightLevel` in motion.js, the `pulse` cycle).
    The frame is processed at the pulse's peak colour and the level is drawn as the additive pass's alpha, so the flint glow, the one switchable light (red until its switch is thrown, green after), has its fixed channels dim with the pulse where the game holds them, a stated approximation;
    the door and hub lights pulse grey over their own red art;
    the lights' size field is not read.
  - A brain may give off effects, read back by `resolveEffects` and painted with the records on layers of their own, clipped to the camera an effect names or else the one its point falls in:
    a Particle (an animation played once, additively, gone the tick after its last frame:
    the sit-chanting Mudokon's chant orb on every eighth frame of the game's count at a rolled offset, the first as it is built, its constructor ending on a call of its update (L1.OVL 0x800ae754, read on the disc), the Zap_Sparks beside a strike), a Spark (the engine's gouraud lines:
    `count` of them at rolled angles, lit for two ticks, the second with a third of them pushed outward, which a chiselling Mudokon strikes on the odd ticks of its stroke's last frame and a drill throws twice on one moving tick in seven), a sleeper's Z (a gouraud polyline rising twenty units with the engine's wobble table, brightening to dim yellow and growing, then bursting for two ticks;
    the Slog and Slig breathe them on the frame counter's multiples of sixty and twenty past, the crawling Slig every 32 ticks, the Fleech on frame 4 of every fourth tick, a `ZzzSpawner` on its interval and Oddysee's `SlogHut` on its delay while its switch is off, from its record's corner on layer 39, a `SlogHut` at half scale on 20, Oddysee placing its sleepers' Zs unscaled, and each sleeper's Z placed from its object's own point, its record's less the offsets its sprite is rendered at, which its rule hands its brain as `off`:
    five units down in Oddysee, one for an Exoddus Slog, or two at half scale, and across what a stacked Slig, Exoddus Slog or Fleech is drawn aside by, a crawling Slig taking none;
    a hanging Fleech's record stands at its hoist and carries no such offset, and its Z is placed from where its swing left it the tick before, less the offset its place in the stack gives it), a strip (a ribbon through the points a brain holds, for as long as it holds them, under its record's sprite:
    to each stretch the engine's two gouraud quads, one two units deep over one skewed a unit across it and half clear, back where the strip's last point lies left of its first by the engine's angle, shaded from black at the strip's first point to its colour at its last;
    a climbing Fleech holds its tongue so, four stretches from its mouth to the hoist's point, bowed across its way while it is shot, most at its middle joint, and a hanging one from its mouth to the top of its record's middle, the mouth where the point of the frame its animation last showed anew puts it from where its sprite then swung to:
    read on the disc, the render at SV.OVL 0x800ab5b0 and each frame's point off `FLEECH.BAN`, but for when a frame's point is taken, which is the decomp's, and for the sprite lying over the tongue, which is the order the PlayStation's library draws a list in), the hint flies (twenty bare sprites about the hint's point, each on a loop of its own from a dice cursor of their own, by the `hintfly` brain in [js/engine/hintfly.js](../public/js/engine/hintfly.js) as the PS1 overlays run it:
    positions kept in 16.16 and stepped 5 cosines across and 2 sines up a tick off the engine's sine table, each sprite's corner on its fly's point, cut to whole pixels toward the corner of the hint's screen, with no frame offset read, and every fly on the frame the hint's own animation stands on, so the swarm beats its wings as one;
    and at Abe's chant the same brain spells the hint's message a word at a time, which the paragraph after the next has), and a ParticleBurst, the debris a falling item throws where it smashes, kept in raw 16.16 as the engine keeps it and as the PS1 builds have it where the decomp's PC numbers differ ([docs/format-gotchas.md](format-gotchas.md)):
    every piece asked for, flung at speeds rolled from the dice (`(r − 128) << 13`, scaled), four rolls a piece since the depth's speed is the absolute value of a roll made twice, one roll deciding its sign and a fresh one its size, so a piece may drift away from the eye;
    a quarter unit a tick faster downward;
    turned back short of the eye with a sound three more rolls are made for, a meat chunk's one and only on its screen;
    and drawn for 91 ticks while on that screen, opaque and unmodulated at the scale its depth gives, 100 over the depth plus 300 and however large, the first by the burst's own animation (`Animation::vRender`'s placement) and the rest as its copies (`AnimationUnknown`'s, offsets and size truncated toward zero), all on the screen of the item's camera on layer 39, or 20 at half scale.
    The games' bursts differ beyond their art in three things:
    Exoddus scales a piece's depth by the burst's own scale, while Oddysee slows its sticks to 0.4 and carries a piece over the void between screens with the skippers.
    Exoddus throws rocks (`Explosion_Rock`), or in the Bonewerkz sticks beside the `AirExplosion` blast, a Particle at three quarters of the item's scale fifteen up;
    Oddysee throws meat (`Meat_Gib`) in Rupture Farms or rocks elsewhere, then sticks.
    A well gives off its leaves, by the `well` brain in [js/engine/well.js](../public/js/engine/well.js) as the PS1 overlays let them go and fly them ([docs/format-gotchas.md](format-gotchas.md);
    [ps1-well.md](ps1-well.md) has how the port is held to the discs' own code):
    a well whose record says so and whose switch is none or the always-on id lets one go on each roll under ten of the dice's 256, from over the middle of its rect at its top, five lower in Exoddus, or from where its `leaf_x` and `leaf_y` put it, Exoddus's measured from the path's Abe start, at 2 across and 20 up in Exoddus and at the speed its record gives its exit in Oddysee, both at the well's scale.
    A leaf is kept in raw 16.16 with the PlayStation's product, which cuts toward minus infinity:
    a tick adds half a unit to its fall, keeps 0xCCCC of its speed and jitters it a sixty-fourth of a unit for each step of a byte off 127, across then down, at its scale, off the leaves' cursor, which a leaf also steps as it is let go;
    it then asks the engine's raycast, in the engine's own 24.8 (`raycastFixed` in collide.js), for the nearest floor of either plane on its way, comes to rest once on the first floor of its own plane and falls on through it from there, dies at half scale on a foreground floor, and dies where its point, cut to whole units, lies off the screen of the camera that builds its well, the screen's last column and row still on it.
    An Exoddus leaf stands where it is let go for that tick and an Oddysee one moves at once, and the engine's list of objects hands a dead leaf's place to its last, which is the order the leaves take their bytes in.
    It is drawn on that screen alone, in the frames whose bounding rect meets it, five units lower in Oddysee, tinted 100 a channel on layer 27, or 8 at half scale, and behind its well, on 22 or 3, where an Oddysee exit leads down;
    and it is no part of what its well is pointed at.
    Each of a camera's wells flies the whole camera's leaves in a copy of its own and gives off its own.
    An effect-only object (the spawner, the hint fly) is a record with no animation whose brain gives off the effect.
    A well with no art of its own, which every Exoddus well is, being its screen's own art, has such a record where it lets leaves go, its brain marked `free`:
    what it gives off is no part of it, so the well is drawn as an object whose state draws nothing (`drawnAs` in kept.js), its leaves flying whatever it is drawn as.
    What stays out, each gated on a switch or a player: gas, water and the bees, and the leaves of a well whose switch a fresh game holds off.
  - A brain says what it sounds as it runs:
    `play` in patrolkit.js asks the engine's player for an effect by its word and leaves the asking in the brain's state, stamped with its tick, on a list beside `fx`;
    the stepper drops an asking three ticks on;
    and `resolveSounds` in motion.js reads a record's askings back with the generation their ticks count in, as `resolveEffects` reads what it gives off.
    A sound's rolls are its brain's, made where the console makes them.
    A record on a cycle has no state for an asking to be left in, so what its object's update asks for is answered from the tick asked, by its cycle's kind (`ASKS` in motion.js), in the scene's generation.
    [viewer-sound.md](viewer-sound.md) has the event, how its pitch is settled and what a reader is answered.
  - A frame of the running clock, a paint of the live view while the clock runs, leaves the records it stepped for the pass that plays what they sound:
    `stepped` in spritepaint.js, beside `movedBy`, holds every record the paint asked at its tick, in the path's order, each with what it was asked with, the set, the scene's tick and the patrols', and the camera of the path it stands on.
    That camera is the screen the painter clips the record to, both told by one point (`standsAt` in [js/painter/placement.js](../public/js/painter/placement.js), through which `cameraOf` finds the clip's):
    the one its anchor lies on, which for a creature on patrol is the one it has walked or flown onto;
    the one a record names (`camAt`), wherever its anchor lies or falls;
    for a rope tiled across screens, which is drawn on each, the one its span's foot hangs on;
    and for a record that draws nothing at that tick, a hint fly's among them, the one it was placed on.
    It is none where that point's cell holds no camera or lies off the path's grid (`worldCam` in model.js), as for the top wheel of a lift hung at its pulley in a row of cells the path holds no camera in, which two Exoddus lifts' are.
    Any other paint leaves none:
    an export's, after which the last frame's records stand as they were (`keptBoxes`), a paint with the clock stopped, which asks every brain at tick 0 and is answered a step on, and a paint that draws no sprites.
    The records stand until the next paint, so a clock that stops finds the last frame's still there.
    A hidden category's records are not among them, nor the carried object's and those of the copy carried, which stands in its first frame;
    a patrol's record is, while the patrols are off, where it was placed and with no tick of the patrols'.
  - The map is heard from one screen, the listener:
    the screen nearest the middle of the view (`elect` in [js/chrome/soundmix.js](../public/js/chrome/soundmix.js)), and only while that screen shows in the view (`listener`), by the rule that tells a paint which screens to ask for first (`showing` in artorder.js).
    The screens are judged as lying edge to edge at their own size, whatever the pitch in force, so that the Gaps toggle, which keeps the view's middle on its world point, elects no other screen:
    a middle over a screen elects it, an edge being the screen's it opens, and a middle over none, in a cell that holds no camera, off the path's grid or in the slack between two windows, where the packing folds it, elects the screen whose rect lies nearest.
    The cost is taken with the gaps shown.
    The slack is canvas there, a middle over it elects the screen the packing would fold it onto, and that screen need not be the one in view:
    in Oddysee, whose slack is wider than its screens, the elected screen is out of a view that shows another on 25.0% of the views of a 1030 by 720 canvas at zoom 1 and 41.6% at zoom 2, and on 29.5% of a 390 by 664 one at zoom 1, where packed, and in Exoddus either way, it is under 2% at every size and zoom measured (over every path of both games, on a lattice of view middles).
    Such a view hears nothing.
    A sound belongs to the screen its record is left with, above, and the listener hears its own screen's;
    how loud is the zoom, whole from the artwork's own size up, the zoom below it and nothing under `SPRITE_ZOOM` (`zoomGain`).
    [viewer-sound.md](viewer-sound.md) has the pass that hears, every silence and the page's side of it.
  - The LCD screens (`LCDScreen`, `LCD`) scroll their messages in the game's own font, by the `lcd` brain in [js/engine/lcd.js](../public/js/engine/lcd.js), a port of the screen's update and render as the PS1 overlays run them rather than as the decomp has them, the decomp's numbers being the PC build's ([docs/format-gotchas.md](format-gotchas.md) has the facts and where they were read).
    The record is effect-only, anchored at the panel's left edge on the engine's layer (22 in Oddysee, 24 in Exoddus) with no physics offset;
    the brain holds the pen:
    every message opens on the 31 spaces the sidecar strips (`LCD_LEAD`, in the code the font's `lead` names, a space unless a release's font says otherwise), and is read as a run of glyphs before it scrolls (`glyphRun`):
    the base's port maps a code by `glyphOf`, while a release's font carries how its own engine reads each byte (`codes`, null for a space) and the bytes that open a two-byte code (`escapes`), the pair drawing one glyph, so the Japanese releases draw their kana from the first slice;
    the pen steps 2 pixels a tick in Oddysee and 3 in Exoddus, a character is spent once the step has carried it off (its width and the gap, a space's width for a space, the terminator's too), and a message's end, read on the character just stepped onto, hands over to the next, the random pick from the board's range after the fixed message and the fixed message after that, the fixed one being the second message while Exoddus's toggle switch reads on.
    Each end swaps the screen's two palettes, so a board's own message scrolls green and its hint red, and a blank message is spent in one space width and swaps them too.
    After the step the brain asks for the screen's tick where the console's update does ([ps1-lcd.md](ps1-lcd.md#the-lcd-screens-update-and-its-check) has the model it is held to):
    it finds the place the executable would cut the message at by the panel's right edge (`cutAt`), the first character whose pen has come to the edge or past it or else the message's end, by the cut's own measure of a code, which reads none past 0x7a as a glyph and in Oddysee finds a button's 84 past its code, narrower than the button is drawn;
    and where that place is not the one it last found it asks for `LCDScreen` at no volume, which is the row's own, unless a space stands there, Exoddus at every other such move.
    A place is a message's text and how far into it, so ids of one text are one place:
    the lead ticks nothing, a letter ticks as the character before it starts across the edge, a message's end ticks, and a blank message ticks once, at the first update, and not again where another blank one follows.
    A screen under a font that reads its codes its own way, a Japanese release's, asks for nothing.
    The tick's run of glyphs is the text effect:
    every glyph from the pen's place while its start lies short of the panel's right edge, its colour 127 a channel rolled ±50 per frame from the brain's dice after the message roll, three a glyph in the engine's order.
    The painter keeps, per palette, a sheet per colour channel of the glyphs cut alone, each in a tile of its own with a texel of margin so a smoothed draw repeats a glyph's own edge, as the sprite frames are cut, built once off the index map (the font's sheet, every texel its palette index), and draws each glyph from the three additively at the factors the engine rolled, a factor past one as a second pass, which is the texel modulated channel by channel without a scratch canvas rewritten and re-uploaded a glyph at a time;
    every palette entry carries the semi-transparency bit, so additive is the engine's own blend.
    The run is clipped to the panel's own span inside the camera, and a panel outside the view is skipped, the one effect culled, since a path's boards are all asked every frame;
    a board whose fixed message and whole random range are blank returns no record and runs dark, present unseen like an open door.
    The console ticks such a board once, at its first update, and the map, which has no record of it, does not: 20 of Oddysee's 45 and 4 of Exoddus's 64, of which the console builds 14 and 4.
    At tick 0 a screen shows its lead, which is to say nothing, so an export and a stopped clock draw the bare panel the game shows the frame a screen loads, and the first letter enters from the right once the pen has travelled 310 less the panel's width.
    The Mudokon tally boards (`LCDStatusBoard`) write in the same font through the `tally` brain in the same module, the rows standing still and only their colours rolled:
    each row right-aligned to the board's edge (22 right of its corner in Oddysee, 33 in Exoddus) by the engine's string measure, which counts the gap after every glyph, rows 16 apart from the corner, on layer 22 in both games through the boards' own red palette.
    The numbers are a fresh game's, the reading every switch already takes:
    Oddysee's three rows count 99 less the killed and the rescued, the killed and the rescued, the 99 being the literal its render subtracts from, so every board reads 99, 00, 00 but the Stockyards entrance's, which shares its screen with the KillUnsavedMuds object that writes 28 killed as that screen loads and so reads 71, 28, 00;
    Exoddus's four rows count its level's Mudokons from the table every overlay that links the board carries (`AE_MUDOKONS_IN_LEVEL`, by level id, an ender id holding its base level's count), the board's own `number_of_mudokons`, the rescued and the killed, `%3d` with the padding spaces advancing the pen, and a board whose `hide_board` is set returns no record, present unseen.
    The text effect is the one shape for both: a run of glyphs each with its row's `dy`, the `box` the painter culls by, and a `clip` only a screen sets.
  - A hint fly spells its message while Abe chants, by the `hintfly` brain as the PS1 overlays run it ([docs/format-gotchas.md](format-gotchas.md) has where the decomp differs, [ps1-hintfly.md](ps1-hintfly.md) how the brain is held to the disc's own code), over the words its rule hands it (`hintWords`:
    each letter the dots of its code in the alphabet in hand, a letter of no dots where the alphabet has none, so a comma takes its cell and no fly).
    A chant heard at rest starts a pause of sixteen ticks;
    the swarm then grows or shrinks eight flies a tick to the word's dots and twelve more, a new fly entering in the box about the point and a shrinking swarm sending one home for each it drops;
    the word forms, its letters a sixteen-pixel cell apart and centred on the point, a fly sent to each dot of each letter, 0xCCCC of a pixel in 16.16 to a step of the letter's grid, a sixteenth of the way a tick until it is within a pixel both ways, where it jitters a pixel across on a roll of the flies' own dice;
    the word is held thirty-one ticks from its forming, and its flies then circle from where they stand through the next pause.
    The cell, the step and the hold are the base's, over which a release may have its own (`hintSpelling` in messages.js, which the rule hands the brain):
    Abe a GoGo's are a nineteen-pixel cell, half a word's cells cut toward zero, a whole pixel to a step and seventy-six ticks.
    A chant that ends sends the first twenty flies home one a tick and then drops the rest eight a tick, and the hint hears no chant again until it is back at twenty.
    The first fly rolls the shared dice for the swarm's sound every tick, whether and how loud and, while it loops, once more for the pitch the engine's player rolls a sound passed none, and every fly sent to a dot rolls once for its pitch, which moves on by a sixteenth of that roll each tick of its way and is none from the tick it arrives.
    The brain says each asking of the sound, the effect `HintFly`: a looping fly's at the pitch the player rolls, one bound for its dot at its own, and one on its dot at none.
    The game spells a message once a chant and then forms empty words with twelve flies until the chant ends;
    here a chant that has spelled its message lets go by itself as the last word's hold ends and is heard again once the swarm is at rest, so the message comes round for as long as the chant is held, every transition the game's own.
    The chant is an input to the engine (`setChanted` in motion.js):
    the records it is held over, each with a log of the scene ticks its chant came on and went off at, which a brain hears as of its own tick, from the step after a flip's.
    So a tick asked behind a state replays the chant the run heard, a scene that starts over keeps a chant still held, a brain on patrol hears none, and a paint with the clock stopped, which draws the first step, shows the swarm at rest.
    The pointer holds the chant:
    every hover test hands `setChanted` the records of whatever the pointer rests on ([js/chrome/hover.js](../public/js/chrome/hover.js)), and a mouse leaving the map or the data changing hands it none, while a finger's lift leaves the chant as it stands, so a tap is a chant through a pan or a pinch until the next hover test:
    the next tap's, unless that tap measures, or in edit mode the next press with something selected, which ranks what it lands on.
    A view moved with no hover test, from the address bar or by a key with the pointer off the map, leaves the chant as it stands.
  - A path asks for the sheets its records draw from (`recordSheets` in sprites.js:
    each record's own animation's family, and the sidecar's shared sheets, the effects and the LCD font, wherever a record runs a brain, the only source of either), with its foreground masks, and draws its sprites once all of them have arrived or failed, so they appear together and stand behind the scenery from their first frame;
    until then its ruled objects stand unseen, there to point at, follow and wire with nothing painted, and boxed while the mode edits them.
    A place yet to draw them asks for that art a frame after the paint that wants it, against the view as it stands then, since a view waiting on the canvas's layout is placed after its path's first paint, and once the screens showing in that view are in, and asks for none of it while the view stands below `SPRITE_ZOOM` in config.js, where a creature is a few pixels tall, unless the objects were turned on there or the mode is editing them;
    an export asks for all of it whatever the zoom, and the FG1 toggle's tinted masks are asked for by their own pass.
    `sprites.test.js` holds every record's sweep to those sheets, a frame elsewhere being fetched only when it is first drawn.
    A place whose sprites have drawn draws whatever has arrived from then on, so an edit there that brings a new family draws it as its sheet lands and holds nothing else back.
    A sheet that fails leaves the objects drawing from it as markers, a screen or a board whose font failed and a hint fly whose particles did among them (`ownSheet` in sprites.js, the sheet a record with no animation of its own draws from), and is asked for again, with a repaint, where the sidecar is:
    the objects coming on, a game switch, the connection coming back.
  - An export draws tick 0, the first frame, so two exports of a path stay byte-identical;
    the path's sheets join `preloadPath` and `artworkReady` while the toggle is on, and every sheet of the game the image cache's keep set, so an export never paints a blank where a sprite should be.
  - A category marked `quietLabels` in config.js (the Scenery) carries its labels only while the "Label the scenery" setting is on, in either view;
    the painter asks `labelled(t)` and nothing else knows the category.
    An object the rules draw keeps its label and its edited mark (a hint fly's label nine units above its rect, `LABEL_LIFT` in config.js, clear of the cell its letters stand in), and a creature on patrol carries them along by however far it has walked from its mark, dropping them while it stands outside every screen, where its sprite is clipped away;
    the hover, the click, the dashed highlight and the selection outline go with it, and a sprite is pointed at where it is drawn as well (`hitBoxes`:
    the marker's box carried by the walk, plus the rectangle the frame was last painted in, clipped to its camera, or, for an object whose record draws nothing itself, a hint fly, the box about the sprites its brain gave off, so a word answers along its whole length, a well's leaves alone being no part of it), so a creature is pointed at where it stands and a sprite larger than its rect, a rolling ball say, answers over its whole image, while the ruler's snap and the screen list stay on the TLV rect.
    A hidden category hides its sprites with its markers.
  - A wire or an arrow ends in the middle of its object's `endBox` ([js/painter/placement.js](../public/js/painter/placement.js)):
    where the sprite is what is drawn of the object (`drawnAs`), the box `bodyBox` puts about it at the ticks the frame is painted at (`ticksOf`, which `paintSprites` reads too, the carried object standing in its first frame), else its marker's `drawBox`.
    The box stands still while an animation plays:
    of each record it takes the rect that animation's frames fill on average, weighed by their areas, about the record's point, so an end moves as the record does and at a change of animation or facing, and at nothing else.
    The rectangle on show would not do, since a frame is cut to its own art and its middle jumps from one to the next, by about three units a tick for a portal's doves and nearly fifty for an electric wall, which blinks through blank frames a texel wide;
    and a wire's dots are laid out from the end it starts at, so a shaking end would shimmer along the whole of it.
    - The frames averaged are the pose's, which `poseAt` in motion.js gives apart from the frame `resolveRecord` shows of it:
      the one a frozen record stands on, those a brain lets show where it tests them (a rock one frame of whose art ends short of its screen keeps its end while that frame is gone), and an electric wall's facing one way, the wall being mirrored in what it shows alone.
    - Each record's rect is clipped to its camera, as its frames are, and an object's are joined, but for a tiled record and one its rule marks `apart`:
      a pull ring's wire ends in the ring and not up its rope, a motion detector's goes with the laser rather than hang between it and the device's flare, and a meat saw's goes with the blade on its stroke rather than hang between it and the motor.
      A creature on patrol between two screens, with none of it showing, keeps the box it would be drawn in:
      the creatures on patrol that wires run to are all Exoddus's, whose slack hides one for a tick or two.
    - An object drawn as its sprite keeps its marker's box where none of its records has one:
      a screen of text or a spawner of Zs, whose rect is their place, and any object no part of whose art lies on the screen it is drawn on, as a crate waiting above its own.
    - `tests/unit/placement.test.js` sweeps the shipped wires and arrows for both halves: an end lies in the frame its sprite shows, and stands still while the sprite does.
      Nothing else reads the box: the label, the hover, the highlight and the ruler's snap are as the bullets about them say.
  - The "Markers for the rest" Display toggle (`show.markers`, on by default, greyed until the objects are shown) keeps the marker of every object whose type the rules do not know;
    off, such an object is off the map entirely, a barrier post excepted while the pens overlay draws it.
    Several kinds are present unseen, hovered and clicked at their rect with nothing drawn and no label (`kept` in kept.js, cached per path and per state of the arrows, the wiring, the pens and the filters, reset on `data-changed`):
    an object of a known type whose own state draws nothing (an open door, an electric wall that is off, a well with no art of its own, its leaves no part of it), which `show.markers` on turns back into a marker, the toggle being the whole reference view;
    an object with a trusted `destOf`, which counts the hand stones' views in;
    while the arrows are on, the far end of every edge the arrows pass draws, one whose source's category is on (its near end follows already) and, while the wiring is on, both ends of every wire whose two ends pass `markerShown`, the category gate the wiring pass draws by, so no drawn overlay leaves from or lands on nothing;
    and the types in config.js's `KEPT_UNSEEN`, what the game shows that the rules cannot draw yet (the gas countdowns and meters) and the stones Abe uses.
    `objectShown` in spriteart.js, the category gate plus, with the markers off, a record among the last paint's sprites, is what the marker and wire painters, the hover, the tooltip's wiring lines and the ruler's snap all judge by, so what is hidden is hidden everywhere alike.
    A paint before the sidecar has landed draws nothing for an object whose type the rules draw, so the sprites arrive over bare artwork rather than over a flash of their own markers, and the rest by the toggle.
  - What the rules leave out, each a stated gap rather than a guess:
    the drop shadows the creatures cast, the tint the console gives a sprite by the shadow zones of the screen in view, which leaves what a level hides in one standing lit, the screen shake a falling item's smash sets off, the creatures a falling item would hurt, none of which is in its way at a fresh start, the motion detectors' beam triangles, the green of a UXB's flash after its green light, the switch-gated gas and water and the bees, objects the game keeps unrendered at a fresh start (security doors, status lights, door flames, electric walls off, which is where a wall's switch reads its start state, the always-on id reading on and every other off, an id off the 256 the games keep among them, past 255 or under none, where each game's reader takes a byte of whatever memory lies beyond its table with no bound on the id and the map's off is its choice:
    both discs' updates, E2.OVL 0x800a7730 and B2.OVL 0x800a30a8, with the switch's reading at EXE 0x80044864 in Exoddus;
    the train door, Glukkons and portals waiting on a switch), and anything a random draw places (a dove's scatter, an electric wall's start frame, a tortured Mudokon's) which takes the deterministic reading instead.
    A creature whose idle waits on Abe (a sleeping Slog's or Fleech's wake-up) stands on its spawn frame, and a sleeper the console wakes without him sleeps on, every object being drawn from the state its record places it in:
    eleven crawling Sligs whose panic switch is the always-on id and a Slog whose anger switch is, woken as their screen loads, and four Fleeches of Mudanchee Vault, which the decomp wakes at a howl or a shriek on their screen or as a Scrab comes near them.
    A lift, which moves only when Abe rides it or a lift mover's switch sends it, stands where a fresh game builds it with both wheels still, as the engine holds them while a lift is at rest.

## Alignment anchors

- Alignment anchors for eyeballing viewer geometry changes:
  AO R2 P1 C03 — the LCDStatusBoard box sits on the LED digit panel of the Employees sign;
  AE MI P1 C24 — the HandStone box sits on the QuikSave stone.
  If object markers drift toward screen centers, a world-to-art transform regressed.
  - Both of those sit at moderate depth, where a scale error is small enough to still look aligned; a scale anchor has to be near a screen's far edge.
    Use AE SV P7 C09 with collision lines on, where the floor line lies along the walkway deck at 200 units down, and AE MI P1 C04, where the wide LCD box covers the black panel and the LCDStatusBoard covers the small square under it.
  - All four are pinned by `tests/browser/anchors.spec.js`, so CI catches the drift the eyeball once missed;
    the prose stays for looking mid-change, and the pinned numbers move only with a deliberate re-verification at these permalinks.
