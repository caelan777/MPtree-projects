import { useSyncExternalStore } from "react";
import { Preferences } from "@capacitor/preferences";

// ─── THE CHRISTMAS PRESENTS ──────────────────────────────────────────────────
// Three presents under the header card in Songs, from this update until
// 27 December 2026 (Caelan, 3 Dec; the design canvas "MPTree Christmas
// presents"). What is in one stays a surprise until it is opened.
//
//   1  for everyone, free: the hat on the header card's corner, the Snowfall
//      record and the Christmas page in Personalise. After Christmas everyone
//      has it, opened or not.
//   2  from 11 December, limited: the Christmas Red and Frost records and snow
//      in the app. Opens with Pro or an ad.
//   3  from 25 December, limited: snow on the header card, the Christmas Night
//      record and 7 days of Pro. Opens with Pro or an ad.
//
// From 27 December the presents are gone. What was not opened of 2 and 3
// stays in Personalise › Christmas, locked: it then takes Pro AND an ad.
//
// Kept on this device only, like Lantern's question: a present is a moment.
// No React here and nothing from look.ts, so look.ts can ask what is owned.

export const XMAS_RECORDS = ["xmas-snow", "xmas-red", "xmas-frost", "xmas-night"] as const;
export type XmasRecord = typeof XMAS_RECORDS[number];
export const isXmasRecord = (v: string): v is XmasRecord => (XMAS_RECORDS as readonly string[]).includes(v);
/** Which present each record is in: 1, 2 or 3. */
export const RECORD_GIFT: Record<XmasRecord, 1 | 2 | 3> = { "xmas-snow": 1, "xmas-red": 2, "xmas-frost": 2, "xmas-night": 3 };

/** What sits on the header card: nothing, the hat, snow, or both. */
export type XmasDeco = "none" | "hat" | "snow" | "both";
export const XMAS_DECOS: readonly XmasDeco[] = ["none", "hat", "snow", "both"];
/** The present a decoration comes in. */
export const DECO_GIFT: Record<XmasDeco, 1 | 3> = { none: 1, hat: 1, snow: 3, both: 3 };

const at = (m: number, d: number, h = 0) => new Date(2026, m, d, h).getTime();
/** When each present can be opened, and when they all go. */
export const OPENS = [0, at(11, 11), at(11, 25)] as const;
export const GONE = at(11, 27);
/** Test builds: pretend it is one of these days (Personalise › Christmas). */
export const TEST_DAYS = [at(11, 4, 10), at(11, 11, 10), at(11, 25, 10), at(11, 27, 10)] as const;

type State = {
  opened: [boolean, boolean, boolean];
  /** Presents unlocked after Christmas, with Pro and an ad: 2 and 3. */
  after: number[];
  deco: XmasDeco;
  appSnow: boolean;
  /** Test builds only: which of TEST_DAYS it is, and when that was picked. */
  test: { day: number; at: number } | null;
};
const KEY = "mptree_xmas";
const EMPTY: State = { opened: [false, false, false], after: [], deco: "none", appSnow: false, test: null };

let state: State = EMPTY;
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const snapshot = () => state;

function save(next: State) {
  state = next;
  Preferences.set({ key: KEY, value: JSON.stringify(next) }).catch(() => {});
  listeners.forEach(l => l());
}

export function useXmas(): State { return useSyncExternalStore(subscribe, snapshot, snapshot); }
export function getXmas(): State { return state; }

export async function loadXmas(): Promise<void> {
  try {
    const { value } = await Preferences.get({ key: KEY });
    if (value) {
      const o = JSON.parse(value) as Partial<State>;
      const opened = Array.isArray(o.opened) ? [0, 1, 2].map(i => o.opened![i] === true) as State["opened"] : EMPTY.opened;
      state = {
        opened,
        after: Array.isArray(o.after) ? o.after.filter(n => n === 2 || n === 3) : [],
        deco: XMAS_DECOS.includes(o.deco as XmasDeco) ? o.deco as XmasDeco : "none",
        appSnow: o.appSnow === true,
        test: __PRO_TEST__ || import.meta.env.DEV ? (o.test && typeof o.test.day === "number" ? o.test : null) : null,
      };
      listeners.forEach(l => l());
    }
  } catch { /* nothing opened, then */ }
}

/** The time it is for the presents: the real one, or a test build's pretend day. */
export function xmasNow(s: State = state): number {
  return s.test ? TEST_DAYS[s.test.day] + (Date.now() - s.test.at) : Date.now();
}
/** The presents are still under the header card. */
export function presentsOn(s: State = state, now = xmasNow(s)): boolean { return now < GONE; }
/** Christmas is over: the presents are gone. */
export function afterXmas(s: State = state, now = xmasNow(s)): boolean { return now >= GONE; }
/** Present n (1 to 3) can be opened now. */
export function canOpen(n: number, s: State = state, now = xmasNow(s)): boolean { return now >= OPENS[n - 1] && now < GONE; }

/** What is in present n is theirs. Present 1 is everyone's after Christmas. */
export function owns(n: number, s: State = state, now = xmasNow(s)): boolean {
  return s.opened[n - 1] || (n === 1 && now >= GONE) || s.after.includes(n);
}
export function ownsRecord(r: XmasRecord): boolean { return owns(RECORD_GIFT[r]); }
export function ownsDeco(d: XmasDeco): boolean {
  if (d === "none") return true;
  if (d === "hat") return owns(1);
  if (d === "snow") return owns(3);
  return owns(1) && owns(3);
}

/** The decoration that is on, or less of it when part of it is not theirs. */
export function decoNow(s: State = state): XmasDeco {
  const hat = (s.deco === "hat" || s.deco === "both") && owns(1, s);
  const snow = (s.deco === "snow" || s.deco === "both") && owns(3, s);
  return hat && snow ? "both" : hat ? "hat" : snow ? "snow" : "none";
}
export function useXmasDeco(): XmasDeco { useXmas(); return decoNow(); }
export function appSnowOn(s: State = state): boolean { return s.appSnow && owns(2, s); }

/** Opens present n. What it puts on (the record, the hat) is up to App. */
export function markOpened(n: number): void {
  const opened = [...state.opened] as State["opened"];
  opened[n - 1] = true;
  save({ ...state, opened });
}
export function unlockAfter(n: number): void {
  if (!state.after.includes(n)) save({ ...state, after: [...state.after, n] });
}
export function setDeco(deco: XmasDeco): void { save({ ...state, deco }); }
export function setAppSnow(on: boolean): void { save({ ...state, appSnow: on }); }

/** Test builds: pretend it is TEST_DAYS[day], or the real date with null. */
export function setTestDay(day: number | null): void {
  save({ ...state, test: day === null ? null : { day, at: Date.now() } });
}
/** Test builds: everything shut again. */
export function resetXmas(): void { save({ ...EMPTY, test: state.test }); }

/** "6 d 04:12:33" or "04:12:33": how long until a moment. */
export function countdown(until: number, now: number): string {
  const s = Math.max(0, Math.floor((until - now) / 1000));
  const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return (d ? `${d} d ` : "") + `${p(h)}:${p(m)}:${p(x)}`;
}

// ─── THE RECORDS ─────────────────────────────────────────────────────────────
// The four records of the "MPTree winter skin" canvas, one to one, drawn as a
// picture that SpinningDisc turns like any other record. The grooves and the
// sheen sit on SpinningDisc's still layer, the falling snow on one above it
// (XmasRecordSnow), so neither turns with the record.

const svgUri = (body: string) =>
  "data:image/svg+xml," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 360 360'>${body}</svg>`);
const FLAKE = "M20 4v32M6.1 12l27.8 16M6.1 28l27.8-16";
const FLAKE_ARMS = "M16 7l4 4 4-4M16 33l4-4 4 4M7.3 17.4l5.4-1.4-1.4-5.4M32.7 22.6l-5.4 1.4 1.4 5.4M7.3 22.6l5.4 1.4-1.4 5.4M32.7 17.4l-5.4-1.4 1.4-5.4";
const ring = (n: number, r: number, off: number, draw: (x: number, y: number, deg: number) => string) =>
  Array.from({ length: n }, (_, i) => {
    const a = i / n * Math.PI * 2 + off;
    return draw(+(180 + Math.cos(a) * r).toFixed(1), +(180 + Math.sin(a) * r).toFixed(1), +(a * 180 / Math.PI + 90).toFixed(1));
  }).join("");

const ART: Record<XmasRecord, () => string> = {
  "xmas-snow": () => svgUri(
    "<circle cx='180' cy='180' r='180' fill='#121212'/>"
    + "<circle cx='180' cy='180' r='176' fill='none' stroke='#171717' stroke-width='8'/>"
    + "<circle cx='180' cy='180' r='172' fill='none' stroke='#2a2a2a' stroke-width='.8'/>"
    + "<circle cx='180' cy='180' r='118' fill='none' stroke='#262626' stroke-width='1.2'/>"
    + "<circle cx='180' cy='180' r='74' fill='none' stroke='#262626' stroke-width='1.2'/>"
    + "<circle cx='180' cy='180' r='62' fill='#0f0f0f'/>"
    + "<circle cx='180' cy='180' r='61' fill='none' stroke='#202020' stroke-width='.6' stroke-dasharray='1 5'/>"
    + "<circle cx='180' cy='180' r='47' fill='#f4f4f4'/>"
    + `<g transform='translate(180 180) scale(.6) translate(-20 -20)' stroke='#0b0b0c' stroke-width='2.2' stroke-linecap='round' fill='none'><path d='${FLAKE}'/><path d='${FLAKE_ARMS}'/></g>`),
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
  "xmas-frost": () => svgUri(
    "<defs><filter id='f' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='0.045 0.09' numOctaves='4' seed='7'/><feColorMatrix type='saturate' values='0'/>"
    + "<feComponentTransfer><feFuncR type='table' tableValues='0.80 0.93 0.97 0.99 0.90 0.98 1'/><feFuncG type='table' tableValues='0.83 0.95 0.98 0.99 0.92 0.98 1'/><feFuncB type='table' tableValues='0.86 0.97 0.99 1 0.94 0.99 1'/><feFuncA type='table' tableValues='1 1'/></feComponentTransfer></filter>"
    + "<clipPath id='c'><circle cx='180' cy='180' r='180'/></clipPath>"
    + "<g id='n' fill='none' stroke-linecap='round'><path d='M0 0 C 10 -14, 18 -30, 22 -52' stroke-width='1.3'/><path d='M4 -8 l-9 -4 M8 -16 l-10 -3 M12 -25 l-10 -1 M16 -34 l-9 1 M19 -43 l-7 2' stroke-width='.8'/><path d='M4 -8 l6 -9 M8 -16 l8 -8 M12 -25 l8 -6 M16 -34 l7 -5 M19 -43 l6 -4' stroke-width='.8'/></g></defs>"
    + "<rect width='360' height='360' filter='url(#f)' clip-path='url(#c)'/>"
    + "<g stroke='#ffffff' stroke-opacity='.9'>"
    + [["178 104", -8, 1], ["262 150", 64, 1.2], ["250 262", 140, 1], ["126 276", 205, 1.3], ["96 160", -70, 1.1], ["206 42", 30, .8], ["48 230", -120, .7], ["318 236", 110, .75]]
      .map(([t, r, s]) => `<use href='#n' transform='translate(${t}) rotate(${r}) scale(${s})'/>`).join("")
    + "</g><g stroke='#9fb0bd' stroke-opacity='.45'>"
    + [["150 70", -30], ["300 110", 40], ["80 300", 190]].map(([t, r]) => `<use href='#n' transform='translate(${t}) rotate(${r}) scale(.6)'/>`).join("")
    + "</g>"
    + "<circle cx='180' cy='180' r='176' fill='none' stroke='#ffffff' stroke-opacity='.7' stroke-width='7'/>"
    + "<circle cx='180' cy='180' r='64' fill='#f2f5f7'/>"
    + "<circle cx='180' cy='180' r='63' fill='none' stroke='#c4ced6' stroke-width='.6' stroke-dasharray='1 5'/>"
    + "<circle cx='180' cy='180' r='47' fill='#0b0b0c'/>"),
  "xmas-night": () => svgUri(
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
/** A Christmas record's picture, drawn once. */
export function xmasRecordArt(r: XmasRecord): string {
  let a = artCache.get(r);
  if (!a) { a = ART[r](); artCache.set(r, a); }
  return a;
}
/** The label in the middle: the colour of the record's own. */
export const XMAS_LABEL: Record<XmasRecord, { bg: string; ink: string }> = {
  "xmas-snow": { bg: "#f4f4f4", ink: "#0b0b0c" },
  "xmas-red": { bg: "#c8202f", ink: "#f6f1e7" },
  "xmas-frost": { bg: "#0b0b0c", ink: "#f4f4f4" },
  "xmas-night": { bg: "#a01d2b", ink: "#e8c77d" },
};
/** Which records have snow falling over them. */
export const SNOWY_RECORDS: readonly XmasRecord[] = ["xmas-snow", "xmas-night"];
