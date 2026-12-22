# Viewer: editing

The sandbox an edit lives in and its store on the device, with why a path or a level is found by its key and never by identity;
the `extra` bucket derived again for an edited object;
edit mode, with the setting that arms it, the selection, the panel and how edited state is marked wherever it shows;
how an object is moved, removed and added;
and the undo trail.

- Editing is a **local sandbox** over data that is never mutated.
  [js/data/edits.js](../public/js/data/edits.js) holds an edit as a delta keyed by the object's **pristine origin** (`Name@x1,y1`, with `#n` in dataset order where the tuple repeats inside the path:
  10 groups in Oddysee, 41 in Exoddus), per field and, where the object was moved or resized, its whole `rect`;
  it materializes a path carrying deltas as a new object over the pristine one — unedited TLVs kept by identity, edited ones fresh with `fields` spread (only where the pristine object archives any:
  a type without the key stays without it, which the surfaces fork on), the rect applied and `extra` derived again — and stands it in the dataset by cloning its level into `data.levels[j]`.
  An entry marked `removed` materializes the same way and goes into the fresh path's **removed list** (`removedObjects`, a WeakMap off the standing path;
  `isRemoved` answers for the object, `ghostOf` finds the ghost standing for a TLV) instead of its `tlvs`, so a ghost carries the deltas it was removed with and every helper reads it like a standing object:
  what the ghost shows is exactly what a restore stands.
  An **added object** is a `+n` entry carrying its type's name, its rect and, for a type that archives fields, all of them;
  it materializes through `newObject` ([js/model/objecttypes.js](../public/js/model/objecttypes.js)) after the shipped objects in the order the numbers were handed out, so the shipped objects keep their list positions (the brains' dice seed is an object's place in the list), its origin recording its key and no pristine:
  `pristineOf` answers the object itself, `isAdded` says so, `editedFields` is `{}` and `editNotes` is `added` alone, and `currentOf` finds it again across swaps by its key.
  `n` comes from the entry's `next` counter, which only grows while the entry lives (`applyStoredEdits` raises it past every number present when an entry was written without it), so a reference re-resolved by key can never land on an unrelated object;
  when the last object leaves the entry goes whole, counter included, and a high-water mark kept per place for the session, beside the trail, keeps a number from coming round again while a stale handle may still name it.
  The keys and the counter are read with a nine-digit bound, so a hostile store cannot mint a malformed key.
  The type table behind it (`typeTable(G)`, memoized per dataset) is built over the **pristine** levels, the ones `shipped(G)` recorded standing in for any a swap replaced, so it reads the same whenever it is first asked and whatever has been edited:
  per type its numeric `t`, its fields in archive order, the size most placements share and each field's most common value, which is what a fresh object is born with;
  a type whose placements carry no `fields` key gets none.
  The addable types are therefore the types the game in hand places, the four never-placed schema types left out.
  A path whose deltas are all gone materializes to the pristine object **itself**, so a revert is a swap and an unedited export's digest is structural rather than asserted.
  - Every swap of a standing level goes through `swapLevel`, in either direction:
    the dataset takes the level, `state.lvl` / `state.path` / `state.sel` follow by short, id and object key (a selected ghost staying selected while its object stays removed, `currentOf` first and `ghostOf` second), a demo path's session reveal is carried over, `pathorder.invalidateEntry` lets go of the three game-wide memos (the levels' elections, the walks seeded from them, and the screens the paths are entered on:
    a level's own identity cannot miss a walk whose start another level's door decides), and `data-changed` (`detail: {game, lv, pa}`) tells the page.
    A memo keyed on path or level identity misses on its own; one keyed on the dataset must answer the event.
  - **The navigation seam resolves by key.**
    `setLevel`, `jumpToPlace`, `jumpToTlv` and the level and path buttons look their target up by short and id against the dataset, and the place-search index carries places rather than level and path objects, so a captured object anywhere lands on the tree now standing.
    A "same path" guard (`campanel`, `fieldpanel`, `place`, `a11y`, the edit panel) compares `game/lv/pa`, never identity:
    `selection-changed` re-fires on the same path after every pushed hash write, and a materialization would otherwise read as a path change.
  - One guard, `validDelta`, decides whether a field delta may exist, entered or restored:
    a field the pristine object has, and either the value it shipped with or an integer the archive's s16 word holds, labelled where `valueMap` has labels;
    the way back to what shipped is never refused, whatever a rebuild did to the labels.
    `validRect` is its twin for where an object stands:
    four s16 words, no negative size (a zero one ships), and the rect's top-left corner and its midpoint (`Math.floor((x1 + x2) / 2)`, the export's own formula) both on the path's grid, judged by column and row on each axis rather than by the folded cell index, which would let a column past the edge wrap into the next row;
    the two points are where Oddysee's and Exoddus's camera indexes list a rect, so an export never meets one off the grid.
    The shipped rect passes whatever it is (seven Oddysee DeathDrops reach past the grid).
    `fitRect` shifts a rect onto the grid with its size kept, clamping the corner per axis to `0 .. w·worldW − 1 − ⌊width/2⌋`, and answers null for one at least twice the grid's width, which a caller refuses with a toast.
    `freeSpot` answers where a new object goes near a rect:
    the rect itself where no object stands exactly there, else the first spot beside it (to the right, the left, below and above by its own size plus one, a grid unit at least, then a grid unit further out a ring at a time, then over it by grid units) that keeps the rect's screen, the cells of its corner and midpoint, and stands on nothing exactly, the rect fitted onto the grid where no spot does;
    measured over the shipped placements, a spot beside every object keeps its screen, the 494 Exoddus zones too big for one landing over their original a grid unit on.
    Every funnel throws without a level map for the game, so an integer `to_level` can never be derived.
  - The store is one localStorage key per release, `owm:edits` for the base and `owm:edits:<code>` for each other, each in the same shape, read through `settings.js`'s guarded `store` and sanitized on read by shape alone (`{game: {"LV/PA": {next, objects: {key: {fields, rect, removed}, "+n": {name, rect, fields}}}}}`, each part optional, s16 integers, a rect of four with no negative size, `removed` only `true`, `next` a positive integer, an added entry needing a `\w+` name and a rect) with no version marker, as the settings are:
    the shape is the version.
    A release's key stands apart rather than inside the one object because `sanitizeEdits` keeps only two-letter game keys and writes back what it kept, so a tab still running a viewer from before releases would erase a release's edits on its next write.
    The funnels, the trails, the minted numbers and the reports work in the store of the release the game's dataset in hand stands for;
    the Settings row counts and forgets every store the device holds, and a forgetting swaps back every dataset a store has stood in, on the page or off it.
    A delta equal to the shipped value, a rect equal to the shipped rect included, is removed, so the store holds differences only.
    Stored deltas apply inside `loadGame`'s chain, the one funnel every dataset passes through (`ensureGame`'s arrival included), after the editor sidecar has supplied the level map and the field tables the deltas are validated against — awaited there because the boot's own fetch of the pair can lose the race, and a label check against tables not yet landed waves a stale delta through.
    They apply by direct assignment rather than through `swapLevel`, nothing yet holding a dataset the page has not seen;
    `validDelta` and `validRect` refuse at load what a rebuild moved (an object, a field, a label, a grid), and a delta the disc has caught up with is refused beside them, since it no longer differs and a per-part revert could never take it away;
    both are dropped from the store, and `addGame` says how many were forgotten.
    A sidecar or a field table that fails leaves the dataset pristine and the store untouched, and `addGame` says that too.
    An embed applies nothing (`setEnabled(false)` in `main.js`) and cannot arm the mode.
    `warmShell` names the sidecar of a game with saved edits, so an offline boot can apply them.
- [js/model/extra.js](../public/js/model/extra.js) is the builder's `tlv_extra_ao` / `tlv_extra_ae` over the archive's field names:
  one rule per game and type naming the payload words the builder's guard counts, in word order, and the bucket read from them, with the builder's range guards, its door-number mask and its express-well alternative rule, the level short read through the sidecar's `level_short`.
  `tests/unit/extra.test.js` requires every shipped object to re-derive to its committed bucket, key order included (the display renders `extra` in insertion order), which is also the proof that the archive carries everything navigation reads.
  Key presence is semantic downstream (`destOf` forks on `view1_cam != null`), so a branch leaves a key out rather than zeroing it.
- **Edit mode** (`state.edit`) is a transient mode like the ruler: not a Display toggle, not a Setting ([docs/viewer-boot.md](viewer-boot.md)'s taxonomy), not in the hash, not in `SHOW_KEYS`.
  `#editBtn` (`aria-pressed`, the mode owning no region;
  `.chrome`) or `e` enters it;
  it refuses under `body.embed` and while the world graph is up (whose `MAP_KEYS` swallow `e`), leaves when the graph opens, and shares the click with the measuring tools by a mutual exclusion that runs both ways:
  `syncShow` leaves the mode when a tool arms, and the sidebar disarms the tools on `edit-changed`, the mode's own notification (`graph-changed`'s shape), which is also what takes the drawer off the map on narrow.
  The panel imports no module that imports it: `setEditMode` and `selectObject` are reached from above, and what the mode asks of the surfaces it shares the map with rides the event.
  It arms the level map for the game in hand from the editor sidecar and re-arms on a game switch.
  - The button and the key wait on the `editObjects` setting (off by default, under Objects and fields, bound like every boolean), which **arms the mode and never gates the data**:
    stored deltas apply and are marked whatever it says, so a visitor's map cannot change under them by flipping it.
    Turning it off leaves the mode; `editpanel.js` hides the button and refuses `setEditMode(true)` off `getSettings()`, and answers `settings-changed` for the flip.
    The setting's row is also where the device's edits are counted and forgotten, `#editsHeld` shown only while the device holds some;
    a `.st-row` is `display: flex`, so its `hidden` needs the `[hidden]` rule.
  - `state.sel` is the selected TLV, re-pointed by `swapLevel` and cleared on a real path change.
    The mode draws every marker whatever Markers for the rest says (`drawnAs` in kept.js reads `state.edit` beside `show.markers`), so what the panel can edit can be clicked;
    a canvas click in the mode selects the first object under the point as the hover ranks them (`hitBoxes` in spritepaint.js:
    the box the eye sees there, a sprite's image or a drawn marker, before an unseen rect;
    the smaller box before the larger;
    the later-placed before the earlier among equals), and never follows;
    a screen-list row selects as well as jumps, a keyboard activation (`e.detail === 0`) moving the focus onto the panel.
    The selection outline is a transient drawn whatever `markerShown` says, as the highlight is;
    an **edited** marker's outline is drawn in the marker pass, outside `transients`, so an image export carries it, and an unedited path's exports stay byte-identical.
  - **Edited state is marked wherever it shows**, exports included, so that nothing showing edited data can pass for the game's own:
    the marker's outline;
    one line naming the changed fields in the tooltip, the screen-list row and the search hit (`editedFields`);
    `.edited` and `EDITED_NOTE` on the path button, the chip's tag and the place panel's line with its revert;
    the a11y sentence's clause (`placeSummary`);
    and every export name — `-edited` after the kind on the two PNGs and the JSON, and after `-demos` on the graph's SVG and PNG, whose title and node marks say it too, the flag read off the built nodes like `demo`.
    A copied object link names the pristine origin and its toast says the link opens on the shipped object.
  - `#editPanel` ([js/panels/editpanel.js](../public/js/panels/editpanel.js)) follows the numbers panel ([docs/viewer-panels.md](viewer-panels.md)):
    `hidden`-toggled, `role="group"` named by its title, the `float-opened` handshake — mutually exclusive with the numbers panel at every width, the two sharing a corner — and a bottom sheet on narrow.
    It shows every archived field (never `visibleFields`, `HIDE_WHEN_ZERO` or the picker:
    an editor shows the archive), a `<select>` over `valueMap` or an s16 number input, a `LIVE_WHEN`-closed row dimmed, and "shipped: N" with a ↺ beside a field that differs;
    a commit re-renders through `data-changed`, the control being worked keeping the focus.
  - **Moving an object** is a drag of the selection ([js/chrome/interaction.js](../public/js/chrome/interaction.js)):
    a press in the mode on the object the click would select (`hovered()[0] === state.sel`, the click's own ranking and padding, so what selects is what drags;
    a mouse's left button alone) carries it instead of panning, past the pan's own slip, with the grab point held in world units off the rect's corner, so a pointer crossing the fold between two packed screens carries the object across the slack the way `wX` reads it and the spaced pitch needs no case of its own;
    the moving rect is snapped while Shift is held (`snapRect`, read off the move event itself:
    the rect shifted along x so its midpoint lands where `collide.js`'s `snapAt` would stand a sprite anchored there, by the object's scale through `onBackgroundPlane` and, in Oddysee, its own camera, the top edge untouched as the engine leaves y to the floor), fitted onto the grid (`fitRect`) and carried there (`setCarried`) until the release commits it through `applyRectEdit`, a release short of the slip being the click it always was.
    While it is carried a live paint stands a copy of the object at that rect in the original's place in every pass (`holding` in render.js):
    its sprite as its rule builds it there, in a copy of the path holding the copy where the original stood, so the rule reads the same neighbours, index and dice the edit will give it, on its first frame, and its marker, label, edited mark and selection outline and the wires and arrows that reach it, the edited mark read off the original;
    an export paints the path as it stands.
    The hover and the tooltip rest while the hand carries (`updateHover` is skipped, the cursor reads `grabbing`, `move` over the selection at rest), a second pointer, a pointer the browser takes away (`pointercancel`) or Escape lets the object go where it was, Escape being heard by a capture-phase listener live only during a move so the panel's own Escape never closes on it, and so does the object leaving the path (`data-changed` with no standing object for it) or the mode ending under the drag;
    no click follows a carried or a let-go press.
    Shift with the arrows nudges the selection one world unit, and Alt beside it a grid square (`collide.js`'s `gridSize` by the object's `onBackgroundPlane`:
    25 units, 13 at half scale;
    a step the size of the engine's grid square and not a snap onto the grid, so an object off the grid stays off it;
    the key handler's Alt guard lets the chord through only in the mode with a selection, so Alt with the arrows does nothing elsewhere), through the same funnel with `merge: true`, so a held key's autorepeat is one undo step and the two sizes share a run.
    The panel's actions row under the title offers `duplicate` (Ctrl/⌘ D in the panel's keydown, once per press, the copy becoming the selection and its category brought back where the filters had it off) and `put back as shipped` while the object differs from the disc (`revertObject`, one step;
    each action button carries a stable `data-action`, and the re-render's focus restore finds it again or falls back to the panel itself, so a keyboard press never drops the focus to `<body>`).
    Its Place rows type the position (the whole rect moves) and the size (the top-left stays), `data-place` inputs the focus restore knows beside the `data-field` ones, with `shipped: x,y w×h ↺` under them while the rect differs, and its footer opens with the keys the selection answers to and counts the path's edits by kind (`editNotes`'s `moved` and `resized` counted apart).
    The surfaces mark a move as any edit (`isEdited`/`editNotes`:
    the field names, then `moved`, then `resized`), and a permalink keeps naming the shipped origin, resolved through the origins by `applyHash` ([docs/viewer-navigation.md](viewer-navigation.md)).
  - **Removing an object** is `removeObject` from the panel's actions row or Delete / Backspace with a standing selection (the panel's keydown, outside a form field, once per press;
    the route planner's own Backspace in [js/chrome/interaction.js](../public/js/chrome/interaction.js) yields while the mode has a selection, so one press never does both).
    The removed object stays a **ghost** while the mode is on:
    the painter draws `removedObjects(path)` as dotted outlines in the edit colour at the rects they were removed with, under `transients` and `state.edit` so an export and the mode-off map never show one, and gated by `markerShown` like every marker;
    the hover appends them after every standing object (so a ghost never outranks what is there) and its tooltip says `removed on this device` beside `click to select`;
    a click selects the ghost like any object, the panel then carrying `removed on this device` in its title, `restore` as its one action (its footer's key line saying so in place of the keys a standing selection answers to), and its Derived and Fields sections inside a disabled `<fieldset>` with their shipped columns, and no Place section;
    a selected ghost cannot be dragged, nudged or deleted again, and the route planner's Backspace is its own again while one is selected.
    A restore, from the panel or the screen list (`restoreHere`, the panel's, which the list calls), brings the object's category back on where the map's own rule, `markerShown`, hides it, as an addition does, so what came back is drawn, and a pen post the Barriers toggle already draws flips no filter.
    The screen list buckets a screen's ghosts into their categories beside the standing rows while the mode is on (a head shows when either is non-empty, the title counts `· k removed`), each row tagged and carrying a `Restore <name>` tool, and re-lists on `edit-changed` so the rows come and go with the mode.
    A permalink to a removed object resolves through the ghosts as well ([docs/viewer-navigation.md](viewer-navigation.md)), centring on the ghost and saying so.
    The footer counts `k removed` beside the fields and moves, and `gameEdits` counts a removal as an object edited, which is what the Settings row says.
  - **Adding an object** goes through the panel's second view, the **type picker** (`view` is `form` or `picker`;
    `openAddPicker`, reached by `n` in the mode, the sidebar's `Add an object…` button (`#editTools`, an `.actbtn` under the Edit objects one, shown by `body.editing` in the stylesheet alone and `.chrome` so an embed never has it) and the panel footer's `add an object…` link, the touch route once the drawer has closed):
    a filter input over `typeNames(G)` and a `.rowbtn` per type with its category swatch, its name and `typeSummary`'s one sentence, a row the filters hide saying so (`markerShown` over the bare name, the map's own rule).
    Opening sets `selectedAt` to the place in hand, so the same-path `selection-changed` re-fire every pushed hash write causes leaves it standing, records the opener and focuses the filter;
    `data-changed` re-renders nothing in this view, the type list being the game's.
    A row's click or Enter adds the type at the **placement point**:
    the view's centre in draw space where the cell under it holds a camera (`cellAt` answers for an empty cell too, so the camera is looked up), else the nearest camera's screen centre, converted to world through `wX`/`wY`, the type's most common size centred on it, `fitRect` applied (a null refused with a toast) and then `freeSpot`, so a second add of the kind steps aside rather than standing exactly on the first;
    the new object is selected with the focus on the panel, its category turned back on where `markerShown` hides it (`reveal`, the one helper every add, duplicate and restore goes through:
    a `reveal-category` window event [js/chrome/sidebar.js](../public/js/chrome/sidebar.js) answers by ticking the filter's checkbox, since two of the categories a builder reaches for first ship off and the object would otherwise vanish on the first deselect).
    Escape in the filter is the input's own keydown (the text cleared if any, else the same as Escape elsewhere:
    back to the selection's form when one stands, else the picker closed and the focus handed back to its opener), and Enter there takes the first match of a typed name while an untyped Enter only moves the focus to the list, so a type is never added by accident;
    the arrows walk the rows from the filter down and back up to it (the rows' own keydown claims all four, so the map never pans behind the panel);
    a canvas click on an object shows its form, one on empty map closes the panel.
    The form's own keys (Delete, Backspace, Ctrl/⌘ D) and a refusal's re-render stay out of the picker view, whose selection is covered rather than shown.
    An added object's form carries `added on this device` in its title, `duplicate` and `remove` as its actions (there is nothing shipped to put it back as), no shipped columns, and the surfaces print `ADDED_NOTE` where an edited object's note goes (the tooltip, the screen list, a search hit);
    the footer counts `k added` and offers the picker.
    A copied link to an added object names an origin only this device resolves, and its toast says so.
  - **The trail is a trail of the store, never of the map.**
    A step is what a hand did to a path's deltas through the funnels, `applyFieldEdit`, `applyRectEdit`, `removeObject` (the `removed` flag, the other deltas kept;
    an added object's entry gone outright, no ghost), `restoreObject` (the flag gone), `revertObject` (one object's whole entry gone, fields and rect alike), `addObject` (a `+n` entry minted, every field validated through `validValue` against the type's defaults, which stand in for the shipped values on an added object in every funnel), `duplicateObject` (the same entry for a copy of a standing object, its fields taken as they stand since they are the archive's own words, placed by `freeSpot` beside the original on its own screen) and `revertPath`;
    every funnel but those two refuses a ghost (`locate` throws, by the object's identity or by the store's `removed` flag, so a handle taken before the removal is refused as the ghost is), and removing a ghost is no step, and the trail holds the path's store entry as it stood before each one, cloned because the funnels write into the live entry;
    it is kept per place (`game/lv/pa`) and for the session only, while the edits themselves persist.
    `undoEdit` / `redoEdit` put the held entry back into the store and swap, the way a revert does, so every surface follows through the swap that exists and nothing downstream knows a trail is there;
    a later slice's edit is undoable the moment its funnel records a step.
    A step may carry a tag:
    a merging call to `applyRectEdit` (a nudge, `{ merge: true }`) tags its step `rect:<key>` and joins the step before it instead of pushing one when that step carries the same tag, so a run of nudges on one object is one step however long it runs;
    a step of any other kind (a drag's commit and a typed value call without `merge`), an undo (which clears the tag of the step it leaves on top) or a redo (which pushes untagged) ends the run, and every step, joined or not, empties the redo stack.
    A boot apply and an orphan drop are no steps, an edit to the value or rect already standing is no step and no swap, and `forgetAll` empties every trail.
    The keys live in [js/panels/editpanel.js](../public/js/panels/editpanel.js):
    Ctrl/Meta chords never reach the map's key handler, and the panel refuses them in a form field, where the browser's own undo keeps the keystroke.
