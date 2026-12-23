# The PlayStation's LCD screens

How the LCD screens' port is held to the discs' own code:
what the model refuses, what its check takes to run and the releases it parts from, what a pass of it leaves open and what it does not hold, and which readings of the runs its port's unit test holds are the map's.
How the model, the check and the trace are built is their docstrings' to say:
[tools/oddmap/lcd.py](../tools/oddmap/lcd.py), [tools/lcd_verify.py](../tools/lcd_verify.py) and [tools/lcd_trace.py](../tools/lcd_trace.py).
[ps1-code.md](ps1-code.md) has the interpreter the checks run in and what every port shares.

## The LCD screens' update and its check

- A message lies where its overlay holds it, so the model is handed each with its address: the cut is an address, and ids of one text, every blank one among them, are one place.
  [format-gotchas.md](format-gotchas.md) has where the decomp's cut and tick are the PC build's.
- What the console reads out of whatever lies there the model refuses:
  a message's id off the table and a place in no message;
  a code whose entry lies past the font's table, which is a button code past the twelve the font draws;
  a switch off the table's 256;
  and a pick between ids 256 or more apart, for which the engine's roll takes two bytes of the dice.
  The render is not modelled, nor the event that ends a screen's life.
- An overlay's line names the volume the engine's player hands the library's key-on for each asking, which is compared with nothing: 13 a side in Oddysee and 6 in Exoddus, each its row's own.
- `python3 tools/lcd_verify.py --game AO`, or `AE`, takes the discs from the builder's variables or from `--disc`, spreads the screens over the machine's cores and exits non-zero where an overlay differs or will not run;
  `--overlay` narrows it and `--ticks` shortens the placed screens' runs.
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

## The runs the LCD screens' port is held to

- Five readings in the trace are the map's and live in the tool, not the model.
  A screen rolls from a cursor of its own, started on its place among its path's objects, where the console has one cursor that everything moves.
  After each update that cursor moves three bytes for every glyph the map draws of the screen, the colours its render rolls:
  every character from the message's place that the measure reads as a glyph, while its pen lies short of the panel's right edge.
  The switches are a fresh game's, none written on.
  The camera stands at the path's origin.
  And a message lies where the text before it ends, every id of one text in one place, which `lcd_verify.py` refuses an overlay for laying otherwise.
  The word a run's sounds stand under is the tool's as well, the decomp's for the effect the engine numbers.
- `tests/unit/lcd.test.js` holds the viewer's brain to the trace's runs:
  its `run(game, level, path, place, ticks)` is `lcd_trace.py <game> <level> <path> <place> --ticks <ticks>` and its `sweep(game, ticks)` is `lcd_trace.py <game> --ticks <ticks>`, with `messages`, `sum`, `rolls`, `dice`, `sounds`, `screens`, `dark` and `asked` meaning the same on both sides.
- The runs are a file the trace writes, `tests/fixtures/lcd-runs.json` (`--fixture`), generated and never edited by hand.
  The tests read the file and make every run in it, and `tools/tests/test_lcd.py` writes the file again and compares its bytes, so a model that moves without its file fails the builder's suite and a file that moves without its port the viewer's.
  `rolls` folds the cursor after every tick because where it ends hides a roll that differs and is made up later.
- What the port's tests hold over a font and a table of their own is tied to nothing, the port's arithmetic on inputs no disc holds:
  the made-up screens' ticks, a release's font, under which the brain asks for nothing, and the text effect, the render being unmodelled.
- A change to how the console's LCD screens are read goes model first, then the check against the discs, then the file written again and its diff read, and the port last.