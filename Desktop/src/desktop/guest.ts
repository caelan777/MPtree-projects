import { useSyncExternalStore } from "react";

// A song on the turntable that is not in the library: what is being listened
// to on Discover. DiscoverView plays it and says here how it goes; the record,
// the arm and the bottom line show it (Turntable.tsx).

export type Guest = {
  id: string; title: string; artist: string;
  /** The first host that really has the cover. */
  art?: string;
  playing: boolean;
  /** Asked to play, no sound yet. */
  loading: boolean;
  /** In seconds. */
  pos: number; length: number;
  /** Who made it, under which licence, and where it lives. */
  credit: string; source: string;
  /** Its download: 0 to 1, -1 while the size is not known, or in Songs. */
  got?: number | "done";
  toggle: () => void; seek: (sec: number) => void; get: (from: HTMLElement | null) => void; open: () => void;
};

let now: Guest | null = null;
// The same without a new one for every step of the time.
let calm: Guest | null = null;
const watching = new Set<() => void>();
const watch = (f: () => void) => { watching.add(f); return () => { watching.delete(f); }; };

export const guestNow = () => now;
export function setGuest(g: Guest | null) {
  if (g === now) return;
  now = g;
  const same = (a: Guest, b: Guest) => (Object.keys(b) as (keyof Guest)[]).every(k => k === "pos" || typeof b[k] === "function" || a[k] === b[k]);
  if (!g || !calm || !same(calm, g)) calm = g;
  watching.forEach(f => f());
}
export const useGuest = () => useSyncExternalStore(watch, guestNow);
/** For what shows which song it is and not how far: `pos`, and what the
 *  functions do, can be old. guestNow() has the newest. */
export const useGuestSong = () => useSyncExternalStore(watch, () => calm);
