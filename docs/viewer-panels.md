# Viewer: panels, search, dialogs and accessibility

The drawer and what opens beside the map:
the where-am-I region and chip, search's clear button and place search, the release mark's words, what a sign says, the screen list, the numbers panel, tooltips, dialogs, a type card's Sounds, About and What's New.

- The collapsed drawer is `inert` (`syncMenu` sets it beside the menu-button state), so the controls it slides off-screen leave the tab order with it.
  Focus cannot enter an inert subtree at all: `/` has to open the drawer before focusing search rather than after.
  A panel that wants the drawer open or closed asks through the `menu-toggle` window event, `detail.open` saying which, and `interaction.js`, the hub that opens the panels, answers it with `toggleMenu`, so no panel imports it.
- `#a11yStatus` ([js/chrome/a11y.js](../public/js/chrome/a11y.js)) is the one region that says where the map stands, its sentence built by [js/data/placesummary.js](../public/js/data/placesummary.js):
  a `.sr-only` `role="status"` div parented on `<body>`, written on a real path change.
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
  - Chip and panel are hidden outright under an open drawer on narrow, since the drawer names the place in its own buttons — which means an open panel can be covered rather than closed, and that the focus move has to ask whether the panel is really rendered before making it.
  - Check chip geometry on the longest label either game has, AE BA P4 (`[Demo] Block 3 Slig Bunks: Crawling Sligs`) at 390px and narrower:
    a representative path is short enough to hide a width regression, and the chip sits above the corner buttons in paint order, so an overlap makes them unclickable rather than merely untidy.
- The search box's × (`#searchClear`, in [js/panels/search.js](../public/js/panels/search.js)) is a clear button of the map's own, shown for as long as the box holds text and next in the tab order after the box:
  the browser's own cancel button shows only while the box is focused or hovered in Chromium, never in Firefox, and no keyboard reaches it, so the stylesheet hides it.
  A click clears and gives the focus back to the box; Escape clears and blurs it.
  The cross is `CLOSE_SVG`, the menu button's, rather than a font's ×:
  a glyph's ink sits where the font's metrics put it, a pixel low in a 2x WebKit screen and half a pixel low in Chromium, and no nudge centres it on every engine and density.
- [js/data/placesearch.js](../public/js/data/placesearch.js) indexes the map's own places — a level, one path inside it, or one screen of a path — for the search box's Places group;
  it is not [js/panels/place.js](../public/js/panels/place.js), which is the where-am-I chip.
- The release mark's words follow the edited mark's wherever it prints:
  `releaseNote` (`Europe: zone_number 31 → 29, moved`, `Europe: added`) in the tooltip, the screen list row and a search hit (`.released`, in `--release-rgb`;
  in the hit it is a span of its own inside the dim extras span, as the screen list nests its notes, so the extras' colour never covers it), and `pathReleased` behind the path button's underline, the chip's tag (`#placeRelease`, the release's code) and the place panel's line, each shown only while `show.release` is on and answering `show-changed`, which the sidebar dispatches for every Display toggle.
  The spoken place sentence (`placeSummary`) names the release and says when it changes the path whatever the toggle says, being no mark but the place's own description.
- [js/model/messages.js](../public/js/model/messages.js) resolves what a sign in the world actually says:
  `objectMessages` is the one place that knows how each type picks from its table, so the hover tooltip, the screen list and search can never disagree about a board's words.
  - A line carries a note only where something else contests it.
    A live switch keeps its note even when only one state resolves text, that being exactly what decides whether the line appears at all.
  - The tooltip caps at three lines and the screen list carries the whole rotation, a board reaching fifteen messages; search blobs them all, so a remembered slogan finds the board.
    Button codes reach search as the words the reader sees, the same rule the raw-values setting follows.
  - A board in a category turned off cannot be hovered; the screen list and search answer either way.
- `#camPanel` ([js/panels/campanel.js](../public/js/panels/campanel.js)) answers a coordinate rather than a selection, so it takes one from a click or from `l`.
  The pointer aims; the keyboard has only the view's centre, and a path's grid is mostly empty, so `nearestCam` gives it the closest screen instead of refusing on a coin flip.
  - Opening it from the keyboard moves focus onto it:
    `tabindex="-1"` and a `role="group"` named by its own title through `aria-labelledby`, so the camera and the object count are heard before the rows and are not written a second time.
    The container and not the first row, which would skip both and has nothing to land on at all when a screen holds nothing.
- `#numbersPanel` ([js/panels/numbers.js](../public/js/panels/numbers.js), counting in [js/data/census.js](../public/js/data/census.js)) counts picked object types at four tiers at once;
  the screen tier is the cell under the *view center*, so it listens for `view-changed` — dispatched from `scheduleHash`'s debounced timer, the one funnel every pan, zoom and selection settles through — rather than for any pointer event.
  - The screen list keeps bottom-left and this panel bottom-right, so a desktop holds both;
    on narrow both become bottom sheets, so a `float-opened` event lets whichever opens close the other — narrow only, by design.
- `#anchorTip` ([js/ui/anchortip.js](../public/js/ui/anchortip.js)) explains any element carrying a `data-tip` attribute.
  The attribute is the entire interface — there is no registration call and none is wanted; a class like `.gloss` is only the visual cue, so a new consumer writes an attribute and no JS.
  - It is the sidebar's one tooltip:
    an `.actbtn` writes a `data-tip` and never a `title`, pinned in `tests/unit/markup.test.js` with the shape — each line capitalized and punctuated, the first line opening with what the control does or naming the gesture it wants (the ruler and route rows ask for one), and state-neutral, so a toggle's tip reads the same with its mode already up:
    `#graphBtn` keeps a noun phrase because a press-describing tip would lie while the diagram is up.
    A `title` remains where its words repeat the element's own `aria-label`, on the icon buttons and the minimap;
    and, still explaining rather than naming, on the place chip, the route bar's two link buttons and the world graph's two saves.
  - It stands above an open dialog, whose lists carry anchors too, and goes as one closes:
    `closeDialog` says `dialog-closed`, since a dialog's trap keeps its Escape from the tip's own listener and a step back moves no pointer.
  - `pointer-events: none` is what stops it costing a click on the chrome it crosses.
  - `data-tip` is a pointer affordance and reaches no assistive tech, so a control whose tip carries a cost writes the same words into an `.sr-only` span it names through `aria-describedby`, as the JSON export button does for its mask warning;
    a tip that only explains stays an attribute.
  - Check the placement against the bottom edge, where it flips above the anchor, and at 320px, where the width clamp engages.
- [js/ui/dialog.js](../public/js/ui/dialog.js) holds what every dialog shares:
  `trapDialogKeys` keeps the keyboard inside the open one, and `openDialog`/`closeDialog` toggle its `.open` class while an open dialog stands on a history entry of its own, so the back button closes it exactly as Escape does — going back is a phone's usual way out, and the press would otherwise leave the site, which on a first visit means leaving it with nothing to come back from.
- The type card's **Sounds** ([js/panels/typecard.js](../public/js/panels/typecard.js), its list [js/panels/soundlist.js](../public/js/panels/soundlist.js)) is a `.fold` under the counts, there only for a type the sound catalogue holds sounds of in the game in hand.
  It renders what `cardList` says ([viewer-sound.md](viewer-sound.md)) and computes none of it, a sound with no request as its label and notes with no button, so `tests/unit/cardlist.test.js` holds the words and a browser test the rendering of them.
  - `summary` is in `trapDialogKeys`' tab set, as `a[href]` is for About, or no keyboard could open the fold.
    The buttons of a closed fold have no `offsetParent`, so they drop out of the set.
    Its marker is no part of its name.
  - The list cannot reach the player, `panels/` importing no `chrome/`, so a press is a cancelable `sound-preview` window event carrying the request resolved in full, its id, the index, the bank's file and the calls, which the player acknowledges by preventing its default, and the player answers with `preview-state`;
    what each side makes of them is `pressList` and `pressPlayer` ([viewer-sound.md](viewer-sound.md)).
    Why a press plays nothing goes in the `role="status"` line of the list that made it, the place region speaking only of where the map stands and a toast standing under the modal's scrim.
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
