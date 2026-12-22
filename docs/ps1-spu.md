# The PlayStation's sound chip

The model of the SPU's decoder, interpolator and envelope, held to a console's captures and to the asserts of its envelope, read off a pinned checkout of another project, and what holds its model of the reverb's network, which no capture reaches.
[ps1-voice-runs.md](ps1-voice-runs.md) has the runs the model's port is held to.
[ps1-code.md](ps1-code.md) has the interpreter the checks run in and what every port shares.

## The SPU's arithmetic and its check

- [tools/oddmap/spu.py](../tools/oddmap/spu.py) models what the SPU makes of a body, a pitch and a voice's two envelope words, which no disc holds and no code of a disc's computes:
  `block`, the 28 samples of a block after the two before it;
  `shape`, the block a voice ends on, whether it goes round from there and where to;
  `stream`, a body's samples as a voice decodes them, round a loop without end, and `decode`, the samples through the block it ends on with the sample a loop goes back to;
  `gauss`, the interpolator's sample of four, by the four places of its table that `taps` gives an index;
  `step`, `place` and `ends`, what a pitch adds to a voice's counter, the samples and the index a frame is drawn from, and the frame from which a voice that ends is silent;
  `voice`, a voice's frames at a pitch, before its level;
  `rate`, what a step of an envelope's phase adds to its level and how many samples apart its steps fall;
  `Envelope`, a voice's envelope from its first step on, a sample at a time by `tick` and over many by `run`, which passes over the samples between steps, with its `key_off` and its `mute`;
  `envelope`, the level each of a voice's frames is drawn at;
  `levelled`, a sample at a level, and `heard`, a voice's frames each at its level;
  `digest`, by which a run is to pin a body's samples or a voice's frames;
  and of the reverb, `Reverb`, its network over its work area a side's turn at a time, `outputs` and `unit`, the reverb at 44,100 Hz with its resampling and its output volume, and `response`, its linear answer to a sample of one.
  The interpolator's table is the model's constant, as the SPU's published description prints it, and so are the envelope's numbers and the reverb's taps and registers' names, which the reverb's test holds to [published.py](../tools/oddmap/published.py), the description's words apart from the model.
  [sound.md](sound.md) has the rules, each with what holds it.
- There is no routine to run beside it, so the model is held to a console's own voice.
  The SPU writes two of its 24 voices, each after its envelope and before its two sides, into a ring of 512 samples of its sound RAM, a sample a frame, and a program can read a ring back.
  The test suite of [nugget](https://github.com/pcsx-redux/nugget), the PlayStation library of the PCSX-Redux project, keeps 31 captures of one of them under `tests/spu/spu`:
  each the head of its ring, read once a test had keyed a body of 64 bytes at a pitch, its lead-in and one period of it, beside the sources that say which body and which pitch.
  They are that project's files, under the MIT licence, and nothing of them is in this tree:
  the check reads the captures and the sources off a checkout, the one `$ODDWORLD_NUGGET` names or else a sibling directory `nugget` of this repo, as the decomp's is found ([decomp.md](decomp.md)).
  The checkout is to sit on `NUGGET_COMMIT` in [tools/oddmap/paths.py](../tools/oddmap/paths.py), `d4bb0b024`, with nothing in the suite's folder changed, added or left out, or the check refuses it.
  A re-pin moves the constant, once the check passes at the new revision, with the id in this file and the counts below.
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
- [tools/spu_verify.py](../tools/spu_verify.py) reads the suite's sources for what each capture's test keys:
  the arrays of bytes they name, a body a test builds a block at a time, in a counted loop or call by call, the macros that write a test, and a voice keyed again at another pitch, with the two envelope words written by the call that keys a voice, which each call that uploads and keys is to make.
  Of the tests of the envelope it reads, through the macros the sources define, each capture's words, how many reads it takes, after which read it writes a key-off and every assert of its reads, a loop's round by round;
  and of the test of two voices its words, the delays between its key-ons, its run's poll, the lag it allows and how many steps it times.
  It evaluates the few forms of expression they use and refuses a form it does not know, as it does a capture that two tests key apart;
  a capture whose test keys its voice some other way is left unkeyed, which is an error only where its file exists.
- A capture is then compared sample for sample.
  Its first sample is the ring's newest, the SPU having come round to the ring's first place by the time it is read, so it is to be the voice 512 frames on.
  The samples after it are silence up to the model's first frame, whose place in the ring is looked for among the first sixteen, and the voice from there, each frame at the level the model's envelope gives the words ([sound.md](sound.md)).
  A capture that fits nowhere so is looked for as one taken long after its key-on, at every turn of the ring.
  And a body whose first block is filtered is tried with every two samples running of its own loop carried into the key-on, as a voice going round the body from a still filter decodes them until it stands where it stood a lap before:
  the suite uploads a body and waits before it keys it, and the voice it is about to key goes round the body meanwhile.
- A capture of the tests of the envelope is read as its test's helper reads it:
  the key-on serviced so many samples past the edge of the ring it follows, the envelope's first step four samples on, the level read where it leaves none and then at each later edge, every 512 samples, and a key-off written right after the read the test names.
  What a console leaves free is searched, every capture under the same timeline, as one start of a console holds every capture:
  the key-on's service 2 or 3 samples past the edge, the suite's test of a key-on's timeline having it 1.9 to 3.0 samples after the write that keys it and the helper writing that within a sample of the edge;
  a read at an edge finding that edge's own sample stepped or not;
  a key-off taking effect 1 to 7 samples past the edge of the read it is written after;
  and the clock every voice's steps fall by at each of 32 places at the edge, which tells every place of a period of up to 32 samples, the longest a capture changes phase at;
  a slower attack's steps are read from where its first falls, wherever the clock puts that.
  The model agrees where one timeline holds every assert of every capture.
  The test of two voices is run as its own run takes it:
  the delays its test lists, in the timer's ticks at 768 to a sample, the one number the tool adds, each voice serviced on the first even sample at least two past its key-on, both polled at its run's interval, the later first, and the lag from each of the later's steps back to the earlier's latest held to the bound its asserts give, at each of 32 places of the clock in a period of 32 samples.
- A run's lines count the captures the model has in every sample and their samples, with how many are not silent;
  where the first frame stands;
  the envelope words they are keyed at, with the levels they give;
  the pitches, with how many of the interpolator's indices and of its table's words they walk;
  the filters, shifts and flags of the blocks the sounding frames have come to;
  the captures with a frame past a loop's jump, with one past a jump back to a block after the first, and with an end without repeat;
  and the captures with two samples carried in, with how many of those pairs are the last two of a word of four.
  A capture that differs is named with how many of its samples do where the model fits best, and with the first of them.
  Then the captures of the tests of the envelope and their asserts, how many timelines hold every one and where in them the key-on is serviced, a key-off takes effect, a read at an edge finds that edge's sample and the clock stands, a capture no timeline holds being named with the read it misses where it misses fewest;
  and the runs of the test of two voices, how many of the later voice's steps a run checks at the fewest and the greatest lag, beside what its asserts allow.
- `python3 tools/spu_verify.py` takes the checkout from `$ODDWORLD_NUGGET` or beside the repo, or from `--checkout`, and exits non-zero where a capture differs or will not be read, where no timeline holds every assert of the tests of the envelope, or where a run of two voices misses its asserts;
  `--each` lists every capture.
  The tests of the envelope are spread over the machine's cores.
  The check runs at the pinned revision.
  There the model has all 31 captures, 4,128 samples of which 3,762 are not silent:
  29 from a key-on, the first frame seven frames into the ring in 26 and six in 3, one taken long after its key-on and one silent;
  every one keyed at 0xF and 0x1FC0, a voice's level none for two frames, then 0x3800, 0x7000 and 0x7FFF and 0x3FFF from the sixth on;
  seven pitches, sixteen indices and 64 words;
  filters 0 to 7 and 15, every shift, and flags 0 to 4 and 6;
  a frame past a loop's jump in 29, in one of them a jump back to a block after the first, and an end without repeat in one;
  and two samples carried in in four, each time the last two of a word of four.
  Of the tests of the envelope, 376 of the 896 timelines hold all 690 asserts of the 39 captures, 421 of them exact:
  the key-on serviced 2 and 3 samples past the edge, a key-off taking effect 1 to 4 samples past the edge of the read it is written after, a read at an edge finding the edge's own sample stepped and not, and the clock at every one of 32 places in a period of 32 samples.
  The 8 runs of two voices, keyed 2, 5, 11 and 21 samples apart at attack shifts 15 and 16, each check 8 of the later voice's steps, 4 asserted, at no lag at all, 700 of the timer's ticks asserted, at every place of the clock.
- What a pass leaves open.
  Of 290 single changes to the model's decoder and interpolator the check fails on 248.
  The 42 it passes are what the captures do not reach and what the check never asks of the model:
  a pitch's hold, their greatest pitch being 0x3000, with a pitch's bits past sixteen and its lowest, every one of theirs being even;
  the index's low four bits;
  under a shift past twelve, a nibble whose top bit is clear read as one in place of none, which their level halves away;
  which of several blocks flagged 4 a loop goes back to, a block flagged both to start and to end, and the three refusals, no body of theirs being flagged so;
  what a filter that has decoded nothing holds, none of theirs being so where a filter reads it;
  an end at any pitch but 0x1000, the other reading [sound.md](sound.md) names among them;
  and `decode`, the place a loop goes back to, `digest`, a voice asked for with no count of frames, and the silence it is given past its end.
  `tools/tests/test_spu.py`, which needs no checkout, fails on 289 of the 290, and the one neither fails on cannot show: a block's slice run on past the sixteen bytes that are all a block reads.
  Of 80 single changes to the envelope the check fails on 53, the captures on 20 of them, the asserts on 47 and the test of two voices on 4.
  The 27 it passes are what neither reaches and what the check never asks of the model:
  a rate of all ones stepping past the asserts' 0.17 seconds, an attack of all ones stepping, a release of shift 31 stepping and a shift of 31 never stepping whatever its field, none of which an assert keys;
  an exponential rise from 0x6000 rather than past it, one slowed otherwise under shift 12, six ways, and a period held to 0x4000 samples, which no assert reaches either;
  an attack handed over a step short of the top, no assert reading a slow attack's end;
  a key-off left unheard in the attack or the decay, the asserts keying off from the sustain alone;
  the decay, the sustain or the release counting its steps from its own start, each alone and the three together, which is the published description's count of a voice's own and which the asserts pass as they pass the one clock, so that past the attack nothing tells the two apart;
  the mute, three ways, a key-off a frame late and no mute where a voice ends, which no test of the envelope and no sample of the captures shows, the samples being none where the mute falls;
  and the clock a sample on and the first step three or five samples after the key-on's service, which the search takes up.
  The asserts hold the first step at 5 to 9 samples past the edge alone, so that with the service 2 or 3 samples past it the first step passes anywhere from 2 to 7 samples after the service, and fails at 1 and at 8;
  the four stand on the suite's test of a key-on's timeline alone.
  `tools/tests/test_spu_envelope.py` with `test_spu.py`, needing no checkout, fails on 79 of the 80, and the one neither fails on cannot show:
  the mute `heard` hands the envelope, where the samples are none.
  Of 70 single changes to the check's reading of the tests of the envelope, its search of the timelines, its run of the test of two voices and its verdicts, the two test files fail on 66 and the check at the pin on 17, and the 4 neither fails on change nothing at the pin or in what the tests give:
  a macro written out with no space about it, which runs no two words together there;
  the two voices serviced off the grid of two samples, which step on the same samples wherever each is serviced, the clock being one;
  their lag bounded at twice its bound, no later step falling between the two;
  and the later voice polled before its key-on, when it has run no sample.
  Of 385 single changes to the check's reading and comparing of the captures the suite fails on 361, and the 24 it passes change nothing that is compared:
  the frames a capture taken late is looked for at, moved by one, the bound on a loop's laps, the order the sources and the pairs are tried in, defaults that read as none either way, a frame worked out past the last compared, and the like.
- What it does not hold:
  that the captures and the asserts are a console's;
  the samples from a key-on to its service;
  the rules of the envelope nothing reaches, which [sound.md](sound.md) names, and where the clock every voice's steps fall by stands, every place of it holding;
  a voice's two sides, the reverb and the mix, which lie past the ring;
  noise, a pitch modulated by another voice and a sweep, which no capture keys;
  and that a body, a pitch or a pair of envelope words of the discs' is among what the captures and the asserts reach, their bodies being 64 bytes made for the tests and no exponential attack among their words under shift 12, where every tone the site ships rises at shift none.
- `tools/tests/test_spu.py` holds the model to blocks, bodies and voices worked by hand, the tool's reader to sources and captures written in the test, its run to a folder of captures into which a model's voice is written as a console's ring would hold it, at the envelope words the suite keys it at, each then told a lie, and the pin to checkouts made on the spot;
  where a checkout is found it runs the check itself.
  `tools/tests/test_spu_envelope.py` holds the envelope to words, levels and clocks worked by hand and a run of samples to as many single ones, the tool's reader of the tests of the envelope to sources written in the test with the forms it refuses, the reads it takes to timelines worked by hand, its search and its lines, and the test of two voices to a run on the one clock and on a clock of each voice's own, with its verdict to one run that misses among many that hold;
  where a checkout is found it runs both.
  They guard the model against a slip; only the captures and the asserts prove it.
  `tools/tests/test_spu_reverb.py` holds the model of the reverb, the description's rules and the model's own choices alike, over the preset the discs set and presets made up.
  Of the description's:
  the taps and the registers' names, word for word, the work area and its wrap, a write's hold, the order of a turn's reads and writes, the reflections, the early echo and the all-pass filters, the reverb off and a side's turns.
  Of the model's:
  a side's input taken up to its turn, its output cut by its volume, doubled and back at unity and never held, a product's cut and a sum's width, an address past a whole ring, the first sounds of the presets made up, the response with where it ends, and what the model gives of the captures' suite's readout and of Studio Large, a loud low burst through it and its response on either side and turn, the numbers a port is to be held to.
  Of 71 single changes to the network it fails on 70, and the one it passes changes nothing: the reflections reckoned with the reverb off, which writes nothing either way.
  The reverb rests on the published description, no capture of a console's being kept ([sound.md](sound.md)).
