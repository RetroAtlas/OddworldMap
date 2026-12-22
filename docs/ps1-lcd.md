# The PlayStation's LCD screens

How the LCD screens' port is held to the discs' own code:
their constructor and update, found by their shape and run beside the model of them over every overlay, placed screen and message, and how the model's runs are the numbers its port's unit test holds.
[ps1-code.md](ps1-code.md) has the interpreter the checks run in and what every port shares.

## The LCD screens' update and its check

- [tools/oddmap/lcd.py](../tools/oddmap/lcd.py) models an LCD screen as far as its sound:
  its constructor, its update, and the two routines of the executable's the update stands on, the measure of a character and the cut of a message at the panel's right edge.
  A `World` is what a screen shares with the game (the left edge of the camera's screen in 16.16, the switches written on, the sounds asked for, each as the game's call is handed it, and the dice with the cursor every roll of the engine's moves), a `Screen` one as its constructor leaves it over a record, on its fixed message with nothing stepped and no place cut, and `update` a tick:
  the message stepped, its next character taken once the step has carried one off, or at its end the next message, a pick of the dice and the fixed one by turns, through the other palette;
  then the message cut, and the sound asked where the cut has moved and stands on no space, by Exoddus at every other move.
  A message lies where its overlay holds it, so the model is handed each with its address: the cut is an address, and ids of one text, every blank one among them, are one place.
  The font's widths and the dice are a disc's own.
  [format-gotchas.md](format-gotchas.md) has where the decomp's cut and tick are the PC build's.
- What the console reads out of whatever lies there the model refuses:
  a message's id off the table and a place in no message;
  a code whose entry lies past the font's table, which is a button code past the twelve the font draws;
  a switch off the table's 256;
  and a pick between ids 256 or more apart, for which the engine's roll takes two bytes of the dice.
  The render is not modelled, nor the event that ends a screen's life.
- No address is written down.
  `lcd.code` starts at the table of messages, which `lead_place` in messages.py finds by its strings:
  of the routines that load a word of it by an index, the update is the one a table of virtual functions names and the constructor the one that builds that table's address.
  The update's calls are the executable's, told by their order:
  the event query, the roll of the dice, in Exoddus the query of a switch, the measure of a character, the cut of a message and the game's call for a sound;
  the one word it loads from outside the overlay is the pointer to the screen manager.
  The constructor's are its base's constructor, the two set-ups of its font, the room for a palette, which the second set-up asks for first, a picture's hand-over, the query of a switch where the update has one, the measure, and the list it joins.
  The roll, the measure and the query call nothing;
  the cut calls one routine, the product;
  the sound calls one, the engine's player, whose calls are the roll, the library's key-on and then its change of a voice's pitch, and whose one word loaded is where its sounds are kept;
  the byte the roll loads by name is the dice's cursor, and the switch states are the table the query loads a signed byte from by an index.
  A shape that is off is refused by naming the part.
  Eight of Oddysee's overlays hold the routines and ten of Exoddus's, fifteen files over its two discs, and in each they are the same code once addresses are masked;
  the check runs the ones the paths load, which leaves out Oddysee's `C1.OVL`, named by no path's record.
- [tools/lcd_verify.py](../tools/lcd_verify.py) runs the two side by side, a screen at a time, each in the memory the disc loads.
  The constructor runs over a record's own bytes with its base's constructor and its font's two set-ups beneath it, which is what hands the font its table of glyphs, and the update runs with the executable's measure, cut and product, the engine's roll of the dice, Exoddus's query of a switch over the switch states the tool writes, and the game's call for a sound with the engine's player beneath it, so that a roll made on the way to a voice would move the cursor.
  Answered are the event, with none;
  the library's key-on, with one voice, and its change of a voice's pitch, which a run is to ask for none;
  the room for a palette, with a rect of the tool's, another for each of the two a screen asks for;
  and whatever else the constructor and the three beneath it call, the font's resource, the upload of its picture and the lists.
- After the constructor and after every tick it compares every field the model names:
  the place of the message's first character still shown, the place it was last cut at, the step, the measure of that character, whose turn the next message is, Exoddus's word, which of its two palettes the font draws through, the dice's cursor, and what the game's call for a sound is handed, the effect's number, a volume of none and no object, or in Exoddus a scale of one.
  The first thing that differs, or that the model refuses, is named with its screen and tick.
  And the update is held to store nowhere in the screen but in those fields.
- A run is every overlay the paths load that holds the routines, each with its disc's executable, over every screen the game places, 45 and 64, read off the path chunks with the camera whose list holds each.
  A screen is built under the left edge of its own camera's screen and ticked `--ticks` times, 4,000 unless told, from a place of the dice drawn from `--seed`, which shows it its fixed message, the picks its dice make and the fixed one again.
- What placed screens do not reach is put there by hand.
  Each message of the table that holds a text is shown twice through, alone on a screen as wide as one of the placed ones, so that every message is cut whatever places it.
  A range of ids lies the wrong way round, and a first pick is of the dice's last byte, after which the cursor comes round.
  A panel is a screen wide, wider than a message's lead, so that the cut lands on a letter as a message begins, and another has no width.
  A camera stands half a unit right of its screen's and a quarter left of it, where the two edges are cut apart, then left of the path's origin, and past the panel;
  and Oddysee's screen manager takes an offset from its camera's place, which moves both edges alike.
  In Exoddus a screen's switch is written on from its start and as it runs, and a screen stands on the switch that always reads on, on the switch of none written on, and on the table's last.
  And a message is made up of every code the font's table answers, opening on a glyph as no message of the table does:
  every code the measure reads as a glyph and the cut does not, every button, and what both space.
- An overlay's line counts its screens placed and made up, their ticks, the messages begun and how many of the table's texts are among them, the moves of the cut, how many of them asked for the sound and how many of those at a message's end, the moves onto a space, the ones on an even move, which Exoddus leaves unasked, and the bytes of the dice rolled.
  It names the volume the engine's player hands the library's key-on for each asking, which is compared with nothing: 13 a side in Oddysee and 6 in Exoddus, each its row's own.
- `python3 tools/lcd_verify.py --game AO`, or `AE`, takes the discs from the builder's variables or from `--disc`, spreads the screens over the machine's cores and exits non-zero where an overlay differs or will not run;
  `--overlay` narrows it and `--ticks` shortens the placed screens' runs.
  Oddysee's disc is 1.7 billion instructions and Exoddus's two are 6.8 billion.
  Every disc of [releases.json](../tools/data/releases.json) has been run, as the driver's record of what ran has it ([ps1-code.md](ps1-code.md#every-check-over-the-discs)), and each agrees in every overlay but the two Japanese releases', whose executables measure and cut by codes of their own, which the model does not take:
  Abe a GoGo's finds a code's entry 8 below it rather than 31, over 191 codes from 0x21 rather than 143, and from 224 on 209 below it, and Abe '99's at the code itself.
  The viewer asks no tick of a font that reads its codes its own way, and no release sounds.
- What a pass leaves open.
  The model's refusals stand where the console reads on, and no screen of a disc whose codes it takes reaches one.
  Two numbers of the cut are the executables' code and nothing a font of the discs can tell from its neighbour:
  the last code it prints, `z`, which with its gap is as wide as a space in both fonts, and how far past its code Oddysee's finds a button, every entry from 92 to 144 being 9 wide.
  And the right edge is cut to 32 bits, which a camera 32,768 units from its panel would show and none stands so.
- What it does not hold:
  that a path's overlay builds a screen at all, which is its factory table's matter, the census's tables having six of Oddysee's 45 on a path whose factories build none;
  when a screen's first update comes;
  the event that marks it dead, which the update asks for before all else and the check answers with none, and that the fourth routine of its table marks it dead at every screen change, run once on the three base discs by a script that is no check in the tree;
  the render, and with it the colours it rolls, three rolls for each glyph it draws, read off both executables' draw and not run;
  where a camera stands, the check taking the left edge the builder's geometry gives a screen, any whole place changing nothing;
  what the library makes of the key-on, which is the voice's check's;
  and that the tables the viewer ships are the disc's, which is the build's.
- `tools/tests/test_lcd.py` holds the model to screens worked by hand over a font and messages of its own, `code` to a synthetic overlay and executable and their refusals, and the check's run to a console that answers as the model does and is told a lie at a time.
  They guard the model against a slip; only the disc proves it.

## The runs the LCD screens' port is held to

- [tools/lcd_trace.py](../tools/lcd_trace.py) prints the model's runs over the tables the viewer ships for a game, as JSON.
  Given the game alone it watches every screen that shows anything, for `--ticks` ticks each, 2,400 unless told:
  `screens`, how many those are, `dark`, how many show nothing, which the map draws none of, `asked`, the askings of them all, and `sum`, folded over every asking's tick and then each screen's count of them, in the order the map holds the screens.
  Given a level, a path and a screen's place among the path's objects it prints that screen's run:
  `messages`, each message it shows by the first id of its text and the ticks it lasts, `sum`, folded over its step and its place in the message after every tick, `rolls`, folded over the dice's cursor after every tick, `dice`, where the cursor ends, and `sounds`, under the word the screen's sound goes by, every asking by its tick and the volume the game's call is handed.
- Five readings in it are the map's and live in the tool, not the model.
  A screen rolls from a cursor of its own, started on its place among its path's objects, where the console has one cursor that everything moves.
  After each update that cursor moves three bytes for every glyph the map draws of the screen, the colours its render rolls:
  every character from the message's place that the measure reads as a glyph, while its pen lies short of the panel's right edge.
  The switches are a fresh game's, none written on.
  The camera stands at the path's origin.
  And a message lies where the text before it ends, every id of one text in one place, which `lcd_verify.py` refuses an overlay for laying otherwise.
  The word a run's sounds stand under is the tool's as well, the decomp's for the effect the engine numbers.
- `tests/unit/lcd.test.js` holds the viewer's brain to such runs:
  its `run(game, level, path, place, ticks)` is `lcd_trace.py <game> <level> <path> <place> --ticks <ticks>` and its `sweep(game, ticks)` is `lcd_trace.py <game> --ticks <ticks>`, with `messages`, `sum`, `rolls`, `dice`, `sounds`, `screens`, `dark` and `asked` meaning the same on both sides.
  The test reads a screen's askings through `resolveSounds`, a tick at a time ([viewer-sound.md](viewer-sound.md)).
- The runs are a file the trace writes, `tests/fixtures/lcd-runs.json` (`--fixture`), generated and never edited by hand:
  four screens' runs (`RUNS`), each by what it shows, and each game's screens watched for 1,500 ticks.
  The tests read the file and make every run in it, and `tools/tests/test_lcd.py` writes the file again and compares its bytes, so a model that moves without its file fails the builder's suite and a file that moves without its port the viewer's.
  `rolls` folds the cursor after every tick because where it ends hides a roll that differs and is made up later.
- What the port's tests hold over a font and a table of their own is tied to nothing, the port's arithmetic on inputs no disc holds:
  the made-up screens' ticks, a release's font, under which the brain asks for nothing, and the text effect, the render being unmodelled.
- A change to how the console's LCD screens are read goes model first, then the check against the discs, then the file written again and its diff read, and the port last.
