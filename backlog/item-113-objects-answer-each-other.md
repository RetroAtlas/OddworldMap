# 113. Objects answer each other

**Status:** undecided · whether to build it, and how a scene that has reacted starts over · **Effort:** medium to large; a sweep of the placed records first · **Where:** viewer; a disc machine for each reaction's run

**Filed:** 2026-12-08, from a read of the pinned decomp made as the live map's next sounds were planned ([109](item-109-sound-effects.md)): what one object does to another with nobody playing.

## What and why

The live map's brains step alone, each in a world of its own ([94](item-094-live-map.md)), where the game's objects answer each other, and some of those answers need no player. A creature beside a bird portal sends its doves off and closes it; two Scrabs that meet fight until one is dead; a sleeper wakes to a noise its neighbour makes; a creature that touches an electric wall that is on is electrocuted. Each changes the scene, and the map draws the scene as it was placed: every portal keeps its six doves whatever stands beside it. The sounds of each reaction wait with it, the live map sounding only what the objects it runs sound ([109](item-109-sound-effects.md)).

## Findings

Read off the pinned decomp, which is the PC build's. No reaction has been run on a disc and no placed record swept.

- **A bird portal is scared away** (`BirdPortal::IsScaredAway`, asked on each update of an idle portal). In Oddysee Abe, a Mudokon, a Paramite, a Scrab, a Slig or the Elum scares it, on the portal's path and at its scale, within 75 units of it across and 30 up or down of the floor under it. In Exoddus the same do but the Elum, the reach across 75 times the portal's scale, and no Mudokon does: the type the test names is one a Mudokon carries only inside its constructor, which sets its own before it returns (`Mudokon.cpp`). A portal scared sends its doves off, sounds the dove at 70 and is gone.
- **Two Scrabs fight** (`Scrab::FindScrabToFight`, asked by a Scrab on patrol). A Scrab takes for its opponent another on its own level of the floor and in the camera with it, in Oddysee one that is not dying, in Exoddus one that is not possessed and has no wall between it and the Scrab; the fight ends with one at no health, howling as it dies, and the other stamping and howling over it.
- **A sleeper hears**, in Exoddus. A sleeping Slig in the camera wakes to a suspicious noise within its record's `noise_wake_up_distance` in grid squares, and to anything that speaks or is loud (`Slig::Brain_Sleeping`); a Mudokon makes such a noise as it speaks with its flag to alert enemies set, and as it runs in the camera (`Mudokon::M_Speak`, its run loop); and a Fleech's anger rises at speech, an alarm or a loud noise in range, and by its whole at a noise within six grid squares (`Fleech::IncreaseAnger`).
- **An electric wall that is on** electrocutes whatever alive touches it but a grenade, in both games (`ElectricWall`'s update). Its louder buzz for one that lives within 50 units more of it changes nothing, and is the live map's to sound without this item.
- **Swept for the Fleech**, by the map's own patrols over 30,000 ticks: four sleepers on the ground of Mudanchee Vault, on the screens SVP06C16, SVP06C21, SVP09C06 and SVP14C06, share a screen with a Scrab of their scale that shrieks on it by itself, which is a loud noise in their cell and wakes them on the console (`Fleech::IncreaseAnger`; NE.OVL 0x800af338); no other sleeping Fleech has a Scrab of its scale come that near, and no Slig, falling item or walking Mudokon stands on a sleeper's screen.
- **Unswept**: how many placed portals have a creature that near as their path starts, which sleepers a speaking or running Mudokon reaches, where two Scrabs share a floor and a screen, and whether any patrol crosses a wall that is on.

## What it shares with switches

[110](item-110-switches-come-alive.md)'s second slice is the circuit, records that step together, a tick at a time in the path's object order, and its fifth a scene that starts over (`resetScene`). A reaction is a circuit's member, and what puts one back is that item's choice for a press.

## The decisions to make

- **Before, not after**, which is settled: a fresh scene shows the moment before any reaction, each object in the state its record places it in, so a portal with a Slig beside it keeps its doves and a sleeper its neighbour would wake sleeps on ([94](item-094-live-map.md)). A reaction would play out from that scene, on a signal.
- **What a death draws**, a Scrab's or an electrocuted creature's, and for how long.
- **What puts a reaction back**, with [110](item-110-switches-come-alive.md)'s choices for a press.
