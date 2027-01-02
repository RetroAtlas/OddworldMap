# The viewer

What the map under [public/](../public/) does for whoever is looking at it, control by control, then the overlays, the ruler and the route planner, the numbers panel, the world graph, editing objects, sharing and embedding, and the settings.
How each area of it is built, and the traps in it, are in [viewer-boot.md](viewer-boot.md), [viewer-navigation.md](viewer-navigation.md), [viewer-geometry.md](viewer-geometry.md), [viewer-motion.md](viewer-motion.md), [viewer-sound.md](viewer-sound.md), [viewer-panels.md](viewer-panels.md) and [viewer-editing.md](viewer-editing.md);
the formats it draws are in [format-gotchas.md](format-gotchas.md), the names it shows in [curated-data.md](curated-data.md), and the level editor's JSON it exports in [relive.md](relive.md).

## Controls

- **AO / AE** buttons switch between the two games
- under them, **Release** names the release in hand, a fold that opens onto the releases the map carries for the game:
  the release the map is built on, North America's (Oddysee's last US pressing, Rev 2), then the others, each named for where it was sold, the full name where two were sold in one place (Oddysee's two earlier US pressings, Rev 1 and the first, then Europe and Japan for both games, then France, Germany, Italy and Spain).
  - Choosing one stands that release's own levels in place, its objects, collision lines and screens, keeps the place and the view where they are, puts its title on the game button (Japan on Oddysee reads *Abe a GoGo*);
    hovering a release's button says what differs in it.
  - The creatures of the release in hand run the brains of the release the map is built on (Abe a GoGo's hint flies alone lay out and hold their words by numbers of their own).
  - Its screens are its own pictures, those of the release the map is built on standing in wherever it only re-compressed a screen or a part of one, which looks the same.
  - A European release's live map runs at its own 25 frames a second, and its timers read in seconds at that rate
- **drag** or **arrow keys** to pan, **mouse wheel** (anchored at the cursor) or **`+` / `-`** to zoom;
  **`[` / `]`** step through the level's paths, **`g` / `c` / `f` / `a`** flip the grid, collision lines, foreground masks and connection arrows, **`r`** / **`m`** arm the route planner and the ruler, **`i`** says where you are, **`l`** lists what is on the screen nearest the view's center and **`v`** opens the world graph — press **`?`** for the full shortcut list
- **hover** any object for decoded details
  - the details open with what the thing *is*: one plain-English sentence per object type, the opening line of its encyclopedia entry (curated in [glossary_types.json](../public/glossary_types.json))
  - door destinations (level/path/door#), path-transition targets, continue-point zones, Mudokon state (Oddysee job / Exoddus work state + mood), and enemy behaviour (a Slig's start state and how it attacks — `shoot_on_sight_delay=0` means it shoots the instant it sees Abe, no "FREEZE!" warning;
    whether a Slog starts asleep)
  - each object type surfaces its own notable fields too — a door's lock state, a trap door's or electric wall's on/off, a bird portal's type, a Glukkon's or Crawling Slig's type/state
  - Settings → "Show more object fields" picks which of the game's stored fields each object type shows;
    the picker never limits what search reads, and what is out of both is the values the map drops as dead (a zero that means nothing is set, and a field the game reads only on other placements)
  - a marquee reads out what it actually scrolls, lifted from the game's own message table:
    Rupture Farms' slogans ("The profits justify the means."), the SoulStorm Brew ads, the control tutorials, and in Oddysee the phrases its hint-fly swarms spell in mid-air.
    An Exoddus board names both states of the switch that turns it over, and a board whose messages are all blank says that too.
    Search reads them, so a half-remembered slogan finds the sign.
    A release's boards read its own words and the screens scroll them in its own font, kana and all; and the Japanese releases' signs read in Japanese, the words search finds them by
  - resting the pointer on one of Oddysee's hint flies is Abe's chant to it:
    with the objects shown as themselves and animating, the swarm spells its message in mid-air a word at a time, in the game's own letters and at the PlayStation's pace, and once it has spelled it all the flies go home and start over, for as long as the pointer stays;
    move away and they scatter back to their swarm.
    The swarm answers the pointer over the whole of its flies, so a word can be followed along while it stands, and on a touch screen a tap does it, through a pan or a pinch, until the next tap elsewhere on the map.
    With Settings → "Sound effects" on, the swarm hums, at rest and more as it spells.
    Every release spells in its own letters, the French, German and Italian flies in accented capitals where their words need them and the Japanese flies in kana, a quarter larger than the other releases' letters and held two and a half seconds a word to their one, as Abe a GoGo's own code has it
  - a number that is measured in something says so.
    A timer reads `90 frames ≈ 3s`, a sleeper's hearing reads in grid squares, a chance reads as a percentage.
    The seconds are derived at the engine's own rate, thirty frames to the second or a European release's twenty-five, which the field's definition states
  - in the screen list and the Fields picker, every field name carries a definition, marked by a dotted underline — what it means and its possible values, curated in [glossary_fields.json](../public/glossary_fields.json);
    hover it with a mouse or tap it on a touch screen, where the tap still does what it would have done anyway (tick the field, jump to the object)
- **click** a door, path transition, travel portal, express well, teleporter, level loader or hand stone to follow it to its destination (for hand stones, the camera they show), including across levels
  - while hovering one, its partner — the object you'd come out of — gets a dashed outline whenever the pair sits on the current path
  - a destination is only believed where the object it pairs with is really there:
    Exoddus stores a level of 1 on links that were never pointed anywhere, which reads as Necrum Mines, so those name no destination and offer no follow — their stored fields still show, raw as the game left them
  - an express well has a destination for each state of the switch it answers to, and the map follows whichever of the two leads somewhere
- **click/tap** anywhere else on a screen to list everything on it, grouped by category
  - hover a row to outline that object on the map, click it to jump there
  - tapping an object opens the list scrolled to that object's highlighted row: on touch devices, where there is no hover, this is how you inspect an object
  - **`l`** opens that list for the screen nearest the view's center and puts the keyboard inside it:
    Tab walks the rows, Enter jumps to the object one names, Escape closes it and gives the keyboard back to where it came from — with no mouse at all, this is how you inspect a screen
  - the **ⓘ** at a row's edge (also next to each type in the Fields panel) opens that type's encyclopedia card:
    the full curated entry, how many are placed in each game — counted live, with what the hidden demo paths hold noted apart — what its stored fields mean, and a link that finds every one of them with search
    - the card of a type that makes a sound has a **Sounds** fold under its counts, saying how many sounds the type has in the game in hand (`Sounds · 2 in Oddysee`).
      - The card of Abe's start plays Abe himself.
      - A Mudokon's lines play in the voice of the Mudokon the card is opened from, which it says (`in this Mudokon's voice`), or in the commonest Mudokon voice where it is opened from anywhere but a Mudokon on the map, a screen list's row or the edit panel naming none, said once under each group whose sounds all take it, and in the list of every sound in the voice of the Mudokon a card was opened from.
      - A card plays what its object makes through another, as a Slig's bullets, each on the cards of what makes it.
      - The fold stands closed until you open it, and then open on every card, on later visits too.
      - Each sound is a button that plays it as the game's own call does, from the object's own screen at full strength, at the level and the pitch the PlayStation gives it and rolled afresh at each press where the game rolls them, each of its voices drawn at the exact pitch the game asks for and swelling, fading and ringing out as the PlayStation's sound chip shapes it, the take as well where the game picks one of several, as a bat's call or a rolling ball's rumble, a tune's notes each at its time as the PlayStation's sound library plays them, a later note cutting short one whose voice it takes, a lever's or a pull ring's from the side the game plays it, each side of what it is wired to a button of its own, and a loop heard from the next screen from above or below and from either side, a button each;
        press it again to stop it.
      - A sound the game makes otherwise for an object standing in the background, quieter or at another pitch, as the hum most of Exoddus's security orbs make or a creature's death smoke a little lower, is a button of its own, offered where such objects stand.
      - A sound plays in the room of the level it is voiced in, through the reverb the game gives that level at that level's depth, wherever the game sends that sound to it, so its echo rings on after it and under the next sound voiced from the same level's sounds, Rupture Farms and its Return sharing theirs, until one voiced from another's, a stop or closing the card or its Sounds cuts it;
        a browser that runs no audio worklets, or runs its audio at another rate than the game's, plays it dry.
      - It plays whether or not Settings → "Sound effects" is on, one sound at a time:
        closing the card or its Sounds, hiding the tab or leaving the page stops it, and the map's own sounds fall silent while it plays.
      - At the foot of the Sounds a link opens the game's list of every sound in the card's place, at the card's kind with Abe's sounds open beside it, the kind at the top of the list once the lists above it have filled unless you have scrolled it, and the back button closes the list with the view unmoved
    - a sound is voiced as in the level you are looking at where the game builds that kind of object there, and otherwise as in the level where it builds most of them, which its button names after the sound (`· Stock Yards`), and on the paths beyond an ender, the rest of the level you are in by what sets it apart (`· the rest of Mudomo Vault`), the demos' copies of a path counting for nothing;
      the map draws some objects the game never builds, Oddysee's hint flies of Scrabania and Paramonia among them, which the card counts for none.
      - Where the level you are in holds the kind but its sounds hold none of that sound, as Scrabania Escape's for Oddysee's hint fly and the Stock Yards' for its LCD screen, the card says it is silent there, as in the game, once under the sounds it is true of.
      - Where the game picks one of several takes of a sound and the level it is voiced in holds only some of them, so that it now and then falls silent there in the game too, the card says how often (`silent in Monsaic Lines one time in two`, Oddysee's Shrykull's roar), or only that it does where the share is no simple one.
      - Where another level records or tunes a sound apart, a dimmer button beside it plays that take, named for its level after the row's `also in` (`Paramonia`), as in the level where most of the kind stand among those holding it, and a screen reader hears it with the sound's name.
      - A sound the game calls for where no level's sounds hold it is listed with no button, saying so, and one the page cannot place because the map has been updated since it was opened is listed with no button, saying to reload the page, so the card lists every sound it counts.
    - A sound the game holds until its object stops it plays for the time its card says, the game's own where the card can know it, a waterfall's run in its level, a drill's typical stroke, the median of all the drills since a card is opened from a kind and not from one drill, and ten seconds otherwise, as a tune the game plays over and over does, a flock of doves cooing or a Slig's patrol tune heard from the next screen, and then dies away as the game lets it go;
      and a hum the game starts again and again, as a security orb's, plays one start of it, for as long as the game lets one run, its card saying how often the game starts it.
    - A sound the live map plays says it is heard on the map, and one that plays so quietly at the game's own level that it may pass for nothing, as a Slig's spent shell bouncing to rest or an LCD screen's tick, says it is very quiet, as in the game.
    - What a card says of one sound stands as a small mark after its button, `map`, `quiet`, `silent`, `sometimes silent`, `voice`, `held`, `repeats` or `same`, which says its note under a pointer resting on it or a finger tapping it, and in words beside the button the keyboard is on, what a group's sounds share still said in words under its heading and why a sound has no button beside its name;
      a screen reader hears each note with the button it belongs to and nothing more, and hovering a button gives the game's own word for each of its effects, without the number that tells a word some of the game's sounds share apart, and none where the game leaves a sound unnamed or for a sound of a creature's own table, which the game knows by number alone.
    - While a card's sounds are coming its Sounds say they are loading, a sound whose file does not come is listed with a note saying so, a press of it asking again, and a press of a sound the page cannot draw says it cannot be played;
      a page left open while the map is updated says so, on the card and in the setting's row, and that reloading the page brings the sounds back.
    - A sound the game makes as it makes another of the type's says so, as the bird portal's opening to let Abe out does of its standing open.
    - A release other than the one the map is built on plays no sound, which its card's Sounds say, and an embedded map plays them as the site does;
      offline a card whose sounds have not come says they are not on this device yet and lists them once the connection is back, one whose sounds are listed but not on the device says once that they play once you are back online, a press of a sound not on the device says it plays once you are back online, and where "Keep the map on this device" is off each line says that setting keeps the sounds you play
  - on phones the panel opens as a bottom sheet with the map staying visible above it; switch "List a screen's objects on click" off in Settings if you'd rather those clicks did nothing
- level and path buttons top-left; object category filters with counts below — hover a filter for what falls inside it
  - hover a path button for its area name:
    a curated community name from [annotations.json](../public/annotations.json) where one is defined (a deliberate override), otherwise the in-game name (Rupture Farms Return's Zulag 1–4)
  - ahead of either, the section where the game gives one — which half of the level the path belongs to, for the thirteen Exoddus areas the endgame returns to
  - where players have a nickname for a place, that follows after a `·` — nine of the Brewery's zulags carry one, so zulag 3 reads `Zulag 3 · Industrial Machines`, dimmed because it is not what the game calls the place, and on the button itself only with "Show full names" on
  - Exoddus' 25 demo areas are left off the buttons: copies of real places, made for the demos on the title screen and unreachable however you play, five of which no demo ever uses.
    Settings → "Show demo paths" lists them, and a link to one opens it either way
  - the buttons list a level's paths in the order a player meets them, so the Stock Yards open on their entrance and Rupture Farms Return reads Zulag 1 through 4;
    switch "Paths in play order" off in Settings for the order the games store them in
- a path opens **whole** where that reads, fitted to the map with a margin about it, and otherwise on **the screen you enter it by**:
  where the game first brings you into the path, Abe's first screen in Rupture Farms or the door you come through from the path before, as large as the map shows one screen, its artwork's own size at most, clear of the chip and its buttons and of the minimap, with the rest a drag away and the minimap showing where in the path you are
  - whole is kept wherever the path's screens come out at 0.17 of their size or better, which a window of 1280×720 does for every path of both games;
    a map less than two screens wide (a phone, a tablet held upright beside the sidebar, a narrow window or frame) asks for half, which a path one screen wide meets on a phone and one up to two wide on that tablet;
    and a frame so small that one screen would come out no larger than the whole path keeps the whole
  - a link naming a path and no view opens it the same way, and so do the level and path buttons, **`[`** and **`]`**, a place found by search and a box of the world graph;
    a path transition, which names no object to land beside, opens its path on the screen it leads to
  - "Gaps between screens" does not change which way a path opens: the rule is asked of the screens packed edge to edge
- **where you are**: a chip at the top-left corner of the map names the level and path you are looking at
  - click it (or press **`i`**) for the level's full name, which half of it the path belongs to where the game says, the nickname players gave the place where it has one, whether the path is one the game arrives at from another level or a copy made for the title-screen demos, and the path's note where it has one — a remark on something odd about the place, marked by a dot on the chip
- **somewhere odd**: the shuffle button beside the chip jumps to a random screen — either game, any level — for when you'd rather the map did the choosing
- **sound**:
  the speaker under the menu button turns the map's sound effects on and off, the same switch as Settings → "Sound effects", so each shows what the other set:
  its waves show while they are on, and a slash crosses it while they are off.
  Turning them on starts the map's sound with that press, and turning them off silences what was sounding; an object's encyclopedia card plays its sounds on a press either way.
  It is not there in an embedded map, which plays none of the map's own sounds, or in a browser that plays no sound;
  it steps aside under the world graph, and on a phone while the drawer is open, and on a phone the path's details open beside it
- **world graph**:
  the **World graph** button under the path list (or **`v`**) puts the map away and draws the whole game as one diagram — every path a box, every way between two of them a line;
  click a box to travel there
- **edit objects**: a sandbox over the path's objects, kept on this device and marked wherever it shows, behind a setting; [Editing objects](#editing-objects) below has the whole of it
- **minimap**:
  when a path outgrows the window, a small overview appears in the lower-right corner — the path's grid with the viewport drawn on it;
  click or drag inside it to move the view (it steps aside while a panel takes the same corner, and hides once the whole path fits on screen)
- **reset** in the Display and Objects headers puts that section back to its defaults
- **search** (`/` to focus) matches object names and decoded fields across both games — try `mudokon`, `lcdstatusboard` or `switch_id=70`; the × in the box clears it, as **Escape** does
  - it also knows the places themselves, listed as a **Places** group above the objects:
    a level or path by its name (`monsaic`, `feeco`, `zulag 2`), by the nickname players gave it (`tear extractors`), by the section the game files it under (`ender`), or by its code (`R2 P1`) — down to a single screen (`R2 P1 C3`, or a full camera name like `r1p15c03`) — clicking one takes you there, a level opens on the first path it lists, and a screen centers that camera
  - a place's level name finds what is inside it, so `paramonia temple` lists the temple and its trials;
    the code answers whole words only, so the `2` in `zulag 2` is not answered by the `R2` a path happens to sit in;
    a screen answers only a query that names one, so `brewery` brings back the Brewery and its paths, not its hundred screens, and of a query with a comma only the side that names it, so `c5 monsaic, trial` brings back no screen of the trials
  - a camera name answers as it is typed, as far as it has got:
    `r1p` lists Rupture Farms' five paths, `r1p1` the four numbered in the teens, `r1p15` the one, `r1p15c` its twenty screens in the order of their numbers, `r1p15c0` the first nine and `r1p15c03` the screen;
    a row found that way is labelled with the name being typed, `R1P15C03` where it would read `R1 P15 C3`, what is typed so far in bold
  - it knows the sounds the encyclopedia cards play too, listed as a **Sounds** group under the places, the objects and their count, with a first line over the results that says how many sounds stand below and takes you to them, both games' unless the scope bar narrows the search to the game in hand, matched by what the game does as it makes one, the kind of sound, who makes it and the game's own word for it (`picks up`, `ticks down`, `shrykull`):
    - a sound's ▶ plays it as its card would from where the map stands when you press it, in the reverb of the level it plays as in, which its tooltip names where it is another (`Play as in Stock Yards`), shows pressed from the press on, so that a second press lets it go while its file is still coming, and stops when its row leaves the results or the level in hand changes under it, the echo of a sound that has played out ringing on;
    - a sound no level's sounds hold says so in place of its ▶;
    - clicking the hit, or Enter on it, opens the card of the kind that makes it with that sound's button under the keyboard and its Sounds open for that showing alone, or, for what the map places nowhere and for the other game's sounds, the game's list of every sound at it, waiting for the other game to load where it still is or saying it did not, and closing either puts the keyboard back on the hit, or in the search box where search no longer lists it;
    - one line under the group's heading says what keeps its sounds from playing, offline or a failed load, and while the sounds' catalogue is still coming the group's place says the sounds are loading, or that they did not load and to search again;
    - on another release than the one the map is built on a hit has nothing to play
  - combine terms: a space means all must match (`Mudokon state=chisle` finds only chiselling Mudokons), a comma or the word `or` means any (`Slig, Slog`)
  - results are grouped by context (current path, current level, then per game), rank exact name matches first, and clicking (or Enter) jumps straight to the hit
  - a scope bar narrows the search to the current game/level/path
- on touch devices one finger pans and two fingers pinch-zoom the map, which the line at the map's foot says there in place of the mouse's and the keyboard's (`drag = pan · pinch = zoom · tap = inspect`);
  the page itself pinch-zooms too, and while it is zoomed two fingers on the map zoom the page back out instead;
  the sidebar collapses behind a menu button on narrow screens
- with a **screen reader**, arriving somewhere is spoken:
  the game, the level's full name, the path and the name it carries, how many objects are on it, and whether it has a note — and the map itself is named with that same line rather than being an anonymous picture;
  the chip discloses the rest, and pressing **`i`** puts the keyboard in the panel where the section, the nickname and the note are
- **What's new**:
  the top-right button opens a dated changelog of recent updates;
  a dot marks entries added since you last opened it, and the tags under the masthead switch each kind of update (new, improved, fixed) in or out of the list — a choice the panel forgets when it closes, so a filter can never hide the news
  - the handful of updates that added something the map was built around wear a shifting foil badge beside their kind, and a Flagship tag at the end of the row switches them;
    a flagship answers to that tag alone, so turning the other three off leaves the flagships by themselves — the shortest history of the map there is
  - at the other end, an update that was a one-line fix or a flipped default says Tiny beside its kind, so what was a small refinement and what was real news are told apart at a glance without either leaving the feed
- **About this map**:
  the link at the foot of the sidebar opens the notice that this is an unofficial fan project unaffiliated with Oddworld Inhabitants, alongside links to the map's source and to the project whose reverse-engineering the data formats come from
- the browser's **back button** closes an open panel — What's New, Settings, About, the shortcut list, an object's encyclopedia card, the list of every sound — just as **Escape** and the × do, a panel opened in another's place closing at one press and the first not opening again, so going back on a phone leaves the panel rather than the map

## Overlays

Every toggle in the Display section explains itself, as do the sidebar's own buttons: hover one for a short note on what it does (on a phone, the note appears as you tap it).
The toggles with a keyboard key wear it at the row's edge, and it lights while the key is held.

- **Object labels**: names each object beside its marker, from about half zoom in; a hint fly drawn as itself wears its name above the letters it spells
- **Connection arrows**: draws the path's whole circulation — every door, express well, bird portal, teleporter and path transition linked to where it leads
  - a double-headed arrow is a two-way pair;
    a dashed arrow points at the arrival camera when the exact arrival object isn't resolvable;
    a labelled stub (`→ MI P7`) leads to another path:
    a path transition's stub points out of the screen the way it leads, running to the edge of its marker toward the neighbouring screen, while the other kinds' stubs keep a short 45° diagonal, since the map cannot know which way an off-path door leads (stub labels appear zoomed in with object labels on)
  - colours tell the kinds apart: doors and the level loader yellow, wells pink, bird portals lavender, teleporters teal, path transitions white
  - hovering an object spotlights just its own arrows
  - an arrow leaves from and lands on the middle of what is drawn: of an object's sprite where **Objects as themselves** draws one, of its marker otherwise
- **Switch wiring** (on by default, or press **`w`**):
  what a lever actually does — green dotted lines from everything that writes a switch id (levers, buttons, work wheels, pressure plates, pull rings) to everything on the path answering that id (doors, drills, electric walls, trapdoors, bird portals, spawners, status lights), through the logic gates Exoddus wires between them and the hub doors Oddysee opens only when every zulag id they watch is set
  - hovering a wired object spotlights just its own wires, with arrowheads showing which way the signal runs, and the tooltip spells them out — `sets 66 → 5 objects`, or `answers 11 — set in P2` for a wire whose other end lives on another path of the level (switch state is level-wide in the engine, so those connections are real)
  - wires run between objects you can see: hide a category and its wires go with it (alarms sit in a bucket that is off by default)
  - a wire ends in the middle of what is drawn, as an arrow does, and goes where it goes: a Glukkon on its beat, a drill on its stroke, a motion detector's laser on its sweep
- **Gaps between screens** (off by default, or press **`s`**):
  both games address their cameras on a grid larger than the screen you actually see, and the map normally packs that slack away so the screens sit edge to edge.
  Turn this on and every screen moves to where the game addresses it, with the gaps at their real size — 656×240 units around each Oddysee screen, 7×20 around each Exoddus one.
  Objects and collision lines the designers put in a gap then sit where they really are, rather than over the neighbouring screen;
  they stay dotted, because the games render none of it and Abe is teleported straight across it whenever the camera changes
- **Enemy patrol pens** (off by default, or press **`p`**):
  the invisible posts that pen enemies in (Slig and Scrab bounds, enemy stoppers, moving-bomb stoppers) draw as dashed posts on the exact boundary the game enforces, whenever Enemies / spawners is on and whatever filter bucket they belong to;
  a foot at the base points into the pen where the type claims a side
  - hover a Slig (or a Slig spawner) and the span it patrols shades in, edge to edge between the posts it walks between, matched the way the game itself matches them:
    by the slig id both ends carry, and where several posts of a side carry it, the last within reach, even when that is another Slig's
- **Collision lines**: floors green, walls red/orange, ceilings blue, dashed = background layer; a line goes dotted where it runs off its own screen, the same way an object's outline does
- **Background-plane objects**: objects placed on the half-scale background plane are drawn dimmed with a dashed outline, so foreground and background objects are tellable apart when reading a route
- **Offscreen objects and lines**:
  both games address their cameras on a grid slightly larger than the screen you see, and level authors sometimes ran an object or a collision line into the leftover gap.
  The map lays screens out edge to edge, so that part of it lands over the neighbouring screen:
  an outline goes hollow and dotted exactly where it leaves its own screen, and stays solid where it really is.
  One with nothing on screen at all is dotted throughout, and its tooltip says so.
  The screen list and the counts put every object on the screen it belongs to, however the packing draws it, and a row whose object is on no screen at all is tagged `offscreen`.
  The games render none of it either
- **Foreground masks (FG1)**: highlights the scenery drawn in front of the player — every hideable/behind-walkable spot at a glance (pairs well with "Dim backgrounds")
- **Dim backgrounds**: fades the camera artwork to a third of its brightness, so markers and overlays stand out against it
- **Release differences** (on by default, offered only while a release other than the one the map is built on is chosen):
  marks in violet what the release in hand changes from the release the map is built on, wherever it shows.
  An object with other values, or standing elsewhere, is outlined, and its tooltip, its row in the screen list and a search hit name what changed (`Europe: zone_number 31 → 29, moved`);
  an object the release drops stays as a dotted ghost where the release the map is built on has it, labelled `not in Europe`;
  the release's own collision lines draw violet, and a line it drops a dotted ghost;
  a screen whose picture is its own wears the release's code in its top-right corner;
  and the path buttons, the chip and its panel tag a path the release changes.
  Exports carry what is on, and every export of a release is named for it (`oddworld-ao-eu-R1-P15-view.png`)
- **Objects as themselves** (on by default; press **`o`** to see every object as its marker instead): the objects as the game draws them, which is how the map opens.
  - Every placed object that has a sprite takes it in place of its marker — the sprite it stands in the moment its screen loads, at its own position, scale, facing and colour, worked out from the same fields and collision lines the game's constructors read — and, while the **Animate the objects** setting is on (it is by default) and motion is not reduced, animates at the engine's own 30 ticks a second:
    - mines flash, a UXB blinks the very pattern its fields spell, working Mudokons scrub and chisel, break off and start again as the game's own dice fall, and turn to face the other way now and then, while a sad one stands up at a break to sigh, blue for the moment, and an angry one to have its say, before each gets back to work, while the Mudokons that teach Abe a password in Oddysee raise a hand in greeting as their screen opens, and those with a slingshot flash into sight and go through their code a word at a time, an alarm that goes off as its screen opens reddens it in slow pulses, a gleam runs down each web line of the Paramites, and the slap locks that hold a ghost shake now and then, those that make Abe invisible sending out green rings, and the Mudokons strung up in the Brewery's tear extractors writhe and take their shocks, an arc behind each, without the flashes the game lights the whole screen with;
    - awake Slogs growl and scratch on their own timers, patrolling Paramites turn about and draw the odd hiss, meat saws and drills stroke and pause as their fields and the dice say, hanging Fleeches sway on their tongues, each a thin strip from its mouth up to where it holds on, and the rocks, crates and meat the game drops from the start rumble, fall, smash into debris on the floor below or on a drill in their way, and come again;
    - sleepers breathe and let off their Zs, as Oddysee's Slog kennels do, sit-chanting Mudokons glow with chant orbs, chisels and drills throw sparks, the wells that shed leaves let one go every second or so, which flutters up and drifts down, rests on the floor a moment and sinks on through it off the foot of its screen, the wells of one screen sharing the game's dice so that one lets go more often than its neighbour, Oddysee's hint flies hover about their spots, beating their wings, and spell their message while the pointer rests on one, motion-detector lasers sweep, Oddysee's security claws sway, the lights of their screens' detectors with them, sacks of rocks and bones hang and lurch by the dice, bees fly about Oddysee's nests and honey sacks, one of which drips, and stream up out of a hole in the Paramonian Temple;
    - little rocks trickle from the hoists that lead off their screen, sparks in Rupture Farms, which is the game's own hint that there is a ledge up there;
    - portal doves circle, the chime lock's ball bobs, Oddysee's glows and door lights breathe on the one timer the game gives them all, its Stock Yards' stars twinkle, and the doors of Exoddus's trains slide shut as their screen opens;
    - and the LCD screens scroll their messages in the game's own font, read off the disc, at the PlayStation's pace:
      a board's own message in green, the hint it draws from its range in red, each glyph flickering as the game's do, and a message scrolling in from the right a couple of seconds after its screen is reached;
    - the Mudokon tally boards count in the same font as a fresh game does, Oddysee's 99 left and none lost or saved (71 and 28 on the Stockyards entrance's, where the game writes off the unsaved), Exoddus's the Mudokons in its level and in its own area and none saved or lost, the hidden boards staying hidden;
    - and the clocks on Oddysee's way to the Board Room count their two minutes down, each screen of theirs reddening in slow pulses as the alarm sounds, and start over where the game would end Abe, while Exoddus's gas countdowns stand at the whole of their time, as they do until something starts them, and those of its meters that start full show their dials from green to red.
  - Only what the game decides without a player moves, but for the hint flies' words, where the pointer stands in for Abe's chant;
    the creatures that walk their beats stand in place, looping their standing animation, until Patrols is on as well, which the toggle's note says.
  - With the setting off, or with motion reduced (the **Reduce motion** setting, which stands as the system has it until you set it), every sprite stands on its first frame, which is also what an export draws.
  - A path's sprites arrive together, after the screens in view and ahead of the rest of the path's, once the art of the creatures and devices on it has loaded, the objects there to hover and follow meanwhile, and an object whose art fails to load keeps its marker.
  - Zoomed out past where a creature is a few pixels tall, a path waits to fetch its sprites until you zoom in, so the screens have the download to themselves;
    once in, they stay at every zoom, and turning the objects on, or editing, fetches them at once.
  - The sprites are read off the discs like the camera art and placed by the constructors' own rules, including the grid they snap to and the floor they drop onto, so a sprite stands where the game stands it rather than inside its marker's rectangle, and the scenery in front covers it on the game's own layers:
    foreground the game draws behind a creature or a door, or behind the debris of a smash, leaves it in view.
  - Objects without a sprite (zones, bounds, triggers) are what Markers for the rest governs;
    hovering and clicking work on the sprite as it is drawn, and on the object's own rectangle, a hint fly answering over the box about its flies and a well over its rectangle alone, never over its leaves.
  - Where several objects lie under the pointer the tooltip names up to eight, first the ones to be seen, the smaller before the larger, and of two as large the one drawn over the other, and a click takes them in the same order.
- **Markers for the rest** (on by default;
  needs the objects shown, and sits greyed until they are):
  keeps a marker for every object of a type the map has no sprite for, the zones, bounds, triggers, spawners and stoppers the game never shows, which is the map's reference view.
  - Off, the map shows what the game shows and nothing else:
    those objects have no marker, no label, no hover and no wires (a barrier post stays while the pens overlay is on), while the object categories keep choosing which objects are on the map at all.
  - Several kinds stay on the map unseen, as in the game, answering hover and click with nothing drawn:
    an object of a drawn type whose own state draws nothing, an open door, an electric wall that is off or an Exoddus well (the well itself being part of its screen's art, and the leaves it sheds no part of it), which the toggle on gives its marker back, so the reference view is whole;
    the far end of every connection arrow while Connection arrows is on, and both ends of every wire while Switch wiring is on, so no arrow or wire leaves from or lands on nothing;
    and the stones Abe uses:
    hand stones, which show their hint screen, bell song stones and movie stones
- **Patrols** (on by default;
  press **`b`** to hold them in place;
  needs the objects shown and animated, and sits greyed until they are):
  the creatures that walk their beats walk them, a closed trap door and a lift at rest being floor to them as any other.
  - Sligs pace between their bound markers, pausing the time their fields give each side and turning on the spot (a Slig missing a marker on a side is walked as if that side read nothing, and an Oddysee one with no marker at all by the two bounds the PC build gives it, where the game leaves either to memory it never sets:
    most such turn about where something stops them, and five of Bonewerkz stand at a wall, reloading);
  - Scrabs walk or run to their bounds, wait, turn back and howl now and then, an Exoddus one that comes on a wall in its stride thrown back off it;
  - awake Fleeches turn about, cry and crawl about where they were placed, turning back at a floor's end, and the four placed to tire of it lie down and sleep, five that the game builds over a trap door drop onto it as their screen opens, and one that comes under a ledge it can reach stops, raises its head, shoots its tongue up to it and swings itself up, to patrol from there;
  - the moving bombs that set off at a fresh start follow their track lines and idle at their stoppers;
  - Slurgs creep along and turn back at a bound or an edge, Greeters roll their beat with the laser sweeping to either side of them and stop for a word, bats hang their while then fly their line, flying Sligs patrol their tracks, Exoddus's Glukkons pace between their bounds with a laugh or a word, and the Mudokon at the lift of Oddysee's Beehive walks in and waves.
  - Each patrol is the game's own brain from the decomp, stepping the game's own stride tables along the path's collision lines and rolling the game's own dice, with nobody ever in sight:
    the beat an unnoticed Slig walks.
  - A creature on patrol is drawn wherever it has walked to, its wires ending there with it, and hovering or clicking it there inspects it; its placed rectangle stays where the level put it.

## Measuring and routes

- the readout in the map's bottom corner follows the pointer: its world position, where it stands within its screen in grid squares, and the zoom
- **Ruler**:
  enable (or press **`m`**), then drag to measure — Δx × Δy, length in true world units and 25-unit grid squares (an Oddysee unit is one PS1 screen pixel;
  Exoddus screens are scaled artwork, and measurements account for that)
  - its ends snap to nearby object centers — and to collision-line ends while those are shown — so door-to-door distances come out exact; the radius is a few screen pixels, so zooming in shrinks it away
  - hovering a collision line shows its type and length the same way
  - moving on (switching path, following a door, changing game) clears the measurement
- **Route planner**: arm it (or press **`r`**), then click waypoints to plot a route — every leg is labelled with its length, and a bar at the top totals the distance in the same units
  - waypoints snap the way the ruler's ends do
  - **routes go through doors**:
    while the planner is armed, clicking a door, well, portal or teleporter closes the leg on it, rides it, and keeps plotting where you land — the line breaks at the seam, since the travel between the halves isn't walked, and the bar says how many paths the route crosses (hand stones only show a camera, so they stay plain waypoints)
  - **Backspace** (or the bar's undo button) removes the last waypoint — at a seam it takes the whole crossing back; clear starts over, and the browser back button brings a cleared route back
  - the route travels in the URL, so copying the link shares it exactly as plotted — it opens visible with the map fully browsable, no mode armed — and it appears in PNG exports
  - whoever you share it with can walk it:
    the route stays while you move among its own paths — path buttons, doors, the back button — and clears only when you wander somewhere it never visits (Back brings it back)
  - should a chat app or forum shorten the link, it opens with the waypoints that survived and says how many are missing

## By the numbers

- the **By the numbers** button under the Objects filters opens a small panel that counts object types you pick at every granularity at a glance:
  the screen under the view's center, the current path, the level, the whole game
- the numbers follow you as you browse: switch path, follow a door, even press shuffle, and the panel re-derives itself
- counting reads the data rather than the display (a type whose category filter is off still counts, the way search still finds it) and follows the demo-paths setting, noting below the table what the hidden demo copies hold
- click a type's name in the table to stop counting it
- the table holds six types at once; with six picked the rest of the list greys out until you drop one

## World graph

The **World graph** button under the path buttons (or **`v`**) puts the map away and draws the whole game as one diagram.
The button stays lit while it is up.
The sidebar stays, so the game buttons, search and Settings all still work; pressing the button again, **Escape**, the ×, or the browser's back button bring the map back.

- one column per level, in the games' own level order, and inside each column one box per path in the order a player meets them — the same walk "Paths in play order" lists, whether that setting is on or not, because the walk is what keeps the lines short
- a line gathers every door, express well, bird portal, teleporter, path transition and level loader running between the same two paths, and takes the colour the connection arrows give its kind:
  doors and the level loader yellow, wells pink, bird portals lavender, teleporters teal, path transitions white
- an arrowhead marks a one-way link and nothing else, so what is worth noticing is what carries a mark; hover a line for what it is made of (`Door ×6`) and which way it runs
- each line leaves its box on a line of its own, so a hub reads as an interchange:
  the Scrabanian Temple's Trials hall fans out to eight rooms, and the Mudomo and Mudanchee Vaults are that same shape twice more
- where the game files half a level under a name of its own — the five Exoddus areas the endgame returns to — that half sits at the foot of its column under its own caption
- lines inside a level run in the channel beside their column, a line to the next level along drops through the gutter between them, and one reaching further travels the band above the columns — so nothing is ever drawn across a box
- the box you are standing on is outlined, and the diagram opens scrolled to it with the keyboard already on it:
  Tab walks the boxes level by level, Enter travels to the one you are on, and **`[`** / **`]`** still step through the level's paths with the outline following
- hover a box for the level's full name, the section and nickname where the place has them, whether the game arrives there from another level or the place is a copy made for the title-screen demos, how many objects are on it, its note, and every path it links to — the one thing a diagram can only be asked in words, and the only way a screen reader gets the lines at all
- a box the game arrives at from another level wears the same `▸` its path button does
- drag the diagram to move it, or use the arrow keys; **fit** scales the whole game into the window and **actual size** puts it back, and **`−`** and **`+`** do the same.
  At the fit the path names drop out and the level codes are scaled back to the size they were, since they are the only labels an overview that small can carry
- the diagram makes one thing plain that no amount of browsing does: Exoddus is two halves that never touch.
  Nothing in the Necrum Mines, Necrum or either vault connects to anything in FeeCo Depot, the Barracks, Bonewerkz or the Brewery — 38 paths and 51 with no line between them, because the one crossing the game has (the Necrum Vaults to FeeCo Terminal 1) happens in a cutscene and no well pairs for it
- the "Show demo paths" setting moves the diagram, the way it moves the path buttons
- the link in the address bar carries the diagram, so the chain button and a copied URL open on it rather than on the map
- **save svg** and **save png** in the diagram's own bar put it in a file: the SVG stays sharp at any size — a poster, a wiki, print — and the PNG pastes anywhere at twice the diagram's actual size.
  Both carry the bar's title and colour legend across the top, every name on it however the diagram was being viewed, and the filename says which diagram it is:
  `oddworld-ae-graph.svg` without the demo copies, `oddworld-ae-graph-demos.svg` with them, and `-edited` after either when a path on it has been edited on this device, which the title and a mark on the path's box say too.
  On phones the bar keeps to **fit** — save from a wider window

## Editing objects

With Settings → "Edit objects" on, an **Edit objects** button appears under the World graph (or press **`e`**);
it turns a click on a marker into a selection (every object has its marker in the mode, whatever Markers for the rest says), and a panel lists every field the game stores for that object — a dropdown of the values the game knows, or a number to type — with what the disc shipped beside anything you have changed and a ↺ to put it back.
On a touch screen a tap selects, and the panel opens without the object's tooltip, which would lie across it.
The map moves in the mode as out of it and, with "Sound effects" on, sounds; each edit starts the path's scene over, every object from its first frame, and cuts short what was sounding.

**Drag the selected object** to move it where it should stand (the object follows the pointer whole, its sprite standing where the game would stand it there, its outline and its wires and arrows with it, and the move lands when you let go;
hold **Shift** to snap it to the engine's grid, where a sprite would stand), or nudge it one unit at a time with **Shift+arrows**, a grid square at a time with **Alt/⌥+Shift+arrows** (a run of nudges is one undo step);
the panel's **Place** rows type its position and size instead, with what the disc shipped beside them and a ↺, and **reset** puts the whole object back as the disc has it, fields and place alike, in one press.

**remove** (or **Del**) takes the selected object off the path:
it stays as a dotted ghost while you are editing, listed in the screen list too, and **restore** from either puts it back as it was, deltas and all, its category coming back on if the filters had it off;
off the map and in every export a removed object is simply gone.

**Add object…** under the Edit objects button (or **`n`**, or the panel's own link) opens a picker of every type the game places, with a line on what each is;
picking one puts a fresh object at the middle of the view (beside anything standing exactly there, so a second one of the kind does not hide the first), sized and set up like a typical one of its kind (each field takes the value most of the game's own carry), selected and ready to drag, and brings its category back on if the filters had it off.
It carries every field the type stores, so it exports whole for the level editor, and it is marked added wherever it shows.

Typing in the picker narrows it to the types whose names hold what you type:
the type of exactly that name first, then the names that begin with it, then the rest, and **Enter** adds the first of them.

**duplicate** (or **Ctrl/⌘ D**) puts a copy of the selected object beside it on the same screen (to the right where there is room, else to the left, below or above), fields and all, selected and ready to drag;
a copy is an added object like any other.

The map follows the edit everywhere at once:
a door sent to another camera draws its arrow there, a lever given a new switch id wires up, the tooltip and the screen list read the new value, and an edited marker wears a second outline so it cannot pass for the game's own data.

Edits stay on this device — they are there after a reload, marked as edited — and never travel in a link:
a copied link opens on the shipped object, and a link to an object you added opens on nothing anywhere but this device, which the copy's toast says.

**undo** and **redo** in the panel, or **Ctrl/⌘ Z** and **Shift+Ctrl/⌘ Z** (Ctrl/⌘ Y too), step through the path's edits one at a time for as long as the tab is open — a revert is one step, so a mistaken one comes back with one press;
**revert path** puts a path back as the disc has it, and the setting's own row forgets every edit on the device and its trail with it.

Edited data says so wherever it shows:
the path's button and the chip carry a mark, the tooltip, the screen list and a search hit name the fields you changed, the world graph marks the path's box, and every export of an edited path says so in its name (`oddworld-ae-MI-P1-edited.json`, `…-view-edited.png`, `oddworld-ae-graph-edited.svg`).

## Sharing and embedding

- the URL hash (`#GAME/LEVEL/path/x/y/zoom`, where x/y is the point in the middle of the view, in the game's own world coordinates) always reflects the current view, including any plotted route
  - copy it to share an exact location, and it opens on that spot whatever the size of the window it lands in; the browser back button retraces follows
  - a path you have not moved since it opened is linked by its level and path alone (`#AO/R1/15`), so the link opens it to suit the window it lands in, whole on a wide screen and on its entry screen on a phone;
    pan or zoom and the link takes on your view, as it does while it carries a route, the world graph or a release other than the one the map is built on, each of which follows a view
  - the chain button in the top-right corner copies the link as the view stands, for phones and installed-app mode where there may be no address bar;
    the address bar's own can lag it after the window changes size, until the view next moves
  - a release other than the one the map is built on rides the link as its code (`…/eu`, `…/jp`), and a link without one opens the release the map is built on;
    a code the map does not carry opens that release and says so
- **right-click** an object to copy a direct link to it — opening that link centers the object, holds a marker on it until you interact, and names what the marker is on at the bottom of the map
  - the link names the object where the release the map is built on places it, so it opens on the same object in every release, however far a release moved it;
    opened on a release that drops the object, it says so
- add **`?embed=1`** to the URL for a view made for iframes on wikis and forums:
  the map fills the frame, fully interactive (hover, follow, the screen-list panel), with the sidebar starting closed but reachable through the menu button
  - a corner button opens the full site at the exact view
  - combine it with any permalink hash to embed an exact screen, e.g. `https://oddworldmap.com/?embed=1#AO/R1/15/…`;
    a link naming a path alone opens it as any path opens, on its entry screen in a small frame, so give the link its x/y/zoom to pin an overview
- an **Export** button under the Display toggles unfolds three exports; the two image ones draw the overlays, markers and plotted route that are on
  - **Export whole path** puts every screen of the path in one image, laid out edge to edge at the artwork's own resolution however far the view is zoomed out — Rupture Farms' widest path comes out as a 4416 × 720 `oddworld-ao-R1-P15-full.png` with all twenty of its screens on it, and the largest path either game has, Necrum Mines P4, as a 4416 × 3360 one with thirty-seven;
    turning on "Gaps between screens" can take a path past what a browser will hand back as a single image, and the export scales it to fit and says what it scaled to
  - the image is framed on the path's screens, so an object or a collision line the map draws out in the gap beyond the outermost ones can fall outside it: nothing that covers a screen ever does.
    Turning on "Gaps between screens" takes that ground in, since there it is canvas of its own
  - **Export view** saves what the canvas is showing, the visible area at the current zoom, as `oddworld-ao-R1-P15-view.png`
  - an image of a path you have edited carries the edited markers' outlines and says so in its name (`…-view-edited.png`, `…-full-edited.png`)
  - **Export path as JSON** saves the path in the format the [AliveTeam level editor](https://github.com/AliveTeam/qt-editor) reads:
    every object with all of its fields, and every collision line, as `oddworld-ao-R1-P15.json`.
    It carries no artwork and no game code — a description of the path rather than a level.
    An unedited path's file is what this map is checked against object for object; a path you have edited saves as `oddworld-ao-R1-P15-edited.json` and describes your edits
  - importing it into your own copy of the game replaces that path's objects and collision lines and **drops the path's foreground masks**, the layer that hides Abe behind scenery, because the importer rebuilds them from the file and this one has none to give
  - the two image buttons act on the map, so the world graph is put away while they are, and it saves from its own bar instead — see [World graph](#world-graph)

## Settings

The gear button at the top of the sidebar opens them, in five groups.
A setting you have changed from its default says so on its row, so "off by default" reads apart from "I turned this off".
Only the settings you have set are kept on this device, so a default that changes later still reaches the ones you left alone; set one back to its default and it follows the defaults again.

- **Saved on this device**
  - "Remember display & object filters" (on by default) keeps the Display toggles and Objects filters across visits:
    only the switches you have set are kept, so a default that changes later still reaches the ones you left alone;
    turn it off to start from the defaults every time
  - "Remember last location" (off by default) reopens the map where you left off when the URL carries no permalink — a shared link always wins
  - "Keep the map on this device" (off by default) stores the app itself, every screen it has loaded and every sound it has played, so the map opens and works offline, the places you've browsed included, a path left before all its screens had come in as far as it got, and a screen you have already visited is drawn from the device rather than downloaded again;
    everything refreshes automatically while you're online, and switching it off frees the storage
    - switching it on offers each game's artwork and sounds as one download (~70 MB for Oddysee, ~135 MB for Exoddus, or both in one go, the sounds under two megabytes of either), so places you have never opened work offline too and every sound plays with no connection;
      a download resumes where it left off, stores the artwork though the sounds could not be listed, saying so, and the rows report what is stored rather than what was clicked, what is left under a megabyte said as under one.
      A game's row stores the release in hand: what it redraws of each screen, the screen it is drawn over, and everywhere else the art of the release the map is built on
- **Motion**
  - "Reduce motion" (as your system has it, until you set it) holds still what moves on its own.
    Every sprite stands on its first frame and every creature at its mark, whatever "Animate the objects" and the Patrols toggle show.
    The sidebar, the menu drawer on a phone, the dialogs and the toasts come and go without a slide or a fade, a toast without its countdown bar, and the What's New foil keeps its colours and stops sweeping.
    A fold's marker turns at once, the offline download's bar steps rather than glides, and the corner buttons and the key caps change colour at once.
    The ring that marks where a link or a followed door lands stands as it was first drawn for its time and then goes at once, where it otherwise pulses and fades
    - left alone, it follows the system's own reduced-motion setting, as that changes;
      set, your choice stands on this device over the system's either way, and the row says what the system asks (`on in your system`, `off in your system`);
      set back to what the system asks, it follows the system again
  - "Animate the objects" (on by default) runs the engine's clock under the sprites of Objects as themselves; off, or with motion reduced, every sprite stands on its first frame
- **Buttons and names**
  - "Show full names" (on by default) expands the game, level and path buttons into a list labelled with their full names ("MI — Necrum Mines"); turn it off for the bare short codes
  - "Label the scenery" (off by default) names the glows, backdrops, doves, fires and webs beside their sprites and markers like every other object;
    off, hovering and the screen list still name each, and a factory screen is not papered in "LightEffect"
  - "Paths in play order" (on by default) lists a level's paths in the order a player meets them:
    the way into the level first, then a walk of the doors, wells, portals and transitions out from it, each area finished before the next one starts, numbered areas in the order the games' own signs count them, and an Exoddus level's endgame half together at the end.
    Necrum Mines opens on Tunnel 1 with its secret area beside it, the Paramonian Temple lists the hub before the six trials it opens, and the Brewery reads its terminal, its first hub, zulags 1 to 5, its second hub, and on;
    turn it off for the order the games store their paths in
  - "Show demo paths" (off by default) adds Exoddus' 25 demo areas to the path buttons, marked `[Demo]`;
    they are copies of real places made for the title-screen demos, five of them never used, and no way through the game leads to one, so the map leaves them out of the buttons and out of search results, but a shared link to one still opens it and says what it is
- **Objects and fields**
  - "List a screen's objects on click" (on by default) opens the screen-inventory panel when a click/tap finds nothing to follow
  - "Show more object fields" (off by default) reveals a "Fields" panel in the sidebar where you pick, per object type, which of its fields show in tooltips and the screen list (the notable ones pre-checked) — a ⚙ next to an object in a screen's list opens that type's row in the panel;
    with it off, only the notable fields show and the panel stays hidden
  - "Edit objects" (off by default) adds the Edit objects button to the sidebar and turns on its key; its row counts the objects you have edited across both games and forgets them all in two presses.
    Edits you made earlier keep applying, marked, with the setting off:
    an edit is kept as its difference from the disc, so a rebuild of the map applies it where its object still is and forgets, with a note, any that no longer match;
    an embedded map applies none and always shows the disc's data
  - "Show raw field values" (off by default) shows field values as the raw numbers the game stores (1/0, 15, …) instead of the translated text (left/right, patrol, true/false) and the units a bare number is measured in (`90 frames ≈ 3s`, `6 grid`, `100%`);
    search matches whichever representation you're viewing
- **Sound**
  - "Sound effects" (off by default) plays what the objects sound, each sound at the pitch and the level the PlayStation gives it, from the discs' own samples and, with "Reverb" on, through the reverb the game sets for the level you are looking at.
    You hear one screen at a time, as the game does:
    the one nearest the middle of the view, for as long as it is in view, at full strength from the artwork's own size up and quieter the further you zoom out, down to nothing once zoomed out past where a creature is a few pixels tall, whether or not the objects still show there.
    Nothing sounds before a visit's first click or key press, which is every browser's rule, and nothing that is not moving on the map:
    not with "Objects as themselves" or "Animate the objects" off or with motion reduced, not under the world graph, not an object whose category the Objects filters hide, and not in a tab left in the background
    - the speaker under the menu button is the same switch on the map, pressed while the setting is on ([Controls](#controls))
    - what sounds is what an object sounds by itself in the game, with nobody playing, on the frames the game makes it on:
      the ticks, blips and hums of what stands on a screen and the steps, strokes, breaths and voices of what lives on it, a creature in the background as the game voices one there, each marked as heard on the map in its card's Sounds fold.
      A sound that a level's own sounds hold nothing of is silent there as in the game, which the card says too, and of the Mines on a screen only one ticks, the first the game builds there.
    - Where the map parts from the game it does so on purpose:
      every object is drawn and sounded from the state it is placed in, and alone, so a sleeper the game wakes as its screen loads snores on, the Slogs it sets on Abe keep their posts and bark, and nothing answers another object;
      what the game does once comes again, a Bat flying and calling from its perch anew;
      a creature that has walked in from the next screen is heard where it is seen;
      and no limit of 24 voices is kept, so a crowded screen sounds what the game would have cut
    - the other releases of either game and an embedded map play none of the map's own sounds, and where nothing can sound the setting's row says why
    - an object's encyclopedia card plays its own sounds on a press whether the setting is on or off, a press being the request, where the setting governs what the map sounds by itself
    - "List all sounds", at the foot of the group, opens the game's library of sounds in Settings' place, Settings gone at once:
      Abe first, his sounds open, then every kind of object the map places that makes a sound of its own, under the sidebar's categories and by name, what the game makes by the one kind of object that places it under that kind's, as the Elum by its start, then what the game makes that the map places nowhere, under Not placed on the map and by name, a leading "The" aside, from the bullets, the pause menu and the Shrykull to a sleeper's Zs.
      - Each is a fold saying how many sounds it lists, its head kept at the very top of the list while it is open and its sounds scroll under it, a sound the keyboard moves to scrolling clear of the head, and plays its own sounds as its card does, as in the level you are looking at and in that level's reverb, one sound at a time whether the setting is on or off;
        what a kind makes through another, a Slig's bullets, stands in that other's fold.
      - Closing a fold stops what it plays, the echo of a sound that has played out ringing on, and closing the library, by Escape, its ×, a click beside it or the back button, stops it all, echo and all, and puts the keyboard back on the gear.
      - A box at its head filters it as the search box does, a space between words asking for all of them and a comma or "or" for any:
        a kind of object none of whose sounds match is hidden, one with some opens with the rest of its sounds hidden, its fold saying how many it keeps, a sound that is playing stops as the filter hides it, and where none match the list says there is no sound by that name.
        Escape in the box clears it before it closes anything, and clearing it puts every fold back as it stood.
      - On a release or in a browser that plays no sound it says so, and offline its folds say what a card's Sounds would
    - the samples are fetched only once the setting is on, or one at a time as a sound is pressed, a few kilobytes for a path, and a card's open Sounds, a fold of the list of every sound or a search that lists sounds fetches their game's index to name them and the file of each level's sounds it voices them as in;
      "Keep the map on this device" stores those that have been fetched, and its download of a game every one, so an offline visit sounds what an earlier one heard or downloaded and is silent for the rest, a card saying why and, with "Keep the map on this device" on, that downloading the game keeps all its sounds;
      with that setting on, both games' indexes are fetched as a visit's first view stands, to count what the device keeps
  - "Reverb" (on by default) plays the map's sounds and a card's through the PlayStation's reverb, as deep as the game sets it for the level.
    Off, every sound plays dry, as its sample is on the disc; switching it off stops the map's echo at once and lets go of a card's sound that is playing or still ringing
