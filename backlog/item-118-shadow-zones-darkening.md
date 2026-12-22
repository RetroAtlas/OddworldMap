# 118. The shadow zones' darkening

**Status:** open · behind a setting that is off until asked for · **Effort:** medium:
four to six commits, the zones' routine run on both discs first · **Where:** viewer;
a disc machine for the routine's run

**Filed:** 2026-12-18, from a read of both games' shadow zones made as the Paramites' panting went onto the live map ([109](item-109-sound-effects.md)), four of the Paramonian Nests' standing in plain view where the console hides them.

## What and why

A shadow zone is a record of a path: a rect, a colour to add to whatever is drawn inside it, nearly always a darker one, and the plane it applies to.
The console tints every sprite by the zones of the screen in view, and the levels hide things in them.
The map draws every sprite at its own colour ([94](item-094-live-map.md)), so what the game hides stands lit:
the four Paramites of the Paramonian Nests' screen `F4P09C02`, which wait under two ledges and at the top of the screen to drop on their webs, are black on the console and grey on the map;
so is the scrubbing Mudokon of Rupture Farms' After Packaging (path 18) at 3500,294;
and five of the hanging Fleeches' tongues of Mudomo Vault's path 13, near black on the console, are pink.
Drawing the zones makes the map's picture the game's.

The map is also where things are found, and a zone hides them, so the darkening is a setting, off by default: a visit sees every object as it does today until it asks for the game's picture.

## Findings

- **The rule**, by the pinned decomp alone (`ShadowZone.cpp`, alike in both games).
  A zone is whole from its middle to 75 units short of either side, falls evenly to none over those 75 units, by x alone, and is none above and below its rect;
  a zone under 150 units wide is whole nowhere.
  Each zone adds its `r`, `g` and `b` times that strength to a sprite's colour, every zone alive in turn, the sum held between 0 and 255.
  Its `scale` names the plane it tints: both, half or full.
  A zone dies at a change of screen, so the zones alive are those the camera in view built.
  Its constructor reads neither centre field (`centre_w` and `centre_h`, Exoddus's `center_w` and `center_h`), and keeps its `id` (Exoddus's `switch_id`), which is 0 in every shipped zone, for nothing the file reads.
- **Where a sprite is tested**, by the decomp (the render of `BaseAnimatedWithPhysicsGameObject`):
  at its object's x and the middle of its bounding rect's height, at its scale, on every render, so a walker's colour changes as it walks.
- **Read on Exoddus's disc**:
  the sprite's render calls the zones' routine (EXE 0x800260e4 calls 0x80042f80), and a Fleech's tongue's render calls it for each stretch, at the stretch's near joint (SV.OVL 0x800abaf0 and 0x800abb64).
- **Unread on either disc**: the strength's arithmetic, and Oddysee's routine with its callers.
- **Who asks**, by the decomp:
  every animated object, unless its class clears a flag, as particles, explosions, lights, wells, rock sacks, bells, bird portals and boom machines do in Oddysee and particles, explosions, electric walls, status lights and rock sacks in Exoddus.
  A class with a render of its own asks part by part: a lift's rope and wheels, a rope, a Paramite's web, a Fleech's tongue, the mine car.
- **How much it changes**, by that rule over every record the rules draw, each at its drawn x and the middle of its first frame's box, each zone on its own screen alone, the classes that ask for none not taken off:
  - Oddysee, 279 zones: 322 of 2,927 drawn records take another colour, on 91 of the 446 screens that hold a drawn record.
    127 come out black and 25 more at a quarter of their own colour or less; 8 come out lighter, two zones adding.
    55 of the 322 are lights and 54 bird portals.
  - Exoddus, 1,377 zones: 1,133 of 5,201, on 366 of 845 screens.
    43 come out black and 19 more at a quarter or less.
    234 of the 1,133 are bird portals.
  - The Nests: 18 of path 9's 22 Paramites come out black, the four of `F4P09C02` among them.

## Sketch

- **The setting**: a switch under Settings' "Objects and fields", off by default, kept on the device with the rest; turning it repaints.
- **The rule's port**:
  the strength a zone gives a point, and what a path's zones add to a colour on a screen at a plane, functions of the data alone, held to runs of each disc's routine as the other ports of console code are ([docs/ps1-code.md](../docs/ps1-code.md)).
- **The painter**:
  each record's colour with its zones' sum, at the point the render tests and on the screen it is drawn on;
  a brain's effects and a strip by their own points, the tongue a stretch at a time;
  the classes that ask for none left as they are.
  A walker changes colour a unit at a time and a tinted frame is kept by its colour (`processedFrame`), so the tint is laid at draw time or the colours are stepped, and its cost a frame is measured on a phone before it ships.
- **Finding things with it on**: a selection, a hover and a search's hit still mark an object drawn black, and the markers are untouched.
- **The proof**: with the setting off every view draws as before (`npm run pixels`); a view of the matrix with it on.
- **Docs**: [docs/viewer.md](../docs/viewer.md)'s Settings list, [docs/viewer-geometry.md](../docs/viewer-geometry.md) and the changelog.
