/** The pointer is on the record where a click on it does something: it gets a
 *  rim (turntable.css). */
export function onRecord(on: boolean) {
  const mark = document.documentElement.dataset;
  if (on) mark.onRecord = ""; else delete mark.onRecord;
}

// Where the pointer last went down, for menus that open there. A menu opened
// from the keyboard has no such place: then it is what has the keyboard.

export type Spot = { x: number; y: number };

let last = { x: 0, y: 0, at: 0 };
if (typeof window !== "undefined") {
  const note = (e: MouseEvent) => { if (e.clientX || e.clientY) last = { x: e.clientX, y: e.clientY, at: performance.now() }; };
  window.addEventListener("pointerdown", note, true);
  window.addEventListener("contextmenu", note, true);
}

export function menuSpot(): Spot {
  if (performance.now() - last.at < 700) return { x: last.x, y: last.y };
  const r = document.activeElement?.getBoundingClientRect();
  if (r && r.width > 0 && r.width < window.innerWidth) return { x: r.left + Math.min(40, r.width / 2), y: r.bottom - 4 };
  return { x: window.innerWidth / 2 - 130, y: window.innerHeight / 3 };
}
