import { describe, expect, it } from "vitest";
import {
  armAngle, awayDeck, besideDeck, BIG, bigRows, cornerRoom, coversDeck, crateLayout, fadeRoom, grooveOf, listTall, needleAt, placeOf,
  playLayout, rowHeight, rowsBetween, rowTall, rowTop, sideAt, sidePad, songsDeck, TOP_H, wordsPlace, type ListShape,
} from "./deck";

// Every kind of window the wide layout can get: from the smallest it starts at
// to a television, flat ones and tall ones.
const SIZES: [number, number][] = [];
for (const W of [900, 960, 1100, 1200, 1280, 1366, 1440, 1600, 1920, 2560, 3440, 3840])
  for (const H of [420, 480, 560, 640, 700, 768, 900, 1080, 1300, 1440, 2100]) SIZES.push([W, H]);
const each = (what: (W: number, H: number, at: string) => void) => SIZES.forEach(([W, H]) => what(W, H, `${W}x${H}`));

describe("the record on Songs", () => {
  it("leaves room for the names, on every row", () => each((W, H, at) => {
    const d = songsDeck(W, H);
    for (let y = 70; y < H - 60; y += 20) {
      const x = sideAt(d, y);
      expect(x, at).toBeGreaterThanOrEqual(40);
      expect(W - x - sidePad(W), at).toBeGreaterThan(300);
    }
  }));

  it("keeps the needle on the record and in the window for a whole song", () => each((W, H, at) => {
    const d = songsDeck(W, H);
    let last = -Infinity;
    for (let i = 0; i <= 20; i++) {
      const r = grooveOf(d, i / 20), n = needleAt(d, r);
      expect(Math.hypot(n.x - d.cx, n.y - d.cy), at).toBeCloseTo(r, 3);
      expect(n.x, at).toBeGreaterThan(0);
      expect(n.y, at).toBeGreaterThan(0);
      expect(n.y, at).toBeLessThan(H);
      // It only ever goes one way.
      const turn = armAngle(d, r);
      expect(turn, at).toBeGreaterThan(last);
      last = turn;
    }
  }));

  it("moves out of the way for a page, for covers and for playlists", () => each((W, H, at) => {
    const d = songsDeck(W, H), beside = besideDeck(W, H), covers = coversDeck(W, H), away = awayDeck(W, H);
    for (const m of [beside, covers, away]) expect([m.R, m.cy, m.L], at).toEqual([d.R, d.cy, d.L]);
    expect(beside.cx, at).toBeLessThanOrEqual(d.cx);
    expect(beside.cx + beside.R, at).toBeGreaterThan(60);
    expect(away.cx + away.R, at).toBeLessThan(0);
    expect(covers.cx + covers.R, at).toBeGreaterThan(100);
  }));
});

describe("the deck on Playing", () => {
  it("fits, with room for the words beside it", () => each((W, H, at) => {
    const p = playLayout(W, H);
    expect(p.deck.cx - p.deck.R, at).toBeGreaterThan(0);
    expect(p.col.w, at).toBeGreaterThan(220);
    expect(p.col.x + p.col.w, at).toBeLessThanOrEqual(W);
    expect(p.key.x, at).toBeGreaterThan(0);
    expect(p.key.y + p.key.size, at).toBeLessThan(H);
    expect(p.col.x, at).toBeGreaterThan(p.fader.x);
  }));

  it("has the needle on the record from the first note to the last", () => each((W, H, at) => {
    const { deck: d } = playLayout(W, H);
    for (const k of [0, 0.3, 1]) {
      const r = grooveOf(d, k), n = needleAt(d, r);
      expect(Math.hypot(n.x - d.cx, n.y - d.cy), at).toBeCloseTo(r, 3);
      expect(placeOf(d, r), at).toBeCloseTo(k, 6);
    }
  }));
});

describe("the lyrics in the record's place", () => {
  it("fill that side, clear of the menu, the keys and the words beside it", () => each((W, H, at) => {
    const p = playLayout(W, H), w = wordsPlace(p);
    expect(w.button.y, at).toBeGreaterThanOrEqual(TOP_H);
    expect(w.y, at).toBeGreaterThan(w.button.y + w.button.h);
    expect(w.y + w.h, at).toBeLessThan(p.key.y);
    expect(w.x + w.w, at).toBeLessThan(p.col.x - 30);
    // Four lines at least, and about twenty letters on each.
    expect(w.h / (w.size * 1.78), at).toBeGreaterThan(4);
    expect(w.w / w.size, at).toBeGreaterThan(17);
  }));

  it("have a button that stays off the ring of dots", () => each((W, H, at) => {
    const p = playLayout(W, H), { button: b } = wordsPlace(p);
    // Its sign at least; with its word where that fits.
    expect(cornerRoom(p.deck, b.y + b.h - 8), at).toBeGreaterThan(b.x + 20);
    const r = cornerRoom(p.deck, b.y + b.h);
    if (r < W) expect(Math.hypot(r - p.deck.cx, b.y + b.h - p.deck.cy), at).toBeGreaterThan(p.deck.ring);
  }));
});

describe("the crate with playlists", () => {
  it("has a front sleeve and a column of songs in every window", () => each((W, H, at) => {
    for (const lists of [1, 2, 7, 100]) {
      const c = crateLayout(W, H, lists);
      expect(c.width, at).toBeGreaterThan(280);
      expect(c.left, at).toBeGreaterThanOrEqual(sidePad(W));
      expect(c.col.x + c.col.w, at).toBeLessThanOrEqual(W - sidePad(W) + 1);
      expect(c.behind, at).toBeGreaterThanOrEqual(1);
      // At least a good part of the front one is in sight, and the ones behind
      // it stay narrower than it.
      expect(H - c.y, at).toBeGreaterThan(H * 0.35);
      expect(c.width - c.behind * c.less, at).toBeGreaterThan(c.width * 0.7);
    }
  }));
});

describe("the list along the record", () => {
  const shape = (over: Partial<ListShape> = {}): ListShape => ({ count: 1000, big: 40, rows: BIG, row: 45, before: 84, after: 84, tail: 3, ...over });

  it("finds the rows that are in the window", () => {
    for (const l of [shape(), shape({ rows: bigRows(true), row: 31 }), shape({ big: -1 }), shape({ big: 0 }), shape({ big: 999 }), shape({ count: 1, big: 0, tail: 0 })]) {
      const n = l.count + l.tail;
      for (const i of [0, 1, 39, 40, 41, 500, n - 1].filter(k => k < n)) {
        const y = rowTop(l, i) + rowTall(l, i) / 2;
        expect(rowsBetween(l, y, y)).toEqual([i, i]);
      }
      expect(rowsBetween(l, 0, listTall(l))).toEqual([0, n - 1]);
    }
    expect(rowsBetween(shape({ count: 0, big: -1, tail: 0 }), 0, 900)).toEqual([0, -1]);
  });

  it("is as tall as its rows and the room around them", () => {
    const l = shape();
    expect(listTall(l)).toBeCloseTo(rowTop(l, 1002) + rowTall(l, 1002) + l.after, 6);
    expect(rowTop(l, 41) - rowTop(l, 40)).toBeCloseTo(BIG * l.row, 6);
  });

  it("has rows that can be hit in every window", () => each((_, H, at) => {
    expect(rowHeight(H, false), at).toBeGreaterThanOrEqual(42);
    expect(rowHeight(H, true), at).toBeGreaterThanOrEqual(30);
  }));
});

describe("words that fade", () => {
  it("stay easy to read", () => {
    expect(fadeRoom("#ffffff", "#000000")).toBe(0.26);
    expect(fadeRoom("#9a9a9a", "#000000")).toBeGreaterThan(0.18);
    expect(fadeRoom("#666666", "#ffffff")).toBeLessThan(0.14);
    // Too light to begin with, or a ground without a plain colour: nearly nothing.
    expect(fadeRoom("#888888", "#ffffff")).toBe(0.04);
    expect(fadeRoom("#9a9a9a", "linear-gradient(red, blue)")).toBe(0.08);
  });
});
