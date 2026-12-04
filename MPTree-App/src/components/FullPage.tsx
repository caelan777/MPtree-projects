import { memo, useEffect, useState, type ReactNode } from "react";
import { TAB_MS, pageGround, type T } from "../themes";
import { t } from "../i18n";

// ─── A PAGE OF ITS OWN ───────────────────────────────────────────────────────
// Every page that Settings opens looks and moves the same (Caelan, 21 Nov): the
// whole screen, the back arrow top left where Backup has it, the title next to
// it, and in from the right the way Backup's pages come. Closing is the arrow
// or Android's own back; there is no X. It goes out the way it came in
// (PageExit; Caelan, 1 Dec).

const css = `
  @keyframes mpFpIn { from { opacity: 0; transform: translateX(28px); } to { opacity: 1; transform: none; } }
  .mp-fp { animation: mpFpIn .26s cubic-bezier(.2,.8,.2,1) both; }
  @keyframes mpFpOut { from { opacity: 1; transform: none; } to { opacity: 0; transform: translateX(28px); } }
  .mp-fp-exit .mp-fp, .mp-fp-exit .mp-fp-out { animation: mpFpOut ${TAB_MS}ms cubic-bezier(.4,0,1,1) both; }
  @media (prefers-reduced-motion: reduce) { .mp-fp, .mp-fp-exit .mp-fp, .mp-fp-exit .mp-fp-out { animation: none; } }
`;

/** The class that brings a page in as Backup's come in, for a page that
 *  draws its own frame (Personalise, Pro, Audio Effects, Account). */
export const PAGE_IN = "mp-fp";
export function PageInStyle() { return <style href="mp-fp" precedence="mp">{css}</style>; }
/** For a page that only goes out this way: it comes in by itself. */
export const PAGE_OUT = "mp-fp-out";

/** What is in it, until it is held: then what was in it last. */
const Held = memo(({ children }: { held: boolean; children: ReactNode }) => <>{children}</>, (_, next) => next.held);

/** Keeps a page that was closed on the screen, as it last was and out of
 *  reach, until it has moved out. Opened again before that, it is a new page. */
export function PageExit({ open, seen = true, children }: {
  open: boolean;
  /** false while it is only drawn ahead, out of sight: then it just goes. */
  seen?: boolean;
  children: ReactNode;
}) {
  const [st, setSt] = useState({ open, seen, leaving: false, n: 0 });
  if (st.open !== open) {
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    setSt({ open, seen, leaving: !open && st.seen && !still, n: open ? st.n + 1 : st.n });
  } else if (open && st.seen !== seen) setSt({ ...st, seen });
  useEffect(() => {
    if (!st.leaving) return;
    const id = window.setTimeout(() => setSt(s => ({ ...s, leaving: false })), TAB_MS);
    return () => window.clearTimeout(id);
  }, [st.leaving, st.n]);
  if (!open && !st.leaving) return null;
  return (
    <div key={st.n} className={open ? undefined : "mp-fp-exit"} inert={!open} style={{ display: "contents" }}>
      <PageInStyle />
      <Held held={!open}>{children}</Held>
    </div>
  );
}

export function BackButton({ onClick, T, label }: { onClick: () => void; T: T; label?: string }) {
  return (
    <button onClick={onClick} aria-label={label ?? t("Back")}
      style={{ width: 44, height: 44, borderRadius: 22, display: "grid", placeItems: "center", background: "transparent", border: "none", color: T.text, cursor: "pointer", padding: 0, flexShrink: 0 }}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="15 5 8 12 15 19" /></svg>
    </button>
  );
}

export function FullPage({ title, onBack, right, children, T, z = 440, scroll = true }: {
  title?: ReactNode;
  onBack: () => void;
  /** Something at the right of the title (a button). */
  right?: ReactNode;
  children: ReactNode;
  T: T;
  z?: number;
  /** false: the page scrolls its own parts (the children fill the rest). */
  scroll?: boolean;
}) {
  return (
    <div className={PAGE_IN} style={{ position: "fixed", inset: 0, zIndex: z, background: pageGround(T), color: T.text, display: "flex", flexDirection: "column" }}>
      <style href="mp-fp" precedence="mp">{css}</style>
      <div style={{ display: "flex", alignItems: "center", gap: 2, padding: "calc(env(safe-area-inset-top, 0px) + 8px) 10px 6px", flexShrink: 0, minHeight: 50 }}>
        <BackButton onClick={onBack} T={T} />
        <span style={{ flex: 1, minWidth: 0, fontSize: 20, fontWeight: 800, letterSpacing: "-0.01em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{title}</span>
        {right}
      </div>
      {scroll
        ? <div style={{ flex: 1, minHeight: 0, overflowY: "auto", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>{children}</div>
        : <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>{children}</div>}
    </div>
  );
}
