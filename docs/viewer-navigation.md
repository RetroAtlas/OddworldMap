# Viewer: navigation, routes and the world graph

The order a level's paths are listed in, the screen a path is entered on, how a path opens, routes and what keeps one alive, permalinks and why every coordinate one carries is a world one, and the world graph.

## The order a level's paths are listed in

- `visiblePaths` in [js/navigation/navigate.js](../public/js/navigation/navigate.js) is the one place a level's path order is decided *for the buttons* — the path buttons, the path a level opens on and the `[` / `]` stepping all read it, so an order that reaches one reaches all three.
  The world graph is the exception and says so on its own bullet: its rows are the walk itself, whatever the setting, because there the order is geometry rather than a listing.
  The "Paths in play order" setting routes it through [js/model/pathorder.js](../public/js/model/pathorder.js), which returns a permutation of what it was handed and never filters:
  visibility and `revealPath` stay the caller's business, which is what keeps the module clear of `pathvisible.js`.
  - `levelOrder` is the order itself, one walk of the level's own trusted transitions out from the way in, memoized over every path the level has;
    `orderPaths` only sorts what it is handed by that, so a subset comes back in the same order and the demo setting cannot change what the order is.
    Twelve of the 25 levels come back exactly as they ship, Paramonia and Scrabania among them: their stored order already is the walk.
  - An **area** is what a path's name names with the `[Demo] ` mark and anything after a colon dropped, so a secret area, a sub-room and a demo copy all belong to the area they name, while a path the discs never named is an area of one.
    An area is walked whole before the walk leaves it, which is what holds Zulag 1's five paths together where the way on out of it sits two rooms in and a dead end is still unvisited behind it.
  - Branches are chosen by **the run the level counts itself in** — the numbered run naming the most of its areas, the Brewery's fourteen zulags rather than its three hubs, since numbers only ever compare inside one run.
    The branch whose number comes soonest goes first, which puts FeeCo's unnumbered corridor ahead of the terminal beside it (terminal 3 is behind it) and the Brewery's second hub behind the five zulags the first one serves.
    A branch reaching no number at all is a pocket off the route and is looked into before the walk moves on, which is the Mudomo Vault's third room.
    After all that, the lowest path id.
  - Inside an area, the same walk again from the path it was entered at, then whatever it missed, a sub-area behind its parent and a demo copy behind both.
    A path you can only come back from goes before one that carries you on — the pocket rule at path scale — and a way out of the level carries on like any other, which is what puts Rupture Farms Return's Zulag 1 Boom Machine room second and its Zulag 4 exit to the Board Room last, behind the two rooms that unlock it.
    Those and Zulags 2 and 3 are the only four places in either game where an area offers the walk a choice at all; the two hubs' spokes have nothing to rank them and fall to the path id.
  - An area nothing travels to still slots into its run by number, which is what lands the Mines' `[Demo] Tunnel 5: Blind Mudokons` between `Tunnels 3-5` and `Tunnel 6`, no other path naming the area it copies.
  - An Exoddus level's ender half sits at the level's tail in the order the walk met it, and that is the one thing outranking the walk:
    `BW P9` is the only path in either game listed ahead of what reaches it, its Executive Office being reachable only through the ender's own approach.
  - `levelEntry` elects one way in per level — an arrival from a level earlier in `data.levels`, else `AbeStart`, else any arrival — and the walk starts there.
    Deliberately not `computeEntryPaths`' set, which carries a later level's door back in (`R2 P11` is the Board Room's) and an `AbeStart` sitting deep inside a level (Bonewerkz' is in Annex 8);
    both games' elections agree with the decomp's own level-select tables, `sLevelList_4D0300` and `gPerLvlData_561700`.
    The destination rules it asks read the dataset's own geometry, never `LAYOUT` ([docs/viewer-geometry.md](viewer-geometry.md#the-gaps-toggle-and-the-cell-grid)), so the gaps toggle can never reorder a button.
    The walks of the level graph (`levelOrder`, `worldGraph`, `computeConnections`) go through `wayThrough`, never `destOf` and `destTrusted` directly;
    `computeEntryPaths` reads the `to_*` and `alt_*` words itself and asks `destTrusted` alone, so no view reaches it.
    Nothing fails when a new reader skips the guard, and [docs/format-gotchas.md](format-gotchas.md) holds what it keeps out.

## The screen a path is entered on

- `entryCell` in [js/model/pathorder.js](../public/js/model/pathorder.js) elects one screen per path, as `levelEntry` elects one path per level, and returns it as a cell of the path's grid:
  the screen the first path before it in play order to lead in lands on, else the one its own start marker stands on (`AbeStart`, or a demo copy's `DemoSpawnPoint`), else the one the first path to lead in from anywhere lands on, else any screen it has, and the lowest-numbered wherever a link of that chain names several.
  - A way in lands on the partner `resolveTarget` finds, by the cell its corner stands in, else on the camera its destination names (`landingCam`):
    a `PathTransition`'s own, which its archive alone carries, [docs/format-gotchas.md](format-gotchas.md) says why.
    In Oddysee 53 of the 55 landings a transition makes are on a screen holding the `StartController` the engine stands Abe on.
  - Over the shipped data the first link decides 72 of Oddysee's 74 paths and 86 of Exoddus' 117, the start markers one and 27 (two `AbeStart`s and the 25 demo copies), the third link Bonewerkz' Executive Office alone, which the ender's tail lists ahead of its approach, and the last the credits and the menus.
    Rupture Farms is entered on `R1P15C01` and the Mines on `MIP01C04`, where the games stand Abe at a new game.
  - A start marker cannot lead the chain: Bonewerkz' Annex 8 holds an `AbeStart` on its first screen while the walk comes in by a door on `BWP04C24`.
    Nor can the first object stored:
    five Exoddus paths are led into twice from one path, and for Bonewerkz' Annex 1 the door stored first lands on the screen whose sign reads EXIT, NO RETURN, where the lower-numbered one reads WELCOME TO ANNEX 1.
  - A demo copy is no source, nothing travelling out of a path only the demos play.
    The election reads the dataset alone, never a setting or the layout, and is memoized per dataset, which `invalidateEntry` lets go of with the other two.

## How a path opens

- A selection places its view through `selectPath`'s `place`, ahead of its first paint:
  `openView` by default, `null` to keep the camera (a release swapped in), and the point a selection is headed for where it has one (a link's own view or object, a follow's partner or camera, a search hit, a jump to a screen), which the jumps centre again through `focusOn` after the selection, for the flash and the hash.
  No path is painted at a view it does not stay on, which the order its artwork is asked for in leans on ([docs/viewer-geometry.md](viewer-geometry.md#the-one-painter-and-the-whole-path-export)), and every `selection-changed` listener reads the view the selection rests on.
- `openView` takes the camera from [js/model/opening.js](../public/js/model/opening.js), which imports in bare Node:
  `pathFit`, the whole grid with a margin about it, where `opensWhole` says the path's screens read at that size, else `screenView` over the screen `entryCell` elects.
  - `opensWhole` judges the fit with the screens packed edge to edge, whatever the pitch in force, so the Gaps toggle changes the picture and never which way a path opens:
    spaced, 32 of Oddysee's 74 paths would fall under the floor at 1280×720 and open on one screen, the spacing the toggle exists to show off the page.
  - The floor is 0.17 (`FIT_ZOOM_MIN`), under the 0.18 the smallest fit comes to at 1280×720, Necrum Mines' Tunnel 1, and 0.5 (`FIT_ZOOM_NARROW`) on a canvas under two screens wide, which a path one screen wide meets on a phone and one up to two wide on a tablet held upright.
    In a window 720 px tall and from 986 to 1222 px wide the lower floor still turns up to 13 paths onto one screen, both games' first among them at 1024, and in one under 606 px tall it turns the Mines' Tunnels 3-5, twelve screens by fourteen, at any width.
    No single floor serves both ends: a path five screens wide on a phone and Tunnel 1 on a laptop fit alike, near 0.18 to 0.19.
    The canvas is the key rather than the narrow layout because the fit reads the canvas:
    a window of 721 px leaves a box of 471 beside the sidebar, and keyed on the layout a tablet held upright and a phone on its side would keep 129 and 142 of the 191 paths whole, 76 and 98 of them fitted under 0.3.
    Under either floor a path still opens whole where its one screen would come out no larger than the fit:
    in a frame of 320×240 the room kept for the minimap leaves four paths' screens smaller than the paths themselves.
  - `screenView` shows the one screen whole inside the canvas clear of the map's furniture (`ENTRY_CLEAR`), the artwork's own size at most:
    the chip row above, the help line below, a little at the sides, and the minimap, which shows wherever the path outgrows the canvas, passed above or beside, whichever leaves the screen larger (above on a phone held upright, beside on one on its side).
    With eight pixels kept all round, the entry screen would lie under the chip row on 45 of a 390×664 phone's 189 one-screen openings, and with the chip row and the help line kept clear but not the minimap, under the minimap on 10, a door and two wells among what it would cover.
  - That clear stretch lies over the path's screens rather than its grid, 115 of the 191 grids holding an edge row or column with no camera in it:
    about the one screen on an axis where the stretch would hold no other row or column of them, else about them all where they fit it, else stopped at their edge.
    A screen is held from a fifth of each of its sides, so the 46 px a phone 430 px wide shows of the next column stops nothing at an edge, and what the canvas shows outside the stretch, beside the minimap or under the help line, does not count.
    A screen centred regardless leaves 36% of a phone's page to the backdrop where it stands on the path's top row with others below;
    one kept over the path's rows regardless stands against the chip row or the help line, or off the middle, with the rest of the page black, on 75 of that phone's 189 openings.
  - A follow that names neither a partner nor a camera opens its path the same way, on the screen `landingCam` reads off a path transition's archive in place of the path's own way in:
    24 of Oddysee's transitions lead back to a screen other than the one their path is entered on.
    One that lands nowhere on the path in hand leaves the view where it is.
  - `focusZoom`, the zoom a follow, a search hit and an object link land at, is never smaller than `screenZoom`, one screen's zoom clear of the chip row and the help line with no minimap to pass, a jump being centred on its object wherever the minimap stands.
    A few screens across clamps at 0.5 on a canvas as narrow as a phone's, half the size the path opened at, where object labels crowd;
    with room for one screen at its own size a jump lands at that size instead, and a canvas wide enough for the few screens is untouched.
    Where passing the minimap costs the opening its size, on a canvas that holds a screen at its own size neither above nor beside it, a phone on its side, a jump lands a little larger than the path opened.
  - The view is placed once:
    a phone turned, or a window resized, keeps the middle of what it held, as any view does, and a path stepped to along a shared route opens on its way in, not on the route's leg.

## Routes

- A route ([js/navigation/route.js](../public/js/navigation/route.js)) is a list of per-path segments `{lv, pa, pts}`;
  an armed follow seams two segments (`routeSeam` before the navigation, `routeArrive` anchoring the far side on the partner), and a same-path door pair seams exactly like a cross-path one — the polyline break is the point.
  - The one survival rule:
    the route lives while the selection stands on **any of its segments' paths** — so the recipient of a shared link can walk it by button, door or the back button, and only a selection the route never visits clears it.
    The armed follow appends its destination segment before navigating, which is how a seam into fresh territory passes;
    that only holds because targeted navigation (`navigateToDest`, the jump helpers) switches levels through `setLevel`, which elects no default path — `selectLevel`'s first-path selection in between would fire the rule against a path nobody chose.
  - The token is `route=nCOUNT;sLV.PA;x,y;…;end`:
    the count first so it outlives a cut, a marker opening every segment so no waypoint can rebind to artwork it wasn't plotted on, `end` proving the payload complete.

## Permalinks

- Every coordinate a permalink carries is a **world** coordinate: the view centre, the object anchor and the route's waypoints alike.
  Draw space is a packing of the world that a change of pitch would slide under a link; a world point names a place in the game.
  - The object segment names the **base origin** (`Name@x1,y1`, what `objectHash` writes through `linkOrigin`:
    `baseObject` of the object, the base's own object it stands for, else its own origin where only its release places it), never where an edit or a release has put the object, so a recipient without the edit, or in another release, still lands on the same object.
    `applyHash` therefore matches the segment over the standing path's objects and ghosts mapped through `linkOrigin` and takes the object the match stands for, so on the device holding a move the marker lands where the object now stands, a link to an object removed on this device centres on its ghost and the toast says so, and one the release in hand drops (`pathRelease(path).removed`) leaves the view on its path with a toast naming the release.
    `findTlv` itself stays a plain name-and-origin lookup.
  - A release other than the base rides the tail as its bare code (`eu`, `jp`, `us-r0`), matched by `RELEASE_CODE`'s shape the way `graph` is matched by its word, and no code is the base;
    an older viewer drops the token and lands on the base at the same world point, which is the same place in every release.
    `applyHash` swaps the release the link names in before it selects anything, holding the view writes across the wait as it does for a game still in flight, and a code the site does not carry lands on the base with a toast.
    A swap (`standRelease`) replaces the game's entry in `state.games`, keeps the level, the path and the camera, clears the edit selection and dispatches `data-changed` and `games-changed`, since the dataset every surface reads has changed under the place.
  - `parseHash` reads the text alone and `hashToDraw` resolves the coordinates against the layout it is handed, which `applyHash` passes only once the link's own game has been selected.
    Converting inside `parseHash` would read a link against whatever game happened to be loaded, and `sanitizeLocationHash` calls it at boot with no geometry at all.
  - The view keeps its middle as the map's box changes size (`resize`, on the box's `ResizeObserver`), recentring from the size it last held.
    The observer reports a size only after the frame's layout, while the sidebar's slide narrows the box frame by frame, so a camera placed from the canvas's live size in between would be recentred again from the stale one, drifting half the width step, and a link answered while the sidebar slides would land off its spot and write the drifted one back.
    The boot starts no slide: `interaction.js` stands the sidebar open with its transition off, so the box is at rest before the first view is placed by its size.
    Whatever reads or places the camera by the canvas's size calls `settleView` first, which takes the live size as the one the camera stands for.
    Taking it after placing is not the same: a move that reads the middle before it places, as a flip of the pitch does, would read it at a size the camera was never placed for.
  - A view still as its path opened it is linked by the path alone:
    `viewHash` hands `formatHash` the view this canvas opens the standing path on (`openingCam`) beside the camera's, and where the two lie within a link's rounding of each other and nothing would follow (no object, route, graph or release, a tail having nowhere to stand but after a view), the view goes unsaid.
    The address bar takes a selection's hash within a tick, so with the view always written, the link copied off a desktop at rest carried its fit to a phone, which opened at 0.22 with the entry screen out of view, and a remembered location carried one window's opening view to the next.
    The measure is what a link's rounding can move a view by, half a world unit and half a hundredth of zoom, since a view that came back through a link, as a look at the world graph or a release tried and left brings it, is the opening view to that precision and no finer;
    the two are compared as views and not as the text a link would write of them, which jumps by the slack between two screens at every screen edge, where a whole path's fit is centred on each axis it is an even number of screens across.
    A resize keeps the view's middle, which leaves it unmoved only where that is what the new box opens the path on, and no hash is written for a resize, so until the view next moves the address bar can hold the path alone where the chain button, asking afresh, copies a view.
    An embed's link out says its view regardless (`viewHash(true)`), the full site's window not being the frame's.
  - There is no version marker and no fallback: a viewer meeting numbers it cannot read drops the view and opens the path as any path opens.
    Shared links are live, so treat the shape as fixed and add to it rather than redefining what a token means.
  - `scheduleHash`'s push-ness is sticky until the write fires (a follow's history entry must survive the silent writes riding its heels), and the seam calls `flushHash()` first, so the entry left behind holds the route as plotted — both were found by watching the back button lose the follow.

## The world graph

- `#graphView` ([js/panels/graphview.js](../public/js/panels/graphview.js), aggregated and laid out by [js/data/worldgraph.js](../public/js/data/worldgraph.js)) is the whole game as one diagram in place of the map:
  a column per level in `data.levels` order, its paths stacked in `levelOrder`'s, and an edge for every transition the map already believes between two of them.
  A mode is not a float, so it takes **no stacking tier** — a positioned sibling after `#cv` covers the canvas, and every tier above it (the toasts, the drawer, the map chrome, the dialogs) keeps standing over it untouched.
  What that leaves is the map's own furniture.
  The floats close themselves — each answers `graph-changed` the way it answers a path change, because a panel merely hidden under the mode still answers Escape and comes back describing a view nobody is looking at — so `body.graph` is left with the surfaces that repaint themselves back into sight (`#minimap` unhides from inside `draw()`) and the sidebar buttons that act on the map:
  one saves the covered canvas, one paints its own image of a map nobody is looking at, and one would put a float the mode has just dismissed straight back over it.
  The Display toggles stay, since a checkbox records its own new state; that is the same line the swallowed keys are drawn on.
  - The canvas is covered, never unlaid-out:
    `openView`, `centerOn` and `navigateToDest` each re-`requestAnimationFrame` while `cv.clientWidth` is 0, so a `display: none` would spin a frame loop for as long as the mode is up and hold a node's own jump until it closed.
  - Rows are the play-order walk whatever the "Paths in play order" setting says, because the walk is what makes the diagram legible:
    against the order the discs store, over the 62 and 86 undirected pairs inside a column, summing |row(a) - row(b)| on the rows the diagram draws, it comes to 125 against the stored order's 181 in Oddysee and 227 against 406 in Exoddus, and leaves one interleaved pair of arcs per game.
  - An edge is the pair of paths with a count each way, and an arrowhead marks a one-way link and nothing else — 13 Oddysee pairs and 28 Exoddus ones, against the 64 and 69 that run both ways.
    A head on every travelable end would spend the mark on the pairs that are ordinary and leave nothing for the ones that are not.
    Which end it goes on is `fwd`/`rev`, never the polyline's own direction:
    4 Oddysee pairs and 11 Exoddus ones run *backwards* along the node order, and a head read off the line would point the wrong way on all fifteen.
  - Routes are orthogonal polylines, lane-packed per gutter:
    a level's own edges hug their column, an edge to the next level along crosses one gutter, and one reaching further travels the band above every column.
    The lanes are what keep two routes off one line, and a gutter is only as wide as the lanes it carries.
    Straight centre-to-centre lines are what this buys off: they pass through a box belonging to neither end on 36 of Oddysee's 77 lines and 54 of Exoddus' 97, where the routed ones do it on none.
    `tests/unit/worldgraph.test.js` sweeps the shipped data for a route that leaves the diagram, crosses a node box on either axis, bends off-axis or shares a line.
  - Each edge leaves a box on a line of its own, spread across the box's own height, up-bound stubs above down-bound ones and the nearer turn where it cannot cut across a farther one.
    Every edge departing at the box's middle instead put 154 pairs of Oddysee segments and 235 of Exoddus' on top of each other, each pair a stretch of line whose colour was whichever edge painted last.
    Three quarters of Exoddus' sat at the seven nodes of degree seven and up that the diagram exists to show;
    Oddysee's split about evenly with the rest, which is why the fix is every box's business and not the hubs'.
    The ordering is what makes the spread crossing-free rather than merely spread out, and `tests/unit/worldgraph.test.js` sweeps the shipped data for both:
    no two edges along one stretch of line, and no stub crossing another out of the same side of a box.
  - An Exoddus level's ender half is a contiguous tail of the walk in all five levels that have one, so the break before it is one row offset per column rather than a test per row, and the caption sits in the gap that offset opens.
    It costs no height: the tallest column in either game has no section.
  - A hover leg is emitted per segment rather than per route, because `#anchorTip` places itself against its anchor's box and a route's whole box can be most of the diagram;
    the `<g>` around them is what still lights the line entire, through `:has`.
  - Nodes are buttons, so the keyboard reaches every path in the game and a click travels there.
    The diagram opens scrolled to the path in hand with the focus on it and afterwards only keeps it in view, so `[` / `]` never step the highlight off screen.
    Focus goes back to whatever opened the mode — and the collapsed drawer being `inert`, an opener behind one hands the keyboard to the menu button instead.
  - It drags to pan like the map, mouse and pen only — touch already pans the scroller with one finger.
    A plain mouse reaches the bottom of a 3491px-wide diagram with the scrollbar and never the right of it, and the horizontal scroll a trackpad has is no gesture a wheel offers.
    A drag that ends on a box must not count as a click on it, which is asked of the pointer's own `detail` rather than of a flag the next activation would find:
    a keyboard Enter reports no presses and so is never the one swallowed.
  - The map's own keys stop at a capture-phase listener of its own rather than at a guard in [js/chrome/interaction.js](../public/js/chrome/interaction.js):
    they would flip overlays nobody can see, open a panel over the diagram, or — `s` — silently re-centre the map and rewrite the ruler and every route waypoint.
    It yields Escape to an open dialog by looking for `.overlay.open`, because `interaction.js` imports this module and so every dialog's trap registers after it — and otherwise stops Escape where it lands, so one press closes one thing, dismissing the anchored tooltip itself since it may be showing an edge's.
  - Clicking a box closes the diagram, which hands the rest of that gesture to the canvas underneath:
    without a guard the second click of a double-click lands on the map and adds a route waypoint or opens a screen list nobody asked for.
    [js/chrome/interaction.js](../public/js/chrome/interaction.js) arms one on the close and clears it on the next press whose `detail` says it begins its own sequence, so nothing is timed.
    The covered canvas also gives up its accessible name while the mode is up, or a reader would be told about a map that is not on screen — and told again on every selection, since that name is rewritten each time.
  - The mode rides the hash as a bare `graph` token in the tail, which is what makes the diagram shareable and what closes it on the back button.
    An older deployed viewer drops an unknown tail token and opens the map at the view the link names.
  - `map-data.test.js`'s pinned cross-level follows are the aggregation's oracle: the graph's own crossings expand back to exactly those strings, and a mismatch is the graph's bug.
  - [js/data/graphsvg.js](../public/js/data/graphsvg.js) is the diagram's second renderer, and the export is what it exists for:
    bare-Node importable, it serializes the same `worldGraph` + `graphLayout` into one self-contained SVG — presentation attributes only, the `:root` palette resolved by hand and pinned against the stylesheet by test (`tests/unit/graphsvg.test.js`), since a standalone file cannot ask for `var()`.
    It owns the edge markup (`marker`/`wirePath`), which graphview imports, so the one-way head rule exists once;
    a reverse-only route is emitted backwards under a plain `orient="auto"` head, SVG2's `auto-start-reverse` being a feature librsvg gained only in 2.51.3 and older wiki thumbnailers still lack.
    [js/chrome/export.js](../public/js/chrome/export.js) owns the bar's two save buttons:
    the SVG is the string in a file, the PNG the same string rasterized through `sizedCanvas` at 2x falling to 1x with a toast — the scale goes into the SVG's root over a constant viewBox, so an engine that rasterizes at intrinsic size is still crisp.
    On narrow the save pair hides beside the legend:
    the title is the bar's one caption, and two wrapped labels were what crushed it — check the bar at 320 and 360 alongside the place chip's own narrow widths.
    The `-demos` filename marker is read off the built nodes, never the setting, so Oddysee never wears it and a session-revealed demo copy marks the file that really differs — `-edited` follows it the same way, off `pathEdited` over the nodes;
    the standing-here outline and everything hover-produced stay out — the map export's `transients` rule ([docs/viewer-geometry.md](viewer-geometry.md#the-one-painter-and-the-whole-path-export)) — so two exports of one game are byte-identical.
  - Deliberately not `.chrome`: an embed on a wiki page is exactly where "how does this place connect to the rest" gets asked.
