# CLAUDE.md

Guidance for AI agents working in this repo.
Read [README.md](README.md) first: what this is, how to run and rebuild it, and which document holds what; what the map does for the visitor, control by control, is [docs/viewer.md](docs/viewer.md).
This file holds what every session needs; what is not obvious from one area's code, and the traps there that cost hours to find, live in that area's topic doc under [docs/](docs/), indexed below.

## Topic docs

One file per area, read when the work reaches it rather than loaded with this one.
An entry says only when: before touching what it names, read its file, which opens on what it holds.
A note about an area goes in that area's file, and a new file gets an entry here.

- [docs/curated-data.md](docs/curated-data.md) — before editing `annotations.json`, `glossary_fields.json`, `glossary_types.json`, `soundcards.json` or `tools/data/{soundcards_out,class_names,codepage_*}.json`, or a module that reads one.
- [docs/decomp.md](docs/decomp.md) — before changing how the builder reads the decomp, a cache parsed from it or the field-type and enum-label sidecars emitted from them, and before re-pinning `DECOMP_COMMIT`.
- [docs/builder.md](docs/builder.md) — before a disc build or a release's, a change to what a build writes or how it encodes, to the sound's emit or what the catalogue asks it for, or to the level pages and the sitemap, or a touch to the icon, the social card or the 404 page.
- [docs/relive.md](docs/relive.md) — before touching the level editor's export (`tools/relive_*.py`, `tools/oddmap/relive.py`, `games.py`'s `line_links`, `public/js/model/reliveexport.js`).
- [docs/visit.md](docs/visit.md) — before touching `tools/visit.py`, `tools/oddmap/savegame.py`, `quicksave.py` or `memcard.py`.
- [docs/ps1-code.md](docs/ps1-code.md) — before porting an object's behaviour off the PlayStation's code or holding a port to a release's overlay, and before touching `tools/oddmap/{r3000,fixed,records,flow,objects,fixture}.py` or `tools/disc_checks.py`;
  what is held of each subject is in a file of its own, the `docs/ps1-*.md` below.
- [docs/ps1-listing.md](docs/ps1-listing.md) — before reading a routine, an object's factory or one of its tables off a disc or citing one, and before touching `tools/oddmap/{mips,listing,objectcode}.py` or `tools/disc_code.py`.
- [docs/ps1-objects.md](docs/ps1-objects.md) — before asking what the console does with an object nobody has read, before changing what a kind it holds draws, and before touching `tools/oddmap/world.py`, `tools/object_*.py` or `tools/objects.js`.
- [docs/ps1-hintfly.md](docs/ps1-hintfly.md) — before changing how the hint flies move or what they sound (`public/js/engine/hintfly.js`) or a run `tests/fixtures/hintfly-runs.json` holds it to, and before touching `tools/oddmap/hintfly.py` or `tools/hintfly_*.py`.
- [docs/ps1-fallingitem.md](docs/ps1-fallingitem.md) — before changing where a falling item waits or which of its frames are drawn (`fallingitem.js`, with the falling item tests of `sprites.test.js`) or a run `tests/fixtures/fallingitem-runs.json` holds them to, and before touching `tools/oddmap/{fallingitem,render}.py` or `tools/fallingitem_*.py`.
- [docs/ps1-well.md](docs/ps1-well.md) — before changing how a well lets its leaves go or how they fly (`well.js`, `raycastFixed` in `collide.js`) or a run `tests/fixtures/{well,collide}-runs.json` holds them to, and before touching `tools/oddmap/{well,collide}.py` or `tools/well_*.py`.
- [docs/ps1-lcd.md](docs/ps1-lcd.md) — before changing how an LCD screen steps its message or when it ticks (`lcd.js`) or a run `tests/fixtures/lcd-runs.json` holds it to, and before touching `tools/oddmap/lcd.py` or `tools/lcd_*.py`.
- [docs/ps1-flight.md](docs/ps1-flight.md) — before touching `tools/oddmap/flight.py` or `tools/flight_verify.py`, or the frames a card's sounds of a burst, the evil fart or a whirlwind are stated at.
- [docs/ps1-voice.md](docs/ps1-voice.md) — before touching `tools/oddmap/{voice,voicecode}.py` or `tools/voice_verify.py`.
- [docs/ps1-reverb.md](docs/ps1-reverb.md) — before changing what `reverb.js` computes or a run `tests/fixtures/reverb-runs.json` holds it to, and before touching `tools/oddmap/{reverbcode,published}.py` or `tools/reverb_*.py`.
- [docs/ps1-spu.md](docs/ps1-spu.md) — before touching `tools/oddmap/{spu,published}.py` or `tools/spu_verify.py`, or re-pinning the checkout of the console's captures.
- [docs/ps1-voice-runs.md](docs/ps1-voice-runs.md) — before changing what `spu.js` or `voice.js` computes or a number `tests/unit/spu*.test.js` or `soundmix*.test.js` holds them to, and before touching `tools/{voice,spu,law,pass,press,pool}_trace.py`.
- [docs/ps1-soundcalls.md](docs/ps1-soundcalls.md) — before touching `tools/oddmap/{soundcalls,soundcode,pccalls}.py` or `tools/sound_calls.py`.
- [docs/ps1-classes.md](docs/ps1-classes.md) — before touching `tools/oddmap/classes.py` or `tools/class_*.py`.
- [docs/ps1-sequencer.md](docs/ps1-sequencer.md) — before changing what `sequencer.js` computes or a run `tests/fixtures/sequencer-runs.json` holds it to, and before touching `tools/oddmap/{sequencer,seqcode}.py` or `tools/sequencer_*.py`.
- [docs/sound.md](docs/sound.md) — before touching how the builder reads a game's sound or models its voice, the SPU, the reverb or the sequencer, or reading anything of a game's sound through them, its index of its sound or a bank's file;
  before writing anything that is to voice an effect, decode a sample body, play one at a pitch, reverberate it or play a sequence as the console does;
  and before reading a row of `tools/data/sound_calls_*.json` or changing what `tests/unit/soundcalls.test.js` holds a stated sound to.
- [docs/viewer-sound.md](docs/viewer-sound.md) — before having a brain or a cycle state a sound, touching what plays one (the SPU, the voice, the reverb, the sequencer, the mix), how a game's sound loads, or the sound and reverb settings.
- [docs/testing.md](docs/testing.md) — when a test under `tools/tests/` skips or fails for want of a decomp checkout, a nugget checkout, a disc or oxipng, before writing, debugging or retiring a unit test under `tests/unit/` or a spec under `tests/browser/`, before deciding which suite a check belongs in, and when a file nears its size cap or a browser test its budget.
- [docs/viewer.md](docs/viewer.md) — before changing what a control, an overlay, a panel, an export or a setting does for the visitor, or adding one.
- [docs/viewer-boot.md](docs/viewer-boot.md) — before touching the boot, how a dataset or a release loads, the service worker and what is kept offline, the settings store and its dialog, the Display toggles or `index.html`'s preload, and before giving a module anything to do as the page boots.
- [docs/viewer-navigation.md](docs/viewer-navigation.md) — before touching how the view moves between games, levels and paths, the order a level's paths are listed in, the screen a path opens on, the route planner, the permalink format or the world graph, its saves and what the map does while it is up.
- [docs/viewer-geometry.md](docs/viewer-geometry.md) — before touching `geometry.js`, the painter and what it draws with (`painter/*.js`, `redraw.js`), `export.js` and the export disclosure in `index.html`, `minimap.js`, `interaction.js`, `hover.js`, any module's keydown guard (`dom.js`'s `typingIn`), the spacing in `state.js` and `navigate.js`'s `setPitch`, `config.js`'s `BARRIERS`, `PENS`, `WIRES` and `markerShown`, `model.js`'s runs, boxes, pens and wiring, or the Objects-as-themselves toggle's sprite rules (`rules/*.js`) and `collide.js`.
- [docs/viewer-motion.md](docs/viewer-motion.md) — before touching `motion.js`, `brains.js` and the brain modules it gathers, `effects.js`, `givenoff.js` or `linewalk.js`, or having a rule hand a record to a cycle or a brain.
- [docs/viewer-panels.md](docs/viewer-panels.md) — before touching the drawer (`interaction.js`'s `syncMenu`) or a panel, search, a tooltip or a dialog (`panels/*.js` but those another entry names, `a11y.js`, `anchortip.js`, `dialog.js`, `placesummary.js`, `placesearch.js`, `soundsearch.js`, `census.js`, `messages.js`).
- [docs/viewer-editing.md](docs/viewer-editing.md) — before touching the edit sandbox, its store or its panel, how an object is made or its `extra` bucket derived again, or edit mode, and before comparing paths or levels by identity anywhere, since an edit swaps them, or holding anything derived from the dataset without answering `data-changed`.
- [docs/format-gotchas.md](docs/format-gotchas.md) — before reading disc data or trusting a decoded field, in the builder (the camera decoder, the disc reads of a build and the readers under `tools/oddmap/`) or in the viewer (a destination and when one is trusted, the way through, the demo paths, which fields show and the `extra` bucket).
- [docs/stylesheet.md](docs/stylesheet.md) — before adding to the stylesheet's partials under `public/css`.

## Source vs generated

- Source:
  the viewer, under `public/` (the deploy artifact — everything in it is served, nothing outside it is) — `index.html`, the stylesheet's partials under `css/`, linked from the page in name order, and the ES modules under `js/`, in folders by layer (dependency-free vanilla JS, no build step) — plus `annotations.json` and the builder:
  `tools/build_map.py` is the CLI and the build loop, `tools/oddmap/` the package under it (one module per concern, with a one-way import graph), beside `tools/cam2rgba.cpp` and the vendored `PSXMDECDecoder.*` / `Types.hpp`.
- The modules under `js/` lie in folders by layer, `main.js` the boot and `config.js` the tunables and tables at the root;
  `tests/unit/imports.test.js` holds a module to what its folder's row names:
  its own folder, the folders beneath it, a single file of a folder where a further import from it is to be a change of the row, and the root's `config.js` where a module of the folder reads it.
  A new module goes in the lowest folder whose charter it fits and whose row its imports allow, never in one of the four that import in bare Node if it touches the page at import, and with what uses it where that still leaves a choice.
  - `ui/` is the page's primitives, which know nothing of the map.
  - `engine/` is the game's engine as the viewer runs it, and reads nothing but `config.js`.
  - `model/` is what the decoded data means, handed the layout and the dataset, level and path a call depends on rather than reading the live ones, and never reaching `state.js`.
  - `rules/` is the sprite rules, what each object is drawn as: the kit and the rule modules `sprites.js` gathers, reached only through the painter.
  - `data/` is the datasets as this visit holds them and what is computed over them.
  - `painter/` is what paints a canvas: the one painter and the modules it draws from and with.
  - `navigation/` is what moves the view.
  - `panels/` is what opens beside the map.
  - `chrome/` is what frames the map and speaks for it; the stylesheet's `.chrome` class marks the part of it embed mode hides.
- Hand-curated, each held to its shape by tests:
  `annotations.json`, `glossary_fields.json`, `glossary_types.json`, `soundcards.json` and `tools/data/{soundcards_out,class_names,codepage_*}.json`, by [docs/curated-data.md](docs/curated-data.md)'s rules, and `tools/data/{sprite_anims,releases}.json`, by [docs/builder.md](docs/builder.md)'s.
- Generated **and committed** (they are the site's data, under `public/` like the rest of it):
  `map_data_ao.json`, `map_data_ae.json`, `cams/ao/**`, `cams/ae/**` (the sprite atlases under `cams/*/sprites/` included) and `sprites_{ao,ae}.json`.
  Regenerate with the builder from disc images; never hand-edit.
  So are the releases the site carries beside the base, each an overlay `release_{ao,ae}_<code>.json` with its art under `cams/{ao,ae}/<code>/`, written by `build_map.py --release` off the release's discs over the committed base and listed in `releases.json`, which every build writes from the release table, so a rebuild of the base that moves what an overlay answers to means building the release again ([docs/builder.md](docs/builder.md#releases)).
- The rest of what is generated is committed too and never hand-edited, each file rewritten by its own step:
  - `field_types_*`, `enum_labels_*` and `relive_export_*` by every build and by `build_map.py --emit-field-data`, which needs no disc and reads the committed `tools/data` caches;
  - `messages_*` and `tools/data/lines_*` off the discs, by a normal build;
  - `sounds_{ao,ae}.json` with the banks' files, the sample bodies they name and the sequences it names under `sounds/{ao,ae}/` off the discs too, by `build_map.py --emit-sound` and by no build, so a rebuild of the map that moves what makes a sound, or a change to what the catalogue asks for or to what a brain or a cycle states, means emitting the sound again;
  - `tools/data/stated_{ao,ae}.json`, the sounds each game's brains and cycles state, by `node tools/stated.js`, which needs no disc, due in the same commit as a change to a statement because a test byte-compares them;
  - `tools/data/walkers_{ao,ae}.json`, the patrolling walkers that stop covering ground and those that turn about where they stand, by `node tools/walkers.js`, which needs no disc, due in the same commit as anything that moves one because a test byte-compares them;
  - `tools/data/sound_calls_*` off the discs as well, by `tools/sound_calls.py` alone;
  - `tools/data/disc_checks.json`, what each disc check made of each set of discs, by `tools/disc_checks.py --record` alone;
  - `tests/fixtures/*-runs.json`, the models' runs a port is held to, each by the `--fixture` of the `tools/*_trace.py` its failing test names, which needs no disc, due in the same commit as a change to its model or to what of the site's data it runs over, because a test byte-compares it;
  - the `tools/data/{pathdata,objects,enums,relive,effects,pccalls}_*` caches from the pinned decomp checkout, and only once deleted;
  - `levels/**` and `sitemap.xml` by `node tools/levelpages.js`, due in the same commit as any rebuild or `annotations.json` edit because a test byte-compares them.
  - [docs/decomp.md](docs/decomp.md), [docs/builder.md](docs/builder.md) and [docs/relive.md](docs/relive.md) hold the detail.
- `backlog/`: **hand-curated** (like `annotations.json` and `glossary_fields.json` — nothing generates it), holding plans, review findings and their outcomes in stable `item-NNN-slug.md` files.
  - Read [backlog/README.md](backlog/README.md) before filing or changing one:
    an existing id and path never change, its status and index bullet move together, and that README owns the body, provenance and reference rules rather than duplicating them here.

## Build & verify

- The Pages deploy is the last job of [.github/workflows/ci.yml](.github/workflows/ci.yml) and `needs` every check job in it, so a push to `main` publishes only what passed and the site waits on the browser suite;
  a check that lands in a workflow of its own would gate nothing.
  The site is uploaded in a job of its own beside the checks, which the deploy `needs` with them, since GitHub can list an artifact some time after its upload and a deploy that looks too soon finds none.
  The deploy ends by purging the edge's copies of the code (`tools/purge_edge.py`), and skips that without the repository's two secrets for it.
- `npm run lint` — ESLint over the viewer modules, `public/sw.js` and `tests/`, each with its own globals; `tools/` is ignored except the Node files `eslint.config.js` names.
  CI runs it on every push to `main` and on every pull request.
  There is no JS build step: the modules are served as-is, so lint is the only static pre-runtime check — the browser suite is what runs them before a visitor does.
- `python3 -m compileall -q tools/` and `pipx run ruff==0.16.0 check tools/` — the builder's static checks; CI runs both on 3.12.
  - The ruff version is pinned exactly, like Prettier's, because which rules fire moves between releases; run it locally the same way or a clean tree can still fail CI.
  - `ruff.toml` selects the defect rules alone (undefined names, unused imports, f-string and syntax errors), not ruff's default set, which fights the parsers' deliberate compactness.
  - The supported floor is 3.8, which CI cannot exercise (EOL, absent from current runner images), so 3.9+ syntax would only surface locally.
- `python3 -m unittest discover -s tools/tests` — stdlib-only tests of the builder, which need no disc and skip what wants a decomp checkout, a nugget checkout, the discs or oxipng where none is found ([docs/testing.md](docs/testing.md)).
- `python3 tools/relive_export.py`, `tools/relive_verify.py` and `tools/relive_diff.py` — every path as the level editor's JSON, each document run through relive_api's own reader, and the structural diff against a reference export;
  how to run them and what each proves are in [docs/relive.md](docs/relive.md).
- `python3 tools/*_verify.py`, the level editor's apart, and `tools/*_trace.py` — the checks of what is ported off the PlayStation's code:
  a verify tool runs a disc's own routines in `tools/oddmap/r3000.py`'s interpreter beside the model of them and needs a disc, but for `spu_verify.py`, which holds the SPU's model to a console's captures and needs another project's checkout beside the repo or at `$ODDWORLD_NUGGET`;
  a trace tool prints a model's runs, the numbers the unit tests hold, and needs neither, but for the sequencer's over a disc's own sequences.
  Which there are, how to run each and what it proves are in [docs/ps1-code.md](docs/ps1-code.md) and the files it lists, one a subject.
- `python3 tools/disc_code.py --game AO|AE --routine EXE|<overlay> <address>` — lists a disc's code as text, and what it says of an object ([docs/ps1-listing.md](docs/ps1-listing.md)).
- `python3 tools/object_run.py --game AO|AE <level> <path> <type>` — runs an object whole on a disc's own code with nobody playing, and says what it draws and what it asks the sound player for, a tick at a time ([docs/ps1-objects.md](docs/ps1-objects.md)).
- `python3 tools/object_verify.py --game AO|AE [--type <types>]` — holds what the map draws of every placed record of a type to what the discs' own code draws of it, picture by picture ([docs/ps1-objects.md](docs/ps1-objects.md)).
- `python3 tools/disc_anims.py --game AO|AE --file <name>` — lists the animations a file on the discs holds, each by its ordinal and by the offset the discs' code names it by ([docs/builder.md](docs/builder.md)).
- `python3 tools/sprite_sheets.py --game AO|AE` — holds the committed sprite sheets and their table to a game's discs ([docs/builder.md](docs/builder.md)).
- `python3 tools/disc_checks.py <folder of disc images> [--releases]`:
  runs every check that reads a disc over the discs the folder holds, each found by its SHA-1:
  the verify tools over every set of discs, and the census, the emit and the sprite sheets over the base discs, each to give the committed files again ([docs/ps1-code.md](docs/ps1-code.md#every-check-over-the-discs)).
- `npm test` — `node --test` unit tests under `tests/unit/` for the DOM-free modules (`imports.test.js` names their folders and files), plus schema checks over the shipped data files.
  - Those modules must stay importable in bare Node — no `window`/`document` at module top level (imports.test.js enforces this;
    `settings` additionally keeps its localStorage access inside guarded calls).
  - The viewer's import graph runs one way, DOM-bound modules included, and `imports.test.js` reads it off the import statements, failing on a cycle with its modules named in order and on an import its layer table forbids.
    A cycle between ES modules links and runs without complaint for as long as no module reads an imported binding mid-evaluation, so nothing else notices one forming;
    where two modules want each other, one side announces through a window event instead (`selection-changed`, `reveal-field-type`).
    The sweep also requires `main.js` to reach every module, which is what shows it read the whole graph, so a module nothing imports fails it as well.
  - A module outside those folders and files wires the page in the `init` it exports, never as it is imported:
    its top level holds declarations alone, and `main.js` calls every init once, in the order the modules' listeners are to hear an event, so a new init joins the list where its listeners are to stand.
    `imports.test.js` fails a top-level statement in such a module, a declaration there that calls anything but a lookup or a plain construction, an init the boot does not call and one it calls twice;
    what a module may still do as it is imported and what the order is known to decide are in [docs/viewer-boot.md](docs/viewer-boot.md).
- `npm run test:browser` — Playwright (`tests/browser/`) drives the served site headlessly against `tests/browser/serve.py`, Chromium only;
  `@playwright/test` is pinned exactly (the browser build decides raster output — the Prettier/oxipng rule), so run `npx playwright install chromium` once after `npm ci`;
  CI runs the suite in Playwright's own container image at that version, which carries the browser build and installs nothing, and `ci.test.js` holds the image's tag to the pin, so a bump moves both.
- `npm run pixels [-- <ref>] [--dump <dir>]` — renders a matrix of views at the working tree and at a ref, `HEAD` unless one is named, with the clock stopped, and names any view that draws differently between the two, failing when one does;
  a change to the painter or the modules it draws from that is to draw exactly as before, a move, a re-wiring or a speed-up, is proven with it, and [docs/testing.md](docs/testing.md#where-a-check-lives) says what a view hashes and where the matrix lives.
- `npm run styles [-- <ref>] [--dump <dir>]` — opens the page in a set of interface states at the working tree and at a ref, `HEAD` unless one is named, with the clock stopped, and compares the computed style of every element and pseudo-element, naming any state in which one differs, with the properties, and failing when one does or when a page logs an error;
  a stylesheet change that is to show exactly as before, a rule moved between partials, the shared classes regrouped or a token renamed, is proven with it, since `npm run pixels` hashes the canvas alone, and [docs/testing.md](docs/testing.md#where-a-check-lives) says what a state covers and where the list lives.
- `python3 tools/sound_calls.py --game AO|AE --disc <image.bin ...>` — writes the game's table of the calls its code makes for a sound effect or a sequence, `tools/data/sound_calls_{ao,ae}.json`, which `tests/unit/soundcalls.test.js` holds every sound a brain or a cycle states to ([docs/sound.md](docs/sound.md), [docs/ps1-soundcalls.md](docs/ps1-soundcalls.md)).
- `python3 tools/build_map.py --game AO|AE --disc <image.bin ...>` — AE takes both discs; env fallbacks are `$ODDWORLD_DISC_AO` / `$ODDWORLD_DISC_AE` (2352-byte-sector raw images).
  With `--emit-sound` it writes the game's index of its sound, its banks' files, the sample bodies they name and the sequences it names, and nothing else ([docs/builder.md](docs/builder.md)).

## Traps that reach every area

- The viewer ships as ES modules with no build step, so a browser can run a **half-stale module graph**:
  one cached module beside a fresh one links without error as long as the names it imports still exist, then misbehaves silently and convincingly.
  A viewer bug the tests cannot reproduce is this until proven otherwise.
  - The tell is the server handing out the change while the running page misses it.
    A reload need not settle it, nor re-fetching the modules by hand;
    the reliable read is a fresh origin, which is `127.0.0.1` where the dev server was `localhost` or the other way round, since neither carries the other's HTTP cache or worker.
- TLV type ids are per-game (Door is 6 in AO, 5 in AE; numbers overlap with unrelated types).
  Match objects by `name` in shared code, never by numeric id — except wells, whose names also differ per game (AO `WellLocal`, AE `LocalWell`) and whose arrivals can be either well type:
  well pairs match by the `well#` field alone, camera-bounded like the engine's arrival scan.

## Conventions

- One concern per commit; split bundled diffs before committing.
- Everything committed reads as its final state, written once — code comments, docs, backlog items, commit messages and the shape of history alike.
  A follow-up that reshapes something still unpushed folds into the commit that introduced it, message rewritten to describe only what ships, rather than landing as an add-then-amend pair;
  narration of rounds, actors and supersessions belongs in no committed text.
  The test: would it read the same if one author had written it in one sitting?
- A commit message holds what a reader of the history needs:
  what was wrong, what changed and why it is right (a port citing the game's code it follows), and the files of its tests, with a test's title only where a rule asks for one.
  A proof is given by its result: how many single changes a test fails on rather than each change, a measurement in a line, nothing of a tree that never became a commit.
- A behaviour said to follow the game names how that is known, in its commit message, in the docs, which may name a backlog item's record for the register of it, and in a report of the work:
  run on a disc beside its model, read in the disc's own code, read in the decomp alone, or chosen where the code leaves it open, as where it reads memory nothing set.
  A choice is never called the console's, nor a reading of the decomp the disc's, and a step reasoned on top of a reading is a choice until it is read too.
- A brain, a rule, a statement or the emit covers every case its object's code reaches, not only those the shipped levels place:
  the editor puts any object of a game on any path, at either scale and in any state its record can hold, and on a path that loads the object's code that code reaches each such case.
  Where a path loads none of it the console builds nothing, so nothing of the object is sounded there.
  A test holds what they make to the object's code over made-up records, never to what the levels happen to place.
- A fact is told once, where it will be read again: a rule in its doc, a pinned number in its test, a measurement in the backlog item's record.
  A commit message says what changed and why and points there: what a doc the commit writes already says is pointed at rather than told again.
  A backlog item's Status and its record move when a milestone closes, not with each commit.
- A topic doc, like this file, holds what the code cannot show: a rule, a trap, how a behaviour is known where the code alone would mislead, what a control does for the visitor, and where to look.
  It lists nothing that exists, a folder's modules, a file's exports or what a test asserts: a glob, the file and the test's titles say that, and a list is one more place a change has to move.
  A list of work to do is a backlog item's.
- Each topic doc, the README and this file have a row of words in `tests/unit/sizes.test.js` ([docs/testing.md](docs/testing.md#the-budgets)):
  a commit that outgrows one cuts first, and raises the row only for what belongs there.
- A fixup commit names the commit that introduced the text it corrects, and may sit anywhere on the branch: `--autosquash` reorders it into place.
  Retargeting it at a nearer commit to dodge a conflict is the one move to refuse, since that folds a correction into a commit which never carried the text.
  A fixup hoisted past later commits that touched the same lines can conflict, and resolving that is ordinary work rather than a reason to reshape the branch.
  After any history rewrite, diff the old head against the new (only the intended change may appear) and dry-run the autosquash on a throwaway branch before handing the branch over.
- Prose (the README, this file, the docs and the backlog) breaks by sentence, never at a width:
  a line ends with its sentence, and a sentence of more than 200 characters also breaks after each semicolon or colon that ends a clause.
  No line ends inside a code span, a link or a quotation.
  Only a paragraph and a list item's text are broken: a table, a code block, a heading, a quote and whatever else is neither keep their lines, and a list item's further lines are indented to its text.
  A diff then shows the sentences an edit touched, and two edits to one paragraph conflict only where they meet.
  `node tools/prose.js` does the breaking, of the files it is named or of every one with none named.
  `tests/unit/docs.test.js` holds every file to what it makes, and `tools/prose.js` says where a sentence ends.
- A paragraph or a list item of that prose makes one point, in at most 1,000 characters, whatever lines it runs over.
  A new point is a paragraph or a bullet of its own, never one more clause on one that makes a point already, and one that would pass the length is cut where its sentences join.
  `tests/unit/docs.test.js` holds each to it.
- No dates in prose: a date stays only where it is the content, in a changelog entry, a backlog item's **Filed:** line, and a `shipped` or `retired` Status with its index bullet.
  Nothing says the day a thing was measured, run, heard or decided; a measurement names the versions it was taken on where they matter, and when a sentence was written is the history's to say.
- A user-facing change ships its docs in the same commit — update [docs/viewer.md](docs/viewer.md), which says what every control does for the visitor, and the `docs/` file for its area (CLAUDE.md only for what every session needs, and the README only where the project's own summary of itself moves), and add its `changelog.json` entry.
  Documenting the change is part of the same concern, not a follow-up commit.
- Changelog entries are curated, not generated: draft with `tools/changelog.py`, then rewrite into a player-facing headline + detail.
  The feed is a date-stamped journal of the site, newest first, not a highlights reel — any user-visible change, however small, is welcome on it;
  what stays out is internal work players can't perceive (refactors, tooling, CI).
  An entry that replaces several stands where the last of them stood, under its date.
  A new tag follows the What's New rules in [docs/viewer-panels.md](docs/viewer-panels.md).
- No game owns unsuffixed defaults: everything game-specific carries `ao`/`ae` in its name (files, JS globals, env vars, URL hashes).
  Do not reintroduce unsuffixed names for AO just because it came first.
- Generated JSON is pretty-printed so history stays diffable, at `indent=1` or, where a file is lists of cases, a case a line; keep each file's format stable.
- Every module under `public/js`, partial under `public/css`, file under `tests/browser` and `tests/unit`, and Python or JavaScript file under `tools/` is held under a size by `tests/unit/sizes.test.js`, the cap set by the directory ([docs/testing.md](docs/testing.md#the-budgets)).
- A change that would push a file past its cap or its row splits the file first, in a commit of its own, where the sections it already has join, a subject to a file;
  no section comment is added to make a cut possible.
- Prettier owns js/css/html formatting (`.prettierrc`:
  printWidth 100, defaults otherwise;
  exemptions in `.prettierignore` — `public/js/config.js` keeps its hand-aligned tables, `public/levels/` keeps the emitter's bytes, JSON and Markdown keep their own formats).
  - The version is pinned exactly in devDependencies because output is version-dependent (like oxipng for the PNGs);
    bump it deliberately:
    upgrade, reformat the tree in a dedicated commit, and add that commit to `.git-blame-ignore-revs`.
  - New clones opt blame in once with `git config blame.ignoreRevsFile .git-blame-ignore-revs` (GitHub reads the file automatically).
- Format only the staged files before each commit, so the commit doesn't drag in formatter drift from unrelated files:
  ```
  git diff --cached --name-only --diff-filter=ACMR | grep -E '\.(js|css|html)$' | xargs -r npx prettier --write
  ```
  then re-stage what Prettier changed.
  Never run whole-tree `npm run format` as part of a normal commit — whole-tree formatting belongs in its own dedicated commit (CI runs `format:check`, so drift can't accumulate).

### Where a check lives

- A check lives where what it checks is computed:
  a unit test holds anything a module computes, a browser test only what only a browser shows, and a browser test asserts the wiring, never replaying what a unit test replays.
- A commit that adds a browser test names in its body the unit test, by file and title, that holds what the change computes, and one that retires a browser assertion as a replay has first disabled what the assertion protected and seen the unit test it names fail.
- [docs/testing.md](docs/testing.md) holds these in full, with how a test is added, how one waits on the engine's clock and the time a browser test runs within.

### Code comments

- **Default to no comment**: A comment earns its place only by recording a durable *why* the code can't show: an invariant, a constraint, a non-obvious trade-off.
  - Keep them generic enough that a routine change doesn't force a comment edit — put a per-item note *inline on the item* (`"deaf", // ignores Abe's speech`), never in a const-doc that re-describes the set's members (that rots the moment you add one).
  - Don't name consumers or other modules ("used by X", "the picker reads this"); don't restate a constant's value or units.
  - Comment footprint matches code footprint — a concern touched at one line gets one comment there, not a header paragraph.
  - Before committing, reread each comment and cut any that restates the code, names something that could be renamed, or would lie after a tune/refactor — an absent comment never goes stale.
- **No inter-diff comments**: Comments must describe the code as it is now, not how it got here.
  Don't write "extracted from X", "moved from Y", "duplicated here", "was previously in Z".
  A reader who has never seen the git history should find every comment meaningful.
- **Peer items get peer prose**: When a comment or code block enumerates parallel items — payload fields, switch cases, sibling merge loops — treat them uniformly.
  - Don't attach a justifying clause to one item ("…and seen marks (s) — without these, restored unlocks would re-badge as new") while its siblings carry none:
    the asymmetry falsely flags that item as special, and the odd one out is invariably the one just added — meaning the sentence is a diff justification aimed at the reviewer, not a description aimed at the reader.
  - Same for code shape: when the sibling loops above yours are uncommented, the new one doesn't get an explainer either.
  - The why-this-was-added story belongs in the commit message in short form.
  - Test: would the prose look the same if every item had been written on the same day, by one author?
    If your addition carries a defense its peers lack, delete the defense.
