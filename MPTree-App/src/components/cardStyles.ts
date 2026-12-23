import type { CSSProperties } from "react";
import type { T } from "../themes";

// The floating card every choice comes up in: the selection's actions, the
// "⋮" menu, a new playlist, and every "are you sure?". Kept apart from the
// components that use it, so each of those files exports components only.

/** The card itself. Placed by the caller. */
export function floatCard(T: T): CSSProperties {
  return {
    background: T.sheetBg, border: `1px solid ${T.border}`, borderRadius: 24,
    boxShadow: "0 10px 36px rgba(0,0,0,0.35)", boxSizing: "border-box",
  };
}

/** The round grey button a card is closed with. */
export function roundBtn(T: T): CSSProperties {
  return {
    width: 40, height: 40, borderRadius: "50%", border: "none", background: T.dim, color: T.text,
    display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0, padding: 0,
  };
}

/** The button at the bottom of a card (CardSheet): filled for what it is for,
 *  grey for anything beside it. */
export function wideBtn(T: T, filled = true): CSSProperties {
  return {
    width: "100%", minHeight: 52, padding: "12px 16px", border: "none", borderRadius: 18, boxSizing: "border-box",
    background: filled ? T.accent : T.dim, color: filled ? T.playBtnFg : T.text,
    fontSize: 15, fontWeight: 700, fontFamily: "inherit", cursor: "pointer",
    display: "flex", alignItems: "center", justifyContent: "center", gap: 9,
  };
}

/** "Cancel changes" above it: words only. */
export function quietBtn(T: T): CSSProperties {
  return {
    minHeight: 44, border: "none", background: "transparent", color: T.textSub, padding: "0 12px",
    fontSize: 14, fontWeight: 500, fontFamily: "inherit", cursor: "pointer",
    display: "flex", alignItems: "center", justifyContent: "center", gap: 8, alignSelf: "center",
  };
}
