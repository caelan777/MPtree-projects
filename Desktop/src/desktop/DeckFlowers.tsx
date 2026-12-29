import type { CSSProperties } from "react";
import { cardFlowers, groundFlowers, type Tone } from "../flowers";
import { lanternBackdrop } from "../lanternFigure";
import { SpinningDisc } from "../components/SpinningDisc";
import type { Flowers, VinylSkin } from "../look";
import type { T } from "../themes";

// ─── FLOWERS IN THE WIDE WINDOW ──────────────────────────────────────────────
// On the phone Aviela's flowers are drawn on the header card. The wide window
// has no such card, so there they grow in from the edges of the window itself:
// the same pictures, larger. Behind everything else, and paint only.

// The bunches start under the menu, clear of the window's own buttons.

type Spot = { w: number; h: number; repeat: string; at: string; under?: number };
const SPOTS: Partial<Record<Flowers, Spot>> = {
  sprig:    { w: 286, h: 185, repeat: "no-repeat", at: "right top", under: 54 },
  lines:    { w: 286, h: 185, repeat: "no-repeat", at: "right top", under: 54 },
  corners:  { w: 188, h: 125, repeat: "no-repeat", at: "right top", under: 54 },
  garland:  { w: 116, h: 40, repeat: "repeat-x", at: "left 8px bottom" },
  daisies:  { w: 68, h: 38, repeat: "repeat-x", at: "left 4px bottom" },
  vine:     { w: 115, h: 24, repeat: "repeat-x", at: "left top" },
  confetti: { w: 420, h: 269, repeat: "repeat", at: "left top" },
};
/** The ones that stand where words can be: fainter behind a page full of them. */
const LOOSE: Partial<Record<Flowers, [number, number]>> = { sprig: [1, 0.3], lines: [1, 0.22], corners: [1, 0.3], confetti: [0.62, 0.3] };

/** The layers a kind of flowers puts on the window; `k` for a small picture of it. */
export function deckFlowers(kind: Flowers, tone: Tone, k = 1): CSSProperties[] {
  if (kind === "bloom") return [{ ...groundFlowers("bloom"), backgroundSize: `${620 * k}px ${620 * k}px`, backgroundPosition: `right ${-210 * k}px bottom ${-120 * k}px` }];
  if (kind === "meadow") return [{ ...groundFlowers("meadow"), backgroundSize: `${144 * k}px ${122 * k}px` }];
  const s = SPOTS[kind], art = s && cardFlowers(kind, tone)?.backgroundImage;
  if (!s || !art) return [];
  const one: CSSProperties = { backgroundImage: art, backgroundSize: `${s.w * k}px ${s.h * k}px`, backgroundRepeat: s.repeat, backgroundPosition: s.under ? `${s.at} ${Math.round(s.under * k)}px` : s.at };
  // The second bunch of "corners" stands in the corner below the first.
  return kind === "corners" ? [one, { ...one, transform: "scaleY(-1)", opacity: 0.55 }] : [one];
}

/** The flowers behind the wide window: every kind that is on, one over the other. */
export function DeckFlowers({ kinds, tone, k, fixed = true, faint = false }: { kinds: readonly Flowers[]; tone: Tone; k?: number; fixed?: boolean; faint?: boolean }) {
  return kinds.flatMap(kind => deckFlowers(kind, tone, k).map((layer, i) => ({ key: kind + i, layer, all: LOOSE[kind]?.[faint ? 1 : 0] ?? 1 }))).map(({ key, layer, all }) => (
    <div key={key} aria-hidden="true" style={{ position: fixed ? "fixed" : "absolute", inset: 0, zIndex: -1, pointerEvents: "none", transition: "opacity .4s ease", ...layer, opacity: all * Number(layer.opacity ?? 1) }} />
  ));
}

/** Lantern's figure in the wide window: at the right, where a line of the list
 *  has little to say, and only faint behind a page with text all over it. */
export function DeckLight({ dark, strength = 1, faint }: { dark: boolean; strength?: number; faint: boolean }) {
  return (
    <div aria-hidden="true" style={{
      position: "fixed", zIndex: -1, pointerEvents: "none", right: "-2.5vw", top: 44, width: "min(42vw, 70vh, 640px)", aspectRatio: "900 / 840",
      ...lanternBackdrop(dark), backgroundPosition: "center top", backgroundSize: "100% auto", opacity: strength * (faint ? dark ? 0.42 : 0.36 : 1), transition: "opacity .6s ease",
    }} />
  );
}

/** The wide window drawn small in a palette: the record half in from the left,
 *  the song beside it, and what a style puts behind them. For Personalise. */
export function MiniDeck({ p, vinyl, flowers = [], tone = "white", lantern, height = 92, width = "100%", children }: {
  p: T; vinyl: VinylSkin; flowers?: readonly Flowers[]; tone?: Tone; lantern?: "dark" | "light"; height?: number; width?: number | string; children?: React.ReactNode;
}) {
  const d = Math.round(height * 1.34);
  const bar = (w: string, h: number, color: string, top: number): CSSProperties => ({ position: "absolute", left: d * 0.5 + height * 0.2, width: `calc((100% - ${d * 0.5 + height * 0.3}px) * ${w})`, top: `${top}%`, height: h, borderRadius: 1, background: color });
  return (
    <span aria-hidden="true" style={{ display: "block", position: "relative", width, height, borderRadius: 4, overflow: "hidden", backgroundColor: p.bg, isolation: "isolate", boxShadow: `inset 0 0 0 1px ${p.border}` }}>
      {lantern && <span style={{ position: "absolute", inset: 0, zIndex: -1, ...lanternBackdrop(lantern === "dark"), backgroundPosition: "104% 20%", backgroundSize: "auto 92%" }} />}
      <DeckFlowers kinds={flowers} tone={tone} k={height / 330} fixed={false} />
      <span style={{ position: "absolute", left: -d * 0.42, top: (height - d) / 2, width: d, height: d }}><SpinningDisc size={d} skin={vinyl} /></span>
      <span style={bar("0.8", Math.max(5, height * 0.085), p.text, 34)} />
      <span style={bar("0.46", Math.max(3, height * 0.045), p.muted, 52)} />
      <span style={bar("0.62", Math.max(3, height * 0.045), p.muted, 64)} />
      {children}
    </span>
  );
}
