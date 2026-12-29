import { memo, useEffect, useRef, useState } from "react";
import { armAngle, headLength, type Deck } from "./deck";
import { still } from "./spin";

// ─── THE ARM ─────────────────────────────────────────────────────────────────
// How far the song is, as a turntable shows it: the needle goes from the edge
// of the record to its middle. Drawn once, pointing right from the point it
// turns round, and then only turned.

/** The lines of it. `base` is the whole arm with its weight, for the page where
 *  the deck is in full view; without it only the tube comes into the window. */
const Drawing = memo(function Drawing({ d, base, shadow }: { d: Deck; base: boolean; shadow: boolean }) {
  const { L, k, cant } = d;
  const h = headLength(d);
  const black = shadow ? "#000" : "#0c0c0c";
  const edge = shadow || !base ? "none" : "#8c8c8c";
  const n = (v: number) => +v.toFixed(2);
  return (
    <svg width="1" height="1" style={{ position: "absolute", left: 0, top: 0, overflow: "visible", display: "block" }} aria-hidden="true">
      {base && (
        <g fill={black} stroke={edge} strokeWidth={1.5 * k}>
          <rect x={n(-126 * k)} y={n(-23 * k)} width={n(52 * k)} height={n(46 * k)} rx={4 * k} />
          {!shadow && [-112, -98, -86].map(x => <line key={x} x1={x * k} y1={-22 * k} x2={x * k} y2={22 * k} stroke="#5a5a5a" strokeWidth={k} />)}
        </g>
      )}
      <rect x={base ? n(-74 * k) : 0} y={n(-5 * k)} width={n(L - h + (base ? 78 : 6) * k)} height={n(10 * k)} fill={black} stroke={edge} strokeWidth={1.3 * k} />
      {!shadow && <line x1={base ? 30 * k : 0} y1={-1.5 * k} x2={n(L - h - 6 * k)} y2={-1.5 * k} stroke={base ? "#e8e8e8" : "#9a9a9a"} strokeWidth={1.3 * k} />}
      <g transform={`translate(${n(L - h)} 0) rotate(${cant})`}>
        <rect x="0" y={n(-14 * k)} width={n(h)} height={n(28 * k)} rx={3 * k} fill={black} stroke={edge} strokeWidth={1.3 * k} />
        {!shadow && <>
          <rect x={n(h * 0.2)} y={n(-7.5 * k)} width={n(h * 0.52)} height={n(15 * k)} fill="none" stroke="#7d7d7d" strokeWidth={k} />
          <line x1={n(h)} y1={n(-10 * k)} x2={n(h)} y2={n(10 * k)} stroke="#fff" strokeWidth={2.6 * k} />
          {base && <path d={`M${n(52 * k)} ${n(14 * k)}l${n(10 * k)} ${n(15 * k)}`} stroke="#8c8c8c" strokeWidth={2.4 * k} fill="none" />}
        </>}
      </g>
    </svg>
  );
});

/** `r` is the groove the needle is on. While it is `held` it follows the hand
 *  at once; a jump swings, and playing goes on evenly. */
export function Tonearm({ d, r, base, held }: { d: Deck; r: number; base: boolean; held: boolean }) {
  const a = armAngle(d, r);
  const last = useRef({ a, d });
  const [swing, setSwing] = useState(false);
  // Turned so far in one go that it is not the song playing on: another song,
  // or another moment in it.
  const far = Math.abs(a - last.current.a) > 0.7 && last.current.d === d;
  useEffect(() => {
    last.current = { a, d };
    if (!far || held) return;
    setSwing(true);
    const id = setTimeout(() => setSwing(false), 720);
    return () => clearTimeout(id);
  }, [a, d, far, held]);
  const up = held || far || swing;
  const how = held || still() ? "none" : up ? "transform .7s cubic-bezier(.45,.05,.25,1)" : "transform .55s linear";
  const lift = up ? 1.9 : 1;
  const put: React.CSSProperties = { position: "absolute", left: 0, top: 0, width: 0, height: 0, willChange: "transform", transition: how };
  return (
    <div aria-hidden="true" style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, transform: `translate(${d.px}px, ${d.py}px)`, pointerEvents: "none" }}>
      {/* Lifted, it stands further from the record, and so does its shadow. */}
      <div style={{ position: "absolute", left: 0, top: 0, opacity: up ? 0.2 : 0.3, transform: `translate(${(9 * d.k * lift).toFixed(1)}px, ${(14 * d.k * lift).toFixed(1)}px)`, transition: still() ? "none" : "transform .3s ease, opacity .3s ease" }}>
        <div data-arm="" style={{ ...put, transform: `rotate(${a}deg)` }}><Drawing d={d} base={base} shadow /></div>
      </div>
      <div data-arm="" style={{ ...put, transform: `rotate(${a}deg)` }}><Drawing d={d} base={base} shadow={false} /></div>
      {base && (
        <svg width="1" height="1" style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
          <circle r={27 * d.k} fill="#0c0c0c" stroke="#8c8c8c" strokeWidth={1.5 * d.k} /><circle r={9 * d.k} fill="#fff" />
        </svg>
      )}
    </div>
  );
}
