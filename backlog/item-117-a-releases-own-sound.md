# 117. A release's own sound

**Status:** open · after the live map's own sounds ([109](item-109-sound-effects.md)) · **Effort:** large:
some 19 to 34 commits by its sketch · **Where:** a disc machine with every release's discs for each census and emit, then the viewer

**Filed:** 2026-12-16, from a read of every release's discs made as the live map's own sounds were planned ([109](item-109-sound-effects.md));
the releases the site carries are [100](item-100-regional-releases.md)'s.

## What and why

A release in hand is silent: the setting's row says "Only the release the map is built on plays sound.", a card's press plays nothing and the live map sounds nothing.
A release's sound is the base's but for its voices and its rate: ten localized releases speak in banks of their own, and the releases sold in Europe run at 25 frames a second.
Heard, a release plays its own records at its own rate, in its own banks and voices, each sound held to its own census, on the cards, in the library and on the live map alike.

## Findings

Each release read by the emit's own reader (`sounds.read_sound`) and by the census (`tools/sound_calls.py`), beside the base:

| Release | Banks, sequence files, level records, preset | New sample bodies over the base's | Census rows of its own, addresses masked | Frames a second |
|---|---|---|---|---|
| Oddysee, USA Rev 1 and first pressing (`us-r1`, `us-r0`) | the base's | none | none; two of the base's menu rows absent in `us-r1` | 30 |
| Oddysee, Europe (`eu`) | the base's | none | 2, its rolling ball's; four menu rows absent | 25 |
| Oddysee, Japan (`jp`) | every one of the 12 banks its levels name differs, in the voices | 34, 91,200 bytes | none; two absent | 30 |
| Oddysee, France, Germany, Italy, Spain (`fr`, `de`, `it`, `es`) | every bank differs | 10, 19, 32 and 32: 36,032, 57,632, 106,288 and 105,440 bytes | Germany none, two absent; the others unrun | 25 |
| Exoddus, Europe (`eu`) | the base's, archive for archive | none | none: every row the base's, 25 with a RAM address moved | 25 |
| Exoddus, Japan (`jp`) | all 15 banks differ; a `TL` archive of its own | 48, 128,384 bytes | 25 (its Glukkon switches' speech, its Mudokons'), four absent | 30 |
| Exoddus, France, Germany, Italy, Spain (`fr`, `de`, `it`, `es`) | all 15 banks differ; a `TL` archive in France, Italy and Spain | 46, 52, 48 and 48: 110,032, 144,400, 124,080 and 132,528 bytes | Germany one, its "Stop it" at 127 and 90; the others unrun | 25 |

- Every release's tables of effects, sequences and classes, its paths and its factories are the base's in the census, and every executable's words around the pitch table differ from the base's only at places no carried tone reads:
  the indexes carry seven places, -131, -99, -83, -51, -38, -35 and -3, and the releases differ at -60 to -50, -41 to -39 and -12 to -10.
- The ten localized releases bring 1,036,016 bytes of new bodies over all their banks; the site would carry those its sounds key, most of them speech, some 0.6 to 1.0 MB.
- In a localized release every bank a level names differs, 12 in Oddysee and 15 in Exoddus; `MONK` is alike.

## Sketch

- **A release's census**:
  `tools/sound_calls.py --release <code>` writes `tools/data/sound_calls_{ao,ae}_<code>.json`, the rows a release has of its own and those of the base's it lacks, addresses masked, held by a reproducibility test as the base's census is;
  Exoddus Japan's 25 rows given entries or reasons;
  and what the census's pass takes for granted ([114](item-114-disc-checks-run-as-one.md)) measured on that release's discs.
  Two to four commits.
- **The emit for a release**:
  `build_map.py --release <code> --emit-sound` writes a release's index over the base's, naming the banks' files, the bodies and the sequences that differ and leaving the rest the base's.
  Three to five.
- **The page plays a release**:
  `data.js` loads a release's index, and a dataset's rate reaches the pass, the press and the sequencer, an engine frame at 25 a second being 1,764 of the SPU's samples and a blank 882;
  the release's silence lifts release by release.
  Three to five.
- **The English releases first**:
  Exoddus's European release, its sound the base's at 25 a second;
  Oddysee's two US pressings, the base's;
  its European release, the base's banks with a rolling ball of its own.
  Three to six.
- **The localized voices**: the ten releases' banks and bodies and Exoddus Japan's rows, a card's quoted speech saying what the line means while the voice speaks the release's language.
  Six to ten.
- **The live map on a release**: every statement of the live map held to each release's census and banks.
  Two to four.

## Decided

- **The localized releases' voices are carried**, some 0.6 to 1.0 MB of bodies over the ten:
  a release sounded in the base's voices would play what its console does not, as [111](item-111-every-sound-on-demand.md) rules out for a card, and one left silent would keep the setting's row and every card explaining why.
