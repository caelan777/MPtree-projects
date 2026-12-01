/* The loops in "How it looks" on mp-tree.net. Same format as takes.mjs, filmed
 * light and on a 360 x 640 screen:
 *
 *   node Branding/tiktok/capture.mjs --takes site --view 360x640 --dsf 2
 *   node Branding/build-site-loops.mjs
 *
 * Every take ends on the screen it started on, so it can run round and round;
 * build-site-loops.mjs melts the last frames into the first.
 */
import { SLEEVES } from "./covers.mjs";

const LIGHT = {
  theme: "light",
  // The third song, not the first: the list opens at the top either way, and
  // this one is on the record.
  current: "demo://2",
  storage: { mptree_collapse_hint_shown: "3", mptree_music_hint: "done", mptree_getmusic_seen: "1" },
  pre: [{ at: 0.1, tap: { text: "Static Bloom" } }],
  preLength: 1.6,
};

// Discover's own page scrolls by itself under a finger. Chrome's scroll runs
// on the wall clock, so it is moved a frame at a time instead.
const glide = (by, ms) => `(() => {
  const el = [...document.querySelectorAll("div")].find(e => /auto/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 100
    && e.getBoundingClientRect().left > -5 && e.getBoundingClientRect().left < 5 && e.clientWidth > 300 && !e.closest('[data-tour="songs"]')
    && e.contains(document.elementFromPoint(180, 400)));
  if (!el) return;
  const y0 = el.scrollTop, t0 = performance.now();
  const tick = () => { const p = Math.min(1, (performance.now() - t0) / ${ms}); el.scrollTop = y0 + ${by} * (1 - Math.pow(1 - p, 3)); el.dispatchEvent(new Event("scroll")); if (p < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
})()`;

/* Discover shows whatever Audius sends that day: real names and faces, which
   are not ours to put in an advertisement. The page is the real one and so is
   the request; only the names and pictures in the answer are swapped for the
   invented ones the rest of the demo library uses. */
const INVENTED = `(() => {
  const sleeves = ${JSON.stringify(Object.values(SLEEVES).map(s => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s)))};
  const titles = ["Harbour Lights", "Second Sun", "Glass Garden", "Long Shadow", "Northbound", "Soft Machinery", "Winter Coat", "Half Awake", "Open Water", "Red Clay", "Telegraph Hill", "Small Hours", "Copper Wire", "Field Notes", "Blue Hour", "Last Train Out"];
  const artists = ["Vela North", "The Understudies", "Juno Marsh", "Parallel Hours", "Oskar Lind", "Saltwater Radio", "Mirelle", "Kite Season", "Low Orchard", "Tomas Field"];
  let n = 0; const seen = new Map();
  const nth = (kind, id, list) => { const k = kind + id; if (!seen.has(k)) seen.set(k, n++); return list[seen.get(k) % list.length]; };
  const walk = o => {
    if (Array.isArray(o)) return o.forEach(walk);
    if (!o || typeof o !== "object") return;
    if (o.user && o.title) { o.title = nth("t", o.id, titles); const s = nth("s", o.id, sleeves); o.artwork = { "150x150": s, "480x480": s }; }
    if (o.handle) { o.name = nth("a", o.id, artists); const s = nth("p", o.id, sleeves); o.profile_picture = { "150x150": s, "480x480": s }; }
    Object.values(o).forEach(walk);
  };
  const real = window.fetch;
  window.fetch = async (...a) => {
    const r = await real(...a);
    if (!String(a[0] && a[0].url || a[0]).startsWith("https://api.audius.co/")) return r;
    try { const j = await r.clone().json(); walk(j); return new Response(JSON.stringify(j), { status: r.status, headers: { "Content-Type": "application/json" } }); }
    catch { return r; }
  };
})();`;

export const TAKES = {
  swipe: {
    ...LIGHT,
    about: "the list is flicked down and back, then a swipe to Playlists and back",
    length: 8.4,
    script: [
      { at: 0.6, scroll: { by: 640, ms: 1500 } },
      { at: 2.4, scroll: { to: 0, ms: 1300 } },
      { at: 4.2, drag: { from: [300, 400], to: [70, 404], ms: 300, rest: 0, ease: "out" } },
      { at: 6.6, drag: { from: [60, 400], to: [300, 404], ms: 300, rest: 0, ease: "out" } },
    ],
  },
  player: {
    ...LIGHT,
    // A minute into the song, so the line under the record has something to show.
    pre: [...LIGHT.pre,
      { at: 0.9, tap: { label: "Expand player" } },
      { at: 2.2, js: `(() => { for (const el of document.querySelectorAll("input[type=range]")) {
        const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
        for (const t of ["mousedown", "touchstart", "pointerdown"]) el.dispatchEvent(new Event(t, { bubbles: true }));
        set.call(el, 74000); el.dispatchEvent(new Event("input", { bubbles: true }));
        for (const t of ["pointerup", "touchend", "mouseup", "change"]) el.dispatchEvent(new Event(t, { bubbles: true }));
      } })()` },
      { at: 3.0, tap: { label: "Close player" } }],
    preLength: 4.6,
    about: "the player opens on the turning record, skips a song, goes back, closes",
    length: 8.6,
    script: [
      { at: 0.7, tap: { label: "Expand player" } },
      { at: 3.4, tap: { label: "Next" } },
      { at: 5.6, tap: { label: "Previous" } },
      { at: 7.2, tap: { label: "Close player" } },
    ],
  },
  discover: {
    ...LIGHT,
    inject: INVENTED,
    about: "Discover opens over the songs, scrolls, and closes again",
    // Opened once before the camera rolls, so its list has come in.
    pre: [...LIGHT.pre, { at: 1.4, tap: { label: "Discover" } }, { at: 13, tap: { label: "Discover" } }],
    preLength: 15.5,
    length: 8.2,
    script: [
      { at: 0.6, tap: { label: "Discover" } },
      { at: 2.4, js: glide(420, 1500) },
      { at: 4.6, js: glide(-420, 1300) },
      { at: 6.5, tap: { label: "Discover" } },
    ],
  },
};
