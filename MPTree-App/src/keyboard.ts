// ─── THE KEYBOARD ────────────────────────────────────────────────────────────
//
// On Android 11 and up the page does not get shorter when the keyboard comes
// (MainActivity.watchKeyboard). Instead MainActivity calls mpKeyboard frame by
// frame while the keyboard moves, with how much of the screen it covers, in
// CSS pixels, and once more when it stops.
//
// The rule (Caelan, 22 Dec: every keyboard has to come and go perfectly): what
// the last frame of the movement shows is exactly what stands there after it,
// and the page under it is never laid out again. Until then the whole body was
// made shorter once the keyboard stood still, and whole again before it left.
// That is one big layout at each end, and anything too tall to ride along,
// like the Cut card, jumped to its new size there.
//
// Three things take part, each by its own style and nothing on the page itself
// (a variable on <html> would have every element's style worked out anew):
//   the layer being typed in (`host`)   its card moves up by `translate`, which
//        paints nothing, until it reaches the top; from there the layer has
//        less room each frame, so only the middle of the card gets lower. At
//        rest the layer has all of it as room, the same picture, so a card
//        that grows while you type still fits.
//   what stands against the bottom (`riders`)   moves along by `translate`.
//   the page's list (`room`)   gets empty space at its end, once it is quiet,
//        so it still scrolls to its last row. Nothing in sight changes.

declare global {
  interface Window { mpKeyboard?: (px: number, settled: boolean) => void }
}

/** The small player keeps a gap above the keys, growing in with their first
 *  pixels (Caelan: "no space between the player and it"). */
const LIFT = 16;
const QUIET = 160;

const covers = (r: DOMRect) => r.top <= 2 && r.bottom >= window.innerHeight - 2 && r.width > 0;

/** The layer over the whole screen the field is in; null for a field on a page. */
function layerOf(field: Element | null): HTMLElement | null {
  for (let el = field?.parentElement ?? null; el && el !== document.body; el = el.parentElement) {
    if (getComputedStyle(el).position === "fixed" && covers(el.getBoundingClientRect())) return el;
  }
  return null;
}

/** What stands against the bottom edge: fixed things, things placed on the app
 *  itself, and the panel of another layer over the screen. Not what fills the
 *  page from the top down. */
function findRiders(among: HTMLElement[], host: HTMLElement | null): HTMLElement[] {
  const edge = window.innerHeight;
  const out: HTMLElement[] = [];
  for (const node of among) {
    const pos = node.style.position;
    if (pos !== "fixed" && pos !== "absolute") continue;
    if (host && (host === node || host.contains(node) || node.contains(host))) continue;
    if (out.some(o => o.contains(node))) continue;
    if (pos === "absolute") {
      const op = node.offsetParent;
      if (op && op !== document.body && !op.hasAttribute("data-app-shell")) continue;
    }
    const r = node.getBoundingClientRect();
    if (!r.width || !r.height || r.bottom < edge - 180 || r.bottom > edge + 4) continue;
    if (r.top >= edge * 0.3) { out.push(node); continue; }
    if (pos !== "fixed") continue;
    const panel = [...node.querySelectorAll<HTMLElement>(":scope > *, :scope > * > *")].find(c => {
      const b = c.getBoundingClientRect();
      // Still coming up (mpCardUp starts 36 px low): it rides too.
      return b.height > 0 && b.width > 0 && b.bottom >= edge - 140 && b.bottom <= edge + 44 && b.top >= edge * 0.12;
    });
    if (panel) out.push(panel);
  }
  return out;
}

/** The navigation bar's share of the page, in CSS pixels. */
function barHeight(): number {
  const el = document.createElement("div");
  el.style.cssText = "position:fixed;visibility:hidden;width:1px;height:env(safe-area-inset-bottom, 0px)";
  document.body.append(el);
  const h = el.getBoundingClientRect().height;
  el.remove();
  return h;
}

const placed = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>("[style*='position']")];

export function watchKeyboard() {
  let px = 0;
  let host: HTMLElement | null = null;
  let how: "paddingBottom" | "bottom" = "bottom";
  let was = "";
  /** A card's padding is written in one go with env() in it, and then its
   *  bottom alone reads back as nothing. Putting that nothing back took the
   *  padding away, and the card stood under the navigation bar once the
   *  keyboard had gone (Caelan, 23 Dec). So the whole of it is kept, how many
   *  pixels its bottom is, and how much of that is the navigation bar. */
  let whole = "", base = "0px", bar = 0;
  /** The card in the host: how it goes along. `share` of the way by
   *  `translate` (1 at the bottom, a half in the middle), up to `far`. */
  let card: HTMLElement | null = null;
  let share = 0, far = 0;
  let moving = false;
  let riders: HTMLElement[] = [];
  /** How far each of them can go up. */
  const tops = new WeakMap<HTMLElement, number>();
  let ready: { field: Element | null; at: number } = { field: null, at: 0 };
  let rooms: HTMLElement[] = [];
  let quiet: number | undefined;
  /** Where a finger last came down in a text, measured in the text: the words
   *  it wants to change must not end up behind the keys. */
  let touched: { el: HTMLElement; y: number } | null = null;

  const putBack = (el: HTMLElement) => { if (whole) el.style.padding = whole; else el.style[how] = was; };
  const setHost = (el: HTMLElement | null) => {
    if (el === host) return;
    if (host) { putBack(host); if (card) { card.style.translate = ""; card.style.willChange = ""; } }
    host = el;
    card = null;
    if (!el) return;
    how = getComputedStyle(el).display === "flex" ? "paddingBottom" : "bottom";
    was = el.style[how];
    whole = how === "paddingBottom" && !was ? el.style.padding : "";
    base = whole ? getComputedStyle(el).paddingBottom : was && was !== "0px" ? was : "0px";
    bar = whole.includes("safe-area-inset-bottom") ? barHeight() : 0;
  };
  const room = (n: number) => { if (host) { if (n <= 0) putBack(host); else host.style[how] = `calc(${base} + ${n}px)`; } };
  /** How far the layer has to make way: the keys first cover the navigation
   *  bar, where the card keeps out of already. */
  const above = () => Math.max(0, px - bar);
  /** Tries the layer with and without a keyboard, in one go and unseen. */
  const measure = () => {
    card = null; share = 0; far = 0;
    const field = document.activeElement;
    if (!host || !field) return;
    let c = field as HTMLElement;
    while (c.parentElement && c.parentElement !== host) c = c.parentElement;
    if (c.parentElement !== host) return;
    const P = Math.round(window.innerHeight * 0.55);
    c.style.translate = "";
    room(0); const a = c.getBoundingClientRect();
    room(P); const b = c.getBoundingClientRect();
    room(above());
    const up = a.top - b.top;
    if (Math.abs(a.height - b.height) < 0.5) { share = up / P; far = P; }
    // It got lower as well: first all the way up, then lower.
    else if (Math.abs(a.bottom - b.bottom - P) < 1) { share = 1; far = Math.max(0, up); }
    if (share > 0 && far > 0) { card = c; c.style.willChange = "translate"; }
  };
  const place = () => {
    if (host) {
      // Past the top the layout does all of it: it has the same place there.
      const n = above();
      const along = card && moving && n <= far ? n : 0;
      if (card) card.style.translate = along > 0 ? `0 ${-along * share}px` : "";
      room(n - along);
      if (n > along) keepInSight();
    }
    for (const el of riders) {
      // Never past the top of the screen.
      const up = Math.min(px + (el.hasAttribute("data-kb-lift") ? Math.min(px, LIFT) : 0), tops.get(el) ?? px + LIFT);
      el.style.translate = up > 0 ? `0 ${-up}px` : "";
    }
  };
  /** The field stays inside the part of its card that scrolls, as that gets lower. */
  const keepInSight = () => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || !host?.contains(el)) return;
    if (el instanceof HTMLTextAreaElement) {
      if (touched?.el !== el) return;
      const under = touched.y + 36 - (el.scrollTop + el.clientHeight);
      if (under > 0) el.scrollTop += under;
      return;
    }
    for (let p = el.parentElement; p && p !== host; p = p.parentElement) {
      if (p.scrollHeight <= p.clientHeight + 1 || !/auto|scroll/.test(getComputedStyle(p).overflowY)) continue;
      const a = p.getBoundingClientRect(), b = el.getBoundingClientRect();
      const under = b.bottom + 6 - a.bottom, over = a.top + 6 - b.top;
      if (under > 0) p.scrollTop += under; else if (over > 0) p.scrollTop -= over;
      return;
    }
  };

  /** Something that came while the keyboard was there: a message, a card. */
  const watcher = new MutationObserver(list => {
    if (px <= 0) return;
    const fresh = list.flatMap(m => [...m.addedNodes]).filter((n): n is HTMLElement => n instanceof HTMLElement && n.isConnected);
    if (!fresh.length) return;
    const own = layerOf(document.activeElement);
    if (own && own !== host) { setHost(own); measure(); }
    const more = findRiders(fresh.flatMap(n => [n, ...placed(n)]), host).filter(n => !riders.some(r => r === n || r.contains(n)));
    if (more.length) { more.forEach(topOf); riders.push(...more); }
    if (more.length || own) place();
  });

  /** Who takes part. Worked out when a field is tapped, before the keyboard
   *  is there, so its first frame is as light as the others. */
  const topOf = (el: HTMLElement) => { el.style.translate = ""; tops.set(el, Math.max(0, el.getBoundingClientRect().top - 12)); };
  const prepare = () => {
    setHost(layerOf(document.activeElement));
    riders = findRiders(placed(document.body), host);
    for (const el of riders) { topOf(el); el.style.willChange = "translate"; }
    measure();
    ready = { field: document.activeElement, at: performance.now() };
  };
  const start = () => {
    if (ready.field !== document.activeElement || performance.now() - ready.at > 1500 || (host && !host.isConnected)) prepare();
    watcher.observe(document.body, { childList: true, subtree: true });
  };
  const end = () => {
    watcher.disconnect();
    place();
    setHost(null);
    for (const el of riders) el.style.willChange = "";
    riders = [];
    ready = { field: null, at: 0 };
  };
  /** Nothing moves any more: the list gets its room, or gives it back. */
  const still = () => {
    if (moving) { moving = false; if (px > 0) place(); }
    if (px > 0 && !host) {
      if (!rooms.length) {
        const edge = window.innerHeight;
        rooms = [...document.querySelectorAll<HTMLElement>("main, [style*='overflow']")].filter(el => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.left >= -2 && r.left < window.innerWidth - 40 && r.height > edge * 0.35 && r.bottom > edge - px + 40
            && /auto|scroll/.test(getComputedStyle(el).overflowY);
        });
      }
      for (const el of rooms) { el.setAttribute("data-kb-room", ""); el.style.setProperty("--kb-room", `${px}px`); }
      // A field low on a page, such as a playlist's name: brought above the keys.
      const el = document.activeElement as HTMLElement | null;
      const low = el && el !== document.body ? el.getBoundingClientRect().bottom + 16 - (window.innerHeight - px) : 0;
      if (low > 0) rooms.find(r => r.contains(el))?.scrollBy({ top: low, behavior: "smooth" });
    } else if (px <= 0 && rooms.length) {
      const all = rooms;
      rooms = [];
      let wait = 0;
      // Standing in that room: first glide back to the last row.
      for (const el of all) {
        const room = parseFloat(el.style.getPropertyValue("--kb-room")) || 0;
        const last = el.scrollHeight - room - el.clientHeight;
        if (el.scrollTop > last + 1) { el.scrollTo({ top: Math.max(0, last), behavior: "smooth" }); wait = 420; }
      }
      const off = () => { if (!rooms.length) for (const el of all) { el.removeAttribute("data-kb-room"); el.style.removeProperty("--kb-room"); } };
      if (wait) window.setTimeout(off, wait); else off();
    }
  };

  document.addEventListener("pointerdown", e => {
    const el = e.target;
    // The field still has the focus after the keyboard was closed with Back:
    // a tap brings the keyboard, but no focusin.
    if (px <= 0 && el === document.activeElement && el instanceof HTMLElement && el.matches("textarea, input")) prepare();
    touched = el instanceof HTMLTextAreaElement ? { el, y: e.clientY - el.getBoundingClientRect().top + el.scrollTop } : null;
  }, { capture: true, passive: true });
  // Left without a keyboard ever coming (one with real keys): nothing stays set.
  document.addEventListener("focusout", () => { if (px <= 0 && ready.field) end(); });
  // From one field to another in another layer, with the keyboard up.
  document.addEventListener("focusin", e => {
    if (!(e.target instanceof HTMLElement) || !e.target.matches("textarea, input:not([type=range]):not([type=file]):not([type=checkbox])")) return;
    if (px <= 0) { window.setTimeout(() => { if (px <= 0 && document.activeElement === e.target) prepare(); }, 0); return; }
    const own = layerOf(document.activeElement);
    if (own && own !== host) { setHost(own); measure(); riders = riders.filter(r => !own.contains(r) && !r.contains(own)); place(); }
  });

  window.mpKeyboard = next => {
    const before = px;
    next = Math.max(0, next);
    if (before <= 0 && next > 0) start();
    // From rest: what is in the card may have changed since.
    else if (before > 0 && !moving && next !== before) measure();
    moving ||= next !== before;
    px = next;
    if (px > 0) place(); else if (before > 0) end();
    window.clearTimeout(quiet);
    quiet = window.setTimeout(still, QUIET);
  };
}
