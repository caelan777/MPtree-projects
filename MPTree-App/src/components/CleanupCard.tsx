import { useLayoutEffect, useRef } from "react";
import type { T } from "../themes";
import { t, tn } from "../i18n";
import { IC } from "./Icons";

// ─── TIDY UP ─────────────────────────────────────────────────────────────────
// At the top of the songs, under the header card, once MPTree has been on the
// phone for more than a day and Clean up has found something (Caelan, 3 Dec).
// Quiet on purpose: the app's own surface, not the accent, so it does not
// shout over the songs. The x puts it away until more is found.

export function CleanupCard({ twice, notSongs, onOpen, onClose, onHeight, T }: {
  /** Extra copies of songs that are in the library more than once. */
  twice: number;
  /** Voice notes, recordings and clips. */
  notSongs: number;
  onOpen: () => void;
  onClose: () => void;
  /** Its height, which the list's virtual window has to know about. */
  onHeight: (h: number) => void;
  T: T;
}) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => onHeight(el.offsetHeight));
    ro.observe(el);
    onHeight(el.offsetHeight);
    return () => { ro.disconnect(); onHeight(0); };
  }, [onHeight]);
  const found = [
    twice > 0 ? tn(twice, "{n} song is here twice", "{n} songs are here twice") : "",
    notSongs > 0 ? tn(notSongs, "{n} voice note or clip", "{n} voice notes or clips") : "",
  ].filter(Boolean).join(", ");
  return (
    <div ref={box} style={{ padding: "4px 16px 10px" }}>
      <div style={{
        position: "relative", display: "flex", alignItems: "center", gap: 12,
        background: T.surface, border: `1px solid ${T.border}`, borderRadius: 18, padding: "12px 10px 12px 14px",
      }}>
        <span aria-hidden="true" style={{
          width: 40, height: 40, borderRadius: 12, flexShrink: 0, display: "grid", placeItems: "center",
          background: T.dim, color: T.text,
        }}>
          {/* The broom of Settings' Clean up row. */}
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 3l-7 7" /><path d="M12 10l-6 2-3 9 9-3 2-6z" /><path d="M8 15l-2 2" />
          </svg>
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 14.5, fontWeight: 800, color: T.text }}>{t("Tidy up your library")}</span>
          <span style={{ display: "block", fontSize: 12.5, color: T.textSub, marginTop: 2, lineHeight: 1.35 }}>{found}</span>
        </span>
        <button onClick={onOpen} style={{
          flexShrink: 0, padding: "8px 14px", borderRadius: 16, border: "none", cursor: "pointer",
          background: T.accent, color: T.playBtnFg, fontSize: 13, fontWeight: 700, fontFamily: "inherit",
        }}>{t("Clean up")}</button>
        <button onClick={onClose} aria-label={t("Close")} style={{
          flexShrink: 0, width: 30, height: 30, marginLeft: -4, border: "none", background: "transparent",
          color: T.muted, display: "grid", placeItems: "center", cursor: "pointer", padding: 0,
        }}><IC.Close /></button>
      </div>
    </div>
  );
}
