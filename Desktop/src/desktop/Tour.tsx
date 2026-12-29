import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { makeSH, type T } from "../themes";
import { t } from "../i18n";
import { useWindowSize } from "./size";
import { useTrap } from "./trap";

// ─── THE TOUR, IN THE WIDE WINDOW ────────────────────────────────────────────
// Once, after the first start, and from About. Each step lights up the real
// thing it is about and says one thing about it. A thing that is not there (no
// songs yet, no small window in a browser) has no step.

type Step = { at: string; round?: boolean; pad?: number; title: string; body: string };
const STEPS: Step[] = [
  { at: '[data-tour="d-record"]', round: true, pad: 0, title: "The record is the player", body: "Click it to open what is playing. Drag the arm to go to another moment. Space plays and pauses." },
  { at: "[data-song-row]", title: "Double-click to play", body: "One click selects a song, a double click plays it. A right click opens edit, cut, like and play next. Ctrl with a click selects several." },
  { at: '[data-tour="d-search"]', title: "Find anything fast", body: "Just start typing, wherever you are in your songs. MPTree looks by song and artist." },
  { at: '[data-tour="d-order"]', title: "Your order", body: "Sort your songs, show them as names or covers, or shuffle them all." },
  { at: '[data-tour="d-small"]', title: "MPTree in a corner", body: "Minimise MPTree, and a small sleeve with the record stays on your screen. This button does the same." },
  { at: 'nav [data-tour="settings"]', title: "Make it yours", body: "Records, colours, sound, your music folder and help are in Settings. Enjoy the music!" },
];

type Hole = { x: number; y: number; w: number; h: number };
const seen = (e: Element) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; };

/** The thing a step is about. A song: the one nearest the middle. */
function find(step: Step): Element | null {
  const all = [...document.querySelectorAll(step.at)].filter(seen);
  if (step.at !== "[data-song-row]") return all[0] ?? null;
  const mid = window.innerHeight * 0.68, far = (e: Element) => { const r = e.getBoundingClientRect(); return Math.abs((r.top + r.bottom) / 2 - mid); };
  return all.filter(e => { const r = e.getBoundingClientRect(); return r.top > 60 && r.bottom < window.innerHeight - 60; }).sort((a, b) => far(a) - far(b))[0] ?? null;
}

export function Tour({ onDone, T }: { onDone: () => void; T: T }) {
  const { W, H } = useWindowSize();
  const sh = makeSH(T);
  // What there is to point at, once: a step that is not there is not counted.
  const [steps] = useState(() => STEPS.filter(s => find(s)));
  const [i, setI] = useState(0);
  const [hole, setHole] = useState<Hole | null>(null);
  const [cardH, setCardH] = useState(200);
  const box = useRef<HTMLDivElement | null>(null), next = useRef<HTMLButtonElement | null>(null);
  useTrap(box);
  const step = steps[i], last = i >= steps.length - 1;

  const measure = useCallback(() => {
    const el = step && find(step);
    if (!el) { setHole(null); return; }
    const r = el.getBoundingClientRect(), p = step.pad ?? 8;
    // A row goes on to the edge of the window; its light stops short of it.
    const right = step.round ? r.right : Math.min(r.right + p, window.innerWidth - 10);
    setHole({ x: r.left - p, y: r.top - p, w: right - r.left + p, h: r.height + 2 * p });
  }, [step]);
  useLayoutEffect(() => {
    measure();
    // The window has another size: what it holds is laid out a moment later.
    const id = window.setTimeout(measure, 120);
    return () => clearTimeout(id);
  }, [measure, W, H]);
  useLayoutEffect(() => { if (box.current) setCardH(box.current.offsetHeight); }, [i, W, H]);
  useEffect(() => { next.current?.focus({ preventScroll: true }); }, [i]);
  // Nothing to show at all: done.
  useEffect(() => { if (!steps.length) onDone(); }, [steps, onDone]);
  if (!step) return null;

  const go = (by: number) => { if (i + by >= steps.length) onDone(); else setI(Math.max(0, i + by)); };
  const CARD = Math.min(400, W - 32), clampX = (x: number) => Math.max(16, Math.min(x, W - CARD - 16)), clampY = (y: number) => Math.max(16, Math.min(y, H - cardH - 16));
  // Beside something large, under or over something small.
  const at = !hole ? { left: (W - CARD) / 2, top: (H - cardH) / 2 }
    : hole.h > H * 0.4 ? { left: clampX(hole.x + hole.w + 26), top: clampY(hole.y + hole.h / 2 - cardH / 2) }
    : { left: clampX(hole.w > 420 ? hole.x : hole.x + hole.w / 2 - 60), top: hole.y + hole.h + 16 + cardH <= H - 16 ? hole.y + hole.h + 16 : clampY(hole.y - 16 - cardH) };

  return (
    <div role="dialog" aria-modal="true" aria-label={t("Show tutorial")} style={{ position: "fixed", inset: 0, zIndex: 600 }}
      onKeyDown={e => {
        const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!by && e.key !== "Escape") return;
        e.preventDefault(); e.stopPropagation();
        if (by) go(by === 1 && last ? 0 : by); else onDone();
      }}>
      <div aria-hidden="true" className="stour" style={hole
        ? { position: "fixed", left: hole.x, top: hole.y, width: hole.w, height: hole.h, borderRadius: step.round ? "50%" : 4, boxShadow: "0 0 0 1.5px #fff, 0 0 0 9999px rgba(0,0,0,.76)", pointerEvents: "none" }
        : { position: "fixed", inset: 0, background: "rgba(0,0,0,.76)" }} />
      <div ref={box} tabIndex={-1} style={{
        position: "fixed", ...at, width: CARD, boxSizing: "border-box", padding: "20px 24px 20px", outline: "none",
        background: T.sheetBg, color: T.text, borderRadius: 4, boxShadow: `inset 0 0 0 1px ${T.border}, 0 18px 50px rgba(0,0,0,.45)`,
      }}>
        <div key={i} className="spage" aria-live="polite">
          <div style={{ ...sh.title, fontSize: 25, lineHeight: "32px" }}>{t(step.title)}</div>
          <p style={{ margin: "6px 0 0", fontSize: 17, lineHeight: "25px", color: T.textSub }}>{t(step.body)}</p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 22, marginTop: 18 }}>
          <button ref={next} type="button" onClick={() => go(1)} style={{ ...sh.saveBtn, minWidth: 0, height: 42, padding: "0 22px" }}>{last ? t("Let's go") : t("Next")}</button>
          {!last && <button type="button" className="slink" onClick={onDone} style={{ height: 42, padding: 0, color: T.text, fontSize: 17, textDecoration: "underline", textDecorationThickness: 1, textUnderlineOffset: 5 }}>{t("Skip")}</button>}
          <span style={{ marginLeft: "auto", fontSize: 16, color: T.textSub, fontVariantNumeric: "tabular-nums" }}>{i + 1} / {steps.length}</span>
        </div>
      </div>
    </div>
  );
}
