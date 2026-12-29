# 113. Objects answer each other

**Status:** undecided · whether to build it, and how a scene that has reacted starts over · **Effort:** medium to large;
a sweep of the placed records first · **Where:** viewer;
a disc machine for each reaction's run

**Filed:** 2026-12-08, from a read of the pinned decomp made as the live map's next sounds were planned ([109](item-109-sound-effects.md)): what one object does to another with nobody playing.

## What and why

The live map's brains step alone, each in a world of its own ([94](item-094-live-map.md)), where the game's objects answer each other, and some of those answers need no player.
A creature beside a bird portal sends its doves off and closes it;
two Scrabs that meet fight until one is dead;
a sleeper wakes to a noise its neighbour makes;
a creature that touches an electric wall that is on is electrocuted;
a moving bomb goes off against a creature it comes on.
Each changes the scene, and the map draws and sounds the scene as it was placed: every portal keeps its six doves and its coo whatever stands beside it.
The sounds of each reaction wait with it, the call a scared portal's doves take flight with among them, the live map sounding only what the objects it runs sound ([109](item-109-sound-effects.md)).

## Findings

Read off the pinned decomp, which is the PC build's, but where a bullet names the disc's code.
No reaction has been run on a disc but the electric wall's.

- **A bird portal is scared away** (`BirdPortal::IsScaredAway`, asked on each update of an idle portal;
  read in both discs' code, Oddysee's EXE 0x80043e24 and Exoddus's B2.OVL 0x800c1f28, where it is as the decomp has it).
  An object of one of six types scares it, on the portal's path and at its scale, within 75 units of it across, in Exoddus the whole units of 75 times the portal's scale, and 30 up or down of the floor under it.
  - By the types the discs' constructors set, those are a Slig, a Scrab and a Paramite in both games and, in Oddysee, a lift's or a ring's Mudokon;
    of the rest the decomp names Abe's in both and the Elum's in Oddysee, whose constructors were not read, and Exoddus's sixth is a type it finds nothing to carry.
  - A Mudokon a Mudokon record places, at work or chanting, scares none in either game:
    its constructor sets a type the test names as it opens and another before it returns (R1.OVL 0x800b26ec, MI.OVL 0x800b378c), which in Oddysee the lift's and the ring's cases pass over.
  - A portal scared sends its doves off, sounds the dove at 70 and is gone.
- **Two Scrabs fight** (`Scrab::FindScrabToFight`, asked by a Scrab on patrol).
  A Scrab takes for its opponent another on its own level of the floor and in the camera with it, in Oddysee one that is not dying, in Exoddus one that is not possessed and has no wall between it and the Scrab;
  the fight ends with one at no health, howling as it dies, and the other stamping and howling over it.
- **A sleeper hears**, in Exoddus.
  A sleeping Slig in the camera wakes to a suspicious noise within its record's `noise_wake_up_distance` in grid squares, and to anything that speaks or is loud (`Slig::Brain_Sleeping`);
  a Mudokon makes such a noise as it speaks with its flag to alert enemies set, and as it runs in the camera (`Mudokon::M_Speak`, its run loop);
  and a Fleech's anger rises at speech, an alarm or a loud noise in range, and by its whole at a noise within six grid squares (`Fleech::IncreaseAnger`).
- **An electric wall that is on** electrocutes whatever alive touches it, in both games (the wall's update, read in both discs' code, Oddysee's E2.OVL 0x800a7814 on and Exoddus's B2.OVL 0x800a3168 on, where it is as the decomp has it, and each run beside a model of its loop over 3,000 made-up lists of objects).
  - The wall's rect is its frame's own taken five units down, and across it the four units to either side of the wall's x;
    an object whose frame's rect meets it, edges among them, is electrocuted once, with a zap at 127 and a white flash, but for a grenade in Oddysee, and in Exoddus a bone, a falling item, a grenade, a scrap of meat and a rock, an object of another scale than the wall's, and Abe while the game holds him bulletproof.
  - What the game keeps among the living is whatever is built on the living objects' constructor (EXE 0x80016c4c and 0x80017ad8):
    by a census of the kinds whose factories build on it, the creatures and with them every mine and bomb, the lifts and trap doors, the sacks, the security orbs and claws, Oddysee's falling items, rolling balls, their stoppers and chime locks, and Exoddus's bone bags, mine cars, slam doors, door locks and slap locks.
  - The wall's louder buzz for one that lives within 50 units more of it, asked on every third frame, changes nothing, and the live map sounds it.
- **Swept for the portals**, by the places the map draws its records at and by its own patrols over 6,000 ticks.
  Nine of Oddysee's 80 drawn portals have a Slig of their scale placed within the reach, 8 to 65 units off on the portal's own floor and screen, on R1P15C13, E1P03C08, F1P09C02, R2P02C06, R2P04C03, R2P09C05, R2P15C12, R2P15C14 and R2P16C10:
  the console's waits a first update that builds its doves and is scared on its second, after one coo.
  Seven more have a creature of their screen walk into the reach between ticks 41 and 155, a Slig on R1P16C09, E1P02C08, D2P01C08, D2P01C07, R2P16C01 and R2P16C09 and a Scrab on E1P06C01.
  Of Exoddus's 127 none has a creature placed in reach;
  FDP02C22's has a Slig of its screen walk into it at tick 124, and BAP09C03's is neared at tick 86 by a Slig that is filed on the next screen and stands on it then.
  No Paramite and no lift's or ring's Mudokon comes that near a portal.
- **Swept for the Fleech**, by the map's own patrols over 30,000 ticks:
  four sleepers on the ground of Mudanchee Vault, on the screens SVP06C16, SVP06C21, SVP09C06 and SVP14C06, share a screen with a Scrab of their scale that shrieks on it by itself, which is a loud noise in their cell and wakes them on the console (`Fleech::IncreaseAnger`;
  NE.OVL 0x800af338);
  no other sleeping Fleech has a Scrab of its scale come that near, and no Slig, falling item or walking Mudokon stands on a sleeper's screen.
- **A Paramite strikes at a Fleech, and a Fleech heeds a Scrab or a Paramite**, in Exoddus.
  - A Paramite on patrol with nothing to chase looks at the point a grid ahead of it, at its feet, for a Fleech of its scale, and facing one asks for its attack and goes back to its idle after (the idle state of its patrol, read in the disc's code, PV.OVL 0x800bbb88, as `Paramite::Brain_Patrol_State_12_Idle` has it;
    the attack's motion and what it does to the Fleech unread).
  - A Fleech awake on patrol that finds a living Scrab or Paramite of its scale within eight grid squares, at about its height and with no wall between, and then within two, has its anger raised to no less than halfway between its most and its attack's increaser and, facing it, stops its crawl or turns about (`Fleech::Brain_Patrol_State_4` with `Fleech::IsScrabOrParamiteNear`, read in the decomp alone).
  - By the map's own patrols over 6,000 ticks, no wall asked, ten of the 90 Fleeches on patrol come within those two grid squares:
    five on Mudomo Vault's path 6 and four on its path 7, all of one Paramite on each, from tick 1,354 on, and one on Mudanchee Vault's path 6, 26 units from a Scrab at tick 236.
    Which of the two answers first where a Fleech nears a Paramite, and so whether the strike is made on those screens, no run says.
- **A moving bomb is set off by what it touches** (the test its update makes ahead of its state, read in Exoddus's code, BD.OVL 0x800ac574 called from 0x800ac05c, and in Oddysee's by the decomp alone).
  A bomb not yet set off asks of each living object but itself whose flag to set off explosives is up and whose health is above none whether its frame's rect meets the bomb's own, edges among them, at the bomb's scale;
  one that does sets it off, a tick then and an explosion a frame on, and with the bomb go its hum and the word it held for it.
  Exoddus's Mudokon's constructor raises the flag (BD.OVL 0x800b0d4c, read);
  of the rest the decomp names Abe, the Sligs, Slogs, Scrabs and Paramites of both games, Oddysee's Elum and Exoddus's Fleeches, flying Sligs, Greeters and Glukkons.
- **Swept for the bombs**, by the map's own walks over 3,000 ticks and its port of a frame's rect:
  of the 40 bombs that run one comes on a creature, the Barracks' on BAP05C25, which creeps half a unit a tick along its track toward two scrubbing Mudokons, whose rects its own meets on its updates 411 and 465.
  The console's goes off at the first by the reading; the map's runs on to its track's end and hums there.
- **Swept for the walls**, by the map's own records and walks over 36,000 ticks and the rects the wall's update takes:
  of the 100 walls that are on, 37 have something living within their buzz's reach at some tick, 49 pairs of a wall and an object, and none is touched.
  Four walkers come by:
  the Barracks' Slig of BAP01C11 passes nine units clear of its wall, FeeCo Depot's of FDP03C07 seventeen and of FDP09C01 twenty-eight, and the Barracks' flying Slig of path 14 thirty-two to thirty-five clear of three walls.
  Of what stands still the nearest is a Mine of the Board Room's R6P06C04, two units clear.
- **Unswept**: which sleepers a speaking or running Mudokon reaches, and where two Scrabs share a floor and a screen.

## What it shares with switches

[110](item-110-switches-come-alive.md)'s second slice is the circuit, records that step together, a tick at a time in the path's object order, and its fifth a scene that starts over (`resetScene`).
A reaction is a circuit's member, and what puts one back is that item's choice for a press.

## The decisions to make

- **Before, not after**, which is settled:
  a fresh scene shows the moment before any reaction, each object in the state its record places it in, so a portal with a Slig beside it keeps its doves and a sleeper its neighbour would wake sleeps on ([94](item-094-live-map.md)).
  A reaction would play out from that scene, on a signal.
- **What a death draws**, a Scrab's or an electrocuted creature's, and for how long.
- **What puts a reaction back**, with [110](item-110-switches-come-alive.md)'s choices for a press.
