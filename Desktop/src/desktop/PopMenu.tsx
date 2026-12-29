import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { T } from "../themes";
import { D } from "./DeckIcons";
import type { Spot } from "./pointer";
import { widthPerPx } from "./fit";
import { typeTo } from "./trap";

export type PopItem = "line" | {
  id: string; icon?: ReactNode; label: string;
  /** Said at the end of the row. */
  note?: ReactNode;
  onClick: () => void;
  /** Stays open: it only changes something, or shows more. */
  stay?: boolean; more?: boolean;
  danger?: boolean; on?: boolean; disabled?: boolean;
};

export const RED = "#e8445a";

/** A menu where the pointer is, the way a computer has them. */
export function PopMenu({ T, at, width = 244, label, head, items, onClose, children }: {
  T: T; at: Spot; width?: number; label: string; head?: ReactNode; items?: PopItem[]; onClose: () => void;
  /** In place of, or after, the items. */
  children?: ReactNode;
}) {
  const box = useRef<HTMLDivElement | null>(null);
  const [spot, setSpot] = useState<{ left: number; top: number } | null>(null);
  const close = useRef(onClose);
  useLayoutEffect(() => { close.current = onClose; });
  // Words are longer in some languages: the longest line fits.
  const wide = Math.ceil(Math.min(340, (items ?? []).reduce((w, i) => i === "line" ? w : Math.max(w, widthPerPx(i.label, i.on ? 500 : 400) * 16 + (i.icon === undefined ? 0 : 32) + (i.more ? 28 : 0) + (i.note === undefined ? 0 : 44) + 38), width)));

  // Inside the window, whatever size it turns out to be.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const lay = () => {
      const w = el.offsetWidth, h = el.offsetHeight, m = 10;
      const left = at.x + w + m > window.innerWidth ? at.x - w : at.x + 2;
      const top = at.y + h + m > window.innerHeight ? window.innerHeight - h - m : at.y + 2;
      setSpot({ left: Math.round(Math.max(m, Math.min(left, window.innerWidth - w - m))), top: Math.round(Math.max(m, top)) });
    };
    lay();
    const o = new ResizeObserver(lay);
    o.observe(el);
    window.addEventListener("resize", lay);
    return () => { o.disconnect(); window.removeEventListener("resize", lay); };
  }, [at]);

  // The keyboard is the menu's while it is open, and goes back after.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement | null)?.tagName === "INPUT";
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close.current(); return; }
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || (!typing && (e.key === "Home" || e.key === "End"))) {
        const all = [...(box.current?.querySelectorAll<HTMLElement>("[data-pop]:not(:disabled)") ?? [])];
        if (!all.length) return;
        const i = all.indexOf(document.activeElement as HTMLElement);
        const to = e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : e.key === "ArrowDown" ? (i + 1) % all.length : (i <= 0 ? all.length : i) - 1;
        all[to].focus();
        e.preventDefault(); e.stopPropagation();
        return;
      }
      if (e.key === "Tab") { e.preventDefault(); return; }
      if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && typeTo([...(box.current?.querySelectorAll<HTMLElement>("[data-pop]:not(:disabled)") ?? [])], e.key)) { e.preventDefault(); e.stopPropagation(); return; }
      // Nothing behind it listens in the meantime.
      if (!typing && !e.ctrlKey && !e.metaKey && e.key !== "Enter" && e.key !== " ") { e.preventDefault(); e.stopPropagation(); }
    };
    window.addEventListener("keydown", onKey, true);
    return () => { window.removeEventListener("keydown", onKey, true); if (before?.isConnected) before.focus({ preventScroll: true }); };
  }, []);

  return (
    <>
      <div style={{ position: "fixed", inset: 0, zIndex: 390 }} onClick={onClose} onWheel={onClose} onContextMenu={e => { e.preventDefault(); onClose(); }} />
      <div ref={box} className="spop dscroll" role="menu" aria-label={label} tabIndex={-1} onContextMenu={e => e.preventDefault()} style={{
        position: "fixed", left: spot?.left ?? at.x, top: spot?.top ?? at.y, opacity: spot ? undefined : 0, zIndex: 391, width: wide, boxSizing: "border-box", outline: "none",
        maxHeight: "calc(100vh - 20px)", overflowY: "auto", background: T.sheetBg, border: `1px solid ${T.border}`, borderRadius: 4, boxShadow: "0 18px 50px rgba(0,0,0,.45)",
        padding: 6, color: T.text, ["--hover" as string]: T.dim, fontSize: 16,
      }}>
        {head}
        {items?.map((i, n) => i === "line"
          ? <div key={`line${n}`} role="separator" style={{ height: 1, margin: "6px 8px", background: T.border }} />
          : <PopRow key={i.id} T={T} item={i} onClose={onClose} />)}
        {children}
      </div>
    </>
  );
}

export function PopRow({ T, item: i, onClose }: { T: T; item: Exclude<PopItem, "line">; onClose: () => void }) {
  return (
    <button type="button" role="menuitem" data-pop="" className="splain sitem" disabled={i.disabled} aria-haspopup={i.more || undefined}
      onClick={() => { if (!i.stay && !i.more) onClose(); i.onClick(); }}
      style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 36, padding: "0 10px", borderRadius: 2, color: i.danger ? RED : T.text, opacity: i.disabled ? 0.45 : 1, fontWeight: i.on ? 500 : 400 }}>
      {i.icon !== undefined && <span style={{ width: 20, display: "grid", placeItems: "center", flexShrink: 0, color: i.danger ? RED : i.on ? T.text : T.textSub }}>{i.icon}</span>}
      <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{i.label}</span>
      {i.note !== undefined && <span style={{ color: T.textSub, fontSize: 14, display: "flex", alignItems: "center", fontVariantNumeric: "tabular-nums" }}>{i.note}</span>}
      {i.more && <span style={{ display: "flex", transform: "rotate(-90deg)", color: T.textSub }}><D.Down size={16} /></span>}
    </button>
  );
}
