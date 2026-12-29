import { useLayoutEffect, useRef } from "react";
import { BigRecord, recordLook } from "./BigRecord";
import { Tonearm } from "./Tonearm";
import { still } from "./spin";
import { grooveOf, type Deck } from "./deck";
import type { VinylSkin } from "../look";

// ─── THE RECORD AND THE ARM ──────────────────────────────────────────────────
// One record for every page. Going from one to another it is not another
// picture that comes up, it is the same record that rolls to its new place,
// while the arm is off it for a moment.

const MOVE_MS = 620;

/** What has been played of the song, seen on the record: from its edge to the
 *  groove the needle is on, a shade deeper, with that groove drawn. */
function Played({ d, at, dark }: { d: Deck; at: number; dark: boolean }) {
  const g = grooveOf(d, at), n = (v: number) => v.toFixed(1);
  return (
    <svg width={2 * d.R} height={2 * d.R} fill="none" style={{ position: "absolute", left: 0, top: 0, display: "block", pointerEvents: "none" }}>
      <circle cx={d.R} cy={d.R} r={n((d.R + g) / 2)} stroke={dark ? "rgba(255,255,255,.09)" : "rgba(0,0,0,.17)"} strokeWidth={n(d.R - g)} />
      <circle cx={d.R} cy={d.R} r={n(g)} stroke={dark ? "rgba(255,255,255,.6)" : "rgba(0,0,0,.85)"} strokeWidth={Math.max(1.2, 1.7 * d.k)} />
    </svg>
  );
}

export function DeckStage({ d, full, away, skin, photo, disc, on, speed, ground, at, held, hideRecord = false, still: noMove = false }: {
  d: Deck;
  /** The whole deck is in view: the arm has its base and its weight. */
  full: boolean;
  /** Not on this page: rolled out of the window. */
  away: boolean;
  skin: VinylSkin; photo?: string; disc: boolean;
  on: boolean; speed: number; ground: "dark" | "light";
  /** How far the song is, from 0 to 1, or null with nothing playing. */
  at: number | null; held: boolean;
  /** The lyrics stand in the record's place (Playing). */
  hideRecord?: boolean;
  /** The window itself is being resized: follow it at once. */
  still?: boolean;
}) {
  const record = useRef<HTMLDivElement | null>(null);
  const arm = useRef<HTMLDivElement | null>(null);
  const was = useRef({ d, full, away });

  useLayoutEffect(() => {
    const from = was.current, el = record.current;
    was.current = { d, full, away };
    if (!el || from.d === d) return;
    // Another size of the window, not another page: then it is just there.
    const resized = from.d.W !== d.W || from.d.H !== d.H;
    if (resized || noMove || still() || typeof el.animate !== "function") return;
    const x = from.d.cx - d.cx, y = from.d.cy - d.cy;
    const s = from.d.R / d.R;
    el.animate([{ transform: `translate(${x}px, ${y}px) scale(${s})` }, { transform: "none" }], { duration: MOVE_MS, easing: "cubic-bezier(.3,.02,.12,1)" });
    arm.current?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.72 }, { opacity: 1 }], { duration: MOVE_MS + 160, easing: "ease-out" });
  }, [d, full, away, noMove]);

  return (
    <div aria-hidden="true" style={{
      position: "absolute", inset: 0, zIndex: 1, overflow: "hidden", pointerEvents: "none",
      // Rolled away, it is not drawn at all once it is out of the window.
      visibility: away ? "hidden" : "inherit", transition: away ? `visibility 0s ${MOVE_MS}ms` : "none",
    }}>
      <div ref={record} data-tour="d-record" style={{ position: "absolute", left: d.cx - d.R, top: d.cy - d.R, width: 2 * d.R, height: 2 * d.R, opacity: hideRecord ? 0 : 1, transform: hideRecord ? "translateX(-12%) rotate(-24deg)" : "none", transition: "opacity .3s ease, transform .5s cubic-bezier(.3,.02,.12,1)" }}>
        <BigRecord R={d.R} skin={skin} photo={photo} disc={disc} on={on && !hideRecord && !away} speed={speed} ground={ground} />
        {at !== null && <Played d={d} at={at} dark={(disc && !!photo) || recordLook(skin).dark} />}
      </div>
      <div ref={arm} style={{ position: "absolute", inset: 0, opacity: hideRecord ? 0 : 1, transition: "opacity .3s ease" }}>
        <Tonearm d={d} base={full} held={held} r={at === null ? d.rest : grooveOf(d, at)} />
      </div>
    </div>
  );
}
