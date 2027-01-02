# Format gotchas (hard-won)

The formats of the discs and the traps in them, with where the decomp, being the PC build's source, parts from what the PlayStation's discs hold:
the camera grid and its 368×240 window, cams and FG1, sprite animations and the LCD screens' font, TLV records, express wells, destinations and when one is trusted, bird portals, the `extra` and `fields` buckets, message tables and the hint flies' alphabet, the overlays a path loads, the Exoddus discs, ender levels, the sound banks, the level records and effect rows that name them, the reverb's presets, the table of sequences and the sequence files that hold them, the decomp's voice beside the discs', and demo paths.

- Both games address cameras on a grid coarser than the screen, and in both the visible screen is a **368×240 window of world units** inside the cell, world units being PS1 screen pixels and the artwork 1:1 with them.
  AO's cell is 1024×480 with the window at +256/+120 (camera centers at `cell*1024+440`, `cell*480+240`); AE's is 375×260 with the window at +0/+0.
  The viewer gets all of this from the `geometry` object in each data file (the per-game block in [tools/oddmap/games.py](../tools/oddmap/games.py)), so never hardcode per-game numbers in drawing code.
  - The authorities are `Map::Get_Camera_World_Rect_481410` (AE, which states the 368×240 box outright) and AO's `Rect_Location_Relative_To_Active_Camera_4448C0`, whose ±184/±120 test around the camera center is the same box.
    **Do not read AO's own `Get_Camera_World_Rect_444C30` as the window**: it returns a 640-wide box, which is the PC screen width leaking into PSX-space coordinates.
  - Everything outside the window is addressing slack the game never renders and the player never occupies:
    a camera change teleports the character across it, preserving the within-cell offset (`VOnPathTransition_401470` in AO, `vOnPathTransition_408320` in AE).
    Level authors still parked objects and ran collision lines through it, so the packed layout draws those over a neighbouring screen, which is what `offScreen` marks.
  - `cellW`/`cellH` are the pitch screens are drawn at, not a scale: a screen's interior is always 1:1, and the pitch being narrower than the cell is what folds the slack away.
    Giving `visW`/`visH` the whole cell rather than the window is what turns that pitch into a squash, dragging every object and collision line toward its screen's top-left corner by an error that grows with the distance from it.
- A disc is raw MODE2/FORM1 sectors parsed as ISO9660, and each level is a `.LVL` archive, a 32-byte header and 24-byte file records, holding the path data (`xxPATH.BND`) and one `.CAM` per camera.
  A path chunk holds, in order, the camera-name table (8 bytes a cell), the collision lines (20 bytes each:
  the coordinates and the type) and the packed TLV object records, which the builder walks linearly and places by world coordinates.
- PS1 cam images are 12 MDEC strips:
  `u16` length prefix + BS v3 frames in AO, `u32` prefix + BS v2 in AE;
  `cam2rgba`, built on alive_reversing's `PSXMDECDecoder` patched for bounds-safe decoding of the strip streams, auto-detects the framing.
  Each strip decodes to 32×240 and the twelve assemble to 384×240, but only 368 columns are real (macroblock padding, cropped at build time).
- FG1 foreground blocks:
  on the discs a partial chunk carries its own RGB555 pixels in **both** games, and every Exoddus block sits inside an LZ-compressed sub-stream — 798 of its 802 cameras carrying FG1 open one and not one block lives outside one, where 332 of Oddysee's 340 open one;
  `decode_fg1` reads a block at either depth.
  - The per-row `u32` bitmask form, and "Exoddus never compresses", are **PC** facts.
    relive encodes the second as an outright `ALIVE_FATAL` on meeting `eStartCompressedData` in AE mode, which is the assert a PlayStation cam of either game dies on, `CamConverter` reading them all as Exoddus.
  - A block's layer id indexes the render layer it draws on, `(37, 18)` in Oddysee and `(4, 18, 23, 37)` in Exoddus (`games.py`'s `fg1_layers`, read off both PS1 executables and matching the decomp), so a camera's foreground is a mask per layer rather than one:
    the half-scale layers cover only what stands on the background plane.
  - The two kinds of block are drawn by different code.
    A full block is no picture of its own:
    it marks the screen manager's 32×16 tiles dirty on bitmap layer + 4 (every full block on both discs is one tile, grid-aligned), and the screen manager, which renders after every object, draws each marked tile from the camera image on the highest layer marked.
    A partial block is a textured quad its FG1 object adds walking its blocks first to last, on PS1 Exoddus from the drawables list like any object rather than from the PC build's FG1 list drawn after it.
    The ordering table draws a layer's last-added primitive first, so within a layer the tiles sit under every partial block and the first partial block is on top, which `decode_fg1` composes;
    it shows where a partial block's own RGB555 pixels cover a full tile's MDEC-decoded ones (33 Oddysee cameras, 109 Exoddus, mostly within 16 a channel and a few past 80).
- Sprite animations are `Anim` chunks in a level's BAN, BND and CAM files, the same chunk container `parse_chunks` walks for the cameras, and [tools/oddmap/sprites.py](../tools/oddmap/sprites.py) reads them:
  a file header `{s16 max_w, s16 max_h, u32 frame_table_offset, u32}`, then the frames (a `FrameHeader` `{u32 clut_offset, u8 w, u8 h, u8 bpp, u8 compression}` and its payload from byte 8, whose first two words are the payload's own, type 0's first pixels, the LZ's length for types 4 and 5 and a count for 3, 6 and 7, only type 2 skipping them, the CLUT `{u32 count, u16 RGB555[count]}` beside them), the frame-info records `{u32 frame_header_offset, s16 points, s16 calls, {s16 x, s16 y}[points]}`, the first three points the frame's offset and the two corners of its bounding rectangle, with its calls behind each record, and the animation tables `{u16 fps, s16 num_frames, s16 loop_start, u16 flags, u32 frame_info_offsets[n]}`.
  Every offset is from byte 0 of the chunk data.
  - **The header names the last table, not the first.**
    The tables pack contiguously after the final frame-info record and the header's offset points at the one the game reads first, which is the last of them, so `walk` steps back from that table's own frame infos and walks forward until it passes through the named table;
    a zero-frame table keeps its eight-byte slot, since the PC tables count it.
    The same chunk is byte-identical wherever its file name recurs, in both games, so one copy stands for every level.
  - **A frame info is as long as it says.**
    The points it holds, the half the decomp calls `magic`, are three in Oddysee and on some frames of nine of Exoddus's chunks five to thirteen, the further ones the corners of more rectangles.
    A call is the number of a function, in the table the object gives its animation, and the points that function takes, which the function alone knows:
    one, but for Oddysee's swinging ball two, the corners of the box it strikes (EXE 0x80024744).
    What makes the calls as a frame comes up is EXE 0x800650e4 in Oddysee and 0x8001a7c0 in Exoddus.
  - `fps` is a hold count in 30 Hz ticks, not a rate: frame k shows from tick `1 + k·fps`, flag `2` loops back to `loop_start`, and a table without it parks on its last frame.
    Flags `4` and `8` are flip bits no engine code reads.
    A motion that switches animations does so the tick after the old one's last frame was decoded, since objects update before the animations step and the last-frame flag is read a tick late, so a one-shot shows its last frame for one tick and a one-frame animation lasts one tick.
  - **The engine's dice are a table, not a generator.**
    `Math_NextRandom` returns the next byte of a 256-entry permutation of 0..255 and wraps, so a brain's `rnd % 64` timers are that table's bytes in order from wherever the global index stood.
    The table sits in the executable (`SLUS_*`) on every disc, identical across the three, and is the only 256-byte permutation in it.
  - **The decomp's `Math_Cosine` is minus the sine, and its `Math_Sine` the cosine.**
    The routine it calls a cosine reads the engine's quarter of a sine negated through the first half turn and plain through the second, and the one it calls a sine gives that a quarter turn on (Oddysee's executable's 0x80068a90 and 0x80068c30, Exoddus's 0x8004f880 and 0x8004fb54, read on the discs), so a port takes each by what it gives and not by its name.
    - A chime lock's ball, put by the first twice, bobs from its point by minus five sines of four times its count across and minus three of three times it down (the ball's update, `F2.OVL` 0x800a843c, the same in `L1.OVL` and `D2.OVL`).
    - A bird portal's doves circle by the second across and the first down, each cut down at half scale (the dove's update, Oddysee's executable's 0x8001e564 and Exoddus's 0x80023ed8), and the ring of a portal Abe travels by starts thirty wide and closing in both games, the width each executable holds as it loads (0x80081a70 and 0x8007d83c), where the decomp starts Exoddus's closed.
      That start is a choice:
      every such portal's doves share the one width, and a dove's update alone writes it (0x8001eb4c and 0x800245b0, the one store to it either game's code holds by its address), so the console starts its first ring so and each later one where the last left the width.
  - **The decomp's roll over a wide range is the PC build's.**
    `Math_RandomRange` takes no byte of the dice where its ends meet and one where they span under 256, in both builds.
    Over a wider span the decomp's takes one byte, 257 times it, and steps the cursor past a second;
    the PlayStation's takes both bytes as one signed number of sixteen bits, the first the high, and keeps the sign of its remainder, so the roll lands as far under its low end as above it.
    The cursor ends where the decomp's does and the number rolled does not.
    - `randomRange` in patrolkit.js is the PlayStation's, which `tests/unit/kit.test.js` holds to the model of it, over the rolls `tools/voice_trace.py` writes to `tests/fixtures/roll-runs.json`.
      The one roll the map's brains make over a span that wide is the pitch of the sound a burst's piece of meat bounces with, -900 to -300, a number nothing draws:
      no record of either game hands the engine's roll ends more than 255 apart, so which of the two the map rolls changes nothing it draws.
    - The routine is one in both games' executables, word for word once addresses are masked, and `tools/voice_verify.py` runs Oddysee's beside a model of it under the game's players, whose pitch it rolls:
      of Oddysee's effects `Eating1` and `Eating2` alone have a range that wide, -255 to 127 ([ps1-voice.md](ps1-voice.md)).
  - **The decomp's debris bursts and falling items are partly the PC build's.**
    Its `ParticleBurst` throws half an Exoddus burst past five pieces with their y speed as rolled, rolls a piece's depth speed once and takes its absolute value, makes two rolls when a rock or stick piece turns back short of the eye, and on Exoddus bounds a piece 640 right of the screen's left edge and drops one its depth brings past full size;
    its Exoddus `FallingItem` retires on a spent count only where the count is positive, and its constructor lifts an item whose rect starts below its camera's top to that top.
    - The PS1 builds of both games throw every piece asked for, fling it with the y speed negated, take the absolute value of a roll made twice, one roll picking the sign and a fresh one the size, so a piece may drift away from the eye, roll `Math_RandomRange(-64, 46)` before the volume's `(-10, 10)` and the pan's byte, bound a piece by the 368×240 screen and draw it however large, retire an item on any count but none, and leave an item at its rect's top, their constructors reading nothing of the camera.
    - Verified by disassembling `ParticleBurst`'s constructor, update and render in `SLUS_007.10` and `SLUS_001.90`, which carry them, and `FallingItem`'s update in `BW.OVL` and `PV.OVL` (Exoddus, identical but for their art's offsets) and `R1.OVL` (Oddysee), the item living in each level's overlay, and its constructor in every overlay that links it, fifteen of Exoddus's and eleven of Oddysee's, each the same code but for its art's numbers.
      The constructors are run as well: `tools/fallingitem_verify.py` holds a model of them to each of those overlays' own code over every placed item ([ps1-fallingitem.md](ps1-fallingitem.md)).
  - **The decomp's Exoddus `Animation::vRender` sizes and mirrors a frame as the PC build does.**
    It adds a pixel each way to a half-scale frame, and measures a mirrored frame back from the object by its x offset and its width, each rounded apart, as it does an upended one by its y offset and its height;
    the PS1's adds no pixel and rounds each pair together, `whole(w + x_off + 0.499)`, so the two can stand a pixel apart.
    Oddysee's, which upends no frame, is the PS1's in both builds.
    The painter follows the PS1's in both games.
    Verified by `tools/fallingitem_verify.py`, which runs both executables' render beside a model of it over the falling items' frames, at half scale and others and mirrored each way ([ps1-fallingitem.md](ps1-fallingitem.md)).
    - The GPU fills a quad short of its right and bottom edges, so a frame shows neither its last column nor its last row, nor a mirrored or upended one its first:
      seen on the frames both games draw in an emulator.
  - **The decomp's Oddysee motion detector turns its flare on its side and moves it 11 to the right, as the PC build does.**
    The PS1's draws it upright at its device: its constructor sets no such flag and its render hands the flare on as it stands (`E2.OVL` `0x800a47c4` and `0x800a50d8`).
  - **The decomp hangs a lift's ropes all but still, and Oddysee's a unit or two aside, as the PC build does.**
    It takes what a lift's height winds its ropes by as a 16.16 fraction, under a unit at any height, and moves a lift's and a pull ring's ropes sideways by level.
    The PS1 winds a lift's by whole units, one up and one down (the update in Oddysee's EXE at `0x80053eb0`), and moves only a pull ring's, two to the left in the Rupture Farms levels (`0x800556c0`);
    the ropes of both running games hang so.
  - **The decomp's flying Slig pauses and starts upward as the PC build does.**
    Its `PatrolDelay` rolls a pause further only where `patrol_pause_min` exceeds `patrol_pause_max`, and its idle motion asks for the start of an upward flight inside a test for a push downward, so never.
    The PS1 overlay rolls a byte's remainder by the maximum less the minimum where the minimum is the lower (`BA.OVL` 0x800aa52c), and from rest begins a flight up on a push upward as it begins one down (0x800addd8), through the `MoveUpStart` animation.
    - The rest of a patrol is the decomp's:
      the brains that wait on the timer and the one that pushes (0x800aa108, 0x800aa448, 0x800aa23c), the push decided by the line's neighbours and the bounds at its ends (0x800ad0ec), the line with the length its record stores (0x800adb84), the step along it (0x800ad938) and the move, in the executable's product and quotient, with the three bob tables (0x800af7a0, the tables at 0x800d244c, 0x800d2470 and 0x800d249c), and every motion that waits on its animation's end tests the last-frame bit.
    - Read by disassembling those routines in `BA.OVL`, with no run of them;
      `flyingslig.js` follows the PlayStation in the pause, and its motions are the decomp's, which leave `MoveUpStart` on the sheets undrawn.
  - **The decomp's Oddysee Slig waits out a wall and clears its zone as the PC build does.**
    Its walk, meeting a wall two strides ahead, stands only once the walk is on its last frame, and its constructor clears the patrol zone ahead of the scan for its bounds, with numbers of its own for a Slig no bound matches.
    The PS1 overlay stands the Slig on the update that meets the wall, as Exoddus's does (`D1.OVL` 0x800c03d8), and stores nothing to the zone but what the scan matches (0x800c44ec to 0x800c4640), in memory the allocator hands over as it finds it (the executable's 0x8007fabc, the BIOS's `malloc` beneath it), so the zone of a Slig short of a bound is whatever was there;
    Exoddus's constructor leaves a missed side the same way, as its decomp has it (`B1.OVL` 0x800c6f00 to 0x800c7058, the executable's 0x8006ec90).
    - The rest of a patrol is the decomp's in both games:
      Oddysee's idle, stand and MainMovement (0x800be7ec, 0x800be300, 0x800bdfec), its step along a line (0x800be5b8), the walk and its two ends (0x800c02d4, 0x800c08ec, 0x800c0954), the turn and the reload (0x800c1414, 0x800bf58c), the pause, the stopper and the walking brain (0x800c73b8, 0x800c498c, to 0x800c79cc), Exoddus's idle and MainMovement (`B1.OVL` 0x800be314, 0x800bd9f8), its walk, its end, the turn and the reload (0x800bf360, 0x800bf854, 0x800bfd68, 0x800beb14), its stopper and the walking brain's tests (0x800c7404, 0x800ca4d8), and `MapFollowMe` in the two executables (0x80018180, 0x80018940), every wait on an animation's end testing the last-frame bit.
    - Read by disassembling those routines, with no run of them;
      `slig.js` follows the PlayStation at the wall, and the side of a zone no bound gives, which nothing on the disc gives either, is the map's reading:
      zero, and the decomp's pair for an Oddysee Slig with no bound at all.
  - **The decomp's Oddysee Slog has its idle's test the wrong way round.**
    Its `Motion_0_Idle` goes on to the panting only where the current motion is not the idle, which it is whenever that motion runs, so by the decomp a Slog never pants.
    The PS1 overlay goes on only where it is the idle (`D3.OVL` 0x800b76e8), and on every such update that finds the Slog's point in the camera (the executable's 0x8003b5c8) plays sequence 17 once, let be while it plays (0x8004bcac).
    Read by disassembling the routine, with no run of it; `slog.js` follows the PlayStation.
  - **The decomp's Exoddus Scrab looks a grid ahead for a wall where the PS1's looks a grid and a half.**
    On frames 5 and 15 of its walk, and in the probe its patrol makes for a wall, a slam door, a stopper and a bound, the decomp tests for a wall a grid ahead, two at a run, and the PS1 overlay a grid and a half, three at a run (`SV.OVL` 0x800cff8c, 0x800cbd24).
    - The decomp's Oddysee update also sets the frame an animation was left on wherever its motion changes from any but the empty one, and the PS1's only where it changes from the empty one (`D2.OVL` 0x800bcfc0), so a new motion starts on its first frame.
    - And the strides are the discs' tables, the same 55 words in both games (`D2.OVL` 0x800a4034, `SV.OVL` 0x800a1f0c), each motion taking its table's entry for the frame it is on, where Exoddus's decomp rounds the three strides of a walk's start, its end and a run's start to two places and Oddysee's leaves a run's end its tenth at none.
    - The rest of a patrol is the decomp's in both games:
      - Oddysee's constructor with its floor probe (0x800bd414, 0x800bd7f8), its patrol brain and the pick of a walk or a run (0x800c3be4, 0x800c4564), ToNextMotion, ToStand and the step along a line (0x800c0ca8, 0x800c1070, 0x800c125c), the stand, the walk and its two ends (0x800c14cc, 0x800c166c, 0x800c1534, 0x800c19c0), the run and its two ends (0x800c1c38, 0x800c1b00, 0x800c210c), the turn, the howl and the shriek (0x800c2388, 0x800c3350, 0x800c3414, 0x800c3448);
      - Exoddus's constructor with its floor probe (`SV.OVL` 0x800cb2e0, 0x800cb7fc), its update and the hold a stopper keeps on it (0x800cab34, 0x800cc14c), its patrol brain (0x800d2c64), ToNextMotion, ToStand, the step along a line and the knock back (0x800cf21c, 0x800cedf4, 0x800cf654, 0x800d2b08), the stand, the walk and its two ends (0x800cfc9c, 0x800cfef4, 0x800d046c), the run and its two ends (0x800d05f8, 0x800d051c, 0x800d0ddc), the turn, the knockback, the howl and the shriek (0x800d0f00, 0x800d2a18, 0x800d2044, 0x800d2178, 0x800d221c), and the end-of-line test in the executable (0x80018ac4), every wait on an animation's end testing the last-frame bit.
    - Read by disassembling those routines, with no run of them; `scrab.js` follows the PlayStation.
  - **The decomp's Exoddus Fleech asks for a stopper and a slam door at one point where the PS1's asks over the grid ahead.**
    Its `HandleEnemyStopperOrSlamDoor` hands `TLV_Get_At` one point twice, the further of the Fleech's own and the one a grid ahead for a stopper and the one a grid ahead for a door, where the PS1 overlay hands it the nearer of the two and the further, the whole span between them (`SV.OVL` 0x800a9b88);
    and its patrol stops a crawl that is past its target, where the PS1's stops one that is on its target or past it (0x800b0b68), which tells only where a frame of the crawl stands two updates;
    its fall keeps a stride of 3.6 units a tick at the most, where the PS1's keeps 25 sevenths (0x800ae0b4);
    and its climb tests its swing for a wall from 20 units over where it comes to, 10 at half scale, where the PS1's tests from 10 and 5 (0x800aee4c).
    - The rest of a patrol is the decomp's:
      - the constructor and its set-up, which stands the Fleech on the floor under its rect's corner and then on its grid (0x800a8a38, 0x800a8d4c),
      - the update (0x800a9704),
      - the patrol brain with its wait an update at a time before a crawl and its target in whole units (0x800b02dc),
      - the idle and its start of a crawl (0x800ad854, 0x800ad26c),
      - the return to idle with its snap and its roll (0x800ad3f8),
      - the crawl by its table of seven strides, snapped once on each visit of its last frame (0x800ad9a0, the table at 0x800a04e0),
      - the step along the floor, which puts a patrolling Fleech back and turns it where its floor ends (0x800ad508),
      - the cry, the knockback and the stop (0x800ad774, 0x800adc04, 0x800adce4),
      - the fall and the landing, with the idle's probe for the floor that starts one (0x800ae00c, 0x800ae718, 0x800ad8a4),
      - the motion it lies down through, on an animation of five frames that stand eight updates each (0x800ae6dc, `FLEECH.BAN`'s seventh, at 0x5148),
      - the brain's states that lie it down and keep it asleep (0x800b0684, 0x800b04a8),
      - its sleep, which breathes and lets a Z go (0x800ae468),
      - the sleep it hangs through, which puts it across by four times what the routine the decomp calls `Math_Cosine` makes of its angle, which is minus the sine (the executable's 0x8004f880, which reads its quarter of a sine negated through the first half turn, its `Math_Sine` the same routine a quarter turn back and so the cosine, 0x8004fb54), and then steps the angle (0x800ae7f0),
      - its tongue's render, two quads to each of four stretches, each joint laid along the engine's angle of the tongue's two ends, a whole step of 256 to the turn (the executable's 0x800500a8), and cut to a whole unit by a divide by 65535, counted from the corner of the camera in view, which the map takes to be the screen its Fleech is drawn on (0x800ab5b0, their set-up at 0x800aa80c), with the frame callback that puts its mouth (0x800aadd4),
      - the probe for a hoist to climb (0x800a9e7c),
      - and the climb itself:
        the brain's hoist branch and its states that turn it to the hoist and wait the climb out (0x800b0ab0, 0x800b10f0), the raised head, the climb and the settling (0x800aea1c, 0x800aecf8, 0x800af070), and the tongue's setter and update (0x800aab40, 0x800aaef8), every wait on an animation's end testing the last-frame bit.
    - Every Fleech rolls on one cursor into the dice, a byte of the overlay's own (0x800dbb90) that 23 places of its code step and none clears:
      the constructor's for a hanging Fleech's swing (0x800a8c28), the return to idle's and its copies in the motions that end on one, and the brains' own, the first of them the patrol's opening state, which every Fleech rolls in on its first update, one placed asleep or hanging too (0x800b03f8).
    - Read by disassembling those routines;
      the sleep it hangs through was also run on the disc beside the map's, from each of the 62 hanging Fleeches' start bytes through a full turn, and so were the tongue's render, over the tongues the map draws and over made-up ones, and the climb, from the state each shipped climb starts in and over made-up ones.
      `fleech.js` follows the PlayStation.
  - **A closed trap door is a floor its path's lines do not hold.**
    A trap door's constructor adds a line across its top to its path's collision, from its rect's left to its right at its top, where its start state is another than its switch's, and an open one's adds none (Exoddus's `SV.OVL` 0x800d945c with the executable's 0x80050b00, Oddysee's `R1.OVL` 0x800d0290 with 0x80041688).
    The line's type is 32, or 36 for one of Exoddus's at half scale, which every probe that asks by a mask takes by its remainder by 32: a floor of its plane.
    No link names it, and a walker at an end of a line that no link leads on from takes the first line that starts within eight units of it, of the same type by that remainder in Exoddus and of any in Oddysee (the executables' 0x800215e8 and 0x80066a58), so a floor that seems to end at a trap door goes on over it.
    - A lift at rest lays the same floor across its record's top:
      its constructor hands its record to that set-up and sets the line's type to 36 at half scale in both games (Exoddus's `SV.OVL` 0x800b3de0, the same in the mines' overlays but for their art, and Oddysee's executable's 0x80053630).
    - A fresh game's factory builds a lift at its shaft's start point as a camera that lists one of its stops loads, looking for that start point up to three screens above and below a stop that is none, and builds none where a lift already stands within a stop's span (Exoddus's `LK.OVL` 0x800de3c0, the overlay of Mudanchee Vault path 2's factories, and Oddysee's `R1.OVL` 0x800cdedc, one routine in every path with a lift);
      a shaft with no start point in that reach gets its lift at the stop whose camera loads first, a later stop of it finding that lift standing.
      - Four shafts of Exoddus hold none:
        one of the Brewery's path 6, whose upper stop the floor from the path's one way in ends at, and a stop alone on three of the demos' paths (the Mines' 8, the Brewery's 8 and 13), which a demo's save restores as a fresh level holds it, with no lift on its shaft (the saves read off `ST.LVL`, the walk that restores one in the decomp alone).
        The map stands such a lift at the first stop its path lists, a choice where the game goes by the camera that loads first.
    - The factories were run, each path's own over its every lift stop on both discs with no lift alive, and over four stops with one alive on their shaft;
      the rest was read by disassembling those routines, with no run of them.
    - `walled` in spritekit.js lays the floors in a walker's world, a lift's wherever the map draws one.
    - An Oddysee Mudokon whose own ray meets no floor of its plane, neither its path's nor one of these, is not stood at all:
      its constructor keeps a height only where the ray answers (R1.OVL 0x800b2d50), which leaves it at the top of the path, out of every screen, and run so on the disc it is never drawn and asks for no sound.
      None is placed so, but an edit can put one anywhere.
  - **The decomp's wells start their leaves by the PC's screen, and its fixed-point product is not the PlayStation's.**
    Its `Well` starts a leaf at the rect's left plus half its width scaled by 40/23 (`PsxToPCX`, the PC screen's width in a world measure), lets leaves go only where `emit_leaves` is 1, and in Exoddus takes `leaf_x` and `leaf_y` as set only above zero;
    the PS1 overlays start a leaf at the mean of the rect's two x's, cut toward zero, let leaves go on any `emit_leaves` but zero, and take either field as set at any value but zero, Exoddus adding the path's Abe start to it.
    - And the arithmetic of a leaf's flight differs twice:
      the decomp's `Math_FixedPoint_Multiply` works on magnitudes and so cuts toward zero, where both PS1 executables multiply with `mult` and shift the 64-bit product down sixteen, which cuts toward minus infinity, a raw unit lower on every negative product that is not whole (the divide is the decomp's);
      and the PS1 raycast cuts its 24.8 products toward zero, through a signed 64-bit divide, where the decomp's `Raycast_Impl` cuts them down through an unsigned one.
    - `well.js` and `raycastFixed` in collide.js follow the PlayStation in each; `fpMul` in patrolkit.js, which the debris bursts are flung by, is the decomp's product.
    - The rest is as the decomp has it.
      Verified by disassembling the well's constructor, its two inits and its update and the leaf's constructor and update in `F1.OVL` and `MI.OVL`, the same code once addresses are masked in each of the 11 Oddysee overlays and 37 of Exoddus's 191 that link them, and the factory of every path that places a well, and by `tools/well_verify.py`, which runs them in `tools/oddmap/r3000.py`'s interpreter beside a model of them over each of the 164 cameras whose wells let leaves go ([ps1-well.md](ps1-well.md)).
  - **Exoddus compresses its frames with two schemes the decomp never saw.**
    PS1 Oddysee frames use compression ids 0, 2, 3 and 4, the PC algorithms;
    PS1 Exoddus tags 10,392 of its 11,045 frames 6 or 7, a pair-substitution coder in eight- and six-bit variants that alive_reversing aborts on (its ids 7 and 8) and only paulsapps/alive ever implemented, from the PS1 demo.
    `decode_psx67` is that port, and it reads every frame on both discs clean with nothing of alive's one-row clip: the output runs to wherever the input ends and the frame's remainder stays zero.
  - **260 Exoddus chunks are one pre-rendered sheet.**
    A non-zero header word followed by ten zero bytes marks it:
    the word is the single frame's header offset, and each frame info's header-offset slot holds a sub-rectangle instead, packed `x, y, w, h` from the low byte up.
    Oddysee never ships the shape; its header word is the CLUT size.
  - A CLUT entry of `0x0000` is a transparent texel and bit 15 is the PlayStation's semi-transparency bit, which blends the texel only on a polygon the object flagged semi-transparent;
    about a quarter of an ordinary sprite's pixels carry it (the soft edges), and a Dove's whole palette does while the Dove clears the flag.
    The atlas keeps it as a third alpha state, 254, and the viewer decides per object.
    The polygon's mode says how such a texel is blended: half of it over half of what stands behind, the whole of it added, the whole of it taken away, or a quarter of it added.
    A texel without the bit covers what stands behind it whatever the mode, as the four in the middle of Oddysee's flint glow do.
  - An object that takes its colour from a table of tints takes its level's row, or the table's last where no row names the level.
    The decomp misleads about three of Oddysee's:
    where no row names the level its PC build leaves a Slig and a timed mine the colour every object starts with, and the disc's routine (EXE `0x80021378`) takes the last row;
    and the disc's table for a moving bomb has a row for the Scrabanian Temple that the PC's lacks.
  - An object's own animation is set up to be lit in the object's colour and to blend the texels that carry the bit.
    Any further one it holds, a light or a part, stays a raw texture, drawn in the colours it is stored in, and solid, until the object's code says otherwise (Oddysee's EXE `0x80020644` and `0x8006410c`, Exoddus's `0x80026284` and `0x80019468`).
    A rope's segment, a web line's and a burst's piece are copies of the picture of the object's own animation, lit and blended as that is (`0x800659a0` and `0x8001ba50`).
- The LCD screens' font is `LCDFONT.FNT`, one `Font` chunk per level archive:
  a header `{s16 width, height, depth, colours}`, a 16-entry CLUT and the 4bpp texels, low nibble first, 112×109 and identical across a game's levels, the two games' differing in one glyph:
  Exoddus drew a colon where Oddysee had a stray mark, and Oddysee's table points its colon at a blank cell, so an Oddysee colon draws nothing.
  The CLUT is dead data: a screen colours its glyphs through two palettes compiled into its own code and swaps them at every message end, the first drawing the letters green and the second red.
  - **The glyph rectangles are not in the file.**
    They are a 157-entry `{u8 x, y, w, h}` table in `SLUS_*`, which `glyph_table_windows` finds by its shape rather than an address, as `read_dice` finds the random table:
    entry 0 is the gap drawn after every glyph and entry 1 the width of a space, a printable code's glyph is the code less 31 and a button code's the code plus 137 (Exoddus's measure and draw take a button code from 0x07 and Oddysee's from 0x08, the engine spacing 0x07 as a space there;
    the port takes Exoddus's bound for both, which only a code no message carries could tell apart), the lowercase entries repeat the uppercase ones, so every letter draws as a capital, the twelve button codes draw the PlayStation's own buttons, and the slot past the end is zero.
  - **The decomp's font and LCD numbers are the PC build's.**
    Its glyph tables are for a font re-rendered at 14 texels a glyph on a 640-wide screen, its screens step 3 PC pixels a tick, its `LCD_PS1_SPEED` guess of 6 is wrong, and it measures an Exoddus character two pixels wider than it draws one.
    The PS1 overlays step an Oddysee screen 2 pixels a tick and an Exoddus one 3, advance the pen by a glyph's width plus the gap and by the space width alone for a space, measure a character the same way, so the scroll is seamless, read the message's end on the character they have just stepped onto, flicker every glyph's colour by ±50 a channel a frame rather than ±40, draw the text additively, every palette entry carrying the semi-transparency bit, and measure a string as every glyph's width plus the gap and a space's own width, with no trailing gap taken off, where the PC's world-space branch subtracts one.
    - The tally boards' numbers are the same story:
      the decomp's `Path_GetTotalMuds` is a relive extension table defaulting to 99 and 300, where the Oddysee overlays' render subtracts the two counters from the literal 99 and the Exoddus overlays read a per-level `s16` table of Mudokon counts, `[0, 75, 10, 5, 14, 26, 49, 14, 31, 90, 90, 5, 26, 49, 31]` by level id, that every overlay linking the board class carries, byte-identical, and the decomp keeps as `sMudsInLevelCount`;
      and the Stockyards entrance's `KillUnsavedMuds` writes `28 − rescued` into the killed counter on loading in the overlays as on PC.
    - Verified by disassembling the `LCDScreen` and `LCDStatusBoard` constructors, updates and renders in `R1.OVL`, `E3.OVL` and `MI.OVL` and the font's draw and measure in the executables;
      the overlay's load address falls out of its message table's pointers, as `string_table` derives it.
  - **The decomp's cut of a message is the PC build's, and so is the tick that hangs on it.**
    A screen's update asks the executable where its message is cut at the panel's right edge, and asks for its sound as that place moves.
    Both PS1 executables answer the first character whose pen has come to the edge or past it, or the message's end, where the decomp's Oddysee `SliceText` answers the last character short of the edge and never the end, and its Exoddus one the text's start once all of it is short of the edge.
    - So on the PlayStation a letter ticks as the character before it starts across the edge, a message's end ticks, the lead, being spaces, ticks nothing, and a blank message, of which its end is all there is, ticks at a screen's first update;
      Oddysee asks at every move that lands on no space and Exoddus at every other move, a move onto a space counted.
      The place is an address among the overlay's strings, where ids of one text are one string, every blank id and Exoddus's 50 and 57: a blank message after a blank one is no move.
    - The cut measures by a reading of its own.
      It reads no code past 0x7a as a glyph, where the measure and the draw read on to 0xaf, and Oddysee's finds a button's glyph 84 past its code, where the decomp's Oddysee draw and its measure of a character have it for the PC build's font, and so 9 across for every button, where codes 0x08 to 0x0f are drawn 14 to 19 across:
      the ticks after such a button come early, on nine of Oddysee's 25 lit screens.
      Exoddus's cut finds a button where its draw does.
      A button code past the twelve the font draws, 0x14 to 0x1f, is measured past the font's table, where Exoddus's executable keeps the count of the screens that share its font and then the font's own record (the table at 0x8007e158 ends on the count, at 0x8007e3cc), so its width there is whatever the game has written;
      no message carries one.
    - The update tests no camera and hands the plain call no volume, which asks for the row's own, 13 in Oddysee and 6 in Exoddus, and the fourth routine of the screen's table marks it dead at every screen change.
    - Verified by disassembling the two cuts (0x80023b28, 0x80029670), measures of a character (0x80023614, 0x8002915c) and draws (0x80023768, 0x800292b0) and the `LCDScreen` constructor, update and screen change in `R1.OVL` and `MI.OVL`, and by `tools/lcd_verify.py`, which runs the constructor and the update of every overlay that holds them, in `tools/oddmap/r3000.py`'s interpreter, beside a model of them over every placed screen and every message ([ps1-lcd.md](ps1-lcd.md)).
- TLV records (`games.py`'s `tlv` block): 0x18-byte header with payload at +0x18 in AO; 0x10-byte header with payload at +0x10 in AE.
  Door numbers are only unique **per camera** — a target door must be resolved inside the destination camera or same-screen door pairs cross-wire.
  - A camera builds the objects its own list holds, and the games file an object under different cells:
    Oddysee under the cell its rect's top-left corner falls in, Exoddus under the cell its rect's midpoint falls in (every object on both discs, read through the per-camera index table at the chunk's end, 5,625 and 10,602 of them).
    The two disagree for 3 Oddysee objects and 835 Exoddus ones, so code that asks which camera builds an object asks the game's own rule (`filedCell` and `filedAt` in [js/model/model.js](../public/js/model/model.js)), never the corner for both.
- An express well carries two destinations, one for each state of the switch it answers to (`disabled_well_*` / `enabled_well_*`, reaching the viewer as `to_*` / `alt_*`).
  - Either state can be a dead end, and a dead end is written two ways: naming the well's own id, so you drop back out of the well you entered, or left unpointed at the address the fields were born with.
  - `destOf` therefore prefers the state that *lands on another object* over the one that merely differs from the current path, since a dead end always differs.
    A state naming the well's own camera is a ride like any other when another well answers to it (the Slig Barracks hub pairs 6↔1, 5↔2, 8↔4, 7↔3 within one screen), and a bounce-back only when nothing but the well itself does.
- A destination whose level field was never set reads as level 1 (AE:
  Necrum Mines) while its path and camera keep the values that were right for a link inside its own level, so the triple looks plausible — 61 AE links name the Mines from another level and not one of them means it (23 naming `MI P0`, 28 the opening screen).
  - `destTrusted` ([js/model/model.js](../public/js/model/model.js)) believes a destination only where the partner it names is there to be found, and gates the follow, the tooltip's destination lines, the arrow stubs and `computeEntryPaths` alike.
  - A link naming no partner (`PathTransition`) has nothing to check and stays trusted wherever it points — that is what lets AO's two main-menu links follow into `S1`, whose grid the decomp does not tabulate.
  - `wayThrough` composes the two with the one guard everything reading the level graph needs: a hand stone's view is not a way through.
    `destOf` mints a destination out of `view1_*` and a view names no partner, so `destTrusted` believes it wherever it points, and a sight left in can elect a level's entrance or make the room it shows reachable.
    No view survives into consequence on either game's shipped data — not because the predicates filter them out, but because every one that passes all three then names the path it already sits on, which each caller drops for its own reason.
    That is why the guard has to live in one place: nothing in the sweeps fails when a caller forgets it, and `map-data.test.js`'s own cross-level walk omits it to this day with no consequence.
    Whether the path a destination names is one the map holds stays the caller's question, since the connection stubs deliberately label an off-path destination the level graph drops.
  - No destination in either game now names a level the map does not render, so the tooltip's off-map clause is unexercised by the shipped data and kept for the subset build that reaches it:
    a `--levels` tree still holds links naming no partner that point out of it, and the clause is what stops one promising a follow into nothing.
  - The partner check is cross-level only:
    `resolveTarget` is camera-bounded with a path-wide fallback, so within a level an unresolved partner is that strictness rather than bad data, and dozens of sound same-level follows depend on it.
  - A partner *is* found when nothing at all was set — level 1, path 1, camera 1, pair id 0 is a real screen holding a placeholder numbered 0 — so `targetAt` reads that whole address as the absence it is.
  - Key it on the level id, never on the pair number alone: AO's Monsaic Lines wells ride to `D1 P1 C1` and `F1 P1 C1`, the Paramonia one arrival well 0 and all, and are genuine.
  - Both the entry sets and the cross-level follows are pinned in `tests/unit/map-data.test.js`, the follows every crossing the shipped data can follow, which is one short of the games' own:
    Necrum Vaults to FeeCo Terminal 1 happens in a cutscene and no well pairs for it.
  - One probably-genuine link pays for the rule, and shows one-way rather than not at all:
    `BR P10`'s `Door@500,860` names `MI P24`, an address that read inside the Brewery lands on `BR P24`'s `door# 10`, which points back at it.
    It is the only link in either game a local re-read would recover, it never followed before the check either, and the `BR P24` side still does — so leave it.
- A BirdPortal's destination words are live only when its `portal_type` is travel:
  a worker (rescue) or shrykull portal dies where it stands and never changes the map, so its level/path/camera fields are dead data — in Exoddus near-universally the unedited 1/1/1 default, which would read as a link to Necrum Mines P1 C1;
  in Oddysee all but one zeroed, which would read as the menu level `S1`.
  - Both `tlv_extra_{ao,ae}` withhold `to_*` for non-travel portals; the raw words still reach `fields`.
  - The same trap points the other way for the Shrykull countdown:
    every portal ships `mudokon_amount_for_shrykull`, near-universally at the unedited 1, and only a shrykull portal ever reads it, so `LIVE_WHEN` in [js/model/fields.js](../public/js/model/fields.js) gates it on the portal's own kind.
- A TLV carries two decoded buckets.
  `extra` holds *derived, semantic* fields the viewer's navigation logic reads directly (`to_level`/`to_path`/`to_cam`, `door#`, `well#`, `portal`, `view*_*`, …) — hand-written per type in `tlv_extra_{ao,ae}`, since resolving level ids and pairing doors/wells isn't a raw dump.
  - `fields` holds the *complete raw archive* (every field, s16, dev name) for gameplay types, schema-driven.
  - The display writes both, so a key in both buckets prints its value twice — where the archive grows to cover a word `extra` hand-decodes under the same name, `extra` gives it up (AE's express wells did, for `switch_id`);
    a twin under a different name is a naming question, not a duplicate (AO's `trigger_id`, the wells' `well#`).
    A test pins that no object names one key twice.
  - `destOf`, and whatever reads a destination, takes it from `extra` alone, with one exception:
    `tlv_extra_{ao,ae}` write no `to_cam` for a `PathTransition`, whose camera word reaches `fields` only (`camera`, on all 65 of them a camera the destination holds), so `landingCam` in [js/model/model.js](../public/js/model/model.js) reads the screen a transition lands on off the archive.
  - Two value rules sit under the display's policy of which fields it shows, both applying however a field was admitted:
    `HIDE_WHEN_ZERO` drops a field whose 0 means absent (an unwired switch id, a flag nothing set), and `LIVE_WHEN` drops one the engine reads only when a sibling field says so, which the value alone can never tell you.
    A gate has to open on some shipped placements and close on others in each game that places the field, pinned in `tests/unit/fields.test.js` — a rule nothing satisfies hides its field everywhere, and a predicate naming a sibling the type doesn't carry reads the same.
- A message table's strings are 4-byte aligned, so splitting its blob on NUL mints a phantom empty entry per padded string and every id after the first lands wrong.
  Only the pointer array gives the index, and it is also where the table's empty entries live: they all point at one shared empty string rather than occupying the blob.
- Oddysee's hint flies spell from an alphabet compiled into the overlays beside their messages:
  the table of 36 message pointers, a zero word, the byte the flies' own cursor into the random table starts from (37) with three bytes the linker left as they lay, then a record per letter, zero-padded to a word, and at once the table of pointers to them.
  Only the 11 overlays that link the hint fly's code carry any of it, the message strings included.
  - A fly is no animation render.
    It is a bare `SPRT` whose corner is the fly's point, a screen coordinate truncated toward zero, which is toward the screen's own corner, with no frame offset read, a texel short of the frame each way where no frame holds one, raw and additive on layer 39;
    and it is textured from the animation's place in VRAM, so every fly shows whatever frame the hint's own animation stands on, twelve frames at two ticks each.
    A fly's loop reads the 64-entry quarter wave in `SLUS_*` through the routines the decomp calls `Math_Sine`, which is the cosine, and `Math_Cosine`, which is minus the sine.
  - **The decomp's hint fly update is not the PS1's flow.**
    Its state that sizes the swarm writes the block that tests the chant and forms the word twice, the first with no return, so as written it forms two words on one tick wherever the swarm is already the size the next word wants;
    the overlay has the block once, after the sizing loop, which a swarm of the right size skips, and forms a word from one call site.
    - A timer fires once the frame counter has passed it (`timer < now`, as the decomp has it), so the pause set to 15 lasts sixteen ticks and the hold set to 30 thirty-one.
    - A dot is its step on the letter's grid times 0x0000CCCC, a fly's velocity the way to its dot shifted right by four, arithmetically and once, as the word forms, and a fly has arrived when it is within a pixel both ways, tested before it moves.
    - The swarm's first fly rolls the engine's dice for its sound every tick, whether and then how loud, and while it loops a third byte goes:
      a looping fly passes its sound no pitch, and the engine's player rolls it one over the sound's own range, where a fly bound for its dot or on it passes its own and the player rolls none.
    - The chant is event 8, which only Abe's chant motion raises, read a tick late since the event tables swap once a tick, with no test of distance or camera.
    - The message is indexed by the object's id with no bound, and a letter by its code with the 0x41 folded into the table's address and no bound either way, so a code below it reads the letters' own bytes for a pointer:
      a comma reads four dots of the W, which is no address.
    - All of it was read off `E3.OVL`, whose hint fly routines are the other ten overlays' once addresses are masked, and the runs `tests/unit/hintfly.test.js` holds the port to come from a model of those routines, `tools/oddmap/hintfly.py`, which `tools/hintfly_verify.py` holds to every overlay's own code, run in `tools/oddmap/r3000.py`'s interpreter, on every field of the object and of every fly at every tick ([ps1-hintfly.md](ps1-hintfly.md)).
  - **Abe a GoGo's hint flies spell by three numbers of their own.**
    Every other release's hint fly code is the base's in each of its eleven overlays once addresses are masked, and so is the Japanese one's but for one immediate of its update and the layout in the routine that forms a word (`0x800a7dd4` and `0x800a75cc` in its `E1.OVL`, the same in its other ten).
    Its letters stand 19 units apart where the others' stand 16, and a word opens half of that a letter left of the point, the odd half cut toward zero:
    9 units for a word of one letter, 28 for three and 38 for four, where the others' eight a letter is whole.
    A dot is its step on the letter's grid times 0x00010000, so its kana are 16 units to the side with 3 between them where the others' letters are 13 with 3.
    And the hold is 75, which lasts seventy-six ticks.
    The rest is the base's: the grid opening eight over the point, the pause of 15, the twenty flies at rest, the twelve beside a word and the eight a tick.
- A path's record in the executable, the one naming its BLY file, names the overlays the path loads, each by its id in the executable's table of the disc's files, and an overlay no record names is loaded by no path, whatever it holds.
  - Oddysee's record names one, in two bytes, and a row of its table is a name and a sector.
    Exoddus's names four, a byte each, and a row is a name, the disc that holds the file (0 for both) and its sector on each.
    The first of the four is the path's own; the others take turns at the place behind it, the second loaded with the path and again once the third or the fourth has been.
    Verified by disassembling the base's `SLUS_007.10`:
    the map's change of path (`0x80048f5c`) loads the first at `0x8009f9e8` and the second at `0x800dd9e8`, `0x80055c74` loads the third there and then the second again, `0x80056d44` the fourth and then the second, and no other code reads a row for an overlay.
  - Every release's records name the files the base's do, and every Exoddus release's rows give each overlay the sectors its two discs' directories do.
    What none names is `C1.OVL` and `D6.OVL` on every Oddysee disc and `TL.OVL` on every Exoddus disc 1, and some of those hold another build's code, linked for another address by where its own calls land:
    `D6.OVL` on the English European, German, Italian and Spanish Oddysee (`0x800a295c`, `0x800a2a08`, `0x800a2d78` and `0x8009cff4`, where the paths' own load at `0x800a2970`, `0x800a2c20`, `0x800a2d7c` and `0x800a2da4`), and the test level's `TL.OVL` on the Italian Exoddus (`0x800a1ca8`, where they load at `0x8009fb2c`).
- Exoddus disc 1 ships `TL.LVL` as a 68-byte boot-config stub, not a LVL archive; the builder skips it.
  Archive reads are guarded (EOF raises, directories must fit their file) because a garbage header otherwise spins disc reads forever at end of image.
- Both Exoddus discs list every level but one each (disc 1 has no `BM.LVL` and disc 2 no `TL.LVL`), but each disc carries full content only for its half — the other half are stubs with path data and no cam files.
  Always pick the largest copy of a level across discs (the builder does).
- AE "ender" levels are the endgame revisits of areas the player returns to finish (the two vaults, FeeCo Depot, Slig Barracks, Bonewerkz) — same map geography, a distinct level id, the game's own term.
  The Brewery Ender (id 10, the Game Ender in the game's own level select) wears the term but is its own archive, `BM.LVL`, listed as the level `BM` and carrying no `section`.
  - The five reuse their base level's archive and the table parser deduplicates them into it, keyed on the level short, so each LVL file appears once in the level list, but TLV destinations still name the ender ids — the builder's id→short map must cover every id, not just the kept ones.
- A level's sound is a bank, a `.VH` and a `.VB` in its archive, read by `bank` in [tools/oddmap/sound.py](../tools/oddmap/sound.py) as the PlayStation's library opens one.
  The VH is `pBAV`, version 7 in each of the 29 banks the base discs hold (13 in Oddysee, 16 in Exoddus):
  a 32-byte header, 128 program records of 16 bytes, a block of sixteen 32-byte tone records for each program that has tones, and 256 16-bit sizes, each a count of eight bytes, 2,592 bytes and 512 a block in all.
  The VB is the bodies back to back, each a whole number of 16-byte blocks:
  a tone names its body by a number from 1, and a body lies where the sizes before it end, the table's first entry, which every bank leaves at zero, counted with them.
  - **A program's tones are found by counting, not by a field.**
    The library's open (the same routine in both executables, testing the form at 0x8007e200 in `SLUS_001.90` and 0x80078740 in `SLUS_007.10`) walks the 128 programs and writes into each how many before it have tones, and that number is the block a key-on reads the program's tones from:
    it is taken at 0x8007db48 in Oddysee and 0x8007842c in Exoddus, and the block's first slots, as many as the program counts tones, are tried for the note at 0x8007d51c and 0x80077d9c, each key-on first holding the number under the header's count of programs (0x8007b62c and 0x80075ab0).
    The header's count also says where the sizes begin.
    Each tone names its program as well, the spare slots past a program's count among them, and on the discs the two agree in every block, so the reader refuses a bank where they do not, one whose header counts other programs than have tones, and one whose sizes do not sum to its VB's length.
  - A spare slot is no run of zeros: each names its program, as every slot of a block does, and most carry the envelope words `0x80FF` and `0x5FC0` besides.
    Nor does a slot's body say whether it is keyed:
    program 7 of Oddysee's `F2SNDFX` and `F2ENDER` counts 15 tones, the twelfth with no body and the sixteenth, past the count, with one, as no other spare slot on the discs has.
  - **A body holds more than a voice plays.**
    What the sizes cut opens on a block of silence, and of the 640 bodies of the base discs that end, 628 carry one more block past the one they end on, flagged 7 and filled with one byte, one carries three and 11 none;
    the 20 that go round end on their last.
    No voice comes to a block past its end ([sound.md](sound.md)).
    A body's file on the site is the cut whole, and is named for all of it ([builder.md](builder.md)), so the two games' bodies of one sound are files apart:
    the red tick, the green, the LCD screens' effect and the motion detectors' are each a body of one size in both games' banks, decoding to the same samples, that differs in the 14 bytes filling the block past its end, 0x07 in Oddysee's and 0x77 in Exoddus's.
- The executable keeps a 60-byte record a level, in an array by level id, and `levels` reads what one names of its level's sound:
  at +8 the list of its banks, each entry a `.VH`'s name, a `.VB`'s and two words the game fills in, ended by an empty entry, at +12 its sequence file, at +16 its reverb depth and at +20 the level's name.
  The records are found through the sequence file each names, with no address given, and every level names one bank.
  Oddysee's array has 16 places, two of them naming nothing, and Exoddus's 17.
  - **An Exoddus ender loads a bank of its own out of its base's archive.**
    Each of the five enders that share an archive names a bank and a sequence file the archive holds beside the base level's (`SVENDER.VH` and `SESEQ.BSQ` beside `SCRVAULT.VH` and `SVSEQ.BSQ` in `SV.LVL`), so a path's bank follows from its level's id and never from its archive.
    Disc 2's copy of `PV.LVL`, the stub, lacks `PVENDER`, and `BRENDER` lies in `BM.LVL`, which disc 1 lacks; every other bank lies on both discs, the same bytes.
    Oddysee's two escapes and its board room are archives of their own (`F4`, `D7`, `R6`) with an ender bank each, the escapes naming their temple's sequence file, which their archives hold as well.
  - Each game's menu and credits name one bank between them, and `MONK`, a bank of one tone that no record names, lies in Oddysee's `S1.LVL` and in every Exoddus archive.
  - **The decomp gives Exoddus's test level the Mines' bank and `TLSEQ.BSQ`**;
    the disc's record for it (id 15) points at no bank and names an empty file, so `levels` holds none for it, and `TL.LVL` is no archive.
    Every other record names the bank, the sequence file and the reverb depth the decomp has for it, the depths 16 or 23 in Oddysee and 16, 24 or 32 in Exoddus.
  - **The reverb depth is a half the level change reads unsigned**, with the word at +8, off the record of the level it goes to, and hands the loader of a level's banks, which cuts it to sixteen bits, signed, and has the library write it to the reverb's output volume ([sound.md](sound.md));
    `levels` reads it unsigned too.
    Every record's word at +8 points at a list of its own, even where two levels name one bank, so the loader, which compares the list it is handed with the one it loaded last, loads at every change of level.
    `records` gives where each record lies, and every release's records hold its base's depths.
- The reverb's presets are a table in the executable beside a table of their work areas' starts, both reached by the library's routine that writes the reverb's parameters (`preset` in [tools/oddmap/reverbcode.py](../tools/oddmap/reverbcode.py)).
  A preset is a row of 68 bytes: a word naming the registers it writes, none for all 32, then the 32 registers' words in the order the SPU has them from 0x1F801DC0.
  Each game's table holds ten, and each start is `0x10000` less the preset's work area in eights of bytes, the area ending at the end of the SPU's memory.
  They are the PlayStation library's own:
  rows 1 to 9 are the published description's examples word for word, Room, Studio Small, Studio Medium, Studio Large, Hall, Space Echo, Chaos Echo, Delay and Half Echo, each start that example's size, and row 0 is all zeros where the published "Reverb off" has offsets of one.
  The start of the game's sound sets row 4, Studio Large, in every release.
- A sequence is a record of the executable's table of sequences, which names its file, and a chunk of the sequence file a level's record names, its BSQ, which goes by the id the name hashes to;
  `sequences` and `chunks` in [tools/oddmap/sound.py](../tools/oddmap/sound.py) read the two.
  - The table is found through the names, as the longest run of words a record's width apart that each point at a `NAME.SEQ` string:
    Oddysee's 164 records of 20 bytes, at 0x8008b28c in the base disc's executable, each the name, the id, the block and the volume as halves, the chunk's address and the slot the library opens the sequence in, and Exoddus's 144 of 16, at 0x80084840, the name, the id, the block and the volume as bytes, the slot and the address (`sequence_row` in `games.py`).
    - The game's players read Oddysee's block and volume unsigned and Exoddus's both signed, so that an Exoddus volume past 127 is one under none, which the player at the table's volume holds to 10 as it holds any under 10;
      every volume of either table is 127 or less.
    - On the discs every block is 0, every id and address none and every slot -1, the loader and the players filling in the last three.
      Exoddus's table names `MI_10_1.SEQ` twice.
  - **A chunk goes by the hash of its sequence's name.**
    The loader (0x8004c54c in Oddysee's executable, 0x8005a5cc in Exoddus's) is handed the table and the BSQ's name, keeps the table's address, gives each record the hash of its name once (0x8004551c, 0x800527b0), loads the BSQ and gives each record the address of the chunk of type `Seq ` whose id is that hash, or none where the BSQ holds no such chunk.
    - The hash reads a name's first eight letters up to a full stop, each a digit by its value, a nought first by nine, and any other by its capital's code less every ten, added to ten times what the letters before it came to.
      The disc's code reads `min(len, 8)` letters where the decomp's (`SEQ_HashName`) reads `min(len - 1, 8)`, so the two part only on a name of eight letters or fewer with no full stop before its last letter, which no name of either table can show:
      every one ends in `.SEQ`, its full stop before its last letter, and both read eight letters of a name of nine or more, as the 35 names with no full stop among their first eight letters are.
  - **Every chunk of a level's BSQ is a sequence's**, and named by the hash of one name of its game's table, and a name's chunk is the same bytes in every BSQ that holds it:
    Oddysee's 12 BSQs hold 446 chunks of 159 names, 157 of them apart, and Exoddus's 15 hold 367 of 140, 130 apart.
    Five of Oddysee's names are in no BSQ, `ABEMOUNT`, `E2AMB2`, `RE_2_1`, `RE_4_1` and `RE_5_1`, and three of Exoddus's, `ONCHAIN`, `PANTING` and `SLOSLEEP`.
    A chunk is the library's sequence:
    `pQES`, a version in four bytes, the ticks a quarter note in two and the tempo, its microseconds a quarter note, in three, all big-endian, the rhythm in two bytes, then one track of events, each after a delta of seven bits a byte, to the event that ends the track.
    Every chunk of both games' is of version 1, 480 ticks a quarter note and a rhythm of 4/2.
- A sound effect is a row of a table in the executable, not a recording:
  a block, a program, a note, a default volume and a pitch range, which Oddysee packs as three 32-bit words, three 16-bit ones and two bytes of padding and Exoddus as four bytes and two 16-bit words (`effect_row` in `games.py`).
  Every row of both main tables names block 0, which the decomp's loader gives the one bank a level names (it loads `MONK` apart, as block 32), so one row keys other tones, other bodies or none from bank to bank:
  the hint fly's, program 27 and note 60, keys one tone in eight of Oddysee's banks, through two bodies, and none in the three ender banks, the menu's or `MONK`.
  `table` finds a table by the rows the decomp has for it ([decomp.md](decomp.md)), at the one place where more than half of them lie, and returns the disc's rows under the decomp's names.
  - **The decomp's tables are the PC build's.**
    Oddysee's main table, 113 rows, is the decomp's byte for byte; Exoddus's, 122, differs in one row: `SligShoot` plays program 2 on both discs, as Oddysee's does, where the decomp has 39.
  - **A class's table runs as far as its disc's code says, which is not as far as the decomp's array.**
    Each runs from where its routine indexes it to the first address past its first row that its unit's code names (`_length` in [sound.py](../tools/oddmap/sound.py)), and each of the three kinds of named address passed over holds a count on the base discs.
    What a table's own routines alone name: Oddysee's movement routine loads its own row 18's volume and Exoddus's Paramite routine its row 5's, which would end the two at 18 and 5 rows.
    What lies in a row a class's routine hands a player whole:
    each movement routine hands its game's voice table the row a soft landing plays second, Oddysee's row 18 and Exoddus's 16, which would end each voice table there.
    And a field of the table's first row: Exoddus's main menu loads the volume of the Scrab table in its overlay by an index, which would end that copy at none.
    - Between a table and the next address named 2 bytes lie unnamed in some copies of three tables, Oddysee's Slig speech in five overlays and its Scrabs' in two and Exoddus's Slig speech in two, under a row's width.
    - The decomp declares Oddysee's movement and voices one array, which the disc's routines index as two tables, and pads five of Exoddus's ([decomp.md](decomp.md)), so that its Paramite table in `ST.OVL`, which ends where the overlay does at 10 rows, cannot be read at the decomp's 12.
    - Where both have a row the two agree but in three:
      Oddysee's two whistle rows, `eWhistleHigh` and `eWhistleLow`, are all zeros on the disc where the decomp has program 58 at notes 61 and 60, and Exoddus's grenade row, `eThrowGrenade`, keys program 2 where the decomp has 39, as its main table's `SligShoot` does.
      The decomp's empty rows are the disc's: Oddysee's voices 0 and 16, and Exoddus's voices 0 to 2, 14 and 26 and its Paramite row 9.
  - **The decomp's class routines are the PC build's**, and the runs of `tools/class_verify.py` settle where the discs' part from them ([ps1-classes.md](ps1-classes.md)).
    - Oddysee's whistles, its voice words 1 and 2, are sequences 20 and 19 at 127 a side, or 90 for an object at half scale, where the decomp plays its array's rows 31 and 32, which the disc leaves empty;
      Oops is a sequence in both games, Oddysee's 23 at 110 or 85 and Exoddus's 16 at 127 or 90, as Exoddus's Stop it is 18 at 115 or 80, and its Paramite's All ya 20 at the sequence table's volume for it, as the decomp has them;
      Exoddus's German release plays Stop it at 127 or 90 on both its executables, as it plays Oops.
    - Oddysee's Slog rolls its running step, word 16, from rows 16 to 19 where the decomp plays row 16 alone, and plays any row at its own volume whatever its object's scale, where the decomp halves it at half scale;
      Oddysee's Scrab takes a volume it is handed where it is above none, which the decomp's ignores;
      Oddysee's soft landing takes any volume it is handed but none, where the decomp's takes one only above none;
      and Exoddus's Paramite takes any pitch it is handed but none, where the decomp's takes one only above none and gives -520 to any other.
    - As the decomp has them:
      the laugh the hero gives in Oddysee's Board Room and Rupture Farms Return and Exoddus's Brewery's ender, a soft landing's two rows and their volumes at half scale, a knockback's soft row in the levels each game names, Exoddus's footsteps three times as loud for an invisible object, its flying Slig's propellers pitched by its speed, its Fleech's crawl, its Glukkon's steps pitched by their count, its Paramite's Howdy three times as loud for the creature Abe controls, and Oddysee's Elum's words and its call of the movement routine.
- **The decomp's Exoddus plays every loop of the next screens at one pair of sides, and its Oddysee bomb one explosion.**
  The routine that starts a loop for a screen beside the camera's plays it at a side toward the screen and one away from it, both toward it for a screen above or below:
  `SLEEPING` at 55 and 15, `ONCHAIN` at 65 and 15, `SLOSLEEP`, `GRINDER` and Exoddus's `FLEECHES` at 50 and 15, `PARAPANT` at 35 and 10, and `PATROL` at 55 and 15 in Oddysee and at 45 and 15 in Exoddus, where Exoddus's decomp plays each at 55 and 15 (`ScopedSeq`).
  - And each game's bomb plays the table's two explosions in turn, `SLIGBOM2` and then `SLIGBOMB`, by a counter it keeps and steps ahead of each call, at none on the discs (0x8001f3cc in Oddysee's executable, 0x80025434 in Exoddus's), where Oddysee's decomp plays the first alone;
    the two are the same bytes in every BSQ that holds them.
  - The census reads the sides, as each loop's `joint`, and the bomb's sequence as the remainder by two of the count each game's executable keeps and steps at each call, over the table's place ([sound.md](sound.md)).
- **The decomp's calls for a sound are the PC build's.**
  A row of the census whose arguments are numbers is a call of the pinned decomp's and the reverse but for the few that stand, each with why, in the two lists of [tools/oddmap/pccalls.py](../tools/oddmap/pccalls.py), which a test holds both to ([ps1-soundcalls.md](ps1-soundcalls.md#the-census-held-to-the-decomp)):
  a moving bomb's hum, the hero's word as a Fleech's bite kills him and Exoddus's rolling rock among them.
- An effect is voiced by the game's player and the library's key-on beneath it, and **the decomp's voice is the PC build's** from the player down.
  [tools/oddmap/voice.py](../tools/oddmap/voice.py) models each game's as its discs have it, the law in its own words; these are the places the two part.
  - The decomp plays Oddysee's rows through Exoddus's player, which holds a volume to 1 at the least; Oddysee's own holds it to 10.
  - The decomp's key-on (`MIDI_PlayMidiNote_4FCB30`) tries all sixteen slots of a program and passes over a tone of no volume, where the library tries the program's first slots, as many as it counts tones, whatever their volume.
    It makes a side of the product of the caller's volume, the tone's and a global one, shifted down 21 bits;
    the library takes the volume through the bank's, the program's and the tone's, then through the tone's pan, the program's and the caller's, and Oddysee's squares each side over 0x3FFF, which Exoddus's does of a sequence's note alone.
    And it gives a note its pitch as a power of the twelfth root of two, of the note less the tone's centre and less its shift, in 256ths of a semitone, where the library reads a table of sixteenths of a semitone and adds the shift to the note, cut down to sixteenths and held to fifteen of them.
  - The decomp's change of pitch multiplies a channel's frequency by a power of the same root, in 128ths of a semitone, whatever the channel plays;
    the library reads its table again with the tone's shift, not held to fifteen this time, so a voice moves in sixteenths of a semitone, and it changes a voice only where the voice is still keyed with the bank, the program and the note the player names.
    How a player splits a pitch into semitones and 128ths is the PlayStation's in the decomp too, a pitch under zero coming out a 128th low.
  - The decomp's allocator takes a channel whose envelope stands idle, else one whose buffer has stopped, else the quietest, refused where that one ranks higher than the tone;
    the library's takes the first voice that is off and silent, else of the voices ranking no higher than the tone the lowest in priority, then in level, then the oldest.
  - The decomp sets a main volume of 100 for both games.
    Oddysee's start and reset of its sound hand the library 127 a side, which it sets in the SPU's main volume as 0x3FFF; Exoddus's hand it 100, which it sets as 0x3264.
  - **The decomp's Exoddus asks a third of a volume at half scale where the disc asks two thirds.**
    Its call for an effect at the row's own pitch (`SFX_Play_46FA90`) divides the volume by three for an object at half scale;
    the disc's takes two thirds, cut toward zero, as the decomp's call at a pitch (`SFX_Play_46FBA0`) and its call at two sides (`SFX_Play_46FB10`) do.
    The disc's calls and players also read a row's block, program, note and volume signed, which the decomp does of the volume in the call at a pitch alone;
    no row of Exoddus's main table holds a byte past 127, so no effect of the table shows it.
  - Verified by `tools/voice_verify.py`, which finds the players and the library's routines in each game's executable by their shape and runs them in `tools/oddmap/r3000.py`'s interpreter beside the model, over every row of the table of effects in every bank a level loads ([ps1-voice.md](ps1-voice.md)).
    The two games link other builds of the library, and where Exoddus's law is another the model says so term by term.
- Exoddus ships 25 paths made for its attract-mode demos, each a copy of a real area and unreachable however you play, and holding a `DemoSpawnPoint` TLV is the whole rule for spotting one ([js/model/demo.js](../public/js/model/demo.js), memoized per path;
  AO has no such type, so the rule degrades to "no demos" there with no per-game case).
  - No demo plays in five of them, `SV P14`, `FD P8`, `BR P7`, `BR P8` and `BR P29`, so what is said of all 25 is what they were made for, never that a demo plays there.
    This is read in every release's own code:
    only the title screen's overlay (`ST.OVL`) loads a demo's save, by the number its own list gives, for a demo picked off the menu and for one the idle screen starts alike, and no release's list names a save that starts in one of the five.
  - Nothing arrives at one and no level opens on one, both pinned in `tests/unit/map-data.test.js`, so the entry marks and the connection arrows need no demo case of their own.
  - That a path is a copy is written into its curated name (`[Demo] …`, test-enforced) rather than composed on at display time, so no caller has to pair a name with a marker.
