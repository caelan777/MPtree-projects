import { memo, useEffect, useRef } from "react";
import { OWL_FRONT } from "../owlArt";

/**
 * The two Verkuijl owls that walk along the bottom of the welcome pages, one
 * in Paper and one in ink. Drawn from the "Owl logo" canvas (board MPTree
 * welkom-flow v2), on a 24 grid.
 *
 * They are painted on one canvas from one clock, every block snapped to whole
 * screen pixels. The first version used a dozen separate CSS animations on
 * SVG parts: on a phone those drifted apart and the seams between parts
 * opened and closed, which read as flicker. Facing you they step exactly as
 * on the board; in profile the body glides and the feet and head step.
 *
 *   side   false: facing you (the first page), true: walking in profile
 *   hop    a small jump, used while they turn
 *   run    they dash off to the right, as the app opens
 *   onOrange  the first page has the orange curtain behind them, which
 *             needs a darker shadow under their feet
 */

type Rect = [number, number, number, number];
const R = (d: string): Rect[] => [...d.matchAll(/M(\d+) (\d+)h(\d+)v(\d+)/g)].map(m => [+m[1], +m[2], +m[3], +m[4]]);


const F = Object.fromEntries(Object.entries(OWL_FRONT).map(([k, d]) => [k, R(d)])) as Record<keyof typeof OWL_FRONT, Rect[]>;
// In profile, walking right. The eye sits one row higher than on the canvas
// board, so on the ink owl its light lower edge no longer lines the bottom of
// the head; the chin and the wider row 12 fill the gap under the beak when
// the head reaches forward.
const S = {
  body: R("M7 12h10v1h-10zM7 13h10v1h-10zM7 14h10v1h-10zM7 15h10v1h-10zM7 16h10v1h-10zM8 17h8v1h-8zM8 8h3v1h-3zM8 9h3v1h-3zM8 10h3v1h-3zM8 11h3v1h-3z"),
  wing: R("M8 12h4v1h-4zM8 13h5v1h-5zM8 14h5v1h-5zM9 15h4v1h-4z"),
  head: R("M9 5h2v1h-2zM9 6h3v1h-3zM8 7h8v1h-8zM8 8h9v1h-9zM8 9h9v1h-9zM8 10h9v1h-9zM8 11h8v1h-8zM14 12h2v1h-2z"),
  brow: R("M13 8h3v1h-3z"),
  eye: R("M13 9h1v1h-1zM15 9h1v1h-1zM13 10h3v1h-3z"),
  lids: R("M13 9h1v1h-1zM15 9h1v1h-1z"),
  beak: R("M16 11h2v1h-2zM16 12h2v1h-2z"),
  phones: R("M10 6h4v1h-4zM9 7h1v1h-1zM8 8h3v1h-3zM8 9h3v1h-3zM8 10h3v1h-3z"),
  shadow: R("M7 20h10v1h-10z"),
  bf: R("M9 18h2v1h-2z"),
  ff: R("M13 18h2v1h-2z"),
};
type Look = { body: string; shade: string; eye: string; lid: string; nose: string; beak: string; phones?: string; blinkMs: number; blinkAt: number };
const PAPER: Look = { body: "#F7F2E8", shade: "#D8CDB8", eye: "#1D1A15", lid: "#F7F2E8", nose: "#D4502A", beak: "#A63E1F", phones: "#1D1A15", blinkMs: 4400, blinkAt: 0 };
const INK: Look = { body: "#1D1A15", shade: "#5A5348", eye: "#F7F2E8", lid: "#1D1A15", nose: "#E3A63A", beak: "#E3A63A", blinkMs: 5600, blinkAt: 2100 };

// One walk step is 560 ms and moves 3 grid units (18 px); 28 steps make one
// lap of 504 px, and every owl has a twin 504 px behind it.
const STEP_MS = 560;
const LAP = 504;
const LAP_MS = STEP_MS * 28;
const UNIT = 6;            // css px per grid unit
const ROWS = 19;           // grid rows 2..20
const HEADROOM = 16;       // room above for the hop
// Facing you they walk exactly as on the canvas board: eight frames of 70 ms
// per step, the body shifting a pixel at a time, one foot ahead of it and the
// other behind, the body dipping in the middle. Only drawn without seams.
const F_BX = [0, 0, 0, 1, 2, 3, 3, 3];
const F_BY = [0, 0, 1, 1, 1, 0, 0, 0];
const F_LEAD = [0, 1, 2, 2, 1, 0, 0, 0];
const F_TRAIL = [0, 0, 0, -1, -2, -2, -1, 0];
const OWLS: [number, Look][] = [[0, PAPER], [128, INK], [-504, PAPER], [-376, INK]];

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const hex = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a: string, b: string, k: number) => {
  const A = hex(a), B = hex(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(",")})`;
};
const SH_LIGHT = "#EDEAE3", SH_ORANGE = "#B8431F";

export const WelcomeOwls = memo(function WelcomeOwls({ side, hop, run, onOrange }: {
  side: boolean; hop: boolean; run: boolean; onOrange: boolean;
}) {
  const cv = useRef<HTMLCanvasElement>(null);
  const props = useRef({ side, hop, run, onOrange });
  useEffect(() => { props.current = { side, hop, run, onOrange }; });

  useEffect(() => {
    const canvas = cv.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const t0 = performance.now();
    let raf = 0;
    let hopAt = -1, wasHop = false;
    let runAt = -1, walked = 0;
    let shFrom = props.current.onOrange ? SH_ORANGE : SH_LIGHT, shTo = shFrom, shAt = 0, wasOrange = props.current.onOrange;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const t = now - t0;
      const P = props.current;
      const dpr = window.devicePixelRatio || 1;
      const cssW = canvas.clientWidth, cssH = ROWS * UNIT + HEADROOM;
      const W = Math.round(cssW * dpr), H = Math.round(cssH * dpr);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      ctx.clearRect(0, 0, W, H);
      const D = Math.max(1, Math.round(UNIT * dpr)); // device px per grid unit, whole

      // Events from the props.
      if (P.hop && !wasHop) hopAt = t;
      wasHop = P.hop;
      if (P.onOrange !== wasOrange) {
        shFrom = mix(shFrom, shTo, clamp01((t - shAt) / 400)); shTo = P.onOrange ? SH_ORANGE : SH_LIGHT; shAt = t; wasOrange = P.onOrange;
        if (shFrom.startsWith("rgb")) shFrom = "#" + shFrom.slice(4, -1).split(",").map(v => (+v).toString(16).padStart(2, "0")).join("");
      }
      const tw = still ? 0 : t;
      const stripX = still ? 71 : (tw / LAP_MS * LAP) % LAP;
      if (P.run && runAt < 0) { runAt = t; walked = stripX; }
      const running = runAt >= 0;
      const x = running ? walked : stripX;
      const rp = running ? clamp01((t - runAt) / 1200) : 0;
      const runX = 576 * rp * rp;
      const hopY = hopAt >= 0 && t - hopAt < 320 && !still ? -12 * Math.sin(Math.PI * (t - hopAt) / 320) : 0;
      const sh = mix(shFrom, shTo, clamp01((t - shAt) / 400));

      // The gait, in grid units relative to the gliding body.
      const p = (tw % STEP_MS) / STEP_MS;
      const k = Math.min(7, Math.floor(p * 8));
      const front = !P.side && !running;
      // Facing you, the line moves in whole steps and the body does the rest.
      const frontX = still ? 71 : (Math.floor(tw / STEP_MS) % 28) * 18 + F_BX[k] * UNIT;
      const q = (t % 240) / 240, s2 = Math.sin(2 * Math.PI * q);
      let headX: number, bodyY: number, ffX: number, ffY: number, bfX: number, bfY: number;
      if (running) {
        bodyY = -s2 * s2; headX = s2 * s2;
        ffX = s2; ffY = -Math.max(0, s2); bfX = -s2; bfY = -Math.max(0, -s2);
      } else {
        const swing = (a: number) => 3 * ease((p - a) / 0.375) - 3 * p;
        headX = Math.max(0, 3 * ease(p / 0.4) - 3 * p);
        bodyY = 0;
        ffX = swing(0.2); ffY = -Math.sin(Math.PI * clamp01((p - 0.2) / 0.375));
        bfX = swing(0.55); bfY = -Math.sin(Math.PI * clamp01((p - 0.55) / 0.375));
      }

      for (const [base, c] of OWLS) {
        const pos = base + (front ? frontX : x);
        if (running) {
          const twin = base < 0;
          const twinPos = (twin ? pos : pos - LAP);
          const showTwin = twinPos > -114;
          if (twin !== showTwin) continue;
        }
        const ox = Math.round((pos + runX) * dpr);
        if (ox > W || ox + 20 * D < 0) continue;
        const oy = H - ROWS * D + Math.round(hopY * dpr);
        const blink = !still && ((t + c.blinkAt) % c.blinkMs) / c.blinkMs;
        const lids = blink !== false && blink >= 0.93 && blink < 0.965;
        const put = (rs: Rect[], color: string, dx = 0, dy = 0) => {
          ctx.fillStyle = color;
          const X = ox + Math.round(dx * D), Y = oy + Math.round(dy * D);
          for (const [rx, ry, w, h] of rs) ctx.fillRect(X + (rx - 2) * D, Y + (ry - 2) * D, w * D, h * D);
        };
        if (!P.side) {
          const by = running ? bodyY : F_BY[k];
          put(F.shadow, sh);
          put(F.body, c.body, 0, by); put(F.shade, c.shade, 0, by); put(F.eyes, c.eye, 0, by);
          if (lids) put(F.lids, c.lid, 0, by);
          put(F.nose, c.nose, 0, by);
          if (c.phones) put(F.phones, c.phones, 0, by);
          put(F.trail, c.shade, running ? bfX : F_TRAIL[k], running ? bfY : 0);
          put(F.lead, c.shade, running ? ffX : F_LEAD[k], running ? ffY : 0);
        } else {
          const by = running ? bodyY : 0;
          put(S.shadow, sh);
          put(S.body, c.body, 0, by); put(S.wing, c.shade, 0, by);
          put(S.head, c.body, headX, by); put(S.brow, c.shade, headX, by); put(S.eye, c.eye, headX, by);
          if (lids) put(S.lids, c.lid, headX, by);
          put(S.beak, c.beak, headX, by);
          if (c.phones) put(S.phones, c.phones, headX, by);
          put(S.bf, c.shade, bfX, bfY); put(S.ff, c.shade, ffX, ffY);
        }
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <canvas
      ref={cv}
      aria-hidden="true"
      style={{ position: "absolute", left: 0, bottom: 0, width: "100%", height: ROWS * UNIT + HEADROOM, display: "block", pointerEvents: "none" }}
    />
  );
});
