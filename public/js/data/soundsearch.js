// The catalogue's sounds as search targets, matched by the search box's grammar. No DOM, so it stays
// importable in bare Node.

import { cardsOf, libraryOf, wordsOf } from "../model/soundcards.js";
import { matchesBy, rankFor } from "../ui/searchquery.js";

// words with their double quotes taken out, straight or curly, and their apostrophes made straight,
// so speech typed in either quotes matches a label that quotes it and a word a phone types with a
// curly apostrophe matches one a label spells with a straight one
const unquoted = (text) => text.replace(/["“”]/g, "").replace(/[‘’]/g, "'");

// a game's sounds in its library's order, each a maker's entry with the text a query is matched
// over: its label and group, its maker's name and type, and the game's words for its effects
export const soundCandidates = (game) =>
  libraryOf(game).flatMap(({ makers }) =>
    makers.flatMap(({ maker, name }) =>
      cardsOf(game, maker).map(({ id, label, group, calls, pending }) => ({
        game,
        maker,
        name,
        id,
        label,
        group,
        entry: `${maker} ${id}`,
        pending: !!pending,
        text: unquoted([label, group, name, maker, wordsOf(calls)].join(" ").toLowerCase()),
      })),
    ),
  );

// the sounds of a game a query matches, those whose label or maker's name answers it best first
export function matchSounds(game, groups, terms) {
  const bare = (held) => held.map(unquoted).filter(Boolean);
  const asked = groups.map(bare).filter((group) => group.length);
  const words = bare(terms);
  return soundCandidates(game)
    .filter((c) => matchesBy(asked, (term) => c.text.includes(term)))
    .map((c) => ({
      ...c,
      rank: Math.min(rankFor(unquoted(c.label), words), rankFor(c.name, words)),
    }))
    .sort((a, b) => a.rank - b.rank);
}

// the sounds of the games named that a query matches for search, none on its way: those answering
// it best first, and of those the game in hand's
export const soundHits = (games, groups, terms, current) =>
  games
    .flatMap((game) => matchSounds(game, groups, terms).filter((c) => !c.pending))
    .sort((a, b) => a.rank - b.rank || (b.game === current) - (a.game === current));
