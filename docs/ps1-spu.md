# The PlayStation's sound chip

The model of the SPU's decoder, interpolator and envelope, held to a console's captures and to the asserts of its envelope, read off a pinned checkout of another project, and what holds its model of the reverb's network, which no capture reaches.
How the model and the check are built is their docstrings' to say: [tools/oddmap/spu.py](../tools/oddmap/spu.py) and [tools/spu_verify.py](../tools/spu_verify.py).
[ps1-voice-runs.md](ps1-voice-runs.md) has the runs the model's port is held to.
[ps1-code.md](ps1-code.md) has the interpreter the checks run in and what every port shares.

## The SPU's arithmetic and its check

- [tools/oddmap/spu.py](../tools/oddmap/spu.py) models what the SPU makes of a body, a pitch and a voice's two envelope words, which no disc holds and no code of a disc's computes.
  The interpolator's table is the model's constant, as the SPU's published description prints it, and so are the envelope's numbers and the reverb's taps and registers' names, which the reverb's test holds to [published.py](../tools/oddmap/published.py), the description's words apart from the model.
  [sound.md](sound.md) has the rules, each with what holds it.
- There is no routine to run beside it, so the model is held to a console's own voice.
  The SPU writes two of its 24 voices, each after its envelope and before its two sides, into a ring of 512 samples of its sound RAM, a sample a frame, and a program can read a ring back.
  The test suite of [nugget](https://github.com/pcsx-redux/nugget), the PlayStation library of the PCSX-Redux project, keeps 31 captures of one of them under `tests/spu/spu`:
  each the head of its ring, read once a test had keyed a body of 64 bytes at a pitch, its lead-in and one period of it, beside the sources that say which body and which pitch.
  - They are that project's files, under the MIT licence, and nothing of them is in this tree:
    the check reads the captures and the sources off a checkout, the one `$ODDWORLD_NUGGET` names or else a sibling directory `nugget` of this repo, as the decomp's is found ([decomp.md](decomp.md)).
  - The checkout is to sit on `NUGGET_COMMIT` in [tools/oddmap/paths.py](../tools/oddmap/paths.py), `d4bb0b024`, with nothing in the suite's folder changed, added or left out, or the check refuses it.
    A re-pin moves the constant, once the check passes at the new revision, with the id in this file.
- The same folder holds the suite's tests of the envelope, which read a voice's level as the SPU reports it, a sample at a time.
  `spu-adsr.c` keys a voice at a pair of envelope words, reads its level where it leaves none and then once each lap of the ring, and asserts of the reads:
  39 captures that keep no file, 690 asserts, each a level read exactly or within a band of two samples' travel of the envelope, the band the suite's own sources give it.
  `spu-adsr-grid.c` keys two voices 2 to 21 samples apart at a slow attack and asserts that the later one steps within a sample of the earlier's steps.
- The captures are a console's on that repository's word.
  Its workflow runs the suite on consoles every night, and that run compares 14 of the 31 with what the console then gives, each from past its lead-in on and at any turn of the ring, so no key-on.
  The other 17, the decoder's edges, its sources call hardware-owned, and they are compared only under a build flag that none of its scripts sets.
  What speaks for all 31 here is that one model has every sample of every one, the lead-ins among them, where the published arithmetic misses over a thousand.
  Of the tests of the envelope it says the same:
  by its history their numbers were read off one console and their bands widened on two more, it names four models of console they pass on, and the nightly run passed every one of them on the three nights with a verdict before the pin, their sources the pin's.
- [tools/spu_verify.py](../tools/spu_verify.py) reads the suite's sources for what each capture's test keys.
- What a console leaves free of a test of the envelope is searched, every capture under the same timeline, as one start of a console holds every capture:
  the key-on's service 2 or 3 samples past the edge, the suite's test of a key-on's timeline having it 1.9 to 3.0 samples after the write that keys it and the helper writing that within a sample of the edge;
  a read at an edge finding that edge's own sample stepped or not;
  a key-off taking effect 1 to 7 samples past the edge of the read it is written after;
  and the clock every voice's steps fall by at each of 32 places at the edge, which tells every place of a period of up to 32 samples, the longest a capture changes phase at;
  a slower attack's steps are read from where its first falls, wherever the clock puts that.
- `python3 tools/spu_verify.py` takes the checkout from `$ODDWORLD_NUGGET` or beside the repo, or from `--checkout`, and exits non-zero where a capture differs or will not be read, where no timeline holds every assert of the tests of the envelope, or where a run of two voices misses its asserts;
  `--each` lists every capture.
  The check runs at the pinned revision.
- What a pass leaves open:
  - of the decoder and the interpolator, what the captures do not reach and what the check never asks of the model:
    - a pitch's hold, their greatest pitch being 0x3000, with a pitch's bits past sixteen and its lowest, every one of theirs being even;
    - the index's low four bits;
    - under a shift past twelve, a nibble whose top bit is clear read as one in place of none, which their level halves away;
    - which of several blocks flagged 4 a loop goes back to, a block flagged both to start and to end, and the three refusals, no body of theirs being flagged so;
    - what a filter that has decoded nothing holds, none of theirs being so where a filter reads it;
    - an end at any pitch but 0x1000, the other reading [sound.md](sound.md) names among them;
    - and `decode`, the place a loop goes back to, `digest`, a voice asked for with no count of frames, and the silence it is given past its end.
  - Of the envelope, what neither the captures nor the asserts reach and what the check never asks of the model:
    - a rate of all ones stepping past the asserts' 0.17 seconds, an attack of all ones stepping, a release of shift 31 stepping and a shift of 31 never stepping whatever its field, none of which an assert keys;
    - an exponential rise from 0x6000 rather than past it, one slowed otherwise under shift 12, six ways, and a period held to 0x4000 samples, which no assert reaches either;
    - an attack handed over a step short of the top, no assert reading a slow attack's end;
    - a key-off left unheard in the attack or the decay, the asserts keying off from the sustain alone;
    - the decay, the sustain or the release counting its steps from its own start, each alone and the three together, which is the published description's count of a voice's own and which the asserts pass as they pass the one clock, so that past the attack nothing tells the two apart;
    - the mute, three ways, a key-off a frame late and no mute where a voice ends, which no test of the envelope and no sample of the captures shows, the samples being none where the mute falls;
    - and the clock a sample on and the first step three or five samples after the key-on's service, which the search takes up.
      The asserts hold the first step at 5 to 9 samples past the edge alone, so that with the service 2 or 3 samples past it the first step passes anywhere from 2 to 7 samples after the service, and fails at 1 and at 8;
      those stand on the suite's test of a key-on's timeline alone.
  - `tools/tests/test_spu.py` and `tools/tests/test_spu_envelope.py`, which need no checkout, fail on each of those, and what neither they nor the check fails on cannot show:
    a block's slice run on past the sixteen bytes that are all a block reads, and the mute `heard` hands the envelope, where the samples are none.
- What it does not hold:
  that the captures and the asserts are a console's;
  the samples from a key-on to its service;
  the rules of the envelope nothing reaches, which [sound.md](sound.md) names, and where the clock every voice's steps fall by stands, every place of it holding;
  a voice's two sides, the reverb and the mix, which lie past the ring;
  noise, a pitch modulated by another voice and a sweep, which no capture keys;
  and that a body, a pitch or a pair of envelope words of the discs' is among what the captures and the asserts reach, their bodies being 64 bytes made for the tests and no exponential attack among their words under shift 12, where every tone the site ships rises at shift none.
- `tools/tests/test_spu_reverb.py` holds the model of the reverb, the description's rules and the model's own choices alike, over the preset the discs set and presets made up.
  The reverb rests on the published description, no capture of a console's being kept ([sound.md](sound.md)).
