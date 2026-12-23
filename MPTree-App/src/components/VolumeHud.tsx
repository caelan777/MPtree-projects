import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { T } from "../themes";
import { System } from "../plugins";
import { t } from "../i18n";

/**
 * MPTree's own volume, 0 to 300% (Caelan, 16 and 17 Dec). It comes only when
 * a volume key is pressed, instead of Android's panel (MainActivity,
 * Loudness.java), and goes again a moment after the last press.
 *
 * On the page itself, not in the app: the edit cards are put there too, and
 * lay over it (Caelan, 22 Dec). One fixed place on every page: a small floating card at the top, in the
 * middle, under the status bar. In it a thick track for 0 to 100 (the phone's
 * own volume), then three short steps for MPTree's boost: 150, 200 and 300,
 * nothing in between. The number sits beside the track, never on the fill,
 * so it reads on every theme. While it is there it can be dragged or tapped.
 */
const SHOWN_MS = 1800;
const BOOSTS = [150, 200, 300] as const;

export function VolumeHud({ T }: { T: T }) {
  const [pct, setPct] = useState(100);
  const [shown, setShown] = useState(false);
  const [held, setHeld] = useState(false);
  const hideAt = useRef(0);
  const dragging = useRef(false);
  const track = useRef<HTMLDivElement>(null);
  const steps = useRef<HTMLDivElement>(null);
  const sent = useRef(0);

  const keepUp = () => {
    window.clearTimeout(hideAt.current);
    hideAt.current = window.setTimeout(() => { if (!dragging.current) setShown(false); }, SHOWN_MS);
  };

  useEffect(() => {
    let off: { remove(): void } | null = null;
    let gone = false;
    System.addListener("volume", e => { setPct(e.percent); setShown(true); keepUp(); })
      .then(h => { if (gone) h.remove(); else off = h; })
      .catch(() => {});
    return () => { gone = true; off?.remove(); window.clearTimeout(hideAt.current); };
  }, []);

  /** On the track: 0 to 100. Past its end: the nearest boost step. */
  const at = (clientX: number) => {
    const r = track.current?.getBoundingClientRect();
    if (!r) return pct;
    if (clientX <= r.right + 6) return Math.round(Math.max(0, Math.min(1, (clientX - r.left) / r.width)) * 100);
    const kids = [...(steps.current?.children ?? [])] as HTMLElement[];
    let best = 100, d = Math.abs(clientX - r.right);
    kids.forEach((k, i) => {
      const b = k.getBoundingClientRect(), dd = Math.abs(clientX - (b.left + b.width / 2));
      if (dd < d) { d = dd; best = BOOSTS[i]; }
    });
    return best;
  };
  const drag = (clientX: number, last = false) => {
    const p = at(clientX);
    setPct(p);
    const now = performance.now();
    // Not on every move: Android is asked at most every 60 ms, and once more at the end.
    if (last || now - sent.current > 60) {
      sent.current = now;
      System.setVolume({ percent: p }).then(r => { if (!dragging.current) setPct(r.percent); }).catch(() => {});
    }
  };

  const base = Math.min(pct, 100);
  const anim = held ? "none" : "width .14s ease, background-color .14s ease";
  return createPortal(
    <div
      aria-hidden={!shown}
      style={{
        position: "fixed", zIndex: 10000, left: "50%", top: "calc(var(--safe-area-inset-top, env(safe-area-inset-top, 0px)) + 8px)",
        width: "min(340px, calc(100vw - 32px))",
        transform: shown ? "translate(-50%, 0)" : "translate(-50%, calc(-100% - 24px))",
        opacity: shown ? 1 : 0,
        transition: shown ? "transform .34s cubic-bezier(.2,.9,.25,1.12), opacity .16s ease" : "transform .26s cubic-bezier(.4,0,1,1), opacity .26s ease",
        pointerEvents: shown ? "auto" : "none",
      }}
    >
      <div
        role="slider"
        aria-label={t("Volume")}
        aria-valuemin={0} aria-valuemax={300} aria-valuenow={pct}
        onPointerDown={e => { dragging.current = true; setHeld(true); e.currentTarget.setPointerCapture(e.pointerId); window.clearTimeout(hideAt.current); drag(e.clientX); }}
        onPointerMove={e => { if (dragging.current) drag(e.clientX); }}
        onPointerUp={e => { dragging.current = false; setHeld(false); drag(e.clientX, true); keepUp(); }}
        onPointerCancel={() => { dragging.current = false; setHeld(false); keepUp(); }}
        style={{
          display: "flex", alignItems: "center", gap: 12, height: 56, padding: "0 16px 0 14px", boxSizing: "border-box",
          borderRadius: 28, background: T.sheetBg, border: `1px solid ${T.border}`,
          boxShadow: "0 12px 32px rgba(0,0,0,0.22), 0 2px 6px rgba(0,0,0,0.12)", touchAction: "none", cursor: "pointer",
        }}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={T.text} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
          <path d="M11 5L6 9H3v6h3l5 4z" fill={T.text} />
          {pct === 0 ? <path d="M16 9l5 6M21 9l-5 6" /> : <>
            <path d="M15.5 8.5a5 5 0 0 1 0 7" />
            {pct > 50 && <path d="M18.5 5.5a9 9 0 0 1 0 13" />}
          </>}
        </svg>
        {/* 0 to 100: the phone's own volume. */}
        <div ref={track} style={{ position: "relative", flex: 1, height: 10, borderRadius: 5, background: T.dim, overflow: "hidden" }}>
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${base}%`, borderRadius: 5, background: T.accent, transition: anim }} />
        </div>
        {/* Past 100: three steps, each lit once reached. */}
        <div ref={steps} style={{ display: "flex", gap: 4, flexShrink: 0 }}>
          {BOOSTS.map(b => (
            <div key={b} style={{ width: 14, height: 10 + (b === 150 ? 0 : b === 200 ? 4 : 8), alignSelf: "center", borderRadius: 4, background: pct >= b ? T.accent : T.dim, transition: anim }} />
          ))}
        </div>
        <span style={{ width: 46, flexShrink: 0, textAlign: "right", fontSize: 15, fontWeight: 800, fontVariantNumeric: "tabular-nums", color: T.text }}>{pct}%</span>
      </div>
    </div>,
    document.body,
  );
}
