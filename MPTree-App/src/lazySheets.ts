import { lazy, Suspense, createElement, useState, type ComponentType, type ComponentProps } from "react";

// ─── SHEETS LOADED WHEN NEEDED ─────────────────────────────────────────────
// The big sheets that only open now and then (Personalise, Cut, the
// equalizer, the photo crop) are not part of the code the app starts with.
// They are fetched a few seconds after start-up, when the app is idle
// (preloadSheets), so by the time anyone opens one it is already there and
// nothing waits. If one is opened before that, it appears as soon as its file
// is read, a moment later; nothing stands in for it, because a stand-in would
// itself flash before the sheet slides up.

// Once a sheet's code is read it is drawn straight away. Through lazy() alone
// the first opening still waited one turn for a promise that had long been
// kept, so Personalise and Audio Effects came up a beat late and jumped the
// first time each day (Caelan, 3 Dec).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function sheet<C extends ComponentType<any>>(load: () => Promise<C>) {
  let ready: C | null = null;
  const loadAndKeep = () => load().then(c => { ready = c; return c; });
  const Lazy = lazy(async () => ({ default: await loadAndKeep() }));
  const LazySheet = function LazySheet(props: ComponentProps<C>) {
    // Decided once, as it opens. It used to look again on every draw: a sheet
    // opened while its file was still being read was then built anew a moment
    // later, which lost what was typed and took the keyboard away (22 Dec).
    const [here] = useState(() => ready);
    if (here) return createElement(here as ComponentType<ComponentProps<C>>, props);
    return createElement(Suspense, { fallback: null }, createElement(Lazy as ComponentType<ComponentProps<C>>, props));
  };
  LazySheet.load = loadAndKeep;
  LazySheet.warm = () => { loadAndKeep().catch(() => {}); };
  return LazySheet;
}

let lookHere = false;
const loadLook   = () => import("./components/LookSheet").then(m => { lookHere = true; return m.LookSheet; });

/** Personalise is read and can show at once. Until then Settings stays in
 *  view behind it: hiding Settings first showed the songs for a moment when
 *  Personalise was opened in the first seconds after start-up. */
export const lookReady = () => lookHere;
/** Reads Personalise now, for when it is about to be opened. */
export const loadLookSheet = () => LookSheet.load().then(() => {});
const loadCut    = () => import("./components/CutTrackSheet").then(m => m.CutTrackSheet);
const loadEQ     = () => import("./components/EQSheet").then(m => m.EQSheet);
const loadCrop   = () => import("./components/CropSheet").then(m => m.CropSheet);

export const LookSheet     = sheet(loadLook);
export const CutTrackSheet = sheet(loadCut);
export const EQSheet       = sheet(loadEQ);
export const CropSheet     = sheet(loadCrop);

/** Fetches every sheet above in the background: after start-up, or as soon
 *  as Settings opens, whichever comes first. Once is enough. */
let preloaded = false;
export function preloadSheets(): void {
  if (preloaded) return;
  preloaded = true;
  for (const s of [LookSheet, CutTrackSheet, EQSheet, CropSheet]) s.warm();
  // Personalise's first opening waited on decoding every record's picture;
  // decoded now, while nothing happens, it opens at once. The small pictures
  // of the choices, and the large one of the record in use, for the player.
  // Kept, so what was decoded is not thrown away again.
  void Promise.all([import("./look"), import("./components/SpinningDisc")]).then(([l, d]) => {
    const look = l.getLook();
    const srcs = new Set([
      ...l.swipeRecords(true).map(v => d.recordPicture(v, true).src),
      d.recordPicture(look.vinylDark).src, d.recordPicture(look.vinylLight).src,
    ]);
    for (const src of srcs) {
      try { const img = new Image(); img.src = src; img.decode?.().catch(() => {}); decoded.push(img); } catch { /* skip */ }
    }
  }).catch(() => {});
}
const decoded: HTMLImageElement[] = [];
