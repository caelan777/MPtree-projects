// ─── THE TURNTABLE ───────────────────────────────────────────────────────────
// Where everything on the turntable stands, worked out from the size of the
// window: the record, the arm, and the line down the side of the record that
// the songs follow. Only arithmetic, so it can be tested without a screen.
//
// Three places share it. On Songs the record is half out of the window on the
// left and the arm comes down from above the top edge. On Playing the whole
// deck is in view, with the arm's base beside it. On the pages without a
// record (playlists, covers, Discover) it has slid out to the left.

export type Point = { x: number; y: number };

export type Deck = {
  W: number; H: number;
  /** The record: its middle and its radius. */
  cx: number; cy: number; R: number;
  /** The arm: the point it turns round, its length up to the needle, how thick
   *  it is drawn (1 on a window 900 high), and how far its head is turned in. */
  px: number; py: number; L: number; k: number; cant: number;
  /** The ring of dots round the record. */
  ring: number;
  /** Where the needle comes down, where the last groove is, and where the arm
   *  stands while nothing plays. */
  outer: number; inner: number; rest: number;
};

const RAD = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** From the middle of the record: 0 is the outermost groove, 1 the last. */
const OUTER = 0.935;
const INNER = 0.285;

/** The strip with the menu along the top, and the line along the bottom. */
export const TOP_H = 64;
export const FOOT_H = 68;
/** How far things stay from the sides of the window. */
export const sidePad = (W: number) => clamp(W * 0.0334, 26, 60);

/** The deck on Songs. The playing song's name stands at the height of the
 *  middle of the record, so everything is measured from there. */
export function songsDeck(W: number, H: number): Deck {
  const R = Math.min(H * 0.5556, W * 0.72);
  const cx = Math.min(W * 0.4764 - R, R + 40);
  const cy = H / 2;
  // The arm comes down from above the window. Its point is far enough to the
  // left that at the start of a song, when it is furthest out, it still
  // stays off the names beside the record.
  const px = cx + 0.58 * R, py = Math.min(cy - 1.02 * R, -0.12 * R);
  // Two fifths into a song the needle is a little under the middle.
  const at = { x: cx + 0.636 * R * Math.cos(6 * RAD), y: cy + 0.636 * R * Math.sin(6 * RAD) };
  return {
    W, H, cx, cy, R, px, py, L: dist({ x: px, y: py }, at), k: clamp(R / 500, 0.62, 1.25) * 0.88, cant: 0,
    ring: R + Math.max(11, R * 0.03), outer: R * OUTER,
    // On a tall narrow window the middle of the record is out of sight. The
    // needle is not: its last groove is then one that can be seen.
    inner: Math.max(R * INNER, 46 - cx), rest: R,
  };
}

/** The deck behind the covers: a sliver of the record on the left. */
export function coversDeck(W: number, H: number): Deck {
  const d = songsDeck(W, H);
  return moved(d, coversEdge(W) - d.R - d.cx, 0);
}

export const coversEdge = (W: number) => clamp(W * 0.17, 120, 300);

/** Beside a page (Settings, Discover and the others): as far to the left as
 *  it takes to have all of the record's side in view next to it. */
export function besideDeck(W: number, H: number): Deck {
  const d = songsDeck(W, H);
  return moved(d, Math.min(0, sideAt(d, 40) - 40 - (d.cx + d.R)), 0);
}

/** Out of the window, for the pages without a record. */
export function awayDeck(W: number, H: number): Deck {
  const d = songsDeck(W, H);
  return moved(d, -(d.cx + d.R) - 90, 0);
}

const moved = (d: Deck, dx: number, dy: number): Deck => ({ ...d, cx: d.cx + dx, cy: d.cy + dy, px: d.px + dx, py: d.py + dy });

/** What stands round the deck on Playing. */
export type PlayLayout = {
  deck: Deck; s: number;
  /** Start and stop, and what stands with it. */
  key: { x: number; y: number; size: number };
  /** The speed slider: the middle of its rail. */
  fader: { x: number; y: number; h: number };
  /** The words on the right. */
  col: { x: number; w: number; top: number };
  pad: number;
};

/** The deck on Playing. Drawn for 1440 by 900 and scaled from there: by the
 *  height as long as the words keep enough room beside it. */
export function playLayout(W: number, H: number): PlayLayout {
  const pad = sidePad(W);
  const need = clamp(W * 0.24, 236, 340);
  // From the arm's weight, which stays under the menu, to the edge of the
  // platter: 820 at full size.
  const s = clamp(Math.min((H - TOP_H - 12) / 820, (W - need - pad) / 1096), 0.4, 1.5);
  // On a very wide window the deck moves in from the left.
  const free = W - 1096 * s - pad - clamp(W * 0.31, 280, 560);
  const shift = free > 0 ? free * 0.45 : 0;
  const R = 374 * s;
  const cx = 462 * s + shift, cy = Math.max(TOP_H + 412 * s, H * 0.5);
  const px = cx + 516 * s, py = cy - 306 * s;
  const keySize = clamp(88 * s, 46, 104);
  const colX = 1096 * s + shift;
  return {
    s, pad,
    deck: {
      W, H, cx, cy, R, px, py, L: 618 * s, k: s, cant: -16,
      ring: R + 18 * s, outer: R * OUTER, inner: R * INNER, rest: R * 1.13,
    },
    key: { x: Math.max(pad, 48 * s + shift), y: H - Math.max(24, 44 * s) - keySize, size: keySize },
    fader: { x: 1004 * s + shift, y: cy - 2 * s, h: 330 * s },
    col: { x: colX, w: Math.min(W - colX - pad, 640), top: Math.max(TOP_H + 12, 148 * s) },
  };
}

/** The lyrics on Playing, in the place of the record: from under the button
 *  that opens them down to the keys, and as wide as it is to the words on the
 *  right. The button is there with the record too, in the corner above it. */
export type WordsPlace = {
  button: { x: number; y: number; h: number };
  x: number; y: number; w: number; h: number;
  /** Of the letters. */
  size: number;
};
export function wordsPlace(p: PlayLayout): WordsPlace {
  const { key, col, s } = p;
  const button = { x: key.x, y: TOP_H + 8, h: 40 };
  const y = button.y + button.h + 10;
  const w = col.x - clamp(76 * s, 36, 100) - key.x, h = key.y - clamp(20 * s, 8, 28) - y;
  return { button, x: key.x, y, w, h, size: Math.round(clamp(Math.min(w / 19.5, h / 12.5), 19, 58)) };
}

/** How far to the right something in the corner above the record may go, down
 *  to this height, before it touches the ring of dots. */
export function cornerRoom(d: Deck, y: number): number {
  const r = d.ring + 7, dy = d.cy - y;
  return dy >= r ? d.W : d.cx - Math.sqrt(r * r - dy * dy);
}

/** The playlists: sleeves in a crate on the left, what is in the front one on
 *  the right. */
export type Crate = {
  /** The front sleeve, which runs out of the window at the bottom. */
  left: number; width: number; y: number;
  /** How many stand behind it, how far apart, and how much narrower each is. */
  behind: number; step: number; less: number;
  /** Its size against the drawing, 836 wide. */
  s: number;
  /** The songs beside it. */
  col: { x: number; w: number; top: number };
};
export function crateLayout(W: number, H: number, lists: number): Crate {
  const pad = sidePad(W) + 4;
  const colW = clamp(W * 0.3, 270, 600), gap = clamp(W * 0.05, 40, 96);
  const width = Math.min(W - 2 * pad + 4 - gap - colW, H * 1.3);
  const left = Math.max(pad, (W - width - gap - colW) / 2);
  const step = clamp(H * 0.0622, 36, 66), top = TOP_H + clamp(H * 0.031, 12, 34);
  // The front one keeps nearly half of the height; the rest is for the others.
  const room = Math.floor((H * 0.532 - 44 - top) / step);
  const behind = clamp(Math.min(room, 9), 1, Math.max(1, lists - 1));
  return {
    left, width, y: Math.max(top + behind * step + 44, H * 0.36), behind, step, less: width * 0.0263, s: width / 836,
    col: { x: left + width + gap, w: colW, top },
  };
}

// ─── the side of the record ──────────────────────────────────────────────────

/** How far a song's name stays from the record, past the dots. */
export const gapOf = (d: Deck) => clamp(20 + d.R * 0.052, 30, 62);

/** Where the text on this height begins: along the record, with room for the
 *  dots. Above and below a record that is shorter than the window, past the
 *  arm. */
export function sideAt(d: Deck, y: number): number {
  const dy = y - d.cy;
  const half = d.R * d.R - dy * dy;
  return Math.max(40, d.px + 60, d.cx + (half > 0 ? Math.sqrt(half) : 0) + gapOf(d));
}

// ─── the arm ─────────────────────────────────────────────────────────────────

/** Length of the head, and what the needle's own place does to the arm: the
 *  head is turned in, so the needle is a little beside the arm's own line. */
const HEAD = 84;
export function needleArm(d: Deck): { reach: number; off: number } {
  const h = HEAD * d.k, a = d.cant * RAD;
  const x = d.L - h + h * Math.cos(a), y = h * Math.sin(a);
  return { reach: Math.hypot(x, y), off: Math.atan2(y, x) / RAD };
}
export const headLength = (d: Deck) => HEAD * d.k;

/** Where the needle is when it stands on a groove this far from the middle:
 *  where the arm's reach crosses the groove, on the side the arm comes from. */
export function needleAt(d: Deck, r: number): Point {
  const { reach } = needleArm(d);
  const dx = d.px - d.cx, dy = d.py - d.cy;
  const D = Math.hypot(dx, dy);
  const along = clamp((r * r - reach * reach + D * D) / (2 * D), -r, r);
  const across = Math.sqrt(Math.max(0, r * r - along * along));
  const ux = dx / D, uy = dy / D;
  // Of the two crossings, the one further to the right and down.
  return { x: d.cx + along * ux - across * uy, y: d.cy + along * uy + across * ux };
}

/** The arm's own angle, in degrees, for a needle on that groove. */
export function armAngle(d: Deck, r: number): number {
  const p = needleAt(d, r);
  return Math.atan2(p.y - d.py, p.x - d.px) / RAD - needleArm(d).off;
}

/** From how far a song is to the groove, and back. */
export const grooveOf = (d: Deck, at: number) => d.outer + (d.inner - d.outer) * clamp(at, 0, 1);
export const placeOf = (d: Deck, r: number) => clamp((r - d.outer) / (d.inner - d.outer), 0, 1);

// ─── the list along the record ───────────────────────────────────────────────

/** The song that is on takes the room of this many. The rows of the compact
 *  list are lower, so there it takes more of them. */
export const BIG = 4.4;
export const bigRows = (compact: boolean) => (compact ? 6 : BIG);

/** The height of one song, from the height of the window. */
export const rowHeight = (H: number, compact: boolean) =>
  compact ? Math.round(clamp(H * 0.0445, 30, 44)) : Math.round(clamp(H * 0.0645, 42, 66));

export type ListShape = {
  /** How many songs, and which of them is drawn large (-1: none) in the room
   *  of how many. */
  count: number; big: number; rows: number; row: number;
  /** Room above the first and below the last. */
  before: number; after: number;
  /** Rows of something else under the songs. */
  tail: number;
};
export const rowTop = (l: ListShape, i: number) => l.before + i * l.row + (l.big >= 0 && i > l.big ? (l.rows - 1) * l.row : 0);
export const rowTall = (l: ListShape, i: number) => (i === l.big ? l.rows : 1) * l.row;
export const listTall = (l: ListShape) => l.before + (l.count + (l.big >= 0 ? l.rows - 1 : 0) + l.tail) * l.row + l.after;

/** The rows between these heights in the list, both ends included; past the
 *  last song they are rows of the tail. */
export function rowsBetween(l: ListShape, from: number, to: number): [number, number] {
  const last = l.count + l.tail - 1;
  if (last < 0) return [0, -1];
  const find = (y: number) => {
    const i = (y - l.before) / l.row;
    return Math.floor(l.big >= 0 && i >= l.big + 1 ? Math.max(l.big, i - (l.rows - 1)) : i);
  };
  return [clamp(find(from), 0, last), clamp(find(to), 0, last)];
}

const light = (c: number[]) => {
  const [r, g, b] = c.map(v => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const hex = (s: string) => /^#[0-9a-f]{6}$/i.test(s) ? [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)) : null;

/** A colour a part of the way to another one. */
export function towards(from: string, to: string, part: number): string {
  const a = hex(from), b = hex(to);
  return a && b ? "#" + a.map((v, i) => Math.round(v + (b[i] - v) * part).toString(16).padStart(2, "0")).join("") : from;
}

/** How far words in this ink may fade on this ground and still be easy to
 *  read (4.5 to 1), as a part of their strength. A quarter at most. */
export function fadeRoom(ink: string, ground: string): number {
  const a = hex(ink), b = hex(ground);
  if (!a || !b) return 0.08;
  const under = light(b);
  for (let f = 0.26; f > 0.04; f -= 0.02) {
    const l = light(a.map((v, i) => v * (1 - f) + b[i] * f));
    if ((Math.max(l, under) + 0.05) / (Math.min(l, under) + 0.05) >= 4.5) return Number(f.toFixed(2));
  }
  return 0.04;
}
