# The relive_api export

The level editor's JSON export:
the traps in the `tools/data/{relive,lines}_*` caches it draws on, the exporter with what it withholds, what it fills in and how a reference export is known to differ, the digests that hold the page's port to it, and the oracle the export answers to, relive_api's own reader, with how each tool is run.
What the `relive_export_*` sidecar carries and when the page fetches it are said where they are done, by `write_relive_export` in [tools/oddmap/emit.py](../tools/oddmap/emit.py) and `loadEditorData` in [js/data/data.js](../public/js/data/data.js).

- `tools/data/relive_ao.json` / `relive_ae.json`, the cached relive_api schema, name each object type by its CTOR literal (relive's `object_structures_type`), not always the name `map_data` carries:
  our `LCD` is relive's `LCDScreen`, our `Switch` its `Lever`.
  Same cache discipline as the decomp caches in [docs/decomp.md](decomp.md): re-parsed only when deleted, from the pinned checkout alone.
  - Property words come from computed struct layouts, never from the ADD order, because the two disagree exactly where a member name lies about its offset — `WordAudit` in `tools/tests/test_relive_export.py` pins the full set of such liars, so a new one fails a test instead of shipping wrong words — and a layout correction that answers one spends its entry there.
- `tools/data/lines_ao.json` / `lines_ae.json` hold the collision links, per level and path, written off the disc by a normal build and kept out of `map_data`, the dataset first paint waits for.
  - A release whose lines differ from the base's carries their links whole beside them, every column in the same order (`path.release.links`), and the export of such a path joins those rather than the base's rows, which would name another list of lines.
  - A subset build merges into the file the way `map_data` does, and a scratch `--out` takes its own copy rather than the committed one, so a verification build can `cmp` it.
- `python3 tools/relive_export.py --all --out <dir>` — every path as relive_api v4 JSON, the AliveTeam level editor's format, from the committed map data and caches alone (no disc, no site change):
  the cross-check artifact that lets our extraction be diffed against relive_api's own reader.
  - Which camera an object is listed under is the path chunk's own index table to answer, and the games answer it differently: Oddysee places a rect by its top-left corner, Exoddus by its midpoint.
    Read off the index table over both archives, each rule is exact on its own game's 5,625 and 10,602 objects where the other misplaces 3 and 835:
    the rects whose corner and midpoint fall in different cells, a subset of those straddling a boundary, mostly zones.
    `bucket_cells` follows the game's own rule, as the viewer's `filedCell` does; `tlvCell` is a separate question and keeps the corner in both.
  - A property whose value the archive doesn't hold fails the run with a manifest and withholds that path's file — relive's importer *aborts the process* on a missing numeric key, so an incomplete file must never look whole;
    `--allow-incomplete` writes it anyway, manifest printed the same.
  - `EXPORT_VALUE_FALLBACKS` in [tools/oddmap/relive.py](../tools/oddmap/relive.py) carries the words relive reads that the archive doesn't capture, printed on every run and spent loudly once a rebuild archives the word — except MovieHandstone's, the meaningless high half of an s32 the archive drops by design, which stays;
    `ExportSweep` pins the set, so a new gap fails a test rather than shipping as a silent zero.
  - `python3 tools/relive_verify.py --dump-lvl AO R1 <out.LVL>` writes the LVL the reference exporter is pointed at, its path data the disc's own bytes and its `.CAM` directory names one letter off so relive cannot open a camera.
    That is not tidiness:
    `CamConverter` tells an AO cam by the Bits payload's strip sizes, a test no PS1 cam passes, so it reads every PS1 cam's FG1 in AE mode, and that reader `ALIVE_FATAL`s on an LZ-compressed sub-stream, which the discs open in both games.
    A camera it fails to find costs only the artwork, which the diff never reads; a camera it finds costs the whole document.
  - Known divergences from a reference export of the same path:
    instance-name counters can order differently, and the reference's schema arrays are unordered_map-ordered on its side, so any diff must compare structurally, never by byte — `tools/relive_diff.py` is that comparison, holding the fallback-filled values and AE's `num_muds_in_path` — the reference indexes the mud table by the path index it was handed, the engine and our export by level id — as counted non-fatal classes.
  - `--digests <file>` writes one canonical-form sha256 per path instead, which is what pins the page's exporter to this one.
    [js/model/reliveexport.js](../public/js/model/reliveexport.js) is that port — the same joins over the same caches, reached through the `relive_export_*` sidecar — and neither language can run the other, so both answer to `tests/fixtures/relive-digests.json`:
    `tools/tests` regenerates and byte-compares it, `tests/unit/reliveexport.test.js` hashes every document against it.
    `canonical` is the shared byte form (keys sorted, no whitespace), exact because no value in a document is a float or non-ASCII.
- `python3 tools/relive_verify.py` — the exporter's oracle:
  exports every path and runs each document through relive_api's **own** JSON reader (`tools/relive_check`, a shim CMake project over the checkout's `Source/Tools/relive_api` directory alone, which is self-contained and SDL-free unlike the decomp's root project), failing on any exception or silently remapped enum label.
  - Needs cmake and the checkout at the pin (`pinned_checkout` refuses any other, and the five submodules the shim compiles against have to sit at their recorded commits);
    every run re-drives the build into `~/.cache/oddworldmap/relive_check` — a no-op when nothing changed, and a build dir stamped with another revision, or configured from another checkout of this repo, is wiped first, so neither a re-pin nor a second checkout is judged by the old binary — and outside the repo on purpose, since a binary written into a synced working tree can lose its code signature under it and the kernel kills it on launch.
  - Each document is checked in a subprocess of its own, because relive aborts the whole process on a missing numeric property.
  - The shim points easylogging at nothing but stdout on the way in:
    `ELPP_NO_DEFAULT_LOG_FILE` leaves the logger with file output on and no file to write to, so relive's first warning would dereference a null stream, and its diagnostics are the only thing that names the record behind a `WrongTLVLengthException`.
  - CI clones the pin but never builds the harness (no cmake step, no submodules), so the unittest suite stays the CI gate.
