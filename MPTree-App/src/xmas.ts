import { useSyncExternalStore } from "react";
import { Preferences } from "@capacitor/preferences";
import { usedEnough, useUsedEnough } from "./usage";

// ─── CHRISTMAS ───────────────────────────────────────────────────────────────
// Christmas 2026, the simple way (Caelan, 3 Dec, after test build 151 had three
// presents): one present at the top of the songs in the Christmas days, and
// everything comes out of it. The red record, the green record, the hat on the
// mark, snow in the app and an app icon of its own. The red record, the hat and
// the icon are free; the green record and the snow carry a red lock until
// there is Pro, and are a limited edition: they can be had in the Christmas
// days only (see "The limited edition" below).
//
// Opened, they fly into Personalise and into Christmas, a style next to Aviela
// and Lantern. Christmas opens with snow the way Aviela opens with a lily and
// Lantern with light (StyleReveal). The style stays after Christmas; the wall
// of sleeves on the way to Discover is a coloured Christmas one in the
// Christmas days only, and the usual one again after.
//
// Whether the present was opened is kept on this device only: a present is a
// moment. No React components here and nothing from look.ts, so look.ts can
// ask what is someone's.

/** Test builds can pretend the Christmas days are over, to see what is left
 *  after them. Never kept: the app started again is back to the real date. */
let over = false;

/** The Christmas days: 1 up to and including 26 December. */
export function isChristmas(now = new Date()): boolean {
  return !over && now.getMonth() === 11 && now.getDate() <= 26;
}

/** When the Christmas days end: the start of 27 December, on this phone's clock. */
export function christmasEndsAt(now = new Date()): number {
  return new Date(now.getFullYear(), 11, 27).getTime();
}

export const XMAS_RECORDS = ["xmas-red", "xmas-green"] as const;
export type XmasRecord = typeof XMAS_RECORDS[number];
export const isXmasRecord = (v: string): v is XmasRecord => (XMAS_RECORDS as readonly string[]).includes(v);

/** The colours Christmas is drawn in, here and in components/Xmas.tsx. */
export const XMAS = {
  red: "#c8202f", redDeep: "#8f0e25", pine: "#0f3d2e", holly: "#1f5a3d", gold: "#d9b25f", snow: "#f6f1e7",
} as const;

// ─── The present ─────────────────────────────────────────────────────────────

const KEY = "mptree_xmas_present";
const LIMITED_KEY = "mptree_xmas_limited";
let opened = false;
let claimed = false;
/** Things on their way into Personalise: "coming" while they fly, so the
 *  Christmas tile waits for them, "landed" once they are in. */
export type Arrival = "none" | "coming" | "landed";
let arrival: Arrival = "none";
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
/** Counts every change, so one hook can follow all of Christmas. */
let version = 0;
const emit = () => { version++; listeners.forEach(l => l()); };
/** Renders again on any change to Christmas: the present, the limited
 *  edition, the things on their way in, the pretended date. */
export function useXmasVersion(): number { return useSyncExternalStore(subscribe, () => version, () => version); }

export async function loadXmas(): Promise<void> {
  try {
    // Or-ed: a claim made while this was still reading must not be lost.
    opened = opened || (await Preferences.get({ key: KEY })).value === "1";
    claimed = claimed || (await Preferences.get({ key: LIMITED_KEY })).value === "1";
    emit();
  } catch { /* still wrapped, then */ }
}

/** The present was opened on this phone: Christmas is theirs. */
export function xmasOpened(): boolean { return opened; }
export function useXmasOpened(): boolean { return useSyncExternalStore(subscribe, () => opened, () => opened); }
/** The present comes up to Christmas Day, not after (Caelan, 3 Dec). */
export function presentDays(now = new Date()): boolean {
  return !over && now.getMonth() === 11 && now.getDate() <= 25;
}
/** The present is there to be opened: up to Christmas, not opened yet, and
 *  MPTree used for 5 minutes in all (usage.ts). */
export function presentWaiting(): boolean { return !opened && presentDays() && usedEnough(); }
export function usePresentWaiting(): boolean { useXmasOpened(); useUsedEnough(); useXmasVersion(); return presentWaiting(); }

export function markXmasOpened(): void {
  opened = true;
  Preferences.set({ key: KEY, value: "1" }).catch(() => {});
  emit();
}
/** Test builds: the present wrapped again, to open it once more, and the
 *  limited edition not had yet. */
export function wrapXmasAgain(): void {
  opened = false;
  claimed = false;
  Preferences.remove({ key: KEY }).catch(() => {});
  Preferences.remove({ key: LIMITED_KEY }).catch(() => {});
  emit();
}

// ─── The limited edition ─────────────────────────────────────────────────────
// The green record and the snow (Caelan, 3 Dec; the icon is free): they come
// with Pro, and only in the Christmas days. Whoever has Pro in those days,
// even one day of it for an ad, keeps them for good, without Pro; nobody gets
// them new once the days are over. Kept on this
// device, like the present.

/** Pro in the Christmas days: the limited edition is theirs to keep. */
export function claimLimited(): void {
  if (claimed || !isChristmas()) return;
  claimed = true;
  Preferences.set({ key: LIMITED_KEY, value: "1" }).catch(() => {});
  emit();
}
/** The limited edition is theirs for good: Pro, bought or a day for an ad,
 *  in the Christmas days (Caelan, 3 Dec). The green record and the snow are
 *  then free on this phone, Pro or not, also after Christmas. */
export function limitedKept(): boolean { return claimed; }
/** The limited edition can be had: in the Christmas days, or kept from them. */
export function limitedOpen(): boolean { return claimed || isChristmas(); }
export function useLimitedOpen(): boolean { useXmasVersion(); return limitedOpen(); }

/** Test builds: pretend the Christmas days are over, or bring them back. */
export function pretendChristmasOver(v: boolean): void {
  over = v;
  emit();
}
export function christmasPretendedOver(): boolean { return over; }

export function useArrival(): Arrival { return useSyncExternalStore(subscribe, () => arrival, () => arrival); }
export function setArrival(a: Arrival): void {
  if (a === arrival) return;
  arrival = a;
  emit();
}

// The present's things end in Personalise's Christmas tile, and from there
// the style opens the way a tap on the tile opens it. Personalise says here
// how to do that while it is open.
type Point = { x: number; y: number };
let revealer: ((at: Point) => void) | null = null;
export function listenXmasReveal(fn: (at: Point) => void): () => void {
  revealer = fn;
  return () => { if (revealer === fn) revealer = null; };
}
/** Opens the Christmas style out of `at`. False when Personalise is not open. */
export function askXmasReveal(at: Point): boolean {
  if (!revealer) return false;
  revealer(at);
  return true;
}

// ─── The hat ─────────────────────────────────────────────────────────────────
// The red "Klassiek" hat of the "Songs page in winter" canvas, in a 60 by 48
// box: the brim at the bottom, the point falling over to the right with its
// pompom. One drawing for the hat on the mark (XmasArt.tsx) and the hat as a
// sticker (flowers.ts).

export const HAT_W = 60;
export const HAT_H = 48;
export const HAT_BODY =
  "<path d='M16 38 C 18 24, 26 12, 38 10 C 46 9, 51 14, 50 21 C 46 18, 41 19, 39 23 C 37 27, 38 33, 40 38 Z' fill='#c8202d'/>"
  + "<path d='M38 10 C 46 9, 51 14, 50 21 C 46 18, 41 19, 39 23 C 37 27, 38 33, 40 38 L 33 38 C 32 28, 33 17, 38 10 Z' fill='#a3141f'/>"
  + "<path d='M22 24 C 25 18, 29 14, 34 12' stroke='#ffffff' stroke-opacity='.3' stroke-width='1.6' stroke-linecap='round' fill='none'/>"
  + "<circle cx='50' cy='22' r='5.5' fill='#ffffff' stroke='#d6d6d6' stroke-width='.9'/>"
  + "<rect x='12' y='35' width='36' height='11' rx='5.5' fill='#ffffff' stroke='#d6d6d6' stroke-width='.9'/>"
  + "<path d='M17 40.5h1M22 39h1M27 41.5h1M32 39.5h1M37 41h1M42 39.5h1' stroke='#cfcfcf' stroke-width='1.3' stroke-linecap='round'/>";
let hatUri = "";
/** The hat as a picture. */
export function hatSrc(): string {
  if (!hatUri) hatUri = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${HAT_W} ${HAT_H}'>${HAT_BODY}</svg>`);
  return hatUri;
}

// ─── The records ─────────────────────────────────────────────────────────────
// Two of the "MPTree winter skin" canvas, one to one: Christmas Red and
// Christmas Green (the canvas's Christmas Night). Drawn as a picture that
// SpinningDisc turns like any other record. The sheen sits on SpinningDisc's
// still layer, the falling snow on the green one on a layer above it.

const svgUri = (body: string) =>
  "data:image/svg+xml," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 360 360'>${body}</svg>`);
const FLAKE = "M20 4v32M6.1 12l27.8 16M6.1 28l27.8-16";
const ring = (n: number, r: number, off: number, draw: (x: number, y: number, deg: number) => string) =>
  Array.from({ length: n }, (_, i) => {
    const a = i / n * Math.PI * 2 + off;
    return draw(+(180 + Math.cos(a) * r).toFixed(1), +(180 + Math.sin(a) * r).toFixed(1), +(a * 180 / Math.PI + 90).toFixed(1));
  }).join("");

const ART: Record<XmasRecord, () => string> = {
  "xmas-red": () => svgUri(
    "<circle cx='180' cy='180' r='180' fill='#b3122e'/>"
    + "<circle cx='180' cy='180' r='176' fill='none' stroke='#8f0e25' stroke-width='8'/>"
    + "<circle cx='180' cy='180' r='169' fill='none' stroke='#f6f1e7' stroke-width='1.4'/>"
    + "<circle cx='180' cy='180' r='138' fill='none' stroke='#f6f1e7' stroke-width='16'/>"
    + "<circle cx='180' cy='180' r='138' fill='none' stroke='#b3122e' stroke-width='7' stroke-dasharray='3 7'/>"
    + "<circle cx='180' cy='180' r='119' fill='none' stroke='#7a0d1f' stroke-width='18'/>"
    + "<circle cx='180' cy='180' r='119' fill='none' stroke='#f6f1e7' stroke-width='3.4' stroke-linecap='round' stroke-dasharray='0 11'/>"
    + "<circle cx='180' cy='180' r='106' fill='none' stroke='#f6f1e7' stroke-width='1.2'/>"
    + "<circle cx='180' cy='180' r='76' fill='none' stroke='#f6f1e7' stroke-width='9' stroke-dasharray='9 4'/>"
    + "<circle cx='180' cy='180' r='64' fill='none' stroke='#f6f1e7' stroke-width='1.2'/>"
    + "<circle cx='180' cy='180' r='56' fill='#c8202f'/>"
    + "<circle cx='180' cy='180' r='51' fill='none' stroke='#f6f1e7' stroke-width='2' stroke-linecap='round' stroke-dasharray='0 6'/>"
    + ring(30, 156, 0, (x, y, d) => `<path transform='translate(${x} ${y}) rotate(${d}) scale(.8) translate(-10 -10)' d='M10 1l6 9h-3l4 6H3l4-6H4z' fill='#f6f1e7'/>`)
    + ring(16, 92, 0.2, (x, y, d) => `<path transform='translate(${x} ${y}) rotate(${d}) scale(.35) translate(-20 -20)' d='${FLAKE}' stroke='#f6f1e7' stroke-width='3.4' stroke-linecap='round' fill='none'/>`)),
  "xmas-green": () => svgUri(
    "<defs><g id='h'><path d='M0 0 C 6 -4, 8 -10, 14 -12 C 12 -8, 16 -6, 20 -8 C 18 -3, 22 0, 26 -1 C 20 4, 10 4, 0 0 Z' fill='#1f5a3d' stroke='#d9b25f' stroke-width='.6'/>"
    + "<path d='M0 0 C -6 -4, -8 -10, -14 -12 C -12 -8, -16 -6, -20 -8 C -18 -3, -22 0, -26 -1 C -20 4, -10 4, 0 0 Z' fill='#1f5a3d' stroke='#d9b25f' stroke-width='.6'/>"
    + "<circle cx='-3' cy='3' r='3.2' fill='#c0242f'/><circle cx='3' cy='3.5' r='3.2' fill='#c0242f'/><circle cx='0' cy='-1' r='3.2' fill='#d52e3a'/><circle cx='-1' cy='-2' r='.9' fill='#ffffff' fill-opacity='.7'/></g></defs>"
    + "<circle cx='180' cy='180' r='180' fill='#0c2219'/>"
    + "<circle cx='180' cy='180' r='176' fill='none' stroke='#0a1d15' stroke-width='8'/>"
    + "<circle cx='180' cy='180' r='172' fill='none' stroke='#d9b25f' stroke-opacity='.55' stroke-width='.8'/>"
    + "<circle cx='180' cy='180' r='140' fill='none' stroke='#d9b25f' stroke-opacity='.75' stroke-width='1.4' stroke-dasharray='2 3'/>"
    + "<circle cx='180' cy='180' r='100' fill='none' stroke='#c0242f' stroke-opacity='.7' stroke-width='1.2'/>"
    + "<use href='#h' transform='translate(180 40)'/><use href='#h' transform='translate(301 250) rotate(120)'/><use href='#h' transform='translate(59 250) rotate(240)'/>"
    + Array.from({ length: 18 }, (_, i) => {
      const a = i / 18 * Math.PI * 2 + 0.1, c = ["#f0d79a", "#e8c77d", "#ff5a5f", "#f0d79a", "#fff3d6"][i % 5];
      const x = (180 + Math.cos(a) * 140).toFixed(1), y = (180 + Math.sin(a) * 140).toFixed(1);
      return `<circle cx='${x}' cy='${y}' r='6' fill='${c}' fill-opacity='.22'/><circle cx='${x}' cy='${y}' r='2.4' fill='${c}'/>`;
    }).join("")
    + "<circle cx='180' cy='180' r='62' fill='#091a13'/>"
    + "<circle cx='180' cy='180' r='61' fill='none' stroke='#d9b25f' stroke-opacity='.35' stroke-width='.6' stroke-dasharray='1 5'/>"
    + "<circle cx='180' cy='180' r='47' fill='#a01d2b'/>"
    + "<circle cx='180' cy='180' r='44' fill='none' stroke='#d9b25f' stroke-width='.9'/>"),
};
const artCache = new Map<XmasRecord, string>();
// The same picture as a bitmap (Caelan, 3 Dec: the player glitched while it
// grew with a Christmas record on). An SVG of a few hundred shapes is drawn
// again at every size the growing player passes through; a bitmap is only
// scaled. Made once, in the background; the SVG shows until it is there.
const bitmaps = new Map<XmasRecord, string | Promise<void>>();
function bake(r: XmasRecord, svg: string): void {
  if (bitmaps.has(r) || typeof document === "undefined") return;
  bitmaps.set(r, (async () => {
    try {
      const im = new Image();
      im.src = svg;
      await im.decode();
      const c = document.createElement("canvas");
      c.width = c.height = 720;
      const g = c.getContext("2d");
      if (!g) throw new Error("no canvas");
      g.drawImage(im, 0, 0, 720, 720);
      const blob = await new Promise<Blob | null>(res => c.toBlob(res, "image/png"));
      if (!blob) throw new Error("no blob");
      const url = URL.createObjectURL(blob);
      const ready = new Image(); ready.src = url; await ready.decode().catch(() => {});
      bitmaps.set(r, url);
      emit();
    } catch { /* the SVG stays */ }
  })());
}
/** A Christmas record's picture, drawn once. */
export function xmasRecordArt(r: XmasRecord): string {
  const b = bitmaps.get(r);
  if (typeof b === "string") return b;
  let a = artCache.get(r);
  if (!a) { a = ART[r](); artCache.set(r, a); }
  bake(r, a);
  return a;
}
/** The label in the middle: the colour of the record's own. */
export const XMAS_LABEL: Record<XmasRecord, { bg: string; ink: string }> = {
  "xmas-red": { bg: "#c8202f", ink: "#f6f1e7" },
  "xmas-green": { bg: "#a01d2b", ink: "#e8c77d" },
};
/** Which records have snow falling over them. */
export const SNOWY_RECORDS: readonly XmasRecord[] = ["xmas-green"];

// ─── The wall on the way to Discover ─────────────────────────────────────────
// In the Christmas days the sleeves of the wall (DiscoverView's Wall) are
// Christmas ones, in Christmas colours: presents with a ribbon, snowflakes,
// stars, trees, baubles, holly, candy stripes and a knitted pattern.

/** A sleeve as an SVG picture, 100 by 100. */
const sleeveSvg = (body: string, bg: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' fill='${bg}'/>${body}</svg>`)}`;
const SNOWFLAKE = (c: string) => `<g stroke='${c}' stroke-width='5' stroke-linecap='round'><path d='M50 18v64M22 34l56 32M22 66l56-32'/><path d='M42 22l8 8 8-8M42 78l8-8 8 8'/></g>`;
const STAR = (c: string) => `<path d='M50 16l9.5 21 23 2.5-17.2 15.5 4.9 22.6L50 66 29.8 77.6l4.9-22.6L17.5 39.5l23-2.5z' fill='${c}'/>`;
const TREE = (c: string, star: string) => `<path d='M50 18 74 50H62l18 26H20l18-26H26z' fill='${c}'/><rect x='45' y='76' width='10' height='11' fill='#6b3f22'/>${`<path d='M50 6l3.2 7 7.6.8-5.7 5.1 1.6 7.5L50 22.6l-6.7 3.8 1.6-7.5-5.7-5.1 7.6-.8z' fill='${star}'/>`}`;
const BAUBLE = (c: string, line: string) => `<path d='M50 10v14' stroke='${line}' stroke-width='3'/><rect x='43' y='22' width='14' height='9' rx='2' fill='${XMAS.gold}'/><circle cx='50' cy='58' r='27' fill='${c}'/><path d='M24 54q26 11 52 0' stroke='${line}' stroke-width='5' fill='none'/><circle cx='40' cy='47' r='5' fill='#ffffff' fill-opacity='.35'/>`;
const GIFT = (c: string, ribbon: string) => `<rect x='18' y='36' width='64' height='48' rx='3' fill='${c}'/><rect x='14' y='27' width='72' height='14' rx='3' fill='${c}'/><path d='M50 27v57M14 34h72' stroke='${ribbon}' stroke-width='7'/><path d='M50 27c-8-14-24-12-18-2 4 5 12 3 18 2zm0 0c8-14 24-12 18-2-4 5-12 3-18 2z' fill='${ribbon}'/>`;
const HOLLY = `<path d='M50 52c8-8 10-20 22-24-2 8 4 12 10 12-4 6 0 12 6 14-12 6-26 6-38-2z' fill='${XMAS.holly}'/><path d='M50 52c-8-8-10-20-22-24 2 8-4 12-10 12 4 6 0 12-6 14 12 6 26 6 38-2z' fill='${XMAS.holly}'/><circle cx='45' cy='58' r='7' fill='${XMAS.red}'/><circle cx='56' cy='58' r='7' fill='${XMAS.red}'/><circle cx='50' cy='49' r='7' fill='#d52e3a'/>`;
/** Stripes at an angle, in a pattern of `bands` [colour, width]. */
const STRIPES = (deg: number, bands: [string, number][]) => {
  const w = bands.reduce((n, [, b]) => n + b, 0);
  let x = 0;
  const rects = bands.map(([c, b]) => { const r = `<rect x='${x}' width='${b}' height='${w}' fill='${c}'/>`; x += b; return r; }).join("");
  return `<defs><pattern id='s' width='${w}' height='${w}' patternUnits='userSpaceOnUse' patternTransform='rotate(${deg})'>${rects}</pattern></defs><rect width='100' height='100' fill='url(#s)'/>`;
};
const DOTS = `<defs><pattern id='d' width='12' height='12' patternUnits='userSpaceOnUse'><circle cx='6' cy='6' r='2' fill='${XMAS.snow}'/></pattern></defs><rect width='100' height='100' fill='url(#d)'/>`;

/** The Christmas sleeves, every one a picture, so the wall can be drawn once
 *  into a single image (xmasWall) instead of a hundred tiles each pass. */
export const CHRISTMAS_SLEEVE_SVGS = [
  sleeveSvg(GIFT(XMAS.red, XMAS.snow), XMAS.pine),
  sleeveSvg(SNOWFLAKE(XMAS.snow), XMAS.red),
  sleeveSvg(STAR(XMAS.gold), XMAS.pine),
  sleeveSvg(STRIPES(45, [[XMAS.snow, 10], [XMAS.red, 10]]), XMAS.red),
  sleeveSvg(TREE(XMAS.holly, XMAS.gold), XMAS.snow),
  sleeveSvg(BAUBLE(XMAS.red, XMAS.gold), "#0b2a20"),
  sleeveSvg(DOTS, XMAS.redDeep),
  sleeveSvg(GIFT(XMAS.snow, XMAS.red), XMAS.holly),
  sleeveSvg(HOLLY, XMAS.snow),
  sleeveSvg(STRIPES(135, [[XMAS.pine, 6], [XMAS.snow, 6], [XMAS.pine, 6], [XMAS.red, 12]]), XMAS.pine),
  sleeveSvg(STAR(XMAS.snow), XMAS.redDeep),
  sleeveSvg(BAUBLE(XMAS.gold, XMAS.red), XMAS.snow),
  sleeveSvg(SNOWFLAKE(XMAS.gold), XMAS.pine),
];
/** The same, as CSS backgrounds, for a wall drawn tile by tile. */
export const CHRISTMAS_SLEEVES = CHRISTMAS_SLEEVE_SVGS.map(u => `url("${u}") center/cover`);

/** Which sleeve a tile of the wall gets: the same order for every wall. */
export const wallSleeve = (i: number, n: number) => (i * 7 + (i >> 3)) % n;

// The whole Christmas wall, drawn once into one picture per screen size. The
// pass to Discover then moves a single image: with a hundred SVG tiles it
// stuttered on a phone (Caelan, 3 Dec).
const walls = new Map<string, string | Promise<string | null>>();
const wallKey = (cols: number, rows: number, size: number) => `${cols}x${rows}@${size.toFixed(1)}`;

/** The wall's picture if it is ready, else null (and it starts being drawn). */
export function xmasWall(cols: number, rows: number, size: number): string | null {
  const w = walls.get(wallKey(cols, rows, size));
  if (typeof w === "string") return w;
  if (!w) void prewarmXmasWall(cols, rows, size);
  return null;
}

export function prewarmXmasWall(cols: number, rows: number, size: number): Promise<string | null> {
  const key = wallKey(cols, rows, size);
  const have = walls.get(key);
  if (typeof have === "string") return Promise.resolve(have);
  if (have) return have;
  const job = (async () => {
    try {
      const imgs = await Promise.all(CHRISTMAS_SLEEVE_SVGS.map(async u => { const im = new Image(); im.src = u; await im.decode(); return im; }));
      const k = Math.min(2, window.devicePixelRatio || 1);
      const cell = Math.ceil(size * k);
      const c = document.createElement("canvas");
      c.width = cell * cols; c.height = cell * rows;
      const g = c.getContext("2d");
      if (!g) return null;
      for (let i = 0; i < cols * rows; i++) g.drawImage(imgs[wallSleeve(i, imgs.length)], (i % cols) * cell, Math.floor(i / cols) * cell, cell, cell);
      const blob = await new Promise<Blob | null>(r => c.toBlob(r, "image/png"));
      if (!blob) return null;
      const url = URL.createObjectURL(blob);
      // Decoded before it is needed, so the first pass does not wait for it.
      const im = new Image(); im.src = url; await im.decode().catch(() => {});
      walls.set(key, url);
      return url;
    } catch { walls.delete(key); return null; }
  })();
  walls.set(key, job);
  return job;
}
