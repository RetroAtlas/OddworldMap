# Viewer: panels, search, dialogs and accessibility

The drawer and what opens beside the map:
the where-am-I region and chip, search with its scope bar, its clear button, place search and sound search, the release mark's words, what a sign says, the screen list, the type picker, the numbers panel, tooltips, dialogs, a type card's Sounds, the library of a game's sounds, About and What's New.

- The collapsed drawer is `inert` (`syncMenu` sets it beside the menu-button state), so the controls it slides off-screen leave the tab order with it.
  Focus cannot enter an inert subtree at all:
  a close hands the focus to the menu button once the dispatch is through where the drawer still holds it, or where the last input was a key and the focus is on the body, dropped there by a panel rebuilding its controls on the same event, a tap leaving a focus outside the drawer where it put it, and `/` has to open the drawer before focusing search rather than after.
  A panel that wants the drawer open or closed asks through the `menu-toggle` window event, `detail.open` saying which, and `interaction.js`, the hub that opens the panels, answers it with `toggleMenu`, so no panel imports it.
- `#a11yStatus` ([js/chrome/a11y.js](../public/js/chrome/a11y.js)) is the one region that says where the map stands, its sentence built by [js/data/placesummary.js](../public/js/data/placesummary.js):
  a `.sr-only` `role="status"` div parented on `<body>`, written on a real path change with the game, the level's full name, the path and its curated or in-game name, how many objects the path holds, and that it carries a note where it does — the accent dot on the chip says that last one to everybody else.
  `#cv` takes the same sentence into its `aria-label` under `role="img"`, so the graphic is named with what was last announced rather than with a second wording free to drift from it;
  a name is not a live region, so it can be rewritten as often as it likes without a word being spoken for it.
  - Being a `<body>` child that nothing hides is the whole of its reliability.
    `display: none`, `visibility: hidden` and an ancestor the drawer has taken the screen from all remove an element from the accessibility tree, and a region outside that tree announces nothing at all — a failure with no visible symptom.
  - It settles before it speaks.
    `selection-changed` fires once per autorepeat of a held `[` or `]`, so a region written on every one of them would talk through a whole browse and name places nobody chose.
    Identity alone does not answer it, each being a real change of path.
  - The toasts and the route bar's `role="status"` answer for an action just taken; this one answers for where you are, and it is the only region that does — which is why `#placePanel` gives up being one.
  - Deliberately not `.chrome`: an embed is this map inside someone else's page, where the canvas's own name is the only orientation on offer.
- `#placePanel` ([js/panels/place.js](../public/js/panels/place.js)) is disclosed rather than announced:
  `#placeBtn`'s `aria-expanded`/`aria-controls` pair is the route in, and opening it moves focus onto the panel — `tabindex="-1"` and a `role="group"` with a name of its own — so a reader reaches the section, the nickname, the flags and the note that the announced sentence leaves out.
  Focus lands on the panel rather than on the chip because the chip's own label is rewritten on every selection change, and an accessible name that changes under the focus *is* announced:
  parking there would double every step.
  - A re-selection of the path it already describes skips the fill, because the pushed hash rewrite re-fires `selection-changed` on the same path constantly, and a rebuild would throw away the reader's scroll position.
  - Chip and panel are hidden outright under an open drawer on narrow, since the drawer names the place in its own buttons — which means an open panel can be covered rather than closed, and that the focus move has to ask whether the panel is really rendered before making it.
  - Check chip geometry on the longest label either game has, AE BA P4 (`[Demo] Block 3 Slig Bunks: Crawling Sligs`) at 390px and narrower:
    a representative path is short enough to hide a width regression, and the chip sits above the corner buttons in paint order, so an overlap makes them unclickable rather than merely untidy.
- The scope bar above the results is rebuilt on every selection change, since two of its four buttons are named for the level and the path in hand, and a rebuild would drop the focus a keyboard user left on one:
  `updateScopeBar` notes which button holds it and focuses the one rebuilt in its place, so `]` from the bar keeps the keyboard's place at every width, and on a phone the drawer's close then finds the sidebar still holding the focus.
- The search box's × (`#searchClear`, in [js/panels/search.js](../public/js/panels/search.js)) is a clear button of the map's own, shown for as long as the box holds text and next in the tab order after the box:
  the browser's own cancel button shows only while the box is focused or hovered in Chromium, never in Firefox, and no keyboard reaches it, so the stylesheet hides it.
  A click clears and gives the focus back to the box; Escape clears and blurs it.
  The cross is `CLOSE_SVG`, the menu button's, rather than a font's ×:
  a glyph's ink sits where the font's metrics put it, a pixel low in a 2x WebKit screen and half a pixel low in Chromium, and no nudge centres it on every engine and density.
- [js/data/placesearch.js](../public/js/data/placesearch.js) indexes the map's own places — a level, one path inside it, or one screen of a path — for the search box's Places group;
  it is not [js/panels/place.js](../public/js/panels/place.js), which is the where-am-I chip.
  - A candidate carries two indexes because one blob cannot serve both halves:
    the *names* (level name, curated or in-game path name, nickname, section) are matched by substring the way an object's fields are, while the `LV Pn` code is held as whole tokens (`["r2", "p1"]`) and answers a term only in full.
    Blobbed together, the `2` in `zulag 2` is answered by the `R2` every Rupture Farms Return path sits in, and the four the game does call Zulag 2 arrive buried in all eighteen.
  - A screen candidate (`R2 P1 C3`) carries its path's blob plus the tokens naming its camera (`c3`, `c03`, its cam name from the C on), but is listed only when a query term matches one of those camera tokens — its blob is its path's, so a bare name query would otherwise drag every matching path's whole screen list in.
    Clicking one centers that camera.
  - A camera name is typed a letter at a time, so its beginnings are tokens too (`beginnings`):
    a path holds those of the part its screens' names share, from the first letter past the level's code (`r2p`, `r2p0`, `r2p01`), and a screen those of its own name from the C on (`r2p01c`, `r2p01c0`, `r2p01c03`), among its camera tokens.
    A term typed toward a name answers with the paths while it is short of the C and with the screens from it, so with no more rows than a level has paths or a path has screens, 28 and 37 at most over both games, where a screen answering any beginning of its name would list 235 at `brp`;
    a term that stops within the level's code is no beginning, and answers as the code does, whole or not at all.
    A path's screens are indexed by number, the order their names run in, where the data holds them by grid cell.
  - `matchPlaces` labels a row with its code, or with the camera name, a path's being the part its screens share, where a term answered that the code does not hold: a beginning of the name, or a `c03`.
    The row marks the term there, which the code gives it nowhere to do.
  - A path indexes its level's name, so a level name finds what is inside it — but `rankPlace` leaves that name out, which is what puts `Monsaic Lines` above the five paths it just pulled in.
  - The group is counted and capped apart from the objects, taking neither `HIT_CAP` nor a `GROUP_MAX` slot ([js/panels/search.js](../public/js/panels/search.js)) from them, and the summary's hit count stays an object count — which is why it has to say "no object hits" when places are the only thing on screen.
    Its demo-hidden tally is the one number that counts both, since a place the setting keeps off the map goes missing the way an object does.
  - Scope applies as it does to objects, except that `path` scope drops the group: the only place in scope is the one you are standing on.
- Search's **Sounds** group (`soundRow` in [js/panels/search.js](../public/js/panels/search.js)) lists under the objects' groups and their summary what `soundHits` ([js/data/soundsearch.js](../public/js/data/soundsearch.js)) answers, the matcher the library's filter uses, of both games in `all` scope and of the game in hand in the others, those answering the query best first and of those the game in hand's;
  it is counted and capped as Places is, so the summary says "no object hits" where places or sounds are all a query finds or the catalogue is still coming, which a line in the group's place says (`LOADING`) until search runs again as it lands, or says did not load (`unlisted("search")`), the next query asking for it again;
  the summary closes the objects' groups and stands over the sounds whether or not any object answers, and where places or objects stand over the group a first line says how many sounds stand below and puts the keyboard on the first.
  The group holds one line (`.sh-why`, a status region) for whatever keeps its sounds from playing, offline (`UNPLAYED.unheld`), the game's index failing (`unlisted("search")`) or a press failing, said once rather than row by row.
  A hit's row is the `.hit` the arrows and Enter walk, after the places' and the objects', Enter's own default cancelled so that it presses nothing in the dialog it opens, and beside it the sound's press (`soundPress` in [js/panels/soundlist.js](../public/js/panels/soundlist.js)):
  search names it as its rows are drawn (`renameSounds`), again as more are brought, as the place moves and as the connection comes back:
  it asks for the game's index alone, to name itself, by its `aria-label` and its title, for the level the sound plays as in from where its game stands, and resolves the sound from where the game stands again as it is pressed, the file of that one bank asked for then, the page's sound woken in the press ahead of that wait (`ready`) and the sound in the list's hand through it (`wait` of `pressList`), so that it shows pressed at once, a second press lets it go and a press of another takes its place with no stop sent between the two;
  its ▶ is a glyph alone, the card's toggle under the card's key, marked with every button of that key, and a sound no level's sounds hold has its note in its place.
  There is none on a release, in a browser with no sound or for a game whose dataset is still coming, which search lists again as it lands, and a press that no row is the press of once they are named is let go of (`hushStray`):
  its row left out by Escape or a query typed on, come back with nothing to play, or named for another level's sound as the place moved.
  A hit opens the card of a type the game in hand places with `typecard-open`'s `sound`, which opens the card's Sounds for that showing alone, through the card's rebuilds until the visitor toggles the fold, keeping nothing of it, and puts the keyboard on the sound's button as its list first fills, on the fold's summary until then;
  any other hit opens its game's library at its maker with `soundlibrary-open`'s `sound`, the keyboard put on the sound the same way;
  a hit of a game whose dataset is still coming says on the group's line that it waits, asks for the dataset and opens once it lands, or says the game did not load.
  Each hand the keyboard back on closing to the hit, or where search ran again behind them to the hit that now stands for it by its `data-opens` mark (`refocus` in [js/ui/dialog.js](../public/js/ui/dialog.js)), or to the search box where search lists it no more.
- The release mark's words follow the edited mark's wherever it prints:
  `releaseNote` (`Europe: zone_number 31 → 29, moved`, `Europe: added`) in the tooltip, the screen list row and a search hit (`.released`, in `--release-rgb`;
  in the hit it is a span of its own inside the dim extras span, as the screen list nests its notes, so the extras' colour never covers it), and `pathReleased` behind the path button's underline, the chip's tag (`#placeRelease`, the release's code) and the place panel's line, each shown only while `show.release` is on and answering `show-changed`, which the sidebar dispatches for every Display toggle.
  The spoken place sentence (`placeSummary`) names the release and says when it changes the path whatever the toggle says, being no mark but the place's own description.
- [js/model/messages.js](../public/js/model/messages.js) resolves what a sign in the world actually says:
  `objectMessages` is the one place that knows how each type picks from its table, so the hover tooltip, the screen list and search can never disagree about a board's words.
  - It reads the dataset in hand and its path:
    a release's own tables stand over the game's (`tablesOf`, memoized per dataset), and the entries a path's own overlay says otherwise over those (`path.release.messages`).
    Its words read through the release's code page, ASCII below 0x80 and IBM 437's high half for the European editions, the base's text being ASCII alone.
    A table the overlay's `chars` names reads through it instead:
    an LCD message through the glyphs its font draws for it (`glyphRun`, the LCD port's own walk, so the reading can never part from the drawing), where the release's code page is its own, and a hint fly's through the letters it spells, which a release names wherever its flies spell past Z.
    Search caches a sign's words per dataset, since an object a release leaves alone stands in both.
    `hintWords` reads a hint fly's message off the same tables as what its flies spell:
    its words, each letter the dots the alphabet in hand holds for its code, in the order the flies take them, and a letter of no dots where the alphabet holds none.
    A release that names its hint flies' letters (`chars.hintfly`) spells in the alphabet its own overlay carries or not at all, so an overlay from before its alphabet was read leaves its swarms at rest rather than spelling another alphabet's letters.
    `hintSpelling` gives the numbers those words are laid out and held by, as far as a release carries its own.
  - It answers `[]` only for a board whose ids are all blank, which is the claim the surfaces render as "runs dark":
    20 of Oddysee's 45 boards, every one a Rupture Farms Return copy of a board its first visit taught with, where silence alone would read as the map not knowing.
    Everything else that cannot answer is `null`, a type that reads no table and a sidecar that never arrived alike, since `loadJson` yields `null` for a file that failed and a map that has not read the table must not assert the board is dark.
  - A line carries a note only where something else contests it.
    For the two states of an `LCD` that means a switch that can actually flip:
    the engine hardwires ids 0 and 1 to never and always, so 26 shipped boards no switch can flip would otherwise name a switch state, pinned in `tests/unit/messages.test.js`.
    A live switch keeps its note even when only one state resolves text, that being exactly what decides whether the line appears at all.
  - The tooltip caps at three lines and the screen list carries the whole rotation, a board reaching fifteen messages; search blobs them all, so a remembered slogan finds the board.
    Button codes reach search as the words the reader sees, the same rule the raw-values setting follows.
  - A board in a category turned off cannot be hovered; the screen list and search answer either way.
- `#camPanel` ([js/panels/campanel.js](../public/js/panels/campanel.js)) answers a coordinate rather than a selection, so it takes one from a click or from `l`.
  The pointer aims;
  the keyboard has only the view's centre, and a path's grid is mostly empty — the centre sits over no camera at all on 100 of the 191 shipped paths — so `nearestCam` gives it the closest screen instead of refusing on a coin flip.
  A click carrying no object keeps its own rule, dismissing on the void;
  one landing on a marker opens the screen the marker belongs to — not necessarily the screen clicked — and falls back to the clicked screen when that cell holds no camera.
  - Opening it from the keyboard moves focus onto it:
    `tabindex="-1"` and a `role="group"` named by its own title through `aria-labelledby`, so the camera and the object count are heard before the rows and are not written a second time.
    The container and not the first row, which would skip both and has nothing to land on at all when a screen holds nothing.
  - Closing hands focus back to whatever `l` was pressed from, which has to be read *before* the hide:
    hiding a subtree holding `document.activeElement` drops focus to `<body>`, and the next Tab then restarts at the top of the page.
    Only a keyboard open records an opener, so closing a panel a click opened moves nothing.
  - On narrow the panel is a bottom sheet at `--z-map-overlay`, under both the scrim and the drawer, so `l` closes the drawer first — the same reason `#numbersBtn` does.
  - While edit mode is on it lists the screen's removed objects too (`removedObjects` in [js/data/edits.js](../public/js/data/edits.js), bucketed into their categories beside the standing rows, the title counting them apart), each tagged `removed on this device` with a `Restore <name>` tool;
    the rows come and go with the mode through `edit-changed`, and a row's own click selects the ghost as a standing row's selects its object.
- `#editPanel` has a second view, the **type picker** ([docs/viewer-editing.md](viewer-editing.md)):
  the same box in the same corner, a filter input over the game's types and a `.rowbtn` per type with the category swatch and `typeSummary`'s sentence, opened by `n`, the sidebar's `Add an object…` button or the panel footer's link, and closed by Escape, a selection or a click on empty map.
- `#numbersPanel` ([js/panels/numbers.js](../public/js/panels/numbers.js), counting in [js/data/census.js](../public/js/data/census.js)) counts picked object types at four tiers at once;
  the screen tier is the cell under the *view center*, so it listens for `view-changed` — dispatched from `scheduleHash`'s debounced timer, the one funnel every pan, zoom and selection settles through — rather than for any pointer event.
  - A screen's objects bucket by the world cell their top-left corner falls in (`tlvCell`, the same cell rule destination resolution uses — the screen list's inventory rule), so the surfaces agree on what a screen holds and the bucketing cannot move with the pitch;
    counts ignore the category display filters the way search does, and follow the demo setting, tallying what hidden paths hold as a footnote.
  - The screen list keeps bottom-left and this panel bottom-right, so a desktop holds both;
    on narrow both become bottom sheets, so a `float-opened` event lets whichever opens close the other — narrow only, by design.
- `#anchorTip` ([js/ui/anchortip.js](../public/js/ui/anchortip.js)) explains any element carrying a `data-tip` attribute.
  The attribute is the entire interface — there is no registration call and none is wanted; a class like `.gloss` is only the visual cue, so a new consumer writes an attribute and no JS.
  - It is the sidebar's one tooltip:
    an `.actbtn` writes a `data-tip` and never a `title`, pinned in `tests/unit/markup.test.js` with the shape — each line capitalized and punctuated, the first line opening with what the control does or naming the gesture it wants (the ruler and route rows ask for one), and state-neutral, so a toggle's tip reads the same with its mode already up:
    `#graphBtn` keeps a noun phrase because a press-describing tip would lie while the diagram is up.
    A `title` remains where its words repeat the element's own `aria-label`, on the icon buttons and the minimap;
    and, still explaining rather than naming, on the place chip, the route bar's two link buttons and the world graph's two saves.
  - `syncMenu` hides an open tip when the drawer closes, the pointer's half of what `toggleMenu`'s hand-off does for the keyboard.
    A mouse needs no such call, `pointerout` firing when an element leaves from under the cursor;
    the tap is what does, being the one gesture that shows a tip and then activates what it sits on, so on narrow a sidebar button can take its own anchor off-screen.
  - It stands above an open dialog, whose lists carry anchors too, and goes as one closes:
    `closeDialog` says `dialog-closed`, since a dialog's trap keeps its Escape from the tip's own listener and a step back moves no pointer.
  - Because an attribute carries a string and nothing else, the line break is the content model: the first line is the summary, the rest a dimmer `.detail` block.
  - It is a `<body>` child and `position: fixed` because the surfaces that host one scroll (`#sidebar`, `#camPanelBody`) and would clip a tooltip parented inside them;
    that is the whole difference from `#tip`, which is absolute inside `#main` and clamps against the canvas.
    `pointer-events: none` is what stops it costing a click on the chrome it crosses.
  - Nothing here calls `preventDefault`: the tap must still reach whatever the anchor sits inside, so one tap both explains a field and ticks it.
  - `data-tip` is a pointer affordance and reaches no assistive tech, so a control whose tip carries a cost writes the same words into an `.sr-only` span it names through `aria-describedby`, as the JSON export button does for its mask warning;
    a tip that only explains stays an attribute.
  - `pointerover`/`pointerout` are filtered to `pointerType === "mouse"`: a touch fires both around its own tap, so an unfiltered pair would show the tooltip and hide it again inside one gesture.
  - Leaving is asked of the anchor (`anchor.contains(relatedTarget)`) rather than re-resolved from the attribute, so an anchor with element children doesn't flicker as the pointer crosses between them.
  - Check the placement against the bottom edge, where it flips above the anchor, and at 320px, where the width clamp engages.
- [js/ui/dialog.js](../public/js/ui/dialog.js) holds what every dialog shares:
  `trapDialogKeys` keeps the keyboard inside the open one, and `openDialog`/`closeDialog` toggle its `.open` class while an open dialog stands on a history entry of its own, so the back button closes it exactly as Escape does — going back is a phone's usual way out, and the press would otherwise leave the site, which on a first visit means leaving it with nothing to come back from.
  - The entry carries the URL it was pushed on, so the traversal that closes the dialog fires no `hashchange` and moves nothing on the map.
    The pending view write is flushed first (the `dialog-opened` event, which [js/navigation/navigate.js](../public/js/navigation/navigate.js) answers), or a pan settling onto that entry afterwards would make the same press undo the pan as well.
  - A close by any other route spends the entry with `history.back()`, so the visitor's next press is theirs again — and only while the pushed state marker says it is still the entry on top.
    The back press's own close is the one that must spend nothing, which is why the handler drops the entry before closing.
  - One entry and one close serve every dialog, two never being open together, and nothing is wired at import: the module has to stay importable in bare Node.
    `trapDialogKeys` gives Escape in a filled search box to the box, which it clears, closing nothing, as a search box does; Escape anywhere else closes.
    `swapDialog` puts one dialog in the place of the one open, on the same entry, handing it the close a back press is to run, so a dialog opened from another's link closes at one press of back with the view unmoved, as the library does from Settings.
  - Never in an embed, whose entries land in the host page's back stack, where a dialog of ours has no business.
- The type card's **Sounds** ([js/panels/typecard.js](../public/js/panels/typecard.js), its list [js/panels/soundlist.js](../public/js/panels/soundlist.js)) is a `.fold` under the counts, there only for a type the sound catalogue holds sounds of in the game in hand, its own or those of a maker that stands where its records do, which the list holds after its own, at once where the catalogue is in and as it lands where it is not ([viewer-boot.md](viewer-boot.md)), whose summary counts them off the catalogue alone (`soundsSummary` over `cardsOf`), or on a release says none plays there, so a closed fold asks for nothing;
  open, it asks for the game's index through `loadSounds` and for the file of each bank it voices a sound in, or offers another recording of one from, through `loadBank`, whose promises the live map shares, and builds its list once they land, at once where a list from the same place has by the index that is still the game's (`soundsHeld`), so a press asks for bodies alone;
  a list kept by an index asked for again since, as after a deploy under a page left open, is built again by the new one, and the lists kept by an old index are let go as one lands by the new.
  At its foot a link opens the game's library in the card's place (`soundlibrary-open`, below), at the type's own fold or, where the type has no sounds of its own, at the first maker standing where its records do (`libraryAt`), handing over the card's opener for the library's close to return to and the record the card was opened from;
  following it lets go of what the list has sounding, and on a release the link is hidden.
  A card opened from a record, a screen list's row or the edit panel's type naming it in `typecard-open`'s `record`, voices a sound that takes a pitch of a record's field in that record's voice and its list says so, as the library voices the fold of the maker a card's link opens it at, the list's keeping keyed by what the record holds of those fields as well as by its place;
  one opened from none, the Fields picker or search, voices it at the default the catalogue states ([viewer-sound.md](viewer-sound.md)).
  It renders what `cardList` says ([viewer-sound.md](viewer-sound.md)) and computes none of it, a sound with no request as its label and notes with no button, so `tests/unit/cardlist.test.js` holds the words and a browser test the rendering of them.
  - It is the page's one fold kept across visits, one state for every card (`owm:folds`, [viewer-boot.md](viewer-boot.md)), kept on its `toggle`, which fires for the open a render seeds too and writes the same value back;
    closing it lets go of whatever its list has sounding.
  - `summary` is in `trapDialogKeys`' tab set, as `a[href]` is for About, or no keyboard could open the fold.
    The buttons of a closed fold have no `offsetParent`, so they drop out of the set.
    Its marker is no part of its name.
  - A sound's button is a toggle, `aria-pressed` with ▶ turning ■ in an `aria-hidden` glyph of a width of its own, named by its label and, after a dot, the level it is voiced as in where it names one, a button for another level's take, dim and unboxed after the row's `also in` and showing its level alone, named by the sound's label and its own words through `aria-label` (`While it circles, also in Monsaic Lines`), which hold what it shows, keyed by `data-sound`, in a `role="group"` labelled by its group's heading.
    Its notes, and a silence its group shares said once under the heading, are its `aria-describedby`, so a reader hears them with it, and a button with none is described by an empty element, so that its `title` is a hover's alone.
    A sound that plays shows each of its notes as a mark, an `aria-hidden` `.sl-mark` carrying the note as its `data-tip`, in the `.sl-marked` span that keeps the marks on their button's line, a label wrapping before a mark leaves it, each with a finger's reach around it;
    the element the button is described by stays in the row with the notes in words, hidden (`.sl-said`) but while its button holds the keyboard (`:has(.sl-play:focus-visible)`), a tip being a pointer's alone.
    A note with no button to stand after, of a sound no level's sounds hold or of a file that did not come, stays words.
    The game's words for its effects are its `title`, without the place a shared word is told apart by and none for a row the game leaves unnamed;
    a toast stands under the modal's scrim, so why a press plays nothing is visible text in the list.
  - The list cannot reach the player, `panels/` importing no `chrome/`, so a press is a cancelable `sound-preview` window event carrying the request resolved in full, its id, the index, the bank's file and the calls, which the player acknowledges by preventing its default, and the player answers with `preview-state`;
    what each side makes of them is `pressList` and `pressPlayer` ([viewer-sound.md](viewer-sound.md)).
    A second press of the sound in hand sends a stop, as closing the card or its Sounds does.
    A button is marked as it is pressed and unmarked as its sound ends, fails, is stopped or is cut by a hidden tab, and a request superseded or stopped leaves no mark.
    Why a press plays nothing goes in the `role="status"` line of the list that made it, the place region speaking only of where the map stands;
    the line says the sounds are loading until the list fills and then stands empty but where the list can play nothing at all, on a release, in a browser with no sound or with its index failed, which it says at once;
    where its game's index or a bank's file came of a format other than the page's, every line that would say a file did not load says that the map has been updated and to reload the page.
    A bank's file that does not come leaves its sounds listed, each with a note that it did not load, and a press of one wakes the page's sound (`ready`), asks for the file again and plays it once in.
    Offline, a list that could not list says its sounds are not on this device yet and a press of a sound not on it says it plays once back online, each adding, where "Keep the map on this device" is off, that the setting keeps the sounds played (`KEEP`);
    back online, each list that could not list for want of a connection is asked for again where it still stands, a list let go of once it has left the page, and a press's offline line is cleared.
    A list whose game's index did not load names what to open again to try again, the card or the library's list (`unlisted`).
  - A `games-changed` rebuild puts the keyboard back on the sound it was on, by `data-sound`, or on the fold's summary, before the search button, and each button stands marked as the request in hand has it.
- The **library** of a game's sounds (`#soundLibrary`, [js/panels/soundlibrary.js](../public/js/panels/soundlibrary.js)) is a dialog any surface opens with a `soundlibrary-open` window event naming the game, a maker to open at and the dialog it stands in the place of, which Settings' link (`#sLibrary`) and a card's name, so the library takes the entry of the dialog it replaces and its close puts the keyboard back where that dialog's would.
  It lists the game's makers in the order `libraryOf` gives ([viewer-sound.md](viewer-sound.md)), each a `.soundfold` its summary words by `makerSummary`, and builds a fold's list as it first opens, a card's list of that maker alone, voiced from the place in view where the game is the one in hand and from none where it is not;
  Abe's fold opens with the library, beside the maker's it is opened at, which stands at the top of the list and is put there again as each list above it fills, until the visitor scrolls the list.
  An open fold's summary sticks at the body's edge, above its top padding, and the body's `scroll-padding-top`, the summary's height, scrolls a sound the keyboard moves to clear of it.
  A fold closing lets go of whatever its list has sounding (`hushIn`), and the library closing of all of it.
  Its filter (`#soundLibraryFilter`), focused as it opens but on a narrow screen, where the close button is, keeps the sounds `matchSounds` ([js/data/soundsearch.js](../public/js/data/soundsearch.js)) matches by search's grammar over each one's label, group, maker's name and type and the game's words for its effects, double quotes taken out and apostrophes made straight in the query and the text alike, so speech typed in either quotes and a word a phone types with a curly apostrophe match:
  a maker it keeps none of is hidden, with a heading all of whose makers are, one it keeps some of opens with its other rows hidden as its list fills, by the `data-entry` each row carries beside its key, and its summary counts what it keeps, a press it hides let go of;
  `UNMATCHED` says where it keeps none, and an empty filter puts each fold back as it stood when the filter began.
  On a release and in a browser with no sound it says so once where the folds would stand, and a `games-changed` rebuild keeps the folds that stand open and puts the keyboard back on its sound or fold.
- `#about` ([js/panels/about.js](../public/js/panels/about.js)) is on the `.overlay`/`.dialog` + `trapDialogKeys` pattern, and the first to hold links, which is why the trap's tab set counts `a[href]`:
  the others hold only controls, so widening it changed nothing for them.
  - Its prose is static markup rather than built by the module, so the notice is in the page source with scripting off, and it is deliberately not `.chrome`, so it survives an embed.
  - The RetroAtlas line says *part of*, never *powered by*: the two sites share an identity and no code, so wording that implies a common engine would claim something untrue.
  - It states no licence, and that is a decision rather than an omission:
    the repo holds code written here, one vendored file under another author's copyright, and artwork and sound this project cannot license at all, so a single line of terms in the app would claim all three.
  - What keeps two dialogs from ever being open together is not a stacking tier — the sidebar's `z-index` exists only inside the narrow media query — but that an open overlay covers every other opener and `trapDialogKeys` swallows keydown in the capture phase, which is why `?` does nothing behind one.
- `#whatsnewFilter` ([js/panels/whatsnew.js](../public/js/panels/whatsnew.js)) builds the What's New tag row from the tags `changelog.json` actually carries rather than from a list in the code, so a new tag needs no JavaScript.
  - Give it a colour rule or it takes the dim default, and add one word to `tests/unit/changelog.test.js`'s tag set, which is the only thing standing between a typo'd tag and a phantom chip nothing catches.
  - The chip's *fill* is what says on or off, because the text colour belongs to the tag.
    Do not reach for opacity: `fixed` is already dim, so fading it says nothing.
  - `flagship` is an entry's second axis rather than a fourth kind:
    a `"flagship": true` beside the kind it keeps, a chip appended after the sorted kinds so it lands where a sorted fourth tag could not, and a badge beside that kind on the entry (`labelsOf`, the one place in the module that names it).
  - A flagship answers to **its own chip alone**, which is what lets the three kinds switch off and leave the flagships by themselves.
    It cannot also answer to its kind's chip:
    every flagship is new, so an entry surviving on either label would leave the flagship chip inert, and one needing both would make the kinds' chips hide what the flagship chip is there to isolate.
  - `tiny` is the same axis pointing the other way:
    a second badge beside the kind, reached by the same `labelsOf`, and the one label in the row with no colour rule of its own — the dim fallback is precisely what a mark meaning *minor* wants to say, where flagship needed a foil.
    It earns no chip, and above all no default-off one:
    the button's dot is the newest entry's date, so a hidden newest entry would summon a reader to a panel where nothing had changed, and the near-daily rhythm of small refinements is itself what says the map is tended.
    Saying small is the whole of it: the entry keeps its date, its place and its prose.
    The two marks are mutually exclusive, test-enforced.
  - One `--foil` token, because the badge, its chip and the entry's rail have to agree on it.
    The chip takes it as a *fill* where the badge takes it as clipped text: `background-clip: text` would clip the chip's own fill away, and the fill is the on/off signal.
    Naming the on state (`[aria-pressed="true"]`) outranks the off rule from anywhere in the sheet, so off needs no flagship case at all.
    In the reduced-motion list the foil stays and only the sweep and the sheen go — the gradient is colour, the travel is motion.
