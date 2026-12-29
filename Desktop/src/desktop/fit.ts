// How wide words are in Jost, so a title can be set as large as its place
// allows before it is on the screen.

let pen: CanvasRenderingContext2D | null = null;
const widths = new Map<string, number>();

/** The width of a text at one pixel high, in the weight of a title. */
export function widthPerPx(text: string, weight = 500): number {
  const key = weight + text;
  let w = widths.get(key);
  if (w === undefined) {
    pen ??= document.createElement("canvas").getContext("2d");
    if (!pen) return text.length * 0.5;
    pen.font = `${weight} 100px Jost, "Century Gothic", "Segoe UI", sans-serif`;
    w = pen.measureText(text).width / 100;
    if (widths.size > 4000) widths.clear();
    widths.set(key, w);
  }
  return w;
}

/** Forgotten once the lettering is in: what was measured before is wrong. */
export const forgetWidths = () => widths.clear();

/** How many lines the words take at this size. */
function linesAt(text: string, size: number, width: number, tight: number): number {
  const w = (s: string) => widthPerPx(s) * size + s.length * size * tight;
  let lines = 1, line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (w(next) <= width) { line = next; continue; }
    if (w(word) > width) return 99;
    if (line) lines++;
    line = word;
  }
  return lines;
}

export type Fit = { size: number; line: number; lines: number };

/** The largest a title can be set: on one line while that stays large, else on
 *  as many as `lines`, and cut off at the end when even the smallest is too long. */
export function fitTitle(text: string, width: number, max: number, min: number, lines = 2, tight = -0.025): Fit {
  const size = (s: number, n: number): Fit => ({ size: Math.round(s), line: Math.round(s * (n === 1 ? 1.1 : 1.06)), lines: n });
  const one = width / Math.max(0.01, widthPerPx(text) + text.length * tight);
  if (one >= max * 0.7) return size(Math.min(max, one * 0.985), 1);
  for (let n = 2; n <= lines; n++) {
    // The more lines, the smaller: the block it stands in does not grow.
    for (let s = max * (n === 2 ? 0.7 : 0.56); s >= min; s -= 1) if (linesAt(text, s, width, tight) <= n) return size(s, n);
  }
  return size(Math.max(min, Math.min(one, max * 0.7)), one >= min ? 1 : lines);
}

/** The largest a title can be set in a block of this width and height, on as
 *  many lines as that takes. */
export function fitBlock(text: string, width: number, height: number, max: number, min: number, lines = 3, tight = -0.035, lead = 0.94): Fit {
  let best: Fit | null = null;
  for (let n = 1; n <= lines; n++) {
    for (let s = Math.min(max, height / (n * lead)); s >= min; s -= 1) {
      if (linesAt(text, s, width, tight) > n) continue;
      if (!best || s > best.size + 1) best = { size: Math.floor(s), line: Math.round(Math.floor(s) * lead), lines: n };
      break;
    }
  }
  return best ?? { size: Math.round(min), line: Math.round(min * 1.06), lines: Math.max(1, Math.min(lines, Math.floor(height / (min * 1.06)))) };
}
