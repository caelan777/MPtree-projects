import type React from "react";
import type { Theme } from "./types";
import { paletteFor, cardPalette } from "./themes";
import { wornFlowers, type Look } from "./look";
import { groundFlowersOf, toneOf, AVIELA_PINK, type Tone } from "./flowers";
import { lanternBackdrop } from "./lanternFigure";
import { LANTERN_GREEN, lanternAccent } from "./lantern";
import { XMAS } from "./xmas";

// ─── A LOOK'S COLOURS ────────────────────────────────────────────────────────
// The colours a look gives the app, worked out the way App.tsx does for the
// applied look. Personalise's own preview uses it for the look being tried,
// so only the preview changes until Apply (Caelan, 11 Dec). Kept in step with
// App.tsx by hand: the same few lines, written twice rather than shared.

export function lookColours(look: Look, theme: Theme) {
  const styleTint = look.env === "aviela" ? AVIELA_PINK : look.env === "lantern" ? LANTERN_GREEN : look.env === "xmas" ? XMAS.red : null;
  const tinted = <P extends { violet: string; bg: string; accent: string }>(p: P): P => {
    if (!styleTint) return p;
    return { ...p, violet: styleTint, ...(styleTint === LANTERN_GREEN ? lanternAccent(p) : null) };
  };
  const TH = tinted(paletteFor(theme, look.dark, look.light));
  const card = theme === "dark" ? look.cardDark : look.cardLight;
  const ownCard = cardPalette(card, TH);
  const CT = ownCard === TH ? TH : tinted(ownCard);
  const flowerTone = toneOf(card, theme === "dark", look.light);
  const pageTone: Tone = theme === "dark" ? "black" : look.light === "pink" ? "pink" : "white";
  const ground: React.CSSProperties = styleTint === LANTERN_GREEN ? lanternBackdrop(theme === "dark") : groundFlowersOf(wornFlowers(look));
  const cardSkin: React.CSSProperties = {
    background: CT.playerBg,
    border: `1px solid ${CT.border}`,
    boxShadow: card === "dark:lantern"
      ? `0 8px 32px rgba(0,0,0,0.45), 0 0 0 1px ${LANTERN_GREEN}2e, 0 0 26px ${LANTERN_GREEN}24`
      : "0 8px 32px rgba(0,0,0,0.45)",
  };
  return { TH, CT, flowerTone, pageTone, ground, cardSkin };
}
