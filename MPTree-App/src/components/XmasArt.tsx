import type { CSSProperties } from "react";
import { XMAS, HAT_W, HAT_H, hatSrc } from "../xmas";
import { MARK_PATH } from "./Logo";

// ─── CHRISTMAS, DRAWN ────────────────────────────────────────────────────────
// The small pictures Christmas (xmas.ts) is made of: falling snow, the red hat
// ("Klassiek" from the "Songs page in winter" canvas), the app icon and the
// present. Apart
// from the present and its unwrapping (Xmas.tsx), so the record, the mark and
// the start screen can use them without pulling in the rest.

const FALL_STYLE = `
  @keyframes mpXmasFall { from { transform: translateY(0); } to { transform: translateY(50%); } }
  @keyframes mpHatDrop { from { opacity: 0; transform: translateY(-70%) rotate(-40deg); } 45% { opacity: 1; } to { opacity: 1; transform: rotate(-12deg); } }
  @media (prefers-reduced-motion: reduce) { .mp-xmas-fall, .mp-hat-drop { animation: none !important; } }
`;
export const XmasFallStyle = () => <style>{FALL_STYLE}</style>;

/** A tile of dots at fixed, scattered spots: one layer of snow. */
function dots(n: number, r: number, seed: number): string {
  const rnd = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233 + seed) * 43758.5453; return x - Math.floor(x); };
  return Array.from({ length: n }, (_, i) =>
    `radial-gradient(circle at ${(rnd(i, 1) * 100).toFixed(1)}% ${(rnd(i, 2) * 100).toFixed(1)}%, rgba(255,255,255,${(0.55 + rnd(i, 3) * 0.45).toFixed(2)}) ${r}px, transparent ${r + 0.8}px)`).join(",");
}

/**
 * Snow falling over whatever it lies on (position: relative or absolute).
 * Two layers of dots, each a tile twice as tall as the box that slides down
 * by one box and starts again: a transform on a layer the compositor already
 * has, so it costs nothing per frame however much falls.
 */
export function SnowFall({ amount = 12, size = 2, speed = 9, style, dark = false }: {
  /** Flakes in the near layer; the far one has a little more, smaller. */
  amount?: number;
  /** Radius of a near flake, in pixels. */
  size?: number;
  /** Seconds the near layer takes to fall through the box once. */
  speed?: number;
  style?: CSSProperties;
  /** On a white ground white snow is not seen: grey flakes then. */
  dark?: boolean;
}) {
  const layer = (n: number, r: number, secs: number, seed: number, opacity: number): CSSProperties => ({
    position: "absolute", left: 0, right: 0, top: "-100%", height: "200%",
    backgroundImage: dots(n, r, seed), backgroundSize: "100% 50%", backgroundRepeat: "repeat",
    animation: `mpXmasFall ${secs}s linear infinite`, opacity, willChange: "transform",
    filter: dark ? "brightness(0.55) contrast(1.4)" : undefined,
  });
  return (
    <div aria-hidden="true" style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none", ...style }}>
      <XmasFallStyle />
      <div className="mp-xmas-fall" style={layer(Math.round(amount * 1.4), Math.max(1, size * 0.6), speed * 1.6, 7, 0.7)} />
      <div className="mp-xmas-fall" style={layer(amount, size, speed, 3, 1)} />
    </div>
  );
}

/** The red hat on its own, `width` wide. */
export function KlassiekHat({ width = 60, style }: { width?: number; style?: CSSProperties }) {
  return (
    <img src={hatSrc()} alt="" aria-hidden="true" draggable={false} width={width} height={width * HAT_H / HAT_W}
      style={{ display: "block", ...style }} />
  );
}

/** Where the brim's middle sits on the mark, as a share of its box: on top
 *  of the left peak of the M. */
const BRIM = { x: 0.05, y: 0.1275 };

/**
 * The hat on the MPTree mark, laid over a Logo of the same box: the parent is
 * position: relative and as large as the mark. Its brim sits on the mark's
 * left peak, tipped over a little, and the point falls over the M. `size`:
 * how wide it is, as a share of the mark; larger on the header card, where
 * the mark is small (Caelan, 3 Dec). `drop` lets it fall on with a bounce,
 * for the start.
 */
export function ChristmasHat({ size = 0.5, drop = false }: { size?: number; drop?: boolean }) {
  // The brim's middle is at 30 by 40.5 in the hat's own box.
  const left = BRIM.x - size * 30 / HAT_W;
  const top = BRIM.y - size * 40.5 / HAT_W;
  return (
    <>
      {drop && <style>{FALL_STYLE}</style>}
      <img src={hatSrc()} alt="" aria-hidden="true" draggable={false} data-xmas-hat="" className={drop ? "mp-hat-drop" : undefined} style={{
        position: "absolute", left: `${(left * 100).toFixed(2)}%`, top: `${(top * 100).toFixed(2)}%`, width: `${size * 100}%`, height: "auto",
        aspectRatio: `${HAT_W} / ${HAT_H}`, pointerEvents: "none",
        transform: "rotate(-12deg)", transformOrigin: "50% 84.4%",
        filter: "drop-shadow(0 1px 1.5px rgba(0,0,0,0.3))",
        animation: drop ? "mpHatDrop 0.75s cubic-bezier(0.3, 1.45, 0.5, 1) both" : undefined,
      }} />
    </>
  );
}

/** Snow on the Christmas icon, round the label: x, y and radius in its 108 box. */
const ICON_SNOW: readonly (readonly [number, number, number])[] = [
  [54, 20, 1.1], [86, 46, 1.3], [22, 52, 1.2], [64, 88, 1.1], [70, 30, 0.9], [28, 64, 1.0], [80, 64, 0.8], [40, 24, 0.8],
  [44, 84, 1.3], [32, 34, 0.9], [78, 24, 1.1], [26, 82, 1.2], [84, 84, 1.0], [90, 30, 0.8], [16, 30, 1.0],
];

/**
 * The Christmas app icon: the middle of the green record, its red label with
 * the mark in gold on the dark green, and snow round it. A limited edition,
 * with Pro (xmas.ts). Branding/build-alt-icons.mjs draws the same for Android:
 * change one, change the other.
 */
export function XmasIcon({ size, style }: { size: number; style?: CSSProperties }) {
  const grooves = [];
  for (let r = 27.5; r <= 60; r += 2.5) grooves.push(<circle key={r} cx="54" cy="54" r={r} fill="none" stroke="rgba(255,255,255,0.045)" strokeWidth="0.5" />);
  const lights = [];
  for (let i = 0; i < 30; i++) {
    const a = i / 30 * Math.PI * 2;
    lights.push(<circle key={i} cx={(54 + Math.cos(a) * 24).toFixed(2)} cy={(54 + Math.sin(a) * 24).toFixed(2)} r="0.35" fill="#d9b25f" fillOpacity="0.55" />);
  }
  const markW = 21, off = (108 - markW) / 2;
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 108 108" style={{ display: "block", borderRadius: "26%", ...style }}>
      <rect width="108" height="108" fill="#0c2219" />
      {grooves}
      <circle cx="54" cy="54" r="40" fill="none" stroke="#c0242f" strokeOpacity="0.7" strokeWidth="1" />
      {ICON_SNOW.map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#ffffff" fillOpacity="0.85" />)}
      <circle cx="54" cy="54" r="25" fill="#091a13" />
      {lights}
      <circle cx="54" cy="54" r="19" fill="#a01d2b" />
      <circle cx="54" cy="54" r="17.6" fill="none" stroke="#d9b25f" strokeWidth="0.5" />
      <g transform={`translate(${off} ${off}) scale(${markW / 1000})`}><path d={MARK_PATH} fill="#e8c77d" fillRule="evenodd" /></g>
    </svg>
  );
}

/** A wrapped present, 120 by 120 in its own drawing. `open` lifts the lid. */
export function GiftArt({ size, open = false }: { size: number; open?: boolean }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 120 120" style={{ display: "block", overflow: "visible" }}>
      <rect x="16" y="52" width="88" height="58" rx="7" fill={XMAS.red} />
      <rect x="16" y="52" width="88" height="10" fill="#a3141f" opacity=".55" />
      <rect x="54" y="52" width="12" height="58" fill={XMAS.snow} />
      <g style={{ transformBox: "fill-box", transformOrigin: "20% 100%", transform: open ? "translate(-8px,-16px) rotate(-22deg)" : "none", transition: "transform 0.6s cubic-bezier(0.34,1.56,0.64,1)" }}>
        <rect x="10" y="34" width="100" height="22" rx="6" fill={XMAS.red} />
        <rect x="54" y="34" width="12" height="22" fill={XMAS.snow} />
        <path d="M60 34c-10-18-30-18-25-5 4 7 15 5 25 5zm0 0c10-18 30-18 25-5-4 7-15 5-25 5z" fill={XMAS.snow} />
      </g>
    </svg>
  );
}
