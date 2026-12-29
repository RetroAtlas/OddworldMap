# Test suites

The three suites, the builder's tests, the unit tests and the browser specs, each with how one file of it runs alone:
what skips or fails among the builder's tests for want of a decomp checkout, a nugget checkout, a disc or oxipng, and what no test of them proves;
how the unit files are collected;
and how the specs probe and settle the page.
Then where a check lives, with `npm run pixels` and `npm run styles`, the proofs that two trees draw and style alike;
how a test is added;
and the budgets, the size caps with their tables and a browser test's time.
What a test file holds is its titles' to say, and no list here says it again.

## `python3 -m unittest discover -s tools/tests`

- No disc image is needed, and the sidecar reproducibility tests run from the committed caches;
  only the tests that probe the checkout itself (the member-type parser's in `test_schema.py`, the cache freshness checks in `test_caches.py` and `test_relive_export.py`, and the alphabet's comparison with the decomp's letters in `test_messages.py`) skip, and only where no checkout is configured or found — `$ODDWORLD_DECOMP` naming a path that holds none fails them instead, a named location being an assertion rather than a hint — and the tests that encode through oxipng skip where none is on PATH, which is every CI run.
  - Tests of `test_spu.py` and `test_spu_envelope.py` read a console's captures and the tests of its envelope off a checkout of another repository, and skip where none is found beside the repo or at `$ODDWORLD_NUGGET`, which is every CI run too;
    where the variable names a path that holds none, or the checkout is off its pin, it fails ([ps1-spu.md](ps1-spu.md#the-spus-arithmetic-and-its-check)).
  - `OnDiscs` in `test_disc_checks.py` runs each disc check's cheapest real path over the discs `$ODDWORLD_DISC_AO` and `$ODDWORLD_DISC_AE` name, a minute and a half of the suite on a machine with them, and skips where they name none, which is every CI run;
    where one names a path that is no file, it fails ([ps1-code.md](ps1-code.md#every-check-over-the-discs)).
  - The sprite atlases reproduce only on a disc machine, like the cameras, and what the discs hold of a game's sound, what a disc's emit comes to and the census of its calls are read only there too, by a scratch build and `cmp` ([builder.md](builder.md)).
  - CI clones the pinned revision into `$ODDWORLD_DECOMP`, reading `DECOMP_COMMIT` and `AO_COMMIT` off `paths.py` and fetching both by SHA, which is what makes them run in CI;
    a clone step gone missing fails them rather than skipping, the variable being set either way.
- One file runs alone with `python3 -m unittest tools/tests/test_sprites.py`.
- A parser reached only through a nested helper (AE's `positional_rows`, the enum body loop) can't be tested until it's hoisted.
- No test of the suite proves a model, whose oracle is a disc's own code or, for the SPU's, a console's captures:
  that is `python3 tools/*_verify.py`, the level editor's apart, which need a disc, but for `tools/spu_verify.py`, which needs a checkout of the captures, each run by hand ([ps1-code.md](ps1-code.md)).
- `test_release.py`'s `CommittedOverlays` holds every committed overlay to the committed base.
  It runs in full every time and skips nothing on the record of an earlier run, since its pass is what lets the deploy publish and a skip is only as sound as the list of files it keys on.
  Decoding is nearly all of its cost, so its pixel checks decode over a process pool of one worker a core, their work in module-level functions the workers can import, and a new check over the committed art goes through the pool the same way.

## `npm test`

- Node's own runner, handed no path, walks the whole tree (`node_modules` apart) and collects every file named `test.js` or `test-*.js`, every `*.test.js`, `*-test.js` and `*_test.js`, and any `.js` under a directory named `test`;
  the suite is the `*.test.js` under `tests/unit/` because nothing else in the tree takes one of those shapes, and a helper module beside the tests takes none of them, as `fixtures.js` does not.
  Each file runs in a process of its own, so a file's top-level setup reaches no other.
  `aeworld.js`, the edit tests' two-path Exoddus world, sets the level names and the one typed field as it is imported.
  One file runs alone with `node --test tests/unit/destinations.test.js`.
- The suite's time is that of the few files that run over all of the shipped data, the sound's passes and presses, every record's animation and the walkers' 20,000 ticks among them, side by side with the rest, which run in a few seconds.
  `madeup.js` makes the records no level places, for a test that holds a rule, a brain or a statement to its object's code and not to what is placed.

## `npm run test:browser`

- Every test opens its own page in a browser context of its own, so the tests run spread over the workers (Playwright's default, half the machine's cores) whatever file holds them, and what one seeds (storage, the worker's caches, a route) reaches no other;
  a test is timed out at ten seconds here and twenty in CI, and the settle gives up inside that, naming where the page stands, and every poll takes `POLL` (`helpers.js`), inside it too.
- The one thing the tests share is the server, `serve.py`, the stdlib `http.server` speaking HTTP/1.1 so that a page keeps its connections open:
  at one connection a request, the server's default, a page load opens over a hundred connections and each closed one holds its port for half a minute, so two parallel runs inside that half minute leave the machine with no port to open the next one from, and the tests late in the second fail to reach the page.
  It queues more connections than the server's default of five, which the workers of one run overflow as they start:
  a connection past the queue is reset, and its test fails on a page or a module that did not load, or as a settle that timed out.
- One spec runs alone with its name after the command, `npm run test:browser -- motion`, and one test with `-g` and a piece of its title.
- The suite runs the engine's clock:
  no reduced-motion preference is set on the browser context, so sprites animate and patrols walk in every spec, and a spec that depends on movement waits on `patrolTick()` or `sceneTick()` through the page's own motion module, and on the wall clock only where the wall clock is its subject, that nothing happened in a window.
- The specs probe the page through its own module singletons (dynamic import resolved against `location.href`) and settle the way `export.js` does (`preloadPath`, `artworkReady`, a synchronous `draw()`);
  a test that turns the objects on after the settle, reads the canvas after sheets that land past the first paint, or hovers a sprite over its image, whose hit box a paint from the landed sheet notes, waits for the sheets through `settleArtwork`, which asks for the path's artwork again until it lands, inside the test's timeout, then paints once;
  a spec of which art a view asks for reads the requests and waits for the screens alone, since the settle asks for the very art under test;
  `deviceScaleFactor` is 1 for every spec, set once in the config;
  the anchor spec, the one that compares pixels against the artwork, additionally pins the levers that comparison needs:
  zoom exactly 1, `?embed=1`, every show/cats key seeded explicitly through `owm:view`, and the mouse never moved.
- In a `waitForFunction` predicate keep to synchronous reads (`location.hash`) — an async predicate returns a Promise, which the poller takes as truthy at once, so the wait resolves with the promise's first value instead of polling.
- A spec that reads what a route handler records waits for the response (`waitForResponse`), never the request:
  the request event can fire before the handler has run, and a count read then comes up short.
- A spec that awaits `preloadPath` and then reads something a live paint would change holds the page's frames from before the wait until after the read, queueing `requestAnimationFrame`'s callbacks and then handing them back:
  an image reads `complete` a task before its `load` event fires and each image's load asks for a repaint, so one can fall after the last of the art is complete and before `preloadPath` resolves, and paint the place first.

## Where a check lives

- A check lives where what it checks is computed.
  A unit test holds anything a module computes:
  the destinations and runs of `model.js`, the rules `sprites.js` gathers, the clock and the brains of `motion.js` and the modules it gathers, the sandbox of `edits.js`, the permalink, the settings, the level editor's document of `reliveexport.js` and the graph's SVG of `graphsvg.js`, every module of the folders and files `imports.test.js` imports in bare Node.
  A browser test holds only what only a browser shows: a paint's pixels, a pointer or a key reaching a control, focus, a fetch made or not made, the service worker, a download, the live region, layout.
  - Two cases from the suites show the line.
    A slig's patrol, the walk to its zone's edge, the rolled pause, the turn and the walk back, is held step by step by `patrolkit.test.js`'s patrol tests over a synthetic world, and `motion.spec.js` asserts that the hover over a Zulag 4 slig lands where the creature has walked to and not where its marker was placed.
    The LCD's text effect, the glyphs it carries and the panel it names, is held by `lcd.test.js`, and `motion.spec.js` asserts that the pixels inside the Mines panel have changed from the artwork once the scene has run past the lead.
- A browser test asserts the wiring and never replays what a unit test replays:
  it reaches a page module through `page.evaluate` to find a spot to click or read, not to assert what the module returns, except where the return is the wiring's effect (a clock that ran or stood, a request made or not).
  What reaches the device's storage is wiring too, until a unit test stubs the storage and reads it back, as `settings.test.js` and `edits.test.js` do.
  A computation in a DOM-bound module that no unit test can reach stays in the browser until the module gives it a seam, and the commit that adds or keeps such an assertion says so.
- A change to the painter or the modules it draws from that is to draw exactly as before, a move, a re-wiring or a speed-up, is proven with `npm run pixels`, which renders a matrix of views at the working tree and at a ref (`HEAD` unless one is named) with the clock stopped, the ref served straight from the repository and the page's modules found by name in each tree, so the two need not lay them out alike, and names any view whose canvas, minimap, export paint or object boxes differ;
  the matrix is in `tools/pixels.js`, and a new transient or layer earns a view there.
  No spec holds this: a spec pins what a view must show, the proof only that two trees show the same.
- A stylesheet change that is to show exactly as before is proven with `npm run styles`, which opens the page in a set of interface states at the working tree and at a ref, with the clock stopped, and compares the computed style of every element and pseudo-element, naming any that differs and the properties;
  the states are in `tools/styles/states.js`, this map's half of the proof beside the generic `styles.js`, the map and each panel, dialog, mode and layout the page opens, with the surfaces that show only over something seeded, standing, held or missing, each waiting for everything it opened to stand, so a state that fails to open fails the run, and a new surface earns a state there.
  - Each state is read seven times:
    as it stands under reduced motion, with motion allowed and every animation held at its first frame, so the transitions and animations reduced motion switches off are compared too, and with hover, focus, focus-visible and active forced on every element, each alone and then all at once, since forced together a rule under one pseudo-class hides a rule of equal weight under another;
    the page's clock is stopped before the reads, so nothing that runs on a timer moves between the two trees, and an error a page logs fails the run.
  - The run ends with how many of the stylesheets' rules no state put on screen, which `--unseen` lists, so a surface the states miss is a number rather than a guess.
    What is left on that list is worth no state, and a rule beside it earns one:
    `#noscript` stands only in a page that runs no script, where no state opens;
    `body.page-zoomed #cv` and `body.page-zoomed #minimap` stand while a pinch holds the page zoomed, and say which touches the browser takes rather than how anything is drawn;
    and `#minimap[hidden]` and `#soundLibraryTools[hidden]` hide what the browser's own rule for the attribute hides already, so nothing would be drawn without them.
  - Each flip of what the media asks of motion is waited on until the page has heard it, since the Settings row's mark follows the system by a media query's event, and over the stored choice one state keeps, a read that outran the event could fall on either side of the mark's change.
  - The pseudo-elements read are `::before` and `::after`, and the layouts shown are a phone's touch screen, a laptop and a wide screen, the last two with the route planner open, since the one breakpoint between them concerns the route bar.
  - The two trees must build the same page for a state to agree, so it proves a change to the stylesheet, or to markup that is to look as it did, and shows a change to the data as a difference too.

## How a test is added

- A spec file is one subject, named for it:
  a new browser test goes in the spec of its subject, and a new spec is made only for a subject no spec holds;
  `smoke.spec.js` is the one spec of several subjects, the base viewer's wiring (boot, the permalink, the view's resize, a door's follow, the embed, the keys and the two stores), and a new test of one of those goes there until the file reaches its cap.
  A pin (a rect, a filter set) or a helper that specs of different areas share lives in `tests/browser/helpers.js`;
  the plumbing one area's specs share lives in a module named for the area beside them, `edithelpers.js` for the editing specs;
  a helper one spec needs stays at that spec's head.
  Read the helper modules' exports before writing a helper of your own.
- A new browser test is one behaviour; a test that would assert a second is cut in two, the second taking the first's setup through a helper.
  It probes and settles the page as the bullets above say, and where it depends on movement it waits on the engine's clock through the page's own motion module.
- A new DOM-free module lands in one of the four folders `tests/unit/imports.test.js` imports in bare Node (`engine/`, `model/`, `rules/`, `data/`) or, outside them, joins the files the test names in the same commit, and what it computes is held in a unit test:
  `tests/unit/<module>.test.js`, built from `fixtures.js`'s builders or the shipped JSON, for a module that is a subject of its own, or the test that already holds its subject for a module split out of or gathered by another, as `demo.test.js` holds `pathvisible.js`;
  a module that paints or touches the DOM at import stays out of those folders.
- A feature commit adds a unit test where the change is arithmetic, one assertion to the browser test of the same behaviour where it is wiring, and a new browser test only for a new behaviour the browser alone shows;
  its body names the unit test, by file and title, that holds what the change computes.
  A browser assertion is retired as a replay only once the code it protected has been disabled and the unit test named for it seen to fail:
  a unit test that still passes reads the same computation without holding the effect the assertion read, and the assertion stays until one does.

## The budgets

- A file's size:
  every module under `public/js`, partial under `public/css`, file under `tests/browser` and `tests/unit`, and Python or JavaScript file under `tools/` is held under a cap by `sizes.test.js`, 800 lines under `public/js`, `public/css` and `tests/browser` and 1,000 under `tests/unit` and `tools/`.
  A file already over its cap stands in the test's table at the next hundred above its size;
  a commit that shrinks it lowers its row, none raises one, and the commit that brings it within the cap takes the row out, the test's message saying which move is due.
  A change that would push a file past its cap or its row splits the file first, in a commit of its own, where the sections it already has join, a subject to a file;
  a hand table that outgrows its file is split by what its rows are, never by count alone;
  and no section comment is added to make a cut possible.
- A doc's words: each topic doc, the README and CLAUDE.md stand in a second table of `sizes.test.js`, at the next thousand words above their size.
  A commit that takes one past its row cuts first, and raises the row only for what belongs in that doc, so that the growth shows in the diff.
  A doc that shrinks past a thousand has its row lowered, a new doc needs a row and a deleted one loses its row, the test's message saying which move is due.
  The backlog has no rows, its items being working records.
- A browser test's time:
  a test is timed out at ten seconds here and twenty in CI (`timeout` in `playwright.config.js`), and `budget.js`, the reporter beside `list`, fails the run on any passed test over five seconds here, at Playwright's default workers, or ten in CI unless it carries `test.slow()` with a line saying what it waits for, printing the wall time, the tests' summed time and every test over the budget.
  The CI figures are the local ones doubled, as the timeouts are, and the suite's floor in CI is the tests' summed time over its workers, so a test that waits on a long window costs every run its wait.
