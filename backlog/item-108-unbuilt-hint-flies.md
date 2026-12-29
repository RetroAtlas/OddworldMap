# 108. The hint flies the PlayStation never builds

**Status:** undecided · whether the 13 hint flies the PlayStation game never constructs keep their swarms and their words on the map · **Effort:** small to medium once decided:
a bit per path from the builder, a rule and a tooltip note in the viewer, one rebuild of the base messages and of every Oddysee release · **Where:** a disc machine for the rebuild, anywhere for the rest · **Filed:** 2026-11-13, from the read of the PS1 overlays that ported the hint flies' words ([94](item-094-live-map.md))

## What and why

Oddysee's path data places 28 hint flies, and the map draws a swarm for each and spells its message under the pointer.
The PlayStation game builds 15 of them.
Each path has its own table of object factories, in the overlay the path loads, and in the overlays `D1.OVL`, `F1.OVL` and `L1.OVL` the hint fly's entry is an empty function:
those overlays carry no hint fly code, no hint messages and no alphabet, so on the ten of their sixteen paths that place one a hint fly's record constructs nothing, and nothing swarms or spells there however long Abe chants.
The PC build links one executable and spells all 28, which is what the decomp describes and what the map shows.

The map draws the PlayStation's game: its screens, its sprites, its text and its brains are read off the PS1 discs wherever the PC build differs.
By that rule the 13 are objects the game keeps unseen, as an open door or an electric wall that is off is, and a swarm there is a thing the game never shows.
Against it:
the placements are the level designers' own, every one of the 13 cameras still carries the fly's animation, the messages are in the game's table, and every hint about Elum is among them, so hiding them takes the only place those words are met on the map.

## What the disc says (2026-11-13)

Read off the base disc, the third US pressing, and not from a run of the game.

- The executable's record for a path holds a table of 116 function pointers at +0x1C of its path data, one per object type, each a function in the overlay the path loads;
  the loader calls the entry of each record's type as a camera's objects are built.
- Entry 92, the hint fly's, is the hint fly's factory on the 30 paths that load `D2`, `D3`, `D7`, `E1`, `E2`, `E3`, `E4`, `F2`, `F3`, `F4` or `L2.OVL`, and two instructions, a return and its delay slot, on the 44 paths that load any other overlay.
- Those 11 overlays are exactly the ones that hold the hint fly message table and the alphabet ([docs/format-gotchas.md](../docs/format-gotchas.md));
  the other 18 hold neither, by a search for the first message and for the letter A's dots.
- Never built, 13 on ten paths:
  Scrabania `D1` P1 WALK SOFTLY, P2 QUEST FOR SPIRIT RINGS, P3 RUN ELUM RUN, P4 ELUMS LIKE HONEY BUT NOT BEES and QUEST FOR SPIRIT RINGS, P7 RUN ELUM RUN, P8 ELUM WAIT HERE and FAREWELL ELUM;
  Paramonia `F1` P1 STEP LIGHTLY, P2 SNEAK UP BEHIND SLIG, P5 FIND PLATFORM FOR ELUM;
  Monsaic Lines `L1` P2 FIND BELLSONG THEN POSSESS BELLS and TOUCH THE STONE.
- Built, 15 on ten paths: Stock Yards `E1` P1 (two), P3 (two), P4 (two), P6; Stock Yards Return `E2` P4; Paramonian Temple `F2` P1, P6 (two), P7; Monsaic Lines `L1` P5 (two); Scrabania Escape `D7` P11.
- The camera of each of the 28 holds the fly's animation, resource 62, so the art was placed with the objects and the overlays' code left them out.

Every other release reads the same, read off its disc:
the first two US pressings and the European, French, German, Italian, Spanish and Japanese editions each give entry 92 the factory on the same 30 paths and the bare return on the same 44, carry the hint fly messages and the alphabet in the same 11 overlays and no other, and place the same 28 hint flies on the same paths, so the 13 go unbuilt in every release.
The Spanish edition's one message with a comma, a code its alphabet has no letter for, is FIND BELLSONG's, placed on `L1` P2 alone, so the PlayStation never spells it.

## To decide

- **Follow the PlayStation.**
  The 13 stand unseen: no swarm and no words, a marker under Markers for the rest, the tooltip keeping the message with a line saying the PlayStation game never builds this one.
  The map then shows what the game shows, and says what it knows.
- **Keep all 28**, as the PC build has them, and say so where it is true: the same tooltip line on the 13, with the swarm and the words left in.
- **Keep all 28 and say nothing**, which is the map as it stands.

## Sketch

The builder knows the overlay each Oddysee path loads (`path_overlays`) and which overlays carry the hint fly table, so a path builds hint flies exactly where its overlay carries one.
That bit belongs beside the tables in `messages_ao.json`, as the list of the paths whose overlay carries none, and in a release's overlay wherever its list differs from the base's;
the viewer reads it where it reads a path's messages.
The rule then returns no record for a hint fly on such a path, which the kept-unseen pass already treats as an object whose own state draws nothing, and the tooltip's line is a note of the message reader's.
A test over the shipped data pins the 13 and the 15.

## Grown since filing

Four Bats are the hint flies' kind.
Stock Yards path 4 loads `E4.OVL`, whose factory for a Bat is the same bare return (0x800bbca8, read off the base disc), so the four Bats its records place are never built, where the map draws them flying and, since the Bats sound, calling.
They stay drawn and heard as the 13 hint flies do until this is decided, and the hint flies' hum is heard in Paramonia on their account alone, no path of it building one.
The test that holds each record that sounds to the code of its path (`tests/unit/soundcalls.test.js`) lists the 13 and the four by path.
By the census of each path's factories, Oddysee's light effects are of the kind too, the five of Paramonian Temple path 2 and the 42 of Rupture Farms Return path 16, drawn where the console builds none and making no sound.

An edit reaches the same question from the other side, since it places any type on any path.
The sound files hold a sound the map states for a level's bank only where a path of that level builds what states it or the levels place it there already, so an object an edit places in a level whose code builds none of its kind is silent.

One placed on a path whose own overlay builds none of it, in a level another path of which does, is drawn and heard as the 13 are.
So is one set in a state its path's overlay holds no code for:
an overlay may hold a motion of a class it links as a bare return, as two of the Brewery's (`B4.OVL`, `BH.OVL`) hold the Slig's sleep and its waking from it, and Scrabania's two (`D1.OVL`, `D3.OVL`) the Mudokon's scrubs and its sit-chant, so a Slig set asleep or a Mudokon set to scrub there runs an empty motion on the PlayStation and makes no sound;
no level places one so.
Following the PlayStation would silence and hide those as well, which wants the bit per path to be one per type, and for a state per motion.

## Verify

- A run of the game settles what the code only implies:
  `tools/visit.py` writes a save that starts a path where a permalink stands ([docs/visit.md](../docs/visit.md));
  chant on `D1` P3 where RUN ELUM RUN is placed, and on `E1` P1 beside SNEAK IN AND OUT OF SHADOWS for the control.
