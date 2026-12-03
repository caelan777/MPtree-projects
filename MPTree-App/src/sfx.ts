import { useSyncExternalStore } from "react";
import { Preferences } from "@capacitor/preferences";

// ─── SOUND EFFECTS ───────────────────────────────────────────────────────────
// Small sounds under the animations (Caelan, 3 Dec): the player growing and
// going back, the pages, the Discover wall, a style opening, the present.
// Made here from a few tones and a little noise, so there is no file to load
// and nothing to wait for. Quiet on purpose: this is a music player, and the
// music is the thing. Through Web Audio, which plays alongside the music
// instead of asking Android for the sound to itself (see lanternVoice.ts).
// They can be turned off in Settings; kept on this phone only.

const KEY = "mptree_sfx";
let on = true;
const subs = new Set<() => void>();
const emit = () => subs.forEach(f => f());

export async function loadSfx(): Promise<void> {
  try { on = (await Preferences.get({ key: KEY })).value !== "0"; } catch { /* on */ }
  emit();
}
export function useSfxOn(): boolean {
  return useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => on, () => on);
}
export function setSfxOn(v: boolean): void {
  on = v;
  Preferences.set({ key: KEY, value: v ? "1" : "0" }).catch(() => {});
  emit();
  if (v) sfx.tick();
}

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;
/** A browser only lets sound start after a tap: the first tap wakes it. */
if (typeof window !== "undefined") {
  const wake = () => { try { ctx ??= new AudioContext(); void ctx.resume(); } catch { ctx = null; } };
  window.addEventListener("pointerdown", wake, { capture: true, passive: true });
}
const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function ready(): AudioContext | null {
  if (!on || reduced() || typeof document === "undefined" || document.visibilityState !== "visible") return null;
  try { ctx ??= new AudioContext(); } catch { return null; }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx.state === "running" ? ctx : null;
}

function noiseBuffer(c: AudioContext): AudioBuffer {
  if (noise && noise.sampleRate === c.sampleRate) return noise;
  const b = c.createBuffer(1, Math.round(c.sampleRate * 0.6), c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  noise = b;
  return b;
}

/** One tone: a frequency (or a glide to another), how long, how loud. */
function tone(c: AudioContext, at: number, f0: number, f1: number, ms: number, vol: number, type: OscillatorType = "sine") {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, at);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, at + ms / 1000);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, at + ms / 1000);
  o.connect(g).connect(c.destination);
  o.start(at);
  o.stop(at + ms / 1000 + 0.02);
}

/** Air through a filter that moves: a whoosh. */
function air(c: AudioContext, at: number, f0: number, f1: number, ms: number, vol: number) {
  const s = c.createBufferSource();
  s.buffer = noiseBuffer(c);
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(f0, at);
  f.frequency.exponentialRampToValueAtTime(f1, at + ms / 1000);
  const g = c.createGain();
  const d = ms / 1000;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + d * 0.4);
  g.gain.exponentialRampToValueAtTime(0.0001, at + d);
  s.connect(f).connect(g).connect(c.destination);
  s.start(at);
  s.stop(at + d + 0.02);
}

// A few milliseconds between two of the same, so a burst of calls is one sound.
const lastAt = new Map<string, number>();
const once = (name: string, gap = 60) => {
  const now = performance.now();
  if (now - (lastAt.get(name) ?? -1e9) < gap) return false;
  lastAt.set(name, now);
  return true;
};

const BELLS = [1568, 1760, 2093, 2349, 2637];

export const sfx = {
  /** A page, a tab, a small choice. */
  tick() {
    const c = ready(); if (!c || !once("tick")) return;
    tone(c, c.currentTime, 1900, 1500, 28, 0.035);
  },
  /** The player growing out of the mini player, or going back into it. */
  whoosh(up: boolean) {
    const c = ready(); if (!c || !once("whoosh", 150)) return;
    air(c, c.currentTime, up ? 380 : 1800, up ? 1800 : 380, 300, 0.05);
  },
  /** Something put down: the hat on the mark, a like, a bump. */
  pop() {
    const c = ready(); if (!c || !once("pop")) return;
    tone(c, c.currentTime, 520, 1040, 90, 0.08);
  },
  /** Something kept: Apply, a thing that landed. */
  chime() {
    const c = ready(); if (!c || !once("chime", 200)) return;
    const t0 = c.currentTime;
    tone(c, t0, 1318.5, 1318.5, 700, 0.045);
    tone(c, t0 + 0.07, 1975.5, 1975.5, 650, 0.03);
  },
  /** A style opening out, the present's things. */
  sparkle() {
    const c = ready(); if (!c || !once("sparkle", 300)) return;
    const t0 = c.currentTime;
    for (let i = 0; i < 5; i++) tone(c, t0 + i * 0.055, BELLS[(i * 3) % 5], BELLS[(i * 3) % 5], 260, 0.022);
  },
  /** The Discover wall going over. */
  wall() {
    const c = ready(); if (!c || !once("wall", 400)) return;
    air(c, c.currentTime, 250, 900, 620, 0.04);
  },
  /** Songs swept into the bin by Clean up. */
  sweep() {
    const c = ready(); if (!c || !once("sweep", 300)) return;
    air(c, c.currentTime, 2400, 500, 420, 0.05);
  },
  /** The present shaking in the hand; p is how far the hold is, 0 to 1. */
  rattle(p: number) {
    const c = ready(); if (!c) return;
    tone(c, c.currentTime, 90 + 160 * p, 70 + 120 * p, 70, 0.06 + 0.05 * p, "triangle");
  },
  /** The present opening. */
  unwrap() {
    const c = ready(); if (!c || !once("unwrap", 500)) return;
    const t0 = c.currentTime;
    air(c, t0, 3000, 800, 260, 0.06);
    tone(c, t0 + 0.05, 440, 880, 120, 0.08);
    for (let i = 0; i < 6; i++) tone(c, t0 + 0.14 + i * 0.06, BELLS[i % 5], BELLS[i % 5], 320, 0.026);
  },
};
