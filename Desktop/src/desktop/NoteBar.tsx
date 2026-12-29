import type { T } from "../themes";
import { t } from "../i18n";
import { D } from "./DeckIcons";

export type Note = { text: string; more?: string; act: { label: string; run: () => void }; onClose: () => void };

export const NOTE_H = 48;

/** Something MPTree has to say, in a line along the bottom of the window. The
 *  page stands on it rather than under it, so it is never in the way. */
export function NoteBar({ T, note, W }: { T: T; note: Note; W: number }) {
  return (
    <div role="status" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: NOTE_H, zIndex: 70, background: T.playBtnBg, color: T.playBtnFg, display: "flex", alignItems: "center", gap: 18, padding: "0 10px 0 24px", fontSize: 17, whiteSpace: "nowrap" }}>
      <span style={{ fontWeight: 500, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", flexShrink: 0, maxWidth: "70%" }}>{note.text}</span>
      {note.more && W > 1000 && <span style={{ opacity: 0.72, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{note.more}</span>}
      <button type="button" className="slink" onClick={note.act.run} style={{ marginLeft: "auto", height: 34, padding: "0 16px", background: T.playBtnFg, color: T.playBtnBg, fontSize: 16, fontWeight: 500, flexShrink: 0 }}>{note.act.label}</button>
      <button type="button" className="skey" aria-label={t("Close")} title={t("Close")} onClick={note.onClose} style={{ width: 38, height: 38 }}><D.Close size={18} /></button>
    </div>
  );
}
