# 111. Every sound on demand

**Status:** shipped 2026-12-09 · every sound both games' code reaches but the levels' ambiences plays at a press as the console plays it, from its maker's card, a library a game and search, or is listed as on no level's sounds · **Effort:** large, in seven milestones one after another · **Where:** a disc machine for the reads, runs and emits of M2 to M7, with the checkout of the console's captures for M3, then the viewer;
M1 the viewer alone

**Filed:** 2026-11-28, from an inventory of 2026-11-28 of every sound both games' code can make, read off the base discs through the tree's readers and census with the pinned decomp for who makes each call, and a read of the type card for a section that plays them.

## What and why

Every sound of both games, playable on demand: on the card of the type that makes it, in a library a game that holds Abe's sounds and those no placed type makes, and from search.
The live map ([109](item-109-sound-effects.md)) sounds what the objects it runs sound with nobody playing, and most of what the games can sound waits on Abe:
144 of the 208 sounds Oddysee's code reaches, and 180 of Exoddus's 262.
A press plays any of them as the console plays it, the game's own call at its volume and pitch, in a level where its maker stands.
What the port cannot play as the console does, the emit refuses with its reason, so nothing plays that a later milestone would have to put right.
The live map gains no sound from any of it:
its next sounds, the level's music ([22](item-022-level-path-music.md)) and the releases' sound are planned at this item's checkpoint, on the voice, the sequencer, the reverb and the files it builds.

## Findings

Read off the three base discs through the tree's readers and models (`sound.py`, `sounds.py`, `voice.py`, `spu.py`) and the committed census of the calls (`tools/data/sound_calls_{ao,ae}.json`), who makes each call and when off the pinned decomp, which is the PC build's, and where each type stands off the shipped data.
Each finding stands as it was read, ahead of the milestone it bears on.

The inventory, before any of the work, the class tables and the sequences counted by readers made for the count, ahead of the tree's:

- **Where a sound comes from.**
  A row of a table:
  the main table, which the live map's effects are rows of, or a class's own, eight in Oddysee (Abe's and the Mudokons' movement and their voices, one array in the decomp, the Slig's moves, the Slig's speech, the Slog's, the Scrab's, the Paramite's and the Elum's) and ten in Exoddus, of which the decomp pads five past the lengths the discs hold, by 26 rows in all.
  A sequence an object plays, a `Seq ` chunk of its level's BSQ keyed on the level's bank.
  And one note keyed with no row, the hum each game plays at a change of level, but into the credits, and at a change through a movie, through the `MONK` bank.
  Oddysee's code reaches 208 of its 256: 185 rows, 22 sequences and the hum.
  Exoddus's reaches 231 of its 283 rows and 31 of its 33 sequences, 9 of those the levels' ambiences, which are the music's, beside its hum.
- **Who makes them with nobody playing.**
  Of Oddysee's 208 the map sounds 5;
  objects whose brain or cycle it runs make 40 more, and objects it draws still or runs without the part that sounds 16;
  144 wait on Abe, a switch he throws or a creature reacting to him;
  and 3 are the menus' and the hum.
  Of Exoddus's 262 the map sounds 4, the objects it runs make 54 and those it draws with no cycle 7;
  5 are the neighbours' loops [109](item-109-sound-effects.md) keeps off the map and 9 the ambiences;
  180 wait on Abe;
  and 3 are the menus' alone.
- **What they key.**
  In the banks where their makers stand, the sounds the cards play key 211 distinct bodies of Oddysee's, 779,056 bytes, and 207 of Exoddus's, 740,848, the bodies the site ships (`public/sounds/ao`, `public/sounds/ae`):
  of a bank's sample bytes on the base discs, 61 to 85% in Oddysee's gameplay levels and 38 to 57% in its enders, 57 to 89% in Exoddus's levels and enders, 19 and 73% of the menus' banks, and no level's bank whole.
  Every spoken line is one body wherever it is keyed.
  Other sounds differ from bank to bank, most of them one recording cut or encoded again and some another recording altogether:
  Rupture Farms' own footsteps, doors and levers, the Paramonian Temple's doves and sleeping Slog.
  One body a sound, from the banks most of its makers' banks share, would have been 173 and 191 bodies, 609,664 and 579,216 bytes, by the inventory's count.
  Before the work the site served ten bodies, 28,256 bytes, for the nine sounds the map plays.
- **What the port lacked.**
  Of Oddysee's 208, 70 have a tone whose envelope moves before a key-off, 11 hold a body that goes round until their object keys it off, 6 roll their pitch over a span of 256 or more and 22 are sequences, which no module of the tree read or played.
  Of Exoddus's, 16 hold their voice, 12 roll wide and 31 are sequences; its envelopes were uncounted.
  Every tone the two sidecars carried had the fastest attack and a sustain held at full.
  The census read a class player's call by the table it indexes and not by its row, and no call of a sequence player.
- **Where the console is not the decomp.**
  Oddysee's high and low whistles are sequences, the decomp's two rows for them empty on its disc;
  its pause screen sounds three effects where the decomp's sounds seven;
  and its level-change hum is a note the decomp's map code does not key.
  Other words are sequences with their rows empty, Oddysee's Oops and Exoddus's Oops, Stop it and All ya.
  The Slogs' panting and their two neighbour loops, which Exoddus's code calls, are in no level's sequences on its discs, so the console is silent there.
- **The card.**
  `panels/typecard.js` is a modal dialog the screen list, the edit panel and the Fields picker open, and `panels/` imports nothing of `engine/` or `chrome/`.
  No fold of the page kept its state across visits, and a key of `SETTINGS_DEFAULTS` has to be a Settings row.
  The dialogs' key trap tabbed `button, input, a[href]`, passing a `summary` over.
  A context made inside a click reads as running at once in the suite's browser alone; the two other browsers measured read it so only once its resume resolves.

Ahead of the voice whole and of the library (M3 and M4), the browser's figures measured in the suite's pinned Chromium, 151, at 44,100 Hz, over the voices of the sounds that swell, ring out, are held or roll their pitch wide, each at every pitch it is keyed at, 1,674 voices:

- **The moving bombs' hum on the discs.**
  Both games' moving bombs hum at 55 while they wait and at 80 as they move, wherever Abe is:
  their code tests no distance (D1.OVL 0x800b2268, BB.OVL 0x800acce4), where the decomp's PC build keys the hum only with Abe within 700 and at 12 further off.
- **The re-keyed hums.**
  The orb, the claw and the moving bomb stop their hum and key it again, the orb, and Exoddus's claw, which the game builds as an orb, on every tick its idle loop shows frame 2, 6 or 10 (read on the disc), four keyings on consecutive ticks in a burst every 16 ticks, Oddysee's claw every 20 frames and the bomb on its frames 0 and 7.
  One keying left alone rings out in 2.43 s, longer than the game lets one sound; as the game ends one, it sounds 0.43 to 0.67 s and releases in 0.2 s.
- **Held and ringing tones.**
  A held tone releases by its own words from 0.09 s, the gas, to 8.08 s, the fires, after its key-off;
  a ringing one ends by its envelope from 0.4 s, the falling item's landing, to 21.8 s, the bell hammer in Monsaic Lines.
  The console holds a waterfall's sound from its key-on at four drops until its drops have gone after its record's `water_duration`, 144 frames (4.8 s) in the Mines and 236 (7.9 s) in the Brewery where the field alone gives 3 and 6 s, read off its update and its constructor on the disc (MI.OVL 0x800d9440, 0x800d8ad4), which keeps a record's drops unclamped where the decomp's PC build clamps them to 128;
  and a drill's stroke, down and back along its way in whole frames each way, the console reading a speed of 250 as 0.2 a tick (MI.OVL 0x800a6ba4), runs from 14 frames to 2,502, a median of 56 over the 157 drills on the paths the game plays.
- **The grid's floor.**
  The map's grid of four frames to a sample lies 30.2 dB under the model at worst over those voices (Exoddus's first gas at 789), 40.6 at the fifth percentile and 46.6 at the median, where the hint fly's hum gives 53.8;
  grids of eight and sixteen give 40.9 and 45.9 at worst, at two and four times the memory.
  A gain set at each step of a voice's envelope adds a median 0.002 dB to that error, so the error is the grid's own.
  Drawn at its own pitch, each voice is the model's frames exactly;
  the longest, the bell hammer's in Monsaic Lines, is 960,066 frames (21.8 s) and 3.84 MB as floats, drawn in 18 ms in Node on an Apple M4 Pro;
  a context standing at 48,000 Hz reads either along a line, a median 45.7 dB over 65 voices drawn at their own pitch and 46.7 on the grid.
- **The steady laps.**
  A body that goes round decodes alike, lap after lap, from a still filter from its first steady lap, and four of the nine bodies that go round under the cards' sounds decode their first lap apart from the rest:
  the orb's hum with the portal's, the bell hammer's, the drill's and the mine car's.
  A grid that holds a loop goes round from its first steady lap, which adds at most 1.1 dB to the grid's floor over three laps where going round from the first loses up to 25 dB;
  drawn at its own pitch, a loop is the model's at every pitch over three laps, 21 of 21.
- **The wide roll** lands from its low end less its span up to its high end, so Oddysee's eating is pitched as low as 5 semitones under its note, 3 under the low end of its row's range.
- **Oddysee's Abe and the objects no record places.**
  The census files 26 of Oddysee's main-table calls under Abe's start and 72 under fifteen objects the map places nowhere, 33 of them the pause menu's at the pause screen's numbers;
  all but the pause menu's, the Elum's, which M5 brought, and the death's fade, which only the menu's overlay links, are sounds of play.
  - Most of Abe's deaths are a knock that sounds his own cry, a row of his class table, beside the main table's calls.
  - Touching a hand stone or a movie stone, Abe keys the swell at a pitch of -300 under a tone centred five octaves above its row's note, so the console reads the pitch 38 halves before its table, in every bank that keys it;
    a bell song stone sounds the plain transition alone.
  - The gas he chokes on, which the Board Room's gas clock lets out, is keyed in that level's bank alone, the one level that places one.
  - The bullets' ricochets and misses, which the decomp's PC build makes through five calls, are one call on the disc, of either take at either volume.
  - A ring Mudokon gives Abe the power only where its `action` is 1, the one Paramonia places pulling a lever instead (`Mudokon.cpp`'s ring Mudokon), and once Paramonia and Scrabania are done his update hands him the Shrykull as he comes into Monsaic Lines with no portal (`Abe.cpp`), its code linked into `L2.OVL`, which that level's paths 3, 5 and 6 load.
  - A bell rung strikes as many times as its ring sets its count, the low bell once, the middle twice and the high three times (`L1.OVL` stores the count at 0x800a57bc to 0x800a5828), four frames apart, its update at 0x800a53e0 counting it down at 0x800a542c before each strike and working the strike's volume and pitch out of it:
    the middle bell strikes at 90 and 0 and then at 45 and 128, the high at 90 and 0, 60 and 128 and 30 and 256.
- **Exoddus's Abe and the objects no record places.**
  The census files 27 of Exoddus's main-table calls under Abe's start and 93 under fifteen objects the map places nowhere, 49 of them the pause menu's at the pause screen's numbers;
  all but the pause menu's, the rolling rock's, which no shipped level places, the main menu's transition and the particle burst's call by the camera, whose volume the census gives as arithmetic of what its piece holds, are sounds of play.
  - Its hand stone's swell reads 38 halves before the pitch table in every bank that keys it, as Oddysee's does.
  - The brew machines of the Mines and of Necrum hold no brew, and stand on paths that load no code of the fart a brew gives, under banks that key none of the brewing;
    the meters' countdown is loaded in the Mines alone.
  - The power rings are given by the slap locks that give invisibility and by the Mudokons whose state gives healing rings, 3 or 4 (`Mudokon.cpp`), the Brewery's four, and a sleeper's Zs pop over a Slig that starts asleep, a Slog or a Fleech asleep, a Fleech that hangs or goes to sleep (`Fleech.cpp`), every crawling Slig, each of which the levels place asleep, and every Z spawner;
    the overlays of 85 paths link the rings' code and of 108 the Zs', where they stand on 15 and on 34, so the code a path loads bounds where a maker stands and does not decide it.
  - The Shrykull turning back is two moments:
    as the state begins, a roar of either effect at -512, and thirteen frames later, at frame 20 of its loop, the pair at -2000 and 0 (`B3.OVL` 0x800c0b34 to 0x800c0bdc), the state beginning wherever the loop stands, so that only one begun before frame 7 roars.
  - A bullet's hit at half scale and either take of its ricochet are called on ways the census cannot tell the dice of, where the fit holds only the rolls a call makes among its own arguments.

Ahead of Abe, the Mudokons and every creature (M5):

- **Oddysee's Abe's class sounds.**
  His moves are his movement routine's words and his speech his game speak's, each a row of its class table or a roll among a few, at the volume and pitch his motion hands it;
  turning, leaping from a run and climbing up a ledge are the main table's `AbeGenericMovement`, which the movement routine plays for those words.
  - His laugh is `voice/8` but in Rupture Farms Return and the Board Room, where the game speak routine plays `voice/11` for the hero (`Abe.cpp`'s `Mudokon_SFX`), as the model's run has it.
  - A falling rock's crush, a beast's mauling and a hop into a bell knock him back, and the knock cries his ouch at a pitch rolled between -127 and 127 on ways the census cannot tell the dice of;
    a press rolls that pitch alone, so each moment is stated with the knock his movement table plays, `move/2` in Rupture Farms' three levels and `move/9` elsewhere, in the levels where what knocks him stands;
    a swarm's sting while he lives cries at a pitch rolled from 200 times the whole part of the health he has lost over 0.15 to 200 more, and the sting that kills him cries at 1000, beside the death noise of his movement table.
  - A rock sack or a meat sack hit sounds the death noise of Abe's movement table at its row's pitch beside the sack's hit, and the honey sack landing the soft thud at -1000 beside its own;
    no sack's code makes a sound as it lands.
  - The main menu speaks through Abe's game speak:
    “Hello” as the game opens, “Follow me” as a game begins, “Okay” as one of its pages opens, and on its game speak page each word as its button is pressed and “Goodbye” as the page is left (`MainMenu.cpp`'s `Menu::GameSpeak_Update`), calls the census gives no owner since the menu's overlay alone links them, all in the menu's bank, `OPTSNDFX`, which the menu and the credits load.
  - His laugh after his fart and his anger after a knock are the word his update says off his say field, 15 and 27 frames on, and his “Oops” as a Mudokon dies and at an electric wall, his whistles and his chant are sequences, which M6 brought.
- **Oddysee's Mudokons' class sounds.**
  A Mudokon that listens to Abe speaks at its record's `voice_pitch` (`Mudokon.cpp`'s `Brain_ListeningToAbe`), and a ring, lift or sling Mudokon at 300 in its song, its password and its answers, a ring or lift Mudokon's own voice pitch staying 0, its records holding none.
  - The listening Mudokon answers Abe's “Hello” with its own, his “Follow me” and his “Wait” with “Okay”, or with a refusal where a wall stands in its way or it stands between two screens, his fart with its second laugh, his laugh with a fart, his anger with a shrug, and, idle, his “Wait” with its angry word;
    the laugh of the brain's twelfth state is reached by nothing.
  - A ring Mudokon greets Abe unless it gives its ring without a password, then asks for the password where its `give_password` is set and else sings its code, as the lift Mudokon does once it has walked in;
    no placed record's code holds a laugh, so the laugh a song can hold is never sung.
  - Every one of Oddysee's four sling Mudokons whistles its code, `dont_whistle_password` being 0 on all of them, so the brain that asks for the password, which the decomp's own note expects no level to use, is never entered, and none of its calls is made.
  - The movement routine plays a knock as `move/2` in Rupture Farms, its Return and the Board Room and `move/9` elsewhere, by the model's run, and a Mudokon's own motion adds a thud at 80 and -200 in those three levels alone as it lands knocked back or dead.
  - A Mudokon hurt but alive cries its ouch or its struggle as a roll falls under 64 or not, at a pitch twice a byte less 256, both of which the census reads, so each branch can be stated with the 256 pitches its byte gives;
    its deaths by an electric wall, a falling rock, a Scrab and a swarm, each made beside an object, voice rows its card plays in other moments.
- **Oddysee's Sligs' class sounds.**
  A Slig speaks at a pitch its constructor makes, 45 times a byte's remainder by five less 90 (`Slig.cpp`), so a pick of the five in the byte's order states it as the console rolls it.
  - Its game speak is what its player keys once Abe takes it over (`Slig.cpp`'s `GetNextMotionIncGameSpeak`), and taken over it cries “Help” and then says “Hi” or laughs as a byte falls;
    falling to its death it cries “Help” once and then three more times, fading.
  - Its steps, turns, rising and snores are its own movement table's, played at two sides, and its skid, landing and knocks Abe's, a knock by the level's row as a Mudokon's is, with a thud at 80 and -200 when it is smashed down and, in Rupture Farms and its Return alone, when it is knocked back.
  - The security door speaks in a Slig's voice, “Hi” at -200 and its password's words at -100 (`SecurityDoor.cpp`), and the placed doors' codes, 7557 and 575, hold only the two words the decomp calls `eBullshit` and `eBullshit2`, which the cards call its scoffs.
- **Oddysee's Slogs', Scrabs' and Paramites' class sounds.**
  The Slog's and the Paramite's routines are handed a word alone and play it at two sides at their rows' own numbers, every Paramite word at -520, the Slog's dying yelp at a pitch the routine rolls from -127 to 127 and its running step a roll among four rows;
  a Slog barks as it runs on a roll of its own generator (`Slog.cpp`'s `Slog_NextRandom`), not the engine's dice the census follows.
  A Scrab's steps hand its player a volume rolled from 40 to 50 for both of its sides, which a call states as two sides that are one roll;
  its howl rolls its pitch from -1600 to -900, and its fight with another of its kind from -600 to 200.
  A Scrab's attack on Abe sounds his own ouch beside the kill in each of the three motions that make it (`Scrab.cpp`'s run, its stop and its lunge), as a Paramite's does, and a Slog lowering its head growls at its row's own pitch, a call that takes no dice.
- **Oddysee's Elum's class sounds.**
  The census files the Elum's calls under its own word, `elum`, the object the Elum's start makes, so its sounds stand by the starts' records, in Paramonia and Scrabania.
  - Its routine plays its own table, a walking or running step a roll among three rows at a pitch below its row's, and Abe's movement table for its turn, its skid and its knocks, a knock the level's row, `move/9` wherever an Elum stands;
    the Elum answers Abe's speech with two rows of Abe's own table, a howl and a grunt (`Elum.cpp`'s `Motion_14_Speak` to `Motion_16_Speak`).
  - Abe climbs onto it over five frames of his motion, a reach, a heave, the smack with the main table's mounting sound, the Elum taking his weight and his settling, and off it over four (`Abe.cpp`'s `Motion_136_ElumMountEnd` and `Motion_137_ElumUnmountBegin`).
  - Abe's hops and leaps into a bell are his running or hopping into the wall where an Elum's start stands, which rings its bell and knocks him back with the cry whose dice the census cannot tell (`Abe.cpp`'s `Motion_30_HopMid` and `Motion_33_RunJumpMid`).
- **Exoddus's Abe's and main menu's class sounds.**
  Exoddus's Abe greets by his mood (`Abe.cpp`'s `DoGameSpeak`), his neutral “Hello” only while the Mudokons he has saved and those lost are even, a happy “Hi” where the saved outnumber the lost and a sad one where the lost do (`Abe.cpp:1397` to `1411`), each stated, and his “Oops” and his “Stop it” are sequences of the table of sequences, not rows, which M6 brought;
  his call to everyone is a row.
  - Most of his deaths knock him back with the cry whose dice the census cannot tell, as Oddysee's do, a roll the call makes among its own arguments, so a crush and a mauling are stated with the knock each level gives;
    a Greeter's zap kills him with his ouch and a death noise and no knock, and an electric wall makes him say “Oops”.
  - Exoddus's knock is `move/2` in the Mines, Bonewerkz, the FeeCo Depot, the Barracks and the Brewery and `move/9` elsewhere.
  - The heave of his hoist, which his push against a wall makes too, keys a row no bank of Exoddus holds.
  - The main menu's game speak pages play Abe's, a Slig's and a Glukkon's words at their rows' own numbers, Abe's “Stop it” among them a sequence.
  - The evil fart drifts at pitches worked out of its own numbers and at a pitch rolled on dice the census cannot tell; a bullet's ricochet, a roll the call makes among its own arguments, is stated.
  - A bone bag, a meat sack or a rock sack hit sounds the death noise of Abe's table, as Oddysee's sacks do.
- **Exoddus's Mudokons' class sounds.**
  An Exoddus Mudokon speaks through a routine of its own (`Mudokon.cpp`'s `Sound`), on its own screen at its row's volume and its record's `voice_pitch`, off the screen at 80, and, sick, at the pitch's negative or with a retch at a pitch of a roll from -5 to 0 times 100 less its voice pitch.
  Its greeting and its refusal go by its mood (`Brain_ListeningToAbe`'s first and nineteenth states), and its mood changes as it is played, a slap angering it, so its record's emotion does not bound which it says;
  most of its other answers come from a table of responses its brain looks up, eight moods of seventeen answers, which the census reads through the pointer the Mudokon keeps into it.
  A tortured Mudokon cries at a pitch rolled from the one its constructor rolls between 800 and 1000 to 100 above it (`TorturedMudokon.cpp`).
- **Exoddus's Sligs' class sounds.**
  An Exoddus Slig and a flying Slig speak at a pitch their constructors make as Oddysee's Slig's is, 45 times a byte's remainder by five less 90 (`Slig.cpp`, `FlyingSlig.cpp`);
  a crawling Slig's own pitch is set only as it is loaded from a save, so it speaks at 0 as it is built.
  - Every line a Slig speaks by its next motion, possessed or not, its patrol's “Freeze” as it spots Abe among them, comes through a call whose word the census reads out of a table in its overlay, its twelve bytes at motions 20 to 31 alike in every overlay that links the call, read off the discs, by which the cards state each line;
    taken over it cries “Help” and then says “Hi” or laughs as a byte falls, as Oddysee's does.
  - A flying Slig's cries of pain take their word from the frame count's parity and a Greeter that speaks on its own picks its word from the frame count, each word an entry of its own, as the Greeter's named words, “Hi”, “What” and its laugh, are, at 100 and 700;
    a flying Slig's engine takes a word that is a byte's remainder by three over nine, each of its three whirs one time in three, where the decomp has the third unused.
  - Exoddus's security doors' codes hold all three of their Slig's password words, two scoffs and a laugh (`SecurityDoor.cpp`).
- **Exoddus's Slogs', Scrabs' and Paramites' class sounds.**
  Exoddus's Slog, Scrab and Paramite routines are as Oddysee's, but the Paramite's is handed a pitch, which its every call hands at 0, and plays every word at -520 still;
  a Slog jumping up at Abe yips and bites, and lowering its head growls on a roll the census reads, which states it.
  The Paramite's call to the others, its `AllYa`, is a sequence, which M6 brought, and a Scrab's steps, whose volume is rolled for both sides, are stated as one roll for both, as Oddysee's are.
- **Exoddus's Fleeches' and Glukkons' class sounds.**
  A Fleech's routine is handed a word alone and plays it at two sides, its crawl handing its player a volume rolled for both of its sides, which a class's call states as two sides that are one roll.
  A Glukkon's step rises in pitch with the count of its steps (`Glukkon.cpp`'s `PlaySound`), 127 a step up to twelve and then round the last four, so its card plays a first step;
  its own game speak reads its word off a field it sets from the word its brain or Abe's buttons hand it (`Glukkon::Speak_444640`), not out of a table, and its groan as it dies is the speech table's row the decomp calls unused, which no level's sounds hold.
  A Glukkon switch speaks at 127 and -200 and grunts its main table's `GlukkonSwitchBleh` as it laughs (`GlukkonSwitch.cpp`).

From the sequenced sounds (M6) on:

- **The words below the pitch table.**
  A pitch read off either end of the pitch table is the half-word the executable holds there, and some of those words the library writes as the game runs:
  by the stores its code makes by name, seven places within 14 under Oddysee's table, at 0x800a1db4, and three of the four over it, and nine within 66 under Exoddus's, at 0x8009f038, and the four over it.
  The places the cards' sounds read lie in words nothing writes:
  Oddysee's -131, -99, -83 and -51 in the library's presets of the reverb, -38 and -35 in its template of a voice's words, which its set-up copies to the SPU, and -3 in the high half of a word it sets to none or one, always none;
  Exoddus's -38 and -35 in the template too, -51 in a high half nothing writes, and -131, -99, -83 and -3 in words nothing reaches by name.
- **Voices too slow to hear.**
  Oddysee's explosion keys three of its 48 voices at a pitch of none, their notes reading a word of none below the table, and one at a pitch of 2, which steps its body at 2/4096 of its rate and sounds it to its end some ten minutes on at about a hundredth of full gain;
  Exoddus's keys two of its 48 at none, and its hand stone's swell one voice at a pitch of 5.
- **The neighbours' loops.**
  The routine that starts a loop for a screen beside the camera's plays it at a side toward the screen and one away from it, both toward it for a screen above or below, and Exoddus plays its Sligs' patrol tune there at 45 where its decomp gives every loop 55 (`ScopedSeq::ctor_4CB210`, `40 * leftVol + 15`).
- **The bombs' blast.**
  Each game's bomb takes the table's two explosions in turn, `SLIGBOM2` and then `SLIGBOMB`, by a counter it keeps from none and steps ahead of each call (0x8001f3cc in Oddysee's executable, 0x80025434 in Exoddus's), the two the same bytes in every BSQ that holds them.
- **Moments where they are made.**
  Exoddus's Abe says his queued “Oops” some 22 to 30 frames after a Mudokon dies, apart from the one his routine of damage plays at once at an electric wall;
  Exoddus's bird portal plays its tune as a portal of the Shrykull's kind hands Abe the Shrykull (`BirdPortal::vGiveShryukull_499680`) and no other portal plays it;
  and the tune the cards listed as Abe saving the others is the one his turn of a work wheel plays on the one path of the Mines that loads it.
- **Calls no object owns.**
  Oddysee's bell song stones whistle and fart in their song from code the census owns to no object (`BellSong.cpp`), and Exoddus's main menu chants on its game speak page from its overlay alone (`MainMenu.cpp`), each given its type by the fit's table of such calls.
- **Oddysee's calls no object owns, and those of objects no card stands for.**
  Of its census's 692 rows, no object owns 50, in 27 routines, and 40 are of objects no type's card stood for, read off the disc by what calls each routine, names its address or builds it, and off the decomp.
  - The menu's pages, each of which another sets as its update, move its cursor and have Abe say “Okay” as its other pages do (`MainMenu.cpp`);
  - the Slig's shot and the Slog's bite are frames of their animations, which the table their animation calls names (`Animation.cpp`), and the spent shell the shot drops hits the floor at 19 times three less the hits before, at 19 at the least (`BulletShell.cpp`);
  - a hanging honey sack lets a drip fall every 90 frames, whose sound is the drip's (`HoneySack.cpp`, `HoneyDrip.cpp`), linked in every overlay that builds a honey sack;
  - a chiming stone's song chimes low for a 1 of its code, in the middle for a 2 and high for a 3, and nothing for any other digit (EXE 0x80059660), where the decomp chimes high for any other;
  - the camera swapper whooshes as it boxes the screen out, the change a door whose `wipe_effect` is 5 gives, as 46 do (`CameraSwapper.cpp`);
  - the map lights the creatures in view purple and sounds the possession's effect at 40 and 2400 at a change of screen through a movie, a door's or a way off a path's whose wipe is 0 or 8, an express well's or a bird portal's (`Map.cpp`'s `RemoveObjectsWithPurpleLight`);
  - and the hum is the disc's map code's at a change of level.
  - Four routines no code reaches, their address named nowhere:
    copies of `LiftPoint::StayOnFloor` and of `Elum::ToKnockback`, whose calls the lift's update and the Elum's routines make inline, the UXB's tick in view, linked ahead of its constructor, and a player of a sequence by its place.
  - The rest are the background music's start, its start again as the camera swapper goes and its stop, the music controller's sequences, their stops and the changes of their volumes, and the stop a loop from the next screen keys as its object goes (`ScopedSeq.cpp`).
  - Of the 40, 39 are the pause menu's, its pausing and the game going on at 40 and 2400, its cursor at 45 and 400 and a page opening at 90, eleven calls each, and the music's stops, start and volumes beneath them;
    the other is the menu's fade, the census's `death fade out`, the type the menu's transition stores, as the death's fade does, which sounds as Abe's “Okay” opens another page (`MainMenu.cpp`).
- **Exoddus's calls no object owns, and those of objects no card stands for.**
  Of its census's 776 rows, no object owns 26, in 20 routines, and 76 are of objects no type's card stood for, read as Oddysee's were.
  - The menu's pages, each named in its table of pages, move its cursor as its other pages do, and its page of a memory card's saves turns down at 120 and 2400 a save whose name the executable does not take for the game's (`ST.OVL` 0x800a84dc, the check at 0x80054d64), a page the decomp's PC build, which loads from files, does not make;
  - the Slig's shot and the Slog's bite are frames of their animations, and the spent shell the shot drops (`BulletShell.cpp`) hits the floor at 19 times three less the hits before, at 19 at the least, as Oddysee's does;
  - the camera swapper boxes the screen out for a door whose `wipe_effect` is 5, as 278 are, or a teleporter whose `camera_swap_effect` is 5, as 46 are;
  - the map's purple light is as Oddysee's, and both calls of the hum are the disc's map code's.
  - Six routines no code reaches, which the census marks `unreached`:
    copies of `MovingBomb::BlowUp`, `FlyingSlig::ToSpottedEnemy`, `Door::PlaySound` and `UXB::PlaySFX`, whose calls their objects make inline, the background music's stop and a player of a sequence by its place.
  - The rest are the background music's start, its start again as the camera swapper goes and the stop a loop from the next screen keys as its object goes.
  - Of the 76,
    - 50 are the pause menu's, its pausing and the game going on at 40 and 2400, the path starting over at 40 and 3400, its cursor at 45 and 400, a page opening at 90 and a save turned down at 120 and 2400 on its page of a memory card's saves, as the main menu's, and the music's stop beneath them;
    - 12 the music controller's sequences, their stops and the changes of their volumes;
    - 11 the rolling rock's, which no level places;
    - one the burst of debris an explosion, a falling rock, a foot switch stepped on, a mine car, a flying Slig, a Greeter or a Glukkon throws up, whose pieces bounce (`ParticleBurst.cpp`);
    - one the menu's fade, `main menu transistion` in the decomp's words, which sounds as the menu changes its screen, as Oddysee's does (`MainMenuTransition.cpp`);
    - and one the door flames', which burn and hold their fire at 40 while their switch is on, the first of them alone keying it (`DoorFlame.cpp`), and of which Necrum, Mudomo Vault and Mudanchee Vault place 60, none of whose banks keys a tone of the fire's row.
- **The pit falls.**
  A Slig falling into a pit, in either game, and a crawling Slig in Exoddus cry “Help” each fifteen frames of a fall of sixty at twice the frames left, the volume the census gives as arithmetic of the object's timer and the frame counter, and play the gun's note six frames short of the bottom (Oddysee's `Slig.cpp:4677`, Exoddus's `Slig.cpp:2767` and `CrawlingSlig.cpp:1324`).
- **A sequence cut short.**
  Run on Oddysee's executable, a track whose bytes end before its end ran 20,000,000 instructions with no return, the library reading on past the body and looping for good, which the model and the port refuse.

## The work, in milestones

The sketch, as the work began: its sizes and counts are its estimates, and what each milestone came to stands under Shipped.

Held across them all:

- **Nothing plays that the port does not play as the console does.**
  What no entry may ask for, as Exoddus's tones read signed past 127, the emit refuses outright, failing, each refusal a function with its test;
  and an index records a refusal again, with its reason, from the first milestone whose emit refuses a sound it carries.
- **A press plays the call**:
  the game's own, as the census reads it off the discs, at the camera's own screen and full scale, both sides at the call's volume and its pitch;
  a number the call computes taken from a run of its routine, a record's own field from the record the card is opened from or a stated default a placed record holds, and a roll rolled again at every press.
  A button is one moment of the game, the call or the calls one routine makes together, so a soft landing's two rows are one.
  It sounds in a bank among its type's own, the level in view's where the type stands there, else the level's where most of the type stand, which the card names;
  where the game is silent the card says so.
- **A press is the visitor's own request**: it plays with the Sound effects setting off and in an embed.
  On a release it plays nothing, the voices of several releases differing ([100](item-100-regional-releases.md)).
- **The live map gains no sound.**
  What it plays stays as [109](item-109-sound-effects.md) leaves it, held by its tests;
  from M2 it fetches a bank's file only where a sound its path's records state is in it, and of the bodies, the bulk of what it fetches, only those its records state, while the index and a bank's file grow with the cards' data, at M2's close an index of 2,320 bytes gzipped in Oddysee and 2,796 in Exoddus where the sidecar was 994 and 899, and a bank's file of 674 to 1,493;
  and its effects fall silent while a press sounds.
- **The milestones run one after another**, each ending where a visitor sees it, its facts read off the discs before its code.
  What only the ear can settle is decided by judgement and built adjustable, and heard against the game, at permalinks to start the game at the same place (`tools/visit.py --launch`).

**M0. Close out, hear and record**:
the two slices of [109](item-109-sound-effects.md) closed out;
the hum and the ticks heard at the permalinks of that item's records beside the game started at each;
and this item filed, with [109](item-109-sound-effects.md) and [22](item-022-level-path-music.md) rewritten around it.

**M1. Press to hear** (8 to 12 commits): the card, over what the map plays.

- *Brings.*
  A Sounds section on the cards of the nine types the map sounds, Oddysee's hint fly, UXB, Mine, LCD screen and motion detector and Exoddus's UXB, Mine, LCD screen and motion detector, between the card's counts and its fields:
  closed until opened and then kept as the visitor leaves it across visits, its summary naming the game and counting the sounds.
  A button a sound, a toggle that plays and stops (`aria-pressed`), labelled in plain words with the game's own word in its title, and marked "on the map" where the live map plays it.
  One sound at a time, cut by a second press, by closing the card, by a hidden tab or by leaving the page.
  Offline a press says the sounds are not kept for offline use.
  The setting's row reads "Sound effects on the map", with a sentence about the cards.
- *Foundations.*
  The fold's state in a store of its own, `owm:folds`, through `data/settings.js`.
  A catalogue curated and served, in its final form (a sound's call, its label, its group and its order), which the emit never reads.
  `model/soundcards.js`, pure: the catalogue's sanitizer, `bankOf` and `soundless` moved down from `chrome/soundmix.js`, the bank rule and the line that says the game is silent here.
  In `ui/audio.js` an awaited `ready()`, a handle a voice answers with (`ended`, `stop`) and a bus for a press, its level built adjustable.
  `chrome/preview.js`:
  a press as a request with an id, the newest winning after every await, its caches of promises shared with the live map's pass, the map's effects ducked under it and the page's audio session set to play through a phone's silent switch where the browser has one.
  `panels/soundlist.js`, the list the library and search take as well.
  `summary` in the dialogs' key trap, and the focus kept through a re-render by `data-sound`.
- *Bar.*
  `settings.test.js` holds the fold's store over a stubbed storage;
  `soundcards.test.js` every entry to a call of the census and its numbers to that row's, every type to its game's placed types and the bank rule to the shipped sidecars, Scrabania Escape's silent hint fly among them;
  a new `typecard.spec.js`, a behaviour a test and none waiting out a sound, the fold kept over a reload, Tab reaching the summary, a press with the setting off starting a voice on the press's bus as `voiceCounts()` reads it, a second press stopping it, and closing the card and hiding the tab each cutting it;
  and a state of `npm run styles` for the open section.

**M2. The data's final shape, and the main tables' sounds the port plays** (14 to 21 commits).

- *Foundations*, each a commit and ahead of what grows on it.
  - One id a sound wherever it is named:
    a main table's row by its word, with `#place` where rows share one, another table's row by `<table>/<place>` under a short name curated a table, a sequence by `seq/<name>` and a note by `note/<name>`, so the live map's words stand as they are.
  - A small index a game and a file a bank named for its bytes, carrying each reached row in each bank where one of its makers stands, the refusals with their reasons and a `format` its loaders refuse when they do not know it;
    the live map moved onto them with every voice it plays unchanged.
  - The sound tests' literal holds made a digest a game of the models' runs over every pair of a row and a bank, beside exemplars chosen by what they exercise, with the count of single changes the new holds fail on against the old;
    `hearing.test.js` holding what the brains and cycles state rather than what the data carries.
  - The player at two sides ported and tied to the model's runs on both discs, for the calls a lever, a pull ring and Exoddus's crawling Slig's button make at two sides.
  - The service worker's rule for the sound files, cache-first and never retired, a file named for its bytes never changing, with a fresh ask for the index after a missing file.
  - `tools/data/sound_effects.json` retired for the catalogue.
- *Brings.*
  About a hundred main-table sounds on their types' cards, 47 of them Oddysee's:
  among them the bullets, the levers' pull, the meat saws, the wells' leaves, the rock and meat sacks, the lifts, the electric walls' zap, the alarms, the Mudokons' scrubbing and Oddysee's Glukkons' lines.
  Each is voiced only in a bank where its type stands, with "silent here" where the level in view keys nothing for a sound its type makes there, and "Called for, but no level's sounds hold it" and no button where no bank its makers stand under keys it.
  Abe's sounds and those no card's type makes wait for the library.
- *The rights.*
  The commit that first ships a body only a card plays rewrites [109](item-109-sound-effects.md)'s Decided entry on what the site serves to this item's, with the README's summary and its line on whose the sound is, `LICENSE` and About.
- *Bar.*
  Every reached main-table call of a placed maker in the catalogue, or out of it with its reason;
  every entry held to its census call;
  no entry voiced in a bank where its type stands nowhere;
  the labels under prose rules `docs/curated-data.md` gains, held by a test as the other curated files are;
  the live map's voices held by `PortLiterals` and `soundmix-pass.test.js`.

**M3. The voice whole** (9 to 14 commits): the envelope, the loops, the key-off and the wide roll.

- *Foundations.*
  - `engine/spu.js` split in a commit of its own:
    the SPU stays, its decode, grid and interpolator and then its envelope and loops, importing nothing and handed its fineness, and the law and the allocator move to `engine/voice.js` with their tests, as `spu.py` and `voice.py` part.
  - The envelope's model, its oracle settled first, what the suite whose captures `tools/spu_verify.py` reads asserts of the envelope and on whose word:
    held to the 31 captures and, once their provenance holds, to those asserts, each rule no capture reaches named, term by term, as the published description's.
    Its form in the browser chosen by measurement, a gain curve on the voice the expected answer, rendered offline against the model at every pair of envelope words the site ships, at a floor in dB.
  - A looping body held over three laps at every pitch it is keyed at, at a floor, and refused where it misses.
  - The library's key-off modelled and run on both discs in `voice_verify.py`.
  - Each tone classed by its own words as ending by itself or held, a held one sounding a stated time, about ten seconds, and then its release.
  - The console's roll over a span of 256 or more ported to `patrolkit.js` alone and held to the model's by `PortLiterals`.
  - The emit's refusals lifted, all but Exoddus's signed centre.
  - The census reads a call's arguments jointly, branch by branch, so that the values a record's field or a scale makes come in their pairs, and the catalogue's entries are held to the pairs.
- *Brings.*
  About seventy more main-table sounds, 37 of them Oddysee's:
  the Slig's shot, the doors, the bell hammer and the flint lock ringing out, the swells, the security orb's and the fires' hums held a stated time and released, and the eating's and the web drop's rolls.
- *Bar.*
  The captures, and their suite's asserts where their provenance holds;
  both discs for the key-off;
  the models' runs for the port;
  a measured floor for the browser's form;
  each split its own commit with its row in the size test.

**M4. Find every sound** (6 to 10 commits): the library and search.

- *Brings.*
  A library a game, "Sounds of Abe's Oddysee":
  every catalogued sound by its maker, Abe first, with a box to filter by and the cards' buttons, opened from search, from the foot of every card's section and from the Settings row.
  It is the home of Abe's sounds and of those whose maker has no card, the death bird, the respawn and the Shrykull, and holds the bullets and the explosions as well as their makers' cards do.
  A Sounds group in search, whose hit opens the card focused on its button or the library at its maker, and plays in place.
  One dialog opening another without losing it (`swapDialog`): back closes the second, and focus returns to the first's opener.
  The offline download keeps the sound files, counted apart from the art's cap, by a pure lister of a game's sound files in `model/`.
- *Bar.*
  Specs of the back button after a swap and of a hit opening its card focused;
  the lister's unit test with the cap, and `offline.spec.js` seeing a body kept;
  states of `npm run styles` for the library and for search with sounds.

**M5. Abe, the Mudokons and every creature** (15 to 24 commits), Oddysee's half first and able to land alone.

- *Foundations.*
  The class tables read at the lengths the discs hold, from every overlay, every copy held to agree and a row past the length refused, under curated names where the decomp has none.
  The census extended to the class routines and the menus' overlays, both games' tables written again off the discs.
  Each class routine run in `r3000.py` on both discs for every word it takes, at the camera's own screen and full scale, beside a model of what each word comes to:
  a check in the tree with a trace, which settles too where the console is not the decomp, the whistles, Oops and the pause screen among them.
  The class players' calls voiced through M2's player at two sides, and the opener's record handed to the card.
- *Brings.*
  About 220 sounds, 89 of them Oddysee's and 130 Exoddus's:
  Abe's moves and game speak, in the library;
  the Mudokons' on their card, in the voice of the record it is opened from;
  the moves and lines of the Sligs, the Slogs, the Scrabs, the Paramites, the Elum, the Fleeches and the Glukkons;
  and the menus' sounds, in the library.
- *Bar.*
  The tables' lengths pinned; every entry tied to the class trace by `PortLiterals` and to the census by its call; the game speak's words read off the run; speech labelled with its words in quotes.

**M6. The sequenced sounds** (12 to 18 commits).

- *Foundations.*
  The executable's table of sequences and the levels' `Seq ` chunks read and cached.
  A census of the two sequence players and the note player.
  A sequence's note through the law and the library's key-off, both run in `voice_verify.py`.
  The sequencer's model held to both discs' own sequencer over every chunk the site ships, with a trace, and `engine/sequencer.js`, pure, tied to the trace by `PortLiterals`.
  A card playing a sequence as a schedule, on a pool of 24 voices of its own.
  A sequence served as a file named for its bytes, which the music takes as it stands, and the emit refusing an event the port lacks.
- *Brings.*
  About forty sounds, 22 a game:
  the explosions and the gunshot's note, Abe's whistles and chant, Oops, Stop it and All ya, the doves cooing, the Slog's panting and scratch, the bats, the Paramites' panting, the chipper and the secret areas' jingles, and under "From the next screen" the neighbours' loops as buttons wherever a level's sequences hold one, those none holds said to be on no level's sounds.
- *Bar.*
  The sequencer and the note's law held to both discs, the census of the sequence calls, the models' runs for the port, and a spec that never waits out a sequence.

**M7. The reverb** (5 to 8 commits).

- *Foundations.*
  The library's reverb set-up, its 32 register words and what a level's depth writes, run on the discs first.
  `engine/reverb.js`, importing nothing, the published network worked into a stereo response, its registers in the published shape.
  One convolver, with a send a bus at its depth, and the registers and the depths in the index.
- *Brings.*
  The reverb: a card plays wet, at the depth of the level it is voiced in.
- *Bar.*
  The runs on the discs as checks in the tree, and the docs saying the network is the published description alone.

**The checkpoint.**
Every sound the two games' code reaches but the levels' ambiences on demand:
416 rows of their tables and 44 sequences, 207 of Oddysee's and 253 of Exoddus's by the inventory's count, each on its maker's card or in the library, or said to be on no level's sounds.
What follows is decided there by judgement, each an item of its own:

- the live map's next sounds ([109](item-109-sound-effects.md)), planned there with a first class's cost measured;
- the releases' sound, PAL English first and the localized voices after:
  a release's rows, banks, sequences and bodies riding its overlay where they differ, read off its own discs beside `release.py`, its tick rate the overlay's `hz` and its dice its own, and a release sounding only once `voice_verify.py` passes on its own discs;
- the level's music ([22](item-022-level-path-music.md)), standing by then on all it needs.

## Shipped

**M0** closed as sketched, `SOUND_GAIN` standing at 1 after the hearing.

**M1 against its sketch.**
It took eleven commits to the sketch's eight to twelve, and brought the section as sketched, twelve entries over the nine types.
A row that hands one of several values gives an entry one of them:
the UXB's update calls for its red tick or its green, which are two entries, and the hint fly's pitched call is given the 0 a fly on its letter hands, the pitch a fly on its way computes being in no entry.
A card counts what the console builds, so Oddysee's 13 hint flies and six LCD screens on paths whose factories build none count for none, where the live map, until [108](item-108-unbuilt-hint-flies.md) decides, hums all 28 hint flies.
An open fold asks for its game's index ahead of any press, to say where each sound is voiced, the first relaxing of the rule that nothing of sound is fetched before a press.
And the button for another level's recording was left to M2, none of the nine types' sounds having one:

- The one body apart among the nine types' sounds, the hint fly's in the Monsaic Lines bank, is the hum trimmed by 47 samples and encoded again:
  its decoded samples correlate with the rest's at 0.9997, and voiced at the call's own pitch what sets it apart stands 34 dB under the hum.
  A tone's level alone is no other recording either, so Oddysee's ticks, at a tone's volume of 100 in four banks and 127 in the rest, are one.

**M2 against its sketch.**
It took 25 commits to the sketch's 14 to 21, two of them the models of the envelope and of the key-off that M3 stood on, three the census's readings of the levers' and pull rings' sides, of the engine's product and of a field as its object is made, which the cards' numbers needed, and two the cuts of a test file.
The sketch counted about a hundred main-table sounds, 47 of them Oddysee's;
read call by call, a moment an entry, the catalogue came to 145 entries over 45 of Oddysee's types and 164 over 50 of Exoddus's, of which 105 and 124 played at its close, most of the rest waiting on M3's voice or on a later milestone's tables and sequences.
The data's shape, the worker's rule for the sound files, the calls left out with their reasons (`tools/data/soundcards_out.json`) and the button for another level's recording are as sketched and decided.

**M3 against its sketch.**
The census read a call's arguments apart at M3's close, the values a record's field or a scale makes read by hand at the routine's address;
its joint reading came after, in the census's own reader beside the class tables' (`joint`).
The sketch counted about seventy more main-table sounds, 37 of them Oddysee's;
read off the discs ahead of its code, M3's sounds were 36 entries, 32 of them entries M2 had stated, and it brought 44 more sounds playing on the cards, every one but three an entry M2 had stated that the emit refused, the rolling ball's rumble, Exoddus's gas emitter's second hiss and its web line's drop being entries of M3's own.
And where the sketch gave the browser's envelope as a gain curve on the voice, a press draws each voice whole at its own pitch with its envelope, as decided from that reading;
a gain curve on the grid is the live map's to take, with its next sounds ([109](item-109-sound-effects.md)).

**M4 against its sketch.**
It took fourteen commits, past the sketch's six to ten:
beside the milestone's own nine stand a test's wait for a race older than M4, the start a press's call takes at the frame of its moment and the fit's reading of what a call's loads hold, which the bells' strikes ask for, a press voicing a call only where its index carries it, which Exoddus's Shrykull's catalogue brought to light, and search's tests split out of the smoke spec ahead of its Sounds group.
It brought 79 more entries that play, 43 of them Oddysee's, and 24 more that later milestones brought, with Abe's 28 in Oddysee and 22 in Exoddus and 12 and 11 makers no record places.

The library is the home of Abe's sounds and of those whose maker has no card, the Shrykull among them, and holds the bullets beside their makers' cards;
the death bird has a fold of its own and the respawn's doves stand among Abe's.
It holds every sound the cards play, which is not every call of the game:
the 30 of Oddysee's main-table rows and the 27 of Exoddus's that the census gives no owner, the bell song's own chimes among them, had no maker the census named then.
The explosions waited on M6 and were listed on no card until it.

A search hit's press asks for its game's index as the hit first shows, to name itself, and for its bank's file as it is pressed, resolving the sound from where the game stands then, a relaxing for search of the rule that nothing of sound is fetched before a press, as M1 relaxed it for an open fold.
And the offline rows list a game's bodies off the banks' files the device keeps until a download asks for every one, since listing them off the network as Settings opened would store files in the sound bucket that no press asked for.

**M5 against its sketch.**
The sketch gave 15 to 24 commits and about 220 sounds, 89 of Oddysee's and 130 of Exoddus's.
It took 27:
three cutting a file before it passed its cap, six giving the catalogue, the fit or the press a form or a rule ahead of the content that uses it, one holding every call a card's type makes to an entry or a reason, and one closing its record;
and the indexes carry 95 more of Oddysee's sounds and 128 more of Exoddus's than before it, 223 in all, through 94 more bodies of Oddysee's and 99 of Exoddus's.

The foundations it named were the census's and the model's already, the class tables read at the discs' lengths and every class routine run on both discs by `tools/class_verify.py`, so the milestone's own were the emit's reading of a class's row, the catalogue's form for a class's call held to the census and to the model's run, the opener's record handed to the card, and the cards' contents.

The bar holds:
every entry is tied to the class trace by `tools/tests/test_class_literals.py` and to the census by its call, the row each word plays is read off the model's run, and speech is labelled with its words in quotes, held to the rows the words name.
Every call a card's type makes stands in an entry or in `soundcards_out.json` with why, which a test holds.

What the code allowed once given a rule is stated:
a roll a call makes among its own arguments on dice the census cannot tell, Abe's knock among them, two sides one roll, a word worked out of the frame count or read off its object, an Exoddus Slig's words by the table every overlay holds, and a call no object owns in the overlay that builds its maker.
A sound some of whose picks a level leaves silent says so, the first of its commits, since the class tables' calls pick among takes often;
and the press digest that follows the catalogue catches what the catalogue's own tests do not, a call dropped from a moment, while which records a moment belongs to by a field is the decomp's reading.

**M6 against its sketch.**
The sketch gave 12 to 18 commits and about forty sounds, 22 a game.
It took 14 on top of the five commits of the sequencer's that stood before it, its table and files, the census of its players, its model, its note through the voice's law and its trace.
The indexes carry 23 more of Oddysee's sounds and 21 more of Exoddus's, the sequences themselves, in 21 and 16 files, through 21 more bodies of Oddysee's and 29 of Exoddus's;
on the cards 62 of Oddysee's sounds and 46 of Exoddus's play a sequence, and a Slog's panting and its six loops in Exoddus are listed as on no level's sounds.

The foundations it named that those five had not laid were the port, tied to the model's runs over the runs by hand and every sequence the site ships, the note's key-on and the pool's key-offs, tied to the model's, a press's schedule on one pool of the library's 24 voices, held to a reference of the models' and bounded at its minute, the file a sequence is served in, which the music takes as it stands, and the emit's refusals, of which no sequence of either game meets one.

The bar holds:
every statement of a sequence's call is held to its census row, a class's to the model's run, each maker no record places to every place one of the types that build what makes it stands, and a browser test presses a sequence without waiting it out.

- What a pass of the sequencer's check leaves open (`tools/sequencer_verify.py`).
  - Of 53 single changes to the model, every rule and each of the six places the builds part among them, the checks of Oddysee's disc and Exoddus's first, each run over the sequences the census names, two pieces of its music and the runs by hand, fail on 50 between them, Oddysee's on 45 and Exoddus's on 46, each build's terms on its own disc, and the builder's suite, which needs no disc, on the same 50.
    The three neither fails no run can show:
    a meta event leaving the channel as it was, a status byte always following a rewind and the stop setting the channel back;
    the end of a track raising no ended flag, which the blank's stop clears before anything reads it;
    and the plays left to count past a half or a byte, which every use of them masks.
  - Of 62 single changes to the finder and the check, the suite fails on 59 and the same two checks, each run over four or five sequences, the runs by hand and the hash, on 30.
    The 32 the checks pass are
    - ten parts of a shape the executables need no telling by, the tick's count of calls and its tempo's routine twice, the handlers' spacing, every handler stored by the open, the size of the table told by its sixteen alone, its area handed by name, the table of records built by the tick too, an address's `addiu` taken off its `lui`'s own register, the 7 controller 7's branch is compared with loaded off zero and the dispatcher loading no word but the five handlers, the last three of which the suite passes as well;
    - what no run reaches, a note or a kind past a byte and a table of fewer than sixteen, no run opening past four;
    - and what a check cannot miss of itself, a field left uncompared, the calls compared by their count, the countdown read unsigned, the record left uncompared after a play again, a run ended with something still to be done to it, a play again, a stop or the PAL run made at another blank or rate, a name's bytes left unheld, the open's answer to a refusal, the open and the play asking the voices nothing, a refusal its chunk does not say taken and one it says left unasked, the runs by hand and the names made up left out of what fails, the names made up cut to two the decomp's hash agrees on and the hash's misses left unlisted.

**M7 against its sketch.**
The sketch gave one convolver, with a send a bus at its depth.
The reverb is the integer network itself, in a worklet a bus, for it follows the console's network where it clips, at a realtime cost close to the convolver's:
its share of a core measured under the convolver's in each engine and on a stand-in for a slow device, and the model's every sample where the convolver parts by 33.7 dB at worst.
So the depth stands inside the network, a bus's reverb is made for its bank and let go at another, and the bus's level stands after it, the network hearing the voices as their sides alone have them.
A press plays it wet, a card's, the library's and search's, as decided.
The linear network and its response stay in the model, unported.
It landed after M4 and ahead of M5, where the sketch has the milestones in their order.

- By the CPU time of a context running stereo noise through it at the deepest depth, the worklet costs less than a convolver of the linear response in each of three engines:
  2.8% of a core against 6.3 to 6.4% in the suite's Chromium, 151, 3.6 to 4.0% against 5.4 to 5.9% in Firefox and 4.0 to 4.3% against 5.6 to 6.5% in WebKit, a gain alone taking 1.2 to 2.8%.
- Measured in the suite's pinned Chromium, 151, at 44,100 Hz, over the 396 voices the site then shipped that are sent to the reverb, 205 of Oddysee's and 191 of Exoddus's told apart by body, pitch, sides, envelope and depth, each drawn as the trace draws a call's, through Studio Large at its level's depth over the voice and a second of its tail:
  the port run as a worklet and handed each voice's two sides as the SPU's integers gives the model's every sample at the parity it runs, and handed a voice as the page plays one, its frames through a gain a side that carries the main volume, a side multiplied in floats where the SPU cuts it down, it parts from the model by 3 at the most, a median of 98.5 and 97.6 dB under full scale.
  - One convolver of the linear response averaged over the two parities parts from the model by a median of 88.8 and 87.8 dB under full scale and by as little as 36.4 and 33.7 dB, 8.2 and 8.5 dB under the wet signal itself, on the falling item's landing in Scrabania Escape and in Bonewerkz, whose writes pass sixteen bits, which no linear form follows.
- What a pass of the reverb's check leaves open (`tools/reverb_verify.py`).
  - Of 114 single changes, 35 to the finder, 7 to the depth's law, 5 to `records`, the record's depth and the start and the loader `voicecode.code` returns, and 67 to the check, the runs on the two base discs fail on 52 and the builder's suite on 111, 113 between them;
    the one neither fails on, a depth of none taken as under none, comes to none either way.
  - The suite fails on every change to the finder and the discs on 17, Oddysee's on one more than Exoddus's, the presets taken from the table of starts on, which Oddysee's parameters build and Exoddus's do not;
    the 18 they pass are parts of a shape the three executables do not need to be told by, eight, and refusals none of them meets, ten.
  - The discs fail on 6 of the 7 to the depth's law and on 4 of the 5 to the reader, all but a record's depth read signed, which no record past 0x7FFF reaches.
  - Of the 67 to the check the discs fail on 25.
    Of the 42 they pass, three are terms of the model no run of a disc reaches, an argument under none, a depth past 0x7FFF, which no record holds, and the clearing's mode, which is every disc's type;
    two set the registers the disc and the model start from alike, the control register's start and the marks left where no call writes;
    and 37 weaken the check itself, which a disc the model agrees with passes:
    a comparison or a run taken out or narrowed, a refusal never met, and the numbers and names a line gives and its count of the lines that differ.
  - The suite fails on all but two of the 67, both in `opened`, which only a disc's executable reaches:
    the list read as the sequence file's word, which both base discs fail at the change between two levels of one sequence file, and another mode's preset handed on, which the published comparison and the start's run fail.
- Over the voices the site ships that are sent to the reverb and sound, 976 of Oddysee's and 1,256 of Exoddus's told apart by body, pitch, sides, envelope and depth, the rows each drawn as a press asks and the notes each bank keys at full volume and centred, a held voice keyed off after 1.5 seconds and drawn for 2.5, through Studio Large at its level's depth on both turns over the voice and a second of its tail, the integer network parts from the linear by 88.7 and 87.8 dB under full scale at the median, and by as little as 29.5 and 26.6 dB on such a note in Scrabania Escape and in Mudanchee Vault.
- **One figure of a console's reaches the output.**
  The captures' suite's prose has a console's final mix (2026-10-07) of a work area of noise at ±0x2000 read with the reverb off through filters of no volume, at output volumes of 0x4000 and 0x2000 and a main volume of 0x3FFF:
  an RMS of 3,984 and 1,992 and peaks of 8,508 and 4,254.
  Over that program's registers, work area and pattern the model gives an RMS of 3,956 and 1,978 and peaks of 7,762 and 3,881, every other frame ±4,096 and ±2,048 exactly.
  - The figure holds the output's gain at unity within 0.7%, where an output stuffed with none and not doubled gives 1,978 and one held between its turns and not doubled 3,609.
  - And it refutes the shape of the model's resampling back:
    of samples of ±0x1000 the published taps give a frame between the side's turns 7,785.5 at the most, whatever their order, so no gain that brings the RMS to 3,984 brings the peak past 7,878, and an emulator the same prose has at the model's RMS, 3,957, matches the console on about half its samples.
    So the output's resampling back is the model's, which holds that figure's gain within 0.7% and not its peaks.

**Past the milestones.**
What the seven had left was finished after them.
A test holds every row of either game's census to an entry's call or to a row of `tools/data/soundcards_out.json` with why (`tests/unit/soundcards-census.test.js`), the calls no object owns given their makers (Findings):
both pause screens in the library, and on the cards the menus' fades, the screen boxing out and the creatures' purple light at a change of screen, a Slog's bite, a Slig's spent shell and Oddysee's honey drip and chiming stones, Exoddus's door flames listed as held by no level's sounds.
The hum of a change of level or through a movie, which the sketch left to an item of its own, is on both games' Abe's cards, held two seconds, a note with no row carried in `MONK`, the bank a level's loader opens first.

The catalogue is finished, every entry stating its calls in full:
the census's arithmetic, a burst's flight by a model run beside the disc's (`tools/flight_verify.py`), a table, a made pitch and a note with no row are among what states them, and a call made for an object drawn at half scale is voiced as the game voices it.
And a press is worked out a slice of the clock at a time and mixed at full scale ahead of its game's main volume, as DuckStation reads the console's order, nine too quiet to tell from nothing saying so.

- The site carries 211 sounds of Oddysee's and 247 of Exoddus's in 484 files.
  The index a visit with the setting on fetches is 80,817 bytes in Oddysee, 5,335 gzipped at gzip's default level, and 109,905 in Exoddus, 6,251 gzipped, and a gameplay level's or an ender's bank's file 2,196 to 5,454 gzipped.
- At a CPU slowed six times on a phone's emulation, Oddysee's hubs' tune in Paramonia, 120 voices, holds the page in no task of 50 ms or more and first sounds 1,118 to 1,134 ms after its press, 186 to 195 ms after at a desktop's own speed;
  worked out whole in one task, its schedule had held the page 343 to 365 ms.
  The bell hammer in Monsaic Lines, three voices, holds it 100 to 142 ms, its longest voice's draw.

**The hearing.**
Every sound of both games the cards offered at the hearing was heard, with a press against the map's own UXB tick, the map's hum ducking under a press and the speaker, and confirmed by ear against the game as remembered;
presses played cleanly on a phone with its silent switch on, and the live map's hum and ticks had been heard beside the game.
`PREVIEW_GAIN` stands at 1.

## Decided

- **What the site serves**:
  what the map or a card plays, as the disc's bytes:
  every sound the games' code reaches, in each bank where one of its makers stands, each level's own recording kept, about 1.5 MB of sample bodies over both games, 1,519,904 bytes, and no level's bank whole.
  - It lifts [109](item-109-sound-effects.md)'s "only the bodies the map plays" in the commit that first ships a body only a card plays, which rewrites that entry with the README's summary and its line on whose the sound is, `LICENSE` and About.
  - One body a sound would have served about 1.2 MB and voiced every level as one of them, Rupture Farms' own footsteps and the Paramonian Temple's doves unheard;
    keeping the rule would have offered a card only what the map plays.
  - The cost:
    from 38 to 89% of a level's bank on the site, the menus' apart, and more than half in all but two of Oddysee's enders, every spoken line of both games among it, and [106](item-106-wayback-complete-copies.md)'s verdict on the sound files covering that much more.
- **Where every sound is offered**: the type cards, a library a game with Abe's group at its head, and a Sounds group in search.
  The cards and search alone, Abe's sounds on the `AbeStart` card, would have put the best-known sounds behind a card that stands on 2 of Oddysee's 74 paths and 5 of Exoddus's 117, and the cards alone would have left every sound no placed type makes with no home.
  The cost: a dialog more, opened from another without losing it.
- **Every sound on demand first**: this item to its checkpoint, then the live map's next sounds ([109](item-109-sound-effects.md)), planned with a first class's cost measured.
  The creatures interleaved class by class from M3 would have grown the live map sooner and put the library, the voices and the sequences weeks later, each class wanting runs of its own on the discs.
  The cost: the live map gains no sound until the checkpoint.
- **A sound recorded otherwise in another level**:
  the button plays the level in view's recording, or the recording of the level where most of its type stand, naming that level, with an "also in <level>" button where another level holds another recording, told apart by the bodies' decoded samples.
  The level in view's alone would have hidden the other recordings, a button for every version would have crowded a card with bodies that are one recording cut or encoded again, and a pick by hand would have been curated again with every sound a card gains.
  The cost: a recording apart is a correlation of two takes' samples.
- **A press plays with Sound effects off**: the press is the request, and the setting governs what the map sounds by itself.
  Playing only with it on would have had a visitor turn on the map's sound to hear one button.
  The cost: the setting's row is named for the map, "Sound effects on the map", with a sentence for the cards.

## Ruled out

- **A button a row**: a soft landing's two rows would have played half of it.
- **A row's own volume and pitch for a press**: it would have sounded louder than the map plays the same sound, Oddysee's ticks by some 11 dB, their rows' 65 squared against the call's 35.
- **A hover, or a button on every row of the screen list**: a hover is no request and touch has none; a row's tools are already small on a phone, and a row would have to pick one sound for its type.
- **Every bank's tones for a sound**:
  a bank where none of a sound's makers stands is one no call of the game keys it in, so carrying it would serve bytes the console never plays there and invite a card to voice them.
- **A release voiced as the base**: the voices of several releases differ ([100](item-100-regional-releases.md)), so a press would play what that console does not.
- **Labels in the emit's data**: a label changes far oftener than a disc, so the catalogue is a curated file the emit never reads, reworded with no disc.
- **A focus that roves among a card's buttons**: Tab keeps the page's order, a closed fold already passes the section over, and a roving focus would change the dialog's trap for little.
- **The catalogue's calls generated from the census**, a hint kept by hand where a row alone does not say:
  measured over 1,449 calls of 1,054 sounds, 84.5% of the fields a call carries beside its id follow from its row, the census's tables and the models of the classes' routines and of the flights, 863 calls want no hint, and what stays by hand weighs 47% less.
  It would have cost the second reading, a call stated by hand that fails a test where the census moves its number, and a catalogue read with no file beside it, and spared none of the fit, which the hints would still be held by.
- **A tool in the tree that writes renders**: a render compares the map with itself, and only a hearing beside the game, started through `tools/visit.py --launch`, compares it with the game.

## What it rests on

- When a call fires and which motion makes it are the decomp's, the PC build's, for every sound but the nine the map plays, and so is every maker named past the census's owners, which name every object whose code leads to the call:
  its game speak row lists a motion detector and a bee swarm.
- That two bodies are one recording is a correlation of their decoded samples, 0.85 or more at a lag of up to 300 samples.
- Which of a call's values a record's field or a scale makes is read off the disc's code at the routine's address, the census holding the values a call can take:
  Oddysee's doors' volumes by their start state and the shot Rupture Farms and its return add (D2.OVL 0x800a914c), the security orb's pair at full scale (D1.OVL 0x800b16e4), the moving bomb's two volumes (D1.OVL 0x800b2268), the sides each sound of a lever's makes (the table at 0x800A47C8) and the Slig's shot at its row's own volume (E2.OVL 0x800b640c);
  which pitch each start position gives a Z ball is the decomp's.
- Where a maker no record places stands is read off the decomp's constructors, the PC build's, and Oddysee's Shrykull is taken to stand where the bird portals that hand it over stand and on the three paths of Monsaic Lines that load its code, where the big face hands it to Abe, not wherever Abe does;
  its siren stands by the motion detectors, the security claws and the gas clock and not by the invisible switches that set it off, two in the Scrabanian Temple, whose bank keys none of it, and the rest where detectors and claws stand, one condition holding for every type a maker stands by;
  the places Abe's moments with an object are made in are where the map places that object, read off the shipped data.
- Which calls are one moment and where a moment is made are the decomp's reading, as is which of a call's values Exoddus's records and scales make but for its doors' volumes by their type and scale (B2.OVL 0x800a2cf8) and its moving bomb's two (BB.OVL 0x800acce4), read off the disc:
  the sides its levers' and pull rings' records sound, the claws' and the orbs' hum's pair and the shot at full scale.
- The duck's curve is rendered on an offline context and its wiring held on the page's own, and a press played, ducked the map's effects and was cut as the card's tests have it in Chromium 151, Firefox 153 and WebKit 26.5.
- A held sound's release starts on the sample after the frame of its key-off, as the model has it, where the asserts' runs find a console's key-off acting 1 to 4 samples past the read it is written after.
- A press runs at the 44,100 Hz the page asks for, its buffer the model's frames and heard through its reverb's worklet, in Chromium 151, Firefox 153 and WebKit 26.5 on a device whose own rate is 48,000 Hz;
  where a context stands at 48,000 Hz a press is not the model's frames and plays dry, the 48,000 Hz reference being a windowed sinc and not a console's.
- The holds and intervals a card plays are the card's own ten seconds, the waterfall's run and the drill's stroke, read off the disc's code, and the re-keyed hums' intervals, which rest on each object updating every tick while its animation holds a frame for the sprite sidecar's delay, as the map's motion models it.
  A card plays one keying of such a hum as its object ends it, and not one keying to its end.
- A game's download storing its sound, and a search hit's press, run in Chromium 151, Firefox 153 and WebKit 26.5, the worker's sound bucket read through `caches` and the downloads whose files the suite's routes answer read in Firefox and WebKit through a server that answers them, Playwright routing a worker's own requests in Chromium only.
- The library's landing at a card's kind, placed again as each list above it fills, lands in Chromium 151, Firefox 153 and WebKit 26.5 with scroll anchoring turned off and with each one's own;
  Playwright's WebKit anchors a scroll as the other two do, where the system WebKit of macOS 26.7.3 that Safari 27.2 runs has no anchoring.
- The network is the published description's alone, its unsaid choices the model's, no capture of a console's reverb holding it.
- The worklet's cost was measured on a desktop and on a stand-in for a slow device, which starved every form at times, a gain alone among them.
- Which motion makes a class's call where several share its routine, and which records a moment belongs to by a field, a ring Mudokon's greeting among them, are the decomp's reading, the census holding the calls and not which motion or record makes them.
- The five pitches a Slig or a flying Slig is made with are the decomp's reading of its constructor, which the fit holds a pick of its voice to.
- Which brain each type of a creature starts in, a hanging Fleech's snores among them, is the decomp's reading.
- Which record starts a loop heard from the next screen, a Slig by its start state, a Slog by whether it sleeps and an Exoddus Fleech asleep or hanging, is the decomp's reading of `Start_Sounds_for_TLV`, the census holding the call and its sides and not which record starts it;
  and that Exoddus's Abe says his queued “Oops” after a Mudokon dies, and not at an electric wall, is the decomp's reading of his update.
- A press of a sequence is the models' schedule, the blank its notes are keyed at, the voices they take and the cut of one whose place a later note takes;
  and a loop held ten seconds and then stopped is the card's own.
