import { useRef, type ReactNode } from "react";
import { isWide, makeSH, fs, fw, rad, type T } from "../themes";
import { t } from "../i18n";
import { floatCard } from "./cardStyles";
import { useTrap } from "../desktop/trap";

// Every "are you sure?" in the app: the floating card the "⋮" menu and the
// selection use, the question, what it means, and the two answers side by
// side. The one that does it is red; Cancel is the grey one.

type ConfirmSheetProps = {
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** Drawn left of the title: what is about to change. */
  preview?: ReactNode;
  /** It cannot be undone. The wide window keeps the red button for that. */
  forGood?: boolean;
  T: T;
};

export function ConfirmSheet({ title, body, confirmLabel, onConfirm, onCancel, preview, forGood, T }: ConfirmSheetProps) {
  const sh = makeSH(T);
  if (isWide()) return (
    <AskBox title={title} lead={preview} onClose={onCancel} T={T}
      go={{ label: confirmLabel, onClick: onConfirm, forGood }}>
      <p style={{ color: T.textSub, fontSize: 17, lineHeight: 1.5, margin: "10px 0 0", whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{body}</p>
    </AskBox>
  );
  const btn = { flex: 1, minWidth: 0, minHeight: 48, padding: "12px 10px", border: "none", borderRadius: rad(16), fontSize: fs(15), fontWeight: fw(700), cursor: "pointer", fontFamily: "inherit" } as const;
  return (
    <div style={{ ...sh.overlay, zIndex: 460, padding: "0 12px calc(env(safe-area-inset-bottom, 0px) + 12px)", boxSizing: "border-box" }} onClick={onCancel}>
      <div style={{ ...floatCard(T), width: "100%", padding: "20px 16px 16px", animation: "mpCardUp 0.3s cubic-bezier(0.22, 1, 0.36, 1) both" }} onClick={e => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          {preview}
          <span style={{ fontSize: fs(19), fontWeight: fw(800), color: T.text, letterSpacing: "-0.01em", lineHeight: 1.25 }}>{title}</span>
        </div>
        <p style={{ color: T.textSub, fontSize: fs(14.5), lineHeight: 1.5, margin: "12px 2px 18px", whiteSpace: "pre-line" }}>{body}</p>
        <div style={{ display: "flex", gap: 10 }}>
          <button onClick={onCancel} style={{ ...btn, background: T.dim, color: T.text }}>{t("Cancel")}</button>
          <button onClick={onConfirm} style={{ ...btn, background: "#e8445a", color: "#fff" }}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

/** A question or a small form in the wide window: a box in the middle, its
 *  answers at their own width, the one that does it first and the way back
 *  beside it. Red is only for what cannot be undone. */
export function AskBox({ title, lead, children, go, back, onClose, width = 460, z = 460, T }: {
  title: string; lead?: ReactNode; children?: ReactNode;
  go: { label: string; onClick: () => void; forGood?: boolean; disabled?: boolean };
  /** The other way, when it does more than close: "Discard" beside "Keep editing". */
  back?: { label: string; onClick: () => void };
  onClose: () => void; width?: number; z?: number; T: T;
}) {
  const sh = makeSH(T);
  const box = useRef<HTMLDivElement | null>(null);
  useTrap(box);
  return (
    <div role="dialog" aria-modal="true" aria-label={title} style={{ ...sh.overlay, zIndex: z, padding: 24, boxSizing: "border-box" }} onClick={onClose}
      onKeyDown={e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); } }}>
      <div ref={box} tabIndex={-1} className="spop sform" style={{ ...floatCard(T), outline: "none", width: "100%", maxWidth: width, boxSizing: "border-box", maxHeight: "100%", overflowY: "auto", padding: "24px 26px 26px" }} onClick={e => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>{lead}<span style={{ ...sh.title, overflowWrap: "anywhere" }}>{title}</span></div>
        {children}
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 24px", marginTop: 24 }}>
          <button type="button" autoFocus={!go.forGood} disabled={go.disabled} onClick={go.onClick} style={{ ...sh.saveBtn, ...(go.forGood ? { background: "#d63a50", color: "#fff" } : null), ...(go.disabled ? { opacity: 0.45, cursor: "default" } : null) }}>{go.label}</button>
          <button type="button" className="slink" autoFocus={go.forGood} onClick={back ? back.onClick : onClose} style={{ height: 46, padding: 0, color: T.text, fontSize: 18, textDecoration: "underline", textDecorationThickness: 1, textUnderlineOffset: 6 }}>{back ? back.label : t("Cancel")}</button>
        </div>
      </div>
    </div>
  );
}
