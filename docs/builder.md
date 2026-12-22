# Builds and the site's other generated files

What a build writes and how one is run and checked.
The generated files:
the `messages_*` tables, the sprite sheets and their animation table, the index of a game's sound with the banks' files, bodies and sequences it names, what of the catalogue ships and what puts a body on the site, the file of the census of the games' calls for a sound, the level pages and sitemap, and the static files beside them.
A disc build: the pinned oxipng and `--reencode-images`, scratch builds and `cmp`, subset merges and skipped PNGs.
And the releases: the release table, what is read off a release's executable by its shape, the comparison of every release with the base, and the overlay a release ships as.

- `messages_{ao,ae}.json`:
  generated **and committed** viewer sidecar holding the game's own message tables, one array per table indexed by the id an object carries (`{"lcd": ["", "The profits justify the means.", …], "hintfly": [...]}`).
  AO carries both tables; AE has no HintFly.
  Oddysee's also holds `alphabet`, the letters its hint flies spell their messages in, indexed by a message's code less 0x41:
  each letter its dots as hex, a byte a dot, the high digit its column and the low its row on a 16×16 grid, in the order the flies take them.
  - Read **off the discs**, unlike the sidecars derived from the decomp alone, so it is written by a normal build rather than by `--emit-field-data`.
    The decomp carries both LCD tables in source, but those are the PC build's and differ from PS1's in wording, not only in button names:
    PSX AO 52 ends "while you run" where PC adds "using [Run]", and PSX AE 73 spells out a two-button combo where PC names a dedicated key.
  - Each table is a pointer array plus a 4-byte-aligned string blob compiled into the **level overlays** (`*.OVL`), not into the executable, and duplicated identically into every overlay whose level needs it.
    `write_messages` extracts every copy from the overlays the game's paths load, which the executable names through its file table (Oddysee's `C1.OVL` and `D6.OVL` and Exoddus's `TL.OVL` are on the disc and loaded by no path, and some releases' `D6.OVL` and the Italian Exoddus's `TL.OVL` are another build's), and requires them all to agree, so the per-level question is re-answered on each build rather than trusted from one reading.
  - The tables are found by their shape, so no release's wording is needed to find them.
    An LCD table is the one whose entry 1 is the first string opening on a run of 31 of the font's space (`lead_table`), which also gives the address every overlay of a build loads at;
    a hint fly table is the run of exactly its length of pointers to text at that address, naming more than half as many strings as it has slots (`pointer_tables`).
    `string_table` finds either from a string it holds, by the run of gaps between the first strings, and believes it only if the slot past its declared end points nowhere, which is what makes the length self-proving.
  - The alphabet is found by its shape as well (`alphabets`, read as hex by `letter_tables`), with no length given, since a release's may hold any number of letters.
    A letter is a record, the count of its dots and then the dots, zero-padded to a word;
    the records lie end to end and the table opens where the last one ends, its first word naming the record they run from, and it runs on for as long as each word names one of them, in whatever order and however often.
    A table that leaves one of its records unnamed fails the build rather than reading short, as does one that stops at a word naming a record lying before its first, and so does an overlay carrying the hint fly table with no alphabet beside it, or with more than one, and a message spelling a letter past its alphabet's end;
    a code below the first letter is no letter at all and passes.
    What the shape cannot see is a record lying past the table, which reads short, and a second table of pointers to the same letters straight after the first, which reads as more of it;
    a short read fails only where a message spells past it.
    Any run of records abutting the letters and named by the word after the table counts as letters the table left out, so a build that lays such a run there is refused too.
    The viewer takes a release that names its hint flies' letters (`chars.hintfly`) to carry an alphabet of its own, which holds wherever its letters run past the base's.
    Over the base discs the shape finds the same 26 letters in each of the 11 overlays that carry the hint fly table, and nothing in any other overlay of either game.
  - Messages keep the font's button-command code points (0x08-0x13) rather than any name for them: the viewer owns the naming, as it owns the enum transforms.
    A code outside that set fails the build.
    The 31-space scroll-in lead every LCD message opens with is stripped at emit.
  - `message_json` writes those codes `\u00XX`, because json's shorthand would put `\n` and `\t` mid-sentence where they read as whitespace.
    It rewrites only a shorthand whose backslash is no escaped one, since a release's font may draw a glyph at the backslash's code (the Japanese Oddysee's does).
- `sprites_{ao,ae}.json` and `cams/{ao,ae}/sprites/<family>.<name>.png`:
  generated **and committed** sprite sheets, one per family, and their animation table, written game-wide by a normal build off the discs:
  one copy of every animation the Objects-as-themselves toggle can ask for, named as in [tools/data/sprite_anims.json](../tools/data/sprite_anims.json) (`Slig_Idle`, `bg:6016` for a camera-resident background animation, `Mudokon_Chisel@BlindMud` for a palette variant and `AE_Rope@NECROPE` for a file one), with its hold count, loop flag, loop start and per frame the family whose sheet holds it, the rectangle, the engine's own frame offsets and the frame's bounding rectangle, the one the engine's collision tests read.
  The sheets sit under `cams/` so the worker's cache-first rule stores them beside the cameras, but outside the cache stamp:
  each family's sheet is named for the family and for its pixels and shape (`sheet_name`), all of a game's in its one `sprites/` directory, which the sidecar's `sheets` maps each family to, so a changed family reaches visitors under a new URL and leaves every other sheet and every stored camera in place.
  The build first removes whatever under the game's `sprites/` is no sheet of this build and then writes each family's sheet, so the directory only ever holds the sheets the sidecar names, and a family renamed only in case is written afresh where the filesystem ignores case;
  and a sheet named for pixels rather than bytes keeps its name through `--reencode-images`.
  The sidecar is fetched at boot when the view opens with the objects shown, else the first time the toggle turns on.
  The sidecar's `shared` names the families a path draws from wherever one of its records runs a brain, whatever its records' own: `Particles` and `Font`.
  The LCD screens' font is a family of its own, `Font`, its sheet an **index map** rather than texels:
  `LCDFONT.FNT`'s 4bpp texture with each texel's palette index in every channel, opaque throughout, since a screen colours its glyphs through palettes compiled into its own code and swaps them at every message end;
  the sidecar's `font` names that sheet, its size and the glyph table read off the executable, which the file does not hold ([docs/format-gotchas.md](format-gotchas.md) has the shape the table is found by).
  - `tools/data/sprite_anims.json` is **hand-curated**, like `annotations.json`: it names each animation's family and, per game, its file, resource id and ordinal in the chunk's table.
    The names are the relive beta's `AnimId` enumerators (`Zap_Sparks` the pinned master's, the beta filing that chunk as `ChantOrb_Particle_Small`) and the ordinals were solved from its PC byte offsets against the PS1 tables (the table region's layout is the same sequence of header sizes on both platforms, so several records in one chunk pin the alignment), then checked by eye;
    a name the discs cannot answer fails the build rather than shipping a hole, and so does one that names no family.
  - A family is a kind of creature or device with its palette and theme recolours (`Slig` with the Stockyards slig, `Door` with every level's doors), the story's three Glukkons each a kind of its own (`Aslik`, `Dripik`, `Phleg`).
    A camera's own animation (a `bg:` entry) goes with the others first held by the same path, in the game's level and path order, the family named for that path as its camera files are (`R1P15`);
    one an object draws (`BellHammer_Idle`, Oddysee's `RockSack_Idle`) goes with its kind.
    Every effect a brain gives off is on `Particles`, whichever family gives it off, so a second family giving one off never moves it between sheets.
    `Font` is the builder's own, and the build fails a family taller than one sheet holds.
  - A rebuild re-packs and re-encodes the sheet of every family it changes, every version of which history keeps, and every visitor storing artwork downloads that sheet again, while a family it leaves alone keeps its bytes and its URL;
    so a family's animations are gathered into as few rebuilds as possible, and a sheet may carry an animation before the rule or brain that draws it.
    `SHIPPED_AHEAD` in `tests/unit/sprites.test.js` names each such animation per game:
    the test fails a shipped animation that nothing draws and nothing lists, and a listed one that something draws, so an animation leaves the list in the commit that draws it.
  - A family's frames pack in the order of its animations' names, each animation kept whole on a shelf where it fits (`pack`), the sheet cut to its widest shelf, and identical frames within a family pack once, where they first appear, so a sheet reads in the order the sidecar lists it and is byte-deterministic through `write_png` like the cameras;
    a frame's alpha is 0, 254 or 255 (clear, the semi-transparency bit, opaque), and `--reencode-images` re-emits the sheets with the rest of the artwork.
    Each animation also carries its first frame's bounding rectangle, which the platforms stand by, and the Exoddus sidecar the path table's Abe starts, which the game places a few devices against.
    The sidecar also carries each path's collision-line links (`links`, the `previous` and `next` indices the engine's line following hops by, the same columns `tools/data/lines_*` holds) and the engine's random table, the one 256-byte run of the disc's executable holding every byte value once, which is how `read_dice` finds it without an address;
    it is read from every disc the build touched and the copies must agree.
- `sounds_{ao,ae}.json`, `sounds/{ao,ae}/banks/<BANK>.<name>.json`, `sounds/{ao,ae}/<name>.vb` and `sounds/{ao,ae}/<name>.seq`:
  generated **and committed**, a game's sound as far as the site serves it:
  the index a sound is to be voiced from, a file for each bank it names, a file for each sample body those name and a file for each sequence the index names.
  `python3 tools/build_map.py --game AO --emit-sound --disc <image>` writes them off the disc, `--game AE` with both of Exoddus's discs, and nothing else does, a normal build writing no sound.
  The index holds `format`, 6, what a loader may take for granted of it and of a bank's file, their shape as a loader reads it and what the port can play of what they carry, which a loader refuses where it knows another and which moves with either, a field a loader passes over moving it not;
  `game`, the key of the game it is of, `AO` or `AE`, which is whose law voices it;
  `volume`, the main volume the game's start hands its sound library;
  `reverb`, the preset its start sets the reverb to, `mode`, its row of the library's table of ten, `start`, its work area's start in eights of bytes, and `registers`, the 32 words it writes, each the word the SPU holds, under the published description's names in the SPU's order, which a level's depth sets the output volume of;
  `around`, the half-word the executable holds, or its start leaves where the start alone writes it, at each place a pitch can read off either end of the pitch table, by the place, under the table's 192 halves below none and over them from 192, as `voice.half` reads them, but for the places its code writes at by name once its start has run ([sound.md](sound.md));
  `levels`, each level's `bank` and its `reverb` depth by the level's short name, in the game's order, for the levels that have an archive, with `null` for one the executable holds no record of, and with them under `ender`, where an ender shares the level's archive, the ender's own `bank` and `reverb`, or `null`:
  a path plays through its level's bank, or through its level's ender's where it carries a `section`;
  `banks`, the file of each bank that keys a tone of a sound it carries;
  `sounds`, each sound by its id:
  its row as the disc's table has it (`block`, `program`, `note`, `volume`, `pitch_min`, `pitch_max`), or for a sequence its `file`, the chunk its levels' sequence files hold under its name, none where no bank keys it, and its `volume`, the one the table of sequences gives it, or for a note with no row its `bank`, `MONK`, the one a level's loader opens first and the census's calls of the note's player key it in, by the name its file has under `banks`, and its `program` and `note`, and the banks under which a record that makes it stands, with for a sound the map states those of the paths that build or place what states it, and no other, or for a note `MONK` alone, split into `in`, those whose file keys a tone of it, a sequence's of one of its notes where the sequence file of every place it is asked for in under the bank holds it, and `silent`, those where it keys none, and `recordings`, the banks of `in` grouped by the recording they hold, as [viewer-sound.md](viewer-sound.md) has the rule;
  and `unbuilt`, by type of those whose records a sound is asked by, an entry's own or a type its maker stands by, and then by level, the paths on which the map places one and whose factories make no object for it, as the committed census of the game's calls has them, which the console never builds;
  a type no call of the census belongs to, whose building it cannot tell, is taken as built wherever placed and has none.
  A bank's file holds `format`, `game` and `bank`;
  `tones`, each tone a carried row, a note or a sequence's note keys there once, its bank's whole 32-byte record under the reader's names, the reserved fields and the number its bank knows its body by among them, with `file`, the body its voice plays, and `repeat`, whether that body goes round;
  and `keys`, for each carried row's or note's program and note, `program/note`, the places in `tones` of the tones it keys, in the order the console keys them, rows and notes of one program and note sharing one.
  A bank's file is named for its bank and for the first twelve hexadecimal characters of its bytes' SHA-1, so a bank that changes reaches a visitor under a new name and one that does not keeps its name.
  What a port of the voice may take for granted of them, and what the emit refuses so that it may, is in [sound.md](sound.md).
  - **What ships is what the site's catalogue lists** (`public/soundcards.json`, [curated-data.md](curated-data.md)):
    every sound a call of an entry names, or each the dice pick its effect among, its id a row of the main table, as [decomp.md](decomp.md)'s cache has it, by its word and by its place where rows share the word, or a row of a class's table by the table's short name and its place, read off the discs' linked code where the census finds the table and at the length the discs hold it, which the emit links the game's code for only where the catalogue asks for such a row, or a sequence by its name, read off the executable's table of sequences and the levels' sequence files, which the emit reads only where the catalogue asks for a sequence, and asked for by that entry with its type.
    The emit reads an entry's sounds, its type, its condition, its places, the types and paths it names of its own, and where its maker stands, and never its label, its mark or its maker's name, so a label changes with no disc, where a call, a condition, a type or a stand changed asks for the emit again.
    Which sounds the map plays it reads off no entry:
    `tools/data/stated_{ao,ae}.json` list the sounds each game's brains and cycles state, each with the types whose records state it, written by `node tools/stated.js` from the statements themselves, and a listed sound no entry asks for fails the emit.
    `test_sounds_committed.py` holds each id the shipped catalogue asks for to one row of the main table, or to a row of a class's table within the length the committed census holds it at.
  - **What puts a body on the site** is four things together:
    an entry of the catalogue asks for a sound;
    the sound is asked for on a path, for a sound the map's brains and cycles state every path whose factories build a type that states it, by the committed census, since there the console's code makes the sound for an object an edit places, and every path on which the map places such a type, whatever its factories build, and for any sound a path on which the committed `map_data` file places a record of the entry's type, one the console builds and that meets the entry's condition in a place it is made in, or for a maker no record of which shows where it stands, a record of a type it stands by, or of one the entry names of its own where it names some, or a path the catalogue says its level's own code makes it on, the entry's own where it names some, whatever its condition, or for one standing everywhere but some places, any path of another, where no condition on a record's fields holds ([curated-data.md](curated-data.md));
    the path plays through a bank, which is its level's, or its level's ender's where the path carries a `section`;
    and the effect's row keys in that bank a tone that plays the body.
    A tone is in a bank's file only where a path that plays through the bank builds or places what states its effect or an object that asks for it stands under that bank, a body in the folder only where such a tone plays it, and nothing else of a bank is copied.
    So a stated sound is in each bank that keys it and that a path building what states it plays through, whatever the levels place:
    the Scrabanian Temple places no hint fly, a path of it builds them, and its bank's file has the hum's tone.
    And it is in no other:
    Rupture Farms' bank keys the hint fly's row and the menus' bank the two ticks of Oddysee's UXBs and Mines, no path that plays through either builds a hint fly, a UXB or a Mine, so the console makes none of those sounds there, and neither file has the tone.
    A record is taken to ask wherever it stands, whenever it asks, and of a sound the map does not state a visitor's edit is no part of the emit: a card offers it where the levels place what makes it.
    An id that names no one row of the main table, no row of a class's table the discs hold or no one record of the table of sequences fails the emit, a row past the table's length among them, as do a type the map places nowhere, a maker standing by such a type and a sound asked for under no bank, which would ship a row with nothing behind it;
    a sound whose row keys no tone under any bank its records stand under is carried silent in each, which a card says is called for but held by no level's sounds.
    A game the catalogue asks for no sound of is written nothing, which the tool says before it asks for a disc.
  - A body is the disc's own bytes:
    what its bank's table of sizes cuts out of the `.VB` ([format-gotchas.md](format-gotchas.md)), whole, in a file named for the first twelve hexadecimal characters of those bytes' SHA-1, as many as a sheet's name carries of its own;
    and a sequence is its chunk as its level's sequence file holds it, padding and all, named the same way.
    Five already tell apart the 660 bodies of the three base discs.
    A body several banks hold is one file, and two bodies that came to one name would fail the emit.
  - The emit first removes from `sounds/<game>/` whatever neither its index, its banks' files nor an overlay of the game beside it names, and any folder left empty, then writes each body and sequence, each bank's file and the index, so the folder holds what is named and nothing else, and says how many bodies and sequences it wrote and their bytes.
    A document names a file wherever one of its strings is the file's path, whatever key holds it.
    `tests/unit/sounds.test.js` holds the committed folder to exactly those files, and each file's name to its bytes.
  - A bank is read from every copy of its level's archive that holds it, over all the discs given, and the copies must agree.
    Exoddus's two discs hold every bank alike but two:
    disc 2's stub of `PV.LVL` lacks the vault's ender bank and disc 1 has no `BM.LVL`, so its emit takes both discs and refuses either alone, by the bank no archive given holds or by the level of the map no disc given has.
    A level that shares its archive with more than one ender, or with one while the executable has no record of its own, has no place in the index and fails the emit.
  - The emit is a function of the discs, the curated file, the decomp's cached rows, by which a table is found, the committed census of the game's calls, by which a path's factories build a type, the committed lists of the sounds the map states, and the committed `map_data` file, which it reads off the site whatever `--out` is, and a second run writes the same bytes.
    It is checked as a build is: emit into a scratch `--out`, where no overlay lies, then `cmp` the index and `diff -r` the folder against the committed ones.
    A rebuild of the map that moves an object of a curated type under another bank, a census written again that moves what a path builds, or a brain or a cycle that states a sound more is followed by an emit of the sound, and `test_sounds_committed.py` fails the committed index until it is, with no disc:
    it holds each sound to exactly the banks under which the committed map places what asks for it, a stated one with those of the paths that build or place what states it, and `unbuilt` to the committed census.
    `tests/unit/sounds.test.js` holds the lists of stated sounds to the statements, byte for byte, and every sound they name to each such bank of its game's index.
- `tools/data/stated_{ao,ae}.json`: generated **and committed**, the sounds each game's brains and cycles state, each id once, in order, with the types whose records state it, a sound a line.
  `node tools/stated.js` writes them from the statements (`SOUNDS` of the engine's kit, with no disc), and the emit of the sound reads them.
  `tests/unit/sounds.test.js` byte-compares them with a fresh emit, so a statement of a sound no other states means running the tool, and then the emit of the sound, in the same commit.
- `tools/data/sound_calls_{ao,ae}.json`:
  generated **and committed**, the census of the calls each game's code makes for a sound effect or a sequence ([sound.md](sound.md) has what a row holds, [ps1-soundcalls.md](ps1-soundcalls.md#the-census-of-the-calls-for-a-sound) how it is read).
  `python3 tools/sound_calls.py --game AO --disc <image>`, or `--game AE` with both discs, writes it and nothing else does; no build reads it, and the site is served none of it.
  It is a function of the discs, the sequence files of their levels among them, and of the decomp's cached names, the rows a table of effects and a class's table are found by, the types of record and the words for the types of object ([decomp.md](decomp.md)), so a second run writes the same bytes, and it is checked as a build is:
  a run into a scratch `--out`, then `cmp` against the committed file.
  `test_soundcalls_committed.py` holds the committed files to the bytes a run writes of what they hold, each row to its routine's arguments, the rows to their order and their counts, every effect they name to the cached row of the decomp's, each sequence they name to its volume and the files that hold it, and each class's table to its length and to the decomp's rows.
- `levels/**` and `sitemap.xml`:
  generated **and committed** search-engine surface — one plain HTML page per level plus the `/levels/` index, each deep-linking into the viewer, and the sitemap naming them all.
  Emitted by `node tools/levelpages.js` (no disc) from `map_data_{ao,ae}.json` + `annotations.json`, reusing the viewer's own bare-Node modules for names, play order and demo exclusion; never hand-edit.
  - Deterministic over its inputs, and `tests/unit/levelpages.test.js` byte-compares the committed files against a fresh emit — so a rebuild or an `annotations.json` edit needs a re-emit in the same commit, and CI fails until it happens.
  - A page's screen is its entry path's first stored camera, unless the emitter's `SCREEN_OVERRIDES` table pins another as the level's face;
    a pin naming a level or screen the data doesn't hold, a pin on the default pick, or a page screen without artwork all fail the emit rather than standing stale.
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
  Every emitted PNG is losslessly recompressed with `-o 2 --strip safe --force`, and the bytes are oxipng's alone — the builder hands it plain RGBA8 and it chooses the colour type, the palette and the filters, the `--force` keeping a file it cannot shrink from staying the raw write, whose deflate stream is CPython's zlib's — so they move between its releases:
  10.2.0's indexed-image work re-encoded 364 of the 1130 masks the 10.1.1 tree held, pixel-identical, and left every RGB cam alone.
  A bump is the Prettier rule — move the constant and `--reencode-images` the tree in a commit of its own — and `test_image.py` re-emits the committed masks and a sample of the cams at the pin wherever an oxipng is on PATH (never in CI, which has none), so a tree and a pin that disagree fail the suite on the machine that would build;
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
  Each game lists its releases in the order the switch offers them after the base, the same in both:
  any other US pressings newest first, then Europe and Japan, then the European editions by country name.
  `releases.py`'s `check_table` holds the shape, and `test_releases.py` runs it over the committed file and holds the order.
  - A release's images are known by their SHA-1s, never by their names:
    `release_images` takes them from `--disc`, from `$ODDWORLD_DISC_<GAME>_<CODE>` (`$ODDWORLD_DISC_AO_US_R0`) or by searching a directory for files of a listed size whose SHA-1 matches, and refuses an image that is no disc of the release.
- What a release's executable says beyond its code is read by its shape in [tools/oddmap/exe.py](../tools/oddmap/exe.py), since every release links differently:
  the path table through the records naming each path's BLY file (each pointing at its path data and its collision record, laid out per game by `games.py`'s `path_record`), the overlays each path loads through the executable's file table ([format-gotchas.md](format-gotchas.md) has how a record names them), and the frame rate from the `VSync(2)` every frame flips on and the one `SetVideoMode` call, 0 for NTSC's 30 Hz and 1 for PAL's 25.
  Over the base discs the path records agree with every chunk `audit_path_meta` reads, where the decomp's PC tables are off in twelve Oddysee rows.
- `python3 tools/build_map.py --game AO --census` compares every release of the game with the committed base, layer by layer, and prints what differs, writing nothing;
  `--release eu fr` limits it to those codes, `--releases-dir` names a directory the images are found in by their SHA-1s, and where `$ODDWORLD_DISC_AO` names the base's images the report adds how far each release's code is from the base's, addresses masked.
  `--release eu` without `--census` writes that release's overlay.
  Either way the release is read off its own discs and the base off the committed tree (the data file, the cameras' pixels through `read_png`, the masks, the sprite and message sidecars), so no base disc is needed, and the output is a function of the release's discs and the committed base, byte-deterministic as the base build is.
  - [tools/oddmap/release.py](../tools/oddmap/release.py) does the comparing and nothing in it names a release.
    A release is read over the levels the base draws, so a level the base stubs out (the test level some Exoddus discs carry) stays out of its fonts and sprites.
    A path is read at its release's own path record;
    a grid that differs from the base's fails the build, as does an Exoddus path whose Abe start does (the path data carries one, which the overlay has no field for, and every Exoddus release in the table keeps the base's), and so does an object its release's index table lists under another cell than its game's filing rule (`filed_by_midpoint` in `games.py`).
    Objects are aligned per camera by type and written as the edit sandbox's deltas over the base object's key, `Name@x1,y1` numbered `#n` where the pair repeats in the path:
    a changed field's final value, a moved object's whole rect, `removed`, or an added `+n` entry carrying its type, rect, fields and `after`, the identity of the object it follows in the release's list, since the brains seed their dice from an object's place in it;
    a release that lists the base's objects in another order fails the build, so the base's order with each addition after its `after` is the release's own.
    A path whose collision lines or their links differ at all carries both whole.
    A camera the release drops maps to `null`.
  - A release's camera is its own where it looks different or its foreground's coverage differs; elsewhere the base's art stands.
    Oddysee's `camera_gate` is none, so any difference in the art or the masks counts;
    Exoddus's is a window measure of 16 (the largest change, over every 4×4 window, of the window's mean luma), and a camera within `camera_margin` of it fails the build until the release table records a verdict for it.
  - A camera of the release's own ships as patches over the base's screen:
    the release's pixels over each 8-connected group of the 16×16 macroblocks it changes (`changed_blocks`, `patch_rects`), but for a group whose rectangle lies inside another's, which already carries its pixels, each patch a PNG named for its camera, its place and its pixels (`<cam>_<x>_<y>.<hash>.png`), so two patches of a camera at one corner fail the build, with every mask whole, cut from the release's pixels.
    Without a gate a block changes where any of its pixels differs, so a patched Oddysee screen is the release's own pixel for pixel;
    with one, where a window over it measures at least the gate less its margin, the most the margin test lets a camera that only re-encodes measure, so the base's encode stands in only for what a re-encode alone could change.
    The search then runs again over the screen the patches compose (`patch_cover`), taking in the blocks under any window that still reaches that measure, until none does, since a window across a patch's edge sums the change on both of its sides, and noise that cancelled there stands alone once the patch draws one side.
    A camera the base lacks, or whose patches would cover all of it, ships whole.
  - A path reads the message table compiled into its own overlay, and a release can carry differing copies:
    the release's table is the one most paths read, and a path whose overlay says otherwise carries its differing entries (`release_messages`).
    A release's alphabet goes with its tables, whole under `messages.alphabet` where it differs from the base's at all, and every overlay's copy of it must agree.
    So must the numbers the overlays' hint flies lay their words out and hold them by, which are read off their code (`spellings` in [tools/oddmap/hintfly.py](../tools/oddmap/hintfly.py);
    [ps1-hintfly.md](ps1-hintfly.md) has how) and go under `messages.spelling`, each where it is not the base's:
    `dot`, a step of a letter's grid in 16.16, `letter`, a letter's cell, and `hold`, the timer on a word.
    The base's are `BASE_SPELLING` there, and the viewer's brain spells by the same where an overlay carries none.
    Abe a GoGo carries all three, and no other release any.
  - A sprite family any of whose animations differs ships whole on a sheet of its own, with every animation drawn from it, so an animation the base's table gains in that family means building the release again;
    a test over the committed overlays fails one that lacks it.
  - A release's LCD font is the largest of its levels' textures, every other one held to be its corner (the Japanese Exoddus cuts a strip of digits for the levels without a screen).
    Its glyph table is the one the executable sets the font of kind 2 up with (`lcd_glyph_table`), and how each code reaches a glyph is read by running the release's own text measuring routine over every byte (`text_codes`, a small R3000 interpreter):
    a code's entry, a space, or, for a byte opening a two-byte code, the entry each second byte reaches.
    The font ships where its texture differs, and with its glyphs and codes where a code a message uses reaches another glyph than the base's port draws for it;
    the glyph table is cut after the last entry a message reaches, and a font carrying codes records the code its messages' scroll-in lead runs in (`lead`), since the Japanese Exoddus's is `0x02` and its `0x20` a glyph.
  - A release whose code page is its own carries `chars`, built by `own_chars` from `tools/data/codepage_<game>_<code>.json` ([docs/curated-data.md](curated-data.md)):
    per table the character of each glyph its LCD messages reach and of each letter its hint flies spell, by index.
    The build fails a table naming another font's glyphs, one missing a glyph or letter a message reaches, and one naming a glyph or letter none reaches, so a rebuild that moves what a message draws cannot ship a stale reading.
    Such a release's messages may use any code below a space, which its own font draws as glyphs.
    A release reading through IBM 437 carries `chars` for its hint flies alone, and must wherever they spell past Z:
    the engine spells a fly's message with the letter its code less 0x41 names, so a code page's reading holds only as far as the base's alphabet runs, A to Z, and the build fails such a release with no table naming its letters.
  - The overlay is `public/release_<game>_<code>.json` and its art lies under `cams/<game>/<code>/`, every image named for its pixels and kept out of `CACHE_NAME`'s stamp as the sprite sheets are;
    whatever else lies under that directory goes when the release is rebuilt.
  - `public/releases.json` lists the releases the site carries beside each game's base, with the names, titles, languages and notes the release table gives them, so the page can offer a release before fetching its overlay.
    It is written from the table alone, by every build, every `--release` and `--emit-field-data`, and a test re-emits it and holds every release it lists to a committed overlay.
