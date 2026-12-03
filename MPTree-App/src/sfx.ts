import { useSyncExternalStore } from "react";
import { Preferences } from "@capacitor/preferences";

// ─── CHRISTMAS SOUNDS ────────────────────────────────────────────────────────
// Christmas music and sleigh bells for the present (Caelan, 3 Dec): a music
// box plays "Jingle Bells" (1857, free for anyone) from the moment the
// present comes up until it is open, sleigh bells shake with it while it is
// held, and it opens with a burst of bells. Made here from tones and a little
// noise, so there is no file to load. Through Web Audio, which plays
// alongside the music instead of asking Android for the sound to itself (see
// lanternVoice.ts). Can be turned off in Settings; kept on this phone only.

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
  if (v) sfx.chime(); else sfx.musicOff();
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

/** A music box note: a bell tone with a few partials that rings out. */
function bell(c: AudioContext, out: AudioNode, at: number, f: number, ms: number, vol: number) {
  for (const [mul, v] of [[1, 1], [2, 0.35], [3.01, 0.12], [4.2, 0.06]] as const) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(f * mul, at);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol * v, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, at + (ms / 1000) / mul ** 0.5);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + ms / 1000 + 0.05);
  }
}

/** One shake of sleigh bells: a few tiny bright bells at once. */
function jingle(c: AudioContext, out: AudioNode, at: number, vol: number) {
  const s = c.createBufferSource();
  s.buffer = noiseBuffer(c);
  const f = c.createBiquadFilter();
  f.type = "highpass";
  f.frequency.value = 6500;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol * 0.5, at + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.12);
  s.connect(f).connect(g).connect(out);
  s.start(at, Math.random() * 0.4);
  s.stop(at + 0.14);
  for (let i = 0; i < 4; i++) {
    const o = c.createOscillator();
    const og = c.createGain();
    o.type = "sine";
    o.frequency.value = 4200 + Math.random() * 3200;
    const t = at + Math.random() * 0.02;
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(vol * 0.18, t + 0.003);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.09 + Math.random() * 0.08);
    o.connect(og).connect(out);
    o.start(t);
    o.stop(t + 0.2);
  }
}

const BELLS = [1568, 1760, 2093, 2349, 2637];

// "Jingle Bells", the chorus: [note, beats]. 0 is a rest.
const N: Record<string, number> = { G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99 };
const TUNE: [string, number][] = [
  ["E5", 1], ["E5", 1], ["E5", 2], ["E5", 1], ["E5", 1], ["E5", 2],
  ["E5", 1], ["G5", 1], ["C5", 1.5], ["D5", 0.5], ["E5", 4],
  ["F5", 1], ["F5", 1], ["F5", 1.5], ["F5", 0.5], ["F5", 1], ["E5", 1], ["E5", 1], ["E5", 0.5], ["E5", 0.5],
  ["E5", 1], ["D5", 1], ["D5", 1], ["E5", 1], ["D5", 2], ["G5", 2],
  ["E5", 1], ["E5", 1], ["E5", 2], ["E5", 1], ["E5", 1], ["E5", 2],
  ["E5", 1], ["G5", 1], ["C5", 1.5], ["D5", 0.5], ["E5", 4],
  ["F5", 1], ["F5", 1], ["F5", 1.5], ["F5", 0.5], ["F5", 1], ["E5", 1], ["E5", 1], ["E5", 0.5], ["E5", 0.5],
  ["G5", 1], ["G5", 1], ["F5", 1], ["D5", 1], ["C5", 4],
];
// Under it, one low note on each bar.
const BASS = [130.81, 98, 130.81, 98, 174.61, 130.81, 146.83, 98, 130.81, 98, 130.81, 98, 174.61, 130.81, 98, 130.81];
const BEAT = 0.27;

let music: { gain: GainNode; timer: number } | null = null;
let musicWanted = false;

function startMusic(c: AudioContext) {
  if (music || !musicWanted) return;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(1, c.currentTime + 0.4);
  gain.connect(c.destination);
  let next = c.currentTime + 0.1;
  const len = TUNE.reduce((a, [, b]) => a + b, 0);
  // Played a round at a time, a moment ahead, and again until it is stopped.
  const round = () => {
    let at = next;
    for (const [n, b] of TUNE) {
      bell(c, gain, at, N[n], 900, 0.05);
      at += b * BEAT;
    }
    BASS.forEach((f, i) => bell(c, gain, next + i * 4 * BEAT, f * 2, 1400, 0.03));
    for (let i = 0; i < len; i++) if (i % 2 === 1) jingle(c, gain, next + i * BEAT, 0.05);
    next += len * BEAT;
  };
  round();
  const timer = window.setInterval(() => { if (next - c.currentTime < 2) round(); }, 500);
  music = { gain, timer };
}

/** Waits for the sound to be allowed (a tap, on a browser), then plays. */
function whenRunning(fn: (c: AudioContext) => void) {
  if (!on || reduced()) return;
  try { ctx ??= new AudioContext(); } catch { return; }
  const c = ctx;
  if (c.state === "running") { fn(c); return; }
  void c.resume().then(() => { if (c.state === "running") fn(c); }).catch(() => {});
}

export const sfx = {
  /** The present comes up: sleigh bells, and the music starts. */
  presentUp() {
    musicWanted = true;
    whenRunning(c => {
      const t0 = c.currentTime;
      for (let i = 0; i < 6; i++) jingle(c, c.destination, t0 + i * 0.07, 0.09 - i * 0.01);
      startMusic(c);
    });
  },
  /** The music fades out: the present is open, or put away. */
  musicOff() {
    musicWanted = false;
    if (!music || !ctx) return;
    const { gain, timer } = music;
    music = null;
    window.clearInterval(timer);
    const t = ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    window.setTimeout(() => gain.disconnect(), 1400);
  },
  /** Sleigh bells shaken while the present is held; p is how far, 0 to 1. */
  shake(p: number) {
    const c = ready(); if (!c) return;
    jingle(c, c.destination, c.currentTime, 0.06 + 0.08 * p);
    tone(c, c.currentTime, 90 + 120 * p, 70 + 90 * p, 60, 0.03 + 0.03 * p, "triangle");
  },
  /** The present opening: a burst of bells, up a scale. */
  unwrap() {
    const c = ready(); if (!c || !once("unwrap", 500)) return;
    const t0 = c.currentTime;
    air(c, t0, 3000, 800, 260, 0.05);
    for (let i = 0; i < 10; i++) jingle(c, c.destination, t0 + i * 0.045, 0.12);
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => bell(c, c.destination, t0 + 0.12 + i * 0.08, f, 1100, 0.06));
  },
  /** One of the present's things landing. */
  chime() {
    const c = ready(); if (!c || !once("chime", 200)) return;
    const t0 = c.currentTime;
    bell(c, c.destination, t0, 1318.5, 900, 0.05);
    bell(c, c.destination, t0 + 0.07, 1975.5, 800, 0.035);
    jingle(c, c.destination, t0, 0.06);
  },
  /** The hat put down on the mark, a thing flying off. */
  pop() {
    const c = ready(); if (!c || !once("pop")) return;
    tone(c, c.currentTime, 520, 1040, 90, 0.07);
    jingle(c, c.destination, c.currentTime + 0.03, 0.05);
  },
  /** Christmas opening out of its tile. */
  sparkle() {
    const c = ready(); if (!c || !once("sparkle", 300)) return;
    const t0 = c.currentTime;
    for (let i = 0; i < 5; i++) bell(c, c.destination, t0 + i * 0.06, BELLS[(i * 3) % 5], 500, 0.03);
    for (let i = 0; i < 4; i++) jingle(c, c.destination, t0 + i * 0.09, 0.06);
  },
};
