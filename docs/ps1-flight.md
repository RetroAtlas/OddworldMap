# The PlayStation's flights

A falling item's bursts, the evil fart and a slap lock's whirlwind, found by their shape and run over places of the dice beside the model that times their sounds.
Held here are where the discs keep a blast's and an explosion's bursts, what a pass leaves open and what it does not hold.
How the model and the check are built is their docstrings' to say: [tools/oddmap/flight.py](../tools/oddmap/flight.py) and [tools/flight_verify.py](../tools/flight_verify.py).
[ps1-code.md](ps1-code.md) has the interpreter the checks run in and what every port shares.

## The flights of a burst, the evil fart and a whirlwind, and their check

- A `Bomb` is a mine's or a UXB's blast, alike in both games:
  a burst of 35 stones as it is made and, at 2.75 times its scale, one of 20 sparks on the fourth frame after and one on the eighth, the frames its update finds its animation on its fourth and its eighth, a frame long each (`EXPLODE.BND`'s resource 300 on the discs, 30 frames of one), its first turn coming before its animation's first (Exoddus's EXE 0x80025334, 0x800257ec and 0x800259b4, Oddysee's 0x8001f194 and 0x8001f42c).
- An `Explosion` is Oddysee's:
  no burst as it is made and one of 20 sparks on the fourth frame after and one on the ninth, its animation's fourth and ninth, a frame long each (`EXPLO2.BAN`'s resource 301, 16 frames of one), at the scale it is drawn at, twice its size (E1.OVL 0x800b5990 and 0x800b5ba0), where Exoddus's bursts once, on its ninth, at its size.
- A lock whose path places no door of its number, as one in SV P11 sends its spirits to door 0, is held to the disc's constructor making no whirlwind at all.
- The disc's code is what answers.
  `--places 256` runs every place.
  Every disc of [releases.json](../tools/data/releases.json) has been run from 16 places, as the driver's record of what ran has it ([ps1-code.md](ps1-code.md#every-check-over-the-discs)), and each agrees.
- What a pass leaves open:
  the bursts that never bounce, at a shift of 9, whose pieces fly into the screen at under a pixel a frame and reach no floor in 91 frames, a foot switch's, a Glukkon's, a mine car's, a flying Slig's own and a teleporter's;
  Exoddus's rolling rock's 150 stones, a rock no level places, with no run of them;
  the frames a blast and Oddysee's explosion burst into sparks on, which their own code gives and the check takes from the model, and the halfword of Oddysee's executable at 0x8008ea94 they read before each burst of sparks, which makes none at 3,847 or more (E1.OVL 0x800b5f14, EXE 0x8001f740 and 0x8001f900);
  Oddysee's burst of meat;
  a spirit flying to an object rather than to a place, as none of a slap lock's does;
  and the path's grid and the door's place, which change nothing a spirit's timers read.
- What it does not hold:
  when an object's first update comes, a run updating an object first on the frame it is made, as the engine does an object a pass makes;
  what the explosion the fart blows up into sounds, which is its own card's;
  that the tables the viewer ships are the disc's, which is the build's;
  and the in-camera test of Oddysee's burst of meat, which the model refuses.