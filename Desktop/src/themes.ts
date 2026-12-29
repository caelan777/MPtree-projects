import React from "react";
import type { FilterId, Theme } from "./types";
import type { DarkShade, LightShade, CardShade } from "./look";

// ─── THEMES ──────────────────────────────────────────────────────────────────

// `heart` is no longer the colour of the like state. The heart follows the
// accent now, like the rest of the interface, and liked is shown by filling
// the shape rather than by colouring it. The token is kept because the cut
// screen uses it for its preview playhead, which is a genuine "you are here"
// marker and the one place a warm colour still earns its place.
export const DARK = {
  accent:"#FFFFFF", surface:"#111111", card:"#141414", bg:"#000000",
  // textSub a step brighter than muted, as in the light palette: the second
  // line of a row has to be read, muted only has to be seen.
  muted:"#777777", dim:"#252525", border:"#2a2a2a",
  text:"#ffffff", textSub:"#9a9a9a",
  heart:"#e8445a", violet:"#7C3AED", repeat:"#0EA5E9",
  sheetBg:"#141414", overlayBg:"rgba(0,0,0,0.78)", playerBg:"#0c0c0c",
  inputBg:"#252525", chipBg:"#141414", chipBorder:"#2a2a2a", chipColor:"#cccccc",
  playBtnBg:"#ffffff", playBtnFg:"#000000",
  binBg:"#1a0508", binBorder:"#3a1217", sliderBg:"#2a2a2a",
};

export const LIGHT = {
  accent:"#000000", surface:"#f5f5f5", card:"#efefef", bg:"#ffffff",
  muted:"#888888", dim:"#e0e0e0", border:"#d8d8d8",
  text:"#111111", textSub:"#666666",
  heart:"#e8445a", violet:"#7C3AED", repeat:"#0EA5E9",
  sheetBg:"#ffffff", overlayBg:"rgba(0,0,0,0.5)", playerBg:"#f9f9f9",
  inputBg:"#e8e8e8", chipBg:"#eeeeee", chipBorder:"#d8d8d8", chipColor:"#333333",
  playBtnBg:"#111111", playBtnFg:"#ffffff",
  binBg:"#fff0f2", binBorder:"#f5c0c8", sliderBg:"#cccccc",
};

/** coverBg/coverFg: the tile of a song without a cover. Unset, it is dim with
 *  a muted note; Black sets it white with a grey note. */
export type T = typeof DARK & { coverBg?: string; coverFg?: string };

// ─── SHADES (Pro) ────────────────────────────────────────────────────────────
// Other takes on the same two grounds. Each is still black and white in spirit:
// a softer dark, a warmer light, a cooler light. Only the
// neutrals move; the accent keeps inverting with the ground, and violet, rose
// and sky keep their one job each.
const DARK_SHADES: Record<DarkShade, Partial<T>> = {
  // Black: songs without a cover get a white tile, so a list of them reads
  // as black and white rather than grey on black.
  classic: { coverBg:"#ffffff", coverFg:"#888888" },
  // Charcoal instead of black: easier on the eyes in a lit room.
  graphite: {
    bg:"#17181b", surface:"#202125", card:"#1d1e22", playerBg:"#1b1c20", sheetBg:"#222327",
    muted:"#8b8c92", textSub:"#8b8c92", dim:"#2d2e33", border:"#35363c",
    inputBg:"#2d2e33", chipBg:"#222327", chipBorder:"#35363c", chipColor:"#d2d3d8",
    sliderBg:"#35363c", overlayBg:"rgba(10,10,12,0.72)",
  },
  // Lantern: black with a green light in it. The one dark shade with a colour
  // for its accent, asked for by name, the way pink was for light.
  lantern: {
    accent:"#35e08a", bg:"#040806", surface:"#0b1410", card:"#0d1813", playerBg:"#08100c", sheetBg:"#0d1712",
    muted:"#6f9480", textSub:"#6f9480", text:"#eafff2", dim:"#16261d", border:"#1d3327",
    inputBg:"#16261d", chipBg:"#0d1712", chipBorder:"#1d3327", chipColor:"#c9e9d6",
    playBtnBg:"#35e08a", playBtnFg:"#04140b", sliderBg:"#1d3327", overlayBg:"rgba(2,8,5,0.78)",
  },
};

const LIGHT_SHADES: Record<LightShade, Partial<T>> = {
  classic: {},
  // Warm off-white, like the paper sleeve a record comes in.
  paper: {
    accent:"#1d1a15", surface:"#efe8da", card:"#ebe3d3", bg:"#f7f2e8",
    muted:"#8a806f", dim:"#e3dbca", border:"#d8cdb8", text:"#1d1a15", textSub:"#6b6253",
    sheetBg:"#fbf7ef", playerBg:"#f3ede1", inputBg:"#e6dece",
    chipBg:"#ece5d6", chipBorder:"#d8cdb8", chipColor:"#3a342a",
    playBtnBg:"#1d1a15", playBtnFg:"#f7f2e8", sliderBg:"#d0c5ae",
  },
  // The others are paper with a different hue: every colour keeps paper's
  // lightness and strength of tint, so they sit as quietly as it does. Built
  // in OKLCH; stone carries about half the tint, a cool grey rather than blue.
  stone: {
    accent:"#181b1d", surface:"#e3e9f0", card:"#dee5ec", bg:"#eff3f8",
    muted:"#7b828a", dim:"#d5dde5", border:"#c6cfd9", text:"#181b1d", textSub:"#5d646b",
    sheetBg:"#f4f8fc", playerBg:"#e9eef4", inputBg:"#d9e0e7",
    chipBg:"#e0e6ed", chipBorder:"#c6cfd9", chipColor:"#31353a",
    playBtnBg:"#181b1d", playBtnFg:"#eff3f8", sliderBg:"#bdc7d2",
  },
  // Pastel pink, the one exception: the same lightness as paper but about
  // two and a half times the tint on the light surfaces, asked for by name.
  pink: {
    accent:"#20181b", surface:"#ffdcea", card:"#ffd5e6", bg:"#ffeaf4",
    muted:"#a27183", dim:"#fdccde", border:"#f7bbd1", text:"#20181b", textSub:"#735c64",
    sheetBg:"#fff0f8", playerBg:"#ffe3ef", inputBg:"#fed0e1",
    chipBg:"#ffd8e7", chipBorder:"#f7bbd1", chipColor:"#403035",
    playBtnBg:"#20181b", playBtnFg:"#ffeaf4", sliderBg:"#f1b1c9",
  },
  sage: {
    accent:"#181c17", surface:"#e2ece0", card:"#dce8d9", bg:"#eef5ec",
    muted:"#798676", dim:"#d4e0d1", border:"#c4d4c1", text:"#181c17", textSub:"#5c6759",
    sheetBg:"#f4f9f2", playerBg:"#e8f1e6", inputBg:"#d7e3d4",
    chipBg:"#dee9dc", chipBorder:"#c4d4c1", chipColor:"#30372e",
    playBtnBg:"#181c17", playBtnFg:"#eef5ec", sliderBg:"#bbccb7",
  },
  // Lantern's green, as a ground. Only a header card wears it (the Lantern
  // page), which is why it is not among the colours of the app.
  lantern: {
    accent:"#04140b", surface:"#2ed07e", card:"#2bca79", bg:"#35e08a",
    muted:"#0a5230", dim:"#27bd71", border:"#1fae65", text:"#04140b", textSub:"#0a4a2b",
    sheetBg:"#3fe592", playerBg:"#35e08a", inputBg:"#2bca79",
    chipBg:"#2ed07e", chipBorder:"#1fae65", chipColor:"#052a17",
    playBtnBg:"#04140b", playBtnFg:"#35e08a", sliderBg:"#1fae65",
  },
};

/** The palette for a ground and the shades picked for it. */
export function paletteFor(theme: Theme, dark: DarkShade, light: LightShade): T {
  return theme === "dark"
    ? { ...DARK,  ...DARK_SHADES[dark] }
    : { ...LIGHT, ...LIGHT_SHADES[light] };
}

// ─── HEADER CARD (Pro) ───────────────────────────────────────────────────────
// The card at the top can wear any shade of either mode, whatever the app is
// in. Everything drawn inside it then takes its colours from that palette, so
// a light card on a dark app has dark text. Paint only: the card's size, padding
// and one-pixel border never change, because it animates between heights it
// measures from itself.

/** The palette the header card is drawn with. */
/** Whether a palette is a dark one: its ground darker than middle grey. */
export function isDarkPalette(p: T): boolean {
  const h = p.bg.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map(c => c + c).join("") : h.slice(0, 6), 16);
  return ((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 < 128;
}

/** The ground of a page of its own (Pro, Account & sync): in the dark the
 *  sheet's grey, which lifts it off pure black, in the light the app's own. */
export function pageGround(p: T): string {
  return isDarkPalette(p) ? p.sheetBg : p.bg;
}

export function cardPalette(shade: CardShade, app: T): T {
  if (shade === "default") return app;
  const [ground, name] = shade.split(":") as ["dark" | "light", string];
  return ground === "dark"
    ? { ...DARK,  ...DARK_SHADES[name as DarkShade] }
    : { ...LIGHT, ...LIGHT_SHADES[name as LightShade] };
}

/** For the swatches in the Personalise sheet. */
export const SHADE_PREVIEW = {
  dark:  (d: DarkShade)  => ({ ...DARK,  ...DARK_SHADES[d] }),
  light: (l: LightShade) => ({ ...LIGHT, ...LIGHT_SHADES[l] }),
};

// ─── MOTION ──────────────────────────────────────────────────────────────────
// How the folding header moves. Every piece that moves with it uses this one
// string: the card, the mini-player, the list paddings, the two floating
// buttons, the Playlists spacers, the movable collapse button. App.tsx and
// PlaylistsView.tsx each used to carry their own copy of the literal, which is
// two places for the same number to drift apart in.
export const CHROME_MOTION = "0.24s cubic-bezier(0.22, 1, 0.36, 1)";
// Going from Songs to Playlists (usePageSwipe). The big player opens, closes
// and moves at this speed too (Caelan, 21 Nov: as fast as switching tabs).
export const TAB_MS = 200;
export const TAB_EASE = "cubic-bezier(0.22, 0.61, 0.36, 1)";
export const TAB_MOTION = `${TAB_MS}ms ${TAB_EASE}`;

/** The wide layout: a window, not a phone. App.tsx switches on the same number. */
export const isWide = () => window.innerWidth >= 900;

/** Inside the Tauri window on Windows, as opposed to a browser tab. */
const IN_WINDOW = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
/** The app's own title bar (src/desktop/TitleBar.tsx). Nothing in a browser,
 *  which draws its own. */
export const TITLE_H = IN_WINDOW ? 34 : 0;

/**
 * In the small window a sheet is a page: it takes the whole window under the
 * title bar instead of rising part of the way up it. A phone sheet leaves the
 * app showing above it because a thumb reaches the bottom of a tall screen; a
 * small window on a desk has no such reason, and a sheet that stops short of
 * its top just looks unfinished.
 *
 * min-height is what does it: every sheet sets a max-height of its own after
 * spreading the shared style, and min-height wins over max-height.
 */
export const fullPage = (): React.CSSProperties | null => {
  if (!IN_WINDOW || isWide()) return null;
  const h = `calc(100vh - ${TITLE_H}px)`;
  return { height: h, minHeight: h, maxWidth: "none", margin: 0, borderRadius: 0 };
};

/**
 * A page of its own (FullPage, and the pages that draw their own frame:
 * Settings, Pro, Account & sync, Personalise, Audio effects, the bin). On the
 * phone it is the whole screen. In the small window it starts under the title
 * bar; in a wide one it stands beside the record, under the menu, on the ground
 * the songs stand on (desktop/Turntable.tsx says where: --page-x and the
 * others). Spread after the page's own `inset: 0` and `background`.
 */
export const pageFrame = (_T: { bg: string }, top = true): React.CSSProperties | null =>
  isWide()
    ? {
      inset: `var(--page-y, 64px) 0 var(--page-b, 68px) calc(var(--page-x, 40vw) - ${PAGE_EDGE}px)`, paddingLeft: PAGE_EDGE, boxSizing: "border-box",
      // No ground of its own: what a style or a photo puts behind the window
      // is behind its pages too. So only the top one is drawn (usePageOnTop).
      background: "none", visibility: top ? undefined : "hidden",
    }
    : TITLE_H ? { top: TITLE_H } : null;
const PAGE_EDGE = 44;

// The screens are the phone's. In the wide window they are set the way the
// turntable is: larger, since Jost is small for its size and a window is read
// from further away, in one weight, and with square corners. These three say
// so where a screen gives its own numbers.
export const fs = (n: number) => (isWide() ? Math.round(n * 1.16) : n);
export const fw = (n: number) => (isWide() ? (n >= 600 ? 500 : 400) : n);
export const rad = (n: number) => (isWide() ? Math.min(n, 4) : n);
/** What the phone sets in the middle stands flush left there. */
export const midItems = () => (isWide() ? "flex-start" as const : "center" as const);
export const midText = () => (isWide() ? "left" as const : "center" as const);
/** The column a page's text stands in. */
export const pageColumn = (): React.CSSProperties =>
  isWide()
    ? { width: "100%", maxWidth: 760, boxSizing: "border-box" }
    : { width: "100%", maxWidth: 560, margin: "0 auto", boxSizing: "border-box" };
/** Its padding: none on the left beside the record, where it begins at the
 *  same line as the menu. */
export const pagePad = (top: string | number, side: string | number, bottom: string | number, wideTop?: string | number): string => {
  const px = (v: string | number) => (typeof v === "number" ? `${v}px` : v);
  return isWide() ? `${px(wideTop ?? top)} clamp(26px, 3.34vw, 60px) ${px(bottom)} 0` : `${px(top)} ${px(side)} ${px(bottom)}`;
};

export function makeSH(T: T): Record<string, React.CSSProperties> {
  // In a wide window a sheet is a dialog in the middle, not a drawer that comes
  // up from the bottom edge, and it has no handle to drag.
  const wide = isWide();
  return {
    overlay:  { position:"fixed", inset:0, background:T.overlayBg, zIndex:400, display:"flex", alignItems:"flex-end",
                ...(wide ? { alignItems:"center", justifyContent:"center", background: "rgba(0,0,0,0.58)" } : null) },
    sheet:    { background:T.sheetBg, borderRadius:"20px 20px 0 0", width:"100%", paddingBottom:36,
                ...(wide ? { maxWidth:560, borderRadius:4, border:`1px solid ${T.border}`, boxShadow:"0 24px 70px rgba(0,0,0,0.5)", paddingBottom:26 } : null),
                ...fullPage() },
    handle:   wide || fullPage() ? { height:6 } : { width:36, height:4, background:T.dim, borderRadius:2, margin:"12px auto 0" },
    hdr:      { display:"flex", justifyContent:"space-between", alignItems:"center", padding: wide ? "18px 18px 10px 26px" : "16px 20px 12px" },
    /** The title in a sheet's header. */
    title:    wide ? { fontSize:27, fontWeight:500, letterSpacing:"-0.02em", lineHeight:"34px", color:T.text, minWidth:0 } : { fontSize:16, fontWeight:"700", color:T.text },
    /** The room at the sides of what is in it. */
    body:     { padding: wide ? "0 26px" : "0 20px" },
    xBtn:     { background:"transparent", border:"none", color: wide ? T.text : T.muted, cursor:"pointer", padding: wide ? 10 : 4, display:"flex" },
    lbl:      wide ? { fontSize:15, color:T.textSub, marginTop:20, marginBottom:4 }
      : { fontSize:11, color:T.muted, letterSpacing:"0.08em", textTransform:"uppercase" as const, marginTop:18, marginBottom:7 },
    // A line to write on rather than a box, as a playlist is named in the crate.
    inp:      { width:"100%", background:T.inputBg, border:"none", borderRadius:10, padding:"12px 14px", color:T.text, fontSize:15, outline:"none", boxSizing:"border-box" as const,
                ...(wide ? { background:"transparent", borderBottom:`1px solid ${T.muted}`, borderRadius:0, padding:"7px 0 9px", fontSize:20, fontFamily:"inherit" } : null) },
    photoRow: { display:"flex", alignItems:"center", background:T.inputBg, borderRadius: wide ? 4 : 10, padding:"12px 14px", cursor:"pointer" },
    saveBtn:  { width:"100%", padding:"14px", background:T.accent, color:T.playBtnFg, border:"none", borderRadius:12, fontSize:15, fontWeight:"700", cursor:"pointer",
                ...(wide ? { width:"auto", minWidth:132, minHeight:46, padding:"10px 26px", borderRadius:4, fontSize:18, fontWeight:"500", fontFamily:"inherit" } : null) },
  };
}

export const FILTER_OPTIONS: { id: FilterId; label: string }[] = [
  { id:"newest",       label:"Newest First" },
  { id:"oldest",       label:"Oldest First" },
  { id:"alphabetical", label:"A-Z"          },
  { id:"artist",       label:"Artist A-Z"   },
  { id:"favorites",    label:"Favorites"    },
];