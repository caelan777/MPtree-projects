import { useEffect, useRef, type RefObject } from "react";
import { useAway } from "./away";

// ─── TURNING ─────────────────────────────────────────────────────────────────
// A record does not start and stop at once: it comes up to speed and runs out.
// The turning itself is the browser's animation, so it costs nothing per frame
// and does not stutter while the app is busy. Only when it starts, stops or
// changes speed is it handed a new one, from the angle it had to the angle it
// has when it is up to the new speed.

/** One turn at normal speed. */
const TURN_MS = 7000;
const START_MS = 900;
const STOP_MS = 1300;

export const still = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

const angleOf = (el: HTMLElement): number => {
  const m = getComputedStyle(el).transform;
  if (!m || m === "none") return 0;
  const v = m.slice(m.indexOf("(") + 1).split(",").map(parseFloat);
  return (Math.atan2(v[1], v[0]) * 180 / Math.PI + 360) % 360;
};

/** Turns the element while `on`, `speed` times as fast as normal. Out of sight
 *  it stands still, and back in sight it is at speed at once: the music went on. */
export function useSpin(ref: RefObject<HTMLElement | null>, on: boolean, speed = 1): void {
  // The speed it has, in degrees per millisecond, and the change it is in.
  const now = useRef({ v0: 0, v1: 0, at: 0, ms: 0 });
  const playing = useRef<Animation | null>(null);
  const away = useAway(), was = useRef(away);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof el.animate !== "function") return;
    const atOnce = was.current !== away;
    was.current = away;
    const s = now.current;
    const past = s.ms > 0 ? Math.min(1, (performance.now() - s.at) / s.ms) : 1;
    const v0 = s.v0 + (s.v1 - s.v0) * past;
    const v1 = on && !away && !still() ? 360 / TURN_MS * speed : 0;
    if (v0 === v1 && playing.current) return;
    const from = angleOf(el);
    playing.current?.cancel();
    playing.current = null;
    el.style.transform = `rotate(${from}deg)`;

    const run = (a: number) => {
      playing.current = v1 > 0
        ? el.animate([{ transform: `rotate(${a}deg)` }, { transform: `rotate(${a + 360}deg)` }], { duration: 360 / v1, iterations: Infinity })
        : null;
    };
    if (atOnce || (v0 === 0 && v1 === 0)) { now.current = { v0: v1, v1, at: 0, ms: 0 }; run(from); return; }
    const ms = v1 === 0 ? STOP_MS : v0 === 0 ? START_MS : 350;
    const turn = (v0 + v1) / 2 * ms;
    const to = from + turn;
    now.current = { v0, v1, at: performance.now(), ms };
    // The curve that goes evenly from the one speed to the other.
    const change = el.animate([{ transform: `rotate(${from}deg)` }, { transform: `rotate(${to}deg)` }], {
      duration: ms, fill: "forwards",
      easing: `cubic-bezier(0.3333, ${(v0 * ms / turn / 3).toFixed(4)}, 0.6667, ${(1 - v1 * ms / turn / 3).toFixed(4)})`,
    });
    playing.current = change;
    change.onfinish = () => {
      if (playing.current !== change) return;
      el.style.transform = `rotate(${to % 360}deg)`;
      run(to % 360);
      change.cancel();
    };
  }, [ref, on, speed, away]);

  // Gone from the page: nothing left turning.
  useEffect(() => () => { playing.current?.cancel(); playing.current = null; now.current = { v0: 0, v1: 0, at: 0, ms: 0 }; }, []);
}
