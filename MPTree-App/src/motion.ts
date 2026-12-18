// ─── WHILE SOMETHING FOLDS ───────────────────────────────────────────────────
//
// The header card and the player fold over about a quarter of a second, a frame
// at a time on the page's own thread. Anything big the page draws in that time
// takes frames from it: Discover's shelves arriving from the internet drew its
// whole page again (some 2900 elements), and a fold that met one stopped for
// 130 to 200 ms (Caelan, 18 Dec: "nothing may make the collapse stutter").
// So the fold says how long it moves, and work that can wait asks to be done
// once it has stopped.

let until = 0;
let timer: number | undefined;
const waiting: (() => void)[] = [];

function flush() {
  timer = undefined;
  const now = performance.now();
  if (now < until) { timer = window.setTimeout(flush, until - now); return; }
  // All at once, so React draws what arrived meanwhile in one go.
  for (const fn of waiting.splice(0)) fn();
}

/** Something starts moving for `ms`: what asks meanwhile waits until after. */
export function holdForMotion(ms: number): void {
  until = Math.max(until, performance.now() + ms);
  if (timer === undefined && waiting.length) timer = window.setTimeout(flush, until - performance.now());
}

/** Runs `fn` now, or once nothing is folding any more. */
export function whenStill(fn: () => void): void {
  if (performance.now() >= until) { fn(); return; }
  waiting.push(fn);
  if (timer === undefined) timer = window.setTimeout(flush, until - performance.now());
}
