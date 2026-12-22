# The runs the voice's port and the SPU's are held to

How the runs of the voice's model and the SPU's, over what the site ships and over the tests' own bodies and tones, are the numbers the sound's unit tests hold.
[ps1-voice.md](ps1-voice.md) and [ps1-spu.md](ps1-spu.md) have the two models and their checks.
[ps1-code.md](ps1-code.md) has the interpreter the checks run in and what every port shares.

## The runs the voice's port is held to

- The viewer's port of the two models is [js/engine/spu.js](../public/js/engine/spu.js) for the SPU's and [js/engine/voice.js](../public/js/engine/voice.js) for the voice's ([viewer-sound.md](viewer-sound.md) has what they port and what they leave out).
  [tools/voice_trace.py](../tools/voice_trace.py) prints the models' runs over the tables the viewer ships for a game, its index of its sound, which is to say it is that game's, the files of the banks it names, each to say it is that game's and that bank's, and the bodies they name, as JSON.
  Given the game alone it is every sound in every bank the index asks for it under, the call at the row's own volume with no voice changed in pitch, and every body.
  Given an effect's word and a bank it is the game's call for the effect there, at each volume `--volume` names, or at the two sides `--sides` names through the player at two sides, and changed to each pitch `--pitch` names, for an object drawn at half scale where `--half` is given:
  of each voice the call keys, in the key-on's order, its body's file, the pitch and the two sides the SPU is handed, its tone's two envelope words, whether it is sent to the reverb and its priority, with the rate and the two gains a browser plays it at;
  a call the model refuses is given with the model's words for it.
  Given a body's file it is the body under the SPU's model:
  the block a voice ends on, whether it goes round from there and the block it goes back to, its samples, a voice of it at each pitch `--at` names, and for a body that ends its grid at each count of frames to a sample `--grid` names, which is the model's voice at a pitch of 0x1000 over that count.
  Given a voice's two envelope words, `--envelope`, with the game alone it is the level the model's envelope stands at in each of `--frames` frames, keyed off at the frame `--off` names and stepping on a clock that stands where `--clock` says at its first step, with each frame its level moves at and that level;
  and with a body's file it is each voice of it at an `--at` pitch heard at those levels, as far as its end or for `--frames` frames.
  Samples, frames and levels are told alike, by their count, their SHA-1, the place of the first that sounds, the twelve from there and the last four, and the samples by their peak besides.
- `tests/unit/spu.test.js` holds the port of the SPU's model to such runs and `tests/unit/spu-law.test.js` the port of the voice's.
  The second reads both indexes and their banks' files off the site, `AO` and `AE`, and its `keyed(sounds, effect, bank, volume, to)`, `bank` the file of the bank named, with `sounded(voice, sounds.volume, finer)` of each voice it answers, is `voice_trace.py <game> <effect> <bank> --volume <volume> --pitch=<to> --grid <finer>` for the game the index says it is:
  a voice's `file`, `pitch`, `left`, `right`, `adsr1`, `adsr2`, `reverb` and `priority` mean the same on both sides, `sounded`'s `rate` is the tool's and its `left` and `right` are the tool's two `gains`, a `to` of `null` is no `--pitch`, and a call the port throws on is one the tool gives as `refused`.
  Where the volume `keyed` is handed is what `asked(sounds, effect, volume, true)` answers, the run is the one at that `volume` with `--half`, and `keyedSides(sounds, effect, bank, left, right, to)` of the two sides `askedSides(left, right, half)` answers is the run with `--sides <left>,<right>` and, where `half` holds, `--half`.
  The first's `decode(shipped(file))`, `voice(shipped(file), at)` and `grid(shipped(file), finer)` are `voice_trace.py <game> <file> --at <at> --grid <finer>` for the game whose banks' files name the file:
  `shape`'s `end` and `start` are the tool's, a decode's samples its `samples`, a voice's frames its `voices` under the pitch, and a grid's floats, each times 0x8000, its `grids` under the count, the two frames of silence a grid ends on being the port's own, and the grid of a body that goes round, which the tool gives none of, the SPU's trace's (`gridded`);
  its `envelope(adsr1, adsr2, frames, 0, off)` is `voice_trace.py <game> --envelope <adsr1>,<adsr2> --frames <frames> --off <off>`, the levels told as frames are and the steps its `stepsOf` reads off them the tool's `steps`, and its `heard(shipped(file), at, adsr1, adsr2, null, 0, off)` the file's run with `--at <at> --envelope <adsr1>,<adsr2> --off <off>`, its `heard`.
  `tests/unit/spu-pool.test.js` holds the port of the allocator, over pools made up alone, no table the viewer ships being a pool:
  [tools/pool_trace.py](../tools/pool_trace.py) keeps the runs, each a `World` of the game with its voices stood by hand and its mask of reserved voices set, each tone a key-on of a program whose one tone has the tone's priority, each key-off of a place the library's `key_off`, each stop of a mask the game's `stop`, and each blank a `blank` at the levels the step says, and the test's `run(game, mask, rest, stood, steps)` is the same of the port's.
  `tests/unit/soundmix.test.js` and `tests/unit/soundmix-pass.test.js` hold what a pass makes of a swarm to the runs of two tools:
  what it hears of a swarm at rest, in the first, and of a swarm a path places, in the second, is the `sounds` of `hintfly_trace.py` under any message, for as many ticks and with `--seed` the swarm's own, which for a swarm a path places is its place among the path's objects, and the voice `voices` gives an asking in a bank, in the second, is the call's above, at the asking's volume and pitch.
  The ticks `tests/unit/soundmix-objects.test.js` has a pass hear of an LCD screen are the `sounds` of `lcd_trace.py` for that screen.
- Four readings in the tool are the map's and not the models'.
  A bank is what a bank's file carries of one:
  the row's program alone, counting the tones listed for the row in their order, the bank's own volume and the program's whole and centred, the emit refusing a bank where they are not ([sound.md](sound.md)), the second bank opened, as a level's is after `MONK`, and a voice's body the file listed with its tone, the model naming a body by its number in a bank, which no bank's file carries, so that the file is that body is the emit's test to hold.
  A call is the game's call at its row's own pitch, or at one, with the mono player beneath it, in a library that sounds nothing else, so the allocator gives every tone a voice of its own, where the page's pass gives each a place of its own.
  Its pitch is not the model's to roll:
  a brain of the viewer's settles a sound's pitch on dice of its own, which the hint fly's runs hold, so the model's player is handed what its roll came to, and for no pitch the ends at which it rolls nothing and changes no voice.
  And what a browser plays of a voice is the page's arithmetic over the model's `rate`, `gain` and `main`:
  the voice's rate over the rate of the pitch its body's grid is drawn at, and each side's gain times the gain of the game's main volume.
- The press's runs are two files a trace of its own writes ([tools/press_trace.py](../tools/press_trace.py) `--fixture`, the file's name choosing which), generated and never edited by hand, a case a line.
  `tests/fixtures/press-runs.json` holds what a press plays of each sound of the cards' catalogue in each bank that keys one of its calls or whose index carries the sequence a call plays, at either end of its rolls, the low end of a roll over a span past a byte its low end less the span:
  a line a press, the banks it is the same in named together, some thirteen thousand presses in under four thousand lines, with the volume or the sides and the pitch each call asks and each voice's body, pitch, envelope words, key-off, the frames it is drawn for, its gains and its send to the reverb, then its start and a sequence's voice's cut, a sequence's voices as the reference plays them ([ps1-sequencer.md](ps1-sequencer.md#the-runs-the-sequencers-port-is-held-to)), none of a voice keyed at a pitch of none or too slow to fall silent within the press's minute;
  a line for each of the two thousand and some voices those presses draw, by the digest of the frames the model's `heard` draws of it, for as many as its levels sound or to its cut;
  a call held, re-keyed and made four ticks into its moment, each by its voice, with the frames a voice of a body that goes round sounds for keyed off;
  and two sequences the trace makes up played in Oddysee's Stock Yards bank, a line a voice, with a third the reference refuses.
  `tests/fixtures/press-edges-runs.json` holds a bank the trace makes up, a table a part of it, and a line a voice of each of its five sequences.
  `tests/unit/soundmix-press.test.js` and `tests/unit/soundmix-edges.test.js` read them and make every run, the first holding that the file leaves out no press the cards make and no voice they draw, and `tools/tests/test_press_trace.py` writes both again and compares their bytes.
  It holds the reference besides:
  a note with no row keyed as the model's player keys it, the frames it counts off an envelope's steps against the walk that counts them one at a time, and each voice of nine presses chosen, a held fire, a re-keyed hum and a note with no row held and keyed off among them, drawn by the model's `heard` again past its end, to be silent there.
  How a press schedules its voices is the map's and no rule of the console's, so there the reference holds the page to itself, written a second time in another language;
  what it holds of the ports beneath a press is the models'.
  The four readings of `voice_trace.py` are held by tests of their own, over an index, banks' files and bodies made up.
- The allocator's runs are a file the trace writes, `tests/fixtures/pool-runs.json` (`pool_trace.py --fixture`), generated and never edited by hand, a case a line:
  each of its 56 runs of a pool, in both games and with and without the mask, by what it is handed, with the place each tone is given, or none, what each key-off answers, of a place, a note or a sequence's voices, and every voice's record as the run leaves it, whether it is on, its level, its priority and its age;
  the library as its set-up leaves it;
  the games it is refused for;
  and two libraries given voices apart.
  `spu-pool.test.js` reads the file and makes every run in it, and `tools/tests/test_pool_trace.py` writes the file again and compares its bytes, so a model that moves without its file fails the builder's suite and a file that moves without its port the viewer's.
- The SPU's runs are a file a trace of its own writes, `tests/fixtures/spu-runs.json` ([tools/spu_trace.py](../tools/spu_trace.py) `--fixture`), generated and never edited by hand, a case a line under each table's name.
  Over what the site ships it holds every body the two games' banks' files name, as decoded, whether it goes round and where to, the samples one that does comes again between, and as drawn onto its grid, a line a body;
  each row of its tables of the hint fly's two bodies decoded, of their grids at four frames to a sample and at two, and of their voices at four pitches, with the voices at the pitches past the fastest and past sixteen bits, each with the pitch it plays as;
  every pair of envelope words the two games' banks' files carry, keyed off halfway through 0x4000 frames, a line a pair;
  the courses of 23 pairs, those the cards' sounds that swell, ring out or are held take, each by how many steps it takes, the digest of its levels and the frames it comes to the top and to none at;
  and the hum's two bodies heard at their banks' own words, one keyed off, with the frames the hum sounds for at its keyed pitch, to its end and keyed off.
  `spu.test.js` reads the file and makes every run in it, holding that the file leaves out no body and no pair of words the site ships, and `tools/tests/test_spu_trace.py` writes the file again and compares its bytes, so a model that moves without its file fails the builder's suite and a file that moves without its port the viewer's.
- The law's runs are a file a trace of its own writes, `tests/fixtures/law-runs.json` ([tools/law_trace.py](../tools/law_trace.py) `--fixture`), generated and never edited by hand, a case a line under each table's name.
  Over what the site ships it holds every sound of each index in every bank it is asked for under, some eleven hundred pairs of Oddysee's and eighteen hundred of Exoddus's, the voices of the row's own call with what a browser plays of each, a line a pair, and six of the pairs again, chosen for what they exercise, each a voice or none where the bank keys nothing;
  every program and note each game's banks' files key, some thirteen hundred of Oddysee's and two thousand of Exoddus's, keyed as a sequence's note at five notes and by the player of a note with no row at five calls, a volume under the least it holds, one past sixteen bits and one under none among them, at no pitch, at one of 0 and three semitones and an octave up, a line a bank of each, by the count of the bank's lines and the digest the test takes of them;
  calls for the sounds each index carries at the volumes the games' code hands them and for an object at half scale, seven of Oddysee's and eight of Exoddus's, each the volume the call asks its player for and the side that keys;
  seven calls at two sides, of both games, at sides and scales of their own, each the pitch and the two sides of the voice it keys, with the two thirds the call asks of four pairs of sides;
  the side of Exoddus's red tick at each of 15 volumes, under its own law and with its index saying it is Oddysee's;
  the hint fly's side at each of 25 volumes;
  its pitch word at each of the 520 pitches from -260 to 260, as the runs of them that share a word;
  eleven pitches far from the row's own, each a word;
  the words of every pitch of sixteen bits in three banks, by the digest the test takes of them, a word of none where the model refuses a pitch that reads a place the index carries no word of, as the port keys it;
  and the call at one volume and pitch with what a browser plays of it at two grids.
  `spu-law.test.js` reads the file and makes every run in it, holding that the file leaves out no pair and no bank the site ships, and `tools/tests/test_law_trace.py` writes the file again and compares its bytes, so a model that moves without its file fails the builder's suite and a file that moves without its port the viewer's.
  Where the test holds two answers of the port's against each other or a refusal, and no number, the trace asks the same of the model as it writes and writes nothing where the model does not hold it.
- The pass's runs are a file a trace of its own writes, `tests/fixtures/pass-runs.json` ([tools/pass_trace.py](../tools/pass_trace.py) `--fixture`), generated and never edited by hand, a case a line under each table's name:
  the askings of the swarm at rest;
  the ticks heard of two LCD screens, one of each game;
  the askings of the two swarms placed, with the voices the first's come to in its level's bank and the silence of the second, whose level's bank keys nothing;
  the voice at one volume in the two banks that play each body;
  the voice of one asking under each game's index;
  the voice of each thing that ticks, of each game, by its body, its rate, its gains, whether it is sent to the reverb, its priority and its envelope words;
  the voices of askings of those made for an object at half scale, lower where the game's call lowers them;
  the voice of each asking at two sides, in front and, but for Oddysee's snores, for an object at half scale, which states the sides its routine hands the player then and the pitch where its routine changes it;
  the bodies eight banks play of what can be heard, of both games;
  and the frames of the grid a body's buffer is made of, to which the port adds its two frames of silence, with the rate.
  `tests/unit/soundmix.test.js`, `tests/unit/soundmix-objects.test.js`, `tests/unit/soundmix-pass.test.js` and `tests/unit/soundmix-voices.test.js` read the file and make every run in it, and `tools/tests/test_pass_trace.py` writes the file again and compares its bytes.
  Two of its tables are stated in the trace and not asked of a model.
  The sounds that can be heard (`HEARD`) are the port's, which the test holds to the effects `hearing.js` has a test for, and the trace writes nothing where one of them but the hum ticks in no bank of a game that carries it.
  Which envelopes the map plays (`MOVING`) is the map's rule, which the port's `moving` is held to, and the model is asked only that each one the map plays comes to its top and, within 32 frames of its attack's end, to rest no more than 8 under it, never to move again, or comes to its top within 32 frames of its key-on;
  of five attacks that rise (`RISING`) it is asked for the frame each ends at and its level at each point of the curve the map plays such a voice under, which the port's `rise` is held to, and of nineteen levels that move after an attack at its fastest (`SUSTAINED`), each over a body of so many frames, for the same of the curve such a voice is played under, the frames between two of its points halved as the port halves them, by the model's level at every frame where the port asks at each of its moves, which the port's `sustained` is held to.
  Which releases end no voice that goes round (`UNENDING`) is the map's rule too, ten words stated in the trace, and the model is asked of each whether its release brings a level at the top to none within the minute, which the port's `endless` is held to;
  and of the security orb's body, which goes round, the trace writes the frames of its grid and the two it comes again between, by the SPU's trace's reading, which the port's `bodyLoop` is held to.
- What the shipped rows and bodies cannot show is held over the tests' own.
  Each row the site ships keys one tone in a bank or none, a centred one, in a library that sounds nothing else, and no body it ships opens on a filter, holds a sample to sixteen bits or uses a filter past the fifth or a shift past nine, fourteen of them going round, each to come again by its third lap.
  So bodies and tones are made up for them.
  The SPU's trace makes up its bodies and its words (`BODIES`, `RULES` and the tables beside them) and the law's its tones, a tone as what sets it apart from the hum's, with its rows, volumes and pitches (`TONES` and the tables beside it), and the pass's three tones more, and each runs the model over them into its file.
  Of the SPU's trace's own, for `spu.test.js`:
  the decode of its body of every filter and shift, of the one a filter opens, of its body of samples held, of the one with sound past its end and of its two loops, lap by lap, with their voices at the pitches and the counts of frames it asks;
  the samples four loops come again between and the grid each is drawn onto, one's eighth lap its seventh and one's every other lap the same, with the grid of a body that ends and a loop refused, its ninth lap the first to come again;
  the shape of each body of flags alone and each refusal, of a body with no end, of a loop to no block of its own and of a flag unknown, which the model writes in hexadecimal;
  the interpolator, the counter's step and place and a voice's end, asked by numbers;
  and the envelope over 27 pairs of words of its own, a rule each, a phase's step and a level's multiply asked by numbers, a run of samples against as many single ones with a key-off and a mute, and its bodies heard round a loop, at a slow attack off the clock's none and muted at an end, with the frames seven voices of them sound for, to an end, to an envelope's none and for none.
  Of the law's trace's own, for `spu-law.test.js`:
  the pitch table in either game, a pitch read off it at words made up about it and refused where it is given none, a keyed pitch under each game's law, with the notes, the centres and the shifts that Exoddus's reads signed, a changed pitch, a player's pitch, a volume held from 10 and from Exoddus's 1, two thirds of a volume, what each game's call asks its player for over rows of an own volume made up, the volume and pan of two sides, a voice's sides under each law, the main volume's word, a pitch's rate and a word's gain, each a number or a refusal, over tones of a centre, a shift, a volume and a pan made up;
  a row of two tones, a tone whose pitch of none and of zero part, one that reads off the table as keyed, a row of an own volume past 127 with three tones the builds read apart, under each game, and one keyed at a pitch of none with what a browser plays of it;
  the games the model refuses as it refuses the ones the port is told of that it does not know;
  and what a browser plays of a voice altered, at another main volume, past the fastest pitch and of a side that is no fixed volume.
  Of the pass's trace's own, for `soundmix-pass.test.js`:
  the voices of a bank of two tones, of an effect of a row and a tone of its own at each volume and pitch asked, and of a panned tone at another main volume.
- What stays tied to nothing is what no model answers.
  In `spu.test.js`:
  the two frames of silence a grid ends on, which are the port's own, and a grid refused for a fineness that gives no pitch or for none handed, with the minute `lasting` follows a voice that goes round for.
  In `spu-law.test.js`: a word that is no number, a bank of no file or a sound the index does not carry, which is the port's silence, and the volume asked for a sound it does not carry.
  In `soundmix.test.js`, `soundmix-screens.test.js`, `soundmix-objects.test.js`, `soundmix-pass.test.js`, `soundmix-voices.test.js` and `soundmix-press.test.js`:
  the listener, the zoom's gain, what a pass hears, cuts and starts, the place each voice is given and the tick it is let go at, the one Mine of a screen that is heard and the ticks heard of a UXB, a Mine and a motion detector, the line a silence is given, the bank a path sounds through, the path a swarm is placed on with its camera, a sound the index does not carry or a bank of no file, the files of a bank's file whose tones are files alone and the channel a buffer is filled on, which are the map's own.
  The rule of who hears in `hearing.test.js` is read off the game with no model beside it, and `ui/audio.js`'s graph is held in a browser alone ([testing.md](testing.md)).
  Nor is a test of the port's held to what the two models hold and the port does not port, there being none:
  the game's call at two sides and its player at two sides, a row's block, program and note as Exoddus's build reads them, the change of every voice of a row's that a tone refused a voice brings, the library's hold on silent voices and a blank's hand-over to the SPU, and the two samples a key-on leaves the filter;
  the roll of a pitch is the brain kit's, held by the hint fly's runs and, over a span past a byte, by `tests/unit/kit.test.js`'s rolls, the model's `World.roll` on dice made up, which `voice_trace.py --fixture` writes to `tests/fixtures/roll-runs.json`.
- A change to how the console's voice or its SPU is read goes model first, then the check against the disc or the captures, then the file of runs written again by its trace, the SPU's, the law's, the pass's or the press's, and its diff read, and the port last.
