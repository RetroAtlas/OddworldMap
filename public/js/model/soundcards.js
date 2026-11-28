// The bank a path sounds through and why a page plays none of a dataset's sound. A leaf, importable
// in bare Node.

// the bank a path sounds through, its level's ender's where it carries a section and else its
// level's own, or null where a sidecar names none for it
export const bankOf = (sounds, lvl, path) => {
  const level = sounds.levels[lvl.short];
  return (path.section ? level?.ender : level)?.bank ?? null;
};

// why a page asks for none of a dataset's sound, in the words of the setting's row, or null
export function soundless(page) {
  if (page.embedded) return "Not played in an embedded map.";
  if (page.release) return "Only the release the map is built on plays sound.";
  return null;
}
