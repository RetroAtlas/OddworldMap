# Viewer: how the map plays sound

What a brain or a record with no brain asks for and what a reader is answered:
how a brain states each sound as the game's call for it, how its one-shot is an event stamped with its tick, how its pitch is settled, how a record with no brain says its sounds by the tick, and what a frame of the running clock leaves a reader to ask with.
Then how the page plays it:
the port of the voice's and the SPU's models, told its game by the index it voices, with the envelope a voice's level follows, the grid a body is drawn onto and the allocator over a pool its caller keeps, its key-offs and the game's stop;
the ports of the reverb's model and of the sequencer's;
the rule of who hears;
what a type's card offers of its sounds and the bank it voices each in;
the pass a frame, with the listener and the zoom's gain, the one Mine of a screen that is heard, what the pass cuts, the place of its own each voice sounds in, the sequences it steps, the reverb the effects are sent to, what the map refuses itself of a bank's file and every silence with the line the setting's row says of it;
the press that plays a card's sound, each voice drawn at its own pitch with its envelope for its hold or its interval and started at its call's frame, a sequence's notes a schedule on a pool of the press's own;
the page's side of it, with the files and what a failure does;
and sound as a browser plays it, the audio graph with its limiter, the duck a bus stands under, a bus's send to a reverb, the click or key that makes its context and the hidden tab.
What the discs hold of it, how it is read, the law it is voiced by and the census of the games' calls are in [sound.md](sound.md).

## What a brain states and what a reader is answered

In the viewer a sound begins in a brain.
A brain states each sound it makes in `SOUNDS` of [js/engine/patrolkit.js](../public/js/engine/patrolkit.js) and asks for it where its object's update does, through `sound`, which hands the statement on to `play`, the engine's player as far as a brain meets it;
what it asked is read back through `resolveSounds` in [js/engine/motion.js](../public/js/engine/motion.js), as what it gives off is through `resolveEffects`.
The hint fly's brain and the LCD screens' say what they do held to a model of the console's ([ps1-hintfly.md](ps1-hintfly.md), [ps1-lcd.md](ps1-lcd.md)).
The Mudokons' scrubbing brains say their two strokes on the frames their motions call for them on, a standing scrubber's on its loop's first and sixth and a crouched one's on its third and seventh, and none on the update that finds the animation newly set, whose frame counter stands at -1, before its first frame:
each read off both discs' code, where a motion compares its animation's frame and where an executable sets an animation.
Exoddus's chiseller says its stroke with its sparks, on an update that finds its chisel on its last frame and the game's frame count odd, by a call handed the Mudokon's scale, which its disc's code says likewise.
A worker of Exoddus's placed sad says its sigh and one placed angry its line through the Mudokon's voice routine, each on the update that starts its speaking, the sigh as the hold of a worker its own roll stood up at a break runs out and the line as the listening brain's first state finds that worker standing, at the one volume the routine hands the player where its call hands it none, the row's own, 90 for the sigh and 127 for the line, and at the pitch its record's voice pitch gives, one of none changing nothing, as its disc's code has it;
the console first turns an angry worker to face Abe, which the map leaves out, having no Abe, and its routine plays two thirds of the row for a Mudokon at half scale, 60 and 84, which its brain states for a worker there, though no level places one in a mood.
Oddysee's sit-chanting Mudokon says its chant by the player of a sequence at two sides, `seq/MUDOHM` played once at 50 a side, at 30 for one at half scale, on every update that finds the sequence not playing by the library's test, the update its constructor ends on among them:
the motion it sits in makes the test and the call (L1.OVL 0x800ae3a4, the test EXE 0x8004c298), its brain sets that motion on its first update and nothing a fresh game holds moves it on (0x800b2ad4), a change of screen marks one not placed to persist dead (0x800afd70) and its destructor stops the sequence while that motion stands (0x800af1d0), each read on the disc.
So the brain states that stop too, and a screen's chanters, the eleven of the Monsaic Lines three to a screen or one alone, start the chant once between them and again as it ends.
The Slig's brain says a step on its walk's sixth and fifteenth frames and its turn on every update of the turn, through its class's routine, at the two sides the routine hands the player on the camera's own screen, both discs' code saying the same of the frames;
a Slig at half scale states the sides the routine lowers them to, Oddysee's half its row's volume and two thirds of that and Exoddus's two thirds, as the model of the class routines has them ([ps1-classes.md](ps1-classes.md)).
An Exoddus Slig's brain says its reload through the same routine on the two updates that find the reload on its second frame and its gun's cock on the two that find it on its fifth, at the row's 60 a side and the 40 the routine lowers them to for one at half scale, as its disc's code has it (B1.OVL 0x800beb14);
a Slig reloads where it would walk into a wall a grid ahead and its stand's timer is past, and Oddysee's reload makes no call (D1.OVL 0x800bf58c).
A sleeping Slig's brain says its snore through the same routine, in on the frame counter's multiples of sixty and out twenty frames past them, the two updates it lets a Z go on, as both discs' code has it;
a sleeper in the background states what the routine makes of its row there, 40 a side in Exoddus and 20 in Oddysee, where no level places one.
A sleeping Slog's brain says its snore through its own class's routine on the same two updates, its snore on the first and its snore again on the second, at the row's 70 a side, as both discs' code has it;
Exoddus's three in the background state the same sides and the pitch its routine raises the snore to, 1,524, where Oddysee's routine reads no scale and plays the row as it is.
One of Exoddus's, FeeCo Depot's on FDP04C19, whose anger switch is the always-on id, the console wakes as its screen loads, and the map snores it on.
An awake Slog's brain says its bark through the same routine on every update that finds its head-raise on its first frame, the update after the one that sets it and, where the idle it leaves stood on its own first frame, that one too, the motion running there on the animation still set, though not on an Exoddus Slog's first update, which comes ahead of every frame, the game's main loop building a screen's objects after a frame's updates and its pass over the animations and ahead of the count's step (EXE 0x80044bfc, the map's screen change called at 0x80044f84, read on the disc), at the row's 100 a side and a pitch the player rolls over the row's range;
its growl on the update that finds the growl on its fourth frame after a bark, once a bark, which may be the update that sets the growl, as the idle stands on its fourth, at the row's 60 a side;
and the growl its head comes down on, on the update that finds the head-raise on its last frame, where a roll of 0 to 100 comes under 30, at the row's 50 a side, as both discs' code has each (D3.OVL 0x800b7600 and 0x800b8ba8, B3.OVL 0x800c8444 and 0x800c9aa4).
Exoddus's thirteen in the background state the same sides and each pitch 1,524 higher, the bark's roll with it, and Oddysee's routine reads no scale.
Twelve of Exoddus's, whose anger switch is the always-on id, the console sets on Abe as their screen loads, and the map leaves them at their posts, sounding as the rest do.
Its scratch it says by the player of a sequence at its table's volume, `seq/SSCRATCH` played once and started over where it still plays, whatever the Slog's scale, on each update that finds the scratch on its fifth frame, and on the update that sets the scratch too where the idle it leaves stood on its own fifth, as both discs' code has it (D3.OVL 0x800b8b3c, B3.OVL 0x800c9a38);
the console keeps one record of the sequence, so one Slog's scratch starts over another's of its screen.
Oddysee's Slog says its panting by the same player, `seq/PANTING` played once and let be while it still plays, on every update that runs its idle motion, so on none that sets a bark, a growl or a scratch nor on the one such a motion ends on, and only where the Slog's point lies in the camera in view, as its disc's code has it (D3.OVL 0x800b7684):
the rule tells its brain whether its record's point lies in its own cell's camera (`inCamera` in [js/engine/collide.js](../public/js/engine/collide.js), the console's test, EXE 0x8003b5c8, read and run beside it), so nine of the ten awake ones pant, end to end, and the one of Rupture Farms Return's path 18, 49 units past its window's end, never does.
Exoddus's Slog makes the same call (B3.OVL 0x800c84f0), and no file of Exoddus's holds the sequence, so its brain states none.
A sleeping crawling Slig's brain says its snore through the Slig's routine with each Z, every 32 frames, out on the frame counter's multiples of 64 and in 32 frames past them, as its disc's code has it, where the PC build says out where the frame counter over 25, cut whole, is odd;
one in the background states two thirds of its row's volume a side, 40, though none of Exoddus's 23 sleeps there.
Eleven of them, whose panic switch is the always-on id, on Slig Barracks' screens BAP04C08, BAP07C03, BAP07C08 and BAP07C10, the console wakes as their screen loads, and the map snores them on.
A sleeping Fleech's brain says its snore through its own class's routine, in on its sleep's first frame and out on its fifth, on an update that finds the frame counter a multiple of four and none that finds the sleep newly set, as the first update of a Fleech placed asleep does, its constructor setting the sleep's animation (SV.OVL 0x800a8cb8 on, read) and that update coming ahead of every frame, on the ground or hanging, as its disc's code has it;
those asleep in the background, on the ground or hanging, state two thirds of their row's volume a side, though no level hangs one there.
Four of them, on the ground of Mudanchee Vault's screens SVP06C16, SVP06C21, SVP09C06 and SVP14C06, whose can-wake switch is the always-on id, their wake switch an id nothing sets, the decomp wakes at the first howl or shriek on their screen or as a Scrab comes within eight grids of them on their level, read in the decomp alone, and the map, which draws an object from the state it is placed in, snores them on.
A Fleech that lies down to sleep on its patrol says the same snore by the same statements once it sleeps, the one motion's routine breathing for both, and lets its Zs go from where it lies (SV.OVL 0x800ae468, read on the disc):
the four of Mudanchee Vault's screen SVP01C05, the first of them asleep 121 updates in.
A patrolling Paramite's brain says its turn through its own class's routine, once a turn, on the update that finds the turn on its first frame, at the row's 40 a side and the pitch the routine gives it, -520, as both discs' code has it;
Oddysee's routine reads no scale, and Exoddus's plays two thirds of the row for a Paramite at half scale, 26 a side, which its brain states for one there, though none that patrols stands there.
A Paramite pants by the player of a sequence at its table's volume, `seq/PARAPANT` played once and let be while it plays, on every update that finds its point in the camera in view, ahead of its brain and whatever its motion, as both discs' updates have it (F3.OVL 0x800bdec8, PV.OVL 0x800be698):
one on patrol asks of the point the update before left it at, and one with no brain, waiting in view or hidden to drop on its web, asks by its cycle's kind where the rule found its point there, a hidden one's the point Exoddus's constructor builds it at, twenty units up or a grid to a side by its entrance, on a floor a probe 24 units down from there finds (PV.OVL 0x800bec84).
So 33 of Oddysee's 43 pant, on 21 screens, three on patrol and seven that wait standing beside their windows, and 83 of Exoddus's 84 on 46, the hidden one of Mudomo Vault's path 5 being built into a cell that holds no screen.
The update's other branch stops the sequence where the Paramite's point is out of the camera and no other Paramite's is in it (F3.OVL 0x800beec4, PV.OVL 0x800bfa6c), and a Paramite's screen change marks it dead at a change of path, level or overlay alone (F3.OVL 0x800bf2ec, Exoddus's EXE 0x8005e070), so the brain states that stop and the pass makes it as its listener leaves a panting screen for one that holds none in its camera ([below](#what-is-heard-and-the-voices-it-becomes)).
Oddysee's update also marks dead a Paramite placed to go when far away, once Abe is more than 1,536 units across or 480 up or down from it (F3.OVL 0x800be010 to 0x800be0d8, read on the disc), and its destructor stops the panting, so the console's panting starts over now and then as Abe climbs Paramonia Escape's path 9, whose 22 Paramites are all placed so;
the map, which has no Abe, plays it on, a choice.
A Slurg's brain says its stop by the plain call on the two updates that find its turning art on its first frame, as the pause of its timer begins and as it turns back at a bound, a wall or an edge, and on none that sets the art, at the row's own volume and a pitch the player rolls over the row's range, as its disc's code has it.
A Scrab's brain says its step through its own class's routine on four frames of its walk, the fourth, the ninth, the fourteenth and the nineteenth in Oddysee and the fourth, the eighth, the fourteenth and the nineteenth in Exoddus, on the first, the sixth, the eighth and the thirteenth of its run and on the sixth, the tenth and the twelfth of its turn, Oddysee's walk and run ahead of their stride and Exoddus's after it, where its probe has found no wall, at one roll of 40 to 50 for both sides, which its motion makes and hands the routine, and a pitch the player rolls over the row's range;
its howl on the updates that find the howl on its third frame, which stands two, both of them in Oddysee, each at a pitch its motion rolls anew, and in Exoddus the one that finds the frame count odd, at the row's 110 a side;
and in Exoddus its shriek on the update of the two its shriek's fifth frame stands that finds the frame count odd, at the row's 55 a side and its own pitch, which Oddysee's patrol never asks for, as both discs' code has each.
An Exoddus Scrab knocked back off a wall says the movement routine's thud on the update that finds its knockback on its first frame, at the 80 its motion hands the routine and a pitch the player rolls between the 400 it is handed and the row's own 1, and its own hit on the third frame, at the row's 60 a side and a pitch the player rolls over the row's range (SV.OVL 0x800d2a18).
The routine halves the volume of a Scrab at half scale, cut whole, so one in the background states a step of 20 to 25 a side, which its brain makes of the same roll of 40 to 50, a howl of 55, a shriek of 27 and a hit of 30, and the movement routine plays the thud of one at two thirds, 53.
A Greeter's brain says a word through the Slig's speech routine on the update that finds its timer run out and stops it to speak, the word the frame count's remainder by four names, Hi, Here boy, Get him or its laugh, at the 100 a side and the pitch of 700 its call hands the routine, as its disc's code has it;
its two at half scale state the two thirds of that a side the routine plays them at, and of the three records a Greeter is drawn as, its body's alone asks.
Its wheel's squeak it says by the call by the camera from the direction of its own point, at 10 and a pitch the player rolls over the row's range, on every update of its patrol that finds the frame count less the frame of its last turn a multiple of fourteen, a frame its turn alone writes, as its disc's code has it (NE.OVL 0x800b1b58 and 0x800b3038), the call handed the Greeter's scale, so that its two at half scale state it as one made at half.
Until a Greeter first turns the count is from memory nothing set, which the map reads as none:
a choice among the beats the console's may keep until then, and every Greeter placed has turned within its first hundred updates.
Its detector, the record its flare is drawn as, says its laser's blip by the call by the camera from its own point, at a volume of none, the row's own, on each update that finds the laser at an end of its sweep, as a motion detector's does, the one update sweeping both (FD.OVL 0x800ace24), the call handed the detector's scale, so that the two in the background state it as one made at half.
An awake Fleech's brain says its crawl through its own class's routine once a loop, on the update that finds the crawl on its fifth frame, after its stride and only where it still crawls, the routine rolling the row among three and then one roll of ten either way about the row's 70 for both sides, at a pitch the player rolls over the row's range;
and its cry on patrol on every update that finds the cry on its first frame, the two that frame stands and, ahead of them, the update its brain starts the cry on where the idle it replaces stood on its own first frame, the motion running that update on the animation still set, which a Fleech's update sets anew only once its brain and then its motion have run (SV.OVL 0x800a9704, read), at the row's 30 a side, as its disc's code has each.
The routine plays two thirds of a volume, cut whole, for a Fleech at half scale, so one in the background states a crawl of 40 to 53 a side, which its brain makes of the same roll of 60 to 80, and a cry of 20.
A Fleech that falls says its landing through the same routine on the update that finds the landing on its first frame, at the row's 100 a side, 66 in the background, and a pitch the player rolls from 256 to 384, as its disc's code has it (SV.OVL 0x800ae718).
One that climbs a hoist says its tongue's shot on the update that puts the tongue to the hoist's point, at the row's 55 a side, 36 in the background, with no pitch of its own, and the landing's word on each update its swing meets a wall (SV.OVL 0x800aaef8 and 0x800aecf8).
A Bat's brain says its call by the plain call on every update of its flight that finds it on a frame that is a multiple of three, its first among them, ahead of its move and so on the update that carries it off its line's end too, the effect rolled between its two rows and then a volume of 20 to 26, at a pitch the player rolls over the row's range, as its disc's code has it;
the map flies a Bat again from its perch where the console removes it at its line's end, so there its calls come again.
Its squeak it says by the player of a sequence at its table's volume, `seq/BATSQUEK` played once and started over where it still plays, on each update of its flight that finds the frame count past a timer that its take-off's end sets 0 to 90 frames on and each squeak 120 to 240, after its call and ahead of its move, as its disc's code has it (F2.OVL 0x800a51f0);
the console keeps one record of the sequence, so one Bat's squeak starts over another's of its screen.
An Exoddus Glukkon's brain says a word through its own speech routine on the update that finds the word's motion on its third frame, its chuckle where the frame count stood odd as its brain asked for a word and its laugh where it stood even, at the one volume the routine plays a call that hands it none at, its row's 127, whatever its scale, the call handing the routine no object, as its disc's code has it;
and its step through its own class's routine on the third, the seventh, the eleventh and the fifteenth frames of its walk, after its stride, at the row's 25 a side and a pitch of 127 for each step its walk has made, none at its first and, past its twelfth, 127 for twelve and the count's remainder by four, the count starting over as a walk begins, which its brain keeps and gives, so that a statement of the first step and one of the rest stand for each scale, as its disc's code has it.
The routine halves the row's volume, cut whole, for a Glukkon at half scale and plays two thirds of that, so the Brewery's one in the background states 8 a side.
Oddysee's background Glukkon's brain says a line by the call at a pitch on the update that starts the line's animation, once its pause is over:
a volume rolled from 110 to 127, then a byte that picks the pitch among 200, 328, 456 and 584, then the byte whose remainder by five picks the line among four, a remainder of four saying nothing and leaving the next update to take all three again, the call handed no object, so as loud whatever the Glukkon's scale, as its disc's code has it.
A flying Slig's brain says its propeller through the Slig's routine at the end of its move, on every update whose frame count divides by three and, once the size of its speed is its top speed's, on every one whose count divides by two, the size the larger of the two whole parts of the step its move made, each cut toward zero, and half the smaller;
the word is one of three a byte's remainder picks, where the PC build's picks between two, at the row's 90 a side and a pitch the routine rolls 127 either way about 512 and 96 more for each whole unit of that size as far as eight, as its disc's code has it, so that its brain states the propeller hovering, as its card's call does, and at a pitch it gives;
one at half scale states the two thirds of the row a side the routine plays it at.
Its brain is a patrol's, so it whirs with the patrols on, where the console's whirs from its first update.
A well's brain says its leaf's call as it lets the leaf go, by the call at a pitch the leaf's constructor makes:
a volume it rolls from 19 to 24 and then a pitch from -900 to -700, the player handed the volume as rolled, where the PC build hands it three quarters of it, with no object in Oddysee and a scale of one in Exoddus, so that the call lowers nothing.
Exoddus's constructor takes seven off the volume of a leaf at half scale itself, so its wells in the background state the roll so lowered, 12 to 17, and Oddysee's takes it off at a scale no well has, as both discs' code has it.
The one brain flies the leaves of every well its camera lists, each record a copy of it, so every leaf rolls its two bytes on the dice of the brain's sounds in the order the leaves are let go, and a record asks for its own well's alone, by a statement of its own type, a local well's or an express well's.
A falling item's brain says its fall's air by the call at a pitch on the update that finds its delay spent, at 50 and a pitch of -2600, handed no object in Oddysee and a scale of one in Exoddus, whose own branch asks 25 of an item at half scale, and keeps the asking, which it stops on the update after the item lands, as both discs' code has it (R1.OVL 0x800aa6dc and 0x800aa938, PV.OVL 0x800a7380 and 0x800a76d0);
the air's body lasts some 26 updates at that pitch, so the stop reaches the air of a shorter fall alone, and cuts Exoddus's short within a frame of the engine's, where Oddysee's, whose tone's release in the farms' bank brings nothing down, plays on to its end.
Of Oddysee's the item that hums for its screen's, the first its camera builds in the two farms, says the grinder's distant hum by the plain call on every 87th frame of the game's count from the frame it was built on and its near hum on every 25th, each at 45, whatever it does and until it retires, none on its first update, the main loop building a screen's objects after a frame's updates and ahead of the count's step (EXE 0x8004e0fc and 0x8004e458);
the rule says which hums (`hums`), held to the model of the constructor ([ps1-fallingitem.md](ps1-fallingitem.md)).
Exoddus's two rumbles in the hums' place key no tone in any bank its items stand in, and its landing the map does not play.
An item of Oddysee's two farms says its smash on the update after it lands, once its fall's air is stopped, by the camera's test of its point (R1.OVL 0x800aa938 on, read on the disc, the test EXE 0x8003b5c8):
out of the camera in view, the chipper's sequence by the player at two sides, `seq/CHIPPER` once at 65 a side, then KillEffect by the call at a pitch at 90 and -700, FallingItemHit by the plain call at 33 and MeatsawUp at a pitch at 80 and -400.
In the camera it says KillEffect at a pitch at 127 and -700, then FallingItemHit by the plain call at 110, and an item of another level says FallingItemLand by the plain call at its row's own volume, then FallingItemHit at a pitch at 110 and -1536, each call handed no object and so as loud at either scale.
No placed item makes either with nobody playing, only the three of Rupture Farms Return's path 7 falling, each to land under the window of the camera that built it, so they are an edit's to hear;
that window is the one the brain tests its landing point against, the listener's camera being that one.
Exoddus's says its landing on that update too, with no test of the camera (PV.OVL 0x800a76d0 on, read on the disc, the Bonewerkz's copy alike):
FallingItemLand by the plain call at its row's own volume, handed the item's scale, then FallingItemHit by the call at a pitch at -1536, at 110 or, for an item in the background, the 55 its object picks itself.
The landing keys four tones, two of them through a decay that ends in a fall, each played under its envelope ([below](#what-is-heard-and-the-voices-it-becomes)).
It says the bounces of the debris it throws as its effects are stepped (`stepEffects` in [js/engine/effects.js](../public/js/engine/effects.js)), each on the update that turns a piece back short of the eye, its depth and 300 come under 15:
a stick's or a stone's by the call by the camera, after a roll of -64 to 46 the code throws away, at a volume of the frames its burst has left times 40 over 91, cut whole, and 25 with a roll of ten either way, where the PC build divides the frames by 91 alone and makes no first roll, from the side a byte picks, the camera's left under 43, its own screen under 85 and else its right, handed no object in Oddysee and a scale of one in Exoddus, so as loud whatever its item's scale;
and a scrap of Oddysee's meat by the call at a pitch, at a volume of 50 and a pitch rolled from -900 to -300, only where the scrap's own point lies on the camera's screen, as both discs' code has each.
A burst's own rolls for a bounce stand on its item's dice as before, three a stick or a stone, and the bounce's sound rolls on the dice of the item's sounds, the roll thrown away, the volume's, the side's byte and the player's of the row's own pitch.
Oddysee's meat saw's brain says its motor's two hums on the saw's own count of its updates, from its first and whatever the saw does, the distant one on every 87th and the near one on every 25th, each at 45, and its strokes at 50, the stroke down on the stroke's second update and every eighth after it and the stroke up on its second and every tenth after it, by a timer the update that starts a stroke sets two frames on, each by the call by the camera from the direction of the saw's own point, the top of its rise, as its disc's code has it:
the brain asks only where that point lies in the window of the camera that built the saw (`win`, the rule's to tell), the window's ends among it, as it does for every saw placed, and a saw whose rise tops out on another screen, which the console plays from there at two thirds or not at all, is a neighbour's and left out as everywhere;
a saw built on its way up reads a timer its constructor never sets, so the console's sounds that first stroke on every tenth update at whichever of ten beats its memory held, and the map takes the timer as a stroke's end leaves it, a choice, so that its first stroke up sounds as any other.
Exoddus's drill's brain says the end of its stroke by the call by the camera, on the update that ends the stroke out and on the one that ends it back, at 50 and handed a scale of one, so as loud whatever the drill's scale, as its disc's code has it.
It hums through its stroke by the same call for its movement, at 25 and its row's own pitch (MI.OVL 0x800a71f0 on, read on the disc):
kept as a stroke starts;
on each later update of the stroke as the call the console makes only where the word it keeps the mask in is none, kept as spare, so that a stroke whose screen comes to be listened from hums from then on;
and stopped on the update that ends the stroke back, ahead of that end's own call, an update on which the map makes no call of the hum's, the console's there being keyed and stopped in one.
The drill's destructor stops the mask too, as does its change of screen, which marks the drill dead whatever the camera (0x800a7130 and 0x800a7b0c, read):
on the map that is the fall a pass gives a voice that goes round as its listener moves.
Its constructor keys the hum as well, for a drill a fresh game builds switched on, by the camera's call for the point its base constructor has left at none, which is its path's corner, and then forgets the mask (0x800a6884 to 0x800a68c8 and 0x800a6c14, with EXE 0x80025e08, read).
The game's direction of a point is the screen in view, the one above it or the one to its left only where the point lies in that screen and the console holds a camera there, and the call makes nothing of any other (EXE 0x80048628, 0x80048914 and 0x80045ddc, read), so of the 85 placed drills so built none keys it:
none is built on its path's first screen or the one under it, and the two of the Brewery's path 6 built a screen to the right of the corner have no screen there, the console keeping no camera where a path has none by the decomp alone.
A drill is built switched on where its switch's reading is what its starting off is, a drill starting on at any word of its start but none (0x800a677c to 0x800a67f8, read;
the decomp has it built so only where its switch reads on and it starts off), which the rule tells the brain of one its path's first camera builds (`built`):
the brain states the call as that drill is built, under no name, so that no stop of a stroke's lets its voice fall, and the voice goes round until its listener moves, a choice, the console's sounding on until its voice is taken or every voice is stopped.
From the screen under the corner or the one right of it the call is a neighbour's, which the map leaves out as everywhere.
A moving bomb hums by the plain call for the security orb's hum, Oddysee's handed no object and Exoddus's the bomb's scale (D1.OVL 0x800b221c on and BC.OVL 0x800b2bd8 on, read on the discs, one routine in every overlay that links it).
The game keeps a word for the bomb that hums:
a bomb's update takes it wherever it finds it free or its own, ahead of whatever its state does, and where it has it, on each update that finds its animation on its first frame or its eighth, it stops the voices its last call keyed and calls again, keeping the mask, at 55 where the update finds it in its wait at a stopper and at 80 in any other state, its wait for its switch or for an alarm among them.
An animation is built on no frame and stepped after the updates, each of the bomb's fifteen frames standing two, so the calls fall on updates 2 and 3, then 16 and 17, and so on every thirty.
Neither constructor touches the word and the destructor frees it, stopping the mask (D1.OVL 0x800b1c28 and 0x800b1fa4, BC.OVL 0x800b26e8 and 0x800b2a28, read), so of the bombs a camera with no past builds together the first its list holds hums and no other, which the rule tells each bomb (`hums`):
one on each of the 24 screens of Oddysee's and the 16 of Exoddus's that hold a bomb, a bomb that runs on 9 and 13 of them, one that waits on its switch on 13 and 3 and, on two of the Stock Yards', one that an alarm is to set off, which the console builds unseen, its animation stepping all the same, the pass over the animations testing the animate flag alone (Oddysee's EXE 0x80064a18, Exoddus's 0x80019ce8, read).
A bomb that runs asks by its brain, and one that waits, seen or unseen, by its cycle's kind, as one that runs does while the patrols are held ([below](#a-record-with-no-brain-and-an-object-with-no-record)).
Exoddus places no stopper, so its brain states no wait, and its call is handed the bomb's scale, where Oddysee's is handed none, so one of its bombs at half scale, where no level places one, states its hum for an object there.
What sets a bomb off is left out, a creature whose rect meets its own (Exoddus's BD.OVL 0x800ac574, read), and its hum's end with it:
by the map's own walks one bomb comes on one, the Barracks' on BAP05C25, whose rect meets a scrubbing Mudokon's on its update 411.
A sleeper's Z says its pop as it turns to its burst, twenty units over where it was let go, by the plain call the particle's own update makes there on both discs (Oddysee's D1.OVL 0x800baa94 on, Exoddus's MI.OVL 0x800c33e0 on), where the PC build's makes it as the Z dies:
it is asked as the brain's effects are stepped (`stepEffects` in [js/engine/effects.js](../public/js/engine/effects.js)), by the statement the brain that let the Z go keeps under the game's name and `pop`, and so stated for each type whose brain lets a Z go on the map, the sleeping Sligs and Slogs and the Zzz spawners of both games and Exoddus's crawling Sligs and Fleeches, those that fall asleep on their patrol among them.
No run of that code has been held beside the brains, so the ticks those frames fall on are the stepper's.
And where a call waits on the game's frame count, on its parity or a remainder of it, the count is the map's, 1,000 as a screen's objects are built, where the console's is whatever the game has come to, so the phase of such a beat is the map's choice.
A record that runs no brain says its sounds by the tick, below.

### Having a brain state a sound

A step a line, by the rules the rest of this part gives:

- Find the call in the census, a row its object's update owns or leads to, and the entry of the type's card that names it, adding it where there is none ([curated-data.md](curated-data.md) has both):
  the statement is that entry's call key for key, less `call`.
- State it in `SOUNDS` of [js/engine/patrolkit.js](../public/js/engine/patrolkit.js), from the brain's own module, under the brain's name in `BRAINS` and a name of its own, one for each game that makes it:
  `SOUNDS.lcd = { AO: { game: "AO", object: "LCDScreen", routine: "plain", effect: "LCDScreen", volume: 0, pitch: 0 } }`, with `before` for the rolls its code makes on the way to the call, and no `pitch` where the brain gives it as it asks.
- Ask for it where the object's update makes the call, `sound(st, rnd, stated, own)`.
  A record with no brain states under its cycle's kind and answers the statement its update asks by from `ASKS` in [js/engine/motion.js](../public/js/engine/motion.js), a function of the record, the set and the tick, or several statements in the order it asks them, its statement numbers alone unless its kind names in `DICE`, beside it, the dice a tick's asking rolls on;
  where its update looks at another object, the function is handed a look at that object's record as the update meets it.
- Give the effect its test in `TESTS` of [js/engine/hearing.js](../public/js/engine/hearing.js), as the game tests the call against its camera ([who hears](#who-hears-a-sound)).
- Mark the entry `"map": true` in `public/soundcards.json`.
- Run `npm test`:
  `tests/unit/soundcalls.test.js` holds the statement to its row in code each record's path loads ([sound.md](sound.md#how-a-statement-is-held-to-a-row)), counting the records that sound by game and type (`SOUNDING`) and listing those on paths that build none (`UNBUILT`), `tests/unit/hearing.test.js` holds the effect to a test, and `tests/unit/soundcards.test.js` the mark to the statements.
- Give [tools/pass_trace.py](../tools/pass_trace.py) the effect:
  in `HEARD`, and as a row of `TICKED`, or of `SIDED` where it is asked at two sides, with whether for an object at half scale and the pitch where its routine changes it, in a bank of each game that carries it, the trace writing nothing where it ticks in none, and in `HALVED` where a statement of it is made for an object at half scale.
  Write its file again, `python3 tools/pass_trace.py --fixture tests/fixtures/pass-runs.json`, and read its diff: the row's voice and the bodies each bank the file names plays of what is heard.
  `tests/unit/soundmix-pass.test.js` holds `HEARD` to `TESTS` and the port to the file.
- Run `node tools/stated.js` and emit the sound:
  a sound a brain or a cycle states is asked for under the bank of every path whose factories build its object, whatever the levels place, and `tests/unit/sounds.test.js` fails until the list of stated sounds and the index are the statements' ([curated-data.md](curated-data.md) has the emit and the files of runs it moves).
- Run the builder's suite and the browser suite, then move the prose:
  the brains that state, at the head of this part, the effect's reason in [who hears](#who-hears-a-sound), and an entry in `public/changelog.json`.

A statement holds a call of a main table's effect through `plain`, `pitched` or `camera`, the effect a row or the rows a roll lands among (`{ roll: ["Bat1", "Bat2"] }`), its volume and its pitch each a number or a roll, the volume a key with no value where its row works it out of what its object holds as it asks, the brain's to give then, with `half` where it is made for an object at half scale, with `picked` where a byte picks the effect among several statements alike in all else, its pitch then the values the byte before it picks among (`{ of: [200, 328, 456, 584] }`), and with `direction` where it is a call by the camera from the side of the screen a byte picks, the sides by the camera's words in the order the byte's parts name them, with the parts' ends (`{ of: [3, 0, 4], parted: [43, 85] }`), as its card's call says them;
or a call of a class's routine by its `word`, as a card's call says one, with the row it plays as its `effect` (`sligmove/2`), or the rows its routine rolls among (`{ roll: ["fleech/14", "fleech/15", "fleech/16"] }`), or, where a byte of its caller's picks the word, the words and their rows in the byte's order (`word: { of: [9, 10, 11] }` with `effect: { of: ["sligmove/9", "sligmove/10", "sligmove/11"] }`), what the call hands the routine where it hands a volume or a pitch (`given`), what the loads its row works its word out of hold (`reads`), and the two sides, `left` and `right`, the routine hands the player on the camera's own screen, the two ends of a roll where it plays a rolled volume at both, which is one side for both, the brain's own to give as it asks:
it rolls the volume, the one its call hands the routine or the one the routine rolls itself, and makes of it what the routine does at its object's scale;
or, of a routine that plays its row at one volume, the `volume` it hands the mono player;
or a call of the player of a sequence at its table's volume, `seq`, its `effect` the sequence's id (`seq/BATSQUEK`), with the times it is to play (`repeat`, none for good), as its card's call says them, and whether a sequence still playing is started over or let be (`restart`), as the census's row says it, and where its object makes it only while a flag of the game's is clear, setting the flag with it, that it does (`flagged`), its asking the sequence with those and rolling nothing;
or a call of the player of a sequence at two sides, `seqsides`, with the times it is to play and its two sides, `left` and `right`, each a number, as its card's call says them, and where its object makes it only once the library's test says the sequence does not play, that it does (`ended`), its asking the sequence with its times, its sides and that;
or the game's stop of a sequence its object states a call of, `seqstop`, its `effect` the sequence's id and, where its object makes it as it is destroyed, that it does (`destructor`), which no brain asks:
the pass makes it ([below](#what-is-heard-and-the-voices-it-becomes)).
A class's call that hands its routine a pitch its object keeps of its record states the field that holds it, with the default its card's call gives (`{ field: "voice_pitch", else: 0 }`), and the brain gives what its record holds as it asks, a field of 0x7FFF, the word a player takes for no pitch given, leaving the row its own, as the classes' model plays it.
A statement names the type of the record whose brain states it, a brain that records of several types run stating for each, and a call of an object no record places, a sleeper's Z's as it pops or a piece of a burst's as it bounces, is stated for a type its maker's card stands by (`LET_GO` in `tests/unit/soundrows.js`), each whose brain lets one go on the map, as a call of an object a record's object builds and carries with it is for the type that carries it (`CARRIED`, beside it).
What a class's routine plays of an object at half scale is by a rule of its own, most lowering it, so a class's call stated for one (`half`) gives the sides, or the one volume, and the pitch the routine hands the player then, which nothing changes again:
Oddysee's Slig's step is 20 a side in the background where it is 60 in front, and Exoddus's Slog's snore the same 70 a side at a pitch of 1,524.
A brain's statement is its card's call, or, at half scale where no entry offers it, the card offering what the levels place, its type's entry's at full scale, a call the census hands its object's scale, with what the routine plays there (`UNOFFERED` in `tests/unit/soundcards.test.js`), and `tools/tests/test_class_literals.py` holds each card's call of a class's routine, and each of those, to the model of the routines at the scale it is stated for;
`tests/unit/soundcalls.test.js` holds what a statement may say, that every statement but a stop is asked by some record of its object, as placed, with its path set on the other plane or with one of its fields set another way, so that a brain silent at a scale or in a state no level places fails it, that every statement of a call that reads its object's scale stands beside one for an object at half scale, whatever the levels place, and that a record asks by its statements at half exactly where it stands at half scale, over every placed path and each again set on the other plane.

### A statement and the event its asking leaves

- **A statement is the game's own call.**
  A brain's entry in `SOUNDS`, under the brain's name, holds each sound as the call the game's code makes for it:
  `game` and `object`, the record whose object asks or whose brain lets go the object that does, by its type's name;
  `routine`, the call it is made through, by the census's word for it, `plain` for the call at the row's own pitch, `pitched` for the one at a pitch and `camera` for the one that sides a sound by the camera;
  `effect`, the effect's word, or the rows a roll lands among, the call's own or a class's routine's, or the rows of the words a byte picks among;
  `before`, the rolls the object's code makes on the way to the call that are none of its arguments, each as its two ends, in their order;
  `volume` and `pitch`, each a number or the two ends of a roll, the pitch left out where it is the brain's own to give as it asks, or stated as the field of the record that holds it, and the volume left out where its row works it out of what its object holds then, the brain asking by the statement with the two ends its row's roll comes to;
  `half` where the call is made for an object at half scale, of a call that is handed its object's scale;
  and for a call of a class's routine its `word`, with `left` and `right` in place of a volume where its routine plays it at two sides, `given` where the call hands the routine a volume or a pitch, and `reads` where its row works the word out of a load.
  A pitch stated as two ends is the player's own roll, over the effect's row's range where the call hands the player no pitch, as the plain call and the call by the camera hand it none.
  `sound(st, rnd, stated, own, side)` rolls an effect stated as a roll among rows, or takes one stated as the rows a byte picks among by a byte's remainder by their count, and then a volume stated as a roll, and hands `play` the effect, the volume and the pitch, the brain's own only where the statement leaves the pitch out or states it as a field of the record, the statement's default standing where the brain gives none, and leaves an asking whose sides are stated as a roll the side the brain gives, for both, `side` being a function of the brain's that the kit calls once the effect is rolled;
  of a call by the camera that states `direction` it reads the byte that picks the side once the volume is rolled, and from the camera's left or its right leaves the asking, in place of a volume, the two sides the call hands its player there, two thirds of the volume on that side and two ninths on the other, each cut whole (`sidesFrom`, which a press takes too).
  So the rolls a sound takes are its statement's, in the game's order:
  the ones before it, the effect's, the volume's or the one side's, which the brain makes, the byte that picks a side, then the player's.
  `pick(st, rnd, among)` asks by one of the statements a byte picks among, each saying `picked`, a place of the list that holds none being a byte that picks no sound:
  it rolls the volume, reads the byte whose remainder names the pitch among its values and then the byte whose remainder by the list's length names the statement, as the game takes them, asks as `sound` does at the volume and the pitch so settled, and answers the place, the brain's to act on.
  A statement says a roll by numbers alone, so a roll whose ends are the object's own fields stands in none:
  an LCD screen's update picks its next message between two ids of its record on one of its two ways to its call, and its statement, which has no `before`, fits the way that rolls nothing, at a volume of none, which asks for the row's own as a motion detector's does, below.
  No module but the kit takes `play`, and every sound a record asks for over its first 240 updates, placed or with its path set on the other plane, is one its own statements make, in effect and in the volume and the pitch a statement gives, both of which [tests/unit/soundcalls.test.js](../tests/unit/soundcalls.test.js) holds, and the same test holds every statement to the game's code ([sound.md](sound.md)).
- **A one-shot is an event.**
  `play` leaves `{ effect, tick, volume, pitch }` in the brain's state, which `sound` marks `half` where its statement is and gives `sides` in place of a volume where its statement has two or it is called by the camera from a side, on a list of its own, since a brain may replace its effects whole:
  the effect's word, the brain's tick, the volume the player is handed, before it holds one between 10 and 127, and the pitch its voice is changed to, in 128ths of a semitone.
  The stepper drops an event three ticks on, so a frame come late, however many ticks it steps, is left what its last three asked and plays no burst.
  A tick asked behind a brain's state steps a copy from the first and stamps the same ticks again.
- **A call whose voices the game keeps is the brain's to stop.**
  Where an object keeps the voices a call keyed, the mask the call answers, to stop them later, its brain keeps the asking it has just made under a name of its own, `keep(st, name)`, which the asking carries as `kept`, and makes the stop where the object's update does, `stop(st, name)`, which leaves `{ name, tick }` on a list beside the askings, dropped three ticks on as they are.
  A stop is of the askings kept under its name on the ticks before its own.
  Where an object makes a call again only while the word it keeps the mask in is none, the brain asks wherever that update runs and keeps the asking as spare, `keep(st, name, true)`, which the asking carries as `spare`:
  it is made only where a pass holds no voice the record keeps under the name.
- **The pitch is settled as the player settles it, on the brain's dice.**
  `play` takes the two ends of a pitch its call gives.
  Ends that meet are the pitch, and others are rolled between, a call that leaves the pitch to the effect's row passing the row's own.
  Where both are zero the pitch is `null`, the player changing no voice, which is not a pitch of zero: a roll that comes to zero is handed to the voice like any other.
  Over a span of 256 or more `randomRange` takes two bytes of the dice as one signed number, as the console does, so that a roll lands as far under its low end as above it ([format-gotchas.md](format-gotchas.md));
  the hint fly's ends are 254 apart.
- **A brain that is drawn doing what it rolls for rolls its sounds on dice of their own.**
  `voiced(st)` in patrolkit.js reads the brain's dice at a cursor kept for its sounds, which starts where the brain's own does, and such a brain hands it to `sound` in place of its own roll.
  The brain's rolls then stand where they stood before it sounded, so a sound stated moves no walk, and `npm run pixels` proves it of the commit that states one.
  The hint fly's hum rolls as its model does, on the brain's own.
- **What the game keys once and holds is no event.**
  It is to stand in the state for as long as it is held, where a reader that comes late finds it, and no brain holds one.

### A record with no brain, and an object with no record

- **A record with no brain says its sounds by the tick.**
  A cycle keeps no state for an asking to be left in, so what its object's update asks for is answered from the tick alone:
  `ASKS` in motion.js holds, under a cycle's kind, a function of the record, the set and a tick that answers the statement the update asks by on that tick, one the kind states in `SOUNDS` as a brain states its own, several in the order the update asks them, or nothing.
  `resolveSounds` asks it of the tick asked and the two before it, from the first, and makes each asking through `sound`, so the event is the one the engine's player leaves a brain.
  Where an update looks at another object, the function is handed a look at that object's record as the update meets it on its tick (`see(record, first)`):
  where the record is drawn, mirrored or not, and the frame its animation's last step left it on, a record with no brain as the tick before drew it and a brain's as a copy of the brain stepped for the look leaves it, through that tick where its update comes ahead of the looker's (`first`) and through the tick before where it comes after, a patrol at the patrols' own tick, or as it is placed while they are held or not yet on.
  So an asking may hang on where another record stands, and `statedAt` answers a tick's statements.
  Such a record has no dice, so its statement gives numbers alone, unless its kind names in `DICE` the dice an asking makes its statement's rolls on, a function of the record, the set and the asking's tick as well.
  A kind whose object keeps the voices its call keys, to stop them ahead of its next, names what it keeps them under in `KEEPS`, and each of its askings is then kept under that name behind a stop of it on the same tick.
  A patrol held in place, the patrols off, asks by the kind its cycle names for its rest (`rest`), where it names one.
  The tick is the count of the object's updates since its camera built it, which a cycle is drawn by too ([viewer-geometry.md](viewer-geometry.md#objects-as-themselves-the-sprites)), so such a record's ticks are the scene's and its generation the scene's, the patrols on or off.
  A UXB's light asks so (`uxb`):
  as its update sets the tick light, on the third update of every twelve, by the plain call at a volume of 35, for `GreenTick` where the light coming on is green and for `RedTick` where it is red, which before a pattern's first green is the map's reading of a choice the console leaves to its memory.
  A Mine's body asks too (`mine`):
  for `RedTick`, through the plain call at 35, on every update that finds the body on its loop's second frame, which is four updates running of every eight, each Mine as if it held the game's word for the one Mine that sounds, which is the hearer's to settle.
  And a motion detector's laser (`laser`):
  for `MenuNavigation` on the update after the one that brings the laser to rest at an end, through the plain call in Oddysee and the call by the camera in Exoddus, at a volume of none, which is the call's way of asking for the row's own:
  the event carries the 0 as the call hands it, and `keyed` in voice.js takes a volume of none for the row's, as the player does.
  And a Paramite that waits, in view or hidden, to drop on its web (`panting`):
  for its panting's sequence, played once and let be, on every update, where the rule found its point in the camera, as one on patrol asks by its brain.
  And a dove (`flock`): for its flock's cooing, `seq/PIGEONS` played for good and stated as made under the game's flag for it, on every update, where the rule found its point in the camera.
  Both discs' updates make the call while the flag is clear and set it, and mark the dove dead once its point is out of the camera in view, and its destructor stops the sequence and clears the flag (Oddysee's EXE 0x8001e564 and 0x8001e2c0, Exoddus's 0x80023ed8 and 0x80023c2c, read on the discs);
  a dove lives on through a change of camera, its screen change marking it dead at a change of path, level or overlay alone (Oddysee's EXE 0x80069a18, Exoddus's 0x8005e070), so the cycle states the destructor's stop and the pass makes it a tick after its listener leaves the flock's screen ([below](#what-is-heard-and-the-voices-it-becomes)).
  The index carries the sequence in Scrabania's bank, Paramonia's and the Monsaic Lines', and in Necrum's alone of Exoddus's, the levels all 29 Dove records stand in, each in its camera.
  What sets a flock off, a voice or a noise with Abe near, and the stop its update makes then, is left out.
  A waiting portal's six doves ask as a dove on the ground does (`orbit`), from the update that builds them and in the camera or out of it, their call stated for the portal that carries them:
  the portal's first update builds them, each by a constructor that makes the call too, a circling dove's update returns ahead of the camera's test, and they die with their portal, which a change of screen kills while it waits and whose destructor marks them dead, so the stop a dove's cycle states is theirs (the portal's update, screen change and destructor, Oddysee's EXE 0x800427f0, 0x8004470c and 0x8004250c and Exoddus's B2.OVL 0x800c0c24, 0x800c282c and 0x800c09f4, with the dove's update, read on the discs).
  And the portal itself, by a record that draws nothing (`coo`):
  for `Dove` through the plain call at 35, Exoddus's handed the portal's scale, on its second update and then on each that finds the frame count at or past its timer, which its constructor leaves at none and its update sets a roll of 24 to 40 on each time (Oddysee's EXE 0x80042a68 and Exoddus's B2.OVL 0x800c0cf4, read on the discs), the rolls a byte each from its record's place in the dice, the map's choice as a brain's start in the dice is.
  What scares a portal's doves off, a creature in reach of it or a shot, is left out with the call their flight makes.
  And a bomb that hums for its camera's and runs no brain, one that waits on its switch, one that waits unseen on an alarm, through a record that draws nothing, and one that runs while the patrols are held (`hum`):
  for the security orb's hum through the plain call at 80, on every update after its first that finds the bomb's animation on its first frame or its eighth, each call kept and stopping the last's voices.
  And an electric wall that is on (`wall`):
  for `BirdPortalSpark` through the call by the camera at 45, Exoddus's handed the wall's scale, on its first update and then on each that finds the frame count at or past its timer, which its constructor leaves at none and its update sets a roll of 24 to 40 on after each call (Oddysee's update at E2.OVL 0x800a76c8 and its constructor at R1.OVL 0x800a8b88, Exoddus's at B2.OVL 0x800a3040 and M3.OVL 0x800a5b60, each read on the discs to its end).
  The call leaves its pitch to its effect's row, among whose three its player rolls one at every call, so a spark takes two bytes, its pitch's and then its timer's, from its record's place in the dice (`DICE`), the map's choice as a brain's start in the dice is.
  After its spark the same update buzzes.
  It walks the game's list of living objects and, for each whose rect does not touch the wall's own, its frame's taken five units down and four to either side of its point, makes the camera's call for `ElectricGateLoud` at 45, Exoddus's handed the wall's scale, on every frame whose count divides by three, where the object's rect made fifty units wider to either side meets the wall's, edges among them, and the object's health is above none;
  Oddysee's passes over a grenade, and Exoddus's over a bone, a falling item, a grenade, a scrap of meat and a rock and over an object of another scale than the wall's (E2.OVL 0x800a7814 on and B2.OVL 0x800a3168 on, read on the discs, and each run beside a model of the loop over 3,000 made-up lists of objects, six frames a list, alike).
  The list is of whatever is built on the living objects' constructor, which pushes it there with a health of one that none of them stores over (EXE 0x80016c4c and 0x80017ad8).
  A census of the kinds of record whose factories build on it, through the constructors between, over every path's table of each executable and overlay, finds the creatures and, of what else the map draws, every mine and bomb, the lifts and the trap doors, the sacks, the security orbs and claws, in Oddysee the falling items, the rolling balls with their stoppers and the chime locks, and in Exoddus the bone bags, the mine cars, the slam doors, the door locks and the slap locks.
  An object's rect is its frame's at its point, mirrored and upended with it, by the one routine each of those objects' tables names (EXE 0x800208fc and 0x80026514), and a trap door's is its record's own (D2.OVL 0x800ce77c and B1.OVL 0x800d0080, with the constructors that fill it).
  The scale's word Exoddus tests is 1 or none by the record's scale, but a Slog's and a slap lock's, which is the one in front wherever they are placed (B3.OVL 0x800c6ec0, and the base's, EXE 0x80025e5c).
  Each rule marks the record that is such an object's body (`lives` in a rule's `draw`):
  how far it is drawn from the object's point, by the offsets its render alone adds, Oddysee's five units down, the place objects of a kind are stacked by, an Exoddus Slog's one or two and an upended slam door's 68 by its scale, where a flying Slig's twenty by its scale are its point's own, its update ending by moving it down by them and its bob (B2.OVL 0x800aa9a0 on, read);
  whether its scale's word is the background's;
  and the rect of one that answers its own.
  The wall's rule hands its cycle the bodies of its path it may meet (`near`):
  Exoddus's whose word is the wall's own, those that patrol and those built within 200 units of it across, each with whether its update comes ahead of the wall's, the camera building its objects in its list's order.
  `ASKS.wall` looks at each on a third frame and states a buzz, after the spark, for each in reach, Exoddus's wall of the background saying so as its spark does, so a wall buzzes for a Slig while it walks by and, the patrols held, for one placed in reach.
  Three things are the map's choices, the console's being wherever the game left them:
  the frame count, a brain's, 1,000 as the scene starts;
  the byte of a buzz's pitch, read from the wall's place in the dice a tick on each tick, where the console's one cursor moves with every roll of a frame;
  and the frame a wall starts on, its first, where each constructor rolls it, Oddysee's among its 25 and Exoddus's among five of them, the first, the seventh, the eleventh, the nineteenth and the twenty-third (E2.OVL 0x800a74f0 on, B2.OVL 0x800a2ec4 on), the wall's rect being its frame's.
  An object that touches a wall is electrocuted on the console, with a zap, which waits with what objects do to each other ([113](../backlog/item-113-objects-answer-each-other.md)).
  An object the game keeps among the living while it shows nothing is looked at by the animation it holds unseen, which its rule's mark names (`art`), stepped as a plain loop at its object's own point:
  a Glukkon that waits on its switch, whose constructor is a living object's, builds it a full grid to the side it is to appear from whatever its scale and leaves its type none, which the wall passes over no more than a Glukkon's (BO.OVL 0x800a8e94 and 0x800a8fa4, read on the disc), a bomb that waits on an alarm, and a Paramite that waits to drop, twenty units up or a grid to a side, whose constructor clears its render flag alone (PV.OVL 0x800bec84, read).
  An open slam door is not looked at, its rect being its opening animation's frame's, which the sidecar does not carry;
  of those placed, the nearest to a wall that is on at its height stands 225 units off.
  Nor is Abe, whom the map does not play.
  [viewer-geometry.md](viewer-geometry.md#objects-as-themselves-the-sprites) has what was run of a laser's, a UXB's and a Mine's update.
- **An object the rules make no record of asks for nothing.**
  A sound is a record's, its brain's or its cycle's, so what the map draws no record of is silent whatever the console does with it:
  an LCD screen whose messages are all blank has none, and the console ticks it once, at its first update ([viewer-geometry.md](viewer-geometry.md#objects-as-themselves-the-sprites)).

### What a reader is answered and what it asks with

- **`resolveSounds(record, set, tick, patrolAt)`** answers `null` for a record that sounds nothing, one with no cycle, one whose cycle is no brain and no kind that asks, or a patrol while the patrols are off whose cycle names no kind to ask by at rest, and else `{ gen, shots, stops }`:
  the events of the tick asked and the two before it, none ahead of it, so that a stopped clock's tick 0 has none though its brain stands a step on, the stops made on those ticks, a brain's own or those of a kind that keeps its call's voices, and the generation their ticks count in, the scene's or the patrols', a patrol held in place asking on the scene's ticks in a generation of its own, so that the patrols' toggle either way starts its record over.
  Nothing announces a scene that starts over: a reader keeps the generation it last read of a record, and a new one means the record's ticks began again.
- **What to ask it with is what a frame of the running clock leaves.**
  After a paint of the live view made while the clock runs, `stepped` in [js/painter/spritepaint.js](../public/js/painter/spritepaint.js) holds every record it asked, in the path's order, with the set, the tick and the patrols' tick it asked with and the camera of the path the record stands on, the screen its sounds belong to, or none where it stands on no screen.
  A reader asks `resolveSounds` of each record with exactly what stands beside it, and a record no longer among them is one the paint no longer steps.
  Any other paint leaves none, so a stopped clock, whose brains stand a step past the tick it asks, has nothing to be asked of once it has painted, the last frame's records standing until then;
  its stop is said, as `clock-changed` with `detail: { running }`, where a scene started over is not.
  [viewer-geometry.md](viewer-geometry.md#objects-as-themselves-the-sprites) has which records a paint leaves and how a record's screen is told.

## The port of the SPU and of each game's law

[js/engine/spu.js](../public/js/engine/spu.js) and [js/engine/voice.js](../public/js/engine/voice.js) are the viewer's port of the two models ([sound.md](sound.md)), parted as `spu.py` and `voice.py` are, over what an index and a bank's file carry and nothing else.
`spu.js` is the SPU's decoder, interpolator and envelope in the integers the SPU keeps (`shape`, `stream`, `decode`, `gauss`, `step`, `place`, `ends`, `silentFrom`, `voice`;
`rate`, `newEnvelope`, `run`, `tick`, `keyOff`, `mute`, `envelope`, `levelled`, `heard`, `lasting`) and what a browser is handed of a body (`again`, `grid`), and imports nothing;
`voice.js` is each game's law from its call down (`asked`, `askedSides`, `thirds`, `clamp`, `balance`, `bend`, `pitch`, `repitch`, `sides`, `main`, `rate`, `gain`, `tones`, `keyed`, `keyedSides`), the player of a note with no row (`keyedLone`) and the library's key-on of a sequence's note (`keyedNote`), the library's allocator over a pool of its voices, with its key-offs of a voice, a note and a sequence's voices and the game's stop (`pool`, `allot`, `off`, `offNote`, `offKind`, `stop`, `blank`) and what a browser is handed of a voice (`sounded`).
Whatever either refuses it refuses by a thrown error.
`tests/unit/spu.test.js` holds the SPU's part to the model's runs over the shipped bodies and over bodies made up, a file `tools/spu_trace.py` writes and the builder's suite writes again, `tests/unit/spu-law.test.js` the law's to the model's runs over the shipped banks and over tones made up, a file `tools/law_trace.py` writes and the builder's suite writes again, and `tests/unit/spu-pool.test.js` holds the allocator to the model's over pools made up, a file `tools/pool_trace.py` writes and the builder's suite writes again ([ps1-voice-runs.md](ps1-voice-runs.md#the-runs-the-voices-port-is-held-to)).

### The envelope and a body's grid

- **The envelope is the model's, in the SPU's integers.**
  A voice's envelope stands at the attack and none as its key-on leaves it and steps on a clock every voice shares, which its caller places (`newEnvelope`);
  each phase steps by its words at a rate of its own (`rate`), and a key-off and a mute stand until the next sample (`keyOff`, `mute`).
  `run` passes over the samples between steps, which is what as many single samples come to (`tick`), so `envelope`, the level each of a voice's frames is drawn at, its first two at none and a key-off and a body's end coming before their frame's sample, costs a step a step rather than a sample a sample, `silentFrom` is the frame a voice of a body at a pitch is silent from by its body, none for one that goes round, and `heard` is a voice's frames at a pitch each at its level (`levelled`), muted on the frame a voice that ends goes silent.
  `lasting` is how many frames a voice sounds at a pitch, keyed off at a frame its caller hands it or never:
  to its body's end or to the step that brings its level to none, whichever comes first, and none where neither comes, a voice that goes round being followed for a minute.
  What it leans on that the SPU's published description alone holds is [sound.md](sound.md)'s, rule by rule:
  an exponential rise under shift 12 and its slowing from past 0x6000, a period past shift 25, a rate of all ones past the asserts' 0.17 seconds and an attack's of all ones, the one clock against a decay, a sustain or a release counting from its own start, and a key-off from the attack or the decay.
- **A body is drawn once, onto a grid.**
  A browser's buffer source reads a buffer along a line from one frame to the next, where the SPU weighs four samples by a table fixed to the body's own rate, so a body played raw at another rate is not the console's voice of it.
  `grid` draws the body once through the interpolator at the frames to a sample its caller hands it, `SOUND_GRID` for the map, which is the model's own `voice` at a pitch of 0x1000 over that many, as parts of one, and a voice is that buffer, made at `HERTZ`, played at its pitch over the grid's (`sounded`).
  At the hum's keyed pitch, 0x400, a grid of four plays at a rate of exactly 1 and the browser gives the SPU's own frames.
  Over the 32 pitches the row's range changes the hum to, the line along the grid lies 53.8 dB under the SPU's own frames at the least and 54.1 at the median;
  at two frames to a sample 43.4, at eight 58.5, and at one, the body's voice played raw, 32.0.
  A grid is some 63,000 bytes of floats for a body of 2,272, drawn in a fifth of a millisecond.
- **A grid ends on two frames of silence.**
  Past a buffer's last frame the source carries on along the line through its last two;
  with the two frames it reads from the voice's last frame down to nothing, at most 0.00001 of full scale, and then nothing.
- **A body that goes round is drawn to the lap that comes again.**
  A voice decodes such a body through the block it ends on and then round from the block it goes back to, the two samples its filter reads carried over the jump, so a lap is the one before it only where it opens on the same two.
  `again` decodes the body a lap at a time, eight at the most, until one is, sample for sample, an earlier one, and answers the first sample of each:
  from the earlier one on the voice's samples come again every so many, and so do its frames, the four samples a frame is drawn from all lying in the part that comes again.
  A body none of whose first eight laps is an earlier one is refused.
  `grid` draws such a body from its first frame to the later sample's and then, in place of the silence, the two frames of the lap it goes on with, which are the first two of the part that comes again, so a browser's line past the loop's end reads what the loop's start holds.
  Of the fourteen bodies the two games' banks name that go round, seven come again from their first lap, the grid as long as the body, and seven from their second, a lap longer.
- **A context of another rate plays the same buffer.**
  A context asked for 44,100 Hz may stand at its device's rate all the same, and the source then reads the buffer by the two rates:
  at 48,000 Hz its frames lie within 0.00002 of full scale of the line along the grid, and the voice ends within a twentieth of a millisecond of the SPU's.

### The law, from a game's call to a voice

- **The law is told its game by the index.**
  `keyed` and `asked` take the index whole with the sound's id, and `keyedLone` and `keyedNote` with a program and a note, and read the game off the index's own `game`, which the emit writes and the loader holds to the game it was asked for, as it holds a bank's file to the index's game and to the bank it is asked for.
  So no argument tells the game beside the index, where the two could part, and an index that names no game the port knows is refused.
  The terms beneath them in which the builds part take the game's key (`pitch`, `sides`) or the least a player holds a volume to (`clamp`), as the players hand them on.
- **`keyed` is the law as the emit leaves it**:
  the game's mono player at one volume and the key-on beneath it, for a sound of the index in a bank, by the bank's file (`tones`, the tones the row's program and note key there), a voice a tone in the key-on's order, each with the pitch the SPU is handed, the tone's own and then the one an event's pitch changes it to, none leaving it as keyed, its two sides, its envelope words, its bit for the reverb and its priority.
  A sound the index does not carry keys nothing, as a bank of no file keys nothing.
  Exoddus's player holds a volume from 1 and takes its row's own signed, and its key-on reads the note and a tone's volume, centre and shift signed and leaves the two sides unsquared;
  of those an index brings a port the hold and the sides alone, and the rest is ported as the model has it for a tone made up.
  It takes for granted what the emit refuses of a row, a bank and a program and the words no call hands the law as the model has them, and nothing more:
  a pitch read off the pitch table is the word the index carries at its place (`around`), as the console reads what its executable holds there, and none where the index carries none, a place the game's code writes at as it runs, which only a pitch a record's field holds can read ([sound.md](sound.md) has the choice).
  `sounded` is what a browser plays of a voice, its grid's speed and each side's gain with the gain of the game's main volume multiplied in, 0x3FFF over 0x4000 for Oddysee and 0x3264 for Exoddus by the volume each index carries, so that a level set by ear on one game leaves the other at its own.
- **`keyedSides` is the player at two sides**, for a sound of the index in a bank, by the bank's file:
  each side held between 10 and 127 in either game, so that Exoddus's holds a side from 10 where its mono player holds a volume from 1, and the two come to the volume and the pan of the key-on, `balance`'s, under which every tone is voiced as `keyed` voices it, pitch and all;
  two sides alike are the mono player at that volume but for Exoddus's least.
  `askedSides` is the game's call at two sides above it, two thirds of each side for an object at half scale whatever the sides, each cut toward zero.
- **`keyedLone` is the player of a note with no row**, for a program and a note in a bank, by the bank's file, which keys its tones as the key-on keys a row's:
  a voice a tone in the key-on's order, as `keyed` voices one, at the volume it is handed, read by its low sixteen bits and held between 10 and 127 for both sides in either game, so that Exoddus's holds one from 10 where its mono player holds one from 1, and changed to a pitch where it is handed one.
  `voices` keys a sound whose id is a note's through it and any other through the mono player or the player at two sides;
  the game keys one note so, the hum of a change of level or through a movie, in the bank the level's loader opens first, `MONK` ([sound.md](sound.md)).
- **`keyedNote` is the library's key-on of a sequence's note**, for a program and a note in a bank, by the bank's file, which keys a note's tones by its program and note as it keys a row's:
  a voice a tone in the key-on's order, as `keyed` voices one, at the volume of the note's velocity through its channel's volume and at its channel's pan, through the sequence's two volumes, a note's sides being squared in either game where Exoddus's player leaves an effect's unsquared.
  A note of no velocity keys nothing, as one of a program and a note the bank's file keys no tone of does.
- **`asked` is the game's call above the player**, the one at its row's own pitch and the one at a pitch: the volume it asks the player for of an effect, for an object drawn at half scale or not.
  Oddysee's asks two thirds of the row's own where it is given none for such an object, and Exoddus's takes none for the row's own first and asks two thirds of whichever stands, each cut toward zero.
  What a caller hears of an object at half scale it hands `keyed` as `asked` answers it.
- **A voice keyed at a pitch of none is answered like any other**, at a pitch of 0 and, by `sounded`, a rate of 0.
  The console keys it:
  its counter never steps, so it stands on its body's first four samples, silence in every body of the discs, for as long as its envelope holds it, and it holds a voice of the 24 meanwhile.
  A source at a rate of none stands on its buffer's first frame the same way, without ending, as Chromium 151, Firefox 153 and WebKit 26.5 play one where that frame is silence, as the first frame of every buffer the map and a press draw is, and that frame is the one the SPU draws of the four samples;
  in a press to refuse the voice or leave it out would give another tone its place.
  Firefox plays a first frame that is not silence as a slow drift away from it rather than the frame, where Chromium and WebKit hold any first frame.
  It never ends by itself, so a press lets it go by its pool, and the live map, which keeps no pool for it to hold a place in, starts no source for it (`start` in `soundmix.js`):
  a Mudokon an edit gives a voice pitch far under its line's own speaks at such a pitch wherever the word it reads off the table shifts down to none.
  Exoddus's signed centre comes to such a pitch for the waterfall's tone alone, which the emit refuses, and of the pairs of a row and a bank the emit takes of the two main tables, 1,323 of Oddysee's and 1,723 of Exoddus's, no tone is keyed at none or changed to it within its row's range, the lowest keyed being 0x80;
  a pitch a record's field holds reaches it.
  Of the sequences the emit carries, the two explosions key voices at none in every bank that carries them, three of their 48 in Oddysee and two in Exoddus, their notes reading a word of none before the pitch table.

### The allocator and its pool

- **The allocator is one function over a pool its caller keeps.**
  `pool(sounds)` is the library's 24 voices as its set-up leaves them, for the game the index says it is: each off, silent, of no priority and of an age of 24.
  `allot(pool, priority, keyed)` gives a tone a voice of the pool and answers the voice's place, or `null`:
  the first that is off and silent;
  else, of the voices whose priority is no higher than the tone's, the lowest in priority, then in level, then the one keyed longest ago;
  none where every voice ranks higher, and then no voice ages.
  The voice given is keyed:
  on, at the level a voice is taken to stand at as it is keyed (`SOUNDING`), of the tone's priority and of no age, its silence forgotten, with every voice a tone can be given one key-on older, and keeps what the library keeps of the key-on that gave it, its kind and its program by their low sixteen bits, signed, and its note (`keyed`), an effect's being of the kind 0x21 (`EFFECT`) with no program and no note.
  The tone's priority is handed as its record has it and read by the pool's game, signed in Exoddus's, and the voices of the pool's `reserved`, a bit a voice, are passed over and do not age:
  that is Exoddus's mask, which a pool is made with at none, as the executable holds it.
  `blank(pool, levels)` is a vertical blank as far as a pool has one:
  it takes the level its caller says each voice stands at and lets go of a voice found silent at each of the first fifteen places of a round of sixteen, so a voice is let go at the fifteenth blank running that finds it silent, or the sixteenth.
  `off(pool, place)` is the library's key-off of a voice by its place:
  it is no longer on, its level the caller's to say at the blanks as the SPU brings it down, and the blanks let it go once silent, so a voice keyed off and still sounding ranks as one on does;
  a place past the last by its low sixteen bits keys none off and answers -1, and any other answers none.
  `offNote(pool, kind, program, note)` is the library's key-off of a note, every voice keyed under the kind, the program and the note, each told by its low sixteen bits, and `offKind(pool, kind)` its key-off of a sequence's voices, every voice keyed under the kind;
  each answers the places it keyed off, a pool's voices being of one bank, the press's.
  `stop(pool, mask)` is the game's stop of the voices of a mask, each keyed off by its place, Exoddus's reserved voices among them as its library keys them off.
  A caller keeps what it plays by a voice's place, and a tone given the place of a voice that was on takes it: what sounded there is the caller's to cut.
  A press keeps a pool of its own, its calls' rows and its sequences' notes keyed in it together as the console keys both in its one library of 24, and the music's is to be a pool of its own too;
  the live map keeps none ([below](#what-is-heard-and-the-voices-it-becomes)).
- **A voice's level at a blank is its caller's to say**, and a press says its envelope's (below):
  sounding voices that tie in priority are told apart by their level, the quietest taken first, then by their age, and a voice its envelope brings to none is silent and let go as one whose body has ended is.
  When a blank falls is the caller's too, the console's falling 60 times a second.

### What is not ported of the SPU and the law

- **Not ported**:
  the two samples a key-on leaves the filter, a body being drawn once from a still filter, which no body of the discs can tell apart;
  a row's block, program and note as Exoddus's player reads them signed, with the tones a note read so keys, the emit refusing of either game a row that has one past 127;
  the call that sides a sound by the camera, whose own screen hears at full scale the plain call at the call's volume, as `voice_verify.py` holds each disc's own call to the model's (`effect_camera`), and its left and right of that screen the call at two sides at two thirds and two ninths of it (EXE 0x80038c00 and 0x80038c6c in Oddysee, 0x80045bc8 and 0x80045c74 in Exoddus), which the brain kit works out, for an asking and for a press, from the side a byte picks (`sidesFrom`);
  what a player does where a tone finds no voice and the change of pitch of every voice still keyed with its row, for the same reason;
  the library's hold on silent voices, which a pool takes at none as the model has it;
  and a blank's hand-over to the SPU, with a side in fifteen bits in Exoddus's, no side made of an index and its banks passing 0x3FFF.

## The port of the reverb

[js/engine/reverb.js](../public/js/engine/reverb.js) is the viewer's port of the reverb's model ([sound.md](sound.md)) and of the library's law by which a level's depth is its output volume (`depth`), over what an index carries and nothing else:
the published network over its work area in the integers the SPU keeps (`network`), its turns at 44,100 Hz with the published taps' resampling in and out and the output volume (`unit`, a frame at a time, and `reverbed` over a run of frames), every read and write in the model's order and every choice of the model's taken as the model takes it.
It refuses what the model refuses, a vIIR of -0x8000 and a work area off the SPU's memory, takes for granted what the emit refuses of a preset, and imports nothing, so a worklet loads it alone (`MODULE`):
in a worklet's scope it is the network as a processor (`PROCESSOR`), which says through its port that it runs once made, of the voices a bus sends, which carry the main volume's gain, taken back over that gain and rounded, a unit off the SPU's own on some samples where a bus multiplies a voice's side in floats that the SPU cuts down, and its output handed back under it.
Run in a worklet with stereo noise sent to it at the deepest depth it takes 2.8% of a core in the suite's Chromium and 3.6 to 4.3% in Firefox and WebKit, where a convolver of the linear response takes 5.4 to 6.5% and a gain alone 1.2 to 2.8%;
in Chromium held to a desktop's efficiency cores, which run a fixed piece of JavaScript 4.6 times slower, it takes 3.9 to 4.9%, the convolver 10.2 to 10.3% and a gain alone 2.0 to 2.7%, and every form, a gain alone among them, falls behind its clock at times.
`tests/unit/reverb.test.js` holds it to the models' runs over the site's voices at their levels' depths and over presets and inputs the trace makes up, a file `tools/reverb_trace.py` writes and the builder's suite writes again ([ps1-reverb.md](ps1-reverb.md#the-runs-the-reverbs-port-is-held-to)).
Not ported: the reverb off, which no level sounds under, and the linear network and its response, which the model keeps for what a convolution could take of it.

## The port of the sequencer

[js/engine/sequencer.js](../public/js/engine/sequencer.js) is the viewer's port of the library's sequencer ([sound.md](sound.md)), over a sequence's bytes as the emit serves them and nothing else:
`open(body, game, rate)` opens a sequence's chunk for a game at a rate of blanks a second, `RATE` the console's 60, with its beats a minute and its step (`timing`), `volumes`, `play` and `stop` are the library's, `tick` is a blank's turn of it, answering the calls it makes of the voices in their order, a note keyed on with its program, its note, its velocity and its channel's pan, a note keyed off, a bend, a channel's change of volume and every voice of the sequence keyed off, `still` whether it stands and `playing` the library's test that it plays, which a stop's call ends a blank ahead of its standing.
It keeps of the model's record what its rules read, under the model's names, refuses what the model refuses in the model's words, by a thrown error, and imports nothing.
`tests/unit/sequencer.test.js` holds it to the model's runs over chunks of its own and over every sequence the site ships, which `tools/sequencer_trace.py` prints and the builder's suite makes again ([ps1-sequencer.md](ps1-sequencer.md#the-runs-the-sequencers-port-is-held-to)).
Not ported: what the voices do with a bend and a channel's change of volume, which the port answers as calls, the emit refusing a sequence that makes either.

## Who hears a sound

[js/engine/hearing.js](../public/js/engine/hearing.js) is the game's rule of who hears a sound:
`heardAs(shot, screen, listener)` answers what the listener's player is handed of an asking made on a screen, or nothing.
An effect's calls are tested as the game tests them, by the effect's word, the listener being the game's camera newly arrived, to which nothing left on another screen is alive.
What has walked onto its screen is:
a record is heard on the screen it is drawn on, so a creature whose beat carries it in from the next screen is heard there, the map's choice, as the console's camera hears one it built before it moved.
Every effect the map hears is heard whole on its object's own screen and nowhere else (`onItsScreen`), each for a reason of its own.
The hint fly's hum, an LCD screen's tick, a Bat's call, a line of Oddysee's background Glukkon and a well's leaf's call are calls the game makes with no test of the camera, of objects that die at a screen change.
A Bat's squeak is a call of the player of a sequence, which tests no camera either;
the library plays a squeak begun to its end whatever becomes of its Bat, and a pass plays it out for as long as the Bat's record is stepped, cutting it with the record as it cuts any voice.
A Slog's scratch is a call of that player too, of a Slog that by the decomp, which was not read on the disc for it, lives on past a change of screen within its path, where the map, whose listener has newly arrived, hears it on its Slog's own screen alone.
Its panting is a call of that player its idle motion makes only while the Slog's own point lies in the camera in view, which its brain asks of its record's point and its own cell's camera.
A Paramite's panting is a call of that player its update makes only while its own point lies in the camera in view, heard on its own screen so, and what its update stops once the camera holds no Paramite's point a pass stops as its listener leaves.
A flock's cooing is a call of that player a dove's update makes under the game's flag for it, of a dove that dies once its point is out of the camera in view, heard on its own screen so, and what its destructor stops a pass stops a tick after its listener leaves;
a waiting portal's doves make the same call wherever they circle, and die with their portal at a change of screen.
A sit-chanting Mudokon's chant is a call its motion makes with no test of the camera, of a Mudokon a change of screen kills, heard on its own screen so, and what its destructor stops a pass stops a tick after its listener leaves.
A portal's coo is the plain call, which tests no camera, of a portal that dies so.
A UXB's tick is the plain call its update makes only while the UXB's own point lies on the camera's window, and a scrubber's two strokes and a chiseller's one are plain calls its motion makes only while the Mudokon's own point does, as a Slurg's stop is one its update makes only while the Slurg's does.
A Slig's step, its turn, its reload and its gun's cock, a sleeper's snore and a flying Slig's propeller are calls of its class's routine, which plays them at the row's volume a side on the camera's own screen, lowered by its own rule for a Slig at half scale, and of a Slig on a screen beside the camera's at less and to that side:
the map hears a screen at a time, and leaves a neighbour's out.
The routine tests a flying Slig by its point twenty units up, where the map takes the screen the Slig is drawn on, so as one crosses to the screen beneath it the map hears it there a few updates sooner than the console does.
A Slog's snore, its bark and its two growls, a Fleech's snore, crawl and cry, a Paramite's turn, a Scrab's step, howl, shriek and hit and a Glukkon's step are calls of their own classes' routines, which side them the same way, as the Slig's speech routine sides a Greeter's words and the movement routine an Exoddus Scrab's thud, at one volume on the camera's own screen.
A Glukkon's chuckle and its laugh are calls of its speech routine that its motion makes only while the Glukkon's own point lies on the camera's window, played at one volume and sided by nothing.
A worker's sigh and its angry line are calls of the Mudokon's voice routine, handed no volume while the Mudokon's own point lies on the camera's window and played then at the row's own, sided by nothing;
off the window the call hands the routine a volume of 80, which it sides by where the camera lies, and the map leaves that out as it does a neighbour's.
A Z's pop is a plain call of the particle's own, made with no test of the camera, of a Z gone at a screen change and let go only on the camera's screen, a sleeper's while the sleeper's point is on it and a Zzz spawner's by a spawner that dies at a screen change;
Exoddus's is handed the particle's own scale, four tenths of its maker's and grown as it rises, which for a maker at half scale comes to 0x7fe3 to 0x81c9 at the burst over the 256 bytes of the dice and never the 0x8000 the call lowers its volume at, so a pop is asked at its row's own whatever the scale of what let it go.
A falling item's fall's air, its grinder's hums and Exoddus's landing are calls its update makes with no test of the camera, of an item that dies at a screen change unless it is falling, and its smash the calls that update picks by its point's place against the camera in view, heard on its own screen as its own camera's window picks them;
one that falls lives on past a change of screen, where the map, whose listener has newly arrived, hears it on its item's screen alone.
A bounce of a falling item's debris is a call the burst makes with no test of the camera, from a side its own dice pick, and a scrap of meat's one it makes only while the scrap's own point lies on the camera's screen;
the burst is thrown on the camera's screen, by an item that dies at a screen change unless it is falling, and the console's flies on past a change of screen for what is left of its 91 frames, where the map, whose listener has newly arrived, hears it on its item's screen alone.
A meat saw's hums and its strokes are calls by the camera from the direction of the saw's own point, which for the camera's own screen is the plain call at the volume given;
the saw lives on past a change of screen while Abe stands within 1,024 units of it across, and the console plays it then from the screen beside its own at two thirds, to its side from the left or the right and with no side from above or below, which the map leaves out as it does a neighbour's.
The end of a drill's stroke and its hum are calls by the camera from the direction of the drill's own point, of a drill that dies at every change of screen:
an update takes the direction once, of the point as the update before left it, and the brain asks only where that point lies in the window of the camera that built the drill (`win`), as every placed drill's does through its stroke, so each is the plain call at the volume given, and a stroke an edit carries over its screen's edge, which the console plays from a neighbour there, is left out as a neighbour's is everywhere.
A moving bomb's hum is the plain call, which tests no camera, of the one bomb that holds the game's word for it;
a bomb placed to persist lives on past a change of screen, Oddysee's for as long as its path is the one in view and Exoddus's while Abe stands within 750 units of it across and 520 up or down (D1.OVL 0x800b2b5c and BC.OVL 0x800b3370, read on the discs), keeping the word and humming wherever the camera goes, where the map, whose listener has newly arrived, hears the first bomb each screen's camera builds on its own screen alone.
A Greeter's wheel's squeak is a call by the camera from the direction of the Greeter's own point, so on the camera's own screen the plain call at the volume given, and from a screen beside it two thirds of that, to its side from the left or the right and with no side from above or below, which the map leaves out as it does a neighbour's.
An electric wall's spark and its buzz are calls by the camera from the direction of the wall's own point too, of a wall that lives through a change of screen within its path where the screen being left or one beside that holds its point, each game's change calling its objects' routines ahead of the camera's move (E2.OVL 0x800a7b38 and B2.OVL 0x800a3500, called from EXE 0x8003ae0c and 0x80047f7c, read on the discs), so the console plays them from a screen beside its own at two thirds, to its side from the left or the right and with no side from above or below, which the map leaves out the same way.
A Mine's is made only while the Mine is on the camera's screen, and only by the Mine that holds the game's word for the one that sounds, which is a rule over a screen's records and so the pass's, below.
A motion detector's blip is in Oddysee a plain call made with no test of the camera, of an object that dies at a screen change, and in Exoddus the call that sides a sound by the camera, which for the camera's own screen is the plain call at the row's volume, and the detector a Greeter carries makes it likewise.
That call is handed the detector's own scale and asks two thirds of the volume for one at half scale, where the ticks' and the screens' calls are handed no object in Oddysee and a scale of one in Exoddus, as a Slurg's stop is.
A statement made for an object at half scale says `half`, as a card's call does, and its asking carries it:
of a main table's call the pass asks the player for what the call asks then (`asked` in [js/engine/voice.js](../public/js/engine/voice.js)), and a class's call's sides, or its one volume, and its pitch are already what its routine hands the player, which the pass tells by the asking's effect, a row of a class's table.
None of the 18 of Exoddus's detectors that sweep stands at half scale, where the detector states its blip for an object there all the same, as the Greeter does for the two it carries there, and `tests/unit/soundcalls.test.js` holds every asking of a record whose call is handed its object's scale, placed or with its path set on the other plane, to say half exactly where the record stands at half scale.
An effect with no test in the table is heard nowhere, which `audible` says of it:
`tests/unit/hearing.test.js` holds every effect a brain or a cycle states to having one, and of the effects an index carries no other, so a sound carried for a card alone is heard nowhere on the map.

A record is heard wherever the bank its path plays through keys its sound, whatever its path's own code builds.
The 13 hint flies of Scrabania, Paramonia and Monsaic Lines and the four Bats of Stock Yards path 4 are records the console never builds, their path's factory for the type a bare return (the Bat's at E4.OVL 0x800bbca8, read on the disc), and the map draws and sounds them as it does the rest until [backlog item 108](../backlog/item-108-unbuilt-hint-flies.md) is decided.
What an edit places is heard by the same rule:
the emit keys a stated sound under a bank only where a path that plays through it builds what states it or the levels place it there (`places` in [sounds.py](../tools/oddmap/sounds.py)), so an object placed in a level whose code builds none of its kind is silent, and one placed where another path of its level builds it is heard on a path whose own overlay builds none of it too, or holds as a bare return the motion that makes the sound, as two of the Brewery's hold the Slig's sleep and Scrabania's the Mudokon's scrubs, where the console makes nothing.

## What a type's card offers of its sounds

[js/model/soundcards.js](../public/js/model/soundcards.js) is what a type's card offers of its sounds, beside the bank a path sounds through and the lasting silences (`bankOf` and `soundless`, below).
It reads the curated catalogue ([curated-data.md](curated-data.md)) and a game's index, never a bank's file, imports nothing but the sound's id, the rule of a demo's path and the catalogue's sanitizer, [js/model/soundcatalogue.js](../public/js/model/soundcatalogue.js), which keeps the catalogue to its shape, and `tests/unit/soundcards.test.js`, `tests/unit/soundoffer.test.js`, `tests/unit/soundoffer-recount.test.js` and `tests/unit/cardlist.test.js` hold it.

- **A card voices a sound in a bank among its type's own** (`cardSounds`).
  A sound's places are each level, or its ender's part where a path carries a section, where the levels as they shipped place a record of its type the console builds, on a path the game plays and not a demo's copy of one (`placesOf`, by `isDemoPath` in [js/model/demo.js](../public/js/model/demo.js)), one meeting the entry's `record` in a place it is made in where it has those, each with the bank it sounds through, its name and how many such records stand there, so an edit claims no silence the game does not have.
  A maker no record of which shows where it stands stands where the catalogue says ([curated-data.md](curated-data.md)):
  where the records of the types it stands by stand, counted by those the console builds, a type the census tells the building of by no call of its own taken as built wherever placed, and each meeting its entry's `record`, one on each path the catalogue says a level's own code makes it on, whatever its entry's `record`, or once in every place of its game but those it names, where no record's field holds a condition, so that Abe's sound, every place tying, falls to the levels' order.
  The paths whose factories build none of a type are the index's `unbuilt`, which the emit writes from the census's `paths` and `builds` and the test holds to them:
  Oddysee's 13 hint flies on paths of Scrabania, Paramonia and Monsaic Lines and its six LCD screens on a path of Rupture Farms Return count for none, where the live map hums all 28 hint flies ([108](../backlog/item-108-unbuilt-hint-flies.md)).
  A sound is offered in a place whose bank keys a tone of one of its calls where the index says of each of them whether it keys there, a moment the index says nothing of in part being offered nowhere it would be;
  and every entry is offered:
  one every place's bank is silent in with no bank, as on no level's sounds, and one keyed in none of them where the index says nothing of one with no bank, as of files of another build than the map's.
  It is voiced in the level in view where the type stands there and the bank keys it, and else, or with no level of its game in view, in the place where most of the type stand among those whose bank keys it, the levels' order breaking a tie, whose name `cardSounds` answers, the level's own part named from one of its ender's paths as the rest of the level (`the rest of Mudomo Vault`):
  Oddysee's hint fly is voiced as in the Stock Yards from every level but Monsaic Lines, the Paramonian Temple and Stock Yards Return, which voice their own.
  Where the type stands in the level in view and its bank keys none of the sound, it answers that level's name as silent, as of Oddysee's hint fly in Scrabania Escape and its LCD screen in the Stock Yards;
  a bank the index says neither of for a call, keyed nor silent, says nothing of the game, and is never named silent.
  Where every call of a sound can land on an effect the bank it is voiced in keys nothing of, so that the dice now and then leave the whole of it silent there as they leave the game, it answers the place it is voiced in, and for a sound of one call whose pick one byte of the dice makes, how many of their 256 bytes land it so (`hush`):
  Oddysee's Shrykull's two roars in Monsaic Lines, whose bank keys `Shrykull1` and none of `Shrykull2`, the byte after the volume's roll picking one of the two;
  a sound one of whose calls always sounds there is never wholly silent and answers nothing, and a sound of several calls one of which the bank keys nothing of gets no note either, a press still sounding the rest as the game does.
  A call's hold of each place takes, in the place it is voiced in, the number it names for that place, and a median stroke its number, each saying what it is of (`heldIn`), as the calls of each other recording take their own place's;
  a place a hold names no number for is not one the sound is voiced in.
  A call that takes a pitch of a record's field, or one stepped, or not, less what the field holds, takes the field from the record the card is opened from where that record holds it, else the default the catalogue states, every call of the sound and of each other recording of it alike, and `cardSounds` answers whose voice it is (`voice`);
  `voiceOf` is what a record holds of the fields a list's sounds take a pitch from, which keys the list's keeping.
  A note with no row keys in the bank its call names wherever it is made, which every level leaves open, so each of its places is voiced in that bank and heard through the bank the place sounds through, which the card names as the sound's `through` and its list's request carries, and its places hold one recording;
  `voices` keys a note in the bank its index record names and in no other.
  The console hears the hum, the one note it keys so, through its place's reverb at a change through a movie within the place and at the end of a change into it;
  at a change of level its loader turns the reverb off, sets its depth to none and clears it while the new level's banks load (EXE 0x8004b3e4 in Oddysee and 0x800594b8 in Exoddus), so that the hum starts under the reverb of the level left and sounds dry through the load, where a card, which knows of no level a change comes from, hears it through its place's throughout.
- **A sound is voiced as the recording its bank holds, with a button for each other** (`also`).
  The index's `recordings` group the banks that key a sound by what they hold:
  a bank joins the first group before it whose first bank it keys as many tones in, each at the same centre and shift, its body the same or one whose decoded samples, summed four at a time, correlate with the other's at 0.85 or more at the best shift within 75 of those sums where the two share half the shorter run, the other's sums taken from each of the four samples a sum may start on so that every lag of the samples is tried (`recordings` in `tools/oddmap/sounds.py`);
  the test holds the index to a verdict reached another way, the port's decoded samples themselves correlated at every lag within 300 of them.
  So a take is apart where its level records the sound otherwise or tunes it otherwise, the same body at another centre or shift.
  A sound of several calls is one recording in two places where every call is.
  The places a sound is keyed in are grouped by the recording they hold, and each group but the one voiced is offered as the place where most of the records stand among its own, which `cardList` gives a button of its own by its level's name (`Paramonia`), which a list sets dim after one `also in`, keyed by its bank and named to a screen reader for its sound (`Stops, also in Paramonia`).
  The hint fly's Monsaic Lines bank holds its hum trimmed and encoded again, one recording with the rest, and Oddysee's ticks, a tone's volume of 100 in the banks of Rupture Farms, its ender and the two of Scrabania and 127 in the rest, differ by their level alone, so a level's encoding again of the same take is never offered, the rule finding it one recording.
  41 of Oddysee's sounds are recorded or tuned apart, its lift's stop three ways, in Rupture Farms, in Scrabania and in Paramonia with Monsaic Lines, and its doves in the Paramonian Temple and Paramonia Escape apart from every other level among them, and 23 of Exoddus's, the Mudokons' choking, the electric walls' zap and the security doors' siren among them.
- **What a card lists of them** (`cardList`):
  group by group in the order offered, each sound under a key of its game, type, id and bank, with its label, the name of the level it is voiced as in (`Stock Yards`), which a list sets after the label and a dot, the game's words for its effects, a sequence by its name, and its notes, `heard on the map` where it is marked as the map's, `silent in Scrabania Escape, as in the game` where its type stands in the level in view and the bank keys none of it, said once under the group's heading where every sound of the group shares it, `silent in Monsaic Lines one time in two, as in the game` where the dice now and then leave it wholly silent where it is voiced, the share said where it comes to so many in eight or fewer and else `now and then silent in Monsaic Lines, as in the game`, a button of another recording saying nothing of its own, `in this Mudokon's voice` where its calls take a pitch of the record the card is opened from, a field of 0x7FFF, the word a player takes for no pitch given, voiced at the row's own, and `in the commonest Mudokon voice` where they take the default, which is the value the most of its placed records hold, said once under the group's heading where every sound of the group takes it, a library naming the record `in the voice of the Mudokon the card was opened from` and a search row carrying the line in its title, its key and each other recording's carrying the pitch, and for the longest hold of its calls what the game does with it and what the card does, `the game holds it until it stops; the card holds it 10 seconds`, `the game holds it for its stroke; the card holds the median stroke, 1.9 seconds` or `the game holds it 4.8 seconds`, and for the longest re-keying how often the game keys it and what a press plays of it, `the game starts it again every 0.5 seconds; the card plays one start, as the game ends it`, in seconds of the engine's frames, with each note of a sound that plays the mark a list shows for its kind (`map`, `quiet`, `silent`, `sometimes silent`, `voice`, `held`, `repeats`, `same`);
  the request a press of it makes is its bank and its calls.
  A sound unplayed is listed with no request:
  one on no level's sounds with the note `Called for, but no level's sounds hold it`, and with the note that the map has been updated (`UNPLAYED.updated`) one with a call whose effect the index carries nothing of, an index older than the catalogue, and one keyed in none of its places where the index says nothing of one of them or a hold names no number for one, files of another build than the map's, so a card lists a row for every sound of its type, which `tests/unit/soundoffer-recount.test.js` holds from every place of both games, a path's offer being its place's;
  a card lists the sounds of each maker that stands where its type's records do after its own (`makersOf`), of such a maker's those its type makes, an entry whose `from` names some of the types the maker stands by being made by those alone (`entriesFor`), each maker's groups in turn;
  `soundsSummary` counts the type's sounds in the game in hand, or on a release says none plays there, and `UNPLAYED` is the list's words for why nothing plays.
- **A game's library lists its makers** (`libraryOf`):
  Abe first under no heading, by `ABE`, then the types the map places under the sidebar's categories in their order (`CATS`), each by name, a maker that stands by the records of one type with no card of its own under that type's category, and last the makers no record places, under `UNPLACED`, `Not placed on the map`, by name with a leading `The` aside, each with how many sounds the catalogue lists of it, which `makerSummary` words (`Abe · 78`, Oddysee's);
  a heading no maker stands under is left out.
  A card opens it at its type's fold, or at the first maker standing where its records do where the type has no sounds of its own (`libraryAt`).

## What a pass computes

[js/chrome/soundmix.js](../public/js/chrome/soundmix.js) is everything a pass computes.
It reads no page and imports in bare Node, so `tests/unit/soundmix.test.js`, `tests/unit/soundmix-screens.test.js`, `tests/unit/soundmix-objects.test.js`, `tests/unit/soundmix-pass.test.js`, `tests/unit/soundmix-voices.test.js`, `tests/unit/soundmix-round.test.js` and `tests/unit/soundmix-sequences.test.js` hold all of it but the reverb a bank is heard through, which `tests/unit/soundmix-reverb.test.js` holds with a press's.

### The listener and the zoom's gain

- **The listener is the screen nearest the view's middle**, the screens judged as lying edge to edge at their own size, whatever pitch the layout stands at (`elect`), so the Gaps toggle elects no other:
  over every path of both games and from both pitches no flip of it does.
  A middle on an edge is the screen's it opens, the right-hand or the lower one; over no screen it is the screen whose rect lies nearest, and of two as near the first the path lists.
  The middle is held to a 256th of a unit where the screens are judged, the toggle carrying it there and back an ulp off its line.
  The elected screen is the listener only while it shows in the view (`listener`, by the painter's `showing`), and what that costs with the gaps shown is in [viewer-geometry.md](viewer-geometry.md#objects-as-themselves-the-sprites).
- **The zoom is the effects' gain** (`zoomGain`): whole from the artwork's own size up, the zoom below it, and none under `SPRITE_ZOOM`.

### What is heard and the voices it becomes

- **Each asking is heard once** (`hear`).
  A pass asks `resolveSounds` of every stepped record with what stands beside it, and keeps, for the page's life, the tick of the newest asking it has passed of each record in the record's generation (`newMemo`), whether anything heard it or not.
  So a pass with no listener, no context or no file passes its askings over, and whatever comes later starts from what is asked from then on.
  A record new to the pass, or one whose generation moved, is heard from every asking its brain still holds, three ticks' at most, which is all a frame come late hears too.
  `hear` answers the records to cut ahead of what is started:
  one whose generation moved, its scene having started over, and one the last pass held that this one does not, which is a hidden category's, a patrol's once the patrols are off, and a path's left behind.
- **One Mine a screen is heard.**
  The game keeps a word for the Mine that sounds: a Mine asks only where the word is free or names it, and takes it.
  A camera with no past finds the word free and builds its screen's Mines together, so the first its list holds takes the word and the others never ask, on every camera of either game that holds a Mine ([viewer-geometry.md](viewer-geometry.md#objects-as-themselves-the-sprites) has the run).
  So of the Mines a paint stepped, `hear` passes over every one but the first the path lists on its own screen, whichever screen the listener stands on, a Mine on no screen being no screen's first.
  A Mine is passed over as an asking with no listener is: one that comes to be its screen's first, the Mine ahead of it hidden or taken away, is heard from what it asks from then on.
- **What is heard becomes voices** (`voices`) by the index's row for the effect, under the law of the game the index says it is, and the tones the row keys in the path's bank, by the bank's file (`bankOf`, in [js/model/soundcards.js](../public/js/model/soundcards.js)):
  its level's own, by the level's short name, or the bank of the level's `ender` where the path carries a `section`, as 13 of Exoddus's paths do and none of Oddysee's, a path of a section whose level has no ender having none.
  A sound the index does not carry, a bank of no file and a row its file keys nothing of are silence.
  A path asks for what its records state and nothing else:
  `stated` is the effects the brains and cycles of a game state for the types the path places, `bodyFiles` is what a bank's file plays of those that can be heard (`audible`), each file once, and `asking` is what a path asks for of them, its bank's file only where one of those sounds keys there, then the bodies the file plays and, for each sequence they state that the index carries in the bank, its file and, once its bytes are in, the bodies its notes key there (`noteFiles`, a press's too) over the laps it plays of the two the emit keys, one where every statement plays it once, so no file is asked for of a bank the path plays nothing in and no body of an effect the index carries ahead of its test or for a card alone, and the path asks again as an edit gives it a record or takes one away;
  `bodyBuffer` is a body's bytes as what a voice of it plays:
  its grid, in a buffer of one channel at `HERTZ`;
  and `bodyLoop` is the two frames of that buffer a body that goes round comes again between, none for one that ends.
- **Every voice sounds in a place of its own.**
  The console keeps 24 voices, and a tone that finds none free takes the place of one that ranks no higher, or is refused.
  The live map keeps no such pool: a pass starts every voice it hears beside whatever else sounds, each under a place of its own, so no tone is refused and none cuts another.
  A full pool's choices are the console's scene's, and the map's is another:
  no music and no Abe take voices, every object of a screen starts at the same moment, and a flight the console makes once comes again, so on the map its cuts would be the map's own doing.
  A card's press keeps the console's pool (below).
  A pass holds each voice by its place from its tick to its body's end at its rate, one whose body goes round with no end or to the tick its envelope brings it to none (below):
  a record cut has its voices cut by their places, one that has played out is cut no more, and the voices start over, each still held cut, with an index of another game, where the scene's ticks began again, the tick a paint stepped at lying behind the one last passed, and after a `quietPass`, which every stop of the clock and every silence comes to.
  A paint that stepped no record has no tick, and leaves them where they stood.
  A voice at a rate of none never ends and stands until the voices start over; nothing the map states keys one.
- **A stop lets a kept voice fall under its release.**
  The console's stop keys off each voice of the mask it is handed by its place (EXE 0x8004baa8 in Oddysee and 0x80059b90 in Exoddus), and the SPU brings the voice down by its tone's release.
  `hear` passes each stop a brain makes once, as it does an asking, with a listener or none, and a pass lets fall, once, every voice it still holds that the stop's record keeps under the stop's name from an asking of a tick before the stop's.
  An asking kept as spare a pass passes over while it holds a voice its record keeps under the name that has yet to be let fall, and makes where it holds none, the record's askings unheard until then, the voice let fall or played out.
  The rule is the map's own:
  the console makes such a call where the word it keeps the call's answer in is none, and a call its pool refuses is answered -1 (Exoddus's key-on, EXE 0x80075e70, read on the disc), which is not none, so the console calls again for no voice refused, where the map calls wherever no voice of the call sounds.
  `fall` is the gain such a voice is then played under:
  the model's level from a key-off as many frames after the key-on as the ticks between the asking and the stop come to, over the level the voice would stand at unstopped, so within a rise too, at every so many frames, 256 steps at the most, to the frame the release ends at none or the last frame the body has left;
  the bus sets a gain of the voice's own to follow it (`release`), and the pass holds the voice no longer than a release that ends at none takes.
  A release that does not bring the level down before the body ends leaves the voice sounding to its end, as the console does:
  Oddysee's air stream's takes eight parts off the level's 32,767 every three quarters of a second.
  [tools/pass_trace.py](../tools/pass_trace.py) holds the port to the model (`FALLING`, `fall`), by the levels of releases made up.
- **A voice that goes round sounds until it is let fall, and is let fall as its listener moves.**
  A voice whose body goes round is played round the two frames its scene names for the body (`scene.loops`), as one kept, under the gain `under` gives its tone over the minute a voice is followed for, and its body ends it nowhere:
  a pass holds it to the tick that gain ends at none, as the security orb's hum's does 2.4 seconds on, and with no end where it has none or ends above it, as a rise does.
  Such a voice is ended by its record's brain, which stops what it keeps, by its sequence's key-off, or by the pass:
  on the first tick it hears from a screen its listener has moved to, or from none, a pass lets fall by its release every voice that goes round that it holds, whatever started it.
  The rule is the map's own: a record is heard on its own screen alone, and a voice with no end would sound on over a screen that hears nothing more of its record.
  A kept voice whose body ends is left to its end as any other is:
  a falling item's air plays out, for under a second, after its listener has moved, as the console's does, its item living through a change of camera while it falls.
  A voice is let fall once, by whichever of the three comes first, and is held from then to its release's end, where its record's cut still reaches it.
- **A sequence plays as the library plays one, two blanks a tick.**
  The console keeps one record of a sequence, whoever calls for it, and so does a pass, by the sequence's word, for as long as it keeps its voices.
  The game's player of a sequence at its table's volume (EXE 0x8004bcac in Oddysee and 0x80059d84 in Exoddus, read on the discs) passes over a call for one still playing that does not ask to start it over, stops one that does by the library's stop, which keys off every voice the sequence keyed, holds the table's volume between 10 and 127, Oddysee's reading a half unsigned and Exoddus's a byte signed, hands it to the library as both of the sequence's volumes and plays it the times asked.
  The game's player at two sides (EXE 0x8004bf84 in Oddysee and 0x8005a048 in Exoddus, read on the discs) stops a sequence still playing by the library's stop whatever it is asked, holds each side it is handed between 10 and 127, a half signed in either game, hands the two to the library as the sequence's volumes and plays it the times asked.
  A pass makes the calls it hears ahead of its own tick's two blanks and steps every sequence it keeps a blank at a time, the port of the sequencer answering each blank's calls:
  each tone of each note is keyed through `keyedNote` at a channel's volume of 127, in a place of its own, the first blank's as the pass runs and the second's a sixtieth of a second on, held under the record whose call last started the sequence;
  a key-off of a note lets fall each voice keyed under its sequence, program and note, and the sequence's end every voice it still keys, each once, by the gain a stop lets a voice fall under;
  and a note keyed off in the blank it is keyed in is never keyed on, the blank handing the SPU its key-off alone.
  Nothing is cut where a later tone would take a voice's place in the console's 24, the map keeping no pool.
  A frame come late steps a sequence through every tick it missed and sounds the notes of its own tick and the two before it, an asking's own reach, each as the pass runs.
  The game's stop of a sequence (EXE 0x8004c4c0 in Oddysee and 0x8005a548 in Exoddus, read on the discs) leaves one be that does not play by the library's test and stops another by the library's stop.
  A pass makes it of each sequence an object of its game states a stop of, on the first tick it hears from a screen its listener has moved to, or from none, where it hears no call of the sequence on that tick:
  an object that stops its sequence once it is out of the camera in view, with none of its kind in it, is out of it from then, and the rule is the map's, whose listener moves where the console's objects go on updating.
  A stop stated as its object's destructor's it makes a tick later, of a sequence that played as its listener moved, ahead of that tick's calls and whatever the new screen calls for:
  an object that dies once it is out of the camera in view is destroyed after that update, each game's main loop taking the dead out after a frame's updates and its display (Oddysee's EXE 0x8004e058 and Exoddus's 0x80044ee4, read on the discs).
  A call stated as made under a flag it passes over while the sequence plays, the game setting the flag with the call and clearing it with the stop, so that the first such call heard after a stop starts the sequence over.
  A call stated as made at its sequence's end it passes over so too, by the library's test that a sequence plays, the test its object makes ahead of the call.
  A sequence no object states a stop of plays out as its listener moves.
  A sequence is let go, its voices cut, with the record whose call last started it, and with the voices where they start over;
  a sequence whose bytes are not in, or that the index does not carry in the path's bank, plays nothing.
  `tests/unit/soundmix-sequences.test.js` holds a pass's playing of the Bat's squeak in two banks to the models' press of it, the blanks its voices are keyed on and off at and their gains, and the rest over chunks made up.
- **The effects are sent to their level's reverb.**
  Where its scene hands it a maker of a reverb's network (`scene.reverb`) and its path's level (`scene.lvl`), a pass sends the effects' bus to the reverb the path's bank is heard through (`reverbOf`, a press's too) at `REVERB_GAIN`, under a key of its game, bank and level, and asks nothing while that key stands.
  So a level's reverb rings on from path to path, and a path of another level lets it go for its own, Rupture Farms and its return, which share a bank, among them:
  the game's loader, which its change of level calls where the level's id changes and passes over where it does not, turns the reverb off and clears its work area ([ps1-reverb.md](ps1-reverb.md) has what of that was run on the discs and what read).
  A scene that makes none, a bank whose levels name no one depth and an index with no preset send to none.
  A `quietPass` on a mixer lets the reverb go, so nothing rings on over a page that plays nothing, which is the map's own rule, the console having no such stop.
- **The map plays only what its grid can, under a rise where its attack rises or under its envelope where its level moves after an attack at its fastest.**
  A grid holds a body at one level from its first frame to its last, so the map plays a bank's file as `onGrid` leaves it, every row that keys a tone its grid cannot play keying nothing, which `sound.js` keeps of a file as it lands:
  a tone no gain it plays a voice under follows (`moving`:
  one whose attack does not end within the minute a voice is followed for, and one whose attack rises ahead of a level that moves once it has ended, which is every level but one a decay at shift 11 or more brings into the top sustain level, there to rise or never step, where the SPU's model brings it to rest within 32 frames of its attack's end no more than 8 under the top and never moves it again, the rule refusing as well some tones the model holds as flat), and one a voice of which the map could not end (`endless`):
  a tone whose body goes round, by its file's `repeat`, under a release that brings a level at the top to none within no minute, an exponential one from shift 19 and one in a line from shift 21, where the slowest release the banks hold round a body takes eight seconds.
  A tone whose attack is not at its fastest is played under a gain that follows its envelope (`rise`), which a pass hands its bus with the voice:
  the model's level over the top at every so many frames from the key-on to the frame the attack ends, 256 steps at the most, and the seconds between the two.
  The line a browser draws between two of those points lies within 0.0015 of the model's own level for every such tone the banks hold, thirteen attacks that end from a few frames to 3.5 seconds on, one of them a sound's the map states:
  the Bat's second call, whose attack ends 0.13 seconds on in the Scrabanian Temple's bank and the Paramonian Temple's and 0.33 in the two Stock Yards', past its body's end, and is at its fastest in Scrabania's.
  The curve is the model's from a clock of none, so an attack that steps less often than every sample lies a step's period off the pool's own clock at the most.
  A tone whose level moves after an attack at its fastest, which the model brings to the top within 32 frames of its key-on, is played under its envelope too (`sustained`, which `under` picks for a voice where it has no rise and its level does not rest by the top):
  the model's level over the top at every so many frames from the key-on, the top through the attack's end, to the frame the level comes to none or the last of the frames its body lasts at its rate within the minute, in 256 steps or, where the line between two points would lie more than 49 parts in 32,767 from the model's level, which is 0.0015 of the top, the frames between two halved until it lies within them;
  a curve is kept for the next voice of its tone over as many frames, the last 64 made, and a voice let fall then falls from the level its envelope has brought it to, the two gains multiplied.
  The banks key such tones in three sounds:
  the security orb's hum, round its body, at none 2.4 seconds on, in eight of Oddysee's banks and fourteen of Exoddus's;
  the low layer of the Slig's shot, which a note of the chipper's sequence keys too, falling five parts in 32,767 every 0.74 seconds, in seven of Oddysee's banks and eleven of Exoddus's, and three layers of a falling item's landing, one in the Paramonian Temple's bank, at none 21 frames on, one that decays to a sixteenth of the top over 0.41 seconds and is gone within fifteen frames more, in four banks of each game, its curve a point a frame, and one that decays to a quarter over 0.9 seconds and falls to none in 0.08 more, in five of Oddysee's banks and four of Exoddus's, its curve a point every 43 frames.
  A sound with a tone the grid cannot play in the path's bank is silent there as a row its file keys nothing of is, as a hand stone's transition, a bell's hammer and a flint are wherever they are keyed, the only rows of the two games' banks the map keys nothing of, its bodies never asked for, so none is said not to have loaded, and the pass beneath it stays the game's, keying whatever the file it is handed keys;
  a press plays the same sound whole (below).

### One pass, and the line a silence has

- **`soundPass(mix, memo, scene, when)` is one pass**, on a mixer it is handed.
  It elects the listener of `scene.view`, the paint's own rect with its zoom (`{ x, y, w, h, z }`), on `scene.path` at `scene.layout`, hears `scene.stepped`, cuts, sets the effects' bus to the zoom's gain and starts each voice whose body's buffer `scene.buffers` holds, in a place of its own, one whose body goes round between the two frames `scene.loops` holds for it, by `scene.sounds` and `scene.bank`, now or at a time of the mixer's clock, steps the sequences it keeps over the bytes `scene.sequences` holds, sends the effects to the reverb its scene makes, and answers the listener, the gain, how many askings it heard and how many voices it started.
  Nothing in it reads the page, so a render drives it a tick at a time on an offline context, with a `stepped` of its own making.
  `quietPass` is the pass of a page that plays nothing: the records are passed over, every voice of the bus is cut and the passes' voices and the reverb they were sent to are let go.
- **A silence the view does not explain has a line**, which the setting's row says.
  `soundless(page)`, in `soundcards.js` beside the bank, is why a page asks for none of a dataset's sound:
  `Not played in an embedded map.`, an embed being someone else's page, `Only the release the map is built on plays sound.` and `This browser plays no sound.`, where it has no `AudioContext`.
  `silence(page)` is those and then why none sounds as the page stands, the first that holds:
  `The map has been updated. Reload the page to hear its sounds.` where a file failed and an index or a bank's file of a format other than the page's has come for its game (`soundsOutdated`), the page and the site being of two builds until a reload;
  `A sound file did not load. Switch this off and on to try again.` where one failed otherwise;
  `Silent while the world graph is up.`;
  `Silent while “Objects as themselves” is off.`;
  `Silent while motion is reduced.`;
  `Silent while “Animate the objects” is off.`;
  and `Silent this far zoomed out.`, under `SPRITE_ZOOM`.
  A page plays exactly where `silence` answers nothing.
  What it does not name is not said: a hidden category, the patrols off, a hidden tab, a path whose sprites have yet to stand, a listener out of view and a path on which nothing sounds.
  Edit mode stills nothing:
  an edit swaps the path's records and starts the scene over, and the pass that follows cuts every voice the records gone had sounding, by its record or by the scene's ticks having begun again, and plays the scene from its first tick.

## What a press plays

[js/chrome/press.js](../public/js/chrome/press.js) is what a press plays, the pass's voices of what it asks keyed on a pool of its own by the pass's count of the blanks.
It reads no page and imports in bare Node, so `tests/unit/soundmix-press.test.js`, `tests/unit/soundmix-reverb.test.js` and `tests/unit/soundmix-edges.test.js` hold all of it.

- **What a press plays is the call** (`pressVoices`):
  `pressed` rolls each of its calls' volume where it is a roll and then its pitch as the player settles it, on dice of the press's own, as the brain kit's `sound` rolls a statement, a pitch picked by a byte taking the value the next byte names once the volume is rolled, as the game takes them, a call by the camera from the side of the screen the byte after its volume's roll picks (`direction`), its left or its right at two thirds of its volume at that side and two ninths at the other, and a call at two sides, a class's routine's call of the player at two sides among them, keeping its sides;
  an effect the dice pick among several is rolled between its rows ahead of the volume, named by the byte after the volume's roll, or parted by the roll before the call, as the game picks it;
  and the voices are the pass's own of what it asks (`voices`), each keyed in the press's pool, below, a call at two sides keyed through the player at two sides and a note with no row through its player, in the bank the card voices it in, at full scale, or, where a main table's call says so (`half`), as the game's call asks its player of an object drawn at half scale, a class's call that says so keeping the sides it states, and as the camera's own screen hears them, with no zoom's gain, each with the pitch the SPU is handed, its envelope words, the frame it is keyed off at, a held call's hold, a re-keyed one's interval, or none, and the frame it starts at, a call's `tick`, the frame of its moment the game makes it on, or at once, each in the engine's frames of 1,470 of the SPU's, a voice keyed at a pitch of none playing nothing, as the console's stands on its body's silent first samples, and one too slow to fall silent within the minute a press follows a sequence through, by its envelope, its body's end at its pitch or its cut, from the press's start, playing nothing either, as a voice of Oddysee's explosion keyed at a pitch of 2 and one of Exoddus's hand stone's swell at 5 would sound on for minutes, nor one that never ends, of a body that goes round which neither its call nor a later tone's cut keys off, the map's choice where the console's sounds on until its voice is taken, so that every press ends within its minute, as `soundmix-press.test.js` holds of every press of every entry in every bank;
  and the reverb it is heard through (`reverbOf` in `soundmix.js`), the game's preset at the depth the levels that load its bank name, or the bank a request names as the one it sounds through, a note's, and the gain of the main volume its voices carry, under the key of its game and bank, at a share of it, `REVERB_GAIN` in `config.js`, and none at a share of none, where the index carries no preset or where those levels name no one depth.
  The share stands at 1, the game's own; at 0 a visit computes and makes nothing of the reverb.
  A call whose effect the index does not carry in the bank voices nothing, though the bank's file, which keys its tones by program and note for every sound the bank carries, keys its row's through another's:
  what an index carries in a bank is what the port plays as the console does.
  `pressFrames` draws a voice at its own pitch with its envelope, `heard` for as many frames as `lasting` gives, which a press works out once for the voices alike in their body, pitch, words and key-off and hands each voice it holds the body of (`frames`), so a voice that rings out ends where its envelope comes to none, a held one sounds its hold and then its release by its own words, and one that goes round with no key-off to end it is refused;
  every voice the catalogue's presses draw is the model's own frames, at 44,100 Hz.
  They play on a bus at `PREVIEW_GAIN`, 1 in `config.js`, a press at the level the map plays one call at at full strength:
  a press is one call, as a tick or a blip the map sounds alone is, where a swarm's hum stands some 4 dB over one call's.
  That level was set by ear against the game as remembered, a press against the map's own UXB tick and the map's hum ducking under a press.
  `soundmix-press.test.js` holds what a press plays of every sound of the catalogue in every bank that keys one of its calls, at either end of its rolls, each voice by its pitch, its words, its key-off and the count and the digest of the frames it draws, a line a press and a line a voice drawn in a file `tools/press_trace.py` writes of the models' runs and the builder's suite writes again ([ps1-voice-runs.md](ps1-voice-runs.md#the-runs-the-voices-port-is-held-to)).
- **What a press plays is its schedule on a pool of its own** (`pressVoices`, and `pressSequence` for a sequence with nothing else keyed):
  each call made at the blank of its frame, its row's tones keyed there in the place the pool gives each (`pool`, `allot`, `blank`) under the effects' kind and keyed off at its hold or its interval, or its sequence started there under a kind of its own, the order it is called in, the sequences already playing ticking at a blank ahead of the calls made at it, as the library's blank comes ahead of the game's frame.
  A sequence is the sequencer's port run over its bytes, its two volumes the call's sides, each held as the player at two sides holds one, a blank at a time, played the times the call asks, or for good and stopped by the library's stop at the call's hold, in the engine's frames;
  each note it keys is a voice of each tone `keyedNote` keys at a channel's volume of 127, which no sequence the emit carries changes, at its tone's priority and under the sequence's kind, its program and its note, a tone a key-on of its own in their order, and each key-off, of a note or of every voice of the sequence, keys off the places `offNote` and `offKind` answer.
  A blank's key-ons and key-offs reach the SPU at the next blank, so the pool is told at a blank of the level of the voice its place held two blanks before, its envelope's after the frames since it started, none from its body's end:
  a voice is keyed off at the frames from its start to its key-off's blank, and a tone given the place of a voice still keyed there cuts it at its own start.
  A note keyed off in the blank it was keyed in is never keyed on, the blank handing the SPU its key-off alone, and a press refuses one whose place a voice still sounding held, the SPU being handed the new voice's words and a key-off under that voice, which no model holds.
  A sequence played past a minute of blanks is refused.
  Each voice is answered with its body's file, its pitch, its sides, its envelope words, its bit for the reverb and the frames it starts at, is keyed off at and is cut at, or none, a voice cut at its start left out, and `pressFrames` draws one to the first of its end and its cut.
  `pressVoices` plays a call of a sequence's player so, or of a class's routine that plays one, `pressed` asking of it its sequence, its sides, rolled once for both where they are a roll, or none for its table's volume as both, its times and its hold;
  each voice is played at the gains `sounded` gives its sides and started from its call's frame, in the bank the card voices the sound in and through that level's reverb as any press is, but for one keyed at a pitch of none, standing as the console's does on its body's first samples, silent in every body the site ships, or never ending, or too slow to fall silent within the press's minute, which holds its place in the pool and plays nothing, as a row's does;
  and a sequence the index carries nothing of in the bank plays nothing.
  `pressTold` is what a press plays, a promise of it once the files of the sequences it plays in its bank and of the bodies it keys there are in, its sequences' notes' over the laps its calls play of the two the emit keys and its rows', each asked once of the loader it is handed, the sequences first, or of none where one did not come;
  a sequence's file or a body that did not come has the index asked for again of the refresher it is handed, `refreshSounds` in the page, and a press whose new index names another file for the sequence, or for its bank, whose file names its bodies, is told that the map has been updated, as after a deploy under a page left open, the bank's file the press holds being of another build too.
  `soundmix-press.test.js` holds it over sequences of its own played in Oddysee's Stock Yards bank and `soundmix-edges.test.js` over sequences played in a bank made up, each a line a voice in the files `tools/press_trace.py` writes, and `soundmix-press.test.js` every press of every entry in every bank to the library's 24 voices at once ([ps1-sequencer.md](ps1-sequencer.md#the-runs-the-sequencers-port-is-held-to)).

## The page's side: one pass a frame, the files, the speaker and the row's line

[js/chrome/sound.js](../public/js/chrome/sound.js) is the page's side of it, wired by `initSound`.

- **One pass a frame**, on `frame-due`, behind the painter's own listener, so that `stepped`, the view and the path are one paint's.
  It is made while the `sound` setting is on and the page is no embed:
  a `soundPass` on the page's mixer where the context runs, the game's index and the file of its path's bank are in and `silence` answers nothing, and a `quietPass` otherwise.
  `frame-due` follows every tick of a running clock but not every paint, and the paint that stops the clock is not followed by one, so the stop is answered from its own event:
  `clock-changed` with the clock stopped cuts the effects' voices and lets go of the records the last pass held, which covers the Objects toggle, the two motion settings, the world graph, a hidden tab and a path whose sprites have yet to stand.
  The setting switched off does the same.
  The event is said from inside a paint as well, and nothing here paints in answer.
  A `soundPass` is handed the level in hand and, while the `reverb` setting is on and once the page's context holds the reverb's worklet, the maker of a reverb's network (`network`), so the map sounds dry until the worklet is in and through its level's reverb from the first pass after:
  `worklets` is asked as a pass first sounds, and where the worklet did not come the map sounds dry until a retry, below, as it does throughout in a context of another rate than the SPU's, where `network` makes none.
  The setting switched off hands the next pass no maker, which lets the reverb go.
- **The files.**
  `data.js` says which games the page plays (`SOUND_FILES`), each by its index, and fetches the three kinds:
  `loadSounds`, a game's index, never for a game it does not name and refused where it is of a `format` other than `SOUND_FORMAT`, says it is another game's or is of another shape;
  `loadBank`, the file of a bank an index names, refused where it is of another format, another game or another bank, or of another shape, and asked for plainly, as `loadBytes` asks for a body as the disc's bytes, a file named for its bytes never changing.
  So a loader that meets an index or a bank's file of a format it does not know refuses it, marking its game's sound outdated for the visit, and the page is silent under the row's line that the map has been updated rather than playing it wrong, as is a page whose device keeps an older index than its loader;
  the check guards a loader of an older page, not a module of an older graph that a newer loader hands what it takes;
  of those, a press's player of an older page beside this page's `preview.js`, which hands a voice's file where the voice is due, is told, and its press said as the map having been updated, and the catalogue's module of an older page, which keeps no hold, has a held sound fail as one that did not load.
  `sound.js` asks as a path is selected, which a release stood in or taken out does again, and as the setting comes on:
  for the index of the game in hand, then for the file of its path's bank where a sound the path's records state keys there, then for the bodies that file plays of those sounds and for the bytes of each sequence they state there, the bodies its notes key asked for as those land, each once in a visit and again as an edit changes the path's records, and only where the setting is on and `soundless` answers nothing, so an embed, a release, a browser with no Web Audio and a visit with the setting off ask for none but what a card asks for, below.
  `tests/unit/data.test.js` holds `SOUND_FILES` to the indexes the site carries, both games', but for any it lists as carried ahead of the page's playing of its game, and none stands there now.
  A body's bytes, or a sequence's, are kept as the promise of them, which the passes and a press share, one fetch a file a visit, a fetch that failed or brought no body, or for a sequence's file none its game's library opens, forgotten so that the next ask asks again (`bytesFor`);
  the map draws a body onto its grid as it lands and keeps it as a buffer (`bodyBuffer`), with the two frames one that goes round comes again between (`bodyLoop`), which needs no context, so whether or not a click has come.
  A file that fails, like a body whose bytes are no body or a sequence's that no library opens, is kept as failed, its path silent under its line, until a deliberate retry:
  the setting switched on again, or the connection coming back (`online`).
  A bank's file the index names that has gone missing, as after a deploy under a page left open, has `loadBank` ask for the index again (`refreshSounds`), once for each index unless the ask brought none, and take the file the new one names;
  a body gone missing has `sound.js` ask for it the same way, and the live map takes the new index for every file it names after it.
  `soundsHeld` answers a game's index as the last ask of it that brought one answered, for what was built by an index to tell whether it still is the game's.
- **The speaker** (`#soundBtn`, under the menu button, in a column of its own, `#soundCol`, which a button of the page's sound joins beneath it) is the setting's second face.
  A press clicks the row's own switch, `#sSound`, so the funnel keeps the setting, marks the row and says `settings-changed` once, as for a click on the row, and `turned` answers it inside the press, waking the context as the switch's change handler does, or cutting the effects.
  `turned` sets the speaker's `aria-pressed` at every change of the setting, the row's among them, as `initSound` does at boot from what the visit kept, and the stylesheet shows its waves or its slash by it.
  It is hidden where the browser has no `AudioContext`, as a card's list says it cannot play there, and in an embed it goes with the page's chrome, an embed playing none of the map's own sounds.
- **The row's line** (`#soundWhy`, static markup under the setting's label, as Edit objects' count is) is written while the setting is on:
  as the dialog opens (`settings-opened`), at every `settings-changed`, at a path's selection, as a file lands or fails and as the clock's switch is said.
  A toast raised from the dialog would lie under its scrim.

## A card's press as the page plays it

[js/chrome/preview.js](../public/js/chrome/preview.js) plays a type card's sound on a press, wired by `initPreview`:
the press's player (`pressPlayer`, below) over `ready`, each voice's body's bytes (`bytesFor`) and its buffer drawn of them (`pressFrames`), its frames copied to the buffer's floats by a plain loop, and what a press plays once what it waits on is in (`pressTold`, through `bytesFor` and `refreshSounds`), with the network a press is heard through made of its reverb's settings as the context's worklet runs the port (`PROCESSOR`), at the SPU's own rate alone, a context of another rate, a browser with no worklets or a worklet that holds no network hearing the press dry, as every press is while the `reverb` setting is off (`network` in `sound.js`, which a browser test renders as a card makes it), the worklets' promise (`worklets`), the most a press waits for its reverb past its own draws, `REVERB_WAIT_MS` in `config.js`, and the time a reverb rings on past a press's voices, the port's `DORMANT`, handed the browser's audio session and whether there is a connection, hearing the list's `sound-preview` and answering it with `preview-state`;
the card's list is the other side of it ([viewer-panels.md](viewer-panels.md)).

- **A press is the request.**
  It plays with the `sound` setting off and in an embed, a press being the visitor's own act where the setting and the embed's silence govern what the map sounds unasked.
  A release plays none.
- **What lets a press go**:
  a press of another sound, a stop, the card or its Sounds closing, the `reverb` setting switched off, which cuts the echo a press left ringing too, a hidden tab and `pagehide`, its voices cut over the cut's fade.
- **The files are the live map's.**
  The list asks for the index and the files of the banks it voices its sounds and their other recordings in (`offerBanks`) through the live map's loaders before it lists, so a press asks for bodies alone;
  a body's bytes come through `bytesFor`, shared with the passes, a press asking again for one that failed as a deliberate retry.
  The worker keeps the sound files a visit fetches while the map is kept on the device ([viewer-boot.md](viewer-boot.md)), so a visit offline plays what was fetched before.
  A press's buffers are its own and go with it, and of a body only its bytes stay for the visit.

## Sound as a browser plays it

[js/ui/audio.js](../public/js/ui/audio.js) is sound as a browser plays it, and knows nothing of the map; what it does with a press imports in bare Node, so `tests/unit/press.test.js` holds it.

### The graph: buses, voices, a send and the limiter

- **`mixer(context, { level })` is the graph, on any context**: the page's own, or an offline one a test or a render makes.
  A master stands at `level`, for which the page hands it `SOUND_GAIN` from `config.js`, under a limiter and the destination, and beneath the master a bus a name (`bus(name)`), made as it is first asked for.
  A bus is a gain, which is its level, over a dry and a wet input: a voice whose tone asks for the reverb goes to the wet one, which joins the dry, and which a bus sends to a reverb (below).
  The two and what the reverb gives are the console's mix as DuckStation's reading of its order has it, below:
  their sum, which carries the gain of the game's main volume the voices carry, the bus's `main`, taken back over that gain, held at full scale and given it again, under the bus's level;
  the pass gives the effects' bus its index's as its voices start and a press the preview's its own.
  The effects' bus is the one a pass asks for.
  Every bus but the preview's (`PREVIEW`) has a duck of its own on its voices, ahead of that sum, a gain that `duck(on, at)` eases with the others to silence and back by a bus level's constant, so a bus's voices stand behind its duck, and its send behind one of its own;
  a bus asked for while they are down starts ducked, and the mixer says whether they are (`ducked`) and how many gains its duck eases (`ducking`).
- **A voice** is a buffer (`buffer`, samples at their own rate, made with no context) in a source at a `playbackRate`, into one gain where its two sides are alike, which its bus hears on both channels, or into a gain a side and a merger where they differ, and where it is handed a `rise`, a curve and the seconds it runs, through a gain ahead of those that follows the curve from the voice's start and stands at its last value from its end, so a cut, which falls on the sides' gains, takes a voice from wherever its rise had brought it.
  A voice handed a `loop`, two frames of its buffer, goes round between them, the source's loop set to the two as seconds of the buffer's own rate, and ends by no body:
  one handed a `rise` whose curve ends at nothing is stopped where the curve ends, and any other sounds until it is released or cut.
  A voice played as one `kept` has one gain more, after its rise's, which `release(key, { curve, seconds }, at)` sets once to follow a curve from a time, the clock's where that is past, stopping the source as the curve ends where it ends at nothing;
  a release reaches no voice not kept and none cut, and a cut after it falls on the sides as before.
  It is played under a key, by which it is cut, or with every other voice of its bus where no key is given.
  `play` answers the voice's handle:
  `stop` cuts that voice alone, where a cut by a key cuts every voice under it, and one that has played out is no more cut, and `ended` settles once its source has stopped, played out or cut.
  A bus counts the voices it started, cut and saw end, each once though its source says twice that it has ended, as Chromium 151's now and then does of one stopped as it plays out, and those sounding uncut, and keeps the last voice it played, its rate, its sides, whether it was sent wet and its body's length in frames and the rate its body was made at, with the bus's level, which is what a spec reads (`voiceCounts`, `playedOn`).
- **A bus's send** (`send(value, key, make, at)`) takes its wet input to a reverb its caller makes of the context (`make`), behind a duck of its own on a bus that has one, eased with the others, so that a press ducking the map holds the map's voices out of its reverb and leaves what the reverb holds ringing.
  What the reverb gives joins the voices' sum at the share, ahead of its hold at full scale and the bus's level, which so stands after the reverb, the reverb hearing the voices as their sides alone have them.
  A reverb stands under a key:
  a send under another lets it go and makes another, a send at none, or with nothing to make one of, lets it go and makes none, and a reverb let go hears no more, its output falls to nothing over a cut's time, it is told the time to stop at through its port, where it has one, and once the cut is over by the context's clock nothing of it is left connected, so a bus holds the reverb it sends to and, for a cut's time, one it let go.
  At none no reverb is ever made, and the bus sounds as it did.
  A send answers whether its reverb runs: once its network says through its port that it does, at once where it has no port, and no where none is made or it is let go first.
  A bus counts the reverbs it has made and holds, with its share (`reverbCounts`).
- **The limiter is a clip at full scale**, a `WaveShaperNode` over the line from -1 to 1: it delays nothing, and under full scale it hands on what it is handed, to a float's rounding.
  A `DynamicsCompressorNode` at its defaults delays everything 264 frames and lifts a quiet signal 3.7 dB, which a level set by ear through one would hold.
- **A cut voice falls to nothing over five milliseconds** (`CUT`) and stops there, and one cut ahead of its start never sounds.
  Cut at the crest of a full-scale tone of 100 Hz, or at the hum's loudest frame, it leaves no step between two frames larger than the signal's own.
- **A bus's level is set at its first and eased to from then on**, by a time constant of ten milliseconds (`EASE`):
  a level halved at that tone's crest leaves no step larger than the tone's own, and stands within a hundredth of the change 50 ms on.
- **A voice starts as its pass runs**, with no lead: the engine does not say a tick's time.

### The page's context

- **The page's context is made at a visit's first click or key**, no browser letting a page sound before one.
  `armAudio`, which `initSound` calls, listens on the window, in the capture phase, for `pointerdown`, `pointerup`, `touchend`, `click` and `keydown`, which between them are a mouse's press, a finger's lift, a pan of the map that ends in no click, and a key.
  While sound is wanted and the context is not running, the first of them that carries the browser's leave to play (`navigator.userActivation.isActive`, where the browser has it) makes the context, once, asked for at 44,100 Hz, adds to it the worklets the page is armed with (`armAudio`'s `worklets`), the reverb's port alone and only while `REVERB_GAIN` is above none, and resumes it (`ready`);
  `worklets` answers whether they are in, an add that failed being made again at the next ask.
  `ready` answers the page's mixer once the context runs, waiting on none of its worklets, or none where the browser plays no sound, so a handler that is to play at once awaits it, having called it ahead of anything else it awaits:
  a context made in a click reads running at once in Chromium alone, Firefox's and WebKit's reading suspended until the resume settles, and one at rest reads suspended just after a resume in all three.
  A finger's touch-down and a press of Escape carry no leave, and a context resumed without it stays pending under a warning in the console.
  The setting's own switch wakes it too, from its change handler, which runs inside the click or the key that flipped it.
  The listeners stand ahead of every dialog's key trap, `initSound` being called before any is wired, so a key pressed in an open dialog wakes the sound as well.
  `audio()` answers the page's mixer only while its context runs, so no pass starts a voice on a context at rest.
- **A hidden tab's context rests.**
  The clock's stop has cut the effects by then, and the player a press, and 20 ms on (`REST`), their fades done, the context is suspended;
  as the tab shows again it is resumed, where sound is still wanted.
  Nothing hides a page in the suite's browser, so the spec stubs `document.hidden` and dispatches `visibilitychange`.

### What of the models the page does not play

- **What the page does not play of what the models hold.**
  The limit of 24 voices on the live map, where every voice sounds in a place of its own.
  The envelope's first frames and its rest:
  a voice whose attack is at its fastest stands at the top from its first frame, where by the SPU's model the hum's rises over its first five frames and then stays a hair under full ([sound.md](sound.md)), and one whose level rests by the top stands at the top from its attack's end, a hair over the model's rest.
  And the mix, which the SPU's published description does not describe, follows DuckStation's reading of the console's order (its SPU's mix of a sample, `src/core/spu.cpp`):
  the voices' sum and what the reverb gives held at sixteen bits and then given the main volume, so that on Exoddus's loudest presses the sum is held before the main volume's 2.1 dB come off it;
  Oddysee's main volume is full, and its sum held so is the sum held after it.
  The master then holds the buses' sum at full scale.

### A press's list and its player

- **A list makes requests** (`pressList`):
  a press of what it holds stops it, any other is a request of its own under an id made over the whole page, handed to a send that says whether a player heard it, and an answer lets go only of the request in hand, handing back what the list kept of it.
  A sound whose request waits on a file is in hand ahead of it (`wait`), in the place of what was in hand and with no stop sent, the request that follows cutting what still sounds as any press taking another's place does;
  its request is then no second press, a wait for it again lets it go, and whoever waited asks nothing once the list holds another.
- **The player takes them one at a time** (`pressPlayer`).
  A request takes the place of whatever was in hand, cutting its voices, and plays once the context runs and its bodies are in, its voices told at once or, where they wait on files, once those are in, and the request answered as one whose body failed where one did not come:
  `ready` is called ahead of any wait, while the gesture that made the request still stands, and the request goes on after its bodies' wait only while it is still the one in hand, so the latest press wins and one stopped or superseded while its body was coming plays nothing.
  What it plays is worked out a slice of the clock at a time, its schedule a blank at a step and each voice's life once, which its draw is handed, a turn (`turn`, a macrotask) waited once the steps since the last have run `SLICE` milliseconds of `clock` and the work given up once the request is no longer the one in hand (`pressTold` at the player's pace);
  and its voices are drawn the same way, a turn waited ahead of a draw once the draws since the last have run a slice, each once its bytes are in, and none once the request is no longer the one in hand, so a press holds the page no longer than a slice and its longest voice's draw and a stop or a close lands between two, and a press of a hundred voices sounds without a turn each first.
  At a CPU slowed six times on a phone's emulation, Oddysee's hubs' tune in Paramonia, 120 voices, holds the page in no task of 50 ms or more and first sounds 1,118 to 1,134 ms after its press, its schedule worked out whole having held it 343 to 365 ms in one task and sounded 1,304 to 1,390 ms after;
  the bell hammer in Monsaic Lines, three voices, holds it 100 to 142 ms, its longest voice's draw;
  and at a desktop's own speed the tune first sounds 186 to 195 ms after its press.
  Its voices play on the preview bus at the level it is handed, each pinned to the context's clock a lead past the time read as its draws are done (`LEAD`, 25 ms, past an audio callback of a slow device and the loop that starts them, so that no callback falls among their starts), and as many of its body's frames after that as its start gives, the mixer's duck holding the other buses down from a press's first sound until no request is in hand, so one press taking another's place leaves the map's effects silent, and the browser's audio session stands at `playback` from the first request taken until none is left, so that a phone's silent switch leaves a press heard as it leaves a video's;
  a session that refuses to be set is let be.
  A request carries the game's index and the bank's file whichever press made it, a card's Sounds, a fold of the library or a row of search's Sounds group, so each is heard through the reverb of the level it is voiced in.
  A request asks for the page's worklets as it starts, ahead of the wait for its files, and where one of its voices is sent to the reverb its reverb is sent on the preview bus once they are in, ahead of the bodies' wait and the draws, so that its network runs by the time the voices start:
  they wait for the network's word that it runs, past their draws no longer than the bound the player is handed, a voice's start counting from when they start, and a press still waiting then plays dry and lets its reverb go, as one does whose worklets failed to come, which the next press asks for again.
  A reverb stands under the key of its game and bank, so a request of another bank's lets the last go over a cut, and a press that plays out leaves its tail ringing, as a key-off leaves the console's, into a press of the same bank's, the session standing at `playback` until the tail has rung out, the network's own time past its input, so that a phone's silent switch leaves the echo heard as it leaves the press.
  A press that sends the reverb no voice, as a UXB's tick sends none in Oddysee's Stock Yards, asks for none and waits for none:
  it leaves a reverb that stands under its own key to ring, the session held a tail's time past it as past a press that sends one, and lets any other go.
  A stop, a list's stop with nothing in hand, which a card closing, its Sounds folding or the library closing sends once a press has played out, and `hush` for a hidden tab let it go and cut its reverb's tail, nothing sounding once let go;
  a fold of the library closing and search's results dropping a press's row let go of a press only while it is in hand, so a tail it left rings out past them.
- **The list is answered** `playing`, `ended`, or `failed` with why:
  `mute` where the context refuses to run, `offline` where a body failed with no connection, `unloaded` where it failed with one or the request's sound could not be told, and `undrawable` where a voice could not be drawn, which a press again cannot help.
- Over every interleaving of up to six of two presses, the second of two voices told late or not at all, a stop, a hidden tab, a context waking or refusing, bodies landing, failing or landing undrawable, the turns between draws, voices fading or playing out and a tail ringing out, some 86,000 sequences, the test holds after each step one request sounding at a time and only the one in hand, no voice drawn for a request let go nor two in a turn, the duck down from its first sound until none is in hand and never lifted by a press taking another's place, a press sounding through its own reverb, which a stop, a close once it has played out and a hidden tab cut and its playing out leaves ringing, the session at `playback` exactly while one is in hand or the tail it left rings, never set again while a request stays in hand, and the list holding what the player holds, each request answered over once.
