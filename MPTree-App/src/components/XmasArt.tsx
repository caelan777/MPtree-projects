import type { CSSProperties } from "react";

// ─── CHRISTMAS, DRAWN ────────────────────────────────────────────────────────
// The small pictures the presents are made of (xmas.ts): falling snow, the red
// hat ("Klassiek" from the Songs page in winter canvas) and the cap of snow on
// the header card. Kept apart from the presents themselves so the record, the
// header card and the stickers can use them without pulling in the rest.

const FALL_STYLE = `
  @keyframes mpXmasFall { from { transform: translateY(0); } to { transform: translateY(50%); } }
  @keyframes mpXmasSway { 0%, 100% { transform: rotate(28deg); } 50% { transform: rotate(22deg); } }
  @media (prefers-reduced-motion: reduce) { .mp-xmas-fall, .mp-xmas-sway { animation: none !important; } }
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
export function SnowFall({ amount = 12, size = 2, speed = 9, style }: {
  /** Flakes in the near layer; the far one has a little more, smaller. */
  amount?: number;
  /** Radius of a near flake, in pixels. */
  size?: number;
  /** Seconds the near layer takes to fall through the box once. */
  speed?: number;
  style?: CSSProperties;
}) {
  const layer = (n: number, r: number, secs: number, seed: number, opacity: number): CSSProperties => ({
    position: "absolute", left: 0, right: 0, top: "-100%", height: "200%",
    backgroundImage: dots(n, r, seed), backgroundSize: "100% 50%", backgroundRepeat: "repeat",
    animation: `mpXmasFall ${secs}s linear infinite`, opacity, willChange: "transform",
  });
  return (
    <div aria-hidden="true" style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none", ...style }}>
      <XmasFallStyle />
      <div className="mp-xmas-fall" style={layer(Math.round(amount * 1.4), Math.max(1, size * 0.6), speed * 1.6, 7, 0.7)} />
      <div className="mp-xmas-fall" style={layer(amount, size, speed, 3, 1)} />
    </div>
  );
}

/** The red hat, 60 by 48 in its own drawing. */
export function KlassiekHat({ width = 60, style }: { width?: number; style?: CSSProperties }) {
  return (
    <svg aria-hidden="true" width={width} height={width * 0.8} viewBox="0 0 60 48" style={{ display: "block", overflow: "visible", ...style }}>
      <path d="M16 38 C 18 24, 26 12, 38 10 C 46 9, 51 14, 50 21 C 46 18, 41 19, 39 23 C 37 27, 38 33, 40 38 Z" fill="#c8202d" />
      <path d="M38 10 C 46 9, 51 14, 50 21 C 46 18, 41 19, 39 23 C 37 27, 38 33, 40 38 L 33 38 C 32 28, 33 17, 38 10 Z" fill="#a3141f" />
      <path d="M22 24 C 25 18, 29 14, 34 12" stroke="#ffffff" strokeOpacity=".3" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      <circle cx="50" cy="22" r="5.5" fill="#ffffff" stroke="#d6d6d6" strokeWidth=".9" />
      <rect x="12" y="35" width="36" height="11" rx="5.5" fill="#ffffff" stroke="#d6d6d6" strokeWidth=".9" />
      <path d="M17 40.5h1M22 39h1M27 41.5h1M32 39.5h1M37 41h1M42 39.5h1" stroke="#cfcfcf" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

/** The hat as it sits on the header card's top right corner, tipped over
 *  and swaying a little. Placed by the parent: this is the box it turns in. */
export function CardHat({ width = 58, style }: { width?: number; style?: CSSProperties }) {
  return (
    <span aria-hidden="true" className="mp-xmas-sway" style={{
      position: "absolute", width, height: width * 0.8, pointerEvents: "none",
      transformOrigin: "50% 92%", transform: "rotate(28deg)", animation: "mpXmasSway 4.6s ease-in-out infinite",
      filter: "drop-shadow(0 3px 3px rgba(0,0,0,0.35))", ...style,
    }}>
      <XmasFallStyle />
      <KlassiekHat width={width} />
    </span>
  );
}

/** The wavy cap of snow along the header card's top edge, as wide as the box. */
export function SnowCap({ style }: { style?: CSSProperties }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 358 24" preserveAspectRatio="none" style={{ display: "block", overflow: "visible", pointerEvents: "none", ...style }}>
      <path d="M6 14C6 7 12 4 20 5C38 2 58 7 72 4C90 1 106 6 124 4C144 2 158 7 178 4C198 1 216 6 234 4C254 2 270 7 288 4C308 2 324 6 338 5C346 4 352 9 352 14C352 16 348 16 346 15C342 20 336 20 332 16C320 18 306 17 292 16C284 22 276 21 272 16C254 18 234 16 216 17C208 23 198 22 196 16C172 18 148 16 126 17C120 21 112 21 110 16C90 18 68 16 50 17C44 20 38 20 36 16C26 17 14 17 6 14Z" fill="#f6f1e7" />
      <path d="M28 8C60 4 120 8 170 6C220 4 290 8 330 7" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" fill="none" opacity=".8" />
    </svg>
  );
}

/** A wrapped present, 120 by 120 in its own drawing. `open` lifts the lid. */
export function GiftArt({ size, body, ribbon, line, open = false }: { size: number; body: string; ribbon: string; line?: string; open?: boolean }) {
  const sw = line ? 5 : 0;
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 120 120" style={{ display: "block", overflow: "visible" }}>
      <rect x="16" y="52" width="88" height="58" rx="7" fill={body} stroke={line} strokeWidth={sw} />
      <rect x="54" y="52" width="12" height="58" fill={ribbon} />
      <g style={{ transformBox: "fill-box", transformOrigin: "20% 100%", transform: open ? "translate(-8px,-16px) rotate(-22deg)" : "none", transition: "transform 0.6s cubic-bezier(0.34,1.56,0.64,1)" }}>
        <rect x="10" y="34" width="100" height="22" rx="6" fill={body} stroke={line} strokeWidth={sw} />
        <rect x="54" y="34" width="12" height="22" fill={ribbon} />
        <path d="M60 34c-10-18-30-18-25-5 4 7 15 5 25 5zm0 0c10-18 30-18 25-5-4 7-15 5-25 5z" fill={ribbon} />
      </g>
    </svg>
  );
}
