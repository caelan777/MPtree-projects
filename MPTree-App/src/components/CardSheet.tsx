import type { ReactNode } from "react";
import { makeSH, type T } from "../themes";
import { t } from "../i18n";
import { IC } from "./Icons";
import { floatCard, roundBtn } from "./cardStyles";

// The floating card the edit screens, "Add to playlist" and Cut come up in
// (Caelan, 22 Dec): what it is about at the top with the round cross, the
// fields in the middle, and what you do with it at the bottom. Only the middle
// scrolls, so Save stays in sight above the keyboard and with large text.

export function CardSheet({ title, sub, lead, onClose, onBeside, foot, z = 420, children, T }: {
  title: string;
  sub?: string;
  /** Left of the title: the song's cover. */
  lead?: ReactNode;
  onClose: () => void;
  /** A tap beside the card. Left out, that does nothing. */
  onBeside?: () => void;
  foot?: ReactNode;
  z?: number;
  children: ReactNode;
  T: T;
}) {
  const sh = makeSH(T);
  return (
    <div style={{ ...sh.overlay, zIndex: z, padding: "0 12px calc(env(safe-area-inset-bottom, 0px) + 12px)", boxSizing: "border-box" }} onClick={onBeside}>
      <div role="dialog" aria-label={title} onClick={e => e.stopPropagation()} style={{
        ...floatCard(T), width: "100%", maxWidth: 560, margin: "0 auto",
        maxHeight: "calc(100% - env(safe-area-inset-top, 0px) - 12px)",
        display: "flex", flexDirection: "column", padding: 16,
        animation: "mpCardUp 0.3s cubic-bezier(0.22, 1, 0.36, 1) both",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, paddingBottom: 14, flexShrink: 0 }}>
          {lead}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: T.text, letterSpacing: "-0.01em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title}</div>
            {sub && <div style={{ fontSize: 13.5, color: T.textSub, marginTop: 2, lineHeight: 1.35 }}>{sub}</div>}
          </div>
          <button onClick={onClose} aria-label={t("Close")} style={roundBtn(T)}><IC.Close /></button>
        </div>
        <div style={{ overflowY: "auto", overflowX: "hidden", WebkitOverflowScrolling: "touch", minHeight: 0, flex: "0 1 auto" }}>{children}</div>
        {foot && <div style={{ display: "flex", flexDirection: "column", gap: 4, paddingTop: 12, flexShrink: 0 }}>{foot}</div>}
      </div>
    </div>
  );
}
