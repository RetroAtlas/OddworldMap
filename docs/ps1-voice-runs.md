# The runs the voice's port and the SPU's are held to

How the runs of the voice's model and the SPU's, over what the site ships and over the tests' own bodies and tones, are the numbers the sound's unit tests hold.
How the traces are built and what each file of runs holds is their docstrings' to say:
[tools/voice_trace.py](../tools/voice_trace.py), [tools/spu_trace.py](../tools/spu_trace.py), [tools/law_trace.py](../tools/law_trace.py), [tools/pass_trace.py](../tools/pass_trace.py), [tools/press_trace.py](../tools/press_trace.py) and [tools/pool_trace.py](../tools/pool_trace.py).
[ps1-voice.md](ps1-voice.md) and [ps1-spu.md](ps1-spu.md) have the two models and their checks.
[ps1-code.md](ps1-code.md) has the interpreter the checks run in and what every port shares.

## The runs the voice's port is held to

- The viewer's port of the two models is [js/engine/spu.js](../public/js/engine/spu.js) for the SPU's and [js/engine/voice.js](../public/js/engine/voice.js) for the voice's ([viewer-sound.md](viewer-sound.md) has what they port and what they leave out).
  [tools/voice_trace.py](../tools/voice_trace.py) prints the models' runs over the tables the viewer ships for a game, its index of its sound, which is to say it is that game's, the files of the banks it names, each to say it is that game's and that bank's, and the bodies they name, as JSON.
- Four readings in the tool are the map's and not the models'.
  - A bank is what a bank's file carries of one:
    the row's program alone, counting the tones listed for the row in their order, the bank's own volume and the program's whole and centred, the emit refusing a bank where they are not ([sound.md](sound.md)), the second bank opened, as a level's is after `MONK`, and a voice's body the file listed with its tone, the model naming a body by its number in a bank, which no bank's file carries, so that the file is that body is the emit's test to hold.
  - A call is the game's call at its row's own pitch, or at one, with the mono player beneath it, in a library that sounds nothing else, so the allocator gives every tone a voice of its own, where the page's pass gives each a place of its own.
  - A call's pitch is not the model's to roll:
    a brain of the viewer's settles a sound's pitch on dice of its own, which the hint fly's runs hold, so the model's player is handed what its roll came to, and for no pitch the ends at which it rolls nothing and changes no voice.
  - And what a browser plays of a voice is the page's arithmetic over the model's `rate`, `gain` and `main`:
    the voice's rate over the rate of the pitch its body's grid is drawn at, and each side's gain times the gain of the game's main volume.
- The runs a port is held to are files the traces write with `--fixture`, generated and never edited by hand, a case a line, the press's trace writing two, the file's name choosing which:
  a unit test reads a file and makes every run in it and the builder's test of its trace writes the file again and compares its bytes, so a model that moves without its file fails the builder's suite and a file that moves without its port the viewer's.
  How a press schedules its voices is the map's and no rule of the console's, so there the press's trace holds the page to itself, written a second time in another language;
  what it holds of the ports beneath a press is the models'.
  Where the test holds two answers of the port's against each other or a refusal, and no number, the trace asks the same of the model as it writes and writes nothing where the model does not hold it.
- What the shipped rows and bodies cannot show is held over the tests' own.
  Each row the site ships keys one tone in a bank or none, a centred one, in a library that sounds nothing else, and no body it ships opens on a filter, holds a sample to sixteen bits or uses a filter past the fifth or a shift past nine, fourteen of them going round, each to come again by its third lap.
  So bodies and tones are made up for them.
  The SPU's trace makes up its bodies and its words (`BODIES`, `RULES` and the tables beside them) and the law's its tones, a tone as what sets it apart from the hum's, with its rows, volumes and pitches (`TONES` and the tables beside it), and the pass's three tones more, and each runs the model over them into its file.
- What stays tied to nothing is what no model answers.
  - In `spu.test.js`:
    the two frames of silence a grid ends on, which are the port's own, and a grid refused for a fineness that gives no pitch or for none handed, with the minute `lasting` follows a voice that goes round for.
  - In `spu-law.test.js`: a word that is no number, a bank of no file or a sound the index does not carry, which is the port's silence, and the volume asked for a sound it does not carry.
  - In `soundmix.test.js`, `soundmix-screens.test.js`, `soundmix-objects.test.js`, `soundmix-pass.test.js`, `soundmix-voices.test.js` and `soundmix-press.test.js`:
    the listener, the zoom's gain, what a pass hears, cuts and starts, the place each voice is given and the tick it is let go at, the one Mine of a screen that is heard and the ticks heard of a UXB, a Mine and a motion detector, the line a silence is given, the bank a path sounds through, the path a swarm is placed on with its camera, a sound the index does not carry or a bank of no file, the files of a bank's file whose tones are files alone and the channel a buffer is filled on, which are the map's own.
  - The rule of who hears in `hearing.test.js` is read off the game with no model beside it, and `ui/audio.js`'s graph is held in a browser alone.
- Nor is a test of the port's held to what the two models hold and the port does not port, there being none:
  the game's call at two sides and its player at two sides, a row's block, program and note as Exoddus's build reads them, the change of every voice of a row's that a tone refused a voice brings, the library's hold on silent voices and a blank's hand-over to the SPU, and the two samples a key-on leaves the filter;
  the roll of a pitch is the brain kit's, held by the hint fly's runs and, over a span past a byte, by `tests/unit/kit.test.js`'s rolls, the model's `World.roll` on dice made up, which `voice_trace.py --fixture` writes to `tests/fixtures/roll-runs.json`.
- A change to how the console's voice or its SPU is read goes model first, then the check against the disc or the captures, then the file of runs written again by its trace, the SPU's, the law's, the pass's or the press's, and its diff read, and the port last.
