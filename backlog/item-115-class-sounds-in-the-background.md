# 115. A creature's own sounds in the background

**Status:** closed · rejected:
a card plays a creature's moment at the numbers in front whichever record it was opened from, and a moment is parted for the background only where the live map sounds it · **Effort:** n/a · **Where:** n/a · **Filed:** 2026-12-11, from a review of the change that let a Slig in the background be heard on the map

## What was proposed

A creature's speech, steps and cries go through a routine of its own class, and most of those routines play an object drawn at half scale, one standing in the background, by a rule of their own:
Oddysee's Slig is played at half its row's volume and then two thirds of that, Exoddus's at two thirds, and an Exoddus Slog keeps its volume and is played 1,524 higher.
A card's call of such a routine states what the routine hands its player, and nearly all state it for an object in front.
So "Runs" on a Slig's card plays 60 a side in Oddysee whichever Slig the card was opened from, where the console plays a Slig in the background at 20.

The catalogue parts a moment by scale wherever a main table's call is handed its object's scale or a type's own code makes its call at other numbers in the background:
an entry held to the records in front beside one in the background, each pair held by `tests/unit/soundcards.test.js` and `tests/unit/soundcards-census.test.js`.
A class's call can say `half` too, and then states the routine's own numbers at half scale; the first to say so were a Slig's step and turn in both games and an Exoddus Greeter's laugh.

Either form would have a card play a creature's moment as the console plays it for a creature in the background.

**Two entries a moment**, as those are:
the entry held to `{"scale": 0}` and beside it one with `-in-the-background` on its id held to `{"scale": 1}`, its class's calls saying `half` at the numbers `python3 tools/class_trace.py <game> <routine> <word> --scale half` prints.
Every test that holds the pairs holds these, and a brain states the entry in the background as it states any card's call.
The cost is what a visitor reads:
a type's card lists every entry of its type whichever record it was opened from, so the Exoddus Mudokon's grows by 36 lines that differ from their neighbours in loudness alone, and the libraries of the games' sounds by some two hundred between them.

**One entry, two scales**:
a class's call states its numbers in the background beside those in front, and a card plays a sound at the scale of the record it was opened from, as it already voices a pitch a record's field holds in that record's voice.
The lists stay as they are and a card opened from a creature in the background sounds as that creature does.
It is a second form for one fact, though: the pairs there are would fold into it or stand beside it, and the tests that hold the pairs would be written again for it.

## Findings

Counted with those five calls parted and no other class's, over the catalogue and the placed records by the catalogue's own rule of which records make an entry (`placesOf`), each entry then run through the model of the class routines at half scale (`held_to` in `tools/tests/test_class_literals.py`, with `half` set on its class's calls):

- 406 entries state at full scale a class's call that is handed its object.
  No record in the background makes 190 of them: the hero's, an Oddysee Slog's and Paramite's and the crawling Slig's among them.
- Records in the background make the other 216, and the model answers every one of them otherwise there:
  65 of Oddysee's (Slig 24, Mudokon 23, Scrab 10, RingMudokon 8) and 151 of Exoddus's (Mudokon 36, Slig 29, FlyingSlig 19, Slog 19, Fleech 15, Paramite 14, Scrab 10, Glukkon 5, Greeter 4).

## Rejected

A card need not offer every moment of its creature in the background as well: some two hundred buttons that differ from their neighbours in loudness alone are more than the cards are for.
They stay as they are, a moment's entry stating its routine's numbers for an object in front.

The live map is where a creature in the background is heard as the console plays it.
A brain states a moment for a creature standing there at the routine's own numbers at half scale, so each moment the map sounds in the background is parted as it is written, in the two-entry form, the numbers the model's and no disc needed ([109](item-109-sound-effects.md));
a moment that waits on Abe keeps its one entry.
