# The PlayStation's flights

A falling item's bursts, the evil fart and a slap lock's whirlwind, found by their shape and run over places of the dice beside the model that times their sounds.
[ps1-code.md](ps1-code.md) has the interpreter the checks run in and what every port shares.

## The flights of a burst, the evil fart and a whirlwind, and their check

- [tools/oddmap/flight.py](../tools/oddmap/flight.py) models five objects whose updates time the sounds they make, as far as those sounds and their frames.
  A `World` is what each shares with the game:
  the frame the engine is on, the dice with the cursor every roll moves, and the calls for a sound asked for, each with its frame and what the call is handed, Exoddus's players a scale besides, which these hand at full.
  A `Burst` is one as its constructor leaves it, four bytes of the dice a piece:
  one for its speed across, one for its speed up, and two for its speed into the screen, the second's at the sign the first leaves it, since the constructor's absolute value rolls its speed again, so that a piece whose first byte comes under 128 may fly off and never bounce;
  every speed at the burst's scale, which Oddysee's sticks take four tenths of.
  Its `update` takes each piece deeper by its speed, turns back one past the floor of the screen's depth, its depth and 300 under 15, and hears it at a volume of the life the burst has left, the share of 40 its 91 frames have to run and 25 with a roll of 10 either way, from a side of the screen a byte picks, and is gone once that life has run.
  A `Bomb` is a mine's or a UXB's blast, alike in both games:
  a burst of 35 stones as it is made and, at 2.75 times its scale, one of 20 sparks on the fourth frame after and one on the eighth, the frames its update finds its animation on its fourth and its eighth, a frame long each (`EXPLODE.BND`'s resource 300 on the discs, 30 frames of one), its first turn coming before its animation's first (Exoddus's EXE 0x80025334, 0x800257ec and 0x800259b4, Oddysee's 0x8001f194 and 0x8001f42c).
  An `Explosion` is Oddysee's:
  no burst as it is made and one of 20 sparks on the fourth frame after and one on the ninth, its animation's fourth and ninth, a frame long each (`EXPLO2.BAN`'s resource 301, 16 frames of one), at the scale it is drawn at, twice its size (E1.OVL 0x800b5990 and 0x800b5ba0), where Exoddus's bursts once, on its ninth, at its size.
  Each burst then has its turn in the order it was made.
  A `Fart` is let out at a timer of 220 or taken over at 900;
  it counts down at each multiple of 50 under 251 at a pitch of ten times 300 less the timer, blows up as the timer runs out, gone then or, taken over, once the game goes back to Abe 35 frames on;
  taken over it drifts, heard every third frame as it moves at a pitch of its speed, or at every thirtieth as it rests, where a roll of the dice lands on none, steered by the pad's four ways, a step of 0x3333 a frame up to the first past four and back toward none while neither way is held, a speed's whole part cut toward none.
  A `Whirl` is a slap lock's whirlwind with its `Orb`, made beside it and after it in the engine's list, and the orb's sixteen `Spirit`s, made every fourth frame and each rolled six times as it is made, the first between none and the frames of the animation it is drawn in less one:
  the whirlwind cries every tenth frame while it waits out 70, one cry on the twentieth and the other between, then sends the spirits off, each to spin a roll of up to 16 frames and 16 more, fly 16 to the door and spin there 32, its lean rolled, and cries every tenth frame as they go, at 127 less half its age and a pitch of four times it, until the orb is gone, the frame after its last spirit is done.
  `update` is an object's turn in a pass of the engine, which updates its list in order and gives an object made in a pass its turn in that pass.
  Oddysee's burst of meat, whose bounces are another sound, the model refuses.
- No address is written down.
  `tools/flight_verify.py` finds each object's table of virtual functions by the decomp's word for its type, as the census names a routine's owner (`objects.Linked`):
  its constructor the table's maker that is not its destructor's, and its update the table's second slot;
  and the roll of the dice, the dice with their cursor and every player as the census finds them (`soundcode.tables`), the voice's the class's routine.
  The engine's frame count is the one word of the executable's that a burst's update hands its bounce's call.
  The fart's routine for Abe taking it over is the one of its table that calls nothing and builds 900;
  its steering is the one of its own routines that adds 0x3333 to a speed, reading the controller's index, the pads whose address it builds, and then the masks of the pad's right, left, down and up, in that order;
  and Abe is the one word of the executable's its update reads a halfword through.
  The whirlwind's constructor makes its orb, the call whose answer the next call, the orb's constructor, is handed;
  and it walks the path, the word two of its calls are handed first, one for each camera's first record and the other, handed what the first answered, for the next, the path's grid the two halfwords it loads through that word.
  The orb's update is the second slot of the table the orb's constructor stores;
  what sends the spirits off is the call of the whirlwind's update handed what another call answers, which is the lookup of the orb by its id;
  a spirit's constructor is the call of the orb's update handed what the allocation answers, and its animation's frames are what the call answers whose answer less one it hands the roll.
- The check runs each object's routines beside the model, from a place of the dice, a frame at a time, each object in the memory the disc loads:
  a falling item's bursts, made by the constructor as the falling item's update makes them, Oddysee's of stones and then of sticks, of 25 pieces each, and Exoddus's of 25 stones, or of 20 sticks in the Bonewerkz, the Shrykull's of 20 purple sparks in both games, Oddysee's rolling ball's of 150 stones and its explosion's two of 20 sparks beside the `Explosion`, in Exoddus a slap lock's of 15 green sparks, an explosion's of 20 sparks, a small explosion's of 6 and a Greeter's zap's two of 10, the slap lock's and the last two at a shift of 11, and in both games a mine's blast beside the `Bomb`, the sparks of each made on the frames it bursts into them, each at full scale and at half;
  the evil fart of every overlay that holds it, let out, and taken over by the disc's own routine, at rest and then steered each way of the pad until its speed is the top and let go;
  and a whirlwind of every overlay that holds one, for each slap lock with a ghost the overlay's paths place, its constructor handed the lock's door and switch and finding the door's own record under a path of one camera whose list holds it, the overlay's first lock from every place and the rest from one, and an overlay whose paths place none running the game's first.
  A lock whose path places no door of its number, as one in SV P11 sends its spirits to door 0, is held to the disc's constructor making no whirlwind at all.
  `--places` spreads the runs' places over the 256, 16 unless told.
- What else the routines call is the engine's, and is answered:
  the event query, with none;
  an allocation, with a block of its own;
  a spirit's animation, with the count of frames the viewer's tables give it, which a roll takes a byte for;
  any other routine a constructor calls, with a block of its own whose first word points into it, as a handle does;
  and one an update calls, with the object it is handed, or else a block they all share.
  The roll runs, as does every routine that stores at most one value through its first argument and calls nothing, the engine's product among them, and the objects' own routines, but for those that make another object, the explosion the fart blows up into making sounds of its own.
- On every frame it compares every call for a sound each side asks for, with what it is handed, the dice's cursor and whether each object is gone, and names the first thing that differs with its object, its place of the dice and its frame.
  The disc's code is what answers:
  Oddysee's bursts, its falling item's, its rolling ball's, its Shrykull's, its explosion's and a blast's, agree from every place of the dice over 2,560 runs and 56,440 calls, gone 92 frames on, the blast 100 and the explosion 101, in 1,486 million instructions, and Exoddus's from 16 places over 256 runs and 2,131 calls, its falling item's two, an explosion's, a small explosion's, a Greeter's zap's, a slap lock's, the Shrykull's and a mine's blast, gone 92 frames on and the blast 100, each of its nine overlays' evil fart over 96, and the whirlwind of each of the eight overlays that hold one over 16 runs and one for each further lock, gone 150 to 153 frames on as the spirits' rolls land, in 704 million instructions;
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
- `tools/tests/test_flight.py` holds the model to numbers worked by hand over the dice the viewer ships, the check's helpers to synthetic code, and each entry of the cards that states one of these objects' calls to the model's run as the card states it:
  a burst's bounces at their frames and pieces, the fart's counts and its drift, and a whirlwind's cries as it whirls away ([curated-data.md](curated-data.md)).
  They guard the model against a slip; only the disc proves it.
