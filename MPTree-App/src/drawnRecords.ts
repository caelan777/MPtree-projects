import { FLOWER_RECORDS, LANTERN_RECORDS, isFlowerRecord, isLanternRecord } from "./look";
import { recordArt } from "./flowers";
import { lanternRecord } from "./lantern";
import { XMAS_RECORDS, isXmasRecord, xmasRecordSvg } from "./xmas";

// ─── THE DRAWN RECORDS, AS PICTURES ─────────────────────────────────────────
// Aviela's, Lantern's and Christmas's records and the marble one are drawn in
// code, as SVG. The app never shows those drawings itself: a phone draws an
// SVG of a few hundred shapes again at every size it shows it at, so the
// growing player flickered and Personalise lagged with them (Caelan, 3 and
// 4 Dec), and drawing them into pictures on the phone at start-up (1.7.17)
// made the whole app lag (Caelan, 4 Dec). So the pictures are made once, here
// on the computer, by scripts/records.mjs from these same drawings, and ship
// with the app in public/records/: a large one for the player and a small one
// for the choices. Change a drawing, run the script again; a test
// (drawnRecords.test.ts) says so when a picture is older than its drawing.

/** Every record that is drawn rather than photographed. */
export const DRAWN_RECORDS = [...XMAS_RECORDS, "marble", ...FLOWER_RECORDS, ...LANTERN_RECORDS] as const;
export type DrawnRecord = typeof DRAWN_RECORDS[number];
export const isDrawnRecord = (v: string): v is DrawnRecord => (DRAWN_RECORDS as readonly string[]).includes(v);

/** Sizes of the two pictures, in pixels: the player's record is at most about
 *  this large on a phone, a choice in Personalise a lot smaller. */
export const RECORD_PX = { large: 720, small: 192 } as const;

/** The picture of a drawn record. Small up to about 200 pixels on screen. */
export function recordFile(key: DrawnRecord, small = false): string {
  return `${import.meta.env.BASE_URL}records/${key}${small ? "-s" : ""}.webp`;
}

// The Christmas records decoded once, shortly after start, so the player's
// first grow and the present never wait on them (1.7.19).
const warm: HTMLImageElement[] = [];
if (typeof window !== "undefined" && typeof Image !== "undefined") {
  setTimeout(() => {
    if (warm.length) return;
    for (const key of XMAS_RECORDS) for (const small of [true, false]) {
      const img = new Image();
      img.decoding = "async";
      img.src = recordFile(key, small);
      warm.push(img);
      img.decode?.().catch(() => {});
    }
  }, 800);
}

/** Whether a record `size` CSS pixels wide is drawn sharp enough by the small
 *  picture on this screen. */
export function smallEnough(size: number): boolean {
  const dpr = typeof window === "undefined" ? 2 : window.devicePixelRatio || 1;
  return size * dpr <= RECORD_PX.small + 8;
}

// White marble with grey veins.
const MARBLE_SVG = "data:image/svg+xml," + encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 400'>" +
  "<filter id='m' x='0' y='0' width='100%' height='100%'>" +
  "<feTurbulence type='fractalNoise' baseFrequency='0.01 0.02' numOctaves='3' seed='11'/>" +
  "<feColorMatrix type='saturate' values='0'/>" +
  "<feComponentTransfer>" +
  "<feFuncR type='table' tableValues='0.96 0.97 0.95 0.96 0.22 0.95 0.97 0.96 0.14 0.95'/>" +
  "<feFuncG type='table' tableValues='0.96 0.97 0.95 0.96 0.22 0.95 0.97 0.96 0.14 0.95'/>" +
  "<feFuncB type='table' tableValues='0.97 0.98 0.96 0.97 0.23 0.96 0.98 0.97 0.15 0.96'/>" +
  "<feFuncA type='table' tableValues='1 1'/>" +
  "</feComponentTransfer></filter>" +
  "<rect width='400' height='400' filter='url(#m)'/></svg>");

/** A drawn record's drawing, as an SVG data URL: only for scripts/records.mjs
 *  and the test, the app shows recordFile. */
export function drawnRecordSvg(key: DrawnRecord): string {
  if (isXmasRecord(key)) return xmasRecordSvg(key);
  if (isFlowerRecord(key)) return recordArt(key);
  if (isLanternRecord(key)) return lanternRecord(key);
  return MARBLE_SVG;
}

/** A short fingerprint of a drawing (FNV-1a, 32 bits), to tell whether its
 *  pictures were made from it. */
export function fingerprint(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, "0");
}
