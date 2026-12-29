import { useEffect, useMemo, useRef, useState } from "react";
import { isDarkPalette, type T } from "../themes";
import type { VinylSkin } from "../look";
import { Logo } from "../components/Logo";
import { t } from "../i18n";
import { recordLook } from "./BigRecord";
import { DotRing, DOT_STEP } from "./DotRing";
import { BIG, TOP_H, clamp, rowHeight, sideAt, sidePad, songsDeck } from "./deck";
import { fitTitle } from "./fit";
import { useWindowSize } from "./size";

// ─── THE FIRST SECOND ────────────────────────────────────────────────────────
// What the wide window opens with, while the library is read: the label of the
// record, lying where the record will lie, and the ring of dots round it that
// fills as the scan goes on. Then this fades and the record is under it, with
// the label in the same place. The phone layout has its own (LoadingScreen).

const FADE_MS = 600;
/** Its own name goes first, or it would stand in the name of the song. */
const WORD_MS = 160;

/** A number that runs to where it should be instead of jumping there. */
function useToward(target: number, ms = 480): number {
  const [now, setNow] = useState(0);
  const at = useRef(0);
  useEffect(() => {
    const from = at.current, t0 = performance.now();
    let f = 0;
    const step = () => {
      const p = Math.min(1, (performance.now() - t0) / ms);
      at.current = from + (target - from) * (1 - Math.pow(1 - p, 3));
      setNow(at.current);
      if (p < 1) f = requestAnimationFrame(step);
    };
    f = requestAnimationFrame(step);
    return () => cancelAnimationFrame(f);
  }, [target, ms]);
  return now;
}

export function Opening({ T, skin, visible, progress, onHidden, minVisibleMs = 700 }: {
  T: T; skin: VinylSkin;
  /** While true it is there; after it, it fades and is gone. */
  visible: boolean;
  /** How far the scan is, 0 to 1, or null while that is not known. */
  progress?: number | null;
  onHidden?: () => void; minVisibleMs?: number;
}) {
  const { W, H } = useWindowSize();
  const [stage, setStage] = useState<"on" | "fading" | "gone">(visible ? "on" : "gone");
  const since = useRef(0);
  useEffect(() => { if (visible) { since.current = Date.now(); setStage("on"); } }, [visible]);
  useEffect(() => {
    if (visible || stage !== "on") return;
    const id = setTimeout(() => setStage("fading"), Math.max(0, minVisibleMs - (Date.now() - since.current)));
    return () => clearTimeout(id);
  }, [visible, stage, minVisibleMs]);
  const hidden = useRef(onHidden);
  useEffect(() => { hidden.current = onHidden; });
  useEffect(() => {
    if (stage !== "fading") return;
    const id = setTimeout(() => { setStage("gone"); hidden.current?.(); }, WORD_MS + FADE_MS + 40);
    return () => clearTimeout(id);
  }, [stage]);

  const d = useMemo(() => songsDeck(W, H), [W, H]);
  const arc = Math.asin(clamp((d.cy - TOP_H + 8) / d.ring, 0, 1)) * 180 / Math.PI;
  // Most of the way at once, so the start does not look slow; the scan fills
  // the last fifth (Caelan, 24 Nov).
  const far = useToward(stage === "on" ? 0.8 + 0.2 * (progress ?? 0) : 1);
  if (stage === "gone") return null;

  const look = recordLook(skin), lr = Math.round(d.R * 0.24);
  const tall = BIG * rowHeight(H, false), s = clamp(tall / 255, 0.62, 1.3);
  const x = Math.round(sideAt(d, d.cy));
  const title = fitTitle("MPTree", W - x - sidePad(W), 84 * s, 26, 1);
  const out = stage === "fading";
  return (
    <div role="status" aria-label={t("Loading your music…")} style={{
      position: "fixed", inset: 0, zIndex: 900, overflow: "hidden", background: T.bg, color: T.text,
      opacity: out ? 0 : 1, transition: out ? `opacity ${FADE_MS}ms ease ${WORD_MS}ms` : "none", pointerEvents: out ? "none" : "auto",
    }}>
      <div data-tauri-drag-region="" style={{ position: "absolute", inset: 0 }} />
      <DotRing d={d} dim={T.muted + "aa"} lit={T.text} count={Math.round(far * 2 * arc / DOT_STEP)} from={-arc} />
      <div style={{ position: "absolute", left: d.cx - lr, top: d.cy - lr, width: 2 * lr, height: 2 * lr, borderRadius: "50%", background: look.label, display: "grid", placeItems: "center", boxShadow: isDarkPalette(T) === (look.label === "#000") ? "none" : "0 1px 8px rgba(0,0,0,.45)" }}>
        <Logo size={Math.round(lr * 1.02)} color={look.ink} />
      </div>
      <div style={{ position: "absolute", left: x, top: d.cy - tall / 2, height: tall, display: "flex", flexDirection: "column", justifyContent: "center", opacity: out ? 0 : 1, transition: `opacity ${WORD_MS}ms ease`, pointerEvents: "none" }}>
        <div style={{ marginLeft: -title.size * 0.035, fontSize: title.size, lineHeight: `${title.line}px`, fontWeight: 500, letterSpacing: "-.025em", paddingBottom: ".06em" }}>MPTree</div>
        <div style={{ marginTop: 2 * s, fontSize: clamp(23 * s, 16, 30), lineHeight: 1.4, opacity: 0.8 }}>by Verkuijl</div>
        <div style={{ height: clamp(Math.round(56 * s), 46, 68) + 14 * s }} />
      </div>
    </div>
  );
}
