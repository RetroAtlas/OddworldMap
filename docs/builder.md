# Builds and the site's other generated files

What a build writes beside the map's data, and how one is run and checked.
The generated files, each with how it is written and what asks for it again:
the `messages_*` tables, the sprite sheets with the rules `tools/data/sprite_anims.json` is curated by, what of a game's sound ships and what puts a body on the site, the lists of the sounds the map states, the census of the games' calls for a sound, the level pages and sitemap, and the static files beside them.
A disc build: the pinned oxipng and `--reencode-images`, scratch builds and `cmp`, subset merges and skipped PNGs.
And the releases: the release table, how a release is compared with the base and written, the gate that says a camera is a release's own, and what asks for a release's build again.
What a file holds field by field, how a table is found on a disc and what a build refuses are the docstrings' to say, of the module under `tools/oddmap/` that writes the file, and no list here says them again.

- `messages_{ao,ae}.json`:
  generated **and committed** viewer sidecar holding the game's own message tables, one array per table indexed by the id an object carries (`{"lcd": ["", "The profits justify the means.", …], "hintfly": [...]}`).
  AO carries both tables; AE has no HintFly.
  Oddysee's also holds `alphabet`, the letters its hint flies spell their messages in, indexed by a message's code less 0x41:
  each letter its dots as hex, a byte a dot, the high digit its column and the low its row on a 16×16 grid, in the order the flies take them.
  - Read **off the discs**, unlike the sidecars derived from the decomp alone, so it is written by a normal build rather than by `--emit-field-data`.
    The decomp carries both LCD tables in source, but those are the PC build's and differ from PS1's in wording, not only in button names:
    PSX AO 52 ends "while you run" where PC adds "using [Run]", and PSX AE 73 spells out a two-button combo where PC names a dedicated key.
- `sprites_{ao,ae}.json` and `cams/{ao,ae}/sprites/<family>.<name>.png`:
  generated **and committed** sprite sheets, one per family, and their animation table, written game-wide by a normal build off the discs:
  one copy of every animation the Objects-as-themselves toggle can ask for, named as in [tools/data/sprite_anims.json](../tools/data/sprite_anims.json) (`Slig_Idle`, `bg:6016` for a camera-resident background animation, `Mudokon_Chisel@BlindMud` for a palette variant and `AE_Rope@NECROPE` for a file one), with its hold count, loop flag, loop start and per frame the family whose sheet holds it, the rectangle, the engine's own frame offsets and the frame's bounding rectangle, the one the engine's collision tests read.
  - The sheets sit under `cams/` so the worker's cache-first rule stores them beside the cameras, but outside the cache stamp:
    each family's sheet is named for the family and for its pixels and shape (`sheet_name`), all of a game's in its one `sprites/` directory, which the sidecar's `sheets` maps each family to, so a changed family reaches visitors under a new URL and leaves every other sheet and every stored camera in place.
  - `tools/data/sprite_anims.json` is **hand-curated**, like `annotations.json`: it names each animation's family and, per game, its file, resource id and ordinal in the chunk's table.
    The names are the relive beta's `AnimId` enumerators (`Zap_Sparks` the pinned master's, the beta filing that chunk as `ChantOrb_Particle_Small`).
    - An ordinal is read off the disc, whose code names an animation by how far into its chunk its table lies ([ps1-listing.md](ps1-listing.md#an-objects-routines)), or solved from the enumerator's PC byte offset (the table region's layout is the same sequence of header sizes on both platforms, so several records in one chunk pin the alignment), and is then checked by eye;
      [tools/disc_anims.py](../tools/disc_anims.py) lists a chunk's ordinals, each with its table's offset, and the offset of every one filed stands in its discs' code, but for a camera's own animation, the one its chunk's header names.
    - A name the discs cannot answer fails the build rather than shipping a hole, and so does one that names no family.
  - [tools/sprite_sheets.py](../tools/sprite_sheets.py) cuts a game's sheets off its discs again, in seconds and into a folder thrown away after, and names each file that is not the committed one and each part of their table that differs, so it is run after a change to `sprite_anims.json` or to what cuts a sheet.
    [tools/disc_checks.py](../tools/disc_checks.py) runs it among the other checks ([ps1-code.md](ps1-code.md#every-check-over-the-discs)).
  - A family is a kind of creature or device with its palette and theme recolours (`Slig` with the Stockyards slig, `Door` with every level's doors), the story's three Glukkons each a kind of its own (`Aslik`, `Dripik`, `Phleg`).
    A camera's own animation (a `bg:` entry) goes with the others first held by the same path, in the game's level and path order, the family named for that path as its camera files are (`R1P15`);
    one an object draws (`BellHammer_Idle`, Oddysee's `RockSack_Idle`) goes with its kind.
    Every effect a brain gives off is on `Particles`, whichever family gives it off, so a second family giving one off never moves it between sheets.
    `Font` is the builder's own, and the build fails a family taller than one sheet holds.
  - A rebuild re-packs and re-encodes the sheet of every family it changes, every version of which history keeps, and every visitor storing artwork downloads that sheet again, while a family it leaves alone keeps its bytes and its URL;
    so a family's animations are gathered into as few rebuilds as possible, and a sheet may carry an animation before the rule or brain that draws it.
    `SHIPPED_AHEAD` in `tests/unit/sprites.test.js` names each such animation per game:
    the test fails a shipped animation that nothing draws and nothing lists, and a listed one that something draws, so an animation leaves the list in the commit that draws it.
- `sounds_{ao,ae}.json`, `sounds/{ao,ae}/banks/<BANK>.<name>.json`, `sounds/{ao,ae}/<name>.vb` and `sounds/{ao,ae}/<name>.seq`:
  generated **and committed**, a game's sound as far as the site serves it:
  the index a sound is to be voiced from, a file for each bank it names, a file for each sample body those name and a file for each sequence the index names.
  `python3 tools/build_map.py --game AO --emit-sound --disc <image>` writes them off the disc, `--game AE` with both of Exoddus's discs, and nothing else does, a normal build writing no sound.
  What a port of the voice may take for granted of them, and what the emit refuses so that it may, is in [sound.md](sound.md).
  - **What ships is what the site's catalogue lists** (`public/soundcards.json`, [curated-data.md](curated-data.md)).
    The emit reads an entry's sounds, its type, its condition, its places, the types and paths it names of its own, and where its maker stands, and never its label, its mark or its maker's name, so a label changes with no disc, where a call, a condition, a type or a stand changed asks for the emit again.
  - **What puts a body on the site** is four things together:
    an entry of the catalogue asks for a sound;
    the sound is asked for on a path, which `places` in [tools/oddmap/sounds.py](../tools/oddmap/sounds.py) says in full;
    the path plays through a bank, which is its level's, or its level's ender's where the path carries a `section`;
    and the effect's row keys in that bank a tone that plays the body.
    A tone is in a bank's file only where a path that plays through the bank builds or places what states its effect or an object that asks for it stands under that bank, a body in the folder only where such a tone plays it, and nothing else of a bank is copied.
    A record is taken to ask wherever it stands, whenever it asks, and of a sound the map does not state a visitor's edit is no part of the emit: a card offers it where the levels place what makes it.
  - A body is the disc's own bytes:
    what its bank's table of sizes cuts out of the `.VB` ([format-gotchas.md](format-gotchas.md)), whole, in a file named for the first twelve hexadecimal characters of those bytes' SHA-1, as many as a sheet's name carries of its own;
    and a sequence is its chunk as its level's sequence file holds it, padding and all, named the same way.
    Five already tell apart the 660 bodies of the three base discs.
  - A bank is read from every copy of its level's archive that holds it, over all the discs given, and the copies must agree.
    Exoddus's two discs hold every bank alike but two:
    disc 2's stub of `PV.LVL` lacks the vault's ender bank and disc 1 has no `BM.LVL`, so its emit takes both discs and refuses either alone, by the bank no archive given holds or by the level of the map no disc given has.
  - The emit is a function of the discs, the curated file, the decomp's cached rows, by which a table is found, the committed census of the game's calls, by which a path's factories build a type, the committed lists of the sounds the map states, and the committed `map_data` file, which it reads off the site whatever `--out` is, and a second run writes the same bytes.
    It is checked as a build is: emit into a scratch `--out`, where no overlay lies, then `cmp` the index and `diff -r` the folder against the committed ones.
    A rebuild of the map that moves an object of a curated type under another bank, a census written again that moves what a path builds, or a brain or a cycle that states a sound more is followed by an emit of the sound, and `test_sounds_committed.py` fails the committed index until it is, with no disc.
- `tools/data/stated_{ao,ae}.json`: generated **and committed**, the sounds each game's brains and cycles state, each id once, in order, with the types whose records state it, a sound a line.
  `node tools/stated.js` writes them from the statements (`SOUNDS` of the engine's kit, with no disc), and the emit of the sound reads them.
  `tests/unit/sounds.test.js` byte-compares them with a fresh emit, so a statement of a sound no other states means running the tool, and then the emit of the sound, in the same commit.
- `tools/data/walkers_{ao,ae}.json`:
  generated **and committed**, the patrolling walkers that, stepped 20,000 ticks from a fresh scene, stop covering ground (`stopped`) and those that turn about where they stand (`turning`), a walker a line with the ground it covers and the times it turns about in each window of 2,000 ticks.
  `node tools/walkers.js` writes them from the brains and the map's data, with no disc.
  `tests/unit/walkers.test.js` byte-compares them with a fresh emit, so a change that moves one of them, or adds one, runs the tool in the same commit and accounts for each line of its diff;
  the account of them is kept in [item 109](../backlog/item-109-sound-effects.md).
- `tools/data/sound_calls_{ao,ae}.json`:
  generated **and committed**, the census of the calls each game's code makes for a sound effect or a sequence ([sound.md](sound.md) has what a row holds, [ps1-soundcalls.md](ps1-soundcalls.md#the-census-of-the-calls-for-a-sound) how it is read).
  `python3 tools/sound_calls.py --game AO --disc <image>`, or `--game AE` with both discs, writes it and nothing else does; no build reads it, and the site is served none of it.
  It is a function of the discs, the sequence files of their levels among them, and of the decomp's cached names, the rows a table of effects and a class's table are found by, the types of record and the words for the types of object ([decomp.md](decomp.md)), so a second run writes the same bytes, and it is checked as a build is:
  a run into a scratch `--out`, then `cmp` against the committed file.
- `levels/**` and `sitemap.xml`:
  generated **and committed** search-engine surface — one plain HTML page per level plus the `/levels/` index, each deep-linking into the viewer, and the sitemap naming them all.
  Emitted by `node tools/levelpages.js` (no disc) from `map_data_{ao,ae}.json` + `annotations.json`, reusing the viewer's own bare-Node modules for names, play order and demo exclusion; never hand-edit.
  - Deterministic over its inputs, and `tests/unit/levelpages.test.js` byte-compares the committed files against a fresh emit — so a rebuild or an `annotations.json` edit needs a re-emit in the same commit, and CI fails until it happens.
  - The pages are content, not redirects: a crawler indexes a redirect's destination with the `#` fragment dropped, so a redirecting stub would collapse into the homepage.
  - They live nested under `levels/` on purpose — an HTML page reaches the worker's shell rule only at the site root, and nothing else that rule matches (the `js/`/`css/` trees, the named icons) lives here — so no level page can enter or displace the shell cache, and the pages stay out of the offline story entirely.
- Static site files that are not the viewer or its data (all in `public/`):
  `favicon.svg` (source of truth for the icon;
  `favicon-96.png` and `apple-touch-icon.png` are rasterized from it), `og-image.png` (1200×630 social card, rendered by `tools/ogcard.swift` — edit the script and rerun it, don't touch the PNG directly), `404.html` (the not-found page — self-contained, every URL on it root-absolute, since Pages serves it at whatever missing address was asked), `site.webmanifest`, `robots.txt`, `CNAME` (oddworldmap.com).
  - Regenerate the icon PNGs from the SVG if the icon changes (a CoreGraphics Swift script was used; any SVG rasterizer works).

## `python3 tools/build_map.py`

- A build reads raw 2352-byte-sector disc images, the `.bin` of a `.cue/.bin` dump:
  `--game AO --disc <image>` for Oddysee, `--game AE --disc <disc 1> <disc 2>` for Exoddus, and `--levels R2,R6` for a subset while iterating.
  `--disc` can be omitted where `$ODDWORLD_DISC_AO` / `$ODDWORLD_DISC_AE` point at the images, `$ODDWORLD_DISC_AE` holding both discs separated by `:` (the PATH separator:
  `ODDWORLD_DISC_AE="…/Exoddus (Disc 1).bin:…/Exoddus (Disc 2).bin"`).
  It writes the game's `map_data` file, its cams and masks, its sprite sheets and the sidecars beside them, all committed ([CLAUDE.md](../CLAUDE.md)'s Source vs generated names each), and a rebuild re-emits the level pages with `node tools/levelpages.js` in the same commit.
  The game's sound is no part of it: `--emit-sound` writes that, from the same images, and exits.
  The script needs Python 3 at the floor CLAUDE.md names and, for `cam2rgba`, a C++17 compiler.
- `cam2rgba` is compiled automatically on first run;
  [`oxipng`](https://github.com/oxipng/oxipng) must be installed at exactly `OXIPNG_VERSION` ([tools/oddmap/image.py](../tools/oddmap/image.py)), which `ensure_oxipng` checks before a strip is decoded:
  `brew pin oxipng` keeps Homebrew's copy where it is, and `cargo install oxipng --version 10.2.1 --locked` installs the pinned release outright.
  - Every emitted PNG is losslessly recompressed with `-o 2 --strip safe --force`, and the bytes are oxipng's alone — the builder hands it plain RGBA8 and it chooses the colour type, the palette and the filters, the `--force` keeping a file it cannot shrink from staying the raw write, whose deflate stream is CPython's zlib's — so they move between its releases:
    10.2.0's indexed-image work re-encoded 364 of the 1130 masks the 10.1.1 tree held, pixel-identical, and left every RGB cam alone.
  - A bump is the Prettier rule — move the constant and `--reencode-images` the tree in a commit of its own — and `test_image.py` re-emits the committed masks and a sample of the cams at the pin wherever an oxipng is on PATH (never in CI, which has none), so a tree and a pin that disagree fail the suite on the machine that would build;
    an oxipng off the pin fails it outright rather than skipping, refused as the builder would refuse it.
- The pipeline is byte-deterministic.
  To verify builder changes, build into a scratch dir with `--out` and `cmp` the data file (and spot-check PNGs) against the committed outputs.
- `--levels X,Y` subset builds merge into the existing data file — they do not clobber other levels.
- Existing cam PNGs are skipped for speed, so a level whose decode previously half-completed keeps stale outputs; delete `public/cams/<game>/<LEVEL>/` for a clean rebuild of that level.
- A camera's foreground is written beside it, one mask per render layer its FG1 blocks draw on (`<cam>_fg<layer>.png`, the layer from `games.py`'s `fg1_layers`), and only by the decode that writes the camera;
  its data entry lists them as `masks: [[layer, path], …]` from the files present, so a reused camera keeps the masks its decode wrote.
- `python3 tools/build_map.py --reencode-images` re-emits every PNG under `--out/cams` from its own pixels through `write_png` at the pinned oxipng and restamps `CACHE_NAME`, no disc needed:
  the committed pixels are the builder's own raw input, and `read_png` reads them back from whatever colour type oxipng reduced them to.
  It is the encoding half of a rebuild, so it is what re-encodes the tree when the oxipng it encodes with moves, and a scratch `--out` holding no worker stamps nothing, like a build.

## Releases

- `tools/data/releases.json` is **hand-curated** and describes every retail release of the two games beside the base the map is built from (Oddysee's third US pressing, Redump's Rev 2, and Exoddus's US release):
  per game its `base` and its `releases`, each release under its code, the two letters of the country its Redump entry is tagged with (`eu` for the English European edition, `jp`), a US pressing other than the base taking `us` and its revision (`us-r0`, `us-r1`).
  Each names its discs by Redump entry, byte size and SHA-1, its executable, title and language, the code page its messages read through (`cp437`, or `own` where a hand-curated table names the characters of the release's own glyphs), whether the site carries it (a release it carries also has the note its switch shows) and any verdicts on cameras.
  - Each game lists its releases in the order the switch offers them after the base, the same in both:
    any other US pressings newest first, then Europe and Japan, then the European editions by country name.
  - `releases.py`'s `check_table` holds the shape, and `test_releases.py` runs it over the committed file and holds the order.
  - A release's images are known by their SHA-1s, never by their names:
    `release_images` takes them from `--disc`, from `$ODDWORLD_DISC_<GAME>_<CODE>` (`$ODDWORLD_DISC_AO_US_R0`) or by searching a directory for files of a listed size whose SHA-1 matches, and refuses an image that is no disc of the release.
- What a release's executable says beyond its code is read by its shape in [tools/oddmap/exe.py](../tools/oddmap/exe.py), since every release links differently.
  Over the base discs the path records agree with every chunk `audit_path_meta` reads, where the decomp's PC tables are off in twelve Oddysee rows.
- `python3 tools/build_map.py --game AO --census` compares every release of the game with the committed base, layer by layer, and prints what differs, writing nothing;
  `--release eu fr` limits it to those codes, `--releases-dir` names a directory the images are found in by their SHA-1s, and where `$ODDWORLD_DISC_AO` names the base's images the report adds how far each release's code is from the base's, addresses masked.
  `--release eu` without `--census` writes that release's overlay.
  Either way the release is read off its own discs and the base off the committed tree (the data file, the cameras' pixels through `read_png`, the masks, the sprite and message sidecars), so no base disc is needed, and the output is a function of the release's discs and the committed base, byte-deterministic as the base build is.
  - [tools/oddmap/release.py](../tools/oddmap/release.py) does the comparing and nothing in it names a release.
    Objects are aligned per camera by type and written as the edit sandbox's deltas over the base object's key, `Name@x1,y1` numbered `#n` where the pair repeats in the path:
    a changed field's final value, a moved object's whole rect, `removed`, or an added `+n` entry carrying its type, rect, fields and `after`, the identity of the object it follows in the release's list, since the brains seed their dice from an object's place in it;
    a release that lists the base's objects in another order fails the build, so the base's order with each addition after its `after` is the release's own.
  - A release's camera is its own where it looks different or its foreground's coverage differs; elsewhere the base's art stands.
    Oddysee's `camera_gate` is none, so any difference in the art or the masks counts;
    Exoddus's is a window measure of 16 (the largest change, over every 4×4 window, of the window's mean luma), and a camera within `camera_margin` of it fails the build until the release table records a verdict for it.
  - A sprite family any of whose animations differs ships whole on a sheet of its own, with every animation drawn from it, so an animation the base's table gains in that family means building the release again;
    a test over the committed overlays fails one that lacks it.
  - The overlay is `public/release_<game>_<code>.json` and its art lies under `cams/<game>/<code>/`, every image named for its pixels and kept out of `CACHE_NAME`'s stamp as the sprite sheets are;
    whatever else lies under that directory goes when the release is rebuilt.
  - `public/releases.json` lists the releases the site carries beside each game's base, with the names, titles, languages and notes the release table gives them, so the page can offer a release before fetching its overlay.
    It is written from the table alone, by every build, every `--release` and `--emit-field-data`, and a test re-emits it and holds every release it lists to a committed overlay.
