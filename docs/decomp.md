# The decomp: pinning, caches, field types and labels

The pinned checkout of the decompilation and the caches parsed from it, the path tables, the objects' field layouts, the enums, the tables of sound effects and the calls for a sound, with what a re-pin takes;
the `field_types_*` and `enum_labels_*` sidecars emitted from them;
that a quirk of the decomp is corrected in the builder and never in the checkout;
what is read off a path chunk where the decomp's tables, the PC build's, say nothing of a level or the chunk contradicts them;
and the second pin `paths.py` holds, `NUGGET_COMMIT`.

- `field_types_{ao,ae}.json`: generated **and committed** viewer sidecar mapping each object type to its enum-typed fields' game types (`{"Slig": {"start_state": "Path_Slig::StartState", …}}`).
  - Derived from the decomp alone (no disc) via `build_map.py --emit-field-data`, and re-emitted on every normal build so it stays in sync.
  - Correct a quirk of the decomp in the builder, a field typed against its meaning in `_FIELD_TYPE_OVERRIDES` of [tools/oddmap/emit.py](../tools/oddmap/emit.py), never by patching the local `alive_reversing` checkout — a patch would make the emit unreproducible from a clean tree;
    fixing it upstream and re-pinning is the path to retiring an override.
- `enum_labels_{ao,ae}.json`:
  generated **and committed** viewer sidecar mapping each enum game type to its `{value: text}` labels (`{"DoorStates": {"0": "open", "1": "closed", …}}`), so enum fields render as words without the viewer hand-maintaining them.
  - The sweep's whole result is cached in `tools/data/enums_{ao,ae}.json` under the pathdata/objects discipline (re-parsed only when deleted), so the emit — and CI's byte-comparison of the committed sidecars — runs from the committed tree alone.
    It caches every swept type, not just the used ones, so an override or schema edit never needs the checkout to re-emit;
    regenerating does, and a checkout missing a swept tree fails rather than sweeping thinner.
    What is cached is the parse's finished output, so an edit to the label code itself (`_derive_label`, `_VALUE_TYPES`, the curation regex) stales the cache the way an upstream re-pin does — delete it and regenerate;
    the freshness test is what tells, and CI runs it against a clone of the pinned revision, so a stale cache cannot ship unnoticed.
  - Per game — the same type's values can differ (Slig `start_state` 5 is `falling to chase` in AO, `unused` in AE).
- `tools/data/pathdata_ao.json` / `pathdata_ae.json`:
  cached level/path tables and TLV type enums parsed from the alive_reversing decompilation, used as-is by builds and only re-parsed when the cache file is deleted — which needs an `alive_reversing` checkout:
  the one `$ODDWORLD_DECOMP` names, else a sibling directory of this repo (`REPO` in [tools/oddmap/paths.py](../tools/oddmap/paths.py), which every decomp read resolves through).
  A set variable is believed outright, so a wrong path fails rather than falling back to the sibling.
  - The checkout is expected at `DECOMP_COMMIT` (beside `AO_COMMIT` in [tools/oddmap/paths.py](../tools/oddmap/paths.py)):
    every cache was parsed from `e2badb8df` except the AO path tables, which come from commit `c1ba4c6c8`, and a test holds this file to both ids.
    - Only AO's path tables come from the older `AO_COMMIT`, through `git show`, so the clone has to hold both commits: a shallow one is refused before any parse, and fails the freshness tests' AO read.
    - The freshness tests compare content and never the revision, so a checkout elsewhere that parses identically passes;
      their message names both revisions, because the usual cause of a difference is the checkout having moved rather than the cache being wrong, and "delete it to regenerate" would then re-pin shipped field types unnoticed.
    - A re-pin is one commit:
      move `DECOMP_COMMIT`, delete and regenerate the caches, retire any override or correction the new revision spends, re-emit the sidecars, and run `npm test` as well as the Python suite, the sidecars feeding the Node tests.
    - `paths.py` holds one more pin, `NUGGET_COMMIT`, with `NUGGET_ENV` and `NUGGET` beside it:
      the revision of the checkout whose captures the SPU's model is compared with, found as this one is, by `$ODDWORLD_NUGGET` or as a sibling directory of this repo.
      Nothing is parsed or cached from it, and [ps1-spu.md](ps1-spu.md#the-spus-arithmetic-and-its-check) has what it holds and what a re-pin of it takes.
  - The decomp tabulates nothing for AO's `S1`, so `discover_path_meta` reads that grid off the path chunk instead.
  - `audit_path_meta` answers the opposite case: a level the decomp *does* tabulate, whose numbers the PS1 chunk contradicts.
    The tables are the PC build's, and two Oddysee paths differ from it by a collision line — `R1 P20` has one the table does not count, `R6 P6` one it counts that is really the first object record — which slides the object region and puts the index table 20 bytes from where `idx_off` says.
    The chunk settles it: the table ends the chunk at 4 bytes a cell, its entries are offsets from the object region, and only the true count puts that region where every entry starts a record.
    - Everything else the tables carry lands on both builds, every object record of both discs' walking clean, so this is a correction, not a reason to stop believing the tables.
      The one other PS1/PC divergence measured is `RingCancel`, whose PS1 record is 28 bytes to the decomp struct's 24 (4 payload bytes, zero on all 10 placements);
      it sits inside the object region, so it moves `idx_off` alone and the walk never notices.
- `tools/data/objects_ao.json` / `objects_ae.json`:
  cached per-type field layout (`[payload word, snake_case name]` per field, plus a third element — the field's game type — where the decomp declares an enum/Choice/Scale rather than a bare int), parsed from the relive_api CTOR blocks (`Source/Tools/relive_api/Tlvs{AO,AE}.hpp`) by `parse_object_schema`.
  - Same cache discipline as pathdata (re-parsed only when deleted).
  - A correction of `_SCHEMA_LAYOUT_CORRECTIONS` in [tools/oddmap/schema.py](../tools/oddmap/schema.py) reaches the `field_types` sidecar on any `--emit-field-data` run but the names in `map_data` only at a disc rebuild, so the two can disagree until one runs.
  - A field the CTOR reads as an arm of a union takes the arm's type, so AO's two wells read one inherited union word differently: an express well's is a level, a local well's a bare offset.
- `tools/data/effects_ao.json` / `effects_ae.json`:
  cached tables of sound effects as the decomp has them, each row its effect's word, block, program, note, default volume and pitch range, parsed by `parse_effects` in [tools/oddmap/sound.py](../tools/oddmap/sound.py):
  each game's main table under the name of the enum that numbers its rows, `SoundEffect`, from the game's `Sfx.hpp` and `Sfx.cpp`, and each class's table under its short name, from the array and the enum `CLASSES` names for it.
  - Same cache discipline as pathdata (re-parsed only when deleted, and only from the pinned checkout), with its freshness test beside the others'.
  - An effect's word is its enumerator less the number the decomp ends it on (`HintFly_60` is `HintFly`), and that number is the row's place in its table.
    A word is not always one row's, `Empty` and `PossessEffect` each naming several, so `effect` refuses a word more than one row goes by.
  - A class's table is its array whole, or the slice of it the class's routine indexes:
    Oddysee's `sSFXList_4C6638` is one array of 49 rows that the movement routine indexes from row 0 and game speak from row 30, so it is cached as `move`, rows 0 to 29, and `voice`, rows 30 to 48.
    A row goes by the word of its enum's enumerator that ends on its place, as the main table's do, and by none where no enumerator does, an enumerator that ends on no number, such as `eNone = -1`, naming no row:
    so an enum longer than its table names rows the table does not have, as Oddysee's `MudSounds` numbers 20 words for 19 rows, and one shorter leaves rows without a word, as Oddysee's `SligSpeak` numbers 12 for 13 rows and leaves its row 12 none.
    Where no enum names a table's rows, `load_effects` gives them the words `tools/data/class_names.json` curates ([curated-data.md](curated-data.md)).
  - The class arrays run as the decomp declares them, not as the discs do:
    five of Exoddus's are padded past the disc's tables, 26 rows in all, each all zeros (`voice` 41 rows against the disc's 29, `sligspeak` 21 against 15, `paramite` 12 against 10, `fleech` 20 against 17 and `glukspeak` 15 against 12), and the reader takes a table's length off the disc ([sound.md](sound.md)).
  - The rows are the PC build's.
    They are what a disc's table is found by, and what `table` and `classes` return is the disc's own rows under each name; [format-gotchas.md](format-gotchas.md) has where the two differ.
- `tools/data/pccalls_ao.json` / `pccalls_ae.json`:
  cached calls each game's source makes for a sound, under each source file a line a call, its line, the census's word for the routine called and its arguments as written (`701 plain(SoundEffect::AbeGenericMovement_37, 20, 0)`), parsed by `parse_calls` in [tools/oddmap/pccalls.py](../tools/oddmap/pccalls.py).
  - Same cache discipline as pathdata (re-parsed only when deleted, and only from the pinned checkout), with its freshness test beside the others'.
  - The calls are the PC build's, a second reading of what the census of the console's code reads by another route:
    [ps1-soundcalls.md](ps1-soundcalls.md#the-census-held-to-the-decomp) has how the two are compared and where they part.