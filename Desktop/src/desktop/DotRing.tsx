import { memo, type Ref } from "react";
import type { Deck } from "./deck";

// The ring of dots round the record, one every degree and a half, as on the
// edge of a turntable's platter. Two circles drawn with a dotted line: all the
// dots, and over them the few that are lit, which are moved by turning them.

const DOTS = 240;
export const DOT_STEP = 360 / DOTS;

export const DotRing = memo(function DotRing({ d, dim, lit, count, litRef, from, shown = true }: {
  d: Deck;
  /** The colour of a dot, and of a lit one. */
  dim: string; lit: string;
  /** How many are lit, from the right-hand side round clockwise. */
  count: number;
  /** Turned by whoever knows where they are, or once and for all to `from`. */
  litRef?: Ref<SVGSVGElement>; from?: number;
  shown?: boolean;
}) {
  const r = d.ring, w = Math.max(2.6, 3.4 * Math.min(1.15, d.R / 430));
  const size = 2 * (r + 6);
  const box: React.CSSProperties = { position: "absolute", left: d.cx - r - 6, top: d.cy - r - 6, width: size, height: size, pointerEvents: "none" };
  const n = Math.max(0, Math.min(DOTS, Math.round(count)));
  return (
    <>
      <svg aria-hidden="true" viewBox={`0 0 ${size} ${size}`} fill="none" strokeLinecap="round" style={box}>
        <circle cx={r + 6} cy={r + 6} r={r} pathLength={DOTS} strokeDasharray="0 1" stroke={dim} strokeWidth={w} />
      </svg>
      <svg ref={litRef} aria-hidden="true" viewBox={`0 0 ${size} ${size}`} fill="none" strokeLinecap="round" style={{ ...box, willChange: "transform", ...(from === undefined ? null : { transform: `rotate(${from}deg)` }), opacity: shown && n > 0 ? 1 : 0, transition: "opacity .25s ease" }}>
        {n > 0 && <circle cx={r + 6} cy={r + 6} r={r} pathLength={DOTS} stroke={lit} strokeWidth={w * 1.28}
          strokeDasharray={n >= DOTS ? "0 1" : `${"0 1 ".repeat(n - 1)}0 ${DOTS - n + 1}`} />}
      </svg>
    </>
  );
});
