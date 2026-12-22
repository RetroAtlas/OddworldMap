# Stylesheet vocabulary

Which partial a rule joins and why the link order is the cascade, when a value earns a token and a treatment a class, the stacking tiers, the reduced-motion list, and the shared classes a new surface reaches for.

The stylesheet is the partials under [css/](../public/css/), each linked by its own `<link>` from `index.html` in name order, which is the cascade:
a later partial wins a tie in specificity, so the two-digit rank a name carries is where its rules stand, and `tests/unit/stylesheet.test.js` holds the links to the directory's sorted listing, each file once.
A partial is named `NN-word.css`, one lowercase word after its rank;
a rule joins its surface's partial, a shared class stays in the partial where it first appears, and a new partial takes a free number between what it must follow and what must follow it, a multiple of five where one is free.
A rule moved between partials, or any change to the sheet that is to show exactly as before, is proven with `npm run styles` against the parent commit.
The stylesheet has one shared vocabulary and a new surface reaches for it rather than restating a treatment.
A value becomes a `:root` token when components that are otherwise unalike have to agree on it;
a treatment that recurs whole becomes a class;
a repetition that is only two numbers coinciding is left alone.

- **The partials**, in link order, which is the cascade:
  - [10-base.css](../public/css/10-base.css): the tokens, the resets, `.sr-only` and the body.
  - [20-sidebar.css](../public/css/20-sidebar.css): the sidebar with its level, path and release buttons, filters, fields picker, toggles, action buttons and exports.
  - [25-search.css](../public/css/25-search.css): the sidebar's search box, scope bar and results.
  - [30-map.css](../public/css/30-map.css): the map, the canvas and the world graph.
  - [40-readouts.css](../public/css/40-readouts.css): the tooltips, the corner readouts, the minimap, the toasts and the route readout.
  - [50-panels.css](../public/css/50-panels.css): the screen list, the edit form, the numbers panel and the list rows they share.
  - [70-chrome.css](../public/css/70-chrome.css): the controls over the map, the menu, embed mode, the place chip and the path details.
  - [80-dialogs.css](../public/css/80-dialogs.css): the dialog shell, What's New, the settings and offline rows, the shortcuts, About and the type card with the list of its sounds.
  - [90-narrow.css](../public/css/90-narrow.css): the narrow drawer, last because it overrides the others at equal weight, and reduced motion.
- **Controls inherit the page font.**
  Browsers hand `button`/`input`/`select`/`textarea` a font of their own, so a reset beside the `*` rule gives them the page's, and no rule below it has to name a family to undo that — the three that do name one are asking for something (`--serif` for the What's New masthead and its dates, `inherit` on `kbd` to escape the UA's monospace).
  - Reach for `font-family`, never the `font:` shorthand, which also resets size, weight and line-height — measured, that takes the level and path buttons from 12px to 13px and the close glyph's box from 18x24 to 12x19.
  - `font-family` alone still costs one pixel of height on the 11px controls (the search scope buttons and the search results' "show more" rows), where the page font's normal line-height is a pixel taller than the UA font's.
- **Colour and depth are tokens; size is not.**
  `--over-rgb` is the one near-black everything floating over the map is tinted from, each surface picking its own alpha over it, `--surface-float` the opaque tier of it the tooltips and the floating panels share, and `--shadow-float` / `--shadow-modal` the two elevations.
  - `--dim` is the last step down in text colour and there is no token below it:
    something needing to sit under dim fades what it has (`opacity`, as the path buttons' nickname does) rather than minting a fainter grey, and takes the rest of the separation in size, a lever that costs no contrast at all.
    The tooltip's offscreen note is the deep end of that, faded past the contrast ordinary text keeps — which it can afford only because it restates what the marker's dotted outline and the screen list's `offscreen` tag already say, so a reader who cannot make it out is told anyway.
  - Radii and paddings are deliberately left alone — a scale over 5/6/8px would buy indirection rather than agreement, since nothing breaks when two components pick different ones.
  - `--corner-w` is what the rule's own exception looks like: the room the map's top-right buttons need, which the place chip and the world graph's bar both have to leave them.
    Something does break when those two disagree — the bar's own controls land under buttons that are painted above it, unclickable.
- **Stacking tiers** are the `--z-*` tokens in `:root`, declared low to high so the block's own order states a system nothing else in the repo did.
  A surface takes a tier from there rather than writing a bare `z-index`, `--z-map-chrome` sits above `--z-drawer` because it has to beat the drawer it opens over, and `--z-anchor-tip` above `--z-modal` because what a dialog shows is explained by one too.
  - `--z-tip` is directly above the map overlays because a hover tooltip is the affordance the pointer is actively producing and must not be clipped by a surface that is merely present;
    `pointer-events: none` is what makes that safe, since nothing underneath loses a click.
  - Do not try to solve that with `#cv`'s `pointerleave`, which fires only while the *cursor* is inside an overlay:
    the tooltip's box sits 16px down and right of the cursor and can be 340px wide, so it reaches onto the map overlays from outside them.
  - It stays *below* `--z-map-chrome` and the corner buttons do still cover it:
    a flat scale cannot put the tooltip over chrome while keeping it under the drawer chrome exists to beat, and being covered by a corner button is the better of the two failures.
- **A dialog** is `.overlay` wrapping `.dialog`, holding `.dlg-head` / `.dlg-body` / `.closebtn` (worn outside the dialogs too, at the class's size or one the surface sets), with `openDialog`/`closeDialog` toggling `.open` on the overlay.
  - The state is on the element rather than on `body` precisely so the stylesheet never names a dialog — another costs no CSS at all unless its width differs from the fallback in `width: var(--dialog-w, 460px)`, written as a fallback rather than a declaration so the token doesn't inherit into every descendant.
  - The open state carries a transition of its own, so the reduced-motion list names `.overlay.open` beside `.overlay`, as it names every rule that sets one.
- **Reduced motion** is one list at the end of `90-narrow.css`, written under two keys:
  once inside `@media (prefers-reduced-motion: reduce)` with every selector under `:root:not([data-motion])`, the system's request while the visitor has chosen nothing, and once more under `:root[data-motion="reduce"]`, the visitor's choice whatever the system asks.
  A root carrying `data-motion="allow"` matches neither, which is how a choice to allow motion stands over a system that asks to reduce it.
  The page writes the attribute ([docs/viewer-boot.md](viewer-boot.md)); the system's key needs no script.
  - A rule that sets a transition or an animation names its selector in the list, where it loses that transition or animation, or is hidden where a still copy of it would say nothing (a toast's countdown bar, the foil's sheen).
    The root key outranks the rule it answers wherever the two are written, so the list needs no place in the cascade.
  - `tests/unit/stylesheet.test.js` holds the two keys to one list, every selector under the system's query to its key, the query to standing alone, and every rule that sets a transition or an animation, by its shorthand or a longhand and under a vendor's prefix or none, to a rule of the list that names its selector and takes that transition or animation away or hides what carries it;
    one set `!important`, which the list could not take away, fails it as well.
    It reads the partials as flat rules under media queries and refuses what it would not see, a rule nested in another or an at-rule it does not know, so a transition added anywhere fails the suite until the list stills it.
- **`.linkbtn`** is the shared treatment for a no-chrome underlined text button.
  - It declares no font, deliberately — size is left to the surface (11px in the footer, 12px in the route bar, the heading's own for a heading tool, the UA default in the graph bar), and a `font:` shorthand on the class would reset the weight and line-height of every member that sets no font of its own, while the ones declaring `font: inherit` would not feel it at all.
  - Hover is guarded with `:not(:disabled)` for the members that disable themselves, a disabled one staying dim under the pointer; `:focus-visible` takes the same accent, for every member.
- **`.actbtn`** is the sidebar's full-width action button, the bordered pill spanning the column that the world graph, the edit mode and its type picker, the numbers panel and the exports open from, worn by the export disclosure's `<summary>` as well as by buttons.
  It names `line-height: normal`, the one thing a summary does not share with a button, so the pill stands the same height on either.
  Hover is guarded with `:not(:disabled)` and a disabled member dims, since the exports disable themselves while they run;
  `#graphBtn.on` and `#editBtn[aria-pressed="true"]` are the states written on an id, each that button's alone.
- **`.fold`** is a disclosure drawing its own marker in place of the browser's, a dim ▸ that turns as it opens, worn by a `<details>` beside its surface's own class or id (`fold fp-type`, `#exportMenu`), which keeps the summary's layout and the marker's spacing.
- **`.filterbox`** is the search input that narrows a panel's list, worn by the numbers panel's and the type picker's beside the surface's own class;
  the margin around it stays per surface, the two sitting in differently padded boxes.
- **`.rowbtn` and `.listhead`** are the full-width row that behaves as a button, with its hover and `.active` states, and the small uppercase divider above a list's rows;
  a surface takes both or the divider alone.
  Each is added alongside the component's own class (`rowbtn cp-row`, `listhead shead`), so what is shared and what is local stay legible in the markup.
- **`.checkrow`** is a checkbox and its wording on one line, wherever one is offered.
  - Selection is suppressed on the class rather than per surface — a label you click repeatedly should not select its wording anywhere — while padding stays per-surface, which is what keeps the narrow query's fatter touch targets on the sidebar surfaces and off the dialog's rows.
- **`.sr-only`** is the clip that takes an element out of the layout and leaves it in the accessibility tree, worn by anything with something to say and nothing to show.
  `display: none` and `visibility: hidden` both take an element out of that tree, so a region hidden either way announces nothing while the page looks exactly right — which is why the recipe is a clip and why it sits with the resets rather than with a component, having none of its own.
