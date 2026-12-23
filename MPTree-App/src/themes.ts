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
  // Black in quiet steps (Caelan, 22 Dec: "black mode wil ik mooier"): real
  // black under everything, a page or sheet just off it, cards a clear step
  // above that (they were the same grey, so on Audio Effects they were gone),
  // and tiles and buttons above those. Edges barely there; the words under a
  // name a step lighter than they were.
  accent:"#FFFFFF", surface:"#121212", card:"#161616", bg:"#000000",
  // textSub a step brighter than muted, as in the light palette: the second
  // line of a row has to be read, muted only has to be seen.
  muted:"#898989", dim:"#242424", border:"#232323",
  text:"#ffffff", textSub:"#a6a6a6",
  heart:"#e8445a", violet:"#7C3AED", repeat:"#0EA5E9",
  sheetBg:"#0c0c0c", overlayBg:"rgba(0,0,0,0.72)", playerBg:"#0c0c0c",
  inputBg:"#212121", chipBg:"#161616", chipBorder:"#2a2a2a", chipColor:"#d6d6d6",
  playBtnBg:"#ffffff", playBtnFg:"#000000",
  binBg:"#1a0508", binBorder:"#3a1217", sliderBg:"#303030",
};

// Every muted grey below reads at 4.5 to 1 or better on a field (inputBg), and
// textSub a step above it (22 Dec 2026; light was 2.9). Keep it so.
export const LIGHT = {
  accent:"#000000", surface:"#f5f5f5", card:"#efefef", bg:"#ffffff",
  muted:"#676767", dim:"#e0e0e0", border:"#d8d8d8",
  text:"#111111", textSub:"#5c5c5c",
  heart:"#e8445a", violet:"#7C3AED", repeat:"#0EA5E9",
  sheetBg:"#ffffff", overlayBg:"rgba(0,0,0,0.5)", playerBg:"#f9f9f9",
  inputBg:"#e8e8e8", chipBg:"#eeeeee", chipBorder:"#d8d8d8", chipColor:"#333333",
  playBtnBg:"#111111", playBtnFg:"#ffffff",
  binBg:"#fff0f2", binBorder:"#f5c0c8", sliderBg:"#cccccc",
};

export type T = typeof DARK;

// ─── SHADES (Pro) ────────────────────────────────────────────────────────────
// Other takes on the same two grounds. Each is still black and white in spirit:
// a softer dark, a warmer light, a cooler light. Only the
// neutrals move; the accent keeps inverting with the ground, and violet, rose
// and sky keep their one job each.
const DARK_SHADES: Record<DarkShade, Partial<T>> = {
  classic: {},
  // Charcoal instead of black: easier on the eyes in a lit room.
  graphite: {
    bg:"#17181b", surface:"#202125", card:"#1d1e22", playerBg:"#1b1c20", sheetBg:"#222327",
    muted:"#95969c", textSub:"#a3a4a9", dim:"#2d2e33", border:"#35363c",
    inputBg:"#2d2e33", chipBg:"#222327", chipBorder:"#35363c", chipColor:"#d2d3d8",
    sliderBg:"#35363c", overlayBg:"rgba(10,10,12,0.72)",
  },
  // Lantern: black with a green light in it. The one dark shade with a colour
  // for its accent, asked for by name, the way pink was for light.
  lantern: {
    accent:"#35e08a", bg:"#040806", surface:"#0b1410", card:"#0d1813", playerBg:"#08100c", sheetBg:"#0d1712",
    muted:"#6f9480", textSub:"#7da08d", text:"#eafff2", dim:"#16261d", border:"#1d3327",
    inputBg:"#16261d", chipBg:"#0d1712", chipBorder:"#1d3327", chipColor:"#c9e9d6",
    playBtnBg:"#35e08a", playBtnFg:"#04140b", sliderBg:"#1d3327", overlayBg:"rgba(2,8,5,0.78)",
  },
};

const LIGHT_SHADES: Record<LightShade, Partial<T>> = {
  classic: {},
  // Warm off-white, like the paper sleeve a record comes in.
  paper: {
    accent:"#1d1a15", surface:"#efe8da", card:"#ebe3d3", bg:"#f7f2e8",
    muted:"#696154", dim:"#e3dbca", border:"#d8cdb8", text:"#1d1a15", textSub:"#5e5648",
    sheetBg:"#fbf7ef", playerBg:"#f3ede1", inputBg:"#e6dece",
    chipBg:"#ece5d6", chipBorder:"#d8cdb8", chipColor:"#3a342a",
    playBtnBg:"#1d1a15", playBtnFg:"#f7f2e8", sliderBg:"#d0c5ae",
  },
  // The others are paper with a different hue: every colour keeps paper's
  // lightness and strength of tint, so they sit as quietly as it does. Built
  // in OKLCH; stone carries about half the tint, a cool grey rather than blue.
  stone: {
    accent:"#181b1d", surface:"#e3e9f0", card:"#dee5ec", bg:"#eff3f8",
    muted:"#5d6369", dim:"#d5dde5", border:"#c6cfd9", text:"#181b1d", textSub:"#51585e",
    sheetBg:"#f4f8fc", playerBg:"#e9eef4", inputBg:"#d9e0e7",
    chipBg:"#e0e6ed", chipBorder:"#c6cfd9", chipColor:"#31353a",
    playBtnBg:"#181b1d", playBtnFg:"#eff3f8", sliderBg:"#bdc7d2",
  },
  // Pastel pink, the one exception: the same lightness as paper but about
  // two and a half times the tint on the light surfaces, asked for by name.
  pink: {
    accent:"#20181b", surface:"#ffdcea", card:"#ffd5e6", bg:"#ffeaf4",
    muted:"#7b5664", dim:"#fdccde", border:"#f7bbd1", text:"#20181b", textSub:"#645057",
    sheetBg:"#fff0f8", playerBg:"#ffe3ef", inputBg:"#fed0e1",
    chipBg:"#ffd8e7", chipBorder:"#f7bbd1", chipColor:"#403035",
    playBtnBg:"#20181b", playBtnFg:"#ffeaf4", sliderBg:"#f1b1c9",
  },
  sage: {
    accent:"#181c17", surface:"#e2ece0", card:"#dce8d9", bg:"#eef5ec",
    muted:"#5b6559", dim:"#d4e0d1", border:"#c4d4c1", text:"#181c17", textSub:"#505a4e",
    sheetBg:"#f4f9f2", playerBg:"#e8f1e6", inputBg:"#d7e3d4",
    chipBg:"#dee9dc", chipBorder:"#c4d4c1", chipColor:"#30372e",
    playBtnBg:"#181c17", playBtnFg:"#eef5ec", sliderBg:"#bbccb7",
  },
  // Lantern's green, as a ground. Only a header card wears it (the Lantern
  // page), which is why it is not among the colours of the app.
  lantern: {
    accent:"#04140b", surface:"#2ed07e", card:"#2bca79", bg:"#35e08a",
    muted:"#0a4e2e", dim:"#27bd71", border:"#1fae65", text:"#04140b", textSub:"#094226",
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

export function makeSH(T: T): Record<string, React.CSSProperties> {
  return {
    overlay:  { position:"fixed", inset:0, background:T.overlayBg, zIndex:400, display:"flex", alignItems:"flex-end" },
    sheet:    { background:T.sheetBg, borderRadius:"20px 20px 0 0", width:"100%", paddingBottom:36 },
    handle:   { width:36, height:4, background:T.dim, borderRadius:2, margin:"12px auto 0" },
    hdr:      { display:"flex", justifyContent:"space-between", alignItems:"center", padding:"16px 20px 12px" },
    xBtn:     { background:"transparent", border:"none", color:T.muted, cursor:"pointer", padding:4, display:"flex" },
    lbl:      { fontSize:11, color:T.muted, letterSpacing:"0.08em", textTransform:"uppercase" as const, marginTop:18, marginBottom:7 },
    inp:      { width:"100%", background:T.inputBg, border:"none", borderRadius:10, padding:"12px 14px", color:T.text, fontSize:15, outline:"none", boxSizing:"border-box" as const },
    photoRow: { display:"flex", alignItems:"center", background:T.inputBg, borderRadius:10, padding:"12px 14px", cursor:"pointer" },
    saveBtn:  { width:"100%", padding:"14px", background:T.accent, color:T.playBtnFg, border:"none", borderRadius:12, fontSize:15, fontWeight:"700", cursor:"pointer" },
  };
}

export const FILTER_OPTIONS: { id: FilterId; label: string }[] = [
  { id:"newest",       label:"Newest First" },
  { id:"oldest",       label:"Oldest First" },
  { id:"alphabetical", label:"A-Z"          },
  { id:"artist",       label:"Artist A-Z"   },
  { id:"favorites",    label:"Favorites"    },
];