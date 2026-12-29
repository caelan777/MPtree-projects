import { useLayoutEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { pageColumn, pageGround, pageFrame, pagePad, isWide, type T } from "../themes";
import { t } from "../i18n";

// ─── A PAGE OF ITS OWN ───────────────────────────────────────────────────────
// Every page that Settings opens looks and moves the same (Caelan, 21 Nov): the
// whole screen, the back arrow top left where Backup has it, the title next to
// it, and in from the right the way Backup's pages come. Closing is the arrow
// or Android's own back; there is no X.

const css = `
  @keyframes mpFpIn { from { opacity: 0; transform: translateX(28px); } to { opacity: 1; transform: none; } }
  .mp-fp { animation: mpFpIn .26s cubic-bezier(.2,.8,.2,1) backwards; }
  @media (prefers-reduced-motion: reduce) { .mp-fp { animation: none; } }
`;

/** The class that brings a page in as Backup's come in, for a page that
 *  draws its own frame (Personalise, Pro, Audio Effects, Account). */
export const PAGE_IN = "mp-fp";
export function PageInStyle() { return <style>{css}</style>; }

export function BackButton({ onClick, T, label }: { onClick: () => void; T: T; label?: string }) {
  return (
    <button onClick={onClick} aria-label={label ?? t("Back")}
      style={{ width: 44, height: 44, borderRadius: 22, display: "grid", placeItems: "center", background: "transparent", border: "none", color: T.text, cursor: "pointer", padding: 0, flexShrink: 0 }}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="15 5 8 12 15 19" /></svg>
    </button>
  );
}

// Which pages are open, for the wide window: they have no ground of their own
// there, so the ones under the top one are not drawn.
let pages: { id: number; z: number }[] = [];
let lastPage = 0;
const watching = new Set<() => void>();
const topPage = () => pages.reduce((a, b) => (b.z >= a.z ? b : a), { id: 0, z: -1 }).id;
/** Whether the page that calls this is the one on top. `z` is the zIndex it
 *  has; `on` is false while it is not really open (Personalise warming up). */
export function usePageOnTop(z: number, on = true): boolean {
  const [id] = useState(() => ++lastPage);
  useLayoutEffect(() => {
    if (!on) return;
    pages = [...pages, { id, z }];
    watching.forEach(f => f());
    return () => { pages = pages.filter(p => p.id !== id); watching.forEach(f => f()); };
  }, [id, z, on]);
  const top = useSyncExternalStore(f => { watching.add(f); return () => { watching.delete(f); }; }, topPage);
  return top === id || top === 0 || !on;
}

/** The top of a page in the wide window: the way back, what the page is, and
 *  the way out. `onLeave` is a page's own way out: an arrow while another page
 *  waits under it, and a cross when it was opened by itself. */
export function WideTop({ title, onBack: back, onLeave, onClose: close, right, T }: { title: ReactNode; onBack?: () => void; onLeave?: () => void; onClose?: () => void; right?: ReactNode; T: T }) {
  const under = useSyncExternalStore(f => { watching.add(f); return () => { watching.delete(f); }; }, () => pages.length > 1);
  const onBack = back ?? (under ? onLeave : undefined), onClose = close ?? (under || back ? undefined : onLeave);
  const key = { width: 40, height: 44, color: T.text } as const;
  return (
    <div style={{ ...pageColumn(), display: "flex", alignItems: "center", gap: 10, padding: pagePad(0, 0, 14, 8), flexShrink: 0 }}>
      {onBack && (
        <button type="button" className="skey" onClick={onBack} aria-label={t("Back")} title={t("Back")} style={{ ...key, marginLeft: -8 }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M20 12H4.6M11 5.2 4.2 12l6.8 6.8" /></svg>
        </button>
      )}
      <h1 style={{ flex: 1, minWidth: 0, margin: 0, fontSize: 38, lineHeight: "48px", fontWeight: 500, letterSpacing: "-.025em", color: T.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{title}</h1>
      {right}
      {onClose && (
        <button type="button" className="skey" onClick={onClose} aria-label={t("Close")} title={t("Close")} style={{ ...key, marginRight: -9 }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg>
        </button>
      )}
    </div>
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
  const top = usePageOnTop(z);
  return (
    <div className={PAGE_IN} style={{ position: "fixed", inset: 0, zIndex: z, background: pageGround(T), color: T.text, display: "flex", flexDirection: "column", ...pageFrame(T, top) }}>
      <style>{css}</style>
      {isWide() ? <WideTop title={title} onBack={onBack} right={right} T={T} /> :
      <div style={{ display: "flex", alignItems: "center", gap: 2, padding: "calc(env(safe-area-inset-top, 0px) + 8px) 10px 6px", flexShrink: 0, minHeight: 50 }}>
        <BackButton onClick={onBack} T={T} />
        <span style={{ flex: 1, minWidth: 0, fontSize: 20, fontWeight: 800, letterSpacing: "-0.01em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{title}</span>
        {right}
      </div>}
      {scroll
        ? <div style={{ flex: 1, minHeight: 0, overflowY: "auto", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>{children}</div>
        : <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>{children}</div>}
    </div>
  );
}
