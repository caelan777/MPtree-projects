import { useSyncExternalStore } from "react";
import { Preferences } from "@capacitor/preferences";
import { listenedMs } from "./listen";

// ─── HOW LONG SOMEONE HAS USED MPTREE ────────────────────────────────────────
// Only for the Christmas present (Caelan, 3 Dec): it comes to whoever has had
// MPTree open for 15 minutes in all, not to someone who just installed it.
// Kept on the phone, never sent. Time with the app on screen counts, and so
// does time listened (listen.ts), so music played with the screen off counts
// too, and so did all the listening before this was counted.

const KEY = "mptree_used_ms";
export const PRESENT_AFTER_MS = 15 * 60 * 1000;
const TICK = 5000;

let used = 0;
let loaded = false;
let last = Date.now();
let unsaved = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach(f => f());
const save = () => { unsaved = 0; Preferences.set({ key: KEY, value: String(Math.round(used)) }).catch(() => {}); };

/** Read once at start, after loadListen. */
export async function loadUsage(): Promise<void> {
  try { used = Math.max(used, Number((await Preferences.get({ key: KEY })).value) || 0); } catch { /* from nothing */ }
  loaded = true;
  emit();
}

function tick() {
  const now = Date.now();
  const add = Math.min(Math.max(0, now - last), TICK * 2);
  last = now;
  if (!loaded || typeof document === "undefined" || document.visibilityState !== "visible") return;
  const before = total();
  used += add;
  unsaved += add;
  if (unsaved >= 30000) save();
  if (before < PRESENT_AFTER_MS && total() >= PRESENT_AFTER_MS) emit();
}
if (typeof window !== "undefined") {
  window.setInterval(tick, TICK);
  document.addEventListener("visibilitychange", () => { tick(); last = Date.now(); if (unsaved) save(); });
}

/** On screen plus listened, whichever is more: the two overlap. */
const total = () => Math.max(used, listenedMs());
const enough = () => loaded && total() >= PRESENT_AFTER_MS;
/** Whether MPTree has been used for 15 minutes in all. */
export function usedEnough(): boolean { return enough(); }
export function useUsedEnough(): boolean {
  return useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, enough, () => false);
}
/** Test builds: start counting from nothing again. */
export function resetUsage(): void { used = 0; save(); emit(); }
