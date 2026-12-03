// The sound files a game keeps on the device: no DOM, so it stays importable in bare Node.

// each bank's file an index names and every body those files name, each once, a bank's file ahead
// of its bodies in the index's order
export function soundFiles(index, banks) {
  const out = new Set();
  for (const [bank, file] of Object.entries(index.banks)) {
    out.add(file);
    for (const tone of banks[bank]?.tones ?? [])
      if (typeof tone.file === "string") out.add(tone.file);
  }
  return [...out];
}
