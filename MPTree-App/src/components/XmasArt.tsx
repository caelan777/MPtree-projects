import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { XMAS, HAT_W, HAT_H, hatSrc } from "../xmas";
import { MARK_PATH } from "./Logo";

// ─── CHRISTMAS, DRAWN ────────────────────────────────────────────────────────
// The small pictures Christmas (xmas.ts) is made of: falling snow, the red hat
// ("Klassiek" from the "Songs page in winter" canvas), the app icon and the
// present. Apart
// from the present and its unwrapping (Xmas.tsx), so the record, the mark and
// the start screen can use them without pulling in the rest.

const FALL_STYLE = `
  body:has([data-mp-disc="1"]) [data-mp-snow][data-mp-bg] { visibility: hidden; }
  @keyframes mpSnowIn { from { opacity: 0; } to { opacity: 1; } }
  @keyframes mpXmasFall { from { transform: translate3d(0,0,0); } to { transform: translate3d(0,var(--mp-fall, 50%),0); } }
  @keyframes mpHatDrop { from { opacity: 0; transform: translateY(-70%) rotate(-40deg); } 45% { opacity: 1; } to { opacity: 1; transform: rotate(-12deg); } }
  @media (prefers-reduced-motion: reduce) { .mp-xmas-fall, .mp-hat-drop { animation: none !important; } }
`;
// Once in the page's head, however much snow is falling (SpinningDisc's style
// says why).
export const XmasFallStyle = () => <style href="mp-xmas-fall" precedence="mp">{FALL_STYLE}</style>;

const rnd = (i: number, k: number, seed: number) => { const x = Math.sin(i * 12.9898 + k * 78.233 + seed) * 43758.5453; return x - Math.floor(x); };

/** One layer of snow as a small picture, drawn once: `n` flakes of radius
 *  `r` on a `tile` square. Grey flakes on a light ground. */
const tiles = new Map<string, string | null>();
function snowTile(tile: number, n: number, r: number, seed: number, dark: boolean): string | null {
  const key = `${tile}|${n}|${r}|${seed}|${dark}`;
  if (tiles.has(key)) return tiles.get(key)!;
  let url: string | null = null;
  try {
    const k = Math.min(2, window.devicePixelRatio || 1);
    const c = document.createElement("canvas");
    c.width = c.height = Math.ceil(tile * k);
    const g = c.getContext("2d");
    if (g) {
      g.scale(k, k);
      for (let i = 0; i < n; i++) {
        const x = rnd(i, 1, seed) * tile, y = rnd(i, 2, seed) * tile, a = 0.55 + rnd(i, 3, seed) * 0.45;
        g.fillStyle = dark ? `rgba(120,120,120,${a.toFixed(2)})` : `rgba(255,255,255,${a.toFixed(2)})`;
        // Also across the edges, so the tile repeats without a seam.
        for (const dx of [-tile, 0, tile]) for (const dy of [-tile, 0, tile]) {
          if (x + dx < -r || x + dx > tile + r || y + dy < -r || y + dy > tile + r) continue;
          g.beginPath(); g.arc(x + dx, y + dy, r, 0, Math.PI * 2); g.fill();
        }
      }
      url = c.toDataURL("image/png");
    }
  } catch { url = null; }
  tiles.set(key, url);
  return url;
}

/**
 * Snow falling over whatever it lies on (position: relative or absolute).
 * Two layers, each one small picture of flakes repeated, one tile taller than
 * the box and sliding down by one tile: a transform on a layer the compositor
 * already has. Redone 3 Dec for the lag Caelan saw: before, each layer was
 * twice the box, painted from seventy gradients, with a filter on top.
 */
export function SnowFall({ amount = 12, size = 2, speed = 9, style, dark = false, freeze = false, fade = 1, background = false }: {
  /** Flakes in the near layer; the far one has a little more, smaller. */
  amount?: number;
  /** Radius of a near flake, in pixels. */
  size?: number;
  /** Seconds the near layer takes to fall through the box once. */
  speed?: number;
  style?: CSSProperties;
  /** On a white ground white snow is not seen: grey flakes then. */
  dark?: boolean;
  /** Keep the first size: a full-screen layer must not redraw its tiles when
   *  the keyboard or a bar changes the height (1.7.19). */
  freeze?: boolean;
  /** Opacity of the flakes, put on each layer and not on the box, so the box
   *  stays a plain layer for the compositor. */
  fade?: number;
  /** The snow behind the whole app: hidden while the big player is open. */
  background?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  // Tiles are drawn a moment after mounting and shown later still, fading in,
  // so opening a screen with snow on it never waits on the canvas (1.7.19).
  const [drawn, setDrawn] = useState(false);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const a = setTimeout(() => setDrawn(true), 160), b = setTimeout(() => setShown(true), 520);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const m = () => {
      const w = el.offsetWidth, h = el.offsetHeight;
      if (w && h) setDims(p => freeze ? p ?? { w, h } : p && Math.abs(p.w - w) <= 6 && Math.abs(p.h - h) <= 6 ? p : { w, h });
    };
    m();
    const ro = new ResizeObserver(m);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const layer = (n: number, r: number, secs: number, seed: number, opacity: number): CSSProperties | null => {
    if (!dims || !drawn) return null;
    const tile = Math.round(Math.min(200, Math.max(dims.w, dims.h)));
    const per = Math.max(2, Math.round(n * tile * tile / (dims.w * dims.h)));
    const img = snowTile(tile, per, r, seed, dark);
    if (!img || !shown) return null;
    return {
      position: "absolute", left: 0, right: 0, top: -tile, height: `calc(100% + ${tile}px)`,
      backgroundImage: `url(${img})`, backgroundSize: `${tile}px ${tile}px`, backgroundRepeat: "repeat",
      ["--mp-fall" as string]: `${tile}px`,
      animation: `mpXmasFall ${(secs * tile / dims.h).toFixed(2)}s linear infinite`, opacity: opacity * fade, willChange: "transform", backfaceVisibility: "hidden",
    };
  };
  const far = layer(Math.round(amount * 1.4), Math.max(1, size * 0.6), speed * 1.6, 7, 0.7);
  const near = layer(amount, size, speed, 3, 1);
  return (
    <div ref={box} aria-hidden="true" data-mp-snow="1" data-mp-bg={background ? "1" : undefined}
      style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none", ...style }}>
      <XmasFallStyle />
      {(far || near) && (
        <div style={{ position: "absolute", inset: 0, animation: "mpSnowIn 0.6s ease-out both" }}>
          {far && <div className="mp-xmas-fall" style={far} />}
          {near && <div className="mp-xmas-fall" style={near} />}
        </div>
      )}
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
      {drop && <XmasFallStyle />}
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

/**
 * The Christmas app icon: only the label of the green record, red with the
 * mark in gold and a thin gold ring (Caelan, 3 Dec). A limited edition, with
 * Pro (xmas.ts). Branding/build-alt-icons.mjs draws the same for Android:
 * change one, change the other.
 */
export function XmasIcon({ size, style }: { size: number; style?: CSSProperties }) {
  const markW = 40, off = (108 - markW) / 2;
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 108 108" style={{ display: "block", borderRadius: "26%", ...style }}>
      <rect width="108" height="108" fill="#a01d2b" />
      <circle cx="54" cy="54" r="32" fill="none" stroke="#d9b25f" strokeWidth="0.8" />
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

type Box = { x: number; y: number; w: number; h: number };

/**
 * The hat on the header card's mark, bigger than the mark's own box and laid
 * over the card rather than in it, so it sticks out above the card's edge
 * (Caelan, 3 Dec), which clips what is inside it. A sibling of the card: it
 * finds the two marks (`[data-hat-full]`, `[data-hat-mini]`) and sits on the
 * one that shows, crossfading with them as the card folds.
 */
export function HeaderHat({ cardRef, collapsed, hidden, animate, size = 1.2 }: {
  cardRef: RefObject<HTMLElement | null>;
  collapsed: boolean;
  /** Picking songs: the card is hidden, and so is the hat. */
  hidden: boolean;
  animate: boolean;
  size?: number;
}) {
  const [boxes, setBoxes] = useState<{ full: Box | null; mini: Box | null }>({ full: null, mini: null });
  // The round button's hat shows only once the fold is done and it was
  // measured there: shown at once, it sat under the button first and then
  // jumped onto it (Caelan, 6 Dec).
  const [miniAt, setMiniAt] = useState<boolean | null>(null);
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const measure = () => {
      const home = card.offsetParent as HTMLElement | null;
      if (!home) return;
      const h = home.getBoundingClientRect();
      const of = (sel: string): Box | null => {
        const el = card.querySelector<HTMLElement>(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return r.width ? { x: r.left - h.left, y: r.top - h.top, w: r.width, h: r.height } : null;
      };
      const next = { full: of("[data-hat-full]"), mini: of("[data-hat-mini]") };
      setBoxes(prev => JSON.stringify(prev) === JSON.stringify(next) ? prev : next);
    };
    measure();
    const full = card.querySelector("[data-card-full]");
    const ro = new ResizeObserver(measure);
    if (full) ro.observe(full);
    window.addEventListener("resize", measure);
    // The card folds with a transition: measured mid-fold the small mark is
    // not where it ends up, and the hat sat beside the round button (Caelan,
    // 6 Dec). Measured again once the fold is done.
    const settle = [setTimeout(measure, 120), setTimeout(() => { measure(); setMiniAt(collapsed); }, 450), setTimeout(measure, 900)];
    card.addEventListener("transitionend", measure);
    return () => { ro.disconnect(); window.removeEventListener("resize", measure); card.removeEventListener("transitionend", measure); settle.forEach(clearTimeout); };
  }, [cardRef, collapsed]);
  const one = (b: Box | null, on: boolean) => b && (
    <span aria-hidden="true" style={{
      position: "absolute", left: b.x, top: b.y, width: b.w, height: b.h, zIndex: 61, pointerEvents: "none",
      opacity: on && !hidden ? 1 : 0, transition: animate ? "opacity 0.15s ease" : "none",
    }}>
      <ChristmasHat size={size} />
    </span>
  );
  return <>{one(boxes.full, !collapsed)}{one(boxes.mini, collapsed && miniAt === true)}</>;
}
