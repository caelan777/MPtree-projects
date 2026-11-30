import type { Theme } from "./types";

// ─── THE FIRST FRAME ─────────────────────────────────────────────────────────
// The theme and its shade are read from the phone a moment after the page is
// there. Until then the loading screen was black, then the dark shade, then
// the theme: three colours in half a second (Caelan, 30 Nov). What it looked
// like last time is kept where it can be read at once. index.html reads the
// ground from it too, before any of this has loaded.

export type StartLook = { theme: Theme; bg: string; text: string; muted: string };

const KEY = "mptree_start";
const hex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

/** What MPTree looked like last time, or null: never opened, or not kept. */
export function readStart(): StartLook | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as StartLook | null;
    return s && (s.theme === "dark" || s.theme === "light") && hex(s.bg) && hex(s.text) && hex(s.muted) ? s : null;
  } catch { return null; }
}

export function saveStart(s: StartLook): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* the next start is as a first one */ }
  document.documentElement.style.setProperty("--mp-ground", s.bg);
}
