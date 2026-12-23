import { useCallback, useEffect, useRef } from "react";
import { flushSync } from "react-dom";

// ─── MOVING THINGS BY HAND ───────────────────────────────────────────────────
// One way to reorder everywhere: playlists, albums, the songs in a playlist
// and Next up (Caelan, 22 Dec: "reorderen beter maken"). There were three. The
// thing you hold comes up and follows the finger, the others step aside for it
// as it passes, near the top and bottom the list scrolls along, and it glides
// into its place when let go. Works for a list and for a grid.
//
// Nothing is drawn by React while the finger moves: the transforms are written
// straight on the elements, so a list of hundreds moves as smoothly as a short
// one. Mark every item `data-sort={index}` inside the element that gets
// `listRef`; what a lifted item looks like is in index.css.

type Slot = { x: number; y: number; w: number; h: number };
type Drag = {
  els: HTMLElement[]; slots: Slot[];
  from: number; over: number;
  /** Where the finger is, and where in the item it took hold. */
  px: number; py: number; gx: number; gy: number;
  raf: number; last: number; dropping: boolean;
};

const EDGE = 88;          // px from the edge where the list starts to scroll
const EDGE_SPEED = 0.95;  // px per ms, right at the edge
const DROP_MS = 180;

/** Places relative to the list itself, so scrolling and a header that folds
 *  meanwhile change nothing. More rows can be added while dragging. */
function measure(box: HTMLElement, g: Drag) {
  const all = box.querySelectorAll<HTMLElement>("[data-sort]");
  if (all.length === g.els.length) return;
  const b = box.getBoundingClientRect();
  for (let i = g.els.length; i < all.length; i++) {
    const r = all[i].getBoundingClientRect();
    g.els.push(all[i]);
    g.slots.push({ x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height });
  }
}

/** Puts the held item under the finger and the others out of its way. True
 *  when it came to another place. */
function follow(box: HTMLElement, g: Drag): boolean {
  measure(box, g);
  const b = box.getBoundingClientRect();
  const home = g.slots[g.from], end = g.slots[g.slots.length - 1], first = g.slots[0];
  const grid = g.slots.some(s => Math.abs(s.x - first.x) > 4);
  // A list only goes up and down; nothing goes far outside the list.
  const x = grid ? g.px - b.left - g.gx : home.x;
  const y = Math.max(first.y - home.h * 0.4, Math.min(end.y + home.h * 0.4, g.py - b.top - g.gy));
  g.els[g.from].style.transform = `translate(${x - home.x}px, ${y - home.y}px)`;

  const cx = x + home.w / 2, cy = y + home.h / 2;
  let over = g.over, best = Infinity;
  for (let i = 0; i < g.slots.length; i++) {
    const s = g.slots[i];
    const d = Math.hypot(s.x + s.w / 2 - cx, s.y + s.h / 2 - cy);
    // The place it has now holds on a little, so it does not flutter between two.
    const far = i === g.over ? d - Math.min(10, s.h * 0.1) : d;
    if (far < best) { best = far; over = i; }
  }
  if (over === g.over) return false;
  const lo = Math.min(g.from, g.over, over), hi = Math.max(g.from, g.over, over);
  g.over = over;
  for (let i = lo; i <= hi; i++) {
    if (i === g.from) continue;
    const to = g.from < i && i <= over ? i - 1 : over <= i && i < g.from ? i + 1 : i;
    g.els[i].style.transform = to === i ? "" : `translate(${g.slots[to].x - g.slots[i].x}px, ${g.slots[to].y - g.slots[i].y}px)`;
  }
  return true;
}

export function useDragSort({ scroller, onMove, onPick, onStep, topInset = 0, bottomInset = 0 }: {
  /** What scrolls. */
  scroller: () => HTMLElement | null;
  onMove: (from: number, to: number) => void;
  /** Taken hold of, and each place it passes: for the haptics. */
  onPick?: () => void;
  onStep?: () => void;
  /** What covers the scroller's top and bottom: scrolling starts below and above it. */
  topInset?: number;
  bottomInset?: number;
}) {
  const list = useRef<HTMLElement | null>(null);
  const drag = useRef<Drag | null>(null);
  const opts = useRef({ scroller, onMove, onPick, onStep, topInset, bottomInset });
  useEffect(() => { opts.current = { scroller, onMove, onPick, onStep, topInset, bottomInset }; });

  const clear = useCallback((g: Drag) => {
    cancelAnimationFrame(g.raf);
    // Without a transition: what is on screen now is already where it belongs.
    list.current?.removeAttribute("data-sorting");
    for (const el of g.els) { el.style.transform = ""; el.style.transition = "none"; el.removeAttribute("data-sort-lift"); }
    void list.current?.offsetHeight;
    for (const el of g.els) el.style.transition = "";
    drag.current = null;
  }, []);

  const start = useCallback((index: number, x: number, y: number) => {
    const box = list.current;
    if (!box || drag.current) return;
    const g: Drag = { els: [], slots: [], from: index, over: index, px: x, py: y, gx: 0, gy: 0, raf: 0, last: performance.now(), dropping: false };
    measure(box, g);
    const home = g.slots[index];
    if (!home || g.els.length < 2) return;
    const b = box.getBoundingClientRect();
    g.gx = x - b.left - home.x; g.gy = y - b.top - home.y;
    drag.current = g;
    box.setAttribute("data-sorting", "");
    g.els[index].setAttribute("data-sort-lift", "");
    opts.current.onPick?.();

    const tick = (now: number) => {
      if (drag.current !== g || g.dropping) return;
      const dt = Math.min(40, now - g.last);
      g.last = now;
      const el = opts.current.scroller();
      if (el) {
        const r = el.getBoundingClientRect();
        const top = r.top + opts.current.topInset, bottom = r.bottom - opts.current.bottomInset;
        const into = g.py < top + EDGE ? -(top + EDGE - g.py) / EDGE : g.py > bottom - EDGE ? (g.py - bottom + EDGE) / EDGE : 0;
        if (into) {
          const s = Math.min(1, Math.abs(into));
          el.scrollTop += Math.sign(into) * s * s * EDGE_SPEED * dt;
        }
      }
      if (follow(box, g)) opts.current.onStep?.();
      g.raf = requestAnimationFrame(tick);
    };
    g.raf = requestAnimationFrame(tick);
  }, []);

  useEffect(() => {
    const move = (e: PointerEvent) => { const g = drag.current; if (g && !g.dropping) { g.px = e.clientX; g.py = e.clientY; } };
    const drop = () => {
      const g = drag.current;
      if (!g || g.dropping) return;
      if (list.current) follow(list.current, g);
      g.dropping = true;
      cancelAnimationFrame(g.raf);
      const el = g.els[g.from], home = g.slots[g.from], to = g.slots[g.over];
      el.style.transition = `transform ${DROP_MS}ms cubic-bezier(.2,.8,.2,1)`;
      el.style.transform = `translate(${to.x - home.x}px, ${to.y - home.y}px)`;
      window.setTimeout(() => {
        if (drag.current !== g) return;
        // Read from the elements: should the list have changed meanwhile (the
        // next song started), they say where their songs are now.
        const a = el.isConnected ? Number(el.dataset.sort) : -1;
        const b = g.els[g.over].isConnected ? Number(g.els[g.over].dataset.sort) : -1;
        if (a >= 0 && b >= 0 && a !== b) flushSync(() => opts.current.onMove(a, b));
        clear(g);
      }, DROP_MS);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", drop);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", drop);
      window.removeEventListener("pointercancel", drop);
      if (drag.current) cancelAnimationFrame(drag.current.raf);
      drag.current = null;
    };
  }, [clear]);

  // While something is held the finger neither scrolls the list nor swipes the
  // page. It has to be there before the finger comes down and React's own
  // listeners cannot cancel, hence by hand.
  const hold = useRef((e: TouchEvent) => {
    if (!drag.current) return;
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
  });
  const listRef = useCallback((el: HTMLElement | null) => {
    list.current?.removeEventListener("touchmove", hold.current);
    list.current = el;
    el?.addEventListener("touchmove", hold.current, { passive: false });
  }, []);

  const cancel = useCallback(() => { if (drag.current) clear(drag.current); }, [clear]);
  return { listRef, start, cancel };
}
