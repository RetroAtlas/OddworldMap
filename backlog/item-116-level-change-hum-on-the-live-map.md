# 116. The hum at a change of level on the live map

**Status:** open · after the live map's own sounds ([109](item-109-sound-effects.md));
the hum plays on Abe's card and in the library since [111](item-111-every-sound-on-demand.md) · **Effort:** small:
two to four commits · **Where:** viewer

**Filed:** 2026-12-16, decided as the live map's own sounds were planned ([109](item-109-sound-effects.md)) and left out of them.

## What and why

The console hums as a level loads: a note with no row, keyed as the camera moves to another level and again after a door's movie.
Abe's card and the library play it, as "The hum at a new level or via a movie", held 60 frames and let go, at 90 in Oddysee and 70 in Exoddus.
The live map changes level too, at a level picked, a follow across levels and a visit's first view, and follows a door whose change plays a movie;
with its sound on, it would hum there as the console does.
The level's music ([22](item-022-level-path-music.md)) starts over at the same change.

## Findings

Read off the pinned decomp and the base discs, as the hum's entry on Abe's card was.

- **Exoddus keys it** at 70 in `Map::ScreenChange_480B80` (`Map.cpp`), for a change of level and, within a level, only for a change that plays a movie (the purple light's);
  it keys none for the menu or the credits.
  It keys it again after a door's movie, and stops it as each change ends.
- **Oddysee's decomp keys none** at a change of screen (`Map::ScreenChange_4444D0`), but its disc keys it at 90, the census's row `8dc5185cd509@664`; Exoddus's is `40cecfd6a551@432`.
- **Unread**: when Oddysee's disc keys it, beyond the call itself.

## Sketch

- **When**:
  at a change of the view's level, a level picked, a follow across levels and a visit's first view, which stands for the console's arrival from the menu;
  and at a follow through a door whose change plays a movie.
  Never at a change of screen within a level otherwise, and never where the live map is silent for any of its reasons (`soundless`).
- **How**:
  the card's call through the player of a note with no row (`keyedLone`), held the card's 60 frames and let go by its envelope, on the effects' bus;
  whether the zoom's gain applies to a sound no object makes is the first commit's to say.
- **Docs**: `docs/viewer.md`'s Sound row, `docs/viewer-sound.md` and the changelog.
