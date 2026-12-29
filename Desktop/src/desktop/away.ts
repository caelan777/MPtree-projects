import { useSyncExternalStore } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

// ─── OUT OF SIGHT ────────────────────────────────────────────────────────────
// Minimised, or wholly behind other windows, the page is still drawn as often as
// the screen can: Windows does not tell it that nobody is looking. So lib.rs
// does ("away"). Then the record does not turn, the arm takes its steps at once,
// and what moves without end stands still (turntable.css). The music and the
// small window go on.

let away = false;
const told = new Set<() => void>();

export function setAway(on: boolean): void {
  if (on === away) return;
  away = on;
  document.documentElement.toggleAttribute("data-away", on);
  told.forEach(f => f());
}

export function watchAway(): void {
  listen<boolean>("away", e => setAway(e.payload)).then(() => invoke<boolean>("is_away")).then(setAway).catch(() => {});
}

const subscribe = (f: () => void) => { told.add(f); return () => { told.delete(f); }; };
export const useAway = () => useSyncExternalStore(subscribe, () => away);
