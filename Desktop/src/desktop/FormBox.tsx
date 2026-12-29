import { useRef, type CSSProperties, type ReactNode, type RefObject } from "react";
import { makeSH, type T } from "../themes";
import { floatCard } from "../components/cardStyles";
import { t } from "../i18n";
import { D } from "./DeckIcons";
import { RED } from "./PopMenu";
import { useTrap } from "./trap";

// ─── A SMALL FORM ────────────────────────────────────────────────────────────
// Editing a song, its words, cutting it: in the wide window a box in the
// middle. Its name on top and its buttons at the bottom stay where they are
// while the rest scrolls. Enter in a field is the solid button.

export type BoxAct = { label: string; onClick: () => void; disabled?: boolean };

/** Words with a line under them, for the second way out of something. */
export const boxLink = (T: T): CSSProperties => ({ padding: 0, color: T.text, fontSize: 17, lineHeight: "24px", textDecoration: "underline", textDecorationThickness: 1, textUnderlineOffset: 5 });

export function FormBox({ title, sub, go, side, onClose, width = 600, z = 420, keep = false, children, T }: {
  title: string; sub?: ReactNode; go?: BoxAct;
  /** At the far end of the buttons: what takes something away. */
  side?: BoxAct;
  onClose: () => void; width?: number; z?: number;
  /** Something was filled in: a click beside the box does not throw it away. */
  keep?: boolean;
  children: ReactNode; T: T;
}) {
  const sh = makeSH(T);
  const box = useRef<HTMLFormElement | null>(null);
  const beside = useRef(false);
  useTrap(box);
  return (
    <div style={{ ...sh.overlay, zIndex: z, padding: 24, boxSizing: "border-box" }}
      // Selecting words in a field can end outside the box: that is no click beside it.
      onPointerDown={e => { beside.current = e.target === e.currentTarget; }}
      onClick={e => { e.stopPropagation(); if (beside.current && e.target === e.currentTarget && !keep) onClose(); }}>
      <form ref={box} className="spop sform" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} noValidate
        // Escape is for the box on top, whatever the app would do with it.
        onKeyDown={e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); } }}
        onSubmit={e => { e.preventDefault(); e.stopPropagation(); if (go && !go.disabled) go.onClick(); }}
        style={{ ...floatCard(T), width: "100%", maxWidth: width, maxHeight: "100%", display: "flex", flexDirection: "column", outline: "none", color: T.text }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 16, padding: "18px 14px 0 26px", flexShrink: 0 }}>
          <div style={{ flex: 1, minWidth: 0, paddingTop: 4 }}>
            <h2 style={{ ...sh.title, margin: 0, overflowWrap: "anywhere" }}>{title}</h2>
            {sub && <div style={{ marginTop: 3, fontSize: 17, lineHeight: "24px", color: T.textSub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{sub}</div>}
          </div>
          <button type="button" className="skey" onClick={onClose} aria-label={t("Close")} title={t("Close")} style={{ width: 42, height: 42, color: T.text }}><D.Close size={21} /></button>
        </div>
        <div className="dscroll" style={{ padding: "16px 26px 2px", overflowY: "auto", overflowX: "hidden", minHeight: 0, flex: "0 1 auto" }}>{children}</div>
        {(go || side) && (
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 24px", padding: "22px 26px 26px", flexShrink: 0 }}>
            {go && <button type="submit" disabled={go.disabled} style={{ ...sh.saveBtn, ...(go.disabled ? { opacity: 0.45, cursor: "default" } : null) }}>{go.label}</button>}
            <button type="button" className="slink" onClick={onClose} style={{ ...boxLink(T), height: 46, fontSize: 18 }}>{t("Cancel")}</button>
            {side && <button type="button" className="slink" disabled={side.disabled} onClick={side.onClick} style={{ ...boxLink(T), height: 46, marginLeft: "auto", color: RED }}>{side.label}</button>}
          </div>
        )}
      </form>
    </div>
  );
}

/** A song's cover in a form. The picture itself is the button for another one,
 *  and says so under it. */
export function CoverPick({ picture, under, say, onFile, onRemove, input, size = 184, T }: {
  /** The picture that will be there; `under` is what is there without one. */
  picture?: string | null; under?: ReactNode;
  say: string; onFile: (f: File) => void; onRemove?: () => void;
  input: RefObject<HTMLInputElement | null>; size?: number; T: T;
}) {
  const pick = () => input.current?.click();
  return (
    <div style={{ width: size }}>
      <button type="button" className="splain scover" tabIndex={-1} aria-hidden="true" onClick={pick} style={{ display: "block", width: size, height: size, background: T.dim, color: T.textSub, overflow: "hidden" }}>
        {picture ? <img src={picture} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
          : under ?? <span style={{ display: "grid", placeItems: "center", height: "100%" }}><D.Image size={34} /></span>}
      </button>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 18px", marginTop: 9 }}>
        <button type="button" className="slink" onClick={pick} style={{ ...boxLink(T), fontSize: 16, whiteSpace: "normal", textAlign: "left" }}>{say}</button>
        {onRemove && <button type="button" className="slink" onClick={onRemove} style={{ ...boxLink(T), fontSize: 16 }}>{t("Remove")}</button>}
      </div>
      <input ref={input} type="file" accept="image/*" tabIndex={-1} style={{ display: "none" }} onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onFile(f); }} />
    </div>
  );
}

/** A yes or no under a field. Violet when it is on: it is a selection. */
export function Tick({ on, onChange, children, T }: { on: boolean; onChange: (on: boolean) => void; children: ReactNode; T: T }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} className="splain slink" onClick={() => onChange(!on)}
      style={{ display: "flex", alignItems: "center", gap: 11, minHeight: 34, fontSize: 17, lineHeight: "23px", color: T.text, whiteSpace: "normal" }}>
      <span aria-hidden="true" style={{ width: 19, height: 19, borderRadius: 3, display: "grid", placeItems: "center", flexShrink: 0, color: "#fff", background: on ? T.violet : "transparent", boxShadow: on ? "none" : `inset 0 0 0 1.5px ${T.textSub}` }}>
        {on && <D.Check size={14} />}
      </span>
      {children}
    </button>
  );
}
