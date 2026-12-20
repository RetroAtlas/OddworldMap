#!/usr/bin/env python3
"""
Oddworld interactive map builder (PS1 NTSC-U).

Reads game disc images directly, extracts every level's path data
(camera grid, TLV objects, collision lines) and camera backgrounds
(MDEC-compressed, decoded via the bundled cam2rgba tool built from
alive_reversing's PSXMDECDecoder), and emits the data files for the viewer.

Supports both games:
  python3 build_map.py --game AO --disc "Oddworld - Abe's Oddysee.bin"
  python3 build_map.py --game AE --disc "Exoddus (Disc 1).bin" "Exoddus (Disc 2).bin"

--disc defaults to $ODDWORLD_DISC_AO (AO) / $ODDWORLD_DISC_AE (AE, os.pathsep-separated).
A deleted tools/data cache is regenerated from the checkout $ODDWORLD_DECOMP names, else
the alive_reversing checkout beside this repo, and only from one at the pinned revision.
"""
import argparse
import json
import os
import re
import struct
import tempfile
from pathlib import Path

from oddmap.disc import Disc, Lvl, parse_chunks
from oddmap.exe import executable, loaded_overlays
from oddmap.emit import (print_build_summary, require_stampable, stamp_cache_name,
                         write_enum_labels, write_field_types, write_line_links,
                         write_relive_export, write_release_index)
from oddmap.games import GAMES, game_setup
from oddmap.image import decode_cam, ensure_oxipng, ensure_tools, reencode_pngs
from oddmap.messages import write_messages
from oddmap.paths import HERE, SITE
from oddmap.release import Base, Release, census_lines, compare, compare_code, write_release
from oddmap.releases import load_releases, order_discs, release_images
from oddmap.sounds import CATALOGUE, asking, catalogue, write_sounds
from oddmap.sprites import SHEETS_DIR, write_sprites
from oddmap.tables import AE_LEVEL_DISPLAY, AO_R2_ZULAGS
from oddmap.tlv import resolve_path_meta, walk_obj_region

def write_sprite_data(game_key, archives, out, sheets_rel, abe, line_links, links_dst, merge):
    """the collision links merged into the table on disk first, so a subset build's
    sidecar carries every level's links rather than the subset's alone"""
    links = write_line_links(game_key, line_links, links_dst, merge)
    write_sprites(game_key, archives, out, sheets_rel, abe, links)
    return links


def run_releases(args, ap):
    """a release's census or its overlay, from its images and the committed base"""
    table = load_releases()
    codes = args.release or (sorted(table[args.game]["releases"]) if args.census else None)
    if not codes:
        ap.error("--release needs a code, or --census to report on every release")
    if args.disc and len(codes) != 1:
        ap.error("--disc names the images of one release")
    game = game_setup(args.game)
    ensure_tools()
    base = Base(args.game, game)
    base_images = [p for p in os.environ.get(game["env"], "").split(os.pathsep) if p]
    if base_images:
        base_images = order_discs(base_images, table[args.game]["base"], f"{args.game} base")
    out = Path(args.out)
    for code in codes:
        entry = table[args.game]["releases"].get(code)
        if entry is None:
            ap.error(f"{args.game} has no release {code}")
        images = release_images(args.game, code, args.disc, table, args.releases_dir)
        overlay, art, counts = compare(args.game, game, code, entry, images, base)
        if args.census:
            code_ = compare_code(base_images, Release(args.game, game, code, entry, images)) if base_images else None
            print("\n".join(census_lines(overlay, counts, code_)))
            if not base_images:
                print(f"  code: not compared, ${game['env']} names no base images")
        else:
            dst, files = write_release(args.game, game, overlay, art, out)
            write_release_index(out)
            print("\n".join(census_lines(overlay, counts)))
            print(f"release -> {dst} ({files} images)")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--game", default="AO", choices=sorted(GAMES),
                    help="which game to build (default AO)")
    ap.add_argument("--disc", nargs="+",
                    help="raw PS1 disc image(s) (.bin, 2352-byte sectors); AE takes both discs. "
                         "Defaults to $ODDWORLD_DISC_AO / $ODDWORLD_DISC_AE")
    ap.add_argument("--out", default=str(SITE))
    ap.add_argument("--levels", default="", help="comma list of level shorts to limit (e.g. R2,R6)")
    ap.add_argument("--emit-field-data", action="store_true",
                    help="regenerate the viewer sidecars field_types_{ao,ae}.json, "
                         "enum_labels_{ao,ae}.json and relive_export_{ao,ae}.json from the "
                         "committed caches, and releases.json from the release table (no disc "
                         "needed) and exit")
    ap.add_argument("--emit-sound", action="store_true",
                    help="write the game's index of its sound sounds_{ao,ae}.json and, under sounds/, a file for "
                         "each bank it names and for each sample body those name, read off the discs for the sounds "
                         "the site's catalogue lists a card offering, each where a record that makes it stands and, "
                         "where the map states it, where a path builds what states it, and exit")
    ap.add_argument("--reencode-images", action="store_true",
                    help="re-emit every PNG under --out/cams from its own pixels through the installed "
                         "oxipng, restamp sw.js and exit (no disc needed): the committed pixels are the "
                         "builder's own raw input, so this is the encoding half of a rebuild")
    ap.add_argument("--release", nargs="*", metavar="CODE",
                    help="build the overlay of the release a code in tools/data/releases.json names, "
                         "beside the committed base; with --census, report on it instead, every release "
                         "of the game where no code is given")
    ap.add_argument("--census", action="store_true",
                    help="compare releases with the committed base layer by layer and print what differs, "
                         "writing nothing")
    ap.add_argument("--releases-dir", help="a directory holding release images, found by their SHA-1s")
    args = ap.parse_args()

    if args.census or args.release is not None:
        run_releases(args, ap)
        return

    if args.emit_field_data:
        for gk in sorted(GAMES):
            write_field_types(gk, Path(args.out))
            write_enum_labels(gk, Path(args.out))
            write_relive_export(gk, Path(args.out))
        write_release_index(Path(args.out))
        return

    if args.reencode_images:
        ensure_oxipng()
        out = Path(args.out)
        sw_file = out / "sw.js"
        if sw_file.exists():
            require_stampable(sw_file)
        pngs = sorted((out / "cams").rglob("*.png"))
        if not pngs:
            ap.error(f"no images under {out / 'cams'}")
        moved = reencode_pngs([(p, p) for p in pngs])
        print(f"re-encoded {len(pngs)} images, {len(moved)} moved")
        if sw_file.exists():
            print(f"CACHE_NAME -> {stamp_cache_name(sw_file, out / 'cams')}")
        return

    game = game_setup(args.game)
    if args.emit_sound and not asking(catalogue(args.game)):
        print(f"{args.game}: {CATALOGUE} lists no sound of it a card offers, so no sound is written")
        return
    discs_arg = args.disc or [p for p in os.environ.get(game["env"], "").split(os.pathsep) if p]
    if not discs_arg:
        ap.error(f"no disc image: pass --disc or set ${game['env']}")
    if args.emit_sound:
        write_sounds(args.game, game, [Disc(p) for p in discs_arg], Path(args.out))
        return

    ensure_tools()
    out = Path(args.out)
    if (out / "sw.js").exists():
        require_stampable(out / "sw.js")
    (out / game["cams_dir"]).mkdir(parents=True, exist_ok=True)
    tmp = tempfile.TemporaryDirectory(prefix="oddmap-")
    tmpdir = Path(tmp.name)

    only = set(s.strip().upper() for s in args.levels.split(",") if s.strip())
    discs = [Disc(p) for p in discs_arg]
    tables = game["tables"]
    level_short = game["level_short"]

    data = {"id": args.game, "game": game["title"], "geometry": game["geometry"], "levels": []}
    line_links = {}
    cam_stats = {"reused": 0, "decoded": 0, "failed": 0}
    # every level's archive, whatever subset is built: the sprites are read
    # game-wide, one copy of each animation standing for every level's
    archives = {}
    for _lid, short, _display in game["levels"]:
        if short not in tables:
            continue
        lvl_file = f"{short}.LVL"
        # multi-disc games carry stub copies of the other disc's levels
        # (paths present, cam files absent), so pick the largest instance
        having = [d for d in discs if lvl_file.upper() in d.files]
        if not having:
            print(f"{short}: no {lvl_file} on disc, skipping")
            continue
        disc = max(having, key=lambda d: d.files[lvl_file.upper()][1])
        try:
            archives[short] = Lvl(disc, lvl_file)
        except (ValueError, EOFError) as ex:
            print(f"{short}: skipping: {ex}")
    for lid, short, display in game["levels"]:
        if only and short not in only:
            continue
        if short not in archives:
            continue
        lvl = archives[short]
        print(f"=== {short} ({display}) ===")
        bnd_name = f"{short}PATH.BND"
        if bnd_name not in lvl.files:
            print(f"  no {bnd_name}, skipping")
            continue
        chunks = parse_chunks(lvl.read(bnd_name))
        (out / game["cams_dir"] / short).mkdir(parents=True, exist_ok=True)

        cell_w, cell_h = game["geometry"]["worldW"], game["geometry"]["worldH"]
        path_ids = sorted(k[1] for k in chunks if k[0] == "Path")
        untabulated = [p for p in path_ids if p not in tables[short]]
        if untabulated:
            print(f"  no table for {', '.join(f'P{p}' for p in untabulated)}: "
                  "grid read from the path chunk")
        level_entry = {"id": lid, "short": short, "name": display, "paths": []}
        # paths entered under an ender id belong to the endgame revisit; raw
        # destination ids (decoded with an identity level map) reveal which
        ender_ids = [i for i, s in level_short.items() if s == short and i != lid]
        raw_refs = {}
        for path_id in path_ids:
            blob = chunks[("Path", path_id)]
            meta = resolve_path_meta(blob, path_id, tables[short].get(path_id), game["tlv"],
                                     cell_w, cell_h)
            W = max(1, meta["w_units"] // cell_w)
            H = max(1, meta["h_units"] // cell_h)
            n = W * H

            # camera name table
            cells = []
            for i in range(n):
                nm = blob[i*8:(i+1)*8].decode("latin1").strip("\0 ")
                nm = nm if re.fullmatch(r"[A-Z0-9]{4,8}", nm or "") else None
                cells.append(nm)

            # collision lines (20 bytes each; coordinates and type share the layout
            # in both games, the links after them do not)
            lines, links = [], []
            co, cc = meta["coll_off"], meta["coll_count"]
            for i in range(cc):
                p = co + i * 20
                if p + 20 > len(blob):
                    break
                x1, y1, x2, y2 = struct.unpack_from("<hhhh", blob, p)
                ltype = blob[p + 8]
                lines.append([x1, y1, x2, y2, ltype])
                links.append([struct.unpack_from("<" + code, blob, p + off)[0]
                              for _name, off, code in game["line_links"]])

            # TLVs: linear walk of object region
            region_end = meta["idx_off"] if meta["idx_off"] > meta["obj_off"] else len(blob)
            tlvs = walk_obj_region(blob, meta["obj_off"], region_end, game, level_short)
            if ender_ids:
                for rt in walk_obj_region(blob, meta["obj_off"], region_end, game, {}):
                    e = rt["extra"]
                    for lk, pk in (("to_level", "to_path"), ("alt_level", "alt_path")):
                        if isinstance(e.get(lk), int) and e.get(pk):
                            raw_refs.setdefault(e[lk], set()).add(e[pk])

            # cameras
            cams = []
            for i, nm in enumerate(cells):
                if not nm:
                    continue
                png_rel = f"{game['cams_dir']}/{short}/{nm}.png"
                png_path = out / png_rel
                if png_path.exists():
                    cam_stats["reused"] += 1
                    ok = True
                else:
                    # AE names three dev-cut cells with no .CAM and nothing linking
                    # to them (FDP08C13, FDP10C14, BRP08C10), so a "failed" count of
                    # 3 is expected for AE; decode_cam's warning tells a missing file
                    # from a genuine decode failure.
                    ok = decode_cam(lvl, nm, png_path, tmpdir, game["fg1_layers"])
                    cam_stats["decoded" if ok else "failed"] += 1
                entry = {"cell": i, "name": nm, "png": png_rel if ok else None}
                masks = [[layer, f"{game['cams_dir']}/{short}/{nm}_fg{layer}.png"]
                         for layer in sorted(game["fg1_layers"])]
                masks = [m for m in masks if (out / m[1]).exists()]
                if masks:
                    entry["masks"] = masks
                cams.append(entry)

            line_links.setdefault(short, {})[str(path_id)] = links
            print(f"  path {path_id}: {W}x{H} cams={sum(1 for c in cells if c)} tlvs={len(tlvs)} lines={len(lines)}")
            level_entry["paths"].append({
                "id": path_id, "w": W, "h": H,
                "cams": cams, "tlvs": tlvs, "lines": lines,
            })

        # the two labels the games define: a name is what the game calls the
        # place (AO R2's zulags, from the save slots), a section which half of
        # the level it belongs to. Paths the base level also leads to are
        # shared geography and carry neither.
        path_names, path_sections = {}, {}
        if args.game == "AO" and short == "R2":
            path_names = {p: f"Zulag {z}" for z, ps in AO_R2_ZULAGS.items() for p in ps}
        for eid in ender_ids:
            for p in raw_refs.get(eid, set()) - raw_refs.get(lid, set()):
                path_sections[p] = AE_LEVEL_DISPLAY.get(eid, f"level {eid}")
        for P in level_entry["paths"]:
            if P["id"] in path_names:
                P["name"] = path_names[P["id"]]
            if P["id"] in path_sections:
                P["section"] = path_sections[P["id"]]

        if level_entry["paths"]:
            data["levels"].append(level_entry)

    # subset builds merge into existing data instead of clobbering other levels
    built_this_run = data["levels"]
    data_file = out / game["data_file"]
    if only and data_file.exists():
        old = json.loads(data_file.read_text())
        built = {L["short"]: L for L in data["levels"]}
        merged = [built.get(L["short"], L) for L in old["levels"]]
        have = {L["short"] for L in merged}
        merged += [L for L in data["levels"] if L["short"] not in have]
        data["levels"] = merged
    data_file.write_text(json.dumps(data, indent=1))
    write_field_types(args.game, out)  # decomp-derived sidecars, kept in sync each build
    write_enum_labels(args.game, out)
    # game-wide, so a subset build writes it whole, from the overlays the
    # game's paths load
    write_messages(args.game, discs, out / game["messages_file"],
                   loaded_overlays(executable(discs[0])[1], game["path_record"]))
    # Exoddus places a few devices by the path's Abe start, a path-table value
    abe = {short: {str(pid): [row["abe_x"], row["abe_y"]] for pid, row in paths.items() if "abe_x" in row}
           for short, paths in tables.items()} if args.game == "AE" else None
    # a scratch --out takes its own copy of the links, which is where a verification build compares them
    links_dir = HERE / "data" if out.resolve() == SITE.resolve() else out
    line_links = write_sprite_data(args.game, sorted(archives.items()), out, f"{game['cams_dir']}/{SHEETS_DIR}", abe,
                                   line_links, links_dir / game["links_file"], bool(only))
    write_relive_export(args.game, out, links_dir)  # carries the links, so after them
    write_release_index(out)
    sw_file = out / "sw.js"
    # a scratch --out holds no worker, so a verification build stamps nothing
    cache_name = stamp_cache_name(sw_file, out / "cams") if sw_file.exists() else None
    tmp.cleanup()
    print(f"\ndone -> {data_file}")
    print_build_summary(args.game, built_this_run, data_file, data["levels"], cam_stats, cache_name)

if __name__ == "__main__":
    main()
