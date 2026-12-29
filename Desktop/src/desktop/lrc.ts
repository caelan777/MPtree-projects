// The words of a song as they are saved are plain text, or an .lrc file's: every
// line with the moment it is sung in front of it. Those can be followed.

export type TimedLine = {
  at: number; text: string;
  /** Nothing is sung here for a while. */
  rest?: boolean;
};

const STAMP = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
const ONE_STAMP = /\[\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?\]/;
const NOTE = /^\s*\[(?:ar|ti|al|au|by|length|offset|re|ve|#)\s*:[^\]]*\]\s*$/i;

/** The lines with their moments, in the order they are sung, or null when these
 *  words have none. */
export function timedLines(words: string): TimedLine[] | null {
  const shift = Number(/^\s*\[offset:\s*([+-]?\d+)\s*\]/im.exec(words)?.[1] ?? 0) || 0;
  const out: TimedLine[] = [];
  for (const raw of words.split(/\r?\n/)) {
    const stamps = [...raw.matchAll(STAMP)];
    if (stamps.length === 0) continue;
    // The word-by-word kind has moments inside the line as well: <00:12.30>.
    const text = raw.replace(STAMP, "").replace(/<\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?>/g, "").replace(/\s+/g, " ").trim();
    for (const m of stamps) {
      const part = m[3] ? Number(m[3].padEnd(3, "0")) : 0;
      out.push({ at: Math.max(0, (Number(m[1]) * 60 + Number(m[2])) * 1000 + part - shift), text });
    }
  }
  if (out.filter(l => l.text).length < 2) return null;
  return out.sort((a, b) => a.at - b.at);
}

/** From how long without words on it has a line of its own. */
const REST_MS = 4500;

/** The same lines, with a rest where only the music goes on: before the first
 *  one, and where the file has an empty line with a long time after it. */
export function withRests(lines: TimedLine[]): TimedLine[] {
  const out = lines.map((l, i) => (!l.text && lines[i + 1] && lines[i + 1].at - l.at >= REST_MS ? { ...l, rest: true } : l));
  return out[0]?.text && out[0].at >= REST_MS ? [{ at: 0, text: "", rest: true }, ...out] : out;
}

/** The words to read, without moments or the notes at the top of an .lrc. */
export function plainWords(words: string): string {
  return words.split(/\r?\n/).filter(l => !NOTE.test(l)).map(l => (ONE_STAMP.test(l) ? l.replace(STAMP, "").trim() : l)).join("\n").trim();
}

/** Which line is being sung, or -1 before the first. */
export function lineAt(lines: TimedLine[], ms: number): number {
  let lo = 0, hi = lines.length - 1, found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].at <= ms) { found = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return found;
}
