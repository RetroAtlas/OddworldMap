# Viewer: editing

The rules the edit sandbox holds new code to, and the traps in it:
why a path or a level is found by its key and never by identity, and what must answer `data-changed`;
what the store's keys and its shape guard against;
what edit mode shares the map with, and how edited state is marked wherever it shows;
and what the undo trail is a trail of.
What an edit does for the visitor is [viewer.md](viewer.md#editing-objects)'s to say, and what each funnel, guard and key does is said by [js/data/edits.js](../public/js/data/edits.js) and [js/panels/editpanel.js](../public/js/panels/editpanel.js) themselves, and no walk through them here says it again.

- Editing is a **local sandbox** over data that is never mutated.
  An **added object** is a `+n` entry carrying its type's name, its rect and, for a type that archives fields, all of them;
  it materializes through `newObject` ([js/model/objecttypes.js](../public/js/model/objecttypes.js)) after the shipped objects in the order the numbers were handed out, so the shipped objects keep their list positions (the brains' dice seed is an object's place in the list).
  A path whose deltas are all gone materializes to the pristine object **itself**, so a revert is a swap and an unedited export's digest is structural rather than asserted.
  - Every swap of a standing level goes through `swapLevel`, in either direction, and `data-changed` (`detail: {game, lv, pa}`) tells the page.
    A memo keyed on path or level identity misses on its own; one keyed on the dataset must answer the event.
  - **The navigation seam resolves by key.**
    `setLevel`, `jumpToPlace`, `jumpToTlv` and the level and path buttons look their target up by short and id against the dataset, and the place-search index carries places rather than level and path objects, so a captured object anywhere lands on the tree now standing.
    A "same path" guard (`campanel`, `fieldpanel`, `place`, `a11y`, the edit panel) compares `game/lv/pa`, never identity:
    `selection-changed` re-fires on the same path after every pushed hash write, and a materialization would otherwise read as a path change.
  - The store is one localStorage key per release, `owm:edits` for the base and `owm:edits:<code>` for each other, each in the same shape, read through `settings.js`'s guarded `store` and sanitized on read by shape alone (`{game: {"LV/PA": {next, objects: {key: {fields, rect, removed}, "+n": {name, rect, fields}}}}}`, each part optional, s16 integers, a rect of four with no negative size, `removed` only `true`, `next` a positive integer, an added entry needing a `\w+` name and a rect) with no version marker, as the settings are:
    the shape is the version.
    A release's key stands apart rather than inside the one object because `sanitizeEdits` keeps only two-letter game keys and writes back what it kept, so a tab still running a viewer from before releases would erase a release's edits on its next write.
- In [js/model/extra.js](../public/js/model/extra.js), which derives the `extra` bucket again for an edited object, key presence is semantic downstream (`destOf` forks on `view1_cam != null`), so a branch leaves a key out rather than zeroing it.
- **Edit mode** (`state.edit`) is a transient mode like the ruler: not a Display toggle, not a Setting ([docs/viewer-boot.md](viewer-boot.md)'s taxonomy), not in the hash, not in `SHOW_KEYS`.
  `#editBtn` (`aria-pressed`, the mode owning no region;
  `.chrome`) or `e` enters it;
  it refuses under `body.embed` and while the world graph is up (whose `MAP_KEYS` swallow `e`), leaves when the graph opens, and shares the click with the measuring tools by a mutual exclusion that runs both ways:
  `syncShow` leaves the mode when a tool arms, and the sidebar disarms the tools on `edit-changed`, the mode's own notification (`graph-changed`'s shape), which is also what takes the drawer off the map on narrow.
  The panel imports no module that imports it: `setEditMode` and `selectObject` are reached from above, and what the mode asks of the surfaces it shares the map with rides the event.
  - The `editObjects` setting's row is also where the device's edits are counted and forgotten, `#editsHeld` shown only while the device holds some;
    a `.st-row` is `display: flex`, so its `hidden` needs the `[hidden]` rule.
  - **Edited state is marked wherever it shows**, exports included, so that nothing showing edited data can pass for the game's own:
    the marker's outline;
    one line naming the changed fields in the tooltip, the screen-list row and the search hit (`editedFields`);
    `.edited` and `EDITED_NOTE` on the path button, the chip's tag and the place panel's line with its revert;
    the a11y sentence's clause (`placeSummary`);
    and every export name — `-edited` after the kind on the two PNGs and the JSON, and after `-demos` on the graph's SVG and PNG, whose title and node marks say it too, the flag read off the built nodes like `demo`.
    A copied object link names the pristine origin and its toast says the link opens on the shipped object.
  - `#editPanel` ([js/panels/editpanel.js](../public/js/panels/editpanel.js)) shows every archived field (never `visibleFields`, `HIDE_WHEN_ZERO` or the picker: an editor shows the archive).
  - A drag of the selection ([js/chrome/interaction.js](../public/js/chrome/interaction.js)) holds the grab point in world units off the rect's corner, so a pointer crossing the fold between two packed screens carries the object across the slack the way `wX` reads it and the spaced pitch needs no case of its own.
  - What is put on the path, by an add, a duplicate or a restore, has its category turned back on where `markerShown` hides it (`reveal`, the one helper each goes through:
    a `reveal-category` window event [js/chrome/sidebar.js](../public/js/chrome/sidebar.js) answers by ticking the filter's checkbox, since two of the categories a builder reaches for first ship off and the object would otherwise vanish on the first deselect).
  - **The trail is a trail of the store, never of the map.**
    A step is what a hand did to a path's deltas through the funnels, and the trail holds the path's store entry as it stood before each one, cloned because the funnels write into the live entry;
    it is kept per place (`game/lv/pa`) and for the session only, while the edits themselves persist.
    `undoEdit` / `redoEdit` put the held entry back into the store and swap, the way a revert does, so every surface follows through the swap that exists and nothing downstream knows a trail is there;
    a later slice's edit is undoable the moment its funnel records a step.
