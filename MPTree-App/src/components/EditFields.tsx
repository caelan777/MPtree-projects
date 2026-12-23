import type { ReactNode, Ref } from "react";
import type { T } from "../themes";

// The middle of both edit screens, one song and several: the cover with a
// camera on it, and the fields in one block under it. The whole cover is the
// button, the camera only says so.

export function EditFields({ art, under, label, onFile, inputRef, children, T }: {
  /** under: what can be done with the photo that is there. */
  art: ReactNode; under?: ReactNode; label: string; onFile: (f: File) => void; inputRef?: Ref<HTMLInputElement>; children: ReactNode; T: T;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 24, paddingTop: 2 }}>
      <label style={{ position: "relative", cursor: "pointer", display: "block" }}>
        {art}
        <span aria-hidden="true" style={{
          position: "absolute", right: -10, bottom: -10, width: 52, height: 52, borderRadius: "50%", boxSizing: "border-box",
          border: `4px solid ${T.sheetBg}`, background: T.accent, color: T.playBtnFg, display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8h3l1.8-2.5h6.4L17 8h3v11H4Z" /><circle cx="12" cy="13" r="3.4" /></svg>
        </span>
        {/* Out of sight, not display: none, so a screen reader finds it. */}
        <input ref={inputRef} type="file" accept="image/*" aria-label={label} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer" }}
          onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onFile(f); }} />
      </label>
      {under}
      <div style={{ width: "100%", borderRadius: 18, background: T.inputBg, overflow: "hidden" }}>{children}</div>
    </div>
  );
}

export function EditRow({ label, value, onChange, placeholder, last, T }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; last?: boolean; T: T;
}) {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 56, padding: "0 16px", borderBottom: last ? "none" : `1px solid ${T.border}` }}>
      <span style={{ minWidth: 52, flexShrink: 0, fontSize: 14, color: T.textSub }}>{label}</span>
      <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        style={{ flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", color: T.text, fontSize: 16, fontWeight: 700, fontFamily: "inherit", padding: "14px 0" }} />
    </label>
  );
}

export function UndoIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9h10a5.5 5.5 0 0 1 0 11H8" /><path d="M8 5 4 9l4 4" /></svg>;
}
