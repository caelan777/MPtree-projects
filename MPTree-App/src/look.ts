import { createContext, useContext, useSyncExternalStore } from "react";
import { Preferences } from "@capacitor/preferences";
import { cleanSetups, setupById, type StickerSetup } from "./stickers";
import { XMAS_RECORDS, isXmasRecord, xmasOpened, limitedOpen, limitedKept, type XmasRecord } from "./xmas";

// ─── LOOK ────────────────────────────────────────────────────────────────────
// The Pro personalisation: which shade of dark and of light, what colour the
// header card is in each, which record, which app icon. One small store rather
// than a row of useStates in App.tsx, because the record lives three components
// down (PlayerExpandSheet, SpinningDisc) and the loading screen reads it too.
//
// Dark mode and light mode are personalised separately: each has its own shade,
// its own header card and its own record, so switching modes switches the
// whole look. The app icon is one for both.

/** The records of the Aviela style, drawn in flowers.ts. */
export const FLOWER_RECORDS = ["lily", "daisy", "bloom", "blossom", "lines", "wreath", "petals", "ditsy", "bouquet", "dahlia", "oxeye", "night", "branch", "posy"] as const;
export type FlowerRecord = typeof FLOWER_RECORDS[number];
export const isFlowerRecord = (v: string): v is FlowerRecord => (FLOWER_RECORDS as readonly string[]).includes(v);
/** The records of the Lantern style, drawn in lantern.ts. */
export const LANTERN_RECORDS = ["lantern", "lantern-rings", "lantern-core", "lantern-dash", "lantern-solid", "lantern-burst"] as const;
export type LanternRecord = typeof LANTERN_RECORDS[number];
export const isLanternRecord = (v: string): v is LanternRecord => (LANTERN_RECORDS as readonly string[]).includes(v);
export type VinylSkin  = "classic" | "white" | "smoke" | "marble" | LanternRecord | FlowerRecord | XmasRecord;
/** How the app itself wears flowers: not at all, or one of Aviela's ways. */
export const FLOWER_KINDS = ["sprig", "garland", "mark", "bloom", "vine", "corners", "confetti", "lines", "daisies", "meadow"] as const;
export type AvielaFlowers = typeof FLOWER_KINDS[number];
const isAvielaFlowers = (v: string): v is AvielaFlowers => (FLOWER_KINDS as readonly string[]).includes(v);
/** What Aviela draws on the app, or nothing. */
export type Flowers    = "none" | AvielaFlowers;
export type DarkShade  = "classic" | "graphite" | "lantern";
/** "lantern" is only ever a header card: the green one on the Lantern page. */
export type LightShade = "classic" | "paper" | "stone" | "pink" | "sage" | "lantern";
// The two Verkuijl owls, close up (Caelan, 16 Dec: icons 1 and 2 of the board).
export const APP_ICONS = ["classic", "light", "vinyl", "stamp", "aviela", "lantern", "xmas", "owl", "owlink"] as const;
export type AppIcon    = typeof APP_ICONS[number];
/** The header card follows the app ("default") or wears any shade of either
 *  mode, so a light card on a dark app is allowed. */
export type CardShade  = "default" | `dark:${DarkShade}` | `light:${LightShade}`;
/** How the player shows what plays: the record, the cover large (the MPTree
 *  mark for a song without one), or only the words. Test build 127 had a
 *  turntable too; Caelan took it out again. */
export const PLAYER_STYLES = ["record", "cover", "text"] as const;
export type PlayerStyle = typeof PLAYER_STYLES[number];
/** The timeline in the player, picked on the Player page. The line is free,
 *  the others are Pro. */
export const TIMELINES = ["line", "thick", "wave", "dots", "ruler", "thumb", "ring"] as const;
export type TimelineKind = typeof TIMELINES[number];

// ─── THE THREE WORLDS ────────────────────────────────────────────────────────
// Aviela and Lantern are styles of their own: each brings everything, and
// keeps what was last picked inside it (look.aviela, look.lantern). Everything
// under the Custom heading of Personalise is the third: one world too, not a
// pile of loose picks. Which of the three is on is `env`. While Aviela or
// Lantern is on, what Custom was set to waits in `custom`, so coming back
// brings it all back. Until test build 128 the style was worked out from the
// colour and the record instead, so a Lantern record picked on its own turned
// Lantern on.
// Christmas (xmas.ts) is a fourth since December 2026: it comes out of the
// Christmas present and has its own records, the hat (on the mark, or put down
// by hand as a sticker), snow and an icon.
export type StyleEnv = "custom" | "aviela" | "lantern" | "xmas";
export const STYLE_ENVS: readonly StyleEnv[] = ["custom", "aviela", "lantern", "xmas"];

/** The header cards Lantern comes with: its own dark green, green, black or white. */
export const LANTERN_CARDS: readonly CardShade[] = ["dark:lantern", "light:lantern", "dark:classic", "light:classic"];
/** A colour of the app with its mode, written the way a header card's is. */
export type AppColour = Exclude<CardShade, "default">;
/** The colours Lantern can be worn on: black, white and paper. Paper first
 *  picked, since October 2026; until then it was every colour and a dark
 *  green of its own. */
export const LANTERN_COLOURS: readonly AppColour[] = ["dark:classic", "light:classic", "light:paper"];
/** The header cards Aviela comes with: white, pink or black. */
export const AVIELA_CARDS: readonly CardShade[] = ["light:classic", "light:pink", "dark:classic"];

/** Aviela's page. Its flowers stack the way Custom's do (Caelan, 16 Dec):
 *  `worn` is every ready-made way that is on, and `own` whether the setup in
 *  `stickers` is on with them. `flowers` is what a build from before reads:
 *  the first one worn, or "custom" for the own setup alone. */
export type AvielaLook = {
  record: FlowerRecord; flowers: AvielaFlowers | "custom"; card: CardShade; stickers: string | null;
  worn: AvielaFlowers[]; own: boolean;
};
/** Aviela's page with `flowers` written for builds from before. */
export const avielaWith = (a: AvielaLook, change: Partial<AvielaLook>): AvielaLook => {
  const n = { ...a, ...change };
  return { ...n, flowers: n.worn[0] ?? (n.own ? "custom" : "sprig") };
};

export type Look = {
  vinylDark: VinylSkin;
  vinylLight: VinylSkin;
  dark: DarkShade;
  light: LightShade;
  cardDark: CardShade;
  cardLight: CardShade;
  icon: AppIcon;
  flowers: Flowers;
  /** More of Aviela's ready-made ways, worn along with `flowers` (Custom's
   *  Stickers page; Caelan, 9 Dec: one at a time was not enough). Never holds
   *  `flowers` itself, and empty while that is "none". A build from before
   *  reads `flowers` alone, and shows the first one. See wornFlowers. */
  moreFlowers: AvielaFlowers[];
  /** What was last picked on the Aviela page, so coming back to the style
   *  brings back the same record, the same flowers and the same header card. */
  aviela: AvielaLook;
  /** And the same for the Lantern page: its record, its header card and the
   *  colour of the app under them. */
  lantern: { record: LanternRecord; card: CardShade; colour: AppColour };
  /** And for the Christmas page: its record, whether it snows in the app, and
   *  where the hat is: on the mark, or put down by hand ("custom", a setup of
   *  Christmas's own in `stickers`). */
  xmas: { record: XmasRecord; snow: boolean; hat: "logo" | "custom"; stickers: string | null };
  /** Tapping the record in the player turns it into a picture disc of the
   *  cover. Free, and remembered. */
  photoDisc: boolean;
  /** How the player shows what plays (the Player page). */
  playerStyle: PlayerStyle;
  timeline: TimelineKind;
  /** The sticker setup that is on (stickers.ts), or none. In Custom it can be
   *  worn with one of Aviela's ready-made ways and the hat at once (Caelan,
   *  9 Dec: a sticker added must not take the ready-made ones away). */
  stickers: string | null;
  /** Custom's ready-made Christmas hat: the hat on the mark, as Christmas
   *  wears it. Free, like Christmas's own. Only read while Custom is on. */
  hat: boolean;
  /** The setups the person saved under a name, Custom's and Aviela's apart. */
  stickerSetups: StickerSetup[];
  /** Which world is on: Custom, Aviela, Lantern or Christmas. */
  env: StyleEnv;
  /** What Custom was set to, kept while another world is on. */
  custom: CustomLook;
};

/** Custom's own picks: everything under the Custom heading, and the mode its
 *  colours were in. */
export type CustomLook = {
  dark: DarkShade; light: LightShade; mode: "dark" | "light";
  cardDark: CardShade; cardLight: CardShade;
  vinylDark: VinylSkin; vinylLight: VinylSkin;
  icon: AppIcon; playerStyle: PlayerStyle; timeline: TimelineKind;
  flowers: Flowers; moreFlowers: AvielaFlowers[]; stickers: string | null; hat: boolean;
};
export const DEFAULT_CUSTOM: CustomLook = {
  dark: "classic", light: "classic", mode: "dark", cardDark: "default", cardLight: "default",
  vinylDark: "classic", vinylLight: "classic", icon: "classic", playerStyle: "record", timeline: "line",
  flowers: "none", moreFlowers: [], stickers: null, hat: false,
};
/** Custom's picks as the look wears them now. */
export const customOf = (l: Look, mode: "dark" | "light"): CustomLook => ({
  dark: l.dark, light: l.light, mode, cardDark: l.cardDark, cardLight: l.cardLight,
  vinylDark: l.vinylDark, vinylLight: l.vinylLight, icon: l.icon, playerStyle: l.playerStyle, timeline: l.timeline,
  flowers: l.flowers, moreFlowers: l.moreFlowers, stickers: l.stickers, hat: l.hat,
});

/** Every one of Aviela's ready-made ways that is on, in the order put on. */
export const wornFlowers = (l: { flowers: Flowers; moreFlowers?: readonly AvielaFlowers[] }): AvielaFlowers[] =>
  l.flowers === "none" ? [] : [l.flowers, ...(l.moreFlowers ?? []).filter(k => k !== l.flowers)];
/** The look's two fields for these ready-made ways: the first, and the rest. */
export const flowersOf = (list: readonly AvielaFlowers[]): { flowers: Flowers; moreFlowers: AvielaFlowers[] } => {
  const one = [...new Set(list)];
  return { flowers: one[0] ?? "none", moreFlowers: one.slice(1) };
};
const flowerList = (v: unknown): AvielaFlowers[] =>
  Array.isArray(v) ? v.filter((k): k is AvielaFlowers => typeof k === "string" && isAvielaFlowers(k)) : [];

/** Whether the hat sits on the mark: Christmas's own, or Custom's ready-made
 *  one. Aviela's one flower on the mark takes that place, so then it does not. */
export const hatOnMark = (l: Look): boolean =>
  !wornFlowers(l).includes("mark") && ((l.env === "xmas" && l.xmas.hat === "logo") || (l.env === "custom" && l.hat));

export const DEFAULT_LOOK: Look = {
  vinylDark: "classic", vinylLight: "classic", dark: "classic", light: "classic",
  cardDark: "default", cardLight: "default", icon: "classic", photoDisc: true,
  flowers: "none", moreFlowers: [], aviela: { record: "lily", flowers: "sprig", card: "light:classic", stickers: null, worn: ["sprig"], own: false },
  lantern: { record: "lantern", card: "dark:lantern", colour: "light:paper" },
  xmas: { record: "xmas-red", snow: false, hat: "logo", stickers: null },
  playerStyle: "record", timeline: "line", stickers: null, hat: false, stickerSetups: [],
  env: "custom", custom: DEFAULT_CUSTOM,
};

/** What anyone gets without Pro. */
export const FREE = { vinyl: "classic", dark: "classic", light: "classic", card: "default", icon: "classic" } as const;

/** Christmas is theirs: the present was opened on this phone, or the look
 *  (from the account, on another phone) already wears it. */
// From Boxing Day the Christmas style is everyone's, present or not (1.7.19).
export const ownsXmas = (): boolean => xmasOpened() || look.env === "xmas" || Date.now() >= new Date(2026, 11, 26).getTime();

/** The records anyone may have: the black one, the white one that goes with
 *  the White style, which is free as a whole, and the red Christmas one once
 *  the present is open. The green Christmas one is Pro. */
/** The icons anyone may have: the plain one, and Christmas's own once the
 *  present is open (free, Caelan 3 Dec, not part of the limited edition). */
export const isFreeIcon = (i: AppIcon): boolean => i === FREE.icon || (i === "xmas" && ownsXmas());

export const isFreeVinyl = (v: VinylSkin): boolean => v === "classic" || v === "white" || (v === "xmas-red" && ownsXmas())
  || (v === "xmas-green" && limitedKept());

const KEY = "mptree_look";
const COVER_KEY = "mptree_cover_disc";

// The saved look, and while the Personalise sheet is open, a preview of what is
// being tried. Without Pro anything can be tried; the preview is dropped when
// the sheet closes, unless Pro is bought first.
let look: Look = DEFAULT_LOOK;
let preview: Look | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());
const snapshot = () => preview ?? look;
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

// Since 11 Dec only Personalise shows what is being tried. The app keeps the
// look that was applied until Apply: changing the whole app on every tap made
// Settings flicker, the music stutter and the preview lag (Caelan, 11 Dec).
// Personalise is drawn inside a LookScope with `preview`, and with the mode
// being tried; everything else reads the applied look.
export const LookScope = createContext<{ preview: boolean; mode?: "dark" | "light" }>({ preview: false });
const appliedSnapshot = () => look;

export function useLook(): Look {
  const scope = useContext(LookScope);
  const snap = scope.preview ? snapshot : appliedSnapshot;
  return useSyncExternalStore(subscribe, snap, snap);
}

/** What is being tried, or the applied look: for App, outside the scope. */
export function usePreviewLook(): Look {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

export function getLook(): Look { return preview ?? look; }

// Which mode the app is in, so the record can follow it. App.tsx keeps it set.
let mode: "dark" | "light" = "dark";
const modeSnapshot = () => mode;
export function setLookMode(next: "dark" | "light"): void {
  if (next === mode) return;
  mode = next;
  emit();
}
/** The record for the mode the app is in. */
export function useVinyl(): VinylSkin {
  const l = useLook();
  const scope = useContext(LookScope);
  const g = useSyncExternalStore(subscribe, modeSnapshot, modeSnapshot);
  const m = scope.mode ?? g;
  return m === "dark" ? l.vinylDark : l.vinylLight;
}
export function isPreviewing(): boolean { return preview !== null; }

export async function loadLook(): Promise<Look> {
  try {
    const { value } = await Preferences.get({ key: KEY });
    if (value) {
      const stored = JSON.parse(value);
      look = { ...DEFAULT_LOOK, ...stored };
      // Test builds before 10 had one record for both modes.
      if (typeof stored.vinyl === "string" && !stored.vinylDark) look = { ...look, vinylDark: stored.vinyl, vinylLight: stored.vinyl };
      // Picture disc used to be one of the records; it is the tap now.
      if ((stored.vinyl as string) === "picture") look = { ...look, photoDisc: true };
      for (const k of ["vinylDark", "vinylLight"] as const) {
        if (!(["classic", "white", "smoke", "marble"] as string[]).includes(look[k]) && !isFlowerRecord(look[k]) && !isLanternRecord(look[k]) && !isXmasRecord(look[k])) look = { ...look, [k]: "classic" };
      }
      // Test build 38 had light on the card for Lantern; that is gone.
      if (look.flowers !== "none" && !isAvielaFlowers(look.flowers)) look = { ...look, flowers: "none" };
      // The ones worn along with it. "none" there is everything off, as a
      // build from before that took them off would have left it.
      look = { ...look, ...flowersOf(look.flowers === "none" ? [] : [look.flowers, ...flowerList(look.moreFlowers)]) };
      // Test build 35 had two kinds that are gone, and no card of Aviela's own.
      {
        // Only these three: test build 62 also kept flowers placed by hand.
        const a = { ...DEFAULT_LOOK.aviela, ...look.aviela };
        const ok = isFlowerRecord(a.record) && (isAvielaFlowers(a.flowers) || a.flowers === "custom") && AVIELA_CARDS.includes(a.card);
        const stickers = typeof a.stickers === "string" ? a.stickers : null;
        // Before 16 Dec one way at a time: that one, or the own setup alone.
        const stored = look.aviela as Partial<AvielaLook>;
        const worn = Array.isArray(stored.worn) ? flowerList(stored.worn) : isAvielaFlowers(a.flowers) ? [a.flowers] : [];
        const own = typeof stored.own === "boolean" ? stored.own : a.flowers === "custom";
        look = { ...look, aviela: ok ? avielaWith({ record: a.record, flowers: a.flowers, card: a.card, stickers, worn, own: own && !!stickers }, {}) : DEFAULT_LOOK.aviela };
      }
      {
        const l = { ...DEFAULT_LOOK.lantern, ...look.lantern };
        const ok = isLanternRecord(l.record) && LANTERN_CARDS.includes(l.card);
        // A colour Lantern no longer has (all the others, and its own dark
        // green) becomes paper; the record and the card stay as they were.
        const colour = LANTERN_COLOURS.includes(l.colour) ? l.colour : DEFAULT_LOOK.lantern.colour;
        look = { ...look, lantern: ok ? { record: l.record, card: l.card, colour } : DEFAULT_LOOK.lantern };
      }
      {
        const x = { ...DEFAULT_LOOK.xmas, ...look.xmas };
        const stickers = typeof x.stickers === "string" ? x.stickers : null;
        look = { ...look, xmas: { record: isXmasRecord(x.record) ? x.record : DEFAULT_LOOK.xmas.record, snow: x.snow === true, hat: x.hat === "custom" ? "custom" : "logo", stickers } };
      }
      delete (look as Partial<Record<"vinyl", unknown>>).vinyl;
      // Test builds 113 and 114 had Liquid Glass; it is gone again.
      delete (look as Partial<Record<"glass" | "glassLook", unknown>>).glass;
      delete (look as Partial<Record<"glass" | "glassLook", unknown>>).glassLook;
      // Test builds 2 and 3 had plum and pink for dark mode, and there was an
      // AMOLED black until October 2026, and Lantern's own dark green until
      // later that month: black is the nearest to all of them.
      if (!(["classic", "graphite"] as string[]).includes(look.dark)) look = { ...look, dark: "classic" };
      for (const k of ["cardDark", "cardLight"] as const) {
        if (String(look[k]) === "dark:amoled") look = { ...look, [k]: "dark:classic" };
        if (/^dark:(purple|pink)$/.test(String(look[k]))) look = { ...look, [k]: "default" };
      }
      if (!(APP_ICONS as readonly string[]).includes(look.icon)) look = { ...look, icon: "classic" };
      if (!(PLAYER_STYLES as readonly string[]).includes(look.playerStyle)) look = { ...look, playerStyle: "record" };
      if (!(TIMELINES as readonly string[]).includes(look.timeline)) look = { ...look, timeline: "line" };
      look = { ...look, stickerSetups: cleanSetups(look.stickerSetups) };
      if (look.stickers !== null && (typeof look.stickers !== "string" || !setupById(look.stickers, look.stickerSetups))) look = { ...look, stickers: null };
      if (look.hat !== true) look = { ...look, hat: false };
      // Christmas's hats by hand need their setup; without it the hat is on the mark.
      if (look.xmas.stickers !== null && !setupById(look.xmas.stickers, look.stickerSetups)) look = { ...look, xmas: { ...look.xmas, hat: "logo", stickers: null } };
      // Which world: kept, or for a look saved before test build 128 worked
      // out the way it used to be (pink with flowers is Aviela, a Lantern
      // record without them is Lantern).
      {
        let env: StyleEnv = (STYLE_ENVS as readonly string[]).includes(stored.env) ? stored.env : "custom";
        if (stored.env === undefined) {
          const aviela = look.light === "pink" && look.flowers !== "none";
          const lantern = !aviela && look.flowers === "none" && (isLanternRecord(look.vinylDark) || isLanternRecord(look.vinylLight));
          env = aviela ? "aviela" : lantern ? "lantern" : "custom";
        }
        const fromNow = env === "custom" ? customOf(look, "dark") : DEFAULT_CUSTOM;
        look = { ...look, env, custom: cleanCustom(stored.custom, fromNow) };
      }
      // The first test build had one card skin (glass, line...) for both modes.
      if (typeof look.cardDark !== "string" || !/^(default|dark:|light:)/.test(look.cardDark)) look = { ...look, cardDark: "default" };
      if (typeof look.cardLight !== "string" || !/^(default|dark:|light:)/.test(look.cardLight)) look = { ...look, cardLight: "default" };
    }
  } catch { /* a broken entry just means the default look */ }
  // Since November 2026 a song's cover fills the record, for everyone once:
  // before, the picture disc was off until the record was tapped.
  try {
    if (!(await Preferences.get({ key: COVER_KEY })).value) {
      Preferences.set({ key: COVER_KEY, value: "1" }).catch(() => {});
      if (!look.photoDisc) saveLook({ photoDisc: true });
    }
  } catch { /* stays as it was */ }
  emit();
  return look;
}

const VINYL_IDS = ["classic", "white", "smoke", "marble"];
const isVinyl = (v: unknown): v is VinylSkin => typeof v === "string" && (VINYL_IDS.includes(v) || isFlowerRecord(v) || isLanternRecord(v) || isXmasRecord(v));
const isCard = (v: unknown): v is CardShade => typeof v === "string" && /^(default|dark:(classic|graphite|lantern)|light:(classic|paper|stone|pink|sage|lantern))$/.test(v);
/** Custom's picks read back from storage; what is missing or broken comes
 *  from `fallback`. */
function cleanCustom(v: unknown, fallback: CustomLook): CustomLook {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const pickOf = <K extends keyof CustomLook>(k: K, ok: (x: unknown) => boolean): CustomLook[K] => (ok(o[k]) ? o[k] as CustomLook[K] : fallback[k]);
  const flowers = pickOf("flowers", x => x === "none" || isAvielaFlowers(String(x)));
  const more = Array.isArray(o.moreFlowers) ? flowerList(o.moreFlowers) : fallback.moreFlowers;
  return {
    dark: pickOf("dark", x => x === "classic" || x === "graphite"),
    light: pickOf("light", x => typeof x === "string" && ["classic", "paper", "stone", "pink", "sage"].includes(x)),
    mode: pickOf("mode", x => x === "dark" || x === "light"),
    cardDark: pickOf("cardDark", isCard), cardLight: pickOf("cardLight", isCard),
    vinylDark: pickOf("vinylDark", isVinyl), vinylLight: pickOf("vinylLight", isVinyl),
    icon: pickOf("icon", x => (APP_ICONS as readonly unknown[]).includes(x)),
    playerStyle: pickOf("playerStyle", x => (PLAYER_STYLES as readonly unknown[]).includes(x)),
    timeline: pickOf("timeline", x => (TIMELINES as readonly unknown[]).includes(x)),
    ...flowersOf(flowers === "none" ? [] : [flowers, ...more]),
    stickers: pickOf("stickers", x => x === null || typeof x === "string"),
    hat: pickOf("hat", x => typeof x === "boolean"),
  };
}

/** The records a swipe on the player's record goes through: the free ones,
 *  and with Pro every record, Lantern's too unless it is shut. The Christmas
 *  ones once the present is open: the red one free, the green one with Pro. */
export function swipeRecords(pro: boolean): VinylSkin[] {
  // The green one is the limited edition: Pro, in the Christmas days or kept from them.
  const xmas: VinylSkin[] = ownsXmas() ? ((pro && limitedOpen()) || limitedKept() ? [...XMAS_RECORDS] : ["xmas-red"]) : [];
  if (!pro) return ["classic", "white", ...xmas];
  return ["classic", "white", "smoke", "marble", ...FLOWER_RECORDS, ...(lanternLockDays() > 0 ? [] : LANTERN_RECORDS), ...xmas];
}

export function saveLook(patch: Partial<Look>): Look {
  look = { ...look, ...patch };
  // Something kept while trying other things stays part of the preview too.
  if (preview) preview = { ...preview, ...patch };
  Preferences.set({ key: KEY, value: JSON.stringify(look) }).catch(() => {});
  emit();
  return look;
}

/** Shows a change without keeping it. */
export function previewLook(patch: Partial<Look>): void {
  preview = { ...(preview ?? look), ...patch };
  emit();
}

/** Keeps what is being previewed, once it may be kept (Pro was bought). */
export function keepPreview(): void {
  if (!preview) return;
  const kept = preview;
  preview = null;
  saveLook(kept);
}

/** Drops what was being tried. */
export function endPreview(): void {
  if (!preview) return;
  preview = null;
  emit();
}

// The Personalise page's own step back, out of a style's page, while it has
// one. The phone's back button asks here before it closes the page.
// It answers whether it took the step itself; when it did not, the page closes.
let back: (() => boolean) | null = null;
export function setLookBack(step: (() => boolean) | null): void { back = step; }
/** True when the page took the step back itself. */
export function lookBack(): boolean {
  return back ? back() : false;
}

/** Whether what is on show differs from what was applied. */
export function hasLookChanges(): boolean {
  return preview !== null && JSON.stringify(preview) !== JSON.stringify(look);
}

/** Christmas's hats put down by hand: free, like the hat on the mark. */
function onlyHats(l: Look): boolean {
  const set = setupById(l.stickers, l.stickerSetups);
  return l.env === "xmas" && l.xmas.hat === "custom" && !!set && set.env === "xmas" && set.items.every(i => i.k === "hat");
}

/** Whether a look is made of free things only, so it can be kept without Pro. */
export function isFreeLook(l: Look): boolean {
  return l.dark === FREE.dark && l.light === FREE.light && l.cardDark === FREE.card && l.cardLight === FREE.card
    && isFreeVinyl(l.vinylDark) && isFreeVinyl(l.vinylLight) && !wornFlowers(l).length && isFreeIcon(l.icon)
    && l.playerStyle === "record" && l.timeline === "line" && (l.stickers === null || onlyHats(l))
    // Snow in the app is a Pro part of Christmas.
    && !(l.env === "xmas" && l.xmas.snow && !limitedKept());
}

// ─── Lantern's question ──────────────────────────────────────────────────────
// Putting Lantern on the first time asks one thing first (LanternGate), once
// only. Whoever answers that they are afraid cannot wear it for a week. Kept on this device only: it is
// a moment, not a setting, and has no business following the account around.
const AFRAID_KEY = "mptree_lantern_afraid";
const AFRAID_DAYS = 7;
const ASKED_KEY = "mptree_lantern_asked";
let asked = false;
const DAY_MS = 24 * 60 * 60 * 1000;
let afraidUntil = 0;

/** How many days Lantern is still shut for; 0 when it is open. */
export function lanternLockDays(): number {
  return Math.max(0, Math.ceil((afraidUntil - Date.now()) / DAY_MS));
}
export async function loadLanternLock(): Promise<number> {
  try {
    const { value } = await Preferences.get({ key: AFRAID_KEY });
    afraidUntil = Number(value) || 0;
    asked = (await Preferences.get({ key: ASKED_KEY })).value === "1";
  } catch { /* open, then */ }
  return lanternLockDays();
}
export function lockLantern(): number {
  afraidUntil = Date.now() + AFRAID_DAYS * DAY_MS;
  Preferences.set({ key: AFRAID_KEY, value: String(afraidUntil) }).catch(() => {});
  return lanternLockDays();
}
/** Whether the ring has asked already. It asks once. */
export function lanternAsked(): boolean { return asked; }
export function markLanternAsked(): void {
  asked = true;
  Preferences.set({ key: ASKED_KEY, value: "1" }).catch(() => {});
}
/** Open again, and ready to be asked again: for test builds. */
export function unlockLantern(): void {
  afraidUntil = 0;
  asked = false;
  Preferences.remove({ key: AFRAID_KEY }).catch(() => {});
  Preferences.remove({ key: ASKED_KEY }).catch(() => {});
}

/** Losing Pro (a refund, or locking a test build again) puts the free look
 *  back. The picture disc tap is free, so it stays as it was. */
export function resetLook(): void {
  preview = null;
  // The white record is free, so it is not taken off either.
  const kept = (v: VinylSkin): VinylSkin => (isFreeVinyl(v) ? v : DEFAULT_LOOK.vinylDark);
  const keptXmas = (v: VinylSkin): VinylSkin => (isXmasRecord(v) && isFreeVinyl(v) ? v : "xmas-red");
  // Saved sticker setups stay, only taken off. The hat is free, so it stays.
  saveLook({ ...DEFAULT_LOOK, vinylDark: kept(look.vinylDark), vinylLight: kept(look.vinylLight), photoDisc: look.photoDisc,
    stickerSetups: look.stickerSetups, hat: look.hat,
    custom: { ...DEFAULT_CUSTOM, vinylDark: kept(look.vinylDark), vinylLight: kept(look.vinylLight), hat: look.custom.hat },
    // Christmas is free as a style: it stays on, red, without snow, unless
    // the limited edition was kept (xmas.ts).
    ...(look.env === "xmas" ? {
      env: "xmas" as const, vinylDark: keptXmas(look.vinylDark), vinylLight: keptXmas(look.vinylLight),
      icon: look.icon === "xmas" ? "xmas" as const : FREE.icon,
      xmas: { ...look.xmas, record: limitedKept() ? look.xmas.record : "xmas-red" as const, snow: limitedKept() && look.xmas.snow },
      stickers: look.xmas.hat === "custom" ? look.xmas.stickers : null,
    } : {}) });
}
