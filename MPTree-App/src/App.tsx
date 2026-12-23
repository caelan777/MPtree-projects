import React, { Activity, startTransition, useEffect, useLayoutEffect, useState, useRef, useCallback, useMemo } from "react";
import { holdForMotion } from "./motion";
import { viewW, sideW, applyColumn, sideOnRight, setSideOnRight } from "./utils";
import { SidePlayer } from "./components/SidePlayer";
import { createPortal, flushSync } from "react-dom";
import { App as CapApp } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { Preferences } from "@capacitor/preferences";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { StatusBar, Style } from "@capacitor/status-bar";
import { Logo } from "./components/Logo";

import type { Song, SongMeta, PlayMode, FilterId, Theme } from "./types";
import { makeCutId } from "./types";
import { FILTER_OPTIONS, CHROME_MOTION, TAB_MS, TAB_MOTION, paletteFor, cardPalette, isDarkPalette, DARK } from "./themes";
import { IC } from "./components/Icons";
import { AlbumArt } from "./components/AlbumArt";
import { setHiddenArt } from "./artCache";
import { LayoutIcon, LIST_LAYOUTS, layoutName, isListLayout, type ListLayout } from "./components/LayoutIcon";
import { Toast, type ToastAction } from "./components/Toast";
import { VolumeHud } from "./components/VolumeHud";
import { EditSheet, type SongEdit } from "./components/EditSheet";
import { SongMenuSheet } from "./components/SongMenuSheet";
import { AddToPlaylistSheet } from "./components/AddToPlaylistSheet";
import { BulkEditSheet, type BulkEdit } from "./components/BulkEditSheet";
import { LyricsSheet } from "./components/LyricsSheet";
import { PlayerExpandSheet } from "./components/PlayerExpandSheet";
import { Marquee } from "./components/Marquee";
import { ConfirmSheet } from "./components/ConfirmSheet";
import { MusicHint, MusicHowSheet, HintBalloon } from "./components/MusicHint";
import { countDaily, countFirstLibrary } from "./counter";
import { shrinkCovers } from "./covers";
import { SettingsSheet, type UiSize } from "./components/SettingsSheet";
import { WelcomeScreen, type MusicAccess } from "./components/WelcomeScreen";
import { Switch } from "./components/Switch";
import { applyLang, isLang, t, tn, fmtBytes, type LangPref } from "./i18n";
import { BinView } from "./components/BinView";
import { PageExit } from "./components/FullPage";
import { MultiSelectBar, SelectCheck, SELECT_TOP_H, SELECT_BOTTOM_H } from "./components/MultiSelectBar";
import { LoadingScreen } from "./components/LoadingScreen";
import { readStart, saveStart } from "./startLook";
import { ProSheet, type ProFrom } from "./components/ProSheet";
import { ListenCard } from "./components/ListenCard";
import { useListenCard, loadListen, setListening, closeListenCard } from "./listen";
import { loadUsage } from "./usage";
import { AdDayPrompt, type AdDayStage } from "./components/AdDayPrompt";
import { LookSheet, CutTrackSheet, EQSheet, preloadSheets, lookReady, loadLookSheet } from "./lazySheets";
import { NextUpPanel } from "./components/NextUpPanel";
import { groundFlowersOf, cardFlowers, cornerFlowers, logoFlower, toneOf, AVIELA_PINK, type Tone } from "./flowers";
import { StickerLayer } from "./components/Stickers";
import { setupById } from "./stickers";
import { loadWidget, sendWidgetPalette, sendWidgetRecord, sendWidgetPro } from "./widget";
import { lanternBackdrop } from "./lanternFigure";
import { LANTERN_GREEN, lanternAccent } from "./lantern";
import { CleanupSheet } from "./components/CleanupSheet";
import { CleanupCard } from "./components/CleanupCard";
import { AccountSheet } from "./components/AccountSheet";
import {
  prepareSync, initSync, syncChanged, useSync, beforeDeleteForever, deleteWarnings, restoreDeleted, claimSongs, ROOM_MARGIN, type Host,
} from "./sync/engine";
import { findSuspects, findTwins } from "./cleanup";
import { loadXmas, usePresentWaiting, markXmasOpened, claimLimited, XMAS } from "./xmas";
import { PresentUnwrap, AppSnow } from "./components/Xmas";
import { LibMenu, menuCard, menuRow, MenuTick, MENU_KEYFRAMES } from "./components/LibraryRows";
import { LIB_MODES, LIB_MODE_KEY, HIDDEN_FOLDERS_KEY, isLibMode, parseHidden, withoutHidden, folderName, type LibMode } from "./library";
import { HeaderHat } from "./components/XmasArt";
import { startReview, reviewSongPlayed } from "./review";
import { useBackground, loadBackground, STRENGTH_MAX } from "./background";
import { useLook, LookScope, loadLook, saveLook, endPreview, setLookMode, getLook, lookBack, hatOnMark, wornFlowers } from "./look";
import { usePro, loadPro, useAdDay, notNowAdDay, watchAdForPro, adFailText, adOkText } from "./pro";
import { OnboardingOverlay } from "./components/OnboardingOverlay";
import { isMissingArtist, extractDominantColor, indexById, whenQuiet }  from "./utils";
import { planPlayNext, mergePins } from "./queue";
import { PlaylistsView }    from "./components/PlaylistsView";
import { DiscoverView, DiscoverIcon, NewBadge, WALL_MS, WALL_ON } from "./components/DiscoverView";
import { artDataUrl, forgetSaved, baseName, type FreeTrack } from "./discover";
import { Capacitor } from "@capacitor/core";
import { BackupPage } from "./components/BackupPage";
import { restoreOf, songIdsFor, backupBytes, backOf, pickText, entryNames, nameInBackup, CLOUD_NAME, restoreCopies, foldCopies, inRestoreFolder, fileOf as fileOfId, type BackupPick, type BackupStep } from "./backupPick";
import type { Playlist, SmartPlaylist } from "./types";
import { useMultiSelect } from "./hooks/useMultiSelect";
import { usePageSwipe } from "./hooks/usePageSwipe";
import { usePullToRefresh } from "./hooks/usePullToRefresh";
import {
  loadCutTracks, saveCutTracksToStorage,
  loadRemovedTracks, saveRemovedTracksToStorage,
  loadSession, saveSession,
  loadMeta, saveMeta, saveMetaNow, metaHeld, metaRestored,
  loadPlaylists, savePlaylists,
  parseBackup, importBackup, scanBackupFolder, collectSettings,
} from "./storage";
import type { BackupData } from "./storage";

import { MusicScanner, AudioPlayer, System, BackupNative, Sync, type CloudApp, type BackupPlace, type BackupPicked } from "./plugins";
import { checkForUpdate, checkForPlayUpdate, dismissUpdate, NOTICES_KEY, type UpdateInfo } from "./updateCheck";
import { TvView } from "./tv/TvView";
import { isTvDevice } from "./tv/tvNav";


// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeDateTag(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
}

// MusicScanner returns raw absolute paths (no scheme). Filesystem and Share
// both require a `file://` URI, so normalize once and reuse everywhere.
/** Songs to the share sheet, as music, with their names as text beside them:
 *  WhatsApp turns a song into an audio message, which shows no name. On
 *  Android through MPTree's own share; elsewhere Capacitor's. */
async function shareSongFiles(paths: string[], title: string, dialogTitle: string, text: string): Promise<void> {
  try {
    await System.shareFiles({ paths, title, dialogTitle, text });
  } catch {
    await Share.share({ title, text, files: paths.map(toFileUri), dialogTitle });
  }
}
const songLine = (artist: string, title: string) => (artist ? artist + " - " + title : title);

function toFileUri(uri: string): string {
  return uri.startsWith("file://") ? uri : `file://${uri}`;
}

/** How long a row says a song is. A cut that is two markers on its source is
 *  as long as what lies between them, not as long as the source. */
function rowLength(s: Song): number {
  return s.isCut && s.cutTo != null ? Math.max(0, s.cutTo - (s.cutFrom ?? 0)) : s.duration ?? 0;
}

// Fire-and-forget haptic feedback. Wrapped so every call site can use it
// without a .catch() — devices/browsers without haptics support (or a plain
// web preview) just silently no-op instead of throwing.
function hapticImpact(style: "light" | "medium" | "heavy" = "light"): void {
  const map = { light: ImpactStyle.Light, medium: ImpactStyle.Medium, heavy: ImpactStyle.Heavy };
  Haptics.impact({ style: map[style] }).catch(() => {});
}

/** Deletes many files with one system question instead of one per song.
 *  Resolves the ones that went. */
async function deleteFilesAtUris(uris: string[]): Promise<Set<string>> {
  const unique = [...new Set(uris)];
  if (!unique.length) return new Set();
  try {
    const { deleted } = await MusicScanner.deleteFiles({ paths: unique });
    return new Set(deleted);
  } catch {
    // Older builds of the native side, or the web: one by one.
    const gone = new Set<string>();
    for (const u of unique) if (await deleteFileAtUri(u)) gone.add(u);
    return gone;
  }
}

async function deleteFileAtUri(uri: string): Promise<boolean> {
  // Deletes the file from the device via MediaStore (native). On Android 10+
  // a plain filesystem delete can't remove shared-storage files the app didn't
  // create — it silently fails, leaving the file on the phone. The native
  // MediaScanner.deleteFile goes through the MediaStore ContentResolver, which
  // is the supported way and (on Android 11+) shows the system confirm dialog.
  // Returns true if the file was actually deleted, false if the user declined.
  try {
    const res = await MusicScanner.deleteFile({ path: uri });
    return !!res.deleted;
  } catch (e) {
    console.warn("Native delete failed, attempting filesystem fallback:", e);
    // Fallback for older devices / edge cases.
    try {
      const path = uri.startsWith("file://") ? uri : `file://${uri}`;
      await Filesystem.deleteFile({ path });
      return true;
    } catch (e2) {
      console.warn("Filesystem fallback also failed:", e2);
      return false;
    }
  }
}

// ─── APP ─────────────────────────────────────────────────────────────────────

// The Size setting. `text` multiplies the WebView's own text zoom, which
// already carries the phone's font size, so Medium changes nothing and someone
// who set large text on their phone keeps it. `row` is the list row height:
// songs, playlist songs and the playlists list. The mini player stays one size;
// its height is a fixed number the list padding and both floating buttons are
// laid out against.
//
// The steps were 0.9, 1 and 1.15: on a phone that already had large text,
// Medium and Large looked the same next to another phone. They are further
// apart now, so the step itself can be seen.
const SIZE_TABLE: Record<UiSize, { text: number; row: number }> = {
  small:  { text: 0.86, row: 58 },
  medium: { text: 1,    row: 68 },
  large:  { text: 1.22, row: 84 },
};
/** From this width (CSS px) a phone counts as big: its song rows are a step
 *  taller, with bigger covers and names. Most big Android phones are 411 or
 *  412 wide; the small ones 360. */
const WIDE_PHONE = 390;
/** How much taller a row is on a big phone, at every Size. */
const WIDE_ROW_EXTRA = 10;

// Discover needs the native download, which the iPhone version does not have yet.
const HAS_DISCOVER = Capacitor.getPlatform() !== "ios";
/** What the Playlists tab says for each of its faces. */
const LIB_LABEL: Record<LibMode, string> = { playlists: "Playlists", folders: "Folders", albums: "Albums" };


/** The same songs, in the same order, with nothing about them changed. */
function sameSongs(a: Song[], b: Song[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i], y = b[i];
    if (x.id !== y.id || x.uri !== y.uri || x.title !== y.title || x.artist !== y.artist || x.dateAdded !== y.dateAdded
      || x.duration !== y.duration || x.album !== y.album || x.albumId !== y.albumId || x.track !== y.track
      || x.disc !== y.disc || x.year !== y.year || x.genre !== y.genre || x.isCut !== y.isCut
      || x.cutFrom !== y.cutFrom || x.cutTo !== y.cutTo) return false;
  }
  return true;
}

export default function App() {
  /** A TV: the remote screen, src/tv. Guessed straight away (no touch screen),
   *  then Android's own answer, which only ever turns it on. */
  const [isTv, setIsTv] = useState(isTvDevice);
  useEffect(() => { System.isTelevision().then(r => { if (r.tv) setIsTv(true); }).catch(() => {}); }, []);
  // The list and the bin. Their refs change at once, with the state and not
  // after the next render: a scan, the account and a second tap all work from
  // the refs, and from an old one they put a song back in the bin it had just
  // left, or took it out of the list again (Caelan, 30 Nov).
  const [songs,          setSongsState]    = useState<Song[]>([]);
  const songsRef = useRef<Song[]>([]);
  const setSongs = useCallback((to: Song[] | ((prev: Song[]) => Song[])) => {
    const next = typeof to === "function" ? to(songsRef.current) : to;
    songsRef.current = next;
    setSongsState(next);
  }, []);
  // What came into the list or went from the phone while a scan was on its
  // way: that scan had already looked, so its answer does not count for them.
  const libTick  = useRef(0);
  const cameIn   = useRef(new Map<string, number>());
  const wentAway = useRef(new Map<string, number>());
  const scanTurn = useRef(0);
  const scanDone = useRef(0);
  const noteCame = (ids: string[]) => { const n = ++libTick.current; for (const id of ids) { cameIn.current.set(id, n); wentAway.current.delete(id); } };
  const noteGone = (ids: string[]) => { const n = ++libTick.current; for (const id of ids) { wentAway.current.set(id, n); cameIn.current.delete(id); } };
  // New music since MPTree was last open (NewMusicJob): when that was, for a
  // "3 new" under the search. 0 the first time, and once looked at.
  const [newSince, setNewSince] = useState(0);
  useEffect(() => { System.takeNewSongs().then(r => setNewSince(r.since || 0)).catch(() => {}); }, []);
  const [removedSongs,   setRemovedState]  = useState<Song[]>([]);
  const removedRef = useRef<Song[]>([]);
  const setRemovedSongs = useCallback((to: Song[] | ((prev: Song[]) => Song[])) => {
    const next = typeof to === "function" ? to(removedRef.current) : to;
    removedRef.current = next;
    setRemovedState(next);
  }, []);
  // Names, covers and likes, and the playlists below, the same way: a cover
  // taken off a playlist came back when a round of the account looked at the
  // ref between the tap and the next render, and put its older copy back
  // over the change (Caelan, 9 Dec).
  const [meta,           setMetaState]     = useState<Record<string, SongMeta>>({});
  const metaRef = useRef<Record<string, SongMeta>>({});
  const setMeta = useCallback((to: Record<string, SongMeta> | ((prev: Record<string, SongMeta>) => Record<string, SongMeta>)) => {
    const next = typeof to === "function" ? to(metaRef.current) : to;
    metaRef.current = next;
    setMetaState(next);
  }, []);
  const [queue,          setQueue]         = useState<Song[]>([]);
  const [currentSong,    setCurrent]       = useState<Song | null>(null);
  const [isPlaying,      setPlaying]       = useState(false);
  const [playMode,       setPlayMode]      = useState<PlayMode>("off");
  // Repeat plays the song that is on again when it ends. A switch of its own
  // next to shuffle, so a shuffled queue can have a song on repeat in it.
  // (PlayMode still knows "repeat" from when the two were one setting.)
  const [repeatOn,       setRepeatOn]      = useState(false);
  // Repeat the whole queue: after the last song the first comes again. The
  // player's repeat button goes round off, all, this song.
  const [repeatAll,      setRepeatAll]     = useState(false);
  const [search,         setSearch]        = useState("");
  const [filter,         setFilter]        = useState<FilterId>("newest");
  // Narrow the list to one artist. Separate from `filter` because it is a
  // different question: filter says how to order, this says what to include, and
  // you routinely want both (this artist, newest first).
  const [artistFilter,   setArtistFilter]  = useState<string | null>(null);
  const [filterOpen,     setFilterOpen]    = useState(false);
  // How the songs are laid out: rows (as always), compact rows, or covers in a
  // grid of two or three, from the button next to the sort in the header
  // card. Kept, and in sync and backups (storage.ts).
  const [songsLayout,    setSongsLayoutRaw] = useState<ListLayout>("list");
  useEffect(() => {
    Preferences.get({ key: "mptree_songs_layout" }).then(r => { if (isListLayout(r.value)) setSongsLayoutRaw(r.value); }).catch(() => {});
  }, []);
  const setSongsLayout = (l: ListLayout) => {
    setSongsLayoutRaw(l);
    Preferences.set({ key: "mptree_songs_layout", value: l }).catch(() => {});
  };
  const [settingsOpen,   setSettingsOpen]  = useState(false);
  const [binOpen,        setBinOpen]       = useState(false);
  /** What MPTree looked like last time (startLook.ts). */
  const [startLook] = useState(readStart);
  // Android's own splash is over the page. Not for longer than it can be.
  const [splashUp, setSplashUp] = useState(Capacitor.getPlatform() === "android");
  useEffect(() => { const id = window.setTimeout(() => setSplashUp(false), 6500); return () => window.clearTimeout(id); }, []);
  const [theme,          setTheme]         = useState<Theme>(startLook?.theme ?? "dark");
  const themeNowRef = useRef<Theme>(startLook?.theme ?? "dark");
  useEffect(() => { themeNowRef.current = theme; }, [theme]);
  // The song whose "⋮" action sheet is open (null = closed). This replaced
  // `activeMenu`, which expanded the row inline on long-press.
  const [menuSong,       setMenuSong]      = useState<Song | null>(null);
  // "Add to" in the player's menu opens the song menu on its playlist picker.
  const [menuStartPlaylists, setMenuStartPlaylists] = useState(false);
  useEffect(() => { if (!menuSong) setMenuStartPlaylists(false); }, [menuSong]);
  const [editSong,       setEditSong]      = useState<Song | null>(null);
  // "Photo" in the song menu is the same edit sheet, opened straight onto the
  // picker. One sheet rather than two that would drift apart.
  const [editFocusPhoto, setEditFocusPhoto] = useState(false);
  const [bulkEditOpen,  setBulkEditOpen]  = useState(false);
  const [lyricsSong,    setLyricsSong]    = useState<Song | null>(null);
  const lyricsBackRef = useRef<((then?: () => void) => boolean) | null>(null);
  const playerBackRef = useRef<(() => boolean) | null>(null);

  // The songs the open sheet applies to. Both pages fill this before opening,
  // so BulkEditSheet and AddToPlaylistSheet do not need to know which selection
  // they came from.
  const [multiIds,      setMultiIds]      = useState<string[]>([]);
  const [removeSong,     setRemoveSong]    = useState<Song | null>(null);
  // Several songs picked in a playlist, about to go to the bin: asks first.
  const [binManyIds,     setBinManyIds]    = useState<string[] | null>(null);
  const [cutSong,        setCutSong]       = useState<Song | null>(null);
  const [cutDuration,    setCutDuration]   = useState(0);
  const [playerExpanded, setPlayerExpanded]= useState(false);
  const playerExpandedRef = useRef(false);
  useEffect(() => { playerExpandedRef.current = playerExpanded; }, [playerExpanded]);
  /** When MPTree last came back from the background. */
  const backAtRef = useRef(0);
  /** Landscape: Next up open over the list, from a tap on the side player. */
  const [nextUpOpen, setNextUpOpen] = useState(false);
  const [toast,          setToast]         = useState<{ msg: string; action?: ToastAction } | null>(null);
  const [currentTime,    setCurrentTime]   = useState(0);
  const [duration,       setDuration]      = useState(0);
  const [dragging,       setDragging]      = useState(false);
  const [listScrollTop,  setListScrollTop] = useState(0);
  // Whether the song list is scrolled away from its top. There the fold must
  // not move the rows at all (see the layout effect by the list's insets).
  const [listScrolled, setListScrolled] = useState(false);
  // Height of the scroll viewport, measured for list virtualization. Updated on
  // mount and resize. Falls back to a sensible default before first measure.
  const [listViewportH,  setListViewportH] = useState(0);
  // The player's room on the left when the phone is sideways (utils sideW).
  const [side, setSide] = useState(() => sideW());
  const [sideRight, setSideRight] = useState(() => sideOnRight());
  useEffect(() => {
    const update = () => { applyColumn(); setSide(sideW()); };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => { window.removeEventListener("resize", update); window.removeEventListener("orientationchange", update); };
  }, []);
  const [widePhone,      setWidePhone]     = useState(() => viewW() >= WIDE_PHONE);
  // The height of a song row (it follows the Size setting), for the effect
  // that scrolls to the playing song by counting rows.
  const rowHRef = useRef(64);
  // How many songs one line of the list holds: more than one in the grid layouts.
  const colsRef = useRef(1);

  // ── Floating header geometry ───────────────────────────────────────────────
  // Everything the folding header needs, measured in one pass so no consumer can
  // ever read half of an update.
  //
  //   cardTop  the card's distance from the top of the viewport. This is the
  //            safe-area inset plus 2, i.e. exactly the `top` expression on the
  //            card itself, read rather than assumed because the WebView can be
  //            laid out edge-to-edge or below the status bar depending on when
  //            StatusBar.setOverlaysWebView has landed.
  //   innerH   the card's natural expanded height. `headerInnerRef` wraps the
  //            real content at a viewport-relative width and never reflows, so
  //            it keeps that height even while the card is animating to 54px,
  //            which the card cannot be asked for directly.
  //   extraH   the height of the search + count block, which is what the card
  //            is shorter by on the Playlists tab.
  //   vw / vh  the viewport, used for the insets and for clamping the movable
  //            collapse button into its band.
  //
  // The card is deliberately NOT observed. It used to be: its height animation
  // is a real layout change, so ResizeObserver fired every frame and dragged the
  // list's padding along behind it. That cost a re-render of this whole
  // component per frame and still only moved the padding AFTER the card, and
  // because `innerH` was page-dependent it is what made the lists jump on a tab
  // switch. The insets are now derived from these numbers, so their target is
  // known the instant the fold starts and CSS transitions do the gliding.
  const headerCardRef   = useRef<HTMLDivElement | null>(null);
  const headerInnerRef  = useRef<HTMLDivElement | null>(null);
  const headerExtraRef  = useRef<HTMLDivElement | null>(null);
  const searchInputRef  = useRef<HTMLInputElement | null>(null);
  const [dims, setDims] = useState({ cardTop: 2, innerH: 150, extraH: 96, vw: 400, vh: 800 });
  useLayoutEffect(() => {
    const card  = headerCardRef.current;
    const inner = headerInnerRef.current;
    const extra = headerExtraRef.current;
    if (!card || !inner) return;
    const update = () => {
      setDims({
        cardTop: Math.max(0, Math.round(card.getBoundingClientRect().top)),
        innerH:  Math.round(inner.getBoundingClientRect().height),
        extraH:  extra ? Math.round(extra.getBoundingClientRect().height) : 0,
        vw:      viewW(),
        vh:      window.innerHeight,
      });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(inner);
    if (extra) ro.observe(extra);
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    window.visualViewport?.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
      window.visualViewport?.removeEventListener("resize", update);
    };
  }, []);

  // ── Collapsing chrome ─────────────────────────────────────────────────────
  // Scrolling DOWN the Songs list folds the header card (tabs, search, sort)
  // away, leaving just the round MPTree logo top-left; scrolling back up brings
  // it back. Tapping the logo folds or unfolds it by hand (the player too), and
  // holding it turns the automatic part off entirely.
  //
  // A tap used to win over the scroll rule until the list reached the top
  // again, which looked like the tap had switched automatic folding off. It is
  // no override now: the next scroll carries on folding and unfolding.
  const [chromeOpen, setChromeOpenState] = useState(true);
  const chromeOpenRef = useRef(true);
  // Whether the fold takes the mini-player with it. Scrolling folds the
  // header alone and leaves the player where it is; the logo folds both.
  const [playerFolded, setPlayerFolded] = useState(false);
  // How far the list has gone one way since it last went the other, so a
  // finger's small wobble neither folds nor unfolds the header.
  const scrollTravelRef = useRef(0);
  // Set when the list is moved to make up for the header folding or
  // unfolding: that one scroll is the app's, the next ones are the finger's.
  // (The general guard for the app's own scrolls keeps itself going while
  // events come in, so it swallowed a drag that began right after a tap on
  // the logo, which looked like folding had stopped working.)
  const insetJumpRef = useRef(false);
  // The Playlists tab moves its own list the same way, and says so through this.
  const markInsetJump = useCallback(() => { insetJumpRef.current = true; }, []);

  // The sheets kept out of the start-up code (lazySheets.ts) are fetched once
  // the app has settled, so opening one later never waits.
  useEffect(() => {
    const id = window.setTimeout(() => {
      const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
      if (idle) idle(preloadSheets); else preloadSheets();
    }, 4000);
    return () => window.clearTimeout(id);
  }, []);
  // Options panel opened by holding the logo. Declared here with the rest of
  // the chrome state so the Back handler, defined further down, can see it.
  const [chromeMenuOpen, setChromeMenuOpen] = useState(false);
  // Collapsing must be caused by the user dragging the list downward. Comparing
  // against the previous offset keeps incidental scroll events — the ones that
  // fire when the mini-player appears or the list re-renders after shuffle or a
  // track change — from folding the chrome away while sitting at the top.
  // One ref per scroller: Songs and Playlists scroll independently, and sharing
  // a single "previous offset" would read the jump between them as a drag.
  const lastScrollTopRef         = useRef(0);
  const lastPlaylistScrollTopRef = useRef(0);
  const lastDiscoverScrollTopRef = useRef(0);
  // A brief "tap the logo to bring them back" pill, shown the first few times
  // the chrome folds itself away. Without it the header and player simply
  // vanish and nothing says the round logo is now a button.
  const [collapseHint, setCollapseHint] = useState(false);
  const collapseHintsLeft = useRef(0);
  const collapseHintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const HINT_TIMES = 3;
  useEffect(() => {
    Preferences.get({ key: "mptree_collapse_hint_shown" })
      .then(({ value }) => { collapseHintsLeft.current = Math.max(0, HINT_TIMES - Number(value ?? 0)); })
      .catch(() => { collapseHintsLeft.current = HINT_TIMES; });
  }, []);
  const showCollapseHint = useCallback(() => {
    if (collapseHintsLeft.current <= 0) return;
    const used = HINT_TIMES - collapseHintsLeft.current + 1;
    collapseHintsLeft.current -= 1;
    Preferences.set({ key: "mptree_collapse_hint_shown", value: String(used) }).catch(() => {});
    setCollapseHint(true);
    if (collapseHintTimer.current) clearTimeout(collapseHintTimer.current);
    collapseHintTimer.current = setTimeout(() => setCollapseHint(false), 3200);
  }, []);
  // Animate the fold by default; suppressed for the scroll-to-top button, which
  // should just be there when you arrive.
  const [chromeAnimate, setChromeAnimateState] = useState(true);
  const chromeAnimateRef = useRef(true);
  const setChromeAnimate = useCallback((v: boolean) => {
    chromeAnimateRef.current = v;
    setChromeAnimateState(v);
  }, []);
  // Every open and fold goes through here, so the ref never lags the state.
  const setChromeOpen = useCallback((next: boolean) => {
    chromeOpenRef.current = next;
    setChromeOpenState(next);
  }, []);
  // When off, only the logo toggles the chrome; scrolling leaves it alone.
  const [autoCollapse, setAutoCollapse] = useState(true);
  const autoCollapseRef = useRef(true);
  useEffect(() => { autoCollapseRef.current = autoCollapse; }, [autoCollapse]);
  // Read at start, and again when the account brings its settings in.
  const loadAutoCollapse = useCallback(() => {
    Preferences.get({ key: "mptree_auto_collapse" })
      .then(({ value }) => { const on = value !== "0"; setAutoCollapse(on); autoCollapseRef.current = on; })
      .catch(() => {});
  }, []);
  useEffect(() => { loadAutoCollapse(); }, [loadAutoCollapse]);
  const CHROME_COLLAPSE_AT = 80;
  // Scrolls the app performs itself (jumping to the playing track, the
  // scroll-to-top button) must not be mistaken for the user dragging the list.
  // Smooth scrolling has no completion event, so the flag is simply held for
  // comfortably longer than the animation lasts.
  const programmaticUntil = useRef(0);
  const programmaticCap   = useRef(0);
  const beginProgrammaticScroll = useCallback(() => {
    const now = Date.now();
    programmaticUntil.current = now + 4000;
    programmaticCap.current   = now + 4000;
    window.dispatchEvent(new Event("mptree-autoscroll"));
  }, []);
  // A smooth scroll across a long list (shuffle jumps anywhere) outlasts any
  // fixed wait, and its last events used to fold the header and the player
  // away right after the tap that had opened them. So while the app's own
  // scroll is still producing events, it is still the app's scroll.
  // It stays the app's until that scroll has come to rest (scrollend), a
  // finger touches the screen, or four seconds have passed. It used to end
  // when the events paused for a quarter of a second, and a phone busy with
  // the new song pauses longer than that: the rest of the scroll then folded
  // the header away after a shuffle or a skip.
  const programmaticScrolling = () => Date.now() < programmaticUntil.current;
  // A scroll the app starts, kept until it has arrived. Unfolding the header
  // moves the list's scroll position in the same frame (see the fold's layout
  // effect), and setting scrollTop stops a smooth scroll dead: the scroll-to-top
  // button only unfolded the header and had to be pressed again, and the jump
  // to the playing song stopped short of it. The fold starts it again from here.
  const pendingScroll      = useRef<null | (() => void)>(null);
  const pendingScrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollAndHold = useCallback((go: () => void) => {
    pendingScroll.current = go;
    if (pendingScrollTimer.current) clearTimeout(pendingScrollTimer.current);
    pendingScrollTimer.current = setTimeout(() => { pendingScroll.current = null; }, 900);
    go();
  }, []);
  // A finger on the screen takes over: from there on a scroll is the user's.
  useEffect(() => {
    const takeOver = () => { programmaticUntil.current = 0; pendingScroll.current = null; };
    // A scroll that has come to rest: the app's own is over. Not while a
    // fold is still to start one again (pendingScroll), and not in the first
    // moments: setting scrollTop for the fold ends a scroll of its own.
    let armedAt = 0;
    const settled = () => {
      if (pendingScroll.current) return;
      const now = Date.now();
      if (programmaticUntil.current > now && now - armedAt > 200) programmaticUntil.current = now + 150;
    };
    const arm = () => { armedAt = Date.now(); };
    window.addEventListener("touchstart", takeOver, { passive: true, capture: true });
    window.addEventListener("scrollend", settled, { passive: true, capture: true });
    window.addEventListener("mptree-autoscroll", arm);
    return () => {
      window.removeEventListener("touchstart", takeOver, { capture: true });
      window.removeEventListener("scrollend", settled, { capture: true });
      window.removeEventListener("mptree-autoscroll", arm);
    };
  }, []);

  // Bring the chrome back. Playing something — tapping a song, hitting shuffle
  // — should never leave you looking at a folded-away player, so those paths
  // call this.
  const openChrome = useCallback(() => {
    setChromeAnimate(true);
    setChromeOpen(true);
  }, []);

  // ── Initial load / loading screen ─────────────────────────────────────────
  const [isInitializing, setIsInitializing] = useState(true);
  // True once the music scan has finished (which is also when the Android
  // media-permission prompt has been answered).
  const [libraryReady, setLibraryReady] = useState(false);
  // Holds the "scan the library" step so it can be fired AFTER the loading
  // screen has fully disappeared — that's when Android shows its permission
  // dialog, and we don't want that popping up behind the splash.
  const runLibraryScanRef = useRef<null | (() => void)>(null);
  // True while a playlist/smart-playlist detail view is open in PlaylistsView.
  const [playlistDetailOpen, setPlaylistDetailOpen] = useState(false);
  // The playlist open on the Playlists tab, by name, for the tabs: inside one
  // they read "Playlists › name", and Playlists goes back to the list.
  const [openPlaylistName, setOpenPlaylistName] = useState<string | null>(null);
  const [playlistListSignal, setPlaylistListSignal] = useState(0);
  // Kept while the name folds away, so it does not empty out mid-fold.
  const [shownPlaylistName, setShownPlaylistName] = useState("");
  const onOpenPlaylistName = useCallback((name: string | null) => {
    setOpenPlaylistName(name);
    if (name) setShownPlaylistName(name);
  }, []);
  // True when the user denied the media-access permission — shows a recovery
  // screen with Retry / Open Settings instead of a silent empty library.
  const [permissionDenied, setPermissionDenied] = useState(false);

  // ── First-launch onboarding guide ─────────────────────────────────────────
  // Shown once, after the loading screen. A "seen" flag in Preferences keeps
  // it from ever appearing again.
  const [showOnboarding, setShowOnboarding] = useState(false);
  // ── First launch: the welcome page ────────────────────────────────────────
  // Shown when the tutorial has never been finished OR MPTree cannot read
  // music yet. The second half is what catches a reinstall: Android restores
  // the preferences (tutorial seen and all) from the Google backup, but never
  // the permission, so a reinstall used to skip straight to a cold permission
  // prompt. Then: the library opening out of their tap, then the tutorial.
  // Until they tap Allow, the library scan is held back, because the scan is
  // what makes Android ask for media access.
  //   firstRunRef:  null until known, then whether the welcome page is due
  //   welcome:      "open" while the page is up, "entering" while it opens away
  const firstRunRef      = useRef<boolean | null>(null);
  const holdScanRef      = useRef(false);
  const grantedAtStart   = useRef(false);
  // The loading screen finished before the answer above came back.
  const hiddenBeforeKnown = useRef(false);
  // Saved data loaded (initialize below). With access already granted the
  // scan asks nothing, so it starts right then, while the logo still plays,
  // instead of waiting for the loading screen to finish.
  const initDoneRef = useRef(false);
  const scanEarly = () => {
    if (initDoneRef.current && firstRunRef.current !== null && (!firstRunRef.current || grantedAtStart.current))
      runLibraryScanRef.current?.();
  };
  const [welcome, setWelcome] = useState<null | "open" | "entering">(null);
  // The welcome page's own Back, so the phone's Back steps through it.
  const welcomeBackRef = useRef<(() => boolean) | null>(null);
  const [musicAsked, setMusicAsked] = useState(false);
  const musicAccess: MusicAccess = !musicAsked ? "unasked"
    : permissionDenied ? "denied"
    : libraryReady ? "allowed" : "asking";
  // Once the music may be read, Android asks once for notifications (the
  // note about new songs); asked after the files, not before or with them.
  // Not with the music prompt: right after it, while the list was still
  // being drawn for the first time, the second prompt came up over a screen
  // that was still moving and it glitched. It comes a second after Settings
  // is opened, where the notifications belong (Caelan, 9 Dec). Android asks
  // once ever (SystemPlugin.askNotifications); Settings closed before the
  // second is up asks nothing, and the next opening tries again.
  useEffect(() => {
    if (!settingsOpen || !libraryReady || permissionDenied) return;
    const id = window.setTimeout(() => { System.askNotifications().catch(() => {}); }, 1000);
    return () => window.clearTimeout(id);
  }, [settingsOpen, libraryReady, permissionDenied]);
  useEffect(() => {
    // Key is versioned: v2 = the spotlight tour. Bumping the key makes the new
    // tour show once even for users who completed the old card-based one.
    Promise.all([
      Preferences.get({ key: "mptree_onboarded_v2" }).then(r => r.value).catch(() => "1"),
      MusicScanner.hasAccess().then(r => r.granted).catch(() => true),
    ]).then(([onboarded, granted]) => {
      const due = !onboarded || !granted;
      firstRunRef.current = due;
      grantedAtStart.current = granted;
      if (due) {
        setWelcome("open");
        // Already allowed (a tutorial never finished): nothing to ask, so the
        // library can load behind the page and the row shows as allowed.
        if (granted) setMusicAsked(true); else holdScanRef.current = true;
      }
      if (hiddenBeforeKnown.current && (!due || granted)) runLibraryScanRef.current?.();
      scanEarly();
    });
  }, []);
  const [musicHint, setMusicHint] = useState(false);
  const [musicHowOpen, setMusicHowOpen] = useState(false);
  const [musicHintH, setMusicHintH] = useState(0);
  const finishOnboarding = useCallback(() => {
    setShowOnboarding(false);
    Preferences.set({ key: "mptree_onboarded_v2", value: "1" }).catch(() => {});
    // Someone new gets the card on top of Songs after the tour: where the
    // songs come from. It stays, across restarts, until they tap OK.
    if (firstRunRef.current) {
      setMusicHint(true);
      Preferences.set({ key: "mptree_music_hint", value: "show" }).catch(() => {});
    }
  }, []);
  useEffect(() => {
    Preferences.get({ key: "mptree_music_hint" }).then(r => { if (r.value === "show") setMusicHint(true); }).catch(() => {});
  }, []);
  const musicHintDone = () => {
    setMusicHint(false);
    Preferences.set({ key: "mptree_music_hint", value: "done" }).catch(() => {});
  };

  // ── "A newer version is on the website" ───────────────────────────────────
  // Only ever set in the build the website hands out; the Play build compiles
  // the check away. See src/updateCheck.ts for why.
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  useEffect(() => {
    // Held until the library is up, so the very first launch is not competing
    // with the scan and the permission dialog.
    if (!libraryReady) return;
    startReview();
    let cancelled = false;
    const t = setTimeout(() => {
      const check = __DISTRIBUTION__ === "play"
        ? checkForPlayUpdate(() => System.checkPlayUpdate())
        : checkForUpdate(__APP_VERSION__);
      check.then(info => { if (!cancelled) setUpdateInfo(info); });
    }, 4000);
    return () => { cancelled = true; clearTimeout(t); };
  }, [libraryReady]);

  // ── Size, language, update notices, other apps ────────────────────────────
  // All read in one go at start. Until they arrive the app shows the defaults
  // (Medium, the phone's language, notices on, pausing for other apps), which
  // is also what anyone who never opened Settings has.
  const [uiSize, setUiSize]           = useState<UiSize>("medium");
  const [langPref, setLangPref]       = useState<LangPref>("auto");
  const [updateNotices, setUpdateNotices] = useState(true);
  const [mixOthers, setMixOthers]     = useState(false);
  // Read at start, and again when the MPTree account brings settings from
  // another phone.
  const applyPrefs = ([size, lang, notices, mix]: (string | null)[]) => {
    const sz: UiSize = size === "small" || size === "large" ? size : "medium";
    setUiSize(sz);
    System.setTextZoom({ factor: SIZE_TABLE[sz].text }).catch(() => {});
    const l: LangPref = isLang(lang) ? lang : "auto";
    applyLang(l); setLangPref(l);
    setUpdateNotices(notices !== "0");
    setMixOthers(mix === "true");
    // There was an option to turn the other app down as well. It is gone,
    // so nothing is ever asked to be quieter.
    AudioPlayer.setMixMode({ mix: mix === "true", duck: false }).catch(() => {});
  };
  const loadPrefs = useCallback(() => {
    const keys = ["mptree_ui_size", "mptree_lang", NOTICES_KEY, "mptree_mix_others"];
    return Promise.all(keys.map(key => Preferences.get({ key }).then(r => r.value).catch(() => null)))
      .then(prefs => applyPrefs(prefs));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { loadPrefs(); }, [loadPrefs]);
  // Whoever had "turn other apps down" on: the service reads this before the
  // app is up, so it is switched off where it is kept too.
  useEffect(() => { Preferences.set({ key: "mptree_duck_others", value: "false" }).catch(() => {}); }, []);

  const changeUiSize = (s: UiSize) => {
    setUiSize(s);
    System.setTextZoom({ factor: SIZE_TABLE[s].text }).catch(() => {});
    Preferences.set({ key: "mptree_ui_size", value: s }).catch(() => {});
  };
  const changeLang = (l: LangPref) => {
    // The module variable first, then the state: the state change is what
    // re-renders everything, and by then t() already answers in the new one.
    applyLang(l);
    setLangPref(l);
    if (l === "auto") Preferences.remove({ key: "mptree_lang" }).catch(() => {});
    else Preferences.set({ key: "mptree_lang", value: l }).catch(() => {});
  };
  const changeUpdateNotices = (on: boolean) => {
    setUpdateNotices(on);
    if (!on) setUpdateInfo(null);
    Preferences.set({ key: NOTICES_KEY, value: on ? "1" : "0" }).catch(() => {});
  };
  const changeMix = (mix: boolean) => {
    setMixOthers(mix);
    hapticImpact("light");
    AudioPlayer.setMixMode({ mix, duck: false }).catch(() => {});
    // Stored as the string the native service reads straight out of the same
    // preferences file, before the WebView is even up.
    Preferences.set({ key: "mptree_mix_others", value: mix ? "true" : "false" }).catch(() => {});
  };
  const openExternal = (url: string, failMsg: string) => {
    System.openExternal({ url }).catch(() => showToast(failMsg));
  };
  const sendFeedback = () => {
    System.getDeviceInfo()
      .catch(() => ({ manufacturer: "", model: "", androidVersion: "", sdk: 0 }))
      .then(d => {
        // Filled in so the email is useful even when all it says is "it broke".
        const body = [
          "", "", "--",
          `MPTree ${__APP_VERSION__} (${__DISTRIBUTION__})`,
          `${d.manufacturer} ${d.model}`.trim(),
          d.androidVersion ? `Android ${d.androidVersion}` : "",
        ].filter((l, i) => i < 3 || l).join("\n");
        const url = `mailto:caelanverycool@gmail.com?subject=${encodeURIComponent("MPTree feedback")}&body=${encodeURIComponent(body)}`;
        openExternal(url, t("No email app found. Write to caelanverycool@gmail.com"));
      });
  };

  // ── Embedded album art for the now-playing surfaces ───────────────────────
  // Fetched from native (MediaMetadataRetriever) whenever the current song
  // changes, and only used as a fallback when the song has no user-set photo.
  // Keyed by song id so a stale async result for a previous track is ignored.
  const [nowPlayingArt, setNowPlayingArt] = useState<{ id: string; url: string } | null>(null);
  /** The song whose cover has been looked for (found or not), or whose wait
   *  was given up on. Until then the cover that was on stays (nowPlayingPhoto):
   *  between one song and the next the record and the blurred backdrop went
   *  blank for a moment, and coming back from the background that was a flash
   *  over the whole player (Caelan, 9 Dec). */
  const [artReadyId, setArtReadyId] = useState<string | null>(null);
  /** Covers read before they were needed, by song: the one on and the next,
   *  decoded, with their colour, so a new song comes on with its cover in the
   *  same frame as its name. Only covers found; a few at most. */
  const artAhead = useRef(new Map<string, { url: string; rgb: string | null; own: boolean }>());
  const artReading = useRef(new Map<string, Promise<{ url: string | null; rgb: string | null; own: boolean }>>());
  /** What was shown for the song before, held while the next one is read. */
  const heldArt = useRef<{ photo?: string; rgb: string | null }>({ rgb: null });

  // Dominant color pulled from whatever art is currently showing (custom photo
  // or embedded art). Used to tint the mini-player. Null while unresolved / no
  // art; held like the cover while the next song's is read (nowPlayingTint).
  const [nowPlayingColor, setNowPlayingColor] = useState<{ id: string; rgb: string } | null>(null);

  // ── Play Next queue ───────────────────────────────────────────────────────
  const [playNextQueue,    setPlayNextQueue]  = useState<string[]>([]);
  const playNextQueueRef = useRef<string[]>([]);
  useEffect(() => { playNextQueueRef.current = playNextQueue; }, [playNextQueue]);

  // ── Audio effects ─────────────────────────────────────────────────────────
  const [crossfadeMs,  setCrossfadeMs]  = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [eqEnabled,    setEqEnabled]    = useState(false);
  const [eqBandLevels, setEqBandLevels] = useState<number[]>([]);
  const [eqInfo,       setEqInfo]       = useState<{
    available: boolean; bandFreqsHz: number[]; minMillibel: number; maxMillibel: number;
  } | null>(null);
  const [eqOpen, setEqOpen] = useState(false);

  // ── Sleep timer ─────────────────────────────────────────────────────────
  // `sleepUntil` is an absolute epoch-ms deadline (null = off). When it's a
  // "end of current track" timer instead of a fixed clock, sleepEndOfTrack is
  // true and sleepUntil is null. We keep both a state (for UI) and a ref (so
  // the interval/trackComplete callbacks can read the latest without re-binding).
  const [sleepUntil,      setSleepUntil]      = useState<number | null>(null);
  const [sleepEndOfTrack, setSleepEndOfTrack] = useState(false);
  const [sleepMinutes,    setSleepMinutes]    = useState<number | null>(null);
  const sleepUntilRef      = useRef<number | null>(null);
  const sleepEndOfTrackRef = useRef(false);
  useEffect(() => { sleepUntilRef.current      = sleepUntil;      }, [sleepUntil]);
  useEffect(() => { sleepEndOfTrackRef.current = sleepEndOfTrack; }, [sleepEndOfTrack]);

  // ── Backup (BackupPage) ───────────────────────────────────────────────────
  // null: closed. The page draws the step; the work is done here.
  const [backupStep, setBackupStep] = useState<BackupStep | null>(null);
  const backupStepRef = useRef<BackupStep | null>(null);
  useEffect(() => { backupStepRef.current = backupStep; }, [backupStep]);
  const backupCancelRef = useRef(false);
  // Which cloud apps are on the phone, and the last backup made.
  const [backupClouds, setBackupClouds] = useState<Record<CloudApp, boolean> | null>(null);
  const [lastBackup, setLastBackup] = useState<{ at: number; app: BackupPlace } | null>(null);
  // Each song file's real size, read when Backup opens, and the extra copies
  // a restore in 1.7.0 or 1.7.1 put on this phone (backupPick restoreCopies).
  const [backupSizes, setBackupSizes] = useState<Map<string, number> | null>(null);
  const [backupCopies, setBackupCopies] = useState<{ copy: string; keep: string }[]>([]);
  // A backup picked to restore from, between reading it and restoring it.
  const pickedBackupRef = useRef<{ data: BackupData; picked: BackupPicked } | null>(null);

  // ── Playlists ─────────────────────────────────────────────────────────────
  const [playlists,     setPlaylistsState] = useState<Playlist[]>([]);
  const playlistsRef = useRef<Playlist[]>([]);
  const setPlaylists = useCallback((to: Playlist[] | ((prev: Playlist[]) => Playlist[])) => {
    const next = typeof to === "function" ? to(playlistsRef.current) : to;
    playlistsRef.current = next;
    setPlaylistsState(next);
  }, []);
  // Playlist picker opened from the multi-select bar.
  const [multiAddOpen,  setMultiAddOpen]  = useState(false);
  const [page, setPage] = useState<"songs" | "playlists">("songs");
  // Discover: free music to download. A layer over the two pages rather than a
  // third one, and kept mounted after the first open so a download carries on
  // while you are back on Songs. Android only for now.
  const [discoverOpen, setDiscoverOpen] = useState(false);
  const discoverOpenRef = useRef(false);
  discoverOpenRef.current = discoverOpen;
  const discoverBackRef = useRef<(() => boolean) | null>(null);
  /** Account & sync's own Back: a window on it, or How sync works, first. */
  const accountBackRef = useRef<(() => boolean) | null>(null);
  const settingsBackRef = useRef<(() => boolean) | null>(null);
  const cleanupBackRef = useRef<(() => boolean) | null>(null);
  const discoverBtnRef = useRef<HTMLButtonElement | null>(null);
  const discoverPanelRef = useRef<HTMLDivElement | null>(null);
  const openDiscover = () => {
    setDiscoverOpen(true); openChrome();
    // Discover lies over Songs. From Playlists, the switch to Songs waits
    // until the wall covers the screen, so you never see Songs on the way.
    if (page !== "songs") {
      const still = !WALL_ON || !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (still) setPage("songs");
      else window.setTimeout(() => { if (discoverOpenRef.current) setPage("songs"); }, WALL_MS / 2);
    }
    if (musicHint) musicHintDone();
  };
  const leaveDiscover = () => { setDiscoverOpen(false); setDq(""); setDqSignal(n => n + 1); };
  // The header's search box searches Audius while Discover is open.
  const [dq, setDq] = useState("");
  const [dqSignal, setDqSignal] = useState(0);
  // Discover's own small player is up: the app's one makes way.
  const [discoverActive, setDiscoverActive] = useState(false);
  const songsTabRef = useRef<HTMLButtonElement | null>(null);
  const libTabRef = useRef<HTMLButtonElement | null>(null);
  // Songs saved from Discover since you last looked at Songs: the "+1" above
  // the Songs tab.
  const [newSongs, setNewSongs] = useState(0);
  useEffect(() => { if (page === "songs" && !discoverOpen) setNewSongs(0); }, [page, discoverOpen]);
  // The anonymous counter (counter.ts): which tabs are used, once a day each.
  useEffect(() => { countDaily(page === "songs" ? "tab-songs" : "tab-playlists"); }, [page]);
  // The search field used to unmount when you left the Songs tab, which took the
  // Android keyboard with it. It stays mounted now (see the header card), so the
  // keyboard has to be dismissed by hand or it sits over the playlists.
  useEffect(() => {
    if (page !== "songs") searchInputRef.current?.blur();
  }, [page]);
  // Bumped by the Back handler to ask PlaylistsView to pop one level of its own
  // nested navigation (detail → list, add-songs → detail, close a menu, …).
  const [playlistBackSignal, setPlaylistBackSignal] = useState(0);

  const scrollRef    = useRef<HTMLDivElement>(null);
  const songRowRefs  = useRef<Map<string, HTMLDivElement>>(new Map());
  const queueRef     = useRef<Song[]>([]);
  // The playlists as loaded at start, for putting back what was playing.
  const storedPlaylistsRef = useRef<Playlist[]>([]);
  // The list the queue was drawn from, in its own order: the library as it is
  // shown, a playlist, a selection. Shuffle from the player shuffles this, and
  // turning shuffle off goes back to it. Both used to take the whole library,
  // so a playlist turned into everything the moment the mode button was
  // touched, which is the only way to reach repeat.
  const playContextRef = useRef<Song[] | null>(null);
  // Where the music is playing from: null for the Songs page, else the
  // playlist it was started in ("pl:<id>", or "smart:<id>" for an auto
  // playlist). A playlist plays inside the playlist: the Songs page then
  // neither marks the song nor scrolls to it, and the playlist's cover says so.
  const [playSource, setPlaySourceState] = useState<string | null>(null);
  const playSourceRef = useRef<string | null>(null);
  const setPlaySource = (key: string | null) => { playSourceRef.current = key; setPlaySourceState(key); };

  // ── Playlists, Folders, Albums ────────────────────────────────────────────
  // The Playlists tab has three faces, picked from a menu that opens on a tap
  // of the tab while it is already showing (Caelan, 17 Dec). Folders someone
  // hid leave Songs, the auto playlists, Folders and Albums (src/library.ts).
  const [libMode, setLibModeState] = useState<LibMode>("playlists");
  const [libMenu, setLibMenu] = useState(false);
  const [hiddenFolders, setHiddenFoldersState] = useState<string[]>([]);
  // Leaving the tab closes its menu, so it is not still open on the way back.
  if (libMenu && page !== "playlists") setLibMenu(false);
  useEffect(() => {
    Preferences.get({ key: LIB_MODE_KEY }).then(r => { if (isLibMode(r.value)) setLibModeState(r.value); }).catch(() => {});
    Preferences.get({ key: HIDDEN_FOLDERS_KEY }).then(r => setHiddenFoldersState(parseHidden(r.value))).catch(() => {});
  }, []);
  const setLibMode = (m: LibMode) => { setLibModeState(m); Preferences.set({ key: LIB_MODE_KEY, value: m }).catch(() => {}); };
  const setHiddenFolders = (list: string[]) => {
    setHiddenFoldersState(list);
    Preferences.set({ key: HIDDEN_FOLDERS_KEY, value: JSON.stringify(list) }).catch(() => {});
  };
  const hiddenSet = useMemo(() => new Set(hiddenFolders), [hiddenFolders]);
  const curRef       = useRef<Song | null>(null);
  const playModeRef  = useRef<PlayMode>("off");
  const repeatOnRef  = useRef(false);
  const repeatAllRef = useRef(false);
  const filterRef    = useRef<FilterId>("newest");
  const currentTimeRef  = useRef<number>(0);
  const sessionReadyRef = useRef(false);
  const loadedRef    = useRef(false);
  const displayListRef  = useRef<Song[]>([]);
  const isPlayingRef = useRef(false);
  /** Whether meta has changed since it was last written. See the sync effect. */
  const metaDirtyRef = useRef(false);
  /** The meta that counting a play made, while nothing else has changed
   *  since. Every song played changes meta, and meta holds every cover and
   *  every lyric: writing all of that down and syncing it each time a song
   *  started made the app stutter on every skip. A play count alone waits for
   *  the next real change, or for the app being left. */
  const statsMetaRef = useRef<Record<string, SongMeta> | null>(null);
  const pressTimer   = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressStartX  = useRef(0);
  const pressStartY  = useRef<number>(0);
  const shufflePressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Audio effects refs ────────────────────────────────────────────────────
  const crossfadeMsRef  = useRef(0);
  const playbackSpeedRef = useRef(1);
  const eqEnabledRef    = useRef(false);
  const eqBandLevelsRef = useRef<number[]>([]);

  // ── Theme ref ─────────────────────────────────────────────────────────────
  const themeRef       = useRef<Theme>(startLook?.theme ?? "dark");

  // ── Player swipe-up ref ───────────────────────────────────────────────────
  const playerSwipeStartY = useRef<number | null>(null);
  const playerSwipeStartX = useRef<number | null>(null);

  // ── Sync refs ─────────────────────────────────────────────────────────────
  useEffect(() => { queueRef.current = queue; }, [queue]);
  // A song that left the library (moved to the bin, deleted, or deleted on
  // another device) leaves the queue too. It used to stay in it unless it was
  // the one playing, so the player came round to it later and played it.
  useEffect(() => {
    if (!libraryReady || !songs.length) return;
    const have = new Set(songs.map(s => s.id));
    const q = queueRef.current;
    if (!q.some(s => !have.has(s.id))) return;
    const kept = q.filter(s => have.has(s.id));
    queueRef.current = kept;
    setQueue(kept);
    // With the playing song itself gone, whoever removed it starts the next
    // one and hands the player its queue then.
    const idx = currentSong ? kept.findIndex(s => s.id === currentSong.id) : -1;
    if (idx >= 0) AudioPlayer.setQueue({ tracks: kept.map(toNativeTrack), currentIndex: idx }).catch(() => {});
  }, [songs, libraryReady]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { curRef.current = currentSong; }, [currentSong]);
  useEffect(() => { playModeRef.current = playMode; }, [playMode]);
  useEffect(() => { repeatOnRef.current = repeatOn; }, [repeatOn]);
  useEffect(() => { repeatAllRef.current = repeatAll; }, [repeatAll]);
  useEffect(() => { filterRef.current = filter; }, [filter]);
  useEffect(() => { currentTimeRef.current = currentTime; }, [currentTime]);
  // Song meta is the one thing worth writing lazily. It holds cover photos as
  // base64 data URLs, so serialising it is measured in megabytes, and the
  // session flush below runs every 2.5 seconds while a track plays. Writing it
  // on every one of those stalled the main thread on a timer, which is what the
  // spinning record kept catching. Mark it dirty on change; write it only then.
  useEffect(() => { metaDirtyRef.current = true; }, [meta]);
  useEffect(() => { isPlayingRef.current = isPlaying; setListening(isPlaying); }, [isPlaying]);
  useEffect(() => { crossfadeMsRef.current  = crossfadeMs;  }, [crossfadeMs]);
  useEffect(() => { playbackSpeedRef.current = playbackSpeed; }, [playbackSpeed]);
  useEffect(() => { eqEnabledRef.current    = eqEnabled;    }, [eqEnabled]);
  useEffect(() => { eqBandLevelsRef.current = eqBandLevels; }, [eqBandLevels]);
  useEffect(() => { themeRef.current        = theme;        }, [theme]);
  useEffect(() => { setLookMode(theme); }, [theme]);

  // ── Pro ───────────────────────────────────────────────────────────────────
  // What was bought and what was picked live in their own small stores (pro.ts,
  // look.ts); App only reads them and opens the sheets.
  const look = useLook();
  // Christmas: the hat on the card's mark sticks out above the card (Caelan,
  // 3 Dec), so the card moves down a little to give it room under the status
  // bar. The list's insets follow from dims.cardTop, measured again here.
  const hatRoom = hatOnMark(look) ? 18 : 0;
  useLayoutEffect(() => {
    const card = headerCardRef.current;
    if (!card) return;
    const remeasure = () => setDims(d => ({ ...d, cardTop: Math.max(0, Math.round(card.getBoundingClientRect().top)) }));
    remeasure();
  }, [hatRoom]);
  const pro  = usePro();
  const layoutNow: ListLayout = songsLayout;
  // Pro, for the widgets that are part of it (Card and Record, and Clear).
  useEffect(() => { sendWidgetPro(pro); }, [pro]);
  const [proOpen,     setProOpenState] = useState(false);
  // Where the Pro page was opened from, for the counter (ProSheet).
  const [proFrom,     setProFrom]     = useState<ProFrom>("other");
  const setProOpen = (open: boolean, from: ProFrom = "other") => { setProFrom(from); setProOpenState(open); };
  // Ten hours of music: a thank-you card at the top of the songs, once.
  const listenCard = useListenCard();
  const [listenCardH, setListenCardH] = useState(0);
  // The Clean up card at the top of the songs (CleanupCard): from a day after
  // MPTree was first opened, when something is found. Closed, it waits until
  // more is found than when it was closed.
  const [cleanupCardState, setCleanupCardState] = useState<{ firstSeen: number; closedAt: number | null } | null>(null);
  const [cleanupCardH, setCleanupCardH] = useState(0);
  useEffect(() => {
    Preferences.get({ key: "mptree_cleanup_card" }).then(r => {
      const v = r.value ? JSON.parse(r.value) as { firstSeen?: number; closedAt?: number | null } : null;
      const next = { firstSeen: Number(v?.firstSeen) || Date.now(), closedAt: typeof v?.closedAt === "number" ? v.closedAt : null };
      if (!v?.firstSeen) Preferences.set({ key: "mptree_cleanup_card", value: JSON.stringify(next) }).catch(() => {});
      setCleanupCardState(next);
    }).catch(() => {});
  }, []);
  const closeCleanupCard = (found: number) => {
    setCleanupCardState(prev => {
      const next = { firstSeen: prev?.firstSeen ?? Date.now(), closedAt: found };
      Preferences.set({ key: "mptree_cleanup_card", value: JSON.stringify(next) }).catch(() => {});
      return next;
    });
  };
  // A day of Pro for an ad that is up: MPTree asks for another ad, and pro.ts
  // keeps Pro on until it is answered. After the second "Not now", one last
  // word on how to get Pro back.
  const adDay = useAdDay();
  const [proOffNote, setProOffNote] = useState(false);
  const adStage: AdDayStage | null = adDay.state === "ask" ? adDay.round : proOffNote && !pro ? "off" : null;
  const adNotNow = () => {
    if (adDay.state !== "ask") { setProOffNote(false); return; }
    if (notNowAdDay() === "off") setProOffNote(true);
  };
  const adWatch = async () => {
    const r = await watchAdForPro();
    if (r === "pro" || r === "pro-free") { setProOffNote(false); showToast(adOkText(r)); return true; }
    showToast(adFailText(r));
    return false;
  };

  const [accountOpen, setAccountOpen] = useState(false);
  const [lookOpen,    setLookOpen]    = useState(false);
  const lookOpenRef = useRef(false);
  useEffect(() => { lookOpenRef.current = lookOpen; }, [lookOpen]);
  // The mode being tried in Personalise. The app keeps its own until Apply
  // (onApplyTheme): only the preview changes while choosing (Caelan, 11 Dec).
  const [lookTheme, setLookTheme] = useState<Theme>("dark");
  // The Christmas present being opened (components/Xmas.tsx).
  const [unwrapping, setUnwrapping] = useState(false);
  // Personalize shows the app behind it, changing as you choose. Discover is
  // left out of that (it flickered there): it steps aside while Personalize
  // is open and comes back when it closes.
  const lookFromDiscover = useRef(false);
  // Whether Personalise's code is read, so it can cover Settings at once.
  const [lookLoaded, setLookLoaded] = useState(lookReady);
  // Personalise and the big player made once ahead, a few seconds after
  // start-up, and thrown away again: the first real opening of either ran
  // all its code for the first time and stuttered. Personalise hidden in
  // React's Activity (made in small pieces when the phone has a moment, never
  // laid out or drawn, nothing of it switched on); the player also laid out,
  // unseen, as its words cost the most the first time. 1.7.17 drew
  // Personalise for real at 1% instead, a second app over the app, and that
  // made the phone lag (Caelan, 4 Dec).
  // Both wait for a moment the screen is left alone (whenQuiet), and neither
  // happens once the real one has been opened: closing it in the middle of
  // the copy's time made Personalise vanish without its slide.
  // Personalise's warm-up has two steps since 9 Dec: "build", made in the
  // hidden Activity as before, then "lay", shown to the layout once, out of
  // sight, for two frames. Built but never laid out, its first real opening
  // still did the first layout of all its words and pictures, and that one
  // took ten times as long as any later one: most of the lag of the first
  // opening after start-up. Settings opening warms it too, if the quiet
  // moment after start-up has not come yet: Personalise is one tap away.
  const [lookWarm, setLookWarm] = useState<null | "build" | "lay" | "kept">(null);
  // The page as last made while it is out of sight: the same element, so the
  // hidden page is not made again on every second the song plays.
  const lookHeld = useRef<React.ReactNode>(null);
  const lookWarmed = useRef(false);
  const lookWarmTimer = useRef(0);
  const warmLook = (direct: boolean) => {
    loadLookSheet().then(() => {
      if (lookWarmed.current) return;
      lookWarmed.current = true;
      const lay = () => {
        // Opened for real in the meantime: nothing more to warm.
        if (lookOpenRef.current) return;
        setLookWarm("lay");
        // One frame lays it out; by the second it is hidden again, and
        // kept: the tap only shows it (9 Dec). Made new on the tap, the
        // first opening still built and laid out the whole page.
        requestAnimationFrame(() => requestAnimationFrame(() => setLookWarm(w => (w === "lay" ? "kept" : w))));
      };
      if (direct) lay();
      else { setLookWarm("build"); lookWarmTimer.current = window.setTimeout(lay, 1500); }
    }).catch(() => {});
  };
  useEffect(() => {
    const stop = whenQuiet(4000, 1000, () => warmLook(false));
    return () => { stop(); window.clearTimeout(lookWarmTimer.current); };
  }, []);
  // Made ahead again after every closing, once its slide out is over and the
  // screen is left alone: dropped after the first opening, every later one
  // built the whole page anew and was less smooth than the rest of Settings
  // (Caelan, 11 Dec).
  const lookWasOpen = useRef(false);
  useEffect(() => {
    if (lookOpen) { lookWasOpen.current = true; return; }
    if (!lookWasOpen.current) return;
    // Right after its slide out: opened again soon, it was still cold (11 Dec).
    return whenQuiet(TAB_MS + 50, 150, () => {
      if (lookOpenRef.current) return;
      lookWarmed.current = false;
      warmLook(true);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lookOpen]);
  const [playerWarm, setPlayerWarm] = useState(false);
  const playerWarmed = useRef(false);
  const hasSong = !!currentSong;
  // Back from the background the phone has thrown away what it drew, and the
  // first opening was the stiff one again (Caelan, 11 Dec): made ahead again
  // on every return, sooner than at start-up.
  const [warmRound, setWarmRound] = useState(0);
  useEffect(() => {
    const seen = () => {
      if (document.visibilityState !== "visible") return;
      // Personalise laid out again too, out of sight, once the screen is back.
      if (!lookOpenRef.current && lookWarmed.current) {
        lookWarmed.current = false;
        whenQuiet(300, 200, () => { if (!lookOpenRef.current) warmLook(true); });
      }
      if (playerExpandedRef.current) return;
      playerWarmed.current = false;
      setWarmRound(n => n + 1);
    };
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, []);
  useEffect(() => {
    if (!hasSong || playerWarmed.current) return;
    let off = 0;
    const stop = whenQuiet(warmRound ? 700 : 2500, warmRound ? 500 : 1000, () => {
      if (playerWarmed.current) return;
      playerWarmed.current = true;
      // In a transition, so React makes it in small pieces.
      startTransition(() => setPlayerWarm(true));
      off = window.setTimeout(() => setPlayerWarm(false), 2000);
    });
    return () => { stop(); window.clearTimeout(off); setPlayerWarm(false); };
  }, [hasSong, warmRound]);
  // The covers of the first playlists, decoded while nothing goes on. A
  // picture is decoded when it is first drawn, and big ones a phone draws
  // without it first and adds a frame or two later: going to Playlists, the
  // covers came in after the page (Caelan, 9 Dec). The pictures are kept, so
  // what is decoded stays.
  const decodedCovers = useRef(new Map<string, HTMLImageElement>());
  useEffect(() => {
    const want = playlists.map(p => p.coverPhoto).filter((u): u is string => !!u).slice(0, 12);
    if (!want.length) { decodedCovers.current = new Map(); return; }
    return whenQuiet(2500, 800, () => {
      const keep = new Map<string, HTMLImageElement>();
      for (const url of want) {
        let img = decodedCovers.current.get(url);
        if (!img) { img = new Image(); img.src = url; void img.decode().catch(() => {}); }
        keep.set(url, img);
      }
      decodedCovers.current = keep;
    });
  }, [playlists]);

  // Opened for real: no copy any more (openLook, expandFromMini, the drag).
  const warmDone = (which: "look" | "player") => {
    if (which === "look") { lookWarmed.current = true; window.clearTimeout(lookWarmTimer.current); setLookWarm(null); }
    else { playerWarmed.current = true; setPlayerWarm(false); }
  };
  const openLook = () => {
    // The preview's copy of the app, made now, before anything moves
    // (appCopy.ts): when the app already looks as the preview shows it.
    if (discoverOpenRef.current) { lookFromDiscover.current = true; setDiscoverOpen(false); }
    // Personalise goes over everything: Account & sync too, which was left
    // open above it after buying Pro from there.
    setAccountOpen(false);
    // The small copy of the app in Personalise is always the songs, with the
    // header and the player open: folded, it was a strange thing to choose by.
    setPage("songs");
    setChromeOpen(true);
    setPlayerFolded(false);
    setLookTheme(theme);
    setLookOpen(true);
    warmDone("look");
    // A beat after the code is read, so Personalise has drawn before Settings goes.
    if (!lookReady()) loadLookSheet().then(() => setTimeout(() => setLookLoaded(true), 60)).catch(() => setLookLoaded(true));
  };
  const closeLook = () => {
    setLookOpen(false);
    if (lookFromDiscover.current) { lookFromDiscover.current = false; setDiscoverOpen(true); }
  };
  const [cleanupOpen, setCleanupOpen] = useState(false);
  const sync = useSync();
  // Christmas brings its own icon (Caelan, 3 Dec). Whoever put it on before
  // that came gets it once, now; picked away after this, it stays away.
  const xmasIconOnce = async () => {
    try {
      if ((await Preferences.get({ key: "mptree_xmas_icon_once" })).value) return;
      await Preferences.set({ key: "mptree_xmas_icon_once", value: "1" });
      const l = getLook();
      if (l.env === "xmas" && l.icon === "classic") { saveLook({ icon: "xmas" }); System.setAppIcon({ icon: "xmas", restart: false }).catch(() => {}); }
    } catch { /* next time */ }
  };
  useEffect(() => { void loadLook().then(xmasIconOnce); loadBackground(); loadPro(); void loadListen().then(loadUsage); loadXmas(); }, []);
  // Pro in the Christmas days: the limited edition of Christmas (the green
  // record, the snow, the icon) is theirs to keep (xmas.ts).
  useEffect(() => { if (pro) claimLimited(); }, [pro]);

  // Keep the WebView below the Android status bar. CSS env(safe-area-inset-top)
  // is unreliable on Capacitor Android (often reports 0), so we explicitly turn
  // off overlay and colour the bar to match the theme. No-ops on web.
  // The bar takes the ground colour, which a Pro shade can change.
  // Shuffle and selection are violet, except in the two styles with a name,
  // which bring their own colour for them: pink in Aviela, green in Lantern.
  // Aviela is on while there are flowers, Lantern while its record is.
  // Shuffle and selection wear the style's own colour in Aviela and Lantern,
  // and Christmas red in Christmas, violet everywhere else. Which world is on
  // says it (look.env), not the flowers or the record: Custom may wear either
  // without becoming a style.
  const styleTint = look.env === "aviela" ? AVIELA_PINK : look.env === "lantern" ? LANTERN_GREEN : look.env === "xmas" ? XMAS.red : null;
  // Lantern goes further and lights the accent too (lanternAccent).
  const tinted = <P extends { violet: string; bg: string; accent: string }>(p: P): P => {
    if (!styleTint) return p;
    return { ...p, violet: styleTint, ...(styleTint === LANTERN_GREEN ? lanternAccent(p) : null) };
  };
  const TH = tinted(paletteFor(theme, look.dark, look.light));
  // Discover's palette: the dark one, on pure black. A dark theme keeps its
  // own shade for the rest (Lantern's green), a light one takes the plain dark.
  // Kept as the same object while its colours stay: Discover keeps its whole
  // page drawn for as long as its palette is the same one, and a new object
  // on every render of the app drew all of it again on every fold (18 Dec).
  const discoverTHNext = { ...(isDarkPalette(TH) ? TH : { ...TH, ...DARK }), bg: "#000000" };
  const discoverTHRef = useRef(discoverTHNext);
  {
    const a = discoverTHRef.current as unknown as Record<string, unknown>, b = discoverTHNext as unknown as Record<string, unknown>;
    const ks = Object.keys(b);
    if (ks.length !== Object.keys(a).length || ks.some(k => a[k] !== b[k])) discoverTHRef.current = discoverTHNext;
  }
  const discoverTH = discoverTHRef.current;
  // What the style draws on the ground: Aviela's flowers or Lantern's light.
  const ground = styleTint === LANTERN_GREEN ? lanternBackdrop(theme === "dark") : groundFlowersOf(wornFlowers(look));
  const background = useBackground();
  // The background photo belongs to Custom: Aviela and Lantern have their own.
  // One of MPTree's own (Lantern's light) goes before the photo when picked.
  const bgPreset = look.env === "custom" ? background.preset : null;
  const bgPhoto = look.env === "custom" && !bgPreset ? background.photo : undefined;
  // Until the theme and its shade are read: last time's, as the loading screen.
  const statusBarColor = isInitializing && startLook ? startLook.bg : TH.bg;
  useEffect(() => {
    if (isInitializing) return;
    saveStart({ theme, bg: TH.bg, text: TH.text, muted: TH.muted });
    System.setStart({ dark: isDarkPalette(TH), ground: TH.bg }).catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInitializing, theme, TH.bg, TH.text, TH.muted]);
  useEffect(() => {
    const dark = theme === "dark";
    StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
    StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => {});
    StatusBar.setBackgroundColor({ color: statusBarColor }).catch(() => {});
  }, [theme, statusBarColor]);
  // The navigation bar: the theme's, and black under Discover's black page.
  useEffect(() => {
    const dark = theme === "dark" || discoverOpen;
    System.setNavBar({ light: !dark, color: discoverOpen ? "#000000" : statusBarColor, ground: discoverOpen ? "#000000" : statusBarColor }).catch(() => {});
  }, [theme, statusBarColor, discoverOpen]);
  // The page's own ground (index.css) is the colour of what is on screen: on
  // a light theme it was white under Discover's black, and showed as a white
  // strip wherever the page let it through, as above the keyboard (17 Dec).
  // Before the frame is drawn, so it changes with the page.
  useLayoutEffect(() => {
    document.documentElement.style.setProperty("--mp-ground", discoverOpen ? discoverTH.bg : TH.bg);
  }, [discoverOpen, discoverTH.bg, TH.bg]);

  // What Clean up would offer. Counted even without Pro, for the Settings row.
  const cleanupSuspects = React.useMemo(() => findSuspects(songs), [songs]);
  // Songs in the library more than once, and songs that share a name. The
  // not-songs above are left out of it: they are offered on their own.
  const cleanupTwins = React.useMemo(
    () => findTwins(songs, meta, new Set(cleanupSuspects.map(x => x.song.id))),
    [songs, meta, cleanupSuspects]);

  const getMeta    = (s: Song) => meta[s.id] || {};
  const dispName   = (s: Song) => getMeta(s).customName   || s.title;
  const dispArtist = (s: Song) =>
    getMeta(s).customArtist || (!isMissingArtist(s.artist) ? s.artist : "");
  const isLiked    = (s: Song) => !!getMeta(s).liked;
  // Lit tiles in the song menus (SongActionTiles): set to play next, and the
  // song the phone rings with. That one is asked of Android at the start and
  // on every return to the app, as it can be changed in the phone's settings.
  const isNextUp   = (s: Song) => playNextQueue.includes(s.id);
  const [ringtonePath, setRingtonePath] = useState<string | null>(null);
  const isRingtone = (s: Song) => ringtonePath !== null && s.uri === ringtonePath;
  const showToast  = (m: string, action?: ToastAction) => setToast({ msg: m, action });
  const showError  = useCallback((m: string) => setToast({ msg: "⚠ " + m }), []);
  const fmt        = (ms: number) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`; };

  const toNativeTrack = useCallback((t: Song) => ({
    path:   t.uri,
    title:  metaRef.current[t.id]?.customName ?? t.title,
    artist: metaRef.current[t.id]?.customArtist ?? (!isMissingArtist(t.artist) ? t.artist : ""),
    isCut:  !!t.isCut,
    ...(t.isCut ? { cutFrom: Math.round(t.cutFrom ?? 0), cutTo: Math.round(t.cutTo ?? 0) } : null),
  }), []);

  // ── flushSession ──────────────────────────────────────────────────────────
  const flushSessionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionNow = useCallback((): Parameters<typeof saveSession>[0] => ({
        filter:       filterRef.current,
        playMode:     playModeRef.current,
        repeat:       repeatOnRef.current,
        repeatAll:    repeatAllRef.current,
        currentId:    curRef.current?.id,
        queueIds:     playModeRef.current === "shuffle" || playSourceRef.current
                        ? queueRef.current.map(s => s.id)
                        : undefined,
        playSource:   playSourceRef.current ?? undefined,
        positionMs:   currentTimeRef.current,
        isPlaying:    isPlayingRef.current,
        crossfadeMs:  crossfadeMsRef.current,
        playbackSpeed: playbackSpeedRef.current,
        eqEnabled:    eqEnabledRef.current,
        eqBandLevels: eqBandLevelsRef.current,
        theme:        themeRef.current,
        playNextQueue: playNextQueueRef.current,
  }), []);
  // The session is small and is written down often: on every change of song
  // and every few seconds while playing. Meta is not small (covers, lyrics),
  // so that waits for `andMeta`, when the app is being left; until then the
  // timer in saveMeta has it.
  const flushMetaRef = useRef(false);
  const flushSession = useCallback((andMeta = false) => {
    if (andMeta) flushMetaRef.current = true;
    if (flushSessionTimer.current) return;
    flushSessionTimer.current = setTimeout(() => {
      flushSessionTimer.current = null;
      if (flushMetaRef.current && metaDirtyRef.current) {
        metaDirtyRef.current = false;
        saveMetaNow(metaRef.current);
      }
      flushMetaRef.current = false;
      saveSession(sessionNow());
    }, 0);
  }, [sessionNow]);

  // ── Scan ──────────────────────────────────────────────────────────────────
  const scanMusic = useCallback(async (): Promise<Song[]> => {
    const since = libTick.current;
    const turn = ++scanTurn.current;
    try {
      const [r, persistedCuts] = await Promise.all([MusicScanner.scan(), loadCutTracks()]);
      setPermissionDenied(false);
      const scannedWithIds: Song[] = r.songs.map((s: Song) => ({ ...s, id: s.uri }));
      // A later scan was here first: what this one saw is older.
      if (turn < scanDone.current) return songsRef.current;
      scanDone.current = turn;
      // The bin as it is now, not as it was when the scan began.
      const blocked = new Set(removedRef.current.map((s: Song) => s.id));
      for (const [id, n] of wentAway.current) if (n > since) blocked.add(id);
      const sorted = [...scannedWithIds].filter((s: Song) => !blocked.has(s.id)).sort((a: Song, b: Song) => (b.dateAdded || 0) - (a.dateAdded || 0));
      const cutIds = new Set(persistedCuts.filter((s: Song) => !blocked.has(s.id)).map((s: Song) => s.id));
      const scannedResult = [...persistedCuts.filter((s: Song) => cutIds.has(s.id)), ...sorted];
      const there = new Set(scannedResult.map(s => s.id));
      const late = songsRef.current.filter(s => !there.has(s.id) && !blocked.has(s.id) && (cameIn.current.get(s.id) ?? 0) > since);
      const result = late.length ? [...late, ...scannedResult] : scannedResult;
      // Every return to the app scans again. When nothing changed the list
      // stays the very same one, so coming back does not redraw every row
      // (and everything that is worked out from the songs) in the frames the
      // app is shown again, which showed as a flicker (Caelan, 27 Nov).
      setSongs(prev => (sameSongs(prev, result) ? prev : result));

      return result;
    } catch (e) {
      // Permission denied is an expected outcome, not a crash — show a clear
      // recovery screen instead of a toast that vanishes and an empty list.
      const msg = String((e as { message?: string })?.message ?? e ?? "");
      if (/permission/i.test(msg) && /deni/i.test(msg)) {
        setPermissionDenied(true);
      } else {
        showError(t("Scan failed: ") + e);
      }
      return [];
    }
  }, [showError]);

  const openAppSettings = useCallback(() => {
    MusicScanner.openAppSettings().catch(() => {});
  }, []);

  // `session`: what was saved when the app was last on screen. On a cold start
  // over music that kept playing (the app was swiped away, the service played
  // on) the song comes from the service, and the queue it is part of from
  // there: without it the app showed the song alone, with no Up next and a
  // next button that had nowhere to go.
  /** After a reopen: the playlist the saved queue came from, so Next up says
   *  its name, the playlist marks the song, and turning shuffle off goes on
   *  in the playlist's own order. */
  const restorePlaylistContext = (session: Awaited<ReturnType<typeof loadSession>> | undefined, saved: Song[]) => {
    const src = session?.playSource;
    if (!src) return;
    setPlaySource(src);
    const pl = src.startsWith("pl:") ? storedPlaylistsRef.current.find(p => `pl:${p.id}` === src) : undefined;
    const savedById = indexById(saved);
    const own = pl ? pl.songIds.map(id => savedById.get(id)).filter((s): s is Song => !!s) : [];
    playContextRef.current = own.length ? own : saved;
  };

  /** The TV launcher's Shuffle music: the service shuffled every song and plays
   *  them without the app having been asked. Take its queue over, so Up next and
   *  Next are the shuffled songs, not the Songs list. False when it did not. */
  const adoptNativeShuffle = async (pool: Song[]): Promise<boolean> => {
    try {
      const nq = await AudioPlayer.getQueue();
      if (!nq.shuffledAll || !nq.paths.length) return false;
      const byUri = new Map<string, Song>();
      for (const s of pool) if (!byUri.has(s.uri) || !s.isCut) byUri.set(s.uri, s);
      const q = nq.paths.map(p => byUri.get(p)).filter((s): s is Song => !!s);
      if (!q.length) return false;
      setQueue(q); setPlayMode("shuffle"); playContextRef.current = pool; setPlaySource(null);
      return true;
    } catch { return false; }
  };
  /** The same for syncToNativePath, which is made once: set further down, once
   *  the library (songsRef) is there to take the songs from. */
  const adoptNativeShuffleRef = useRef<() => void>(() => {});

  const resyncFromNative = async (scanned: Song[], session?: Awaited<ReturnType<typeof loadSession>>) => {
    try {
      const native = await AudioPlayer.getCurrentSong();
      if (!native?.path) return false;
      // A cut and its source are the same file: the one on stays the one on.
      const cur = curRef.current;
      const match = cur && cur.uri === native.path && scanned.some(s => s.id === cur.id)
        ? scanned.find(s => s.id === cur.id)!
        : scanned.find(s => s.uri === native.path);
      if (!match) return false;
      const [{ position }, { duration: dur }] = await Promise.all([AudioPlayer.getCurrentPosition(), AudioPlayer.getDuration()]);
      // The same song stays the same object: a new one, after every return to
      // the app, moved the list to it and loaded its cover again.
      setCurrent(prev => (prev && prev.id === match.id && sameSongs([prev], [match]) ? prev : match));
      setCurrentTime(position); currentTimeRef.current = position;
      if (dur > 0) setDuration(dur);
      setPlaying(native.isPlaying); loadedRef.current = true;
      const saved = session?.queueIds
        ? session.queueIds.map((id: string) => scanned.find(s => s.id === id)).filter((s): s is Song => !!s)
        : [];
      if (!queueRef.current.some(s => s.id === match.id) && saved.some(s => s.id === match.id)) {
        restorePlaylistContext(session, saved);
      }
      setQueue(prev => prev.some(s => s.id === match.id) ? prev
        : saved.some(s => s.id === match.id) ? saved
        : [match]);
      // Started by the TV launcher while the app was closed: its whole shuffle.
      if (!saved.some(s => s.id === match.id)) void adoptNativeShuffle(scanned);
      return true;
    } catch { return false; }
  };

  useEffect(() => {
    // ── Two-phase startup ────────────────────────────────────────────────
    // Phase 1 (here) only touches local app data — no permission prompts —
    // so the loading screen can finish cleanly. Phase 2 (runLibraryScan)
    // does the actual music scan, which is what makes Android show its
    // media-access dialog; it fires once the loading screen is GONE.
    let pendingSession: Awaited<ReturnType<typeof loadSession>> = {};
    let scanStarted = false;

    const runLibraryScan = async () => {
      if (scanStarted) return;
      scanStarted = true;
      try {
        const scanned = await scanMusic();
        const session = pendingSession;
        // Someone new: whether MPTree found any music, found none, or was not
        // let in. Counted once per install (counter.ts).
        if (firstRunRef.current) {
          if (scanned.length > 0) countFirstLibrary("songs");
          else MusicScanner.hasAccess().then(r => countFirstLibrary(r.granted ? "empty" : "denied")).catch(() => {});
        }

        const resynced = await resyncFromNative(scanned, session);
        if (!resynced && session.currentId) {
          const found = scanned.find(s => s.id === session.currentId);
          if (found) {
            const savedQueue = session.queueIds
              ? session.queueIds.map((id: string) => scanned.find((s: Song) => s.id === id)).filter((s): s is Song => !!s)
              : [];
            const restoredQueue = savedQueue.some(s => s.id === found.id) ? savedQueue : [found];
            if (restoredQueue === savedQueue) restorePlaylistContext(session, savedQueue);
            setQueue(restoredQueue); setCurrent(found); setCurrentTime(session.positionMs ?? 0);
            currentTimeRef.current = session.positionMs ?? 0; setPlaying(false); loadedRef.current = false;
          }
        }
      } finally {
        setLibraryReady(true);
        setTimeout(() => { sessionReadyRef.current = true; }, 0);
      }
    };
    runLibraryScanRef.current = () => { void runLibraryScan(); };

    const initialize = async () => {
      try {
        // What the MPTree account needs to know before the library is read.
        await prepareSync().catch(() => {});
        const storedBin = await loadRemovedTracks();
        setRemovedSongs(storedBin);
        const storedMeta = await loadMeta();
        metaRef.current = storedMeta; setMeta(storedMeta);
        // Not read: they are still stored, and nothing writes over them.
        if (metaHeld()) showToast(t("Your song names and covers could not be read. Close MPTree and open it again."));
        // Lost since the last start and taken back from a day kept (storage.ts).
        else if (metaRestored()) showToast(t("Your song names and covers were put back."));

        const storedPlaylists = await loadPlaylists();
        storedPlaylistsRef.current = storedPlaylists;
        setPlaylists(storedPlaylists);

        const session = await loadSession();
        pendingSession = session;

        if (session.filter)   setFilter(session.filter);
        if (session.playMode) setPlayMode(session.playMode === "repeat" ? "off" : session.playMode);
        setRepeatOn(session.repeat === true || session.playMode === "repeat");
        setRepeatAll(session.repeatAll === true);
        if (session.crossfadeMs != null) {
          setCrossfadeMs(session.crossfadeMs);
          crossfadeMsRef.current = session.crossfadeMs;
        }
        if (session.playbackSpeed != null && session.playbackSpeed > 0) {
          setPlaybackSpeed(session.playbackSpeed);
          playbackSpeedRef.current = session.playbackSpeed;
        }
        if (session.eqEnabled != null) {
          setEqEnabled(session.eqEnabled);
          eqEnabledRef.current = session.eqEnabled;
        }
        if (Array.isArray(session.eqBandLevels) && session.eqBandLevels.length) {
          setEqBandLevels(session.eqBandLevels);
          eqBandLevelsRef.current = session.eqBandLevels;
        }
        // Someone opening MPTree for the first time gets it white. The state
        // starts dark so the loading screen of everyone else matches
        // Android's black splash.
        const firstTheme = session.theme ?? "light";
        setTheme(firstTheme);
        themeRef.current = firstTheme;
        if (Array.isArray(session.playNextQueue) && session.playNextQueue.length) {
          setPlayNextQueue(session.playNextQueue);
          playNextQueueRef.current = session.playNextQueue;
        }

        AudioPlayer.setPlayMode({ mode: session.repeat ? "repeat" : session.repeatAll ? "repeatAll" : session.playMode ?? "off" }).catch(() => {});
        if (session.crossfadeMs)  AudioPlayer.setCrossfadeDuration({ milliseconds: session.crossfadeMs }).catch(() => {});
        if (session.playbackSpeed && session.playbackSpeed !== 1) AudioPlayer.setPlaybackSpeed({ speed: session.playbackSpeed }).catch(() => {});
        if (session.eqEnabled)    AudioPlayer.setEqualizerEnabled({ enabled: true }).catch(() => {});
        if (Array.isArray(session.eqBandLevels) && session.eqBandLevels.length)
          AudioPlayer.setEqualizerBandLevels({ levels: session.eqBandLevels }).catch(() => {});

      } finally {
        // Always clear the loading screen, even if something above threw —
        // otherwise the app would be stuck behind it forever.
        setIsInitializing(false);
        initDoneRef.current = true;
        scanEarly();
      }
    };
    initialize();
    countDaily("open");
    const readRingtone = () => { MusicScanner.getRingtone().then(r => setRingtonePath(r.path ?? null)).catch(() => {}); };
    readRingtone();
    let awayAt = 0, rescan = 0;
    // Where the song is now, nothing more.
    const back0 = () => Promise.all([AudioPlayer.getCurrentPosition(), AudioPlayer.getDuration()])
      .then(([{ position }, { duration: dur }]) => { setCurrentTime(position); currentTimeRef.current = position; if (dur > 0) setDuration(dur); })
      .catch(() => {});
    const sub = CapApp.addListener("appStateChange", ({ isActive }) => {
      if (isActive) { countDaily("open"); readRingtone(); backAtRef.current = Date.now(); }
      // Back after a long time away, the per-song menu is gone, so returning
      // never lands on a stale menu for a song since scrolled away from. A
      // short trip out keeps it: sharing, or the switch the ringtone needs,
      // and back to the menu it was done from (Caelan, 21 Nov).
      if (!isActive) awayAt = Date.now();
      else if (awayAt && Date.now() - awayAt > 5 * 60_000) setMenuSong(null);
      // Coming back to the app during the welcome page, before Allow was
      // tapped, must not scan: that would put up the permission prompt with
      // nobody having asked for it.
      // The song that is on, and where in it, at once, from the list as it
      // is. The scan waits a moment: run at once, it and the whole list it
      // hands over took frames from Android showing the app again, the moment
      // the app is looked at most (9 Dec).
      window.clearTimeout(rescan);
      // Away for a moment only, such as a permission prompt, which pauses
      // the app without hiding it: nothing to look for again. A full scan
      // then ran each time a prompt closed, over the first list (9 Dec).
      const brief = !!awayAt && Date.now() - awayAt < 3000;
      if (isActive && !holdScanRef.current && brief) back0();
      else if (isActive && !holdScanRef.current) {
        const back = (fs: Song[]) => resyncFromNative(fs).then(ok => {
          if (!ok) Promise.all([AudioPlayer.getCurrentPosition(), AudioPlayer.getDuration()])
            .then(([{ position }, { duration: dur }]) => { setCurrentTime(position); currentTimeRef.current = position; if (dur > 0) setDuration(dur); })
            .catch(() => {});
        });
        back(songsRef.current);
        rescan = window.setTimeout(() => {
          if (!holdScanRef.current) scanMusic().then(back);
        }, 450);
      } else { flushSession(true); }
    });
    const leave = () => flushSession(true);
    const pauseSub = CapApp.addListener("pause" as any, leave);
    const onVis = () => { if (document.visibilityState === "hidden") leave(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", leave);
    return () => {
      window.clearTimeout(rescan);
      sub.then(s => s.remove());
      pauseSub.then(s => s.remove()).catch(() => {});
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", leave);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!sessionReadyRef.current) return;
    flushSession();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, playMode, repeatOn, repeatAll, currentSong, queue, playSource, crossfadeMs, playbackSpeed, eqEnabled, eqBandLevels, playNextQueue, theme]);

  useEffect(() => { if (!sessionReadyRef.current || meta === statsMetaRef.current) return; saveMeta(meta); }, [meta]);

  useEffect(() => {
    if (!sessionReadyRef.current) return;
    // The service only needs to know about repeat; shuffle is the queue's order.
    AudioPlayer.setPlayMode({ mode: repeatOn ? "repeat" : repeatAll ? "repeatAll" : playMode }).catch(() => {});
  }, [playMode, repeatOn, repeatAll]);

  useEffect(() => {
    if (!sessionReadyRef.current) return;
    AudioPlayer.setCrossfadeDuration({ milliseconds: crossfadeMs }).catch(() => {});
  }, [crossfadeMs]);

  useEffect(() => {
    if (!sessionReadyRef.current) return;
    AudioPlayer.setPlaybackSpeed({ speed: playbackSpeed }).catch(() => {});
  }, [playbackSpeed]);

  // ── Sleep timer: fixed-clock countdown ────────────────────────────────────
  // When sleepUntil is set, tick once a second and pause playback the moment
  // the deadline is reached. The service keeps the same time (setSleepTimer)
  // and does the pausing on a phone with its screen off, where this page
  // stands still; it says so with "sleepDone". (End-of-track mode is handled
  // separately, in the native-advance sync path.) Not persisted across app restarts on purpose:
  // a sleep timer surviving a relaunch would be surprising.
  useEffect(() => {
    if (sleepUntil == null) return;
    const check = () => {
      if (sleepUntilRef.current == null) return;
      const over = Date.now() - sleepUntilRef.current;
      if (over >= 0) {
        // Long past: the page stood still and the service has paused already.
        // Whatever plays now was started since, so it is left alone.
        if (over > 5000 && Capacitor.isNativePlatform()) { setSleepUntil(null); sleepUntilRef.current = null; return; }
        AudioPlayer.pause().catch(() => {});
        setPlaying(false);
        setSleepUntil(null);
        sleepUntilRef.current = null;
        showToast(t("Sleep timer: playback paused"));
      }
    };
    const iv = setInterval(check, 1000);
    return () => clearInterval(iv);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sleepUntil]);

  const setSleepTimer = useCallback((minutes: number | "endOfTrack" | null) => {
    hapticImpact("light");
    AudioPlayer.setSleepTimer({ milliseconds: typeof minutes === "number" ? minutes * 60_000 : 0, endOfTrack: minutes === "endOfTrack" }).catch(() => {});
    setSleepMinutes(typeof minutes === "number" ? minutes : null);
    if (minutes === null) {
      setSleepUntil(null); sleepUntilRef.current = null;
      setSleepEndOfTrack(false); sleepEndOfTrackRef.current = false;
      showToast(t("Sleep timer off"));
      return;
    }
    if (minutes === "endOfTrack") {
      setSleepEndOfTrack(true); sleepEndOfTrackRef.current = true;
      setSleepUntil(null); sleepUntilRef.current = null;
      showToast(t("Will pause at end of track"));
      return;
    }
    const until = Date.now() + minutes * 60_000;
    setSleepUntil(until); sleepUntilRef.current = until;
    setSleepEndOfTrack(false); sleepEndOfTrackRef.current = false;
    showToast(t("Sleep timer set for {n} min", { n: minutes }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!sessionReadyRef.current) return;
    AudioPlayer.setEqualizerEnabled({ enabled: eqEnabled }).catch(() => {});
  }, [eqEnabled]);

  useEffect(() => {
    if (!sessionReadyRef.current || !eqBandLevels.length) return;
    AudioPlayer.setEqualizerBandLevels({ levels: eqBandLevels }).catch(() => {});
  }, [eqBandLevels]);

  /** A song's cover, its own photo or the one in the file, decoded and with
   *  its colour, so it is drawn in the first frame it is on. */
  const readArt = useCallback((s: Song): Promise<{ url: string | null; rgb: string | null; own: boolean }> => {
    const own = metaRef.current[s.id]?.customPhoto;
    if (!own && metaRef.current[s.id]?.noCover) return Promise.resolve({ url: null, rgb: null, own: false });
    const known = artAhead.current.get(s.id);
    if (known && (own ? known.own && known.url === own : !known.own)) return Promise.resolve(known);
    // One read per song at a time: a song that comes on while its cover is
    // still being read ahead waits for that read.
    const key = `${s.id}|${own ? "own" : "file"}`;
    const under = artReading.current.get(key);
    if (under) return under;
    const read = (async () => {
      let url: string | null = own ?? null;
      // The file is only asked when there is no photo of the user's own.
      if (!own) {
        try {
          const { art } = await AudioPlayer.getAlbumArt({ path: s.uri });
          url = art ? `data:image/jpeg;base64,${art}` : null;
        } catch { url = null; }
      }
      if (!url) return { url: null, rgb: null, own: false };
      const img = new Image();
      img.src = url;
      await img.decode().catch(() => {});
      const rgb = await extractDominantColor(url).catch(() => null);
      const got = { url, rgb, own: !!own };
      const ahead = artAhead.current;
      ahead.delete(s.id);
      ahead.set(s.id, got);
      // A cover can be a megabyte: the last three only.
      while (ahead.size > 3) ahead.delete(ahead.keys().next().value!);
      return got;
    })().finally(() => { artReading.current.delete(key); });
    artReading.current.set(key, read);
    return read;
  }, []);

  // Read again when the photo of the song that is on changes or goes.
  const onMeta = currentSong ? meta[currentSong.id] : undefined;
  const currentArtIs = onMeta?.customPhoto ? `own${onMeta.customPhoto.length}` : onMeta?.noCover ? "none" : "file";
  useEffect(() => {
    // Nothing on: what is left is never shown, as every use asks for the song.
    if (!currentSong) return;
    const song = currentSong, id = song.id;
    let cancelled = false;
    // A phone slow to read it does not keep the cover of the song before on.
    const late = window.setTimeout(() => { if (!cancelled) setArtReadyId(id); }, 700);
    void readArt(song).then(({ url, rgb, own }) => {
      if (cancelled) return;
      window.clearTimeout(late);
      // A photo of the user's own is taken from meta first (nowPlayingPhoto).
      setNowPlayingArt(url && !own ? { id, url } : null);
      setNowPlayingColor(rgb ? { id, rgb } : null);
      setArtReadyId(id);
      // The next one's too, so a skip, or the next song coming on by itself,
      // changes name and cover at once.
      const q = queueRef.current;
      const pinned = playNextQueueRef.current[0];
      const next = (pinned ? q.find(x => x.id === pinned) : undefined) ?? q[q.findIndex(x => x.id === id) + 1];
      if (next && next.id !== id) void readArt(next);
    });
    return () => { cancelled = true; window.clearTimeout(late); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSong, currentArtIs]);

  // Every list asks artCache for the file's cover; it is told which are off.
  useEffect(() => {
    const off = new Set<string>();
    for (const [id, m] of Object.entries(meta)) if (m?.noCover) off.add(id.split("__cut__")[0]);
    setHiddenArt(off);
  }, [meta]);

  // ── Sync user-picked covers to native ─────────────────────────────────────
  // The lock screen and the notification show the photo a song was given, so
  // native needs every one of them, by file path (what it plays). applyEdit
  // pushes a cover as it is set, but photos also arrive from a backup restore
  // or from the account, and a cut has its own id over the same file. So this
  // runs whenever the photos change, a moment after, and pushes only what is
  // new or different. What landed is kept as path -> a short signature of the
  // photo, so an unchanged library does no work at all.
  // "2": handed over again once, as they were kept at half their size before.
  const artSig = (url: string) => `2:${url.length}:${url.slice(-24)}`;
  // Only the photos matter here, not plays or likes: a cheap summary of them.
  const photoSum = useMemo(() => Object.values(meta).reduce((n, m) => n + (m?.customPhoto ? m.customPhoto.length : m?.noCover ? 1 : 0), 0), [meta]);
  useEffect(() => {
    if (isInitializing) return;
    let cancelled = false;
    const timer = window.setTimeout(() => { void (async () => {
      try {
        const { value } = await Preferences.get({ key: "mptree_track_art_pushed" });
        if (cancelled) return;
        // Older builds kept a plain list of ids, which were the paths.
        const parsed: unknown = value ? JSON.parse(value) : {};
        const pushed: Record<string, string> = Array.isArray(parsed)
          ? Object.fromEntries((parsed as string[]).map(p => [p, "?"]))
          : (parsed as Record<string, string>);

        const pathOf = new Map(songs.map(s => [s.id, s.uri]));
        const want = new Map<string, string>();   // path -> photo
        for (const [id, m] of Object.entries(metaRef.current)) {
          // "none": taken off, so the file's own is not shown there either.
          const art = m?.customPhoto ?? (m?.noCover ? "none" : undefined);
          if (!art) continue;
          const path = pathOf.get(id) ?? (id.includes("__cut__") ? id.split("__cut__")[0] : id);
          // A whole song's own photo wins over a cut's.
          if (!want.has(path) || id === path) want.set(path, art);
        }

        const landed = { ...pushed };
        let changed = false;
        for (const [path, url] of want) {
          if (cancelled) return;
          if (pushed[path] === artSig(url)) continue;
          try {
            await AudioPlayer.setTrackArt({ path, dataUrl: url });
            landed[path] = artSig(url); changed = true;
          } catch { /* the service is still binding: next time */ }
        }
        for (const path of Object.keys(pushed)) {
          if (cancelled) return;
          if (want.has(path)) continue;
          try {
            await AudioPlayer.setTrackArt({ path, dataUrl: null });
            delete landed[path]; changed = true;
          } catch { /* still ours to clear next time */ }
        }
        if (cancelled || !changed) return;
        await Preferences.set({ key: "mptree_track_art_pushed", value: JSON.stringify(landed) });
      } catch {
        // Nothing here is worth bothering the user about: the lock screen just
        // falls back to embedded art or the logo, exactly as it did before.
      }
    })(); }, 1500);
    return () => { cancelled = true; window.clearTimeout(timer); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInitializing, songs.length, photoSum]);

  // The colour for the mini player's tint comes with the cover (readArt).

  // Measure the scroll viewport height for list virtualization. Re-measures on
  // resize (orientation change, keyboard) so the visible-row window stays right.
  useEffect(() => {
    const measure = () => {
      if (scrollRef.current) setListViewportH(scrollRef.current.clientHeight);
      setWidePhone(viewW() >= WIDE_PHONE);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  // Bring the playing track into view whenever it changes. This is the app
  // scrolling, not the user, so it is flagged for the duration: without that
  // the header would fold away every time you hit shuffle or skip, because the
  // resulting jump looks exactly like a downward drag.
  useLayoutEffect(() => {
    // Music from a playlist stays in the playlist: the Songs page keeps its place.
    if (!currentSong || playSourceRef.current) return;
    // Armed here, up front, rather than only next to the scroll call: the list
    // can settle and emit scroll events before this effect's timer fires, and
    // any of those arriving unguarded would fold the header away.
    beginProgrammaticScroll();
    // Behind the big player, or just back from the background (Android moved
    // on to the next song meanwhile): the list is put at the song at once.
    // Back in the big player, the Songs list behind it was seen sliding to the
    // song (Caelan, 9 Dec).
    const quiet = playerExpandedRef.current || Date.now() - backAtRef.current < 2000 || document.visibilityState === "hidden";
    const behavior: ScrollBehavior = quiet ? "instant" : "smooth";
    const go = () => {
      // Re-armed so the window covers the smooth scroll that starts now.
      beginProgrammaticScroll();
      const el = songRowRefs.current.get(currentSong.id);
      if (el) {
        // Already in view: left where it is. Scrolling the list to the middle
        // on every skip moved the whole screen each time a song changed.
        const box = scrollRef.current?.getBoundingClientRect();
        const row = el.getBoundingClientRect();
        const top = box ? box.top + (parseFloat(getComputedStyle(scrollRef.current!).paddingTop) || 0) : 0;
        if (box && row.top >= top && row.bottom <= box.bottom - 140) return;
        el.scrollIntoView({ behavior, block: "center" });
        return;
      }
      // Virtualized: the target row isn't mounted, so scroll by computed offset
      // (uniform rows + the pull spacer height, centered in the viewport).
      const list = displayListRef.current;
      const idx = list.findIndex(s => s.id === currentSong.id);
      const cont = scrollRef.current;
      if (idx < 0 || !cont) return;
      const ROW = rowHRef.current;
      // Rows start below the floating header's padding, so that has to be added
      // in. Read off the scroller rather than closed over: this effect is keyed
      // on [currentSong] alone, so a captured value would be whatever the inset
      // was when the track changed, and the padding is mid-transition during a
      // fold anyway. getComputedStyle gives the pixel that is actually there.
      const pad = parseFloat(getComputedStyle(cont).paddingTop) || 0;
      const target = Math.max(0, pad + Math.floor(idx / colsRef.current) * ROW - cont.clientHeight / 2 + ROW / 2);
      cont.scrollTo({ top: target, behavior });
    };
    if (quiet) {
      // Before this frame is drawn, and with the rows of where it lands: the
      // virtual window follows the scroll only a frame later, which showed
      // a moment of empty list.
      scrollAndHold(go);
      const cont = scrollRef.current;
      if (cont) setListScrollTop(cont.scrollTop);
      return;
    }
    const t = setTimeout(() => scrollAndHold(go), 120);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSong]);

  // A new layout keeps the list where it was: the playing song in the middle,
  // else the song that was at the top stays at the top. The list kept its
  // scroll in pixels before, and a grid is so much shorter than a list that
  // it landed somewhere else entirely (Caelan, 21 Nov).
  const layoutAnchorRef = useRef<{ id: string; center: boolean; offset: number } | null>(null);
  const takeLayoutAnchor = () => {
    const list = displayListRef.current;
    const cont = scrollRef.current;
    const cur = curRef.current;
    if (!cont || !list.length) return null;
    if (cur && list.some(s => s.id === cur.id)) return { id: cur.id, center: true, offset: 0 };
    const pad = parseFloat(getComputedStyle(cont).paddingTop) || 0;
    // At the top it stays at the top.
    if (cont.scrollTop <= pad) return null;
    const line = Math.max(0, Math.floor((cont.scrollTop - pad) / rowHRef.current));
    const s = list[Math.min(list.length - 1, line * colsRef.current)];
    return s ? { id: s.id, center: false, offset: pad + line * rowHRef.current - cont.scrollTop } : null;
  };
  useLayoutEffect(() => {
    const a = layoutAnchorRef.current;
    layoutAnchorRef.current = null;
    const cont = scrollRef.current;
    if (!a || !cont) return;
    const idx = displayListRef.current.findIndex(s => s.id === a.id);
    if (idx < 0) return;
    beginProgrammaticScroll();
    const pad = parseFloat(getComputedStyle(cont).paddingTop) || 0;
    const ROW = rowHRef.current;
    const rowTop = pad + Math.floor(idx / colsRef.current) * ROW;
    cont.scrollTop = Math.max(0, a.center ? rowTop - cont.clientHeight / 2 + ROW / 2 : rowTop - a.offset);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [songsLayout]);

  // ── Position polling ─────────────────────────────────
  useEffect(() => {
    if (!isPlaying || !currentSong) return;
    let tick = 0;
    const iv = setInterval(async () => {
      if (dragging || document.hidden) return;
      try {
        const { position, duration: dur } = await AudioPlayer.getState();
        setCurrentTime(position); currentTimeRef.current = position;
        if (dur > 0) setDuration(dur);
        // A cut's end is the service's to keep, like the end of any file:
        // this poll stops when the screen goes off, and the service does not.
        tick++;
        if (tick % 5 === 0) flushSession();
      } catch { /* ignore */ }
    }, 500);
    return () => clearInterval(iv);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, currentSong, dragging]);

  // ── Native-authoritative playback sync (FIX: double-advance) ───────────────
  //
  // The native service is the single source of truth for what's playing and
  // for advancing tracks. JS no longer independently re-runs the "pick the
  // next song" logic on trackComplete (that caused songs to be skipped in
  // pairs / jump around). Instead:
  //
  //   • "stateChange" carries the native { isPlaying, path }. Whenever the path
  //     differs from our current song, native has advanced (auto-advance,
  //     crossfade promotion, lock-screen next, headset button) and we simply
  //     adopt that path: update currentSong, advance the queue index, and
  //     consume the Play-Next pin if it matched.
  //   • "trackComplete" now only fires when the native queue is EXHAUSTED, so
  //     it means "stop and reset the transport", never "advance".
  //
  // This keeps UI and native perfectly in lock-step without the old 800ms race
  // guard.
  const syncToNativePath = useCallback((path: string, nativeIsPlaying: boolean, index?: number) => {
    const cs = curRef.current;
    const q = queueRef.current;
    // The service also says where in the queue it is. A cut and its source
    // are the same file, so only that tells them apart.
    const at = index != null && index >= 0 ? q[index] : undefined;
    const exact = at && at.uri === path ? at : null;
    // Same track still playing — just reconcile the play/pause flag.
    if (cs && path === cs.uri && (!exact || exact.id === cs.id)) {
      setPlaying(nativeIsPlaying);
      return;
    }
    // Native moved to a different track. Find it in the current queue first
    // (covers shuffle + normal), then fall back to the display list.
    let next = exact ?? q.find(s => s.uri === path) ?? null;
    let sourceList = q;
    if (!next) {
      // What is being played from first (a playlist stays a playlist), and
      // only then the Songs list.
      const ctx = playContextRef.current ?? [];
      const inCtx = ctx.find(s => s.uri === path) ?? null;
      const list = inCtx ? ctx : displayListRef.current;
      next = inCtx ?? list.find(s => s.uri === path) ?? null;
      sourceList = list;
    }
    if (!next) return; // unknown path (e.g. stale) — ignore

    // End-of-track sleep timer: native tried to advance, but the user asked to
    // stop when the current track finished. Pause on the freshly-started track.
    if (sleepEndOfTrackRef.current) {
      setSleepEndOfTrack(false); sleepEndOfTrackRef.current = false;
      AudioPlayer.pause().catch(() => {});
      setCurrent(next);
      setCurrentTime(next.isCut ? (next.cutFrom ?? 0) : 0);
      currentTimeRef.current = next.isCut ? (next.cutFrom ?? 0) : 0;
      setPlaying(false);
      loadedRef.current = true;
      showToast(t("Sleep timer: playback paused"));
      return;
    }

    // Consume a matching Play-Next pin so it doesn't replay later.
    const pinned = playNextQueueRef.current;
    if (pinned.length > 0 && pinned[0] === next.id) {
      const newPinned = pinned.slice(1);
      setPlayNextQueue(newPinned);
      playNextQueueRef.current = newPinned;
    }

    // If native advanced within a list we weren't tracking as the queue
    // (normal sequential mode), adopt that list as the queue so skip/seek and
    // subsequent auto-advance stay consistent.
    if (!q.some(s => s.uri === path) && sourceList.length) {
      setQueue(sourceList);
      // Unless the service shuffled everything by itself (the TV launcher's
      // Shuffle music): then its queue is the one.
      adoptNativeShuffleRef.current();
    }

    setCurrent(next);
    setCurrentTime(next.isCut ? (next.cutFrom ?? 0) : 0);
    currentTimeRef.current = next.isCut ? (next.cutFrom ?? 0) : 0;
    setPlaying(nativeIsPlaying);
    loadedRef.current = true;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let listener: { remove(): void } | null = null;
    let stateListener: { remove(): void } | null = null;
    let sleepListener: { remove(): void } | null = null;
    let errorListener: { remove(): void } | null = null;

    // Coming back from the background, a row of stateChanges comes in at once:
    // the phone kept them while the page slept, one for each song it played
    // meanwhile, and each showed its song for a moment. Only the last of a
    // frame is taken now, and none while the page is not shown (Caelan, 9 Dec).
    type NativeState = { isPlaying: boolean; path?: string; index?: number };
    let latest: NativeState | null = null;
    let frame = 0;
    const take = () => {
      frame = 0;
      const e = latest;
      latest = null;
      if (!e) return;
      if (!e.path) { setPlaying(e.isPlaying); return; }
      syncToNativePath(e.path, e.isPlaying, e.index);
    };

    // Queue exhausted natively → stop and reset transport. Never advances.
    AudioPlayer.addListener("trackComplete", () => {
      // What came before it first, in its order.
      if (frame) { cancelAnimationFrame(frame); take(); }
      setPlaying(false);
      setCurrentTime(0);
      currentTimeRef.current = 0;
      loadedRef.current = false;
    }).then(l => { listener = l; });

    // Primary sync channel: adopt whatever native is actually playing.
    AudioPlayer.addListener("playError", ({ why }) => {
      showError(t("Your phone could not play these songs: {why}", { why: (why || "?").slice(0, 120) }));
    }).then(l => { errorListener = l; });

    AudioPlayer.addListener("sleepDone", () => {
      if (sleepUntilRef.current == null && !sleepEndOfTrackRef.current) return;
      setSleepUntil(null); sleepUntilRef.current = null;
      setSleepEndOfTrack(false); sleepEndOfTrackRef.current = false;
      showToast(t("Sleep timer: playback paused"));
    }).then(l => { sleepListener = l; });

    AudioPlayer.addListener("stateChange", (e: NativeState) => {
      // One without a song only says playing or not: the song of the one
      // before it stays.
      latest = e.path || !latest ? e : { ...latest, isPlaying: e.isPlaying };
      if (!frame) frame = requestAnimationFrame(take);
    }).then(l => { stateListener = l; });

    return () => { cancelAnimationFrame(frame); listener?.remove(); stateListener?.remove(); errorListener?.remove(); sleepListener?.remove(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncToNativePath]);

  // ── Display list ──────────────────────────────────────────────────────────
  // Every artist actually present, counted. Built from dispArtist, so an artist
  // typed into Edit shows up here exactly like one that came from the file.
  // The library as the lists show it: without the folders someone hid.
  const libSongs = useMemo(() => withoutHidden(songs, hiddenSet), [songs, hiddenSet]);
  const artistList = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of libSongs) {
      const a = dispArtist(s);
      if (!a || isMissingArtist(a)) continue;
      counts.set(a, (counts.get(a) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((x, y) => x.name.localeCompare(y.name));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [libSongs, meta]);

  // An artist can vanish underneath the filter: renamed in Edit, or its last
  // song removed. Derived rather than corrected in an effect, so the list can
  // never be left filtered to nothing by a name that is no longer there.
  const activeArtist = artistFilter && artistList.some(a => a.name === artistFilter)
    ? artistFilter
    : null;

  const isFavFilter = filter === "favorites";
  const displayList: Song[] = React.useMemo(() => {
    const processed = libSongs.filter(s =>
      (dispName(s).toLowerCase().includes(search.toLowerCase()) || dispArtist(s).toLowerCase().includes(search.toLowerCase())) &&
      (!isFavFilter || isLiked(s)) &&
      (!activeArtist || dispArtist(s) === activeArtist)
    ).slice().sort((a, b) => {
      if (filter === "favorites" || filter === "newest") return (b.dateAdded || 0) - (a.dateAdded || 0);
      if (filter === "oldest")       return (a.dateAdded || 0) - (b.dateAdded || 0);
      if (filter === "alphabetical") return dispName(a).localeCompare(dispName(b));
      if (filter === "artist")       return (dispArtist(a) || "zzz").localeCompare(dispArtist(b) || "zzz");
      return 0;
    });
    return isFavFilter ? [...processed.filter(isLiked), ...processed.filter(s => !isLiked(s))] : processed;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [libSongs, search, filter, meta, activeArtist]);
  displayListRef.current = displayList;


  // ── Playback ──────────────────────────────────────────────────────────────
  // What the service needs to play only a cut's part of its file.
  const cutBounds = (s: Song) =>
    s.isCut ? { cutFrom: Math.round(s.cutFrom ?? 0), cutTo: Math.round(s.cutTo ?? 0) } : null;

  // Counting a play changes meta, and everything worked out from meta (the
  // list, the smart playlists) is worked out again. That waits until the new
  // song is going, and gives way to whatever the screen is doing then.
  const countPlay = (id: string) => {
    const at = Date.now();
    setTimeout(() => React.startTransition(() => setMeta(prev => {
      const cur = prev[id] || {};
      const next = { ...prev, [id]: { ...cur, lastPlayedAt: at, playCount: (cur.playCount ?? 0) + 1 } };
      statsMetaRef.current = next;
      return next;
    })), 1500);
    void reviewSongPlayed();
  };

  const playSong = async (s: Song, q: Song[], titleOverride?: string, artistOverride?: string, blend = false) => {
    // Starting a track makes the app scroll to it. Flag that here, in the click
    // handler itself, rather than relying on the effect that performs the
    // scroll: effects run after paint and can be delayed, and a scroll event
    // arriving in that gap would read as the user dragging the list down.
    beginProgrammaticScroll();
    try {
      setQueue(q); setCurrent(s); setCurrentTime(0); setDuration(0); setPlaying(true); loadedRef.current = true;
      const title  = titleOverride  ?? getMeta(s).customName   ?? s.title;
      const artist = artistOverride ?? getMeta(s).customArtist ?? (!isMissingArtist(s.artist) ? s.artist : "");
      // Next and previous blend into the song when crossfade is on (native
      // decides: not into or out of a cut, not while paused).
      await AudioPlayer.play({ path: s.uri, title, artist, ...cutBounds(s), ...(blend && !s.isCut ? { blend: true } : null) });
      if (s.isCut && s.cutFrom && s.cutFrom > 0) { setCurrentTime(s.cutFrom); currentTimeRef.current = s.cutFrom; }
      const idx = q.findIndex(x => x.id === s.id);
      AudioPlayer.setQueue({ tracks: q.map(toNativeTrack), currentIndex: idx }).catch(() => {});
      countPlay(s.id);
    } catch (e) { showError(t("Play failed: ") + e); }
  };

  const togglePlay = async () => {
    if (!currentSong) return;
    try {
      if (!loadedRef.current) {
        await AudioPlayer.play({ path: currentSong.uri, title: dispName(currentSong), artist: dispArtist(currentSong), ...cutBounds(currentSong) });
        // The queue too, or next and previous (the widget's, the notification's)
        // had nothing to go by until a song was skipped in the app.
        { const q = queueRef.current.length ? queueRef.current : [currentSong];
          AudioPlayer.setQueue({ tracks: q.map(toNativeTrack), currentIndex: Math.max(0, q.findIndex(x => x.id === currentSong.id)) }).catch(() => {}); }
        const seekTarget = currentSong.isCut && currentTime <= (currentSong.cutFrom ?? 0) ? (currentSong.cutFrom ?? 0) : currentTime;
        if (seekTarget > 0) await AudioPlayer.seekTo({ milliseconds: seekTarget });
        loadedRef.current = true; setPlaying(true); return;
      }
      if (isPlaying) { await AudioPlayer.pause(); setPlaying(false); }
      else { await AudioPlayer.resume(); setPlaying(true); }
    } catch (e) { showError(t("Player error: ") + e); }
  };

  const seekTo = async (ms: number) => {
    if (!currentSong) return;
    try {
      if (!loadedRef.current) { await AudioPlayer.play({ path: currentSong.uri, title: dispName(currentSong), artist: dispArtist(currentSong), ...cutBounds(currentSong) }); await AudioPlayer.pause(); loadedRef.current = true; }
      await AudioPlayer.seekTo({ milliseconds: ms });
    } catch { /* ignore */ }
  };

  // ── skip ──────────────────────────────────────────────────────────────────
  // The queue is the single source of play order in EVERY mode. It used to be
  // consulted only in shuffle mode, with sequential mode walking displayList
  // instead — which is why a Play-Next pin was ignored unless shuffle was on.
  // handlePlayNext now splices the pinned track into the queue directly, so
  // both modes just step through the queue and pins are honoured either way.
  const skip = async (dir: -1 | 1) => {
    if (!currentSong) return;
    // A queue of just the current song is what is left after the app was
    // reopened over music that kept playing: the list on screen is the queue then.
    const ctx = playContextRef.current;
    const q = queue.length > 1 ? queue : ctx && ctx.length > 1 && ctx.some(s => s.id === currentSong.id) ? ctx : displayList;
    const idx = q.findIndex(s => s.id === currentSong.id);
    if (idx === -1) return;
    // Repeat all goes round: after the last song the first, and back.
    const nxt = q[idx + dir] ?? (repeatAll ? q[(idx + dir + q.length) % q.length] : undefined);
    if (!nxt) return;
    if (q !== queue) setQueue(q);
    // Next and previous switch at once; crossfade is for songs that end.
    playSong(nxt, q);
  };

  // ── Play Next ─────────────────────────────────────────────────────────────
  // Recording the id in playNextQueue only feeds the "Up Next" list; it does
  // NOT change what plays. The native service advances on its own from the
  // queue it was handed, so the pinned track has to be physically moved into
  // the queue (here and natively) or it never actually plays next.
  const handlePlayNext = useCallback((song: Song) => {
    const cur = curRef.current;

    // Nothing playing: there is no "next" to sit after, so just start it.
    if (!cur) {
      const q = [song];
      playContextRef.current = q;
      setPlaySource(null);
      setQueue(q);
      playSong(song, q);
      return;
    }
    if (song.id === cur.id) { showToast(t("Already playing")); return; }

    const base = queueRef.current.length ? queueRef.current : displayListRef.current;
    // Drop any existing copy first so re-pinning moves it instead of duplicating.
    const without = base.filter(s => s.id !== song.id);
    const curIdx = without.findIndex(s => s.id === cur.id);
    if (curIdx === -1) return;

    // Land after the current track AND after any pins already queued behind it,
    // so repeated Play Next taps keep their tap order.
    const pinned = playNextQueueRef.current;
    let insertAt = curIdx + 1;
    while (insertAt < without.length && pinned.includes(without[insertAt].id)) insertAt++;

    const newQ = [...without.slice(0, insertAt), song, ...without.slice(insertAt)];
    setQueue(newQ);
    AudioPlayer.setQueue({
      tracks: newQ.map(toNativeTrack),
      currentIndex: newQ.findIndex(s => s.id === cur.id),
    }).catch(() => {});

    setPlayNextQueue(prev => mergePins(prev, [song.id]));
    showToast(t("\"{name}\" plays next", { name: dispName(song) }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta, toNativeTrack]);

  // The multi-select version. Same rules as handlePlayNext, applied to a whole
  // selection at once: the songs land together, directly after the current
  // track, in the order they appear in the list rather than the order they were
  // ticked. Splicing into the queue (not just recording ids) matters for the
  // reason given above: native advances on its own and never reads playNextQueue.
  const handlePlayManyNext = useCallback((ids: string[]) => {
    const want = new Set(ids);
    const chosen = displayListRef.current.filter(s => want.has(s.id));
    if (!chosen.length) return;

    const cur = curRef.current;
    if (!cur) {
      playContextRef.current = chosen;
      setPlaySource(null);
      setQueue(chosen);
      playSong(chosen[0], chosen);
      return;
    }

    const toPin = chosen.filter(s => s.id !== cur.id);
    if (!toPin.length) { showToast(t("Already playing")); return; }

    const base = queueRef.current.length ? queueRef.current : displayListRef.current;
    const newQ = planPlayNext(base, cur.id, toPin, playNextQueueRef.current);
    if (!newQ) return;
    setQueue(newQ);
    AudioPlayer.setQueue({
      tracks: newQ.map(toNativeTrack),
      currentIndex: newQ.findIndex(s => s.id === cur.id),
    }).catch(() => {});

    setPlayNextQueue(prev => mergePins(prev, toPin.map(s => s.id)));
    showToast(toPin.length === 1 ? t("\"{name}\" plays next", { name: dispName(toPin[0]) }) : t("{n} songs play next", { n: toPin.length }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta, toNativeTrack]);

  // ── The player's "Next up" list ───────────────────────────────────────────
  // Pins are used up in queue order (see the track-change handler), so after
  // the queue changes by hand they are put back in the order they now play.
  const pinsInOrder = (q: Song[], from: number) => {
    const pins = new Set(playNextQueueRef.current);
    const kept = q.slice(from).filter(s => pins.has(s.id)).map(s => s.id);
    setPlayNextQueue(kept);
    playNextQueueRef.current = kept;
  };

  /** A song in "Next up" moved by its handle. Positions count from the first
   *  song after the one that is on. */
  const moveInQueue = useCallback((from: number, to: number) => {
    const cur = curRef.current;
    const q = queueRef.current;
    const at = cur ? q.findIndex(s => s.id === cur.id) : -1;
    if (at < 0) return;
    const rest = q.slice(at + 1);
    const [moved] = rest.splice(from, 1);
    if (!moved) return;
    rest.splice(to, 0, moved);
    const newQ = [...q.slice(0, at + 1), ...rest];
    setQueue(newQ);
    queueRef.current = newQ;
    AudioPlayer.setQueue({ tracks: newQ.map(toNativeTrack), currentIndex: at }).catch(() => {});
    pinsInOrder(newQ, at + 1);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toNativeTrack]);

  /** Songs moved inside a playlist (Reorder songs). Music playing from that
   *  playlist in order follows the new order from the song that is on; songs
   *  set to play next stay right after it. Shuffled music keeps its own order. */
  const followPlaylistOrder = useCallback((source: string, ordered: Song[]) => {
    if (playSourceRef.current !== source || playModeRef.current === "shuffle") return;
    const cur = curRef.current;
    const q = queueRef.current;
    const at = cur ? q.findIndex(s => s.id === cur.id) : -1;
    const pos = cur ? ordered.findIndex(s => s.id === cur.id) : -1;
    if (!cur || at < 0 || pos < 0) return;
    const pins = new Set(playNextQueueRef.current);
    const pinned = q.slice(at + 1).filter(s => pins.has(s.id));
    const isPinned = new Set(pinned.map(s => s.id));
    const before = ordered.slice(0, pos).filter(s => !isPinned.has(s.id));
    const after = ordered.slice(pos + 1).filter(s => !isPinned.has(s.id));
    const newQ = [...before, cur, ...pinned, ...after];
    playContextRef.current = ordered;
    setQueue(newQ);
    queueRef.current = newQ;
    AudioPlayer.setQueue({ tracks: newQ.map(toNativeTrack), currentIndex: before.length }).catch(() => {});
    pinsInOrder(newQ, before.length + 1);
  }, [toNativeTrack]);

  /** "Skip" next to the next song in the player: it goes to the end of the
   *  queue, and the one after it is next. */
  const skipUpNext = () => {
    const cur = curRef.current;
    const q = queueRef.current;
    const at = cur ? q.findIndex(s => s.id === cur.id) : -1;
    if (at < 0 || at + 1 >= q.length) return;
    const newQ = [...q];
    const [skipped] = newQ.splice(at + 1, 1);
    newQ.push(skipped);
    setQueue(newQ);
    queueRef.current = newQ;
    AudioPlayer.setQueue({ tracks: newQ.map(toNativeTrack), currentIndex: at }).catch(() => {});
    pinsInOrder(newQ, at + 1);
  };

  /** A tap on a song in "Next up": it plays now and the queue stays as it is,
   *  so what follows it is still what the list showed. */
  const playFromQueue = (song: Song) => {
    const q = queueRef.current;
    const at = q.findIndex(s => s.id === song.id);
    if (at < 0) return;
    playSong(song, q);
    pinsInOrder(q, at + 1);
  };

  // Fisher–Yates shuffle — uniform distribution. The old
  // `sort(() => Math.random() - 0.5)` is biased (comparator isn't a consistent
  // ordering) and clusters items on some engines.
  const shuffleArray = <U,>(arr: U[]): U[] => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const buildShuffleQ = (base: Song[]) => {
    const withDoubles = isFavFilter ? base.flatMap(s => isLiked(s) ? [s, s] : [s]) : base;
    return shuffleArray(withDoubles);
  };

  // ── Shuffle FAB ───────────────────────────────────────────────────────────
  const flipRepeat = (on: boolean) => {
    setRepeatOn(on); repeatOnRef.current = on;
    setRepeatAll(false); repeatAllRef.current = false;
    showToast(on ? t("Repeat on") : t("Repeat off"));
  };
  const onShufflePressStart = () => { shufflePressTimer.current = setTimeout(() => { hapticImpact("medium"); flipRepeat(!repeatOnRef.current); }, 600); };
  const onShufflePressEnd   = () => { if (shufflePressTimer.current) clearTimeout(shufflePressTimer.current); };
  const onShuffleClick = () => {
    hapticImpact("light");
    // While repeat is on the button shows it, and a tap turns it off.
    if (repeatOn || repeatAll) { flipRepeat(false); return; }
    if (!displayList.length) return;
    openChrome();
    const q = buildShuffleQ(displayList); setPlayMode("shuffle"); playContextRef.current = displayList; setPlaySource(null); playSong(q[0], q);
    showToast(isFavFilter ? t("Shuffling favorites") : t("Shuffling all songs"));
  };

  /** What is being played from, in its own order, without what has gone to
   *  the bin since. */
  const playContext = (): Song[] => {
    const from = playContextRef.current?.length ? playContextRef.current
      : queueRef.current.length ? queueRef.current : displayList;
    const binned = new Set(removedSongs.map(s => s.id));
    const seen = new Set<string>();
    return from.filter(s => !binned.has(s.id) && !seen.has(s.id) && !!seen.add(s.id));
  };
  /** The queue as it should be around the song that is on: that song, then
   *  whatever was put on "Play next", then the rest. Changing the mode never
   *  loses or reorders what someone lined up by hand. */
  const requeue = (cur: Song, rest: Song[]) => {
    const all = indexById(queueRef.current);
    const lined = playNextQueueRef.current
      .map(id => all.get(id))
      .filter((s): s is Song => !!s && s.id !== cur.id);
    const held = new Set([cur.id, ...lined.map(s => s.id)]);
    const q = [cur, ...lined, ...rest.filter(s => !held.has(s.id))];
    setQueue(q);
    AudioPlayer.setQueue({ tracks: q.map(toNativeTrack), currentIndex: 0 }).catch(() => {});
  };
  const shuffleFromHere = (cur: Song) => requeue(cur, buildShuffleQ(playContext()));
  const backInOrder = (cur: Song) => {
    const from = playContext();
    const idx = from.findIndex(s => s.id === cur.id);
    requeue(cur, idx >= 0 ? from.slice(idx + 1) : from);
  };

  const toggleShuffleFromPlayer = () => {
    hapticImpact("light");
    if (playMode === "shuffle") {
      setPlayMode("off");
      if (currentSong) backInOrder(currentSong);
      showToast(t("Shuffle off, continuing in order")); return;
    }
    if (!currentSong) return;
    setPlayMode("shuffle");
    shuffleFromHere(currentSong);
    showToast(t("Shuffle on"));
  };

  // The full player's repeat button goes round: off, the whole queue, this
  // song. Repeat leaves shuffle alone: the queue stays as it is.
  const toggleRepeatFromPlayer = () => {
    hapticImpact("light");
    const all = !repeatOn && !repeatAll;
    const one = repeatAll;
    setRepeatAll(all); repeatAllRef.current = all;
    setRepeatOn(one); repeatOnRef.current = one;
    showToast(all ? t("Repeat all") : one ? t("Repeat this song") : t("Repeat off"));
  };

  // ── Mini-player swipe: gesture-driven expand (up) / skip (left-right) ──────
  // Vertical drags open the full player LIVE — the sheet follows the finger,
  // exactly like the horizontal Songs↔Playlists page swipe but vertical.
  // On release past ~12%, or after a flick, it springs open; below that it settles back down.
  const [expandDrag, setExpandDrag]     = useState<number | null>(null); // 0..1 while dragging
  const [expandSettling, setExpandSettling] = useState(false);           // animating back down
  // Horizontal swipe feedback for the mini-player's track text: it follows the
  // finger, then the incoming track slides in from the side you swiped toward,
  // so skipping reads as moving through a strip of songs rather than a blink.
  const [titleDragX, setTitleDragX] = useState(0);
  const [titleDir,   setTitleDir]   = useState<1 | -1>(1);
  const openedByDragRef = useRef(false);   // skip the enter keyframe when drag already brought it up
  // The mini player IS the big player (Caelan, 21 Nov): the big one grows out
  // of the mini player's card and shrinks back into it (PlayerExpandSheet,
  // fromRect). The mini player's own insides only fade on top of it: "lift"
  // on top of the big one the moment it is tapped, "out" from the frame the
  // big one starts to grow (onGrow) and while it is open, "in" as it comes
  // back. Closing is opening backwards (Caelan, 21 Nov).
  const miniCardEl = useRef<HTMLDivElement | null>(null);
  const [miniMorph, setMiniMorph] = useState<null | "lift" | "out" | "in">(null);
  const [miniRect,  setMiniRect]  = useState<{ top: number; left: number; right: number; bottom: number } | null>(null);
  const takeMiniRect = () => {
    const el = miniCardEl.current;
    const r = el?.getBoundingClientRect();
    setMiniRect(r ? { top: r.top, left: r.left, right: r.right, bottom: r.bottom } : null);
    el?.style.setProperty("--mp-drag", "0px");
  };
  const expandFromMini = () => {
    takeMiniRect();
    openedByDragRef.current = false;
    setMiniMorph("lift");
    setPlayerExpanded(true);
    warmDone("player");
  };
  const miniGrow = () => setMiniMorph(m => (m === "lift" ? "out" : m));
  const miniBack = () => setMiniMorph(m => (m === "out" || m === "lift" ? "in" : m));
  // Pulled down on the big player: the hidden mini player keeps to its top, so
  // it comes back from there. Straight onto the element, no render per move.
  const miniDrag = (dy: number) => { miniCardEl.current?.style.setProperty("--mp-drag", `${dy}px`); };
  // Closed without its animation too (a sheet of its own took over): it comes
  // back all the same. "in" lasts as long as the big player is there (it ends
  // in the player's onClose), so the mini player stays over the shrunk card
  // to the end; with the player gone at once, it ends with its fade
  // (onTransitionEnd below) or just after, if there was nothing to fade.
  const miniPhase = (miniMorph === "out" || miniMorph === "lift") && !playerExpanded && expandDrag === null ? "in" : miniMorph;
  // Closed at once, by something in the big player that opens a page of its
  // own (Add to playlist, Cut, the song's menu): there is no big player to
  // ride down on, so the mini player is back in its place straight away and
  // only fades in. It flew down from the middle of the screen before
  // (Caelan, 27 Nov).
  const miniJumpBack = (miniMorph === "out" || miniMorph === "lift") && !playerExpanded && expandDrag === null;
  // A safety net too: "lift" waits for the big player's first frame (onGrow),
  // never longer than a moment.
  useEffect(() => {
    if (miniPhase === "lift") {
      const id = window.setTimeout(() => setMiniMorph(m => (m === "lift" ? "out" : m)), 400);
      return () => window.clearTimeout(id);
    }
    if (miniPhase !== "in" || playerExpanded) return;
    const id = window.setTimeout(() => setMiniMorph(null), TAB_MS + 150);
    return () => window.clearTimeout(id);
  }, [miniPhase, playerExpanded]);
  // How far up the big player's top is from the mini player's (PlayerExpandSheet onCardTop).
  const [cardTop, setCardTop] = useState<number | null>(null);
  const miniRise = miniRect && cardTop !== null ? Math.min(0, Math.round(cardTop - miniRect.top)) : 0;
  const playerAxisRef   = useRef<"h" | "v" | null>(null); // gesture axis lock
  const playerSwipeT    = useRef(0);       // when the touch began, for a flick

  const onPlayerSwipeStart = (clientX: number, clientY: number) => {
    // Ignore touches that begin in the system gesture zone at the very bottom
    // of the screen — that's the Android nav-bar reveal swipe, not a player
    // gesture. Without this, swiping up for the nav bar also expanded the player.
    const vh = window.innerHeight || 800;
    if (clientY > vh - 24) { playerSwipeStartX.current = null; playerSwipeStartY.current = null; playerAxisRef.current = "h"; return; }
    playerSwipeStartX.current = clientX;
    playerSwipeStartY.current = clientY;
    playerSwipeT.current = Date.now();
    playerAxisRef.current = null;
  };
  // Android can cancel a touch instead of ending it, most often on a very
  // short swipe. Without this the half-drawn sheet stayed up, invisible, over
  // everything, and nothing could be tapped. A cancel never opens the player.
  const onPlayerSwipeCancel = () => {
    playerSwipeStartX.current = null;
    playerSwipeStartY.current = null;
    playerAxisRef.current = null;
    setTitleDragX(0);
    if (expandDrag !== null) {
      setExpandSettling(true);
      setExpandDrag(0);
      window.setTimeout(() => { setExpandSettling(false); setExpandDrag(null); }, TAB_MS + 40);
    }
  };
  // Left for another app (a swipe home that began on the small player, most
  // of all): nothing stays half pulled up. Android stops the page before the
  // player is back in its place, and it finished its way down only when
  // MPTree was opened again (Caelan, 30 Nov). At once, with nothing to see.
  const settleNowRef = useRef<() => void>(() => {});
  useEffect(() => { settleNowRef.current = () => {
    playerSwipeStartX.current = null;
    playerSwipeStartY.current = null;
    playerAxisRef.current = null;
    // Drawn right here, and what would glide is finished: there may be no
    // later frame before Android stops the page.
    flushSync(() => {
      setTitleDragX(0);
      setExpandSettling(false);
      setExpandDrag(null);
      if (!playerExpanded) setMiniMorph(null);
    });
    const el = miniCardEl.current;
    if (el && !playerExpanded) {
      el.style.setProperty("--mp-drag", "0px");
      void getComputedStyle(el).transform;
      for (const a of el.getAnimations()) try { a.finish(); } catch { /* an endless one has no end */ }
    }
    // The search's keyboard goes with it, so the page is not left short.
    searchInputRef.current?.blur();
  }; });
  useEffect(() => {
    const go = () => settleNowRef.current();
    const onHide = () => { if (document.visibilityState === "hidden") go(); };
    const sub = CapApp.addListener("pause", go);
    document.addEventListener("visibilitychange", onHide);
    return () => { sub.then(s => s.remove()).catch(() => {}); document.removeEventListener("visibilitychange", onHide); };
  }, []);
  const onPlayerSwipeMove = (clientX: number, clientY: number) => {
    if (playerSwipeStartY.current === null || playerSwipeStartX.current === null) return;
    const dx = clientX - playerSwipeStartX.current;
    const dy = playerSwipeStartY.current - clientY; // positive = up
    if (playerAxisRef.current === null && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
      playerAxisRef.current = Math.abs(dx) > Math.abs(dy) ? "h" : "v";
    }
    if (playerAxisRef.current === "v" && dy > 0) {
      const vh = window.innerHeight || 800;
      // The card it grows out of, taken as the pull begins.
      if (expandDrag === null) takeMiniRect();
      setExpandDrag(Math.min(1, dy / (vh * 0.45)));
    }
    // Damped so the text trails the finger instead of racing it.
    if (playerAxisRef.current === "h") setTitleDragX(dx * 0.45);
  };
  const onPlayerSwipeEnd = (clientX: number, clientY: number) => {
    if (playerSwipeStartY.current === null || playerSwipeStartX.current === null) return;
    const deltaY = playerSwipeStartY.current - clientY;
    const deltaX = clientX - playerSwipeStartX.current;
    playerSwipeStartY.current = null;
    playerSwipeStartX.current = null;
    const axis = playerAxisRef.current;
    playerAxisRef.current = null;

    if (axis === "h") {
      setTitleDragX(0);
      if (Math.abs(deltaX) > 55) {
        hapticImpact("light");
        // Swiping left (negative dx) advances, so the next track should enter
        // from the right; swiping right does the mirror.
        setTitleDir(deltaX < 0 ? 1 : -1);
        skip(deltaX < 0 ? 1 : -1);
        setExpandDrag(null);
        return;
      }
    }
    if (expandDrag !== null) {
      // A short flick is enough; a slow drag opens past an eighth.
      const flick = deltaY > 24 && deltaY / Math.max(1, Date.now() - playerSwipeT.current) > 0.35;
      if (expandDrag > 0.12 || flick) {
        // Committed: hand over to the fully-open sheet without re-animating.
        openedByDragRef.current = true;
        hapticImpact("light");
        setMiniMorph("out");
        setPlayerExpanded(true);
        warmDone("player");
        setExpandDrag(null);
      } else {
        // Not far enough: settle back down smoothly, then unmount.
        setExpandSettling(true);
        setExpandDrag(0);
        window.setTimeout(() => { setExpandSettling(false); setExpandDrag(null); }, TAB_MS + 40);
      }
    }
  };

  // ── EQ / Audio effects sheet ──────────────────────────────────────────────
  // Not a useCallback: its one caller is Settings, which is not memoised, so
  // there was nothing for the memo to save.
  const openEQSheet = () => {
    // At once: the page used to wait for the phone to say what its equalizer
    // has, the first time it was opened (Caelan, 21 Nov). The page fills its
    // equalizer in when the answer comes; Settings asks already as it opens.
    if (!eqInfo) AudioPlayer.getEqualizerInfo().then(setEqInfo).catch(e => showError(t("Could not load equalizer info: ") + e));
    // Settings stays open underneath, so closing Audio Effects goes back to it.
    setEqOpen(true);
  };
  // Settings open: what its pages need is read now, so the first tap on
  // Personalise or Audio Effects opens them at once, also in the first
  // seconds after start-up, before the idle preload has come.
  useEffect(() => {
    if (!settingsOpen) return;
    preloadSheets();
    loadLookSheet().catch(() => {});
    if (!eqInfo) AudioPlayer.getEqualizerInfo().then(setEqInfo).catch(() => {});
    // And Personalise laid out once, out of sight, once Settings has slid in
    // and is left alone a moment, unless that was done already.
    if (lookWarmed.current) return;
    // Right after its slide: a tap on Personalise during it waits no longer
    // than the cold opening would have taken, and then finds it warm.
    return whenQuiet(380, 250, () => { if (!lookOpenRef.current) warmLook(true); });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsOpen]);

  // ─────────────────────────────────────────────────────────────────────────
  // ── BACKUP ────────────────────────────────────────────────────────────────
  // ─────────────────────────────────────────────────────────────────────────
  // BackupPage draws the steps; the work is here.
  // Make: the songs picked are packed with a JSON of everything else into
  // <cache>/backups/<name>.zip (BackupNative.pack), each under a name of its
  // own (entryNames), and the zip is handed to the cloud app, which asks
  // where in it to save it (BackupNative.sendTo). It is cleared an hour on.
  // Restore: the backup is picked in the cloud app or anywhere on the phone,
  // copied here and read (BackupNative.pick); only what was picked comes back.
  // A song still on this phone stays where it is; the others are unpacked
  // into Music/MPTree/<backup> (BackupNative.unpack).

  const LAST_BACKUP_KEY = "mptree_last_backup";
  // Restored settings (theme, size, language, look) are read once at start,
  // so a restore that brought some starts the app again on Done.
  const reloadAfterRestoreRef = useRef(false);

  const openBackup = useCallback(() => {
    backupCancelRef.current = false;
    setBackupStep({ kind: "home" });
    BackupNative.tidy().catch(() => {});
    BackupNative.clouds().then(setBackupClouds).catch(() => setBackupClouds(null));
    Preferences.get({ key: LAST_BACKUP_KEY })
      .then(r => setLastBackup(r.value ? JSON.parse(r.value) as { at: number; app: BackupPlace } : null))
      .catch(() => {});
    // The real size of every song, for "about 3.2 GB", and the copies an
    // earlier restore made (same name, same size).
    const list = songsRef.current;
    const paths = [...new Set(list.map(s => fileOfId(s.uri)))];
    BackupNative.sizes({ paths }).then(({ sizes }) => {
      const map = new Map(paths.map((p, i) => [p, sizes[i] ?? -1] as const));
      setBackupSizes(map);
      setBackupCopies(restoreCopies(list, map));
    }).catch(() => { setBackupSizes(null); setBackupCopies([]); });
  }, []);

  /** Deletes the copies a 1.7.0/1.7.1 restore made, with one question from
   *  Android, after moving their names, covers, likes, playlists and cuts to
   *  the songs they are copies of. The song that is playing is left. */
  const removeBackupCopies = async () => {
    const playing = curRef.current?.uri;
    const pairs = backupCopies.filter(p => p.copy !== playing);
    if (!pairs.length) return;
    const gone = await deleteFilesAtUris(pairs.map(p => p.copy));
    const done = pairs.filter(p => gone.has(p.copy));
    if (!done.length) { showToast(t("Delete cancelled")); return; }
    void forgetSaved([...gone]);
    const next = foldCopies(done, { meta: metaRef.current, playlists: playlistsRef.current, songs: songsRef.current, removed: removedRef.current });
    songsRef.current = next.songs; setSongs(next.songs); await saveCutTracksToStorage(next.songs.filter(x => x.isCut));
    removedRef.current = next.removed; setRemovedSongs(next.removed); await saveRemovedTracksToStorage(next.removed);
    metaRef.current = next.meta; setMeta(next.meta); await saveMetaNow(next.meta);
    playlistsRef.current = next.playlists; setPlaylists(next.playlists); await savePlaylists(next.playlists);
    setBackupCopies(prev => prev.filter(p => !gone.has(p.copy)));
    showToast(tn(done.length, "{n} extra copy removed", "{n} extra copies removed"));
  };

  const closeBackup = useCallback(() => {
    backupCancelRef.current = true;
    BackupNative.stopPack().catch(() => {});
    if (pickedBackupRef.current) { pickedBackupRef.current = null; BackupNative.discard().catch(() => {}); }
    setBackupStep(null);
    if (reloadAfterRestoreRef.current) { reloadAfterRestoreRef.current = false; window.location.reload(); }
  }, []);

  /** Makes a backup of what was picked and hands it to `app`. */
  const doBackup = useCallback(async (pick: BackupPick, app: BackupPlace) => {
    backupCancelRef.current = false;
    const now = Date.now();
    const name = `MPTree_Backup_${makeDateTag()}`;
    const ids = songIdsFor(pick, songs.map(s => s.id), playlists);
    const inBackup = songs.filter(s => ids.has(s.id));
    const chosen = playlists.filter(pl => pick.playlists.includes(pl.id));
    const songsById = indexById(songs);
    const nameOf = (s: Song) => metaRef.current[s.id]?.customName ?? s.title;
    const artistOf = (s: Song) => metaRef.current[s.id]?.customArtist ?? s.artist;
    const metaOut: Record<string, SongMeta> = {};
    for (const [id, m] of Object.entries(metaRef.current)) if (ids.has(id)) metaOut[id] = m;

    const data: BackupData = {
      version:    2,
      exportedAt: now,
      // Likes, covers, names and settings always go along; the bin does not.
      parts: { playlists: chosen.length > 0, covers: true, details: true, bin: false, settings: true },
      settings: await collectSettings(),
      playlists: chosen.map(pl => ({
        id:         pl.id,
        name:       pl.name,
        createdAt:  pl.createdAt,
        coverPhoto: pl.coverPhoto,
        songs:      pl.songIds
          .map(id => songsById.get(id))
          .filter((s): s is Song => s != null)
          .map(s => ({ id: s.id, title: nameOf(s), artist: artistOf(s), path: s.uri, duration: s.duration })),
      })),
      meta: metaOut,
      removedSongs: [],
      cutTracks: inBackup.filter(s => s.isCut)
        .map(s => ({ id: s.id, title: nameOf(s), artist: artistOf(s), path: s.uri, cutFrom: s.cutFrom, cutTo: s.cutTo })),
      liked: inBackup.filter(s => metaRef.current[s.id]?.liked).map(s => s.uri),
    };
    const songPaths = [...new Set(inBackup.map(s => s.uri))];
    // The same fields storage.ts exportBackup wrote, so a restore reads the
    // songs' old places the way it always did, and each song's own name in
    // the zip: two songs called "01 Intro.mp3" are both in it.
    const names = entryNames(songPaths);
    data.includeMusic = songPaths.length > 0;
    data.musicDir     = songPaths.length > 0 ? `Download/${name}` : undefined;
    data.musicFiles   = songPaths.length > 0 ? songPaths : undefined;
    data.musicNames   = songPaths.length > 0 ? names : undefined;
    const making = (done: number, total: number) => setBackupStep({
      kind: "busy", title: t("Making your backup"), unit: "songs", done, total, stop: true,
      line: app === "phone" ? t("When it is packed, you choose where on this phone to save it.")
        : app === "share" ? t("When it is packed, you choose the app to send it to.")
        : t("When it is packed, {app} opens so you can save it.", { app: CLOUD_NAME[app] }),
    });
    // Too little room is about this phone, never the cloud: the zip is made
    // here first, and the cloud app looks at its own room when it gets it.
    // So the message says which, and how much (Caelan, 21 Nov).
    const phoneFull = (need: number, free: number) => {
      const v = { need: fmtBytes(need), free: fmtBytes(Math.max(0, free)), short: fmtBytes(Math.max(0, need - free)) };
      return app === "phone" || app === "share"
        ? t("This phone is too full. The backup is made on the phone first and needs {need}; {free} is free. Free up {short}, or pick fewer songs or playlists.", v)
        : t("This phone is full, not {app}. The backup is made on the phone first and needs {need}; {free} is free. Free up {short}, or pick fewer songs or playlists.", { app: CLOUD_NAME[app], ...v });
    };
    making(0, songPaths.length);
    const room = await BackupNative.room({ paths: songPaths }).catch(() => null);
    if (room && room.need > room.free) {
      setBackupStep({ kind: "error", back: "home", message: phoneFull(room.need, room.free) });
      return;
    }
    const sub = await BackupNative.addListener("progress", p => {
      if (backupCancelRef.current) return;
      if (p.phase === "pack") making(p.done, p.total);
      // Copied to the place on the phone that was chosen.
      if (p.phase === "save") setBackupStep({ kind: "busy", title: t("Saving your backup"), unit: "bytes", done: p.done, total: p.total, stop: true, line: t("Copying it to the place you chose") });
    });
    try {
      // Straight into the zip: no copies of the songs in a folder first, so
      // a backup needs its own size free, not twice that (BackupPlugin.pack).
      // Not indented: the covers make this text big enough as it is.
      const packed = await BackupNative.pack({ name, at: String(now), json: JSON.stringify(data), paths: songPaths, names: songPaths.map(p => names[p]) });
      if (packed.stopped || backupCancelRef.current) {
        if (backupStepRef.current) setBackupStep({ kind: "where", pick });
        showToast(t("Backup cancelled"));
        return;
      }
      const size = packed.size ?? backupBytes(inBackup, backupSizes);
      const sent = await BackupNative.sendTo({ path: packed.uri ?? "", app });
      if (!sent.sent) {
        setBackupStep({ kind: "where", pick });
        if (sent.stopped) showToast(t("Backup cancelled"));
        return;
      }
      const last = { at: now, app };
      setLastBackup(last);
      Preferences.set({ key: LAST_BACKUP_KEY, value: JSON.stringify(last) }).catch(() => {});
      // A song that could not be read (gone, or the card it was on is out)
      // is said, instead of a backup that quietly lacks it.
      setBackupStep({ kind: "made", app, what: `${pickText(pick, playlists.length)}, ${fmtBytes(size)}`, failed: packed.failed ?? 0 });
    } catch (e: any) {
      const full = e?.code === "full" || String(e?.message ?? e).includes("full");
      setBackupStep({
        kind: "error", back: "home",
        message: full
          ? phoneFull(Number(e?.data?.need ?? room?.need ?? 0), Number(e?.data?.free ?? room?.free ?? 0))
          : t("Export failed: {error}", { error: String(e?.message ?? e) }),
      });
    } finally {
      sub.remove();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [songs, playlists, backupSizes]);

  /** Lets the person pick a backup in `from`, then shows what is in it. */
  const doPickBackup = useCallback(async (from: CloudApp | "phone") => {
    backupCancelRef.current = false;
    setBackupStep({ kind: "busy", title: t("Getting your backup"), unit: "none", done: 0, total: 0, line: t("Choose your backup in the window that opens.") });
    const sub = await BackupNative.addListener("progress", p => {
      // A big backup from a cloud app takes a while to come in: it can be stopped.
      if (p.phase === "read" && !backupCancelRef.current) setBackupStep({ kind: "busy", title: t("Getting your backup"), unit: p.total > 0 ? "bytes" : "none", done: p.done, total: p.total, stop: true, line: t("Reading the backup") });
    });
    const unknown = () => setBackupStep({ kind: "error", back: "from", message: t("File not recognized. This doesn't look like an MPTree backup.") });
    try {
      const picked = await BackupNative.pick(from === "phone" ? {} : { app: from });
      if (picked.cancelled || !picked.json) {
        if (backupStepRef.current) setBackupStep({ kind: "from" });
        if (picked.stopped) showToast(t("Stopped"));
        return;
      }
      let data: BackupData;
      try { data = parseBackup(picked.json); } catch { BackupNative.discard().catch(() => {}); unknown(); return; }
      if (data.version > 2) {
        BackupNative.discard().catch(() => {});
        setBackupStep({ kind: "error", back: "from", message: t("Backup is from a newer version of MPTree. Please update the app.") });
        return;
      }
      pickedBackupRef.current = { data, picked };
      setBackupStep({ kind: "restorePick", data });
    } catch (e) {
      const msg = String((e as { message?: string })?.message ?? e);
      if (msg.includes("not a backup")) unknown();
      else setBackupStep({
        kind: "error", back: "from",
        // Copying the backup in from the cloud app: it is this phone that is full.
        message: msg.includes("full") ? t("This phone is too full to read the backup. Free up some space on it and try again.") : t("File not recognized. Could not read the file."),
      });
    } finally {
      sub.remove();
    }
  }, []);

  /** Puts back what was picked from the backup read by doPickBackup. */
  const doRestoreBackup = useCallback(async (pick: BackupPick) => {
    const held = pickedBackupRef.current;
    if (!held) { setBackupStep({ kind: "from" }); return; }
    const { data, files } = restoreOf(held.data, pick);
    // Songs come back only with music access. After the app's data is
    // cleared (or a reinstall) Android has taken it away, and without it
    // MPTree cannot see the songs that are still on the phone: it would put
    // them all in again, or fail on the files an earlier restore left. So it
    // is asked first, the way the welcome page asks (L, 29 Nov).
    if (files.length) {
      const granted = await MusicScanner.hasAccess().then(r => r.granted).catch(() => true);
      if (!granted) {
        setBackupStep({ kind: "busy", title: t("Restoring"), unit: "none", done: 0, total: 0, line: t("MPTree needs access to your music first.") });
        const allowed = await MusicScanner.scan().then(() => true).catch(() => false);
        if (!allowed) {
          setBackupStep({
            kind: "error", back: "from", retry: held.data, settings: true,
            message: t("MPTree needs access to your music to put the songs back. Tap \"Open app settings\", then Permissions > Music and audio > Allow, and try again."),
          });
          return;
        }
        setPermissionDenied(false);
      }
    }
    backupCancelRef.current = false;
    const sub = await BackupNative.addListener("progress", p => {
      if (p.phase === "unpack" && !backupCancelRef.current) setBackupStep({ kind: "busy", title: t("Restoring"), unit: "songs", done: p.done, total: p.total, stop: true, line: t("Unpacking songs") });
    });
    try {
      // Where each song of the backup is on this phone, by its old path. A
      // song that is not in the backup is counted, not pointed at a file
      // that is not there; it used to be, and the playlist showed it empty.
      const pathRemap = new Map<string, string>();
      const placedPaths: string[] = [];
      let missing = 0;
      if (held.picked.kind === "zip" && held.picked.zip && files.length) {
        const inZip = new Set(held.picked.names ?? []);
        const nameOf = new Map(files.map(f => [f, nameInBackup(held.data, f)] as const));
        const names = [...new Set(nameOf.values())].filter(n => inZip.has(n));
        // A song still where it was (same size) stays there: restoring on the
        // same phone used to put every song in a second time.
        const keep: Record<string, string> = {};
        for (const [f, n] of nameOf) if (inZip.has(n) && !(n in keep)) keep[n] = f;
        setBackupStep({ kind: "busy", title: t("Restoring"), unit: "songs", done: 0, total: names.length, stop: true, line: t("Unpacking songs") });
        const folder = (held.data.musicDir?.split("/").pop() || `MPTree_Backup_${held.data.exportedAt}`).replace(/[\\/:*?"<>|]/g, "_");
        const out = await BackupNative.unpack({ zip: held.picked.zip, names, to: `Music/MPTree/${folder}`, keep });
        // From here on it is quick, and half of it cannot be taken back.
        setBackupStep({ kind: "busy", title: t("Restoring"), unit: "none", done: 0, total: 0, line: t("Getting the songs ready") });
        const placed = out.placed ?? {};
        for (const f of files) {
          const at = placed[nameOf.get(f) ?? ""];
          if (!at) { missing++; continue; }
          placedPaths.push(at);
          if (at !== f) pathRemap.set(f, at);
        }
        // Every new file read by Android before the list is made again, given
        // the time a big restore needs.
        if (out.files > 0) await scanBackupFolder(out.folder, Math.max(30_000, out.files * 150));
      } else if (held.picked.kind === "json" && data.includeMusic && data.musicDir && files.length) {
        // A backup from before 1.6.3: its songs are in its folder on this
        // phone, if anywhere. A song still in its own place stays there.
        const { uri } = await Filesystem.getUri({ directory: Directory.ExternalStorage, path: `${data.musicDir}/music` });
        const dir = uri.replace(/^file:\/\//, "");
        // That folder has a .nomedia, which keeps Android from listing its songs.
        await Filesystem.deleteFile({ directory: Directory.ExternalStorage, path: `${data.musicDir}/music/.nomedia` }).catch(() => {});
        const copies = files.map(f => `${dir}/${f.split(/[\\/]/).pop()}`);
        const { states } = await Sync.pathStates({ paths: [...files, ...copies] }).catch(() => ({ states: [] as string[] }));
        files.forEach((f, i) => {
          if (states[i] === "here") { placedPaths.push(f); return; }
          if (states[files.length + i] === "here") { placedPaths.push(copies[i]); pathRemap.set(f, copies[i]); return; }
          missing++;
        });
        if (pathRemap.size) await scanBackupFolder(dir, Math.max(30_000, pathRemap.size * 150));
      }

      setBackupStep({ kind: "busy", title: t("Restoring"), unit: "none", done: 0, total: 0, line: t("Restoring playlists…") });
      const { playlists: pl, meta: m, removedSongs: rs, cutTracks: ct } = await importBackup(data, pathRemap.size ? pathRemap : undefined, {
        playlists: playlistsRef.current, meta: metaRef.current, removedSongs: removedRef.current,
        cutTracks: songsRef.current.filter(s => s.isCut),
      }, { mergePlaylists: true });
      playlistsRef.current = pl; setPlaylists(pl);
      metaRef.current = m; setMeta(m);
      removedRef.current = rs; setRemovedSongs(rs);
      if (placedPaths.length) await scanMusic();
      // Put back on purpose: the account takes their names, covers and
      // likes from here, and takes them out of its bin (sync/engine.ts).
      void claimSongs([...new Set(placedPaths)]);
      if (ct.length > 0) {
        setSongs(prev => {
          const cutIds = new Set(ct.map(s => s.id));
          return [...ct, ...prev.filter(s => !cutIds.has(s.id))];
        });
      }
      if (data.settings) reloadAfterRestoreRef.current = true;
      pickedBackupRef.current = null;
      BackupNative.discard().catch(() => {});
      const songCount = files.length ? files.length - missing : new Set(data.playlists.flatMap(p => p.songs.map(s => s.path))).size;
      // Done starts the app again for the settings: it says so first.
      setBackupStep({ kind: "restored", songs: songCount, playlists: data.playlists.length, missing, restart: !!data.settings });
    } catch (e) {
      const msg = String((e as { message?: string })?.message ?? e);
      const code = (e as { code?: string })?.code;
      // Stop while unpacking: what was unpacked is gone again, nothing else
      // was changed, and the same backup can be restored once more.
      if (msg.includes("stopped") || code === "stopped") {
        if (backupStepRef.current) setBackupStep({ kind: "restorePick", data: held.data });
        showToast(t("Restore stopped"));
        return;
      }
      // Unpacking checks the room first and says how much (BackupPlugin.unpack).
      const room = (e as { data?: { need?: number; free?: number } })?.data;
      // Not allowed to write a song even under a name of its own (BackupPlugin
      // unpack): that is not about the permission, which was asked above.
      const denied = code !== "WRITE" && /permission/i.test(msg);
      setBackupStep({
        kind: "error", back: "from", retry: pickedBackupRef.current?.data, settings: denied,
        message: msg.includes("full")
          ? (room?.need
            ? t("This phone has no room for these songs. They need {need}; {free} is free. Free up {short}, or pick fewer.", { need: fmtBytes(room.need), free: fmtBytes(Math.max(0, room.free ?? 0)), short: fmtBytes(Math.max(0, room.need - (room.free ?? 0))) })
            : t("Not enough storage space. Free up space and try again."))
          : code === "WRITE" ? t("The songs could not be saved in the Music folder of this phone. Try again; if it keeps happening, restart the phone first.")
          : denied ? t("Storage permission needed. Please grant file access and try again.")
          : msg.includes("details not saved") ? t("The names and covers could not be saved. Close MPTree, open it again and restore once more.")
          : t("Restore failed. The backup may be incomplete or corrupted."),
      });
    } finally {
      sub.remove();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanMusic]);

  // ── MPTree account ────────────────────────────────────────────────────────
  // The engine (src/sync/engine.ts) reads the library through these and puts
  // the account's version back through them. Started once the first scan is
  // in, so its first look at this phone is the whole library, not an empty one.
  useEffect(() => { adoptNativeShuffleRef.current = () => { void adoptNativeShuffle(songsRef.current); }; });

  // ── Opened by another app with a request ──────────────────────────────────
  // The MPTree TV launcher's "Shuffle music" opens MPTree with "shuffle": all
  // songs, shuffled. Asked for when the library is ready and whenever MPTree
  // comes back to the front (the launcher may open it while it is running).
  // On a TV the player can shuffle every song by itself, with no window (the TV
  // launcher's Shuffle music, MusicPlayerService.ACTION_SHUFFLE_ALL). It plays
  // what is saved here: every song, as the player needs it, kept up to date.
  useEffect(() => {
    if (!isTv || !libraryReady) return;
    const t = setTimeout(() => {
      Preferences.set({ key: "mptree_tv_library", value: JSON.stringify(songsRef.current.map(toNativeTrack)) }).catch(() => {});
    }, 3000);
    return () => clearTimeout(t);
  }, [isTv, libraryReady, songs, meta, toNativeTrack]);

  const shuffleAllRef = useRef<() => void>(() => {});
  useEffect(() => {
    shuffleAllRef.current = () => {
      const all = songsRef.current;
      if (!all.length) return;
      const q = shuffleArray(all);
      setPlayMode("shuffle"); playContextRef.current = all; setPlaySource(null); playSong(q[0], q);
      showToast(t("Shuffling all songs"));
    };
  });
  // The note about new music tapped (NewMusicJob): the songs are looked for
  // again, Songs is shown newest first from the top, and the newest plays in
  // the small player; with several new, the rest follow it (Caelan, 18 Dec).
  const playNewestRef = useRef<() => void>(() => {});
  useEffect(() => {
    playNewestRef.current = () => {
      const go = (all: Song[]) => {
        const list = withoutHidden(all, hiddenSet).slice().sort((a, b) => (b.dateAdded || 0) - (a.dateAdded || 0));
        if (!list.length) return;
        if (discoverOpenRef.current) leaveDiscover();
        setPage("songs"); setFilter("newest"); setSearch(""); setArtistFilter(null); setNewSince(0);
        setPlayerExpanded(false); openedByDragRef.current = false;
        openChrome();
        setPlayMode("off"); setPlaySource(null);
        playContextRef.current = list;
        setQueue(list); playSong(list[0], list);
        window.setTimeout(() => scrollRef.current?.scrollTo({ top: 0 }), 80);
      };
      if (holdScanRef.current) { go(songsRef.current); return; }
      scanMusic().then(go).catch(() => go(songsRef.current));
    };
  });
  useEffect(() => {
    if (!libraryReady) return;
    const take = () => { System.takeAction().then(r => {
      if (r.action === "shuffle") shuffleAllRef.current();
      else if (r.action === "newsongs") playNewestRef.current();
    }).catch(() => {}); };
    take();
    const sub = CapApp.addListener("resume", take);
    return () => { sub.then(h => h.remove()); };
  }, [libraryReady]);

  // Covers that together pass 20 MB are made smaller, quietly, so Android's
  // own backup of the settings (25 MB at most) still takes them (covers.ts).
  // Once per start, a while after it. Only a cover that is still the one made
  // smaller is swapped: one changed in the meantime keeps the change.
  const coversCheckedRef = useRef(false);
  useEffect(() => {
    if (isInitializing || !libraryReady || coversCheckedRef.current) return;
    coversCheckedRef.current = true;
    const timer = window.setTimeout(() => {
      const before = { meta: metaRef.current, playlists: playlistsRef.current };
      shrinkCovers(before.meta, before.playlists).then(async r => {
        if (!r) return;
        const nextMeta = { ...metaRef.current };
        let metaChanged = false;
        for (const [id, m] of Object.entries(r.meta)) {
          const was = before.meta[id]?.customPhoto;
          if (m.customPhoto === was || nextMeta[id]?.customPhoto !== was) continue;
          nextMeta[id] = { ...nextMeta[id], customPhoto: m.customPhoto };
          metaChanged = true;
        }
        const swapped = new Map(r.playlists.map((p, i) => [before.playlists[i]?.id, { was: before.playlists[i]?.coverPhoto, now: p.coverPhoto }]));
        let listsChanged = false;
        const nextLists = playlistsRef.current.map(p => {
          const s = swapped.get(p.id);
          if (!s || s.now === s.was || p.coverPhoto !== s.was) return p;
          listsChanged = true;
          return { ...p, coverPhoto: s.now };
        });
        if (metaChanged) { metaRef.current = nextMeta; setMeta(nextMeta); await saveMetaNow(nextMeta); }
        if (listsChanged) { playlistsRef.current = nextLists; setPlaylists(nextLists); await savePlaylists(nextLists); }
      }).catch(() => {});
    }, 15000);
    return () => window.clearTimeout(timer);
  }, [isInitializing, libraryReady]);
  // A restore in 1.7.0 or 1.7.1 put songs that were still on the phone in a
  // second time. Once, a while after start, MPTree says so when it finds such
  // copies (same name and size, one in a restore's folder); Backup's first
  // page then offers to remove them (removeBackupCopies).
  const copiesCheckedRef = useRef(false);
  useEffect(() => {
    if (isInitializing || !libraryReady || copiesCheckedRef.current) return;
    copiesCheckedRef.current = true;
    const timer = window.setTimeout(async () => {
      const list = songsRef.current.filter(s => !s.isCut);
      const names = new Set(list.filter(s => inRestoreFolder(s.uri)).map(s => baseName(s.uri).toLowerCase()));
      if (!names.size) return;
      const maybe = list.filter(s => names.has(baseName(s.uri).toLowerCase()));
      const told = await Preferences.get({ key: "mptree_copies_told" }).then(r => r.value).catch(() => null);
      const { sizes } = await BackupNative.sizes({ paths: maybe.map(s => s.uri) }).catch(() => ({ sizes: [] as number[] }));
      const found = restoreCopies(maybe, new Map(maybe.map((s, i) => [s.uri, sizes[i] ?? -1] as const)));
      if (!found.length || told === String(found.length)) return;
      Preferences.set({ key: "mptree_copies_told", value: String(found.length) }).catch(() => {});
      showToast(tn(found.length, "{n} song is on this phone twice", "{n} songs are on this phone twice"), { label: t("Open"), onClick: () => openBackup() });
    }, 20000);
    return () => window.clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInitializing, libraryReady]);

  const syncHostRef = useRef<Host | null>(null);
  // Refreshed after every render, so the engine always calls this render's
  // functions.
  useEffect(() => { syncHostRef.current = {
    snapshot: () => ({ songs: songsRef.current, removed: removedRef.current, meta: metaRef.current, playlists: playlistsRef.current }),
    apply: async a => {
      // All of it at once, then written down. With a write in between, a tap
      // made during it was undone by what came after.
      if (a.changed.songs) {
        const had = new Set(songsRef.current.map(x => x.id));
        noteCame(a.songs.filter(x => !had.has(x.id)).map(x => x.id));
        setSongs(a.songs);
      }
      if (a.changed.removed) setRemovedSongs(a.removed);
      if (a.changed.meta) { metaRef.current = a.meta; setMeta(a.meta); }
      if (a.changed.playlists) { playlistsRef.current = a.playlists; setPlaylists(a.playlists); }
      if (a.changed.songs) await saveCutTracksToStorage(songsRef.current.filter(x => x.isCut));
      if (a.changed.removed) await saveRemovedTracksToStorage(removedRef.current);
      if (a.changed.meta) await saveMetaNow(metaRef.current);
      if (a.changed.playlists) await savePlaylists(playlistsRef.current);
    },
    rescan: async () => { await scanMusic(); },
    // Songs whose files go: from the list, the bin and every playlist's view,
    // with cut tracks made from them.
    deleteFiles: async paths => {
      const gone = await deleteFilesAtUris(paths);
      void forgetSaved([...gone]);
      if (!gone.size) return 0;
      const keep = (x: Song) => !gone.has(x.uri);
      const nextSongs = songsRef.current.filter(keep);
      const nextRemoved = removedRef.current.filter(keep);
      const nextMeta = { ...metaRef.current };
      for (const id of Object.keys(nextMeta)) if (gone.has(id) || gone.has(id.split("__cut__")[0])) delete nextMeta[id];
      noteGone([...gone]);
      setSongs(nextSongs); setRemovedSongs(nextRemoved);
      metaRef.current = nextMeta; setMeta(nextMeta);
      await saveCutTracksToStorage(songsRef.current.filter(x => x.isCut));
      await saveRemovedTracksToStorage(removedRef.current);
      await saveMetaNow(metaRef.current);
      return gone.size;
    },
    settings: async () => {
      await loadPrefs();
      loadAutoCollapse();
      const session = await loadSession();
      if (session.filter) setFilter(session.filter);
      if (session.playMode) setPlayMode(session.playMode === "repeat" ? "off" : session.playMode);
      setRepeatOn(session.repeat === true || session.playMode === "repeat");
      setRepeatAll(session.repeatAll === true);
      if (session.crossfadeMs != null) setCrossfadeMs(session.crossfadeMs);
      if (session.playbackSpeed != null && session.playbackSpeed > 0) setPlaybackSpeed(session.playbackSpeed);
      if (session.eqEnabled != null) setEqEnabled(session.eqEnabled);
      if (Array.isArray(session.eqBandLevels) && session.eqBandLevels.length) setEqBandLevels(session.eqBandLevels);
      if (session.theme) setTheme(session.theme);
      const before = getLook().icon;
      const l = await loadLook();
      // The icon stays with each phone, but Aviela's and Lantern's icons belong
      // to their style: when the account brings another style, such an icon
      // goes with it (to the new style's own, or back to the plain one).
      const dark = (session.theme ?? themeNowRef.current) === "dark";
      void dark;
      const style = l.env === "aviela" || l.env === "lantern" || l.env === "xmas" ? l.env : null;
      let after = l.icon;
      if ((after === "aviela" || after === "lantern" || after === "xmas") && after !== style) {
        after = style ?? "classic";
        saveLook({ icon: after });
      }
      if (after !== before) System.setAppIcon({ icon: after }).catch(() => {});
    },
  }; });
  const syncStarted = useRef(false);
  useEffect(() => {
    if (!libraryReady || syncStarted.current) return;
    syncStarted.current = true;
    void initSync({
      snapshot: () => syncHostRef.current!.snapshot(),
      apply: a => syncHostRef.current!.apply(a),
      rescan: () => syncHostRef.current!.rescan(),
      deleteFiles: paths => syncHostRef.current!.deleteFiles(paths),
      settings: () => syncHostRef.current!.settings(),
    });
  }, [libraryReady]);
  // Anything the account keeps, changed here: the engine saves it a few
  // seconds later, in one go.
  useEffect(() => {
    if (syncStarted.current) syncChanged();
  }, [songs, removedSongs, playlists, theme, uiSize, langPref, updateNotices, mixOthers, look,
      filter, playMode, repeatOn, repeatAll, crossfadeMs, playbackSpeed, eqEnabled, eqBandLevels, autoCollapse]);
  // Meta on its own, so a play count alone does not start a round (see
  // statsMetaRef); it goes along with the next one.
  useEffect(() => {
    if (syncStarted.current && meta !== statsMetaRef.current) syncChanged();
  }, [meta]);

  // ── Hooks ─────────────────────────────────────────────────────────────────
  // Stale-safe restore: uses functional setState so it works correctly even
  // when called later from an Undo button (bin state may have changed since).
  // Defined before useMultiSelect so it can be passed in as onRestoreSongs.
  const restoreSongs = useCallback((toRestore: Song[]) => {
    const ids = new Set(toRestore.map(s => s.id));
    noteCame([...ids]);
    setRemovedSongs(prev => {
      const updated = prev.filter(x => !ids.has(x.id));
      saveRemovedTracksToStorage(updated);
      return updated;
    });
    setSongs(prev => {
      const withoutDupes = prev.filter(x => !ids.has(x.id));
      const next = [...toRestore, ...withoutDupes];
      saveCutTracksToStorage(next.filter(x => x.isCut));
      return next;
    });
    scanMusic();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Songs being picked in a playlist: PlaylistsView has its own select mode,
  // and tells App so the header card can make way there too.
  const [playlistSelecting, setPlaylistSelecting] = useState(false);
  const {
    selected,
    selectMode,
    removeMultiConfirm,
    setSelected,
    setSelectMode,
    setRemoveMultiConfirm,
    exitSelectMode,
    multiLike,
    multiShuffleSelection,
    multiRemove,
  } = useMultiSelect({
    displayList,
    songs,
    binNow: () => removedRef.current,
    meta,
    currentSong,
    queue,
    playMode,
    onSongsChange:   setSongs,
    onRemovedChange: (updated) => { setRemovedSongs(updated); saveRemovedTracksToStorage(updated); },
    onPlaySong:      playSong,
    onSetCurrent:    setCurrent,
    onSetPlaying:    setPlaying,
    onSetPlayMode:   setPlayMode,
    onShowToast:     showToast,
    onRestoreSongs:  restoreSongs,
    onRescan:        scanMusic,
  });

  const multiLikeWithMeta = useCallback((like: boolean) => {
    setMeta(prev => {
      const next = { ...prev };
      for (const id of selected) next[id] = { ...(next[id] || {}), liked: like };
      return next;
    });
    multiLike(like);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, multiLike]);

  const pageAreaRef = useRef<HTMLDivElement>(null);
  const {
    pageDragging,
    panelTransform,
    panelTransition,
    pageSwipeLocked,
    discoverDragging,
    onPageTouchStart,
    onPageTouchMove,
    onPageTouchEnd,
  } = usePageSwipe({
    page,
    setPage,
    activeMenu: menuSong?.id ?? null,
    selectMode,
    filterOpen,
    // Inside a playlist detail, a horizontal swipe must not teleport back to
    // the Songs page — the user is one level deeper and expects the back arrow.
    swipeDisabled: playlistDetailOpen,
    areaRef: pageAreaRef,
  });

  const {
    pullDist,
    refreshing,
    onTouchStart: onTS,
    onTouchMove:  onTM,
    onTouchEnd:   onTE,
  } = usePullToRefresh({
    scrollRef,
    pageSwipeLocked,
    onRefresh: scanMusic,
    onPageTouchStart,
    onPageTouchMove,
    onPageTouchEnd,
  });

  // ── Select mode tap handler ───────────────────────────────────────────────
  // The press that started picking. The lift of that same finger can arrive
  // as a tap, and then it took the song straight back out (or, once the list
  // had moved up for the selection bar, picked the row below). It was only
  // swallowed within 700 ms of the long press, so a finger held a little
  // longer found nothing picked and had to tap again (Caelan, 18 Dec). Now
  // the tap of that press is swallowed however long it was held, and the
  // next finger down clears it, whether that tap came or not.
  const longPressHeldRef = useRef(false);
  // A finger is followed by mouse events the browser makes up for it. Those
  // must not start a press of their own.
  const lastTouchEndRef = useRef(0);
  const handleTap = (song: Song) => {
    if (longPressHeldRef.current) { longPressHeldRef.current = false; return; }
    if (selectMode) {
      setSelected(prev => { const next = new Set(prev); if (next.has(song.id)) next.delete(song.id); else next.add(song.id); return next; });
      return;
    }
    playTapped(song);
  };
  /** A song tapped on the Songs page, played from there. */
  const playTapped = (song: Song) => {
    // Single tap plays immediately. Liking is done via the heart button only
    // (double-tap-to-like was removed — it forced a 250ms delay on every play
    // and made tapping a song feel laggy).
    // Starting something to listen to means you want the player, so a folded
    // chrome unfolds. Otherwise tapping a song from a collapsed list plays it
    // with no visible transport at all.
    openChrome();
    // Honour shuffle. This used to always queue displayList in order, so with
    // shuffle already on (typically restored from the previous session) tapping
    // a song silently played the library sequentially from that point.
    setPlaySource(null);
    if (playMode === "shuffle") {
      const q = [song, ...buildShuffleQ(displayList.filter(s => s.id !== song.id))];
      playContextRef.current = displayList;
      setQueue(q); playSong(song, q);
      return;
    }
    playContextRef.current = displayList;
    setQueue(displayList); playSong(song, displayList);
  };

  const onPressStart = (id: string, clientX: number, clientY: number, mouse = false) => {
    if (mouse && performance.now() - lastTouchEndRef.current < 1000) return;
    longPressHeldRef.current = false;
    pressStartX.current = clientX;
    pressStartY.current = clientY;
    // Long-press now starts multi-select, the standard Android gesture. The
    // per-song actions moved to the "⋮" button, so this no longer has to
    // double as a hidden menu trigger.
    pressTimer.current = setTimeout(() => {
      longPressHeldRef.current = true;
      hapticImpact("medium");
      setSelectMode(true);
      setSelected(prev => { const next = new Set(prev); next.add(id); return next; });
    }, 500);
  };
  // Cancels on movement along EITHER axis: horizontal page swipes travel in X,
  // so checking only Y let a Playlists→Songs swipe ride out the 500ms timer
  // and pop a long-press menu mid-swipe.
  const onPressMove = (clientX: number, clientY: number) => {
    if (Math.abs(clientY - pressStartY.current) > 8 || Math.abs(clientX - pressStartX.current) > 8) {
      if (pressTimer.current) { clearTimeout(pressTimer.current); pressTimer.current = null; }
    }
  };
  const onPressEnd  = () => { if (pressTimer.current) clearTimeout(pressTimer.current); };
  const onTouchPressEnd = () => { lastTouchEndRef.current = performance.now(); onPressEnd(); };
  // A hold on a song that is still counting when the page changes is dropped,
  // or picking could start by itself on the Songs page a moment after you got
  // there (Caelan, 18 Dec).
  useEffect(() => {
    if (pressTimer.current) { clearTimeout(pressTimer.current); pressTimer.current = null; }
  }, [page, discoverOpen]);

  // ── Edit ──────────────────────────────────────────────────────────────────
  const applyEdit = (s: Song, u: SongEdit) => {
    setMeta(prev => {
      // null takes yours off, so what the file says shows again.
      const cur = { ...(prev[s.id] || {}) };
      if (u.customName   !== undefined) { if (u.customName   === null) delete cur.customName;   else cur.customName   = u.customName; }
      if (u.customArtist !== undefined) { if (u.customArtist === null) delete cur.customArtist; else cur.customArtist = u.customArtist; }
      if (u.customPhoto  !== undefined) { if (u.customPhoto  === null) delete cur.customPhoto;  else cur.customPhoto  = u.customPhoto; }
      if (u.customPhoto  !== undefined) {
        if (u.noCover) cur.noCover = true; else delete cur.noCover;
        if (u.photoFromFile) cur.photoFromFile = true; else delete cur.photoFromFile;
      }
      return { ...prev, [s.id]: cur };
    });
    // Hand the cover to native too, or the lock screen and notification keep
    // showing the logo for exactly the songs the user bothered to set art on.
    // Native stores it on disk, so it survives the WebView being frozen and
    // still applies when the service advances tracks by itself.
    if (u.customPhoto !== undefined) {
      AudioPlayer.setTrackArt({ path: s.uri, dataUrl: u.noCover ? "none" : u.customPhoto ?? null }).catch(() => {});
    }
    // Back to the song menu it came from, if it did (it stays open).
    setEditSong(null);
  };

  // Id-taking versions of the multi-select actions, so the Playlists page can
  // drive the same selection bar. The Songs page keeps using its own
  // selection-scoped handlers, which already existed.
  const likeMany = useCallback((ids: string[], like: boolean) => {
    setMeta(prev => {
      const next = { ...prev };
      for (const id of ids) next[id] = { ...(next[id] || {}), liked: like };
      return next;
    });
    showToast(like ? t("{n} liked", { n: ids.length }) : t("{n} removed from favorites", { n: ids.length }));
  }, []);

  const shuffleMany = useCallback((ids: string[]) => {
    const want = new Set(ids);
    const chosen = songs.filter(s => want.has(s.id));
    if (!chosen.length) return;
    const shuffled = [...chosen].sort(() => Math.random() - 0.5);
    setPlayMode("shuffle");
    playContextRef.current = chosen;
    setPlaySource(null);
    setQueue(shuffled);
    playSong(shuffled[0], shuffled);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [songs]);

  // ── Bulk edit ─────────────────────────────────────────────────────────────
  // One pass over the selection, applying only the fields the sheet actually
  // returned. null means the user asked to clear that field, which is why this
  // cannot simply spread the payload: `undefined` has to erase the stored value
  // rather than be written as a literal.
  const applyBulkEdit = (ids: string[], u: BulkEdit) => {
    const changedPhoto = u.customPhoto !== undefined;
    setMeta(prev => {
      const next = { ...prev };
      for (const id of ids) {
        const cur = { ...(next[id] || {}) };
        if (u.customArtist !== undefined) {
          if (u.customArtist === null) delete cur.customArtist; else cur.customArtist = u.customArtist;
        }
        if (changedPhoto) {
          if (u.customPhoto === null) delete cur.customPhoto; else cur.customPhoto = u.customPhoto!;
          delete cur.noCover; delete cur.photoFromFile;
        }
        next[id] = cur;
      }
      return next;
    });

    // Covers also live natively, for the lock screen. Push each change so the
    // notification does not keep showing the old art (or the logo).
    if (changedPhoto) {
      for (const id of ids) {
        const path = songsRef.current.find(s => s.id === id)?.uri ?? id;
        AudioPlayer.setTrackArt({ path, dataUrl: u.customPhoto ?? null }).catch(() => {});
      }
    }
    showToast(tn(ids.length, "{n} song updated", "{n} songs updated"));
  };

  // ── Lyrics ────────────────────────────────────────────────────────────────
  // Stored with the song, read and edited on one page (LyricsPage). MPTree does not fetch
  // lyrics itself: "Search online" hands the search to the user's own browser,
  // which keeps that request, and the choice to make it, on their side.
  const openLyricsSheet = (s: Song) => setLyricsSong(s);

  const searchLyricsOnline = (s: Song) => {
    const q = [dispName(s), dispArtist(s), "lyrics"].filter(Boolean).join(" ");
    Browser.open({ url: "https://duckduckgo.com/?q=" + encodeURIComponent(q) }).catch(() => {});
  };

  const saveLyrics = (s: Song, lyrics: string | null) => {
    setMeta(prev => {
      const cur = { ...(prev[s.id] || {}) };
      if (lyrics === null) delete cur.customLyrics; else cur.customLyrics = lyrics;
      return { ...prev, [s.id]: cur };
    });
    showToast(lyrics === null ? t("Lyrics removed") : t("Lyrics saved"));
  };


  // ── Set as ringtone ───────────────────────────────────────────────────────
  // Three outcomes worth telling apart, because "nothing happened" is the worst
  // possible feedback: it worked, Android wants the user to flip a switch first
  // (we have just opened that screen for them), or the file is not in MediaStore
  // so there is no ringtone URI to point at.
  const setSongAsRingtone = async (s: Song) => {
    try {
      const res = await MusicScanner.setAsRingtone({ path: s.uri });
      if (res.ok) {
        setRingtonePath(s.uri);
        showToast(t("Ringtone set"));
      } else if (res.needsPermission) {
        showToast(t("Allow MPTree to change system settings, then try again"));
      } else if (res.reason === "notIndexed") {
        showToast(t("This track is not in the device library yet"));
      } else {
        showToast(t("Could not set that as a ringtone"));
      }
    } catch (e) {
      showError(t("Ringtone failed: ") + e);
    }
  };

  // ── Remove to bin ─────────────────────────────────────────────────────────
  const doRemove = (s: Song) => {
    const wasPlaying = currentSong?.id === s.id;
    const updated = [s, ...removedRef.current.filter(x => x.id !== s.id)];
    setRemovedSongs(updated); saveRemovedTracksToStorage(updated);
    setSongs(prev => { const next = prev.filter(x => x.id !== s.id); saveCutTracksToStorage(next.filter(x => x.isCut)); return next; });
    // The song after it plays, from the queue it was in: a playlist stays a
    // playlist. The player stays open on that song; with nothing left it goes.
    if (wasPlaying) {
      const q = queue.length ? queue : displayList;
      const idx = q.findIndex(x => x.id === s.id);
      const rq = q.filter(x => x.id !== s.id);
      const nxt = rq[idx] ?? rq[idx - 1] ?? rq[0];
      if (nxt) { setQueue(rq); playSong(nxt, rq); } else { setCurrent(null); setPlaying(false); setPlayerExpanded(false); }
    }
    setRemoveSong(null); setMenuSong(null);
    showToast(t("Moved to bin"), { label: t("Undo"), onClick: () => restoreSongs([s]) });
    scanMusic();
  };

  // Several at once, for Clean up. The same moves as doRemove, once.
  const removeMany = (ids: string[]) => {
    const drop = new Set(ids);
    const gone = songs.filter(s => drop.has(s.id));
    if (!gone.length) return;
    const updated = [...gone, ...removedRef.current.filter(x => !drop.has(x.id))];
    setRemovedSongs(updated); saveRemovedTracksToStorage(updated);
    setSongs(prev => { const next = prev.filter(x => !drop.has(x.id)); saveCutTracksToStorage(next.filter(x => x.isCut)); return next; });
    if (currentSong && drop.has(currentSong.id)) {
      const rl = displayList.filter(x => !drop.has(x.id));
      const idx = displayList.findIndex(x => x.id === currentSong.id);
      const nxt = rl[Math.min(idx, rl.length - 1)];
      if (nxt) { setQueue(rl); playSong(nxt, rl); } else { setCurrent(null); setPlaying(false); }
    }
    showToast(tn(gone.length, "{n} moved to the bin", "{n} moved to the bin"), { label: t("Undo"), onClick: () => restoreSongs(gone) });
    scanMusic();
  };

  const doRestore = (s: Song) => {
    restoreSongs([s]);
    showToast(t("Song restored"));
  };

  // ── Permanent delete (bin) ─────────────────────────────────────────────────
  const handleDeleteForever = useCallback(async (s: Song) => {
    await beforeDeleteForever([s]);
    // Ask the device to actually delete the file. On Android 11+ this shows a
    // system confirmation dialog; if the user declines, keep the song in the bin.
    // A cut that is two markers on its source has no file of its own: its
    // path is the original song's. Deleting "the file" took the original away
    // with the cut.
    const deleted = s.isCut ? true : await deleteFileAtUri(s.uri);
    if (!deleted) {
      showToast(t("Delete cancelled"));
      return;
    }
    if (!s.isCut) void forgetSaved([s.uri]);
    noteGone([s.id]);
    setRemovedSongs(prev => {
      const updated = prev.filter(x => x.id !== s.id);
      saveRemovedTracksToStorage(updated);
      return updated;
    });
    setMeta(prev => {
      if (!(s.id in prev)) return prev;
      const next = { ...prev };
      delete next[s.id];
      return next;
    });
    showToast(t("\"{name}\" deleted from device", { name: s.title }));
  }, []);

  const handleEmptyBin = useCallback(async () => {
    const toDelete = removedRef.current;
    await beforeDeleteForever(toDelete);
    // All files in one go, with one question from Android. Track which
    // actually went, so a declined question leaves those songs in the bin.
    // The cuts that are two markers on their source go from the bin and
    // nothing else: see handleDeleteForever.
    const gone = await deleteFilesAtUris(toDelete.filter(s => !s.isCut).map(s => s.uri));
    void forgetSaved([...gone]);
    const deletedIds = new Set(toDelete.filter(s => s.isCut || gone.has(s.uri)).map(s => s.id));
    // From the bin as it is now: Android's question can stand for a while.
    const remaining = removedRef.current.filter(s => !deletedIds.has(s.id));
    noteGone([...deletedIds]);

    setRemovedSongs(remaining);
    saveRemovedTracksToStorage(remaining);
    setMeta(prev => {
      const next = { ...prev };
      for (const id of deletedIds) delete next[id];
      return next;
    });
    showToast(remaining.length === 0
      ? t("Bin emptied")
      : t("Deleted {n}, {kept} kept", { n: deletedIds.size, kept: remaining.length }));
  }, []);

  // ── Cut track ─────────────────────────────────────────────────────────────
  const openCutSheet = async (song: Song) => {
    // A file that never said how long it is gets asked by the sheet itself.
    setCutDuration(song.duration ?? 0); setCutSong(song);
  };

  const saveCutTrack = async (song: Song, startMs: number, endMs: number, newName: string, ring = false) => {
    // Integer milliseconds only, and a sane range. This is defensive: the
    // native side expects ints, and a zero-or-negative span used to surface as
    // a cryptic "Invalid cut range". Catch it here with a clear message instead.
    const start = Math.max(0, Math.round(startMs));
    const end   = Math.round(endMs);
    if (end - start < 1000) {
      showError(t("Cut must be at least 1 second long."));
      return;
    }
    setCutSong(null);
    // The piece keeps the artist and the cover you gave the song; its name is
    // the one from the sheet.
    const { customArtist, customPhoto } = getMeta(song);
    const keepLook = (id: string, path: string) => {
      if (!customArtist && !customPhoto) return;
      setMeta(prev => ({ ...prev, [id]: { ...(prev[id] || {}), ...(customArtist ? { customArtist } : {}), ...(customPhoto ? { customPhoto } : {}) } }));
      if (customPhoto) AudioPlayer.setTrackArt({ path, dataUrl: customPhoto }).catch(() => {});
    };
    // Try to export a REAL trimmed audio file to the device (Music/MPTree) and
    // add it to the library as a normal song. If the source codec can't be
    // losslessly clipped, fall back to the in-app metadata-only "cut" (which
    // plays the original file between the two markers).
    showToast(t("Saving \"{name}\"…", { name: newName }));
    try {
      const res = await MusicScanner.cutTrack({ path: song.uri, startMs: start, endMs: end, name: newName });
      // A real file now exists on the device. Add it as a normal (non-cut) song.
      const realSong: Song = {
        uri: res.uri,
        title: res.title || newName,
        artist: song.artist,
        duration: res.duration || (endMs - startMs),
        dateAdded: Date.now(),
        id: res.uri,          // real file → use its path as the stable id
        isCut: false,
      };
      setSongs(prev => {
        // Avoid a duplicate if a rescan already picked it up.
        if (prev.some(s => s.uri === realSong.uri)) return prev;
        return [realSong, ...prev];
      });
      keepLook(realSong.id, realSong.uri);
      showToast(t("\"{name}\" saved to your library", { name: newName }));
      if (ring) await setSongAsRingtone(realSong);
    } catch (e: any) {
      const msg = String(e?.message ?? e ?? "");
      const code = String(e?.code ?? "");
      if (code === "UNSUPPORTED_FORMAT" || /UNSUPPORTED_FORMAT/i.test(msg)) {
        // Fall back to the original in-app cut behaviour for this format.
        const cutVersion: Song = { ...song, title: newName, id: makeCutId(song.uri, startMs, endMs), dateAdded: Date.now(), isCut: true, cutFrom: startMs, cutTo: endMs };
        setSongs(prev => { const next = [cutVersion, ...prev]; saveCutTracksToStorage(next.filter(s => s.isCut)); return next; });
        keepLook(cutVersion.id, song.uri);
        showToast(ring
          ? t("\"{name}\" saved in MPTree only. This format can't be a ringtone.", { name: newName })
          : t("\"{name}\" saved in MPTree only. This format can't be exported.", { name: newName }));
      } else {
        showError(t("Cut failed: ") + msg);
      }
    }
  };

  // ── Share ─────────────────────────────────────────────────────────────────
  const shareSong = useCallback(async (s: Song | null) => {
    if (!s) return;
    try {
      // A cut has no file of its own; anything else goes out as a copy that
      // carries the name, artist and cover MPTree shows for it.
      const copy = s.isCut ? null : await System.prepareShare({
        path: s.uri, title: dispName(s), artist: dispArtist(s), cover: getMeta(s).customPhoto,
      }).catch(() => null);
      await shareSongFiles([copy?.path ?? s.uri], dispName(s), t("Share song"), songLine(dispArtist(s), dispName(s)));
    } catch (e: any) {
      const msg = String(e?.message ?? e);
      if (!/cancel/i.test(msg)) showError(t("Share failed: ") + msg); // negeer een simpele annulering
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta]);

  /** Several songs in one go, from multi-select. A cut kept in MPTree only is
   *  a stretch of another file, so it has no file of its own to send. */
  const SHARE_MAX = 50;
  const shareSongs = useCallback(async (ids: string[], title?: string) => {
    const byId = indexById(songsRef.current);
    const picked = ids.map(id => byId.get(id)).filter((s): s is Song => !!s);
    const files = picked.filter(s => !s.isCut);
    const skipped = picked.length - files.length;
    if (!files.length) { showToast(t("These songs are cuts kept in MPTree only, so they cannot be shared.")); return; }
    if (files.length > SHARE_MAX) { showToast(tn(SHARE_MAX, "Share at most {n} song at a time.", "Share at most {n} songs at a time.")); return; }
    try {
      // One after another into the share folder, the first emptying it.
      const paths: string[] = [];
      const lines: string[] = [];
      for (const s of files) {
        // From the ref: this callback is made once, so meta in it would be the first one.
        const m = metaRef.current[s.id] || {};
        const name = m.customName || s.title;
        const artist = m.customArtist || (!isMissingArtist(s.artist) ? s.artist : "");
        const copy = await System.prepareShare({
          path: s.uri, title: name, artist, cover: m.customPhoto, clear: paths.length === 0,
        }).catch(() => null);
        paths.push(copy?.path ?? s.uri);
        lines.push(songLine(artist, name));
      }
      const text = (title ? title + "\n" : "") + lines.join("\n");
      await shareSongFiles(paths, title ?? tn(files.length, "{n} song", "{n} songs"), title ? t("Share playlist") : t("Share songs"), text);
      if (skipped) showToast(tn(skipped, "{n} cut kept in MPTree only was left out.", "{n} cuts kept in MPTree only were left out."));
    } catch (e) {
      const msg = String((e as Error)?.message ?? e);
      if (!/cancel/i.test(msg)) showError(t("Share failed: ") + msg);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Playlists ─────────────────────────────────────────────────────────────
  const handlePlaylistsChange = useCallback((updated: Playlist[]) => {
    setPlaylists(updated);
    savePlaylists(updated);
  }, []);

  // Done: the picking ends when something went in. One long-pressed song stays
  // picked (see single above).
  const multiAddedRef = useRef(false);
  const closeMultiAdd = () => {
    setMultiAddOpen(false);
    if (multiAddedRef.current && multiIds.length > 1) exitSelectMode();
    multiAddedRef.current = false;
  };

  /** Songs into a playlist and out of it again, by its tick (PlaylistTicks).
   *  No message: the tick and the count beside it say what happened. */
  const putInPlaylist = useCallback((playlistId: string, ids: string[]) => {
    setPlaylists(prev => {
      const updated = prev.map(pl => pl.id === playlistId ? { ...pl, songIds: [...pl.songIds, ...ids.filter(id => !pl.songIds.includes(id))] } : pl);
      savePlaylists(updated);
      return updated;
    });
  }, []);
  const takeFromPlaylist = useCallback((playlistId: string, ids: string[]) => {
    const out = new Set(ids);
    setPlaylists(prev => {
      const updated = prev.map(pl => pl.id === playlistId ? { ...pl, songIds: pl.songIds.filter(id => !out.has(id)) } : pl);
      savePlaylists(updated);
      return updated;
    });
  }, []);

  /** Create a brand-new playlist holding exactly the selected songs. */
  const handleCreatePlaylistWithSongs = useCallback((name: string, ids: string[]) => {
    const playlist: Playlist = { id: Date.now().toString(), name, songIds: [...ids], createdAt: Date.now() };
    setPlaylists(prev => {
      const updated = [...prev, playlist];
      savePlaylists(updated);
      return updated;
    });
    showToast(t("Created \"{name}\" with {n} songs", { name, n: ids.length }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Create a brand-new playlist that starts with this one song. */
  const handleCreatePlaylistWithSong = useCallback((name: string, song: Song) => {
    const playlist: Playlist = {
      id: Date.now().toString(),
      name,
      songIds: [song.id],
      createdAt: Date.now(),
    };
    setPlaylists(prev => {
      const updated = [...prev, playlist];
      savePlaylists(updated);
      return updated;
    });
    showToast(t("Created \"{name}\"", { name }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A Discover download is in Music/MPTree. It goes into Songs at once, with
  // the name, artist, genre and cover kept as MPTree's own: the file itself
  // often has no tags, and a later scan would otherwise call it by its file name.
  const discoverSaved = async (track: FreeTrack, path: string) => {
    const song: Song = { id: path, uri: path, title: track.title, artist: track.artist, duration: track.duration * 1000, dateAdded: Date.now(), isCut: false };
    noteCame([path]);
    setSongs(prev => prev.some(s => s.uri === path) ? prev : [song, ...prev]);
    // Downloaded on purpose, so not in the bin: an old bin entry for a file
    // of this name (deleted outside MPTree) kept the new one out of Songs.
    if (removedRef.current.some(s => s.uri === path)) {
      const rs = removedRef.current.filter(s => s.uri !== path);
      setRemovedSongs(rs); void saveRemovedTracksToStorage(rs);
    }
    // The names at once; the cover when it has come.
    setMeta(prev => ({ ...prev, [path]: {
      ...prev[path],
      customName: track.title,
      ...(track.artist ? { customArtist: track.artist } : {}),
      ...(track.genre ? { customGenre: track.genre } : {}),
    } }));
    // Signed in, the account took a new song's details from its own side
    // only: the name and cover went, and a song it had in its bin went back
    // in there (Caelan, 29 Nov). Claimed, they are this phone's.
    void claimSongs([path]);
    setNewSongs(n => n + 1);
    showToast(t("\"{name}\" is in your Songs", { name: track.title }), {
      label: t("Play"),
      onClick: () => {
        setDiscoverOpen(false); setPage("songs");
        const all = songsRef.current.some(s => s.uri === path) ? songsRef.current : [song, ...songsRef.current];
        void playSong(all.find(s => s.uri === path) ?? song, all);
      },
    });
    const photo = await artDataUrl(track);
    if (photo) {
      setMeta(prev => ({ ...prev, [path]: { ...prev[path], customPhoto: photo } }));
      AudioPlayer.setTrackArt({ path, dataUrl: photo }).catch(() => {});
    }
  };

  const libraryNames = useMemo(() => {
    if (!libraryReady || isInitializing) return null;
    const n = new Set<string>();
    for (const x of songs) n.add(baseName(x.uri));
    for (const x of removedSongs) n.add(baseName(x.uri));
    return n;
  }, [songs, removedSongs, libraryReady, isInitializing]);
  // The names of those that are only in the bin: Discover says "In the bin"
  // for them, and its button brings them back. It used to say "In your
  // Songs", and they could not be had again.
  const binNames = useMemo(() => {
    if (!libraryReady || isInitializing) return null;
    const inSongs = new Set(songs.filter(x => !x.isCut).map(x => baseName(x.uri)));
    const n = new Set<string>();
    for (const x of removedSongs) if (!x.isCut && !inSongs.has(baseName(x.uri))) n.add(baseName(x.uri));
    return n;
  }, [songs, removedSongs, libraryReady, isInitializing]);
  /** A Discover song in the bin, back in Songs. */
  const discoverUnbin = (names: string[], title: string) => {
    const s = removedRef.current.find(x => !x.isCut && names.includes(baseName(x.uri)));
    if (!s) return;
    restoreSongs([s]);
    // On purpose: the account takes it out of its bin too.
    void claimSongs([s.uri]);
    showToast(t("\"{name}\" is in your Songs", { name: title }));
  };
  /** A downloaded Discover song, played from the phone. */
  const discoverPlay = (names: string[]) => {
    const all = songsRef.current;
    const s = all.find(x => !x.isCut && names.includes(baseName(x.uri)));
    if (s) void playSong(s, all);
  };
  // Discover's callbacks, the same functions on every render: with new ones
  // each time, its memo never held and the whole page was drawn again on any
  // render of App (a fold of the header, a tab, the playing song's clock).
  const discoverLatest = useRef<{
    close(): void; preview(): void; saved(t: FreeTrack, p: string): Promise<void>; scroll(top: number): void;
    unbin(names: string[], title: string): void; play(names: string[]): void;
  }>({
    close: () => {}, preview: () => {}, saved: () => Promise.resolve(), scroll: () => {}, unbin: () => {}, play: () => {},
  });
  const discoverCalls = useMemo(() => ({
    onClose: () => discoverLatest.current.close(),
    onPreview: () => discoverLatest.current.preview(),
    onSaved: (t: FreeTrack, p: string) => discoverLatest.current.saved(t, p),
    onBodyScroll: (top: number) => discoverLatest.current.scroll(top),
    onUnbin: (n: string[], title: string) => discoverLatest.current.unbin(n, title),
    onPlaySaved: (n: string[]) => discoverLatest.current.play(n),
  }), []);

  const handlePlayPlaylist = useCallback((playlistSongs: Song[], shuffle: boolean, source: string) => {
    if (!playlistSongs.length) return;
    openChrome();
    // Stay on the Playlists tab. The queue is set to the playlist's songs below,
    // so playback and skip stay inside the playlist; there is no reason to yank
    // the user back to the Songs tab.
    playContextRef.current = playlistSongs;
    setPlaySource(source);
    if (shuffle) {
      const q = shuffleArray(playlistSongs);
      setPlayMode("shuffle");
      playSong(q[0], q);
    } else {
      setPlayMode("off");
      playSong(playlistSongs[0], playlistSongs);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Smart (built-in) playlists ────────────────────────────────────────────
  const likedKey = React.useMemo(
    () => songs.map(s => meta[s.id]?.liked ? "1" : "0").join(""),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [songs, meta],
  );
  const lastPlayedKey = React.useMemo(
    () => songs.map(s => meta[s.id]?.lastPlayedAt ?? 0).join(","),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [songs, meta],
  );
  const playCountKey = React.useMemo(
    () => songs.map(s => meta[s.id]?.playCount ?? 0).join(","),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [songs, meta],
  );

  const smartPlaylists: SmartPlaylist[] = React.useMemo(() => {
    const favoriteIds = libSongs.filter(s => !!meta[s.id]?.liked).map(s => s.id);
    const recentlyPlayedIds = libSongs
      .filter(s => (meta[s.id]?.lastPlayedAt ?? 0) > 0)
      .sort((a, b) => (meta[b.id]?.lastPlayedAt ?? 0) - (meta[a.id]?.lastPlayedAt ?? 0))
      .slice(0, 50).map(s => s.id);
    const mostPlayedIds = libSongs
      .filter(s => (meta[s.id]?.playCount ?? 0) > 0)
      .sort((a, b) => (meta[b.id]?.playCount ?? 0) - (meta[a.id]?.playCount ?? 0))
      .slice(0, 50).map(s => s.id);
    const lastAddedIds = [...libSongs]
      .sort((a, b) => (b.dateAdded || 0) - (a.dateAdded || 0))
      .slice(0, 50).map(s => s.id);
    return [
      { id: "favorites",      name: t("My Favorites"),    songIds: favoriteIds },
      { id: "recentlyPlayed", name: t("Recently Played"), songIds: recentlyPlayedIds },
      { id: "mostPlayed",     name: t("Most Played"),     songIds: mostPlayedIds },
      { id: "lastAdded",      name: t("Last Added"),      songIds: lastAddedIds },
    ];
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [libSongs, likedKey, lastPlayedKey, playCountKey, langPref]);

  /** What the player's "Next up" says the music comes from. */
  const playSourceLabel =
    playSource === null ? (isFavFilter ? t("Favorites") : t("All songs"))
    : playSource.startsWith("smart:") ? smartPlaylists.find(p => `smart:${p.id}` === playSource)?.name
    : playSource.startsWith("folder:") ? folderName(playSource.slice(7))
    : playSource.startsWith("album:") ? (playSource.slice(6) || t("Unknown album"))
    : playlists.find(p => `pl:${p.id}` === playSource)?.name;

  /** Excluding folders, with Undo; and one back from "View excluded folders". */
  const hideFolders = (paths: string[]) => {
    const before = hiddenFolders;
    setHiddenFolders([...new Set([...before, ...paths])]);
    showToast(tn(paths.length, "Folder excluded", "{n} folders excluded"), { label: t("Undo"), onClick: () => setHiddenFolders(before) });
  };
  const showFolder = (path: string) => {
    setHiddenFolders(hiddenFolders.filter(p => p !== path));
    showToast(t("\"{name}\" is back", { name: folderName(path) }));
  };

  // Not over the splash, the welcome or the tour, and out of the way while the
  // Pro page it opens with "Buy Pro" is up.
  const showAdPrompt = adStage !== null && !proOpen && !isInitializing && !welcome && !showOnboarding;

  // ── Android hardware / gesture Back ───────────────────────────────────────
  // Without a handler, Back closes the whole app from anywhere, even with a
  // sheet open. This walks ONE layer of UI at a time, topmost first, and only
  // exits from the root Songs list. The handler lives in a ref that is
  // refreshed every render, so the native listener is registered exactly once
  // but always sees current state.
  const backHandlerRef = useRef<() => void>(() => {});
  /** Set by TvView: Back one level up inside the TV screen; false when at the top. */
  const tvBackRef = useRef<(() => boolean) | null>(null);
  const setTvBack = useCallback((fn: (() => boolean) | null) => { tvBackRef.current = fn; }, []);
  useEffect(() => {
    backHandlerRef.current = () => {
      // The first-run welcome sits over everything: it gets Back first, and
      // only its first page lets Back close the app.
      if (welcome) {
        if (welcomeBackRef.current?.() ?? true) return;
        CapApp.exitApp().catch(() => {});
        return;
      }
      // The Christmas present: back is Later while it is still wrapped; once
      // it is being opened, it ends by itself.
      if (unwrapping) { if (presentIdleRef.current) { setUnwrapping(false); setPresentLater(true); } return; }
      // Topmost layers first. Each branch returns after handling one level.
      if (libMenu) { setLibMenu(false); return; }
      if (backupStep) {
        // A step back, as the page's own arrow goes. Never out of a backup or
        // restore under way: that drives a long native job.
        const to = backOf(backupStep);
        if (to === null) closeBackup();
        else if (to !== "stay") setBackupStep(to);
        return;
      }
      if (showOnboarding)      { finishOnboarding(); return; }
      if (proOpen)             { setProOpen(false); return; }
      if (showAdPrompt)        { adNotNow(); return; }
      if (accountOpen)         { if (!accountBackRef.current?.()) setAccountOpen(false); return; }
      if (eqOpen)              { setEqOpen(false); return; }
      // The page asks before it throws unapplied changes away.
      if (musicHowOpen)        { setMusicHowOpen(false); return; }
      if (lookOpen)            { if (lookBack()) return; endPreview(); closeLook(); return; }
      if (cleanupOpen)         { if (!cleanupBackRef.current?.()) setCleanupOpen(false); return; }
      if (binOpen)             { setBinOpen(false); return; }
      if (settingsOpen)        { if (!settingsBackRef.current?.()) setSettingsOpen(false); return; }
      if (cutSong)             { setCutSong(null); return; }
      if (removeSong)          { setRemoveSong(null); return; }
      if (removeMultiConfirm)  { setRemoveMultiConfirm(false); return; }
      if (binManyIds)          { setBinManyIds(null); return; }
      if (editSong)            { setEditSong(null); return; }
      if (lyricsSong)          { if (!lyricsBackRef.current?.()) setLyricsSong(null); return; }
      if (playerExpanded && menuSong) { setMenuSong(null); return; }
      if (playerExpanded)      { if (playerBackRef.current?.()) return; setPlayerExpanded(false); openedByDragRef.current = false; return; }
      if (nextUpOpen)          { setNextUpOpen(false); return; }
      if (updateInfo)          { const v = updateInfo.version; setUpdateInfo(null); dismissUpdate(v); return; }
      if (filterOpen)          { setFilterOpen(false); return; }
      if (chromeMenuOpen)      { setChromeMenuOpen(false); return; }
      if (menuSong)            { setMenuSong(null); return; }
      if (bulkEditOpen)        { setBulkEditOpen(false); return; }
      if (multiAddOpen)        { closeMultiAdd(); return; }
      if (selectMode)          { exitSelectMode(); return; }
      if (discoverOpen)        { if (!discoverBackRef.current?.()) leaveDiscover(); return; }
      // MPTree on a TV: its own levels first (a playlist, the playlists, the search).
      if (isTv && tvBackRef.current?.()) return;
      if (page === "playlists") {
        // PlaylistsView owns its own nested navigation, so hand Back to it and
        // let it pop one level. It reports back through onDetailChange when it
        // has nothing left to pop, at which point we leave the tab.
        if (playlistDetailOpen) { setPlaylistBackSignal(n => n + 1); return; }
        setPage("songs");
        return;
      }
      // Root of the app: let Android close it.
      // To the background, not closed: MPTree comes back as it was left, at
      // once, and not through the loading screen.
      CapApp.minimizeApp().catch(() => {});
    };
  });
  useEffect(() => {
    let sub: { remove(): void } | null = null;
    CapApp.addListener("backButton", () => backHandlerRef.current())
      .then(l => { sub = l; })
      .catch(() => {});
    return () => { sub?.remove(); };
  }, []);

  // ── Layout ────────────────────────────────────────────────────────────────
  // Mini-player height: 20px handle padding + slider row + controls + 26px
  // bottom padding. Keep in sync with the bottom-player padding — the shuffle
  // FAB and list padding are offset by this.
  // Distance from the bottom of the screen to the TOP edge of the floating
  // mini-player card: 18px bottom offset + ~140px card height. Anything that
  // sits "just above the player" offsets from this, so the gaps stay exact.
  // Both tabs collapse — the Playlists grid runs off the bottom of the screen
  // just as readily as the song list does. Multi-select is the one exception:
  // it needs its own bar and the header's count visible.
  const selecting = selectMode || playlistSelecting;
  const chromeCollapsed = !selecting && !chromeOpen;
  const playerHidden    = chromeCollapsed && playerFolded;
  // The card and the player fold over CHROME_MOTION (0.24 s): work that can
  // wait, such as Discover's shelves coming in, waits until they are done
  // (motion.ts). A little over, for the last frame.
  const foldShape = `${chromeCollapsed}|${playerHidden}|${selecting}`;
  const foldShapeRef = useRef(foldShape);
  useLayoutEffect(() => {
    if (foldShapeRef.current === foldShape) return;
    foldShapeRef.current = foldShape;
    holdForMotion(300);
  }, [foldShape]);
  // A finger on the screen is usually a scroll about to start, and a scroll
  // is what folds the header: nothing that can wait starts while it is there.
  useEffect(() => {
    const down = () => holdForMotion(400);
    document.addEventListener("touchstart", down, { passive: true, capture: true });
    document.addEventListener("touchmove", down, { passive: true, capture: true });
    return () => {
      document.removeEventListener("touchstart", down, true);
      document.removeEventListener("touchmove", down, true);
    };
  }, []);
  // The small player also slides away on Discover (Caelan, 11 Dec): only the
  // card, so the Songs list behind Discover keeps its padding and does not move.
  const miniGone        = playerHidden || discoverOpen;
  // Into or out of Discover the small player goes or comes at once, with no
  // slide (Caelan, 17 Dec). True only in the render where Discover changed.
  const lastDiscover = useRef(discoverOpen);
  const discoverFlip = lastDiscover.current !== discoverOpen;
  useEffect(() => { lastDiscover.current = discoverOpen; }, [discoverOpen]);
  // What the search row under the tabs shows. From Discover to Playlists it
  // keeps Discover's face while it fades and the card shrinks, instead of
  // flashing the Songs search and count on the way (Caelan, 17 Dec).
  const [discoverFace, setDiscoverFace] = useState(false);
  const wantFace = discoverOpen ? true : page === "songs" ? false : discoverFace;
  if (wantFace !== discoverFace) setDiscoverFace(wantFace);

  // ONE definition of how the fold moves, used by every piece that moves with
  // it: the header card, the mini-player, the list paddings, the two floating
  // buttons, the movable collapse button, and the Playlists insets. They used to
  // be written out separately and had drifted apart: the shuffle and
  // scroll-to-top buttons carried no transition at all, so they snapped to their
  // new position while the player was still sliding underneath them.
  //
  // It returns "none" when the fold is not being animated (the scroll-to-top
  // button jumps deliberately, so arriving at the top does not play a third of a
  // second of unfolding while the list races past). ANY new piece that moves
  // with the fold goes through here rather than naming CHROME_MOTION itself, or
  // it will keep animating through that deliberate jump.
  const move = (...props: string[]) =>
    chromeAnimate ? props.map(pr => `${pr} ${CHROME_MOTION}`).join(", ") : "none";

  // ── Where content starts, per tab ──────────────────────────────────────────
  // The card's bottom edge plus a 14px gap. Each tab gets its own number and
  // NEITHER depends on which tab is showing, which is the whole point: the card
  // is shorter on Playlists (no search row), and while that was one shared
  // measurement, switching tabs repadded the list you had just left, so its
  // content jumped by that difference when you came back.
  //
  // The cost of doing it this way is that the hidden Songs list keeps the taller
  // inset, so swiping back shows the card growing into a gap that closes over the
  // fold's own third of a second. A gap closing reads as the card arriving;
  // content sliding under a header that is standing still reads as a fault.
  const COLLAPSED_INSET = dims.cardTop + 54 + 14;
  // Picking songs, the header card makes way for MultiSelectBar's plain top
  // bar, and the list starts under that instead.
  const SELECT_INSET    = dims.cardTop - 2 + SELECT_TOP_H + 6;
  const songsInset      = selecting ? SELECT_INSET : chromeCollapsed ? COLLAPSED_INSET : dims.cardTop + dims.innerH + 2 + 14;
  const playlistsInset  = selecting ? SELECT_INSET : chromeCollapsed ? COLLAPSED_INSET : dims.cardTop + (dims.innerH - dims.extraH) + 2 + 14;
  // Discover keeps the top it had while it is scrolled down: a fold there
  // changes nothing you can see on it (the room is above the screen), and a
  // new number drew all of Discover again, a slow frame on every fold
  // (Caelan, 18 Dec). At its top it follows, as the header opens there.
  const discoverInsetRef = useRef(songsInset);
  if (!discoverOpen || lastDiscoverScrollTopRef.current <= 0) discoverInsetRef.current = songsInset;
  const discoverInset = discoverInsetRef.current;
  // Folding or unfolding the card while the list is scrolled: the list's top
  // padding changes at once, and the scroll position moves by the same amount,
  // so the rows on screen do not move at all. At the very top the list moves
  // with the card instead, which is what makes room for it.
  //
  // The scroll position makes up for the fold whenever it has room to: when
  // it is further down than the top moves. Only with less room (it stops at
  // 0) does the list move with the card, as at the very top; otherwise the
  // rows would jump the rest of the way in one frame. Measured from the live
  // scroll position and the real change, not a fixed distance: a margin of a
  // row there made the list fly up to fill the gap on an ordinary fold while
  // scrolling (Caelan, 18 Dec: "dat hoeft niet").
  const prevSongsInset = useRef(songsInset);
  const insetDelta = songsInset - prevSongsInset.current;
  const liveTop = scrollRef.current?.scrollTop ?? listScrollTop;
  const listDeep = insetDelta >= 0 ? liveTop > 0 : liveTop >= -insetDelta;
  const listDeepRef = useRef(listDeep);
  listDeepRef.current = listDeep;
  useLayoutEffect(() => {
    const el = scrollRef.current;
    const delta = songsInset - prevSongsInset.current;
    prevSongsInset.current = songsInset;
    if (!el || !delta) return;
    if (el.scrollTop > 0 && listDeepRef.current) {
      insetJumpRef.current = true;
      el.scrollTop += delta;
    }
    pendingScroll.current?.();
  }, [songsInset]);
  // How far the list's top moves when the card folds, per tab.
  const foldGap = (from: "songs" | "playlists") =>
    (from === "songs" ? dims.innerH : dims.innerH - dims.extraH) + 2 + 14 - (54 + 14);
  const signedIn = sync.phase === "on" && !sync.pausedNoPro;
  // For the things anchored to the card itself rather than to a list: the update
  // notice, the sort menu, the logo's own options panel.
  const cardBottom      = page === "songs" ? songsInset : playlistsInset;

  // The collapse rule itself, shared by the Songs list and the Playlists body
  // so both tabs behave identically. `lastRef` is that scroller's own previous
  // offset — see the note where those refs are declared.
  // Deliberately NOT memoised: both call sites are inline arrows re-created on
  // every render anyway, so there is nothing to save, and closing over `page`
  // directly beats mirroring it into yet another ref.
  const handleChromeScroll = (top: number, lastRef: React.MutableRefObject<number>, from: "songs" | "playlists" | "discover") => {
    // Both pages stay mounted, one sliding over the other, so BOTH scrollers
    // keep firing. Folding the chrome changes the top inset, which relays out
    // the page underneath, and a relayout on a scroller can emit a scroll event
    // of its own — which would land in the "back at the top, show the chrome
    // again" branch and undo the fold. Only the page you are looking at gets a
    // say in whether the header is folded.
    // Discover lies over Songs while it is open: then it is the one in charge.
    if (from !== (discoverOpen ? "discover" : page)) return;
    const prev = lastRef.current;
    lastRef.current = top;
    if (insetJumpRef.current) { insetJumpRef.current = false; return; }
    // A scroll the app started (jumping to the playing track after shuffle or
    // skip) is not the user asking for more list room.
    if (programmaticScrolling()) return;
    // With automatic collapsing off, scrolling never touches the chrome at all,
    // not even to restore it at the top.
    if (!autoCollapseRef.current) return;
    if (top <= 4) {
      setChromeOpen(true);
      return;
    }
    // Travel in one direction, reset when it turns: a wobble of a few pixels
    // either way is not a wish to fold or unfold.
    const step = top - prev;
    if (step === 0) return;
    if (Math.sign(step) !== Math.sign(scrollTravelRef.current)) scrollTravelRef.current = 0;
    scrollTravelRef.current += step;
    // Scrolling back up brings the header back straight away, not only at
    // the top of the list.
    if (scrollTravelRef.current < -24) {
      if (!chromeOpen) setChromeOpen(true);
      return;
    }
    // A downward drag folds the header away; the player stays. Far enough
    // down that the rows can stay exactly where they are while the card
    // folds: the list scrolls back by what the card gives up.
    if (scrollTravelRef.current > 24 && top > Math.max(CHROME_COLLAPSE_AT, foldGap(from === "discover" ? "songs" : from) + 8)) {
      // Only hint on the transition, not on every scroll event while folded.
      // Only on the fold itself: once folded (by the logo too, which folds
      // the player as well), scrolling on leaves the player as it is.
      if (chromeOpen) {
        showCollapseHint();
        setPlayerFolded(false);
        setChromeOpen(false);
      }
    }
  };

  // What Discover's steady callbacks call: always this render's functions.
  discoverLatest.current = {
    close: () => { leaveDiscover(); setPage("songs"); },
    preview: () => { if (isPlayingRef.current) void togglePlay(); },
    saved: discoverSaved,
    // While Discover scrolls, what it loads waits too (motion.ts): the fold
    // a scroll sets off then never meets a page of new covers being laid out.
    scroll: top => { holdForMotion(250); handleChromeScroll(top, lastDiscoverScrollTopRef, "discover"); },
    unbin: discoverUnbin,
    play: discoverPlay,
  };

  const toggleChrome = () => {
    holdForMotion(300);
    hapticImpact("light");
    setChromeAnimate(true);
    const next = !chromeOpen;
    // The logo folds everything, the player included. Scrolling goes on
    // working from here: the next turn of the list starts its count afresh.
    scrollTravelRef.current = 0;
    setPlayerFolded(!next);
    setChromeOpen(next);
  };

  // Logo: tap toggles the chrome, hold opens a little panel with a switch for
  // automatic collapsing — flipping a setting blind on a long-press gives no
  // hint that the setting exists or which way it now sits.
  const setAutoCollapseEnabled = (next: boolean) => {
    autoCollapseRef.current = next;
    setAutoCollapse(next);
    Preferences.set({ key: "mptree_auto_collapse", value: next ? "1" : "0" }).catch(() => {});
  };

  const logoPressTimer   = useRef<ReturnType<typeof setTimeout> | null>(null);
  const logoLongPressed  = useRef(false);
  const onLogoPressStart = () => {
    logoLongPressed.current = false;
    logoPressTimer.current = setTimeout(() => {
      logoLongPressed.current = true;
      hapticImpact("medium");
      setChromeMenuOpen(true);
    }, 500);
  };
  const onLogoPressEnd = () => {
    if (logoPressTimer.current) { clearTimeout(logoPressTimer.current); logoPressTimer.current = null; }
  };
  const onLogoClick = () => {
    // Swallow the click that follows a long-press, or it would also toggle
    // the fold on the way out.
    if (logoLongPressed.current) { logoLongPressed.current = false; return; }
    toggleChrome();
  };

  // The collapse button could once be dragged anywhere on the screen. That is
  // gone: the logo folds and unfolds, and holding it opens its options. A spot
  // stored by an older version is forgotten.
  useEffect(() => { Preferences.remove({ key: "mptree_logo_pos" }).catch(() => {}); }, []);

  // The header card's own palette: the app's, or a Pro shade picked for the
  // card alone. Everything inside the card and the folded logo button is drawn
  // with CT rather than TH. Paint only, never a dimension. See cardPalette.
  // Christmas (xmas.ts): while the style is on, the hat on the mark and, if
  // picked, snow in the app. In the Christmas days the present waits at the
  // top of the songs until it is opened.
  const xmasOn = look.env === "xmas";
  const presentWaiting = usePresentWaiting();
  // "Later" on the present: it waits until MPTree is opened again.
  const [presentLater, setPresentLater] = useState(false);
  const presentIdleRef = useRef(false);
  const ownCard = cardPalette(theme === "dark" ? look.cardDark : look.cardLight, TH);
  const CT = ownCard === TH ? TH : tinted(ownCard);
  // Aviela's flowers on the card take their colours from the card's ground.
  const flowerTone = toneOf(theme === "dark" ? look.cardDark : look.cardLight, theme === "dark", look.light);
  // The home screen widgets: their saved colour and cover once, and the app's
  // own colours whenever they change, for widgets set to "Same as app".
  useEffect(() => { loadWidget().catch(() => {}); }, []);
  useEffect(() => { sendWidgetPalette(TH); }, [TH]);
  // The record the app has on, for the Record widget.
  const widgetVinyl = theme === "dark" ? look.vinylDark : look.vinylLight;
  useEffect(() => { void sendWidgetRecord(widgetVinyl, look.photoDisc); }, [widgetVinyl, look.photoDisc]);
  // Stickers (Personalise): the setup that is on, and the paint for the page.
  const stickerSet = setupById(look.stickers, look.stickerSetups);
  const pageTone: Tone = theme === "dark" ? "black" : look.light === "pink" ? "pink" : "white";
  const CARD_SKIN: React.CSSProperties = {
    background: CT.playerBg,
    border: `1px solid ${CT.border}`,
    // Lantern's own dark card has a little of its light round it.
    boxShadow: (theme === "dark" ? look.cardDark : look.cardLight) === "dark:lantern"
      ? `0 8px 32px rgba(0,0,0,0.45), 0 0 0 1px ${LANTERN_GREEN}2e, 0 0 26px ${LANTERN_GREEN}24`
      : "0 8px 32px rgba(0,0,0,0.45)",
  };

  // Where the logo's own options panel and the collapse hint go: under the
  // header, and next to the folded button.
  const logoMenuLeft = 12;
  const logoMenuTop  = cardBottom;
  const hintLeft = 74;
  const hintTop  = dims.cardTop + 14;

  // 18px bottom offset + the card's own height. The shuffle FAB, the
  // scroll-to-top button and the list's bottom padding all offset from here.
  // The height is measured, not written down: it used to be a fixed 95, and on
  // a small phone with the phone's text size turned up the card grows (a
  // longer name, Dutch's "Onbekende artiest" wrapping), so the shuffle and
  // scroll-to-top buttons ended up behind the player.
  // Picking songs in a playlist hides it as well: the selection bar takes its
  // place, and the player used to show half above that bar.
  const [playerCardH, setPlayerCardH] = useState(95);
  // How much of the bottom Android's navigation bar takes (0 where the page
  // already ends above it). The player and the buttons sit that much higher.
  const [safeB, setSafeB] = useState(0);
  useEffect(() => {
    const el = document.createElement("div");
    el.style.cssText = "position:fixed;left:0;bottom:0;width:1px;height:env(safe-area-inset-bottom, 0px);visibility:hidden;pointer-events:none";
    document.body.appendChild(el);
    const read = () => setSafeB(Math.round(el.getBoundingClientRect().height));
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    window.addEventListener("resize", read);
    return () => { ro.disconnect(); window.removeEventListener("resize", read); el.remove(); };
  }, []);
  const playerObserver = useRef<ResizeObserver | null>(null);
  const playerCardRef = useCallback((el: HTMLDivElement | null) => {
    playerObserver.current?.disconnect();
    playerObserver.current = null;
    miniCardEl.current = el;
    if (!el) return;
    const ro = new ResizeObserver(() => setPlayerCardH(Math.round(el.offsetHeight)));
    ro.observe(el, { box: "border-box" });
    playerObserver.current = ro;
  }, []);
  // Where the player sits above the bottom edge: just clear of the
  // navigation bar. Three buttons (a tall bar, 32px or more): 6px above it.
  // Gestures (a thin strip with a handle in the middle): into the strip, just
  // above the handle. No bar at all: 12px.
  const playerBottom = safeB === 0 ? 12 : safeB >= 32 ? safeB + 6 : Math.max(6, safeB - 6);
  // Sideways, the player is on the left (SidePlayer) and the card at the
  // bottom is not drawn, so the list gets the whole height.
  const playerH    = currentSong && !selecting && !playerHidden && !side ? playerBottom - safeB + playerCardH : 0;
  // The selection bar, on either tab: the Playlists tab pads its songs by this
  // too, or the last ones sat under the bar.
  const selectBarH = selecting ? SELECT_BOTTOM_H : 0;
  const bottomH    = playerH + selectBarH + safeB;
  // Repeat first: with both on, the button shows repeat, and a tap ends it.
  const anyRepeat  = repeatOn || repeatAll;
  const modeBg     = anyRepeat ? TH.repeat : playMode === "shuffle" ? TH.violet : TH.dim;
  const modeShadow = anyRepeat ? "0 0 16px rgba(14,165,233,0.4)" : playMode === "shuffle" ? `0 0 16px ${TH.violet}73` : "none";
  const filterLabel = FILTER_OPTIONS.find((o: { id: FilterId; label: string }) => o.id === filter)?.label ?? "Sort";
  const filterText = t(filterLabel);
  const selectedSongs = displayList.filter(s => selected.has(s.id));
  // One song picked on the Songs page: its selection card holds everything
  // its "⋮" menu has.
  const onePicked = selected.size === 1 ? songs.find(x => selected.has(x.id)) ?? null : null;
  const allSelectedLiked = selectedSongs.length > 0 && selectedSongs.every(s => isLiked(s));

  // Default backup name (date-based)

  // Measure the scroll viewport height for virtualization. Re-measures on
  // window resize / orientation change. cheap and runs rarely.
  useEffect(() => {
    const measure = () => {
      const h = scrollRef.current?.clientHeight ?? 0;
      if (h > 0) setListViewportH(h);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [isInitializing]);

  // Resolve the artwork for the now-playing surfaces: user photo wins, then
  // embedded art fetched from native, then AlbumArt's initials fallback.
  const nowPlayingPhoto = (s: Song): string | undefined => {
    const custom = getMeta(s).customPhoto;
    if (custom) return custom;
    if (getMeta(s).noCover) return undefined;
    if (nowPlayingArt && nowPlayingArt.id === s.id) return nowPlayingArt.url;
    // Read ahead: on in the same frame as its name.
    const ahead = artAhead.current.get(s.id);
    if (ahead && !ahead.own) return ahead.url;
    // Still being read: the cover before stays until this one is in.
    if (currentSong && s.id === currentSong.id && artReadyId !== s.id) return heldArt.current.photo;
    return undefined;
  };
  /** The mini player's tint, held and read ahead the same way as the cover. */
  const nowPlayingTint = (s: Song): string | null => {
    if (nowPlayingColor && nowPlayingColor.id === s.id) return nowPlayingColor.rgb;
    const own = getMeta(s).customPhoto;
    const ahead = artAhead.current.get(s.id);
    if (ahead && (own ? ahead.own && ahead.url === own : !ahead.own)) return ahead.rgb;
    if (currentSong && s.id === currentSong.id && artReadyId !== s.id) return heldArt.current.rgb;
    return null;
  };
  // What is shown once the cover of the song that is on is in, kept for the
  // moment the next song's is still being read.
  useEffect(() => {
    if (!currentSong) { heldArt.current = { rgb: null }; return; }
    if (artReadyId === currentSong.id) heldArt.current = { photo: nowPlayingPhoto(currentSong), rgb: nowPlayingTint(currentSong) };
  });

  // Landscape: a tap on the side player lists what plays next over the
  // list's column (NextUpPanel). The first hundred; the full player has the rest.
  const sideQueue = useMemo(() => {
    if (!nextUpOpen || !currentSong || !side) return [];
    const at = queue.findIndex(s => s.id === currentSong.id);
    const pinned = new Set(playNextQueue);
    return (at >= 0 ? queue.slice(at + 1, at + 101) : []).map(s => ({
      id: s.id, title: dispName(s), artist: dispArtist(s), photo: getMeta(s).customPhoto,
      path: s.uri, albumId: s.albumId, pinned: pinned.has(s.id),
    }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nextUpOpen, currentSong, side, queue, playNextQueue, meta]);


  // ── List virtualization ───────────────────────────────────────────────────
  // Render only the rows near the viewport (plus a buffer), with spacer divs
  // above and below to preserve the true scroll height. Keeps scrolling smooth
  // and memory low on large libraries instead of mounting every row.
  //
  // Only enabled when: there are enough rows to matter, and no long-press menu
  // is open (an expanded row has a different height, which would break the
  // uniform-height math — with a menu open we render everything, which is fine
  // because you can't scroll a large distance in that transient state).
  // Set by the Size setting. The row's height is written on the row itself
  // (see the song row below), so this number is not a description of the row,
  // it IS the row. It used to be a comment's arithmetic ("8 + 48 + 8") while the
  // row actually had 10px padding and came out at 68px, so every row the
  // virtual window skipped was 4px short and the list shuffled as it scrolled.
  const ROW_H = SIZE_TABLE[uiSize].row + (widePhone ? WIDE_ROW_EXTRA : 0);
  const ART   = ROW_H - 20;       // 10px above and below
  // The two lines of a row: the name, and under it the length on the left
  // and the artist on the right. A step bigger on a big phone, like the row.
  const ROW_TITLE = widePhone ? 16.5 : 15;
  const ROW_SUB   = widePhone ? 13.5 : 13;
  const VIRT_BUFFER = 8;          // extra rows rendered above/below the viewport
  const VIRT_THRESHOLD = 80;      // don't bother virtualizing small lists
  // Songs on their way between devices are shown in Settings, under Account
  // & sync (SettingsSheet), not over the list.
  const showMusicHint = musicHint && !selectMode;
  // The ten-hour card: not with the music hint, not while picking songs.
  const showListenCard = listenCard && !pro && !showMusicHint && !selectMode;
  const cleanupTwice = cleanupTwins.twins.reduce((n, g) => n + g.copies.length, 0);
  const cleanupFound = cleanupTwice + cleanupSuspects.length;
  // The Clean up card: a day in, something found, not closed since (or more
  // found than when it was), and never with another card or while searching.
  const showCleanupCard = !!cleanupCardState && libraryReady && cleanupFound > 0
    && Date.now() - cleanupCardState.firstSeen > 24 * 60 * 60 * 1000
    && (cleanupCardState.closedAt === null || cleanupFound > cleanupCardState.closedAt)
    && !showListenCard && !showMusicHint && !selectMode && !search.trim();
  // The Christmas present: a popup over the songs until it is opened (Caelan,
  // 3 Dec: hold it, it shakes, it opens). Only when nothing else is open, so
  // it never comes over the welcome, a sheet or the player.
  const showPresent = presentWaiting && libraryReady && !presentLater && page === "songs"
    && !selectMode && !search.trim() && !welcome && !showOnboarding && !showMusicHint && !showAdPrompt
    && !settingsOpen && !lookOpen && !proOpen && !accountOpen && !eqOpen && !cleanupOpen && !binOpen
    && !discoverOpen && !musicHowOpen && !playerExpanded && !bulkEditOpen && !multiAddOpen && !playlistDetailOpen;
  useEffect(() => {
    if (!showPresent || unwrapping) return;
    const id = window.setTimeout(() => setUnwrapping(true), 700);
    return () => clearTimeout(id);
  }, [showPresent, unwrapping]);
  const pullOffset = (refreshing ? 46 : pullDist) + (showMusicHint ? musicHintH : 0) + (showListenCard ? listenCardH : 0) + (showCleanupCard ? cleanupCardH : 0);
  // Virtualization assumes a uniform ROW_H. That used to be broken by the
  // long-press menu expanding a row inline, hence an `!activeMenu` guard here;
  // the menu is a sheet now, so every row is the same height at all times.
  const virtualize = displayList.length > VIRT_THRESHOLD;
  const vpH = listViewportH || 640;
  // The layout decides what one line of the list is: a row, a compact row, or
  // a row of two or three covers. The virtual window counts lines.
  const cols = layoutNow === "grid" ? 2 : layoutNow === "grid3" ? 3 : 1;
  const GRID_PAD = 14, GRID_GAP = cols === 2 ? 12 : 8;
  const listW = scrollRef.current?.clientWidth || viewW();
  const cellW = Math.max(60, Math.floor((listW - GRID_PAD * 2 - GRID_GAP * (cols - 1)) / cols));
  const LINE_H = cols > 1 ? cellW + (cols === 2 ? 58 : 52) : layoutNow === "compact" ? Math.round(ROW_H * 0.72) : ROW_H;
  rowHRef.current = LINE_H;
  colsRef.current = cols;
  const lineCount = Math.ceil(displayList.length / cols);

  let virtStart = 0;
  let virtEnd = displayList.length;
  if (virtualize) {
    // listScrollTop includes the pull spacer; subtract it so index math aligns
    // with the row area. Clamp to valid bounds.
    // Content order inside the scroller: the top inset padding (under the
    // floating header) → pull spacer → rows. Subtract both so row math is 0-based.
    //
    // During a fold the padding is mid-transition while `songsInset` is already
    // at its target, so `scrolled` is out by up to the inset delta: under 100px,
    // about a row and a half. VIRT_BUFFER * ROW_H (8 * 64 = 512px) absorbs that
    // with room to spare, and has to keep doing so.
    const scrolled = Math.max(0, listScrollTop - pullOffset - songsInset);
    virtStart = Math.max(0, Math.floor(scrolled / LINE_H) - VIRT_BUFFER);
    const visibleCount = Math.ceil(vpH / LINE_H) + VIRT_BUFFER * 2;
    virtEnd = Math.min(lineCount, virtStart + visibleCount);
  } else {
    virtEnd = lineCount;
  }
  const virtTopPad = virtualize ? virtStart * LINE_H : 0;
  const virtBottomPad = virtualize ? (lineCount - virtEnd) * LINE_H : 0;
  const visibleSongs = virtualize ? displayList.slice(virtStart * cols, virtEnd * cols) : displayList;


  // A song in the grid layouts: its cover large, the name and the artist
  // under it. A tap plays it and a hold opens its menu, as on a row.
  const gridCell = (song: Song) => {
    const isActive   = currentSong?.id === song.id && !playSource;
    const isSelected = selected.has(song.id);
    const m          = getMeta(song);
    const name       = dispName(song);
    const artist     = dispArtist(song);
    const corner     = cols === 2 ? 14 : 10;
    return (
      <div key={song.id} ref={el => { if (el) songRowRefs.current.set(song.id, el); else songRowRefs.current.delete(song.id); }}
        data-song-row=""
        onTouchStart={e => onPressStart(song.id, e.touches[0].clientX, e.touches[0].clientY)}
        onTouchMove={e => onPressMove(e.touches[0].clientX, e.touches[0].clientY)}
        onTouchEnd={onTouchPressEnd} onTouchCancel={onTouchPressEnd}
        onMouseDown={e => onPressStart(song.id, e.clientX, e.clientY, true)}
        onMouseMove={e => onPressMove(e.clientX, e.clientY)}
        onMouseUp={onPressEnd} onMouseLeave={onPressEnd}
        onClick={() => handleTap(song)}
        style={{ width: cellW, cursor: "pointer", minWidth: 0 }}>
        <div style={{
          position: "relative", width: cellW, height: cellW, borderRadius: corner,
          boxShadow: isSelected ? `0 0 0 2px ${TH.violet}` : isActive ? `0 0 0 2px ${TH.accent}` : "none",
        }}>
          <AlbumArt title={name} size={cellW} radius={corner} big active={isActive && !selectMode} playing={isActive && isPlaying && !selectMode} customPhoto={m.customPhoto} songPath={song.uri} albumId={song.albumId} T={TH} />
          {selectMode && <span style={{ position: "absolute", right: 6, top: 6, display: "flex" }}><SelectCheck on={isSelected} T={TH} /></span>}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 2, marginTop: 7 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: cols === 2 ? 14 : 13, fontWeight: isActive ? "700" : "600", color: isActive ? TH.accent : TH.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{name}</div>
            <div style={{ fontSize: 12, color: TH.textSub, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{artist}</div>
          </div>
          {!selectMode && cols === 2 && (
            <button
              onClick={e => { e.stopPropagation(); setMenuSong(song); }}
              onTouchStart={e => e.stopPropagation()}
              onMouseDown={e => e.stopPropagation()}
              aria-label={t("More options for {name}", { name })}
              style={{ background: "transparent", border: "none", cursor: "pointer", padding: "4px 0 4px 4px", display: "flex", flexShrink: 0, color: TH.muted }}
            >
              <IC.Dots />
            </button>
          )}
        </div>
      </div>
    );
  };
  const gridLines = (songs: Song[]) => {
    const lines: Song[][] = [];
    for (let i = 0; i < songs.length; i += cols) lines.push(songs.slice(i, i + cols));
    return lines.map(line => (
      <div key={`line:${line[0].id}`} style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, ${cellW}px)`, columnGap: GRID_GAP, padding: `0 ${GRID_PAD}px`, height: LINE_H, boxSizing: "border-box", alignContent: "start" }}>
        {line.map(gridCell)}
      </div>
    ));
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <>
      <style>{`
        * { box-sizing:border-box; -webkit-tap-highlight-color:transparent; }
        html { background:${TH.bg}; --mp-side:${TH.bg}; }
        body { margin:0; background:${TH.bg}; }
        ::placeholder { color:${TH.muted}; opacity:0.6; }
        input { -webkit-appearance:none; }
        .slider { -webkit-appearance:none; width:100%; height:3px; border-radius:2px; background:${TH.sliderBg}; outline:none; margin:0 8px; }
        .slider::-webkit-slider-thumb { -webkit-appearance:none; width:13px; height:13px; border-radius:50%; background:${TH.text}; cursor:pointer; }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.35} }
        /* Gentle upward nudge on the mini-player handle: "you can swipe this up".
           Small travel + long pauses so it hints without being distracting.
           Three nudges in one round of 10.5 s, not one round of 3.5 s: the
           same movement, but Chrome wakes the page at the end of every round
           of an endless animation (React listens for animation events), and
           short rounds kept the phone busy while nothing happened. */
        @keyframes swipeHint {
          0%, 23.33%, 33.33%, 56.67%, 66.67%, 90%, 100% { transform: translateY(0); opacity: 0.85; }
          26%, 59.33%, 92.67%                           { transform: translateY(-4px); opacity: 1; }
          28.67%, 62%, 95.33%                           { transform: translateY(0); opacity: 0.85; }
        }
        .swipe-hint { animation: swipeHint 10.5s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .swipe-hint { animation: none; } }
        /* Scroll-to-top: fade + rise in, fade + sink out. */
        .stt { transition: opacity 0.25s ease, transform 0.25s ease; }
        .stt-show { opacity: 1; transform: translateX(-50%) translateY(0); pointer-events: auto; }
        .stt-hide { opacity: 0; transform: translateX(-50%) translateY(12px); pointer-events: none; }
        /* Shuffle FAB: fades out when the Playlists page slides over. */
        .fabw { transition: opacity 0.2s ease, transform 0.2s ease; }
        .fabw-show { opacity: 1; transform: scale(1); pointer-events: auto; }
        .fabw-hide { opacity: 0; transform: scale(0.85); pointer-events: none; }
        /* Mini-player track text: the incoming song slides in from whichever
           side the swipe came from. "backwards", not "both", so the finished
           animation hands the transform back to the drag-follow inline style. */
        @keyframes mpTitleFromR { from { transform: translateX(30px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        @keyframes mpTitleFromL { from { transform: translateX(-30px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        .mp-title-r { animation: mpTitleFromR 0.18s cubic-bezier(0.22, 1, 0.36, 1) backwards; }
        .mp-title-l { animation: mpTitleFromL 0.18s cubic-bezier(0.22, 1, 0.36, 1) backwards; }
        @media (prefers-reduced-motion: reduce) { .mp-title-r, .mp-title-l { animation: none; } }
        .pulse { animation:pulse 1s ease-in-out infinite; }
        /* Bars on the album art of the track that is playing. Defined here
           rather than in AlbumArt so a single rule serves every list that
           renders one (Songs, playlists, the bin). */
        /* Ten rises in one round of 9 s, the same as one round of 0.9 s, but
           the page is woken ten times less (see swipeHint): four bars at
           0.9 s kept it busy about 20 times a second while a song played. */
        @keyframes mpEq {
          0%, 10%, 20%, 30%, 40%, 50%, 60%, 70%, 80%, 90%, 100% { transform: scaleY(0.22); }
          5%, 15%, 25%, 35%, 45%, 55%, 65%, 75%, 85%, 95% { transform: scaleY(0.92); }
        }
        .mp-eqbar { height: 100%; transform: scaleY(0.4); transform-origin: 50% 100%; will-change: transform; animation: mpEq 9s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .mp-eqbar { animation: none; transform: scaleY(0.6); } }
        /* The "tap the logo" pill shown the first few automatic collapses. */
        @keyframes mpHintIn { from { opacity: 0; transform: translateX(-6px); } to { opacity: 1; transform: translateX(0); } }
        .mp-hint { animation: mpHintIn 0.22s ease both; }
        /* A row arriving at the top of a list. Used by the new-playlist field in
           PlaylistsView, which is a fresh mount and so has nothing to
           transition from. */
        @property --mpr { syntax: "<length>"; inherits: false; initial-value: 0px; }
        @keyframes mpReveal { from { --mpr: 0px; } to { --mpr: 150vmax; } }
        @keyframes mpRowIn { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes mpFadeIn { from { opacity: 0; } to { opacity: 1; } }
        /* The floating cards (the "⋮" menu, "are you sure?") coming up. */
        @keyframes mpCardUp { from { opacity: 0; transform: translateY(36px); } to { opacity: 1; transform: translateY(0); } }
        .chip { display:inline-flex; align-items:center; gap:5px; padding:8px 14px; border-radius:20px; border:1px solid ${TH.chipBorder}; background:${TH.chipBg}; color:${TH.chipColor}; font-size:13px; font-weight:600; cursor:pointer; white-space:nowrap; font-family:inherit; }
        .chip.red { color:#e8445a; border-color:${TH.binBorder}; background:${TH.binBg}; }
      `}</style>
      <div data-app-shell style={{ backgroundColor: TH.bg, ...(bgPhoto || bgPreset ? {} : ground), color: TH.text, minHeight: "100vh", display: "flex", flexDirection: "column", fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif", userSelect: "none", overflow: "hidden", position: "relative", isolation: "isolate" }}>
        {/* Stickers on the songs page: over the background, under everything else. */}
        {stickerSet && page === "songs" && !discoverOpen && <StickerLayer items={stickerSet.items} place="page" tone={pageTone} fixed />}
        {/* Their own photo, under a veil of the app's colour, and Aviela's
            flowers or Lantern's light over both. Behind everything else in
            the app: the shell is its own layer, so -1 is still inside it. */}
        {bgPhoto && <>
          <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: -1, pointerEvents: "none", backgroundImage: `url("${bgPhoto}")`, backgroundSize: "cover", backgroundPosition: "center" }} />
          <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: -1, pointerEvents: "none", backgroundColor: TH.bg, opacity: 1 - background.strength }} />
          <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: -1, pointerEvents: "none", ...ground }} />
        </>}
        {/* MPTree's own: Lantern's light as Lantern has it, dark or light
            with the app. Made for the app's own colour, so no veil: the
            strength is how much of it shows (all of it at the top). */}
        {bgPreset === "lantern" && <>
          <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: -1, pointerEvents: "none", ...lanternBackdrop(theme === "dark"), opacity: background.strength / STRENGTH_MAX }} />
          <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: -1, pointerEvents: "none", ...ground }} />
        </>}
        {/* Snow as Custom's own background: as Christmas has it, as strong
            as the slider says. */}
        {bgPreset === "snow" && <AppSnow light={!isDarkPalette(TH)} covered={playerExpanded || expandDrag !== null} strength={Math.min(1, 0.35 + background.strength / STRENGTH_MAX * 0.65)} />}
        {/* Christmas: snow over the app, behind everything in it. */}
        {xmasOn && look.xmas.snow && <AppSnow light={!isDarkPalette(TH)} covered={playerExpanded || expandDrag !== null} />}

        {/* On a TV, everything from here to the TV screen below is left out. */}
        {!isTv && <>
        {/* Christmas: the hat on the card's mark, over the card so it can
            stick out above it (XmasArt.tsx). Custom's ready-made hat too. */}
        {hatOnMark(look) && (
          <HeaderHat cardRef={headerCardRef} collapsed={chromeCollapsed} hidden={selecting} animate={chromeAnimate} />
        )}
        {/* ═══ FLOATING HEADER CARD ════════════════════════════════════════ */}
        {/* Everything up top lives in one rounded card that floats ABOVE the
            list — the songs scroll underneath it. Its height is measured via
            ResizeObserver, and the per-tab insets derived from it pad the scroll
            content so the first rows start below the card. The card's top offset
            adds env(safe-area-inset-top) so it sits below the status bar instead
            of underneath it: the WebView renders edge-to-edge, so without this
            the status bar icons overlap the Songs/Playlists toggle. That `top`
            expression and the measured `dims.cardTop` are one number read two
            ways: change one and change the other. */}
        <div
          data-header-card=""
          data-over-ad="top"
          ref={headerCardRef}
          style={{
            position: "absolute", top: `calc(env(safe-area-inset-top, 0px) + ${2 + hatRoom}px)`, left: 12, zIndex: 60,
            ...CARD_SKIN,
            boxSizing: "border-box", overflow: "hidden",
            // Animating requires real numbers on both ends, so the expanded
            // height is measured from the inner wrapper rather than left auto.
            // +2 covers the card's own top and bottom border.
            width:  chromeCollapsed ? 54 : "calc(100% - 24px)",
            height: chromeCollapsed ? 54 : (page === "songs" ? dims.innerH : dims.innerH - dims.extraH) + 2,
            borderRadius: chromeCollapsed ? "50%" : 22,
            // The card is the collapse button too. Picking songs, it makes way
            // for the bar that says how many.
            opacity:       selecting ? 0 : 1,
            pointerEvents: selecting ? "none" : "auto",
            // It glides to its new size, also into and out of Discover (Caelan,
            // 17 Dec: at once was not smooth); only the page under it jumps.
            transition: move("width", "height", "border-radius"),
          }}
        >
          {/* Aviela's flowers, behind what the card holds. Laid over the card,
              not in it, so its measured height is untouched. */}
          {wornFlowers(look).flatMap(k => [[k, cardFlowers(k, flowerTone)], [`${k}-corner`, cornerFlowers(k, flowerTone)]] as const).map(([key, layer]) => layer && (
            <div key={key} aria-hidden="true" style={{ ...layer, opacity: chromeCollapsed ? 0 : 1, transition: chromeAnimate ? "opacity 0.15s ease" : "none" }} />
          ))}
          {stickerSet && (
            <StickerLayer items={stickerSet.items} place="card" tone={flowerTone}
              style={{ opacity: chromeCollapsed ? 0 : 1, transition: chromeAnimate ? "opacity 0.15s ease" : "none" }} />
          )}
          {/* Full header. Kept mounted and at its natural width while collapsed
              (just clipped) so it never reflows — a reflow would corrupt the
              measured height the card animates to. */}
          <div
            ref={headerInnerRef}
            data-card-full=""
            style={{
              boxSizing: "border-box", width: "calc(var(--mp-col, 100vw) - 26px)", padding: "8px 14px 12px",
              opacity: chromeCollapsed ? 0 : 1,
              // `selecting` too: the card's own "none" does not reach a child
              // that says "auto", so the hidden sort button stayed tappable.
              pointerEvents: chromeCollapsed || selecting ? "none" : "auto",
              // Deliberately NOT the shared CHROME_MOTION timing: the two
              // logos (this one at 48px, the collapsed one at 30px) overlap
              // during the swap, and fading them over a third of a second
              // reads as a ghosted double image. This is a cross-fade, not a
              // movement, so it gets its own short duration.
              transition: chromeAnimate ? "opacity 0.15s ease" : "none",
            }}
          >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9, flexShrink: 0 }}>
            <button
              onClick={onLogoClick}
              onTouchStart={onLogoPressStart} onTouchEnd={onLogoPressEnd} onTouchCancel={onLogoPressEnd}
              onMouseDown={onLogoPressStart} onMouseUp={onLogoPressEnd} onMouseLeave={onLogoPressEnd}
              aria-label={t("Collapse header")}
              data-tour="logo"
              style={{ background: "transparent", border: "none", padding: 0, cursor: "pointer", display: "flex", position: "relative", color: CT.text }}
            >
              <span data-hat-full="" style={{ display: "flex" }}><Logo size={48} color={CT.text} /></span>
              {wornFlowers(look).includes("mark") && (
                <span aria-hidden="true" style={{ position: "absolute", right: -7, top: 1, width: 19, height: 19, backgroundImage: logoFlower(), backgroundSize: "contain", pointerEvents: "none" }} />
              )}
            </button>
          </div>

          {/* The tabs. Inside a playlist they turn into the way back and where
              you are: Songs folds away, Playlists lets go of its fill, and the
              playlist's name comes in filled after a "›". */}
          {(() => {
            const inPl = page === "playlists" && !!openPlaylistName;
            const fold = "0.24s cubic-bezier(0.22, 1, 0.36, 1)";
            const seg = (on: boolean): React.CSSProperties => ({
              paddingTop: 6, paddingBottom: 6, paddingLeft: 14, paddingRight: 14, borderRadius: 17, border: "none", cursor: "pointer",
              fontSize: 13, fontWeight: 700, fontFamily: "inherit", whiteSpace: "nowrap", overflow: "hidden", flexShrink: 0,
              background: on ? CT.accent : "transparent",
              color: on ? CT.playBtnFg : CT.muted,
              // The fill moves at once, in both directions. Faded, it started
              // while the phone was still building the new page, and the tab
              // flickered black on the way in or out (Caelan, 18 Dec, twice).
              transition: `max-width ${fold}, padding ${fold}, opacity ${fold}`,
            });
            return (
              <div style={{ display: "flex", alignItems: "center", minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", minWidth: 0, background: CT.surface, borderRadius: 20, padding: 3, border: `1px solid ${CT.border}` }}>
                <span style={{ position: "relative", display: "flex", flexShrink: 0 }}>
                <button
                  ref={songsTabRef}
                  onClick={() => { leaveDiscover(); setPage("songs"); }}
                  tabIndex={inPl ? -1 : 0}
                  aria-hidden={inPl}
                  style={{ ...seg(page === "songs" && !discoverOpen), maxWidth: inPl ? 0 : 140, opacity: inPl ? 0 : 1, ...(inPl ? { paddingLeft: 0, paddingRight: 0 } : null), marginRight: inPl ? 0 : 2 }}
                >
                  {t("Songs")}
                </button>
                {newSongs > 0 && !inPl && <NewBadge n={newSongs} T={CT} />}
                </span>
                <button
                  ref={libTabRef}
                  data-tour="playlists"
                  aria-haspopup="menu"
                  aria-expanded={libMenu}
                  onClick={() => {
                    // Already showing: the menu of its three faces. Otherwise there first.
                    if (inPl) { leaveDiscover(); setPlaylistListSignal(n => n + 1); return; }
                    if (page === "playlists" && !discoverOpen) { hapticImpact("light"); setLibMenu(o => !o); return; }
                    leaveDiscover(); setPage("playlists");
                  }}
                  style={{ ...seg(page === "playlists" && !inPl && !discoverOpen), display: "flex", alignItems: "center", gap: 3, ...(inPl ? { paddingLeft: 12, paddingRight: 2 } : null) }}
                >
                  {t(LIB_LABEL[libMode])}
                  {/* Always there, on every tab (Caelan, 17 Dec), so it is plain
                      the tab has more in it; it opens the menu once on the tab. */}
                  {!inPl && (
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
                      style={{ flexShrink: 0, marginRight: -2, transform: libMenu ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}>
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  )}
                </button>
                <span aria-hidden="true" style={{ display: "flex", flexShrink: 0, overflow: "hidden", color: CT.muted, maxWidth: inPl ? 18 : 0, opacity: inPl ? 1 : 0, transition: `max-width ${fold}, opacity ${fold}` }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}><polyline points="9 18 15 12 9 6"/></svg>
                </span>
                <span
                  aria-hidden={!inPl}
                  style={{ ...seg(true), flexShrink: 1, cursor: "default", textOverflow: "ellipsis", minWidth: 0, maxWidth: inPl ? 130 : 0, opacity: inPl ? 1 : 0, ...(inPl ? null : { paddingLeft: 0, paddingRight: 0 }) }}
                >
                  {shownPlaylistName}
                </span>
              </div>
              {/* Discover: its own round button, right after the tabs. Filled
                  while the page is open. Folds away inside a playlist. */}
              {HAS_DISCOVER && (
                <button
                  ref={discoverBtnRef}
                  onClick={() => { if (discoverOpen) { leaveDiscover(); setPage("songs"); } else openDiscover(); }}
                  aria-label={t("Discover")}
                  aria-pressed={discoverOpen}
                  tabIndex={inPl ? -1 : 0}
                  aria-hidden={inPl}
                  style={{ width: inPl ? 0 : 36, height: 36, marginLeft: inPl ? 0 : 6, opacity: inPl ? 0 : 1, overflow: "hidden", borderRadius: 18, border: discoverOpen ? `1px solid ${CT.accent}` : `1px solid ${CT.border}`, background: discoverOpen ? CT.accent : CT.surface, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0, flexShrink: 0, transition: `width ${fold}, margin ${fold}, opacity ${fold}` }}
                >
                  {DiscoverIcon(discoverOpen ? CT.playBtnFg : CT.text)}
                </button>
              )}
              </div>
            );
          })()}

          <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
            <button data-tour="settings" onClick={() => setSettingsOpen(true)} style={{ background: "transparent", border: "none", color: CT.muted, cursor: "pointer", padding: 8, display: "flex", alignItems: "center", borderRadius: 8 }}>
              <IC.Settings />
            </button>
          </div>
          </div>

          {/* Search + count/filter. Shown on the Songs page only, but ALWAYS
              MOUNTED, which is load-bearing rather than cosmetic: this block is
              about 96px tall, so gating it on the page made the card's measured
              height depend on which tab was showing, and the two lists took
              their top inset from that measurement. Switching tabs therefore
              repadded the list you were not looking at, and its content jumped
              by that 96px when you came back. Kept mounted, the card's natural
              height is one number on both tabs and `extraH` is what the
              Playlists card is shorter by. See the inset derivation above.
              It is simply clipped away by the card's shorter height here, so
              nothing about the Playlists card looks different. */}
          <div
            ref={headerExtraRef}
            aria-hidden={page !== "songs"}
            style={{
              paddingTop: 6,
              opacity: page === "songs" ? 1 : 0,
              pointerEvents: page === "songs" && !selecting ? "auto" : "none",
              transition: "opacity 0.2s ease",
            }}
          >
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                {/* minWidth 0: without it the box could not get narrower than the
                    input's own width, and with large text on a small phone it
                    ran out of the card. */}
                <div data-tour="search" style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", background: CT.surface, borderRadius: 10, padding: "0 12px", height: 40, gap: 8, border: `1px solid ${CT.border}` }}>
                  {IC.Search(CT.muted)}
                  {discoverFace ? (
                    <form onSubmit={e => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur?.(); setDqSignal(n => n + 1); }} style={{ flex: 1, minWidth: 0, display: "flex" }}>
                      <input value={dq} onChange={e => setDq(e.target.value)} enterKeyHint="search" placeholder={t("Search free music")} style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: CT.text, fontSize: 15, minWidth: 0 }} />
                    </form>
                  ) : (
                  <input ref={searchInputRef} tabIndex={page === "songs" ? undefined : -1} value={search} onChange={e => setSearch(e.target.value)} placeholder={t("Search songs or artists…")} style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: CT.text, fontSize: 15, minWidth: 0 }} />
                  )}
                  {(discoverFace ? dq.length > 0 : search.length > 0) && (
                    <button
                      onClick={() => { if (discoverFace) { setDq(""); setDqSignal(n => n + 1); } else setSearch(""); hapticImpact("light"); }}
                      aria-label={t("Clear search")}
                      tabIndex={page === "songs" ? undefined : -1}
                      style={{ background: "transparent", border: "none", cursor: "pointer", padding: 2, display: "flex", flexShrink: 0, color: CT.muted }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="10" fill={CT.dim} stroke="none"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
                    </button>
                  )}
                </div>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, flex: discoverFace ? 1 : undefined }}>
                  <span style={{ fontSize: 12, color: CT.muted, flexShrink: discoverFace ? 1 : 0, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{discoverFace ? t("Free music from Audius and the Internet Archive") : tn(displayList.length, "{n} song", "{n} songs")}</span>
                  {!discoverFace && newSince > 0 && (() => {
                    const n = songs.filter(x => x.dateAdded > newSince).length;
                    return n > 0 && (
                      <button onClick={() => { setFilter("newest"); setNewSince(0); }}
                        style={{ background: CT.accent, color: CT.playBtnFg, border: "none", borderRadius: 20, padding: "3px 9px", fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", flexShrink: 0 }}>
                        {tn(n, "{n} new", "{n} new")}
                      </button>
                    );
                  })()}
                  {/* An active artist filter has to be visible and undoable from
                      here. Buried in the sort menu it reads as "my songs are
                      missing" rather than "you filtered them out". */}
                  {activeArtist && !discoverFace && (
                    <button
                      onClick={() => setArtistFilter(null)}
                      aria-label={t("Show all artists, currently showing {artist}", { artist: activeArtist })}
                      style={{ display: "inline-flex", alignItems: "center", gap: 5, minWidth: 0, maxWidth: 200, background: CT.violet + "22", color: CT.violet, border: "none", borderRadius: 20, padding: "3px 9px", fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}
                    >
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{activeArtist}</span>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" style={{ flexShrink: 0 }}><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                    </button>
                  )}
                </div>
                {/* Just the button. The menu itself is rendered OUTSIDE this
                    card (see "Sort menu" further down): the card clips its
                    overflow so it can animate its height, which silently cut
                    the dropdown off and made the sort options unusable. */}
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                {/* How the list is laid out: each tap the next of the four.
                    Free for everyone. */}
                {!discoverFace && (
                  <button onClick={() => {
                      setFilterOpen(false);
                      hapticImpact("light");
                      layoutAnchorRef.current = takeLayoutAnchor();
                      setSongsLayout(LIST_LAYOUTS[(LIST_LAYOUTS.indexOf(layoutNow) + 1) % LIST_LAYOUTS.length]);
                    }}
                    tabIndex={page === "songs" ? undefined : -1}
                    aria-label={`${t("Layout")}: ${layoutName(layoutNow)}`}
                    style={{ position: "relative", width: 38, height: 30, flexShrink: 0, display: "grid", placeItems: "center", padding: 0, borderRadius: 16, border: `1px solid ${CT.border}`, background: CT.surface, color: CT.chipColor, cursor: "pointer", fontFamily: "inherit" }}>
                    <LayoutIcon kind={layoutNow} />
                  </button>
                )}
                <button onClick={() => setFilterOpen(v => !v)} tabIndex={page === "songs" && !discoverFace ? undefined : -1} style={{ visibility: discoverFace ? "hidden" : "visible", maxWidth: discoverFace ? 0 : "none", overflow: "hidden", whiteSpace: "nowrap", flexShrink: 0, display: "flex", alignItems: "center", gap: 5, padding: discoverFace ? "5px 0" : "5px 11px 5px 13px", borderRadius: 16, border: `1px solid ${isFavFilter ? CT.accent : CT.border}`, background: CT.surface, color: isFavFilter ? CT.accent : CT.chipColor, cursor: "pointer", fontSize: 13, fontWeight: "600", fontFamily: "inherit" }}>
                  <span>{filterText}</span>
                  <span style={{ display: "flex", transform: filterOpen ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}><IC.Chevron /></span>
                </button>
                </div>
              </div>
          </div>
          </div>

          {/* Collapsed state: the round logo, cross-fading with the header it
              shrank into. Always mounted so both ends of the fold animate.
              The button fills all 54px rather than being a 30px mark with dead
              space around it: it answers a tap, a hold and a drag, and none of
              those want a thumb-sized target the size of the icon. */}
          <div
            data-card-mini=""
            style={{
              position: "absolute", inset: 0,
              opacity: chromeCollapsed ? 1 : 0,
              pointerEvents: chromeCollapsed ? "auto" : "none",
              transition: chromeAnimate ? "opacity 0.15s ease" : "none",
            }}
          >
            <button
              onClick={onLogoClick}
              onTouchStart={onLogoPressStart} onTouchEnd={onLogoPressEnd} onTouchCancel={onLogoPressEnd}
              onMouseDown={onLogoPressStart} onMouseUp={onLogoPressEnd} onMouseLeave={onLogoPressEnd}
              aria-label={t("Show search and player")}
              style={{
                // Pinned left rather than centred: while the card is still wide,
                // "centre" is far from where the header's own logo sits, so the
                // mark would visibly sweep inward as the card shrinks. Held here
                // it simply stays put and the card closes around it.
                width: "100%", height: "100%", display: "flex", alignItems: "center",
                justifyContent: "flex-start", paddingLeft: 11,
                background: "transparent", border: "none", cursor: "pointer",
                color: CT.text,
              }}
            >
              <span data-hat-mini="" style={{ position: "relative", display: "block" }}>
                <Logo size={30} color={CT.text} />
              </span>
            </button>
          </div>
        </div>

        {/* ── Collapse hint ────────────────────────────────────────────────
            The first few times the chrome folds itself away, say so. Without
            this the header and player just disappear on a scroll and nothing
            suggests the little round logo is the way back. Shown three times
            total (counted in Preferences), then never again. */}
        {showMusicHint && HAS_DISCOVER && page === "songs" && !chromeCollapsed && !discoverOpen && !discoverDragging && <HintBalloon target={discoverBtnRef} onDone={musicHintDone} T={TH} />}

        {chromeCollapsed && collapseHint && (
          <div
            className="mp-hint"
            data-over-ad=""
            onClick={() => { setCollapseHint(false); toggleChrome(); }}
            style={{
              // Beside the button, wherever the button is. Pinned to the top left
              // it pointed at nothing once the button had been moved.
              position: "absolute", top: hintTop, left: hintLeft, zIndex: 61,
              transition: move("top", "left"),
              display: "flex", alignItems: "center", gap: 7, cursor: "pointer",
              background: TH.sheetBg, border: `1px solid ${TH.border}`, borderRadius: 18,
              padding: "6px 13px 6px 10px", boxShadow: "0 8px 24px rgba(0,0,0,0.45)",
              fontSize: 12.5, color: TH.textSub, whiteSpace: "nowrap",
            }}
          >
            <span style={{ display: "flex", transform: "rotate(180deg)", color: TH.muted }}><IC.ChevronR /></span>
            {t("Tap the logo to bring these back")}
          </div>
        )}

        {/* ── Update notice ────────────────────────────────────────────────
            Someone on an older build has no other way to find out that a fix
            shipped: the app is offline by design and the website is the only
            channel. Sits under the header rather than at the bottom, where it
            would land on top of the shuffle button and the mini-player, and
            dismisses per version so saying "Later" once means later for good. */}
        {updateInfo && (
          <div style={{
            position: "absolute", top: cardBottom, left: 12, right: 12, zIndex: 120,
            transition: move("top"),
            background: TH.sheetBg, border: `1px solid ${TH.border}`, borderRadius: 16,
            boxShadow: "0 12px 40px rgba(0,0,0,0.5)", padding: "14px 16px 12px",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
              <span style={{ display: "flex", color: TH.text }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 19V5" /><polyline points="5 12 12 5 19 12" />
                </svg>
              </span>
              <span style={{ fontSize: 15, fontWeight: 700, color: TH.text }}>
                {updateInfo.play ? t("A new version of MPTree is ready") : t("MPTree {v} is out", { v: updateInfo.version })}
              </span>
            </div>
            {updateInfo.notes && updateInfo.notes.length > 0 && (
              <ul style={{ margin: "8px 0 0", padding: "0 0 0 18px", color: TH.textSub, fontSize: 13, lineHeight: 1.55 }}>
                {updateInfo.notes.slice(0, 2).map((n, i) => <li key={i}>{n}</li>)}
              </ul>
            )}
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button
                onClick={() => { const v = updateInfo.version; setUpdateInfo(null); dismissUpdate(v); }}
                style={{ flex: 1, padding: 11, background: TH.dim, color: TH.text, border: "none", borderRadius: 11, fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}
              >
                {t("Later")}
              </button>
              <button
                onClick={() => {
                  const info = updateInfo;
                  setUpdateInfo(null);
                  dismissUpdate(info.version);
                  if (info.play) System.startPlayUpdate().catch(() => {});
                  else Browser.open({ url: info.url }).catch(() => {});
                }}
                style={{ flex: 1, padding: 11, background: TH.accent, color: TH.playBtnFg, border: "none", borderRadius: 11, fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}
              >
                {t("Get it")}
              </button>
            </div>
          </div>
        )}

        {/* ── Sort menu ────────────────────────────────────────────────────
            A sibling of the header card, not a child of it. The card sets
            overflow:hidden so its fold animation has something to clip, and
            an absolutely-positioned dropdown inside it was clipped along with
            everything else — the menu opened and was simply invisible. Anchored
            here to `cardBottom`, which already tracks the card's bottom edge. */}
        {filterOpen && page === "songs" && !discoverOpen && !chromeCollapsed && !selecting && (
          <>
            <div style={{ position: "fixed", inset: 0, zIndex: 199 }} onClick={() => setFilterOpen(false)} />
            {/* The same look and way in as the Playlists tab's menu (Caelan, 17 Dec). */}
            <div role="menu" style={{ ...menuCard(TH, "top right"), position: "absolute", right: 18, top: cardBottom - 8, minWidth: 210, maxWidth: 280, maxHeight: "60vh", overflowY: "auto", zIndex: 200 }}>
              <style>{MENU_KEYFRAMES}</style>
              {FILTER_OPTIONS.map((opt: { id: FilterId; label: string }) => (
                <button key={opt.id} role="menuitemradio" aria-checked={filter === opt.id} onClick={() => { setFilter(opt.id); setFilterOpen(false); }} style={menuRow(TH, filter === opt.id)}>
                  <span style={{ flex: 1 }}>{t(opt.label)}</span>{filter === opt.id && <MenuTick />}
                </button>
              ))}

              {/* ── Artists ───────────────────────────────────────────────
                  Ordering and narrowing are different questions, so an artist
                  can be picked alongside any sort above rather than replacing
                  it. The list is whatever artists the library actually has,
                  including ones typed in by hand, so it grows on its own. */}
              {artistList.length > 0 && (
                <>
                  <div style={{ padding: "14px 14px 6px", fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", color: TH.muted, fontWeight: 700 }}>
                    {t("Artists")}
                  </div>
                  {activeArtist && (
                    <button onClick={() => { setArtistFilter(null); setFilterOpen(false); }} style={{ ...menuRow(TH, false), gap: 7, color: TH.violet, fontSize: 14 }}>
                      <IC.Close />All artists
                    </button>
                  )}
                  {artistList.map(a => (
                    <button key={a.name} role="menuitemradio" aria-checked={a.name === activeArtist} onClick={() => { setArtistFilter(a.name === activeArtist ? null : a.name); setFilterOpen(false); }} style={{ ...menuRow(TH, a.name === activeArtist), fontSize: 14 }}>
                      <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{a.name}</span>
                      {a.name === activeArtist
                        ? <MenuTick />
                        : <span style={{ fontSize: 11, color: TH.muted, flexShrink: 0 }}>{a.count}</span>}
                    </button>
                  ))}
                </>
              )}
            </div>
          </>
        )}

        {/* ── Header options, from holding the logo ───────────────────────── */}
        {chromeMenuOpen && (
          <>
            <div style={{ position: "fixed", inset: 0, zIndex: 199 }} onClick={() => setChromeMenuOpen(false)} />
            <div
              style={{
                position: "absolute", top: logoMenuTop, left: logoMenuLeft, zIndex: 200,
                transition: move("top", "left"),
                background: TH.sheetBg, border: `1px solid ${TH.border}`, borderRadius: 16,
                boxShadow: "0 12px 40px rgba(0,0,0,0.45)", padding: "6px 6px 10px", width: 268,
              }}
            >
              <button
                onClick={() => { hapticImpact("light"); setAutoCollapseEnabled(!autoCollapse); }}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12,
                  width: "100%", background: "transparent", border: "none", cursor: "pointer",
                  padding: "12px 12px 10px", color: TH.text, fontFamily: "inherit", fontSize: 15, textAlign: "left",
                }}
              >
                <span>{t("Auto-collapse")}</span>
                <Switch on={autoCollapse} T={TH} />
              </button>
              <div style={{ padding: "0 12px", fontSize: 12, color: TH.muted, lineHeight: 1.5 }}>
                {autoCollapse
                  ? t("The header folds away as you scroll down and comes back as you scroll up.")
                  : t("They only fold when you tap the logo.")}
              </div>

              {/* Only once the button has been moved. The X you drop it on is
                  the other way back, and that one you have to find. */}
            </div>
          </>
        )}

        {/* ═══ SWIPEABLE PAGE AREA ═════════════════════════════════════════ */}
        <div ref={pageAreaRef} style={{ position: "relative", flex: 1, overflow: "hidden" }}>

          {/* ── SONGS PAGE ──────────────────────────────────────────────── */}
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", pointerEvents: page === "playlists" && !pageDragging ? "none" : "auto" }}>

            {/* ═══ SONG LIST ═══════════════════════════════════════════════ */}
            <main
              ref={scrollRef}
              style={{
                flex: 1, overflowY: "auto", WebkitOverflowScrolling: "touch", touchAction: "pan-y",
                paddingTop: songsInset, paddingBottom: bottomH + 64 + 12,
                // Both are transitioned now. The top used to be driven a frame at
                // a time by a ResizeObserver on the animating card, so it followed
                // the card rather than moving with it. React writes this padding
                // and the card's height in the same commit, so they share a
                // transition start time and stay locked together.
                // Scrolled down, the top is not animated: it changes at once and
                // the scroll position makes up for it, so the rows stay put.
                // Under Discover nobody sees it: no animation to lay out per frame.
                transition: discoverOpen ? "none" : listScrolled && listDeep ? move("padding-bottom") : move("padding-top", "padding-bottom"),
                overflowAnchor: "none",
              }}
              data-tour="songs"
              onTouchStart={onTS} onTouchMove={onTM} onTouchEnd={onTE} onTouchCancel={onTE}
              onScroll={() => {
                const top = scrollRef.current?.scrollTop ?? 0;
                if ((top > 0) !== listScrolled) setListScrolled(top > 0);
                // Only two things are drawn from the scroll position: which rows
                // the virtual window holds, which changes once per row, and
                // whether the scroll-to-top button shows. Storing every pixel
                // re-rendered all of this component on every scroll event, some
                // sixty times a second through a fling, to draw the same thing.
                const base = pullOffset + songsInset;
                const rowOf = (v: number) => Math.floor(Math.max(0, v - base) / LINE_H);
                if (rowOf(top) !== rowOf(listScrollTop) || (top > songsInset) !== (listScrollTop > songsInset)) {
                  setListScrollTop(top);
                }
                handleChromeScroll(top, lastScrollTopRef, "songs");
              }}
            >
              <div style={{ height: refreshing ? 46 : `${pullDist}px`, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", transition: refreshing ? "height 0.2s ease" : "none" }}>
                {(pullDist > 10 || refreshing) && <span className={refreshing ? "pulse" : ""} style={{ color: TH.muted, fontSize: 12, fontWeight: "700", letterSpacing: "0.1em", textTransform: "uppercase" }}>{refreshing ? t("Refreshing…") : pullDist > 55 ? t("Release to refresh") : t("Pull to refresh")}</span>}
              </div>

              {showListenCard && (
                <ListenCard T={TH} onHeight={setListenCardH} onClose={closeListenCard}
                  onPro={() => { closeListenCard(); setProOpen(true, "listen"); }} />
              )}


              {showCleanupCard && (
                <CleanupCard T={TH} twice={cleanupTwice} notSongs={cleanupSuspects.length} onHeight={setCleanupCardH}
                  onClose={() => closeCleanupCard(cleanupFound)}
                  onOpen={() => { closeCleanupCard(cleanupFound); (pro ? setCleanupOpen : setProOpen)(true); }} />
              )}

              {showMusicHint && !HAS_DISCOVER && <MusicHint onDone={musicHintDone} onHow={() => setMusicHowOpen(true)} onHeight={setMusicHintH} T={TH} />}

              {displayList.length === 0 && search.trim() ? (
                // Searched and nothing matched: say so, and offer the free
                // music search with the same words.
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "80px 20px", color: TH.muted, textAlign: "center" }}>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
                  <div style={{ marginTop: 12, color: TH.text, fontWeight: 600, wordBreak: "break-word" }}>{t("No results for \"{q}\"", { q: search.trim() })}</div>
                  {HAS_DISCOVER && (
                    <button
                      onClick={() => { hapticImpact("light"); openDiscover(); setDq(search.trim()); setDqSignal(n => n + 1); }}
                      style={{ marginTop: 18, background: TH.accent, color: TH.playBtnFg, border: "none", borderRadius: 20, padding: "9px 18px", fontSize: 14, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}
                    >
                      {t("Search free music")}
                    </button>
                  )}
                </div>
              ) : displayList.length === 0 ? (
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "80px 20px", color: TH.muted }}>
                  <IC.Heart filled={false} size={28} />
                  <div style={{ marginTop: 12 }}>{t("No songs found")}</div>
                  <div style={{ fontSize: 13, marginTop: 6, opacity: 0.6 }}>{isFavFilter ? t("Like songs by double-tapping them") : t("Pull down to refresh")}</div>
                </div>
              ) : (
                <>
                  {virtTopPad > 0 && <div style={{ height: virtTopPad }} aria-hidden="true" />}
                  {cols > 1 ? gridLines(visibleSongs) : visibleSongs.map((song) => {
                    // Not marked here when it plays from a playlist: it plays there.
                    const isActive   = currentSong?.id === song.id && !playSource;
                    const liked      = isLiked(song);
                    const isSelected = selected.has(song.id);
                    const m          = getMeta(song);
                    const name       = dispName(song);
                    const artist     = dispArtist(song);
                    return (
                      <div key={song.id} ref={el => { if (el) songRowRefs.current.set(song.id, el); else songRowRefs.current.delete(song.id); }}>
                        {(
                          <div
                            data-song-row=""
                            onTouchStart={e => onPressStart(song.id, e.touches[0].clientX, e.touches[0].clientY)}
                            onTouchMove={e => onPressMove(e.touches[0].clientX, e.touches[0].clientY)}
                            onTouchEnd={onTouchPressEnd} onTouchCancel={onTouchPressEnd}
                            onMouseDown={e => onPressStart(song.id, e.clientX, e.clientY, true)}
                            onMouseMove={e => onPressMove(e.clientX, e.clientY)}
                            onMouseUp={onPressEnd} onMouseLeave={onPressEnd}
                            onClick={() => handleTap(song)}
                            style={{
                              display: "flex", alignItems: "center", padding: "0 8px", margin: "0 8px", gap: 10, cursor: "pointer",
                              height: LINE_H, boxSizing: "border-box",
                              // The playing row is a rounded tile with moving
                              // bars on its art. The accent bar that ran down
                              // its left edge is gone: the tile says it alone.
                              borderRadius: 14,
                              background: isSelected ? TH.violet + "18" : isActive ? TH.card : "transparent",
                              boxShadow: isSelected ? `inset 0 0 0 1.5px ${TH.violet}55` : isActive ? `inset 0 0 0 1px ${TH.border}` : "none",
                              transition: "background 0.15s, box-shadow 0.15s",
                            }}>
                            {layoutNow !== "compact" && <AlbumArt title={name} size={ART} active={isActive && !selectMode} playing={isActive && isPlaying && !selectMode} customPhoto={m.customPhoto} songPath={song.uri} albumId={song.albumId} T={TH} />}
                            {layoutNow === "compact" ? (
                              <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "baseline", gap: 8, paddingLeft: 4 }}>
                                <span style={{ fontSize: ROW_TITLE, fontWeight: isActive ? "700" : "600", color: isActive ? TH.accent : TH.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0, flexShrink: 1 }}>{name}</span>
                                <span style={{ flex: 1, minWidth: 0, fontSize: ROW_SUB, color: TH.textSub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{artist}</span>
                                {rowLength(song) > 0 && <span style={{ fontSize: ROW_SUB, color: TH.muted, flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>{fmt(rowLength(song))}</span>}
                              </div>
                            ) : <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "center" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                                <div style={{ fontSize: ROW_TITLE, fontWeight: isActive ? "700" : "600", color: isActive ? TH.accent : TH.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{name}</div>
                                {song.isCut && <span style={{ fontSize: 10, background: TH.dim, color: TH.textSub, borderRadius: 4, padding: "1px 5px", fontWeight: "700", flexShrink: 0 }}>{t("CUT")}</span>}
                              </div>
                              <div style={{ display: "flex", alignItems: "center", marginTop: 2, gap: 6 }}>
                                {/* Track number — hidden for now (kept for future use):
                                <span style={{ fontSize: 12, fontWeight: "600", color: isActive ? TH.accent : TH.muted, flexShrink: 0 }}>{idx + 1}</span>
                                */}
                                {/* The length under the name, the artist where the length was. */}
                                {rowLength(song) > 0 && <span style={{ fontSize: ROW_SUB, color: TH.muted, flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>{fmt(rowLength(song))}</span>}
                                <span style={{ flex: 1, minWidth: 0, textAlign: "right", fontSize: ROW_SUB, color: TH.textSub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{artist}</span>
                              </div>
                            </div>}
                            {!selectMode && liked && (
                              <button onClick={e => { e.stopPropagation(); hapticImpact("light"); setMeta(prev => ({ ...prev, [song.id]: { ...(prev[song.id] || {}), liked: false } })); showToast(t("Removed from favorites")); }} style={{ background: "transparent", border: "none", cursor: "pointer", padding: 6, display: "flex", flexShrink: 0, color: TH.accent }}>
                                <IC.Heart filled={true} size={16} />
                              </button>
                            )}
                            {!selectMode && (
                              <button
                                onClick={e => { e.stopPropagation(); setMenuSong(song); }}
                                onTouchStart={e => e.stopPropagation()}
                                onMouseDown={e => e.stopPropagation()}
                                aria-label={t("More options for {name}", { name })}
                                style={{ background: "transparent", border: "none", cursor: "pointer", padding: "6px 2px 6px 6px", display: "flex", flexShrink: 0, color: TH.muted }}
                              >
                                <IC.Dots />
                              </button>
                            )}
                            {/* The tick sits where ⋮ was, so entering select
                                mode does not shove every row's art sideways. */}
                            {selectMode && <span style={{ display: "flex", padding: "0 4px 0 6px" }}><SelectCheck on={isSelected} T={TH} /></span>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {virtBottomPad > 0 && <div style={{ height: virtBottomPad }} aria-hidden="true" />}
                </>
              )}
              {signedIn && sync.songs.absent.length > 0 && !search && !isFavFilter && !activeArtist && (
                <div style={{ padding: "18px 0 8px" }}>
                  <div style={{ padding: "0 19px 8px", display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10 }}>
                    <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase", color: TH.muted }}>
                      {t("Coming from your other devices")}
                    </span>
                    <span style={{ fontSize: 12, color: TH.muted }}>{sync.songs.absent.length}</span>
                  </div>
                  <div style={{ padding: "0 19px 10px", fontSize: 12.5, color: TH.muted, lineHeight: 1.45 }}>
                    {sync.problem === "offline" ? t("Paused: no internet.")
                      : sync.problem === "drive" ? t("Paused: Google Drive can't be reached.")
                      : sync.problem === "full" ? t("Paused: your Google storage is full.")
                      : sync.problem === "signin" ? t("Paused: sign in again under Account & sync.")
                      : sync.songs.note === "phone-full"
                      ? t("Not enough room. Free up {size} to get them all.", { size: fmtBytes(Math.max(0, (sync.songs.needBytes ?? 0) - Math.max(0, (sync.songs.freeBytes ?? 0) - ROOM_MARGIN))) })
                      : sync.songs.note === "wifi" ? t("They come in when you're on wifi.")
                      : sync.songs.note === "mobile-limit" ? t("Today's mobile data is used. They come in on wifi, or tomorrow.")
                      : sync.songs.waitingOn.length ? t("Still on {phones}. Open MPTree there to send them.", { phones: sync.songs.waitingOn.join(", ") })
                      : t("On their way. Keep MPTree open until they're here.")}
                  </div>
                  {sync.songs.absent.slice(0, 200).map(a => (
                    <div key={a.fp} style={{ display: "flex", alignItems: "center", gap: 10, height: ROW_H, padding: "0 16px 0 19px", boxSizing: "border-box", opacity: 0.42 }}>
                      <div style={{ width: ART, height: ART, borderRadius: 8, background: TH.dim, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", color: TH.muted }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="8 17 12 21 16 17"/><line x1="12" y1="12" x2="12" y2="21"/><path d="M20.88 18.09A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.29"/></svg>
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 15, fontWeight: 600, color: TH.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{a.title}</div>
                        <div style={{ fontSize: 13, color: TH.textSub, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{a.artist}</div>
                      </div>
                    </div>
                  ))}
                  {sync.songs.absent.length > 200 && (
                    <div style={{ padding: "8px 19px", fontSize: 12.5, color: TH.muted }}>{t("and {n} more", { n: sync.songs.absent.length - 200 })}</div>
                  )}
                </div>
              )}
            </main>

            {/* ═══ SCROLL TO TOP (floating circle above the mini player) ═══ */}
            {/* Always mounted; visibility toggled via CSS classes so it fades
                and slides in/out smoothly instead of popping. Centered above
                the player with a fixed gap; when nothing is playing it sits
                near the bottom edge instead. */}
            <div
              className={page === "songs" && !discoverOpen && !discoverDragging && !selectMode && displayList.length > 0 && listScrollTop > songsInset ? "stt stt-show" : "stt stt-hide"}
              style={{
                position: "absolute", left: "50%", bottom: bottomH + 10, zIndex: 90,
                // The .stt class animates the show/hide; `bottom` is added here
                // so the button rides the mini-player down as it folds away.
                transition: discoverFlip ? "none" : chromeAnimate
                  ? `opacity 0.25s ease, transform 0.25s ease, bottom ${CHROME_MOTION}`
                  : "opacity 0.25s ease, transform 0.25s ease",
              }}
            >
              <button
                onClick={() => {
                  // Jumping to the top should simply arrive with the chrome
                  // already there — folding it back open over a third of a
                  // second while the list races past reads as a glitch.
                  //
                  // With automatic collapsing off, though, the fold is the
                  // user's to set: it only scrolls then, exactly as
                  // handleChromeScroll only scrolls.
                  const auto = autoCollapseRef.current;
                  if (auto) {
                    setChromeAnimate(false);
                    setChromeOpen(true);
                  }
                  scrollAndHold(() => {
                    beginProgrammaticScroll();
                    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
                  });
                  if (auto) window.setTimeout(() => setChromeAnimate(true), 600);
                }}
                aria-label={t("Scroll to top")}
                style={{ width: 46, height: 46, borderRadius: "50%", background: TH.surface, border: `1px solid ${TH.border}`, color: TH.text, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 6px 20px rgba(0,0,0,0.4)" }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="18 15 12 9 6 15"/></svg>
              </button>
            </div>

            {/* ═══ SHUFFLE FAB ═════════════════════════════════════════════ */}
            {/* Songs page only. The songs page sits UNDER the playlists panel
                but the FAB's z-index used to lift it above, so it stayed
                visible over Playlists — hence the explicit page check plus a
                fade so it leaves smoothly during the swipe. */}
            {!selectMode && (
              <div
                className={page === "songs" && !discoverOpen && !discoverDragging ? "fabw fabw-show" : "fabw fabw-hide"}
                style={{
                  position: "absolute", right: 18, bottom: playerH + safeB + 10, zIndex: 90,
                  // As above: .fabw owns the page-swipe fade, `bottom` is added
                  // so the button tracks the folding player.
                  transition: discoverFlip ? "none" : chromeAnimate
                    ? `opacity 0.2s ease, transform 0.2s ease, bottom ${CHROME_MOTION}`
                    : "opacity 0.2s ease, transform 0.2s ease",
                }}>
                <button
                  data-tour="shuffle"
                  onTouchStart={onShufflePressStart} onTouchEnd={onShufflePressEnd} onTouchCancel={onShufflePressEnd}
                  onMouseDown={onShufflePressStart} onMouseUp={onShufflePressEnd}
                  onMouseLeave={() => { if (shufflePressTimer.current) clearTimeout(shufflePressTimer.current); }}
                  onClick={onShuffleClick}
                  style={{ width: 52, height: 52, borderRadius: "50%", background: modeBg, border: "none", color: !anyRepeat && playMode === "shuffle" && styleTint === LANTERN_GREEN ? "#04140b" : "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: modeShadow || "0 4px 18px rgba(0,0,0,0.3)", transition: "background 0.25s, box-shadow 0.25s" }}>
                  {anyRepeat ? <IC.Repeat /> : <IC.Shuffle />}
                </button>
              </div>
            )}
          </div>

          {/* ── PLAYLISTS PANEL ──────────────────────────────────────────── */}
          <div
            style={{
              position: "absolute", inset: 0,
              transform: panelTransform,
              transition: discoverFlip ? "none" : panelTransition,
              willChange: "transform",
              zIndex: 10,
              boxShadow: page === "playlists" || pageDragging ? "-8px 0 24px rgba(0,0,0,0.25)" : "none",
              background: TH.bg,
            }}
            onTouchStart={onPageTouchStart}
            onTouchMove={onPageTouchMove}
            onTouchEnd={onPageTouchEnd}
            onTouchCancel={onPageTouchEnd}
          >
            <PlaylistsView
              topInset={playlistsInset}
              onToast={showToast}
              rowH={ROW_H}
              rowTitle={ROW_TITLE}
              rowSub={ROW_SUB}
              bottomInset={bottomH + 12}
              resetToListSignal={page === "songs"}
              backSignal={playlistBackSignal}
              playlists={playlists}
              smartPlaylists={smartPlaylists}
              songs={songs}
              meta={meta}
              onPlaylistsChange={handlePlaylistsChange}
              onPlayPlaylist={handlePlayPlaylist}
              onPlaySong={(song, list, source) => { openChrome(); setPlayMode("off"); playContextRef.current = list; setPlaySource(source); playSong(song, list); }}
              playingFrom={playSource}
              currentSongId={currentSong?.id ?? null}
              isPlaying={isPlaying}
              onToggleLike={(song) => { hapticImpact("light"); setMeta(prev => { const cur = prev[song.id] || {}; const nowLiked = !cur.liked; showToast(nowLiked ? t("Liked") : t("Removed from favorites")); return { ...prev, [song.id]: { ...cur, liked: nowLiked } }; }); }}
              onPlayNext={handlePlayNext}
              onEditSong={(song) => { setEditFocusPhoto(false); setEditSong(song); }}
              onChangePhoto={(song) => { setEditFocusPhoto(true); setEditSong(song); }}
              onSetRingtone={(song) => setSongAsRingtone(song)}
              onEditLyrics={(song) => openLyricsSheet(song)}
              onLikeMany={likeMany}
              onShuffleMany={shuffleMany}
              onPlayManyNext={handlePlayManyNext}
              onShareMany={ids => { void shareSongs(ids); }}
              onSharePlaylist={(name, ids) => { void shareSongs(ids, name); }}
              onSelectingChange={setPlaylistSelecting}
              onSongsMoved={followPlaylistOrder}
              onAddManyToPlaylist={ids => { setMultiIds(ids); setMultiAddOpen(true); }}
              onBulkEditMany={ids => { setMultiIds(ids); setBulkEditOpen(true); }}
              onCutSong={(song) => openCutSheet(song)}
              onShareSong={(song) => shareSong(song)}
              onRemoveSong={(song) => setRemoveSong(song)}
              onBinMany={ids => setBinManyIds(ids)}
              isLiked={isLiked}
              isNext={isNextUp}
              isRingtone={isRingtone}
              onHaptic={() => hapticImpact("medium")}
              onHapticStep={() => hapticImpact("light")}
              onDetailChange={setPlaylistDetailOpen}
              onBodyScroll={top => handleChromeScroll(top, lastPlaylistScrollTopRef, "playlists")}
              onAutoScroll={beginProgrammaticScroll}
              onInsetJump={markInsetJump}
              onOpenName={onOpenPlaylistName}
              listSignal={playlistListSignal}
              animateInsets={chromeAnimate && !discoverOpen && !discoverFlip}
              mode={libMode}
              hiddenFolders={hiddenFolders}
              onHideFolders={hideFolders}
              onShowFolder={showFolder}
              onClose={() => setPage("songs")}
              T={TH}
            />
          </div>

          {/* ── DISCOVER ──────────────────────────────────────────────────
              Left of Songs, under the same header card. */}
          {HAS_DISCOVER && (
            <DiscoverView
              open={discoverOpen}
              warm={discoverDragging}
              panelRef={discoverPanelRef}
              topInset={discoverInset}
              bottomInset={bottomH}
              playerBottom={playerBottom}
              songsTabRef={songsTabRef}
              headerCardRef={headerCardRef}
              query={dq}
              searchSignal={dqSignal}
              libraryNames={libraryNames}
              binNames={binNames}
              onUnbin={discoverCalls.onUnbin}
              onPlaySaved={discoverCalls.onPlaySaved}
              T={discoverTH}
              backRef={discoverBackRef}
              onClose={discoverCalls.onClose}
              onPreview={discoverCalls.onPreview}
              onSaved={discoverCalls.onSaved}
              onActiveChange={setDiscoverActive}
              onBodyScroll={discoverCalls.onBodyScroll}
              onInsetJump={markInsetJump}
              animateInsets={chromeAnimate}
            />
          )}
        </div>

        {/* ═══ BOTTOM PLAYER ═══════════════════════════════════════════════ */}
        {side > 0 && (
          <SidePlayer
            width={side}
            colW={viewW()}
            onRight={sideRight}
            onSwap={() => { const next = !sideRight; setSideOnRight(next); setSideRight(next); }}
            song={!!currentSong}
            title={currentSong ? dispName(currentSong) : ""}
            artist={currentSong ? dispArtist(currentSong) : ""}
            photo={currentSong ? nowPlayingPhoto(currentSong) : undefined}
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={duration}
            shuffle={playMode === "shuffle"}
            onTogglePlay={togglePlay}
            onSkip={skip}
            onToggleShuffle={toggleShuffleFromPlayer}
            onSeek={ms => setCurrentTime(ms)}
            onSeekStart={() => setDragging(true)}
            onSeekEnd={async ms => { setDragging(false); await seekTo(ms); }}
            onOpen={() => { hapticImpact("light"); setNextUpOpen(o => !o); }}
            onSwipeUp={() => { if (currentSong) { hapticImpact("light"); setNextUpOpen(true); } }}
            onSwipeDown={() => setNextUpOpen(false)}
            T={TH}
          />
        )}
        {side > 0 && nextUpOpen && currentSong && (
          <NextUpPanel
            items={sideQueue}
            onPlay={id => { const s = queueRef.current.find(x => x.id === id); if (s) playFromQueue(s); }}
            onMove={moveInQueue}
            onClose={() => setNextUpOpen(false)}
            T={TH}
          />
        )}
        {currentSong && !selecting && !(discoverOpen && discoverActive) && !side && (() => {
          const tint = nowPlayingTint(currentSong);
          const miniPlayerBg = tint
            ? `linear-gradient(180deg, ${tint.replace("rgb(", "rgba(").replace(")", ", 0.22)")} 0%, ${TH.playerBg} 65%)`
            : TH.playerBg;
          return (
            <div
              ref={playerCardRef}
              data-kb-lift=""
              onTransitionEnd={e => { if (miniPhase === "in" && !playerExpanded && e.propertyName === "opacity" && e.target === e.currentTarget) setMiniMorph(null); }}
              style={{
                position: "fixed", bottom: playerBottom, left: 12, right: 12, background: miniPlayerBg,
                border: `1px solid ${TH.border}`, borderRadius: 22, padding: "32px 16px 20px",
                // Over the big player while it goes into it and comes back out.
                // (Not when it comes back on its own: then whatever opened is above it.)
                zIndex: (miniPhase && !miniJumpBack) || expandDrag !== null ? 450 : 100, boxShadow: "0 10px 36px rgba(0,0,0,0.5)", overflow: "hidden",
                // Kept mounted while collapsed and slid off the bottom instead,
                // so it glides back up with the header rather than popping in.
                // Pulled up by a finger, it fades as the big player grows out of it.
                // It is the top of the big player (Caelan, 21 Nov): it moves up
                // with the top of the card the big one grows out of, fading
                // slowly, and comes back down with it.
                transform: miniGone ? `translateY(calc(100% + ${8 + playerBottom}px))`
                  : miniPhase === "out" ? `translateY(${miniRise}px)`
                  : expandDrag ? `translateY(${Math.round(miniRise * expandDrag)}px)` : "translateY(0)",
                // A pull down on the open player (miniDrag), on top of that;
                // it goes back to nothing with the rest as the player closes.
                translate: miniPhase === "out" ? "0 var(--mp-drag, 0px)" : miniPhase === "in" ? "0 0" : undefined,
                opacity: miniGone ? 0 : miniPhase === "out" ? 0 : expandDrag ? Math.max(0, 1 - expandDrag * 1.5) : 1,
                pointerEvents: miniGone || miniPhase === "out" || miniPhase === "lift" ? "none" : "auto",
                // At the big player's speed both ways, the same curve, so it
                // stays on its top edge; the fade is even, so closing is
                // opening played back.
                // Opening, it is gone by three fifths of the way, as when it is
                // pulled up by a finger: fading over the whole way, its buttons
                // were still there over the big player's top when that had
                // arrived, and then went (Caelan, 27 Nov). Closing is that
                // backwards: it comes in over the last three fifths.
                transition: expandDrag !== null ? (expandSettling ? `transform ${TAB_MOTION}, opacity ${TAB_MS}ms linear, background 0.4s ease` : "background 0.4s ease")
                  : miniPhase === "lift" ? "background 0.4s ease"
                  : miniPhase === "out" ? `transform ${TAB_MOTION}, opacity ${Math.round(TAB_MS * 0.6)}ms linear, background 0.4s ease`
                  : miniJumpBack ? `opacity ${TAB_MS}ms linear, background 0.4s ease`
                  : miniPhase === "in" ? `transform ${TAB_MOTION}, translate ${TAB_MOTION}, opacity ${Math.round(TAB_MS * 0.6)}ms linear ${Math.round(TAB_MS * 0.4)}ms, background 0.4s ease`
                  : discoverFlip ? "none"
                  : chromeAnimate ? `${move("transform", "opacity")}, background 0.4s ease`
                  : "background 0.4s ease",
              }}
              onTouchStart={e => onPlayerSwipeStart(e.touches[0].clientX, e.touches[0].clientY)}
              onTouchMove={e => onPlayerSwipeMove(e.touches[0].clientX, e.touches[0].clientY)}
              onTouchEnd={e => onPlayerSwipeEnd(e.changedTouches[0].clientX, e.changedTouches[0].clientY)}
              onTouchCancel={onPlayerSwipeCancel}
            >
              {/* Swipe-up handle: the same horizontal pill as the expanded
                  player's sheet handle, with a gentle upward "swipe me" nudge
                  animation. Tapping it also expands. */}
              <div
                onClick={expandFromMini}
                aria-label={t("Expand player")}
                style={{ position: "absolute", top: 0, left: "50%", transform: "translateX(-50%)", width: 64, height: 20, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
              >
                <div className="swipe-hint" style={{ width: 36, height: 4, borderRadius: 2, background: TH.dim }} />
              </div>
              {/* No timeline here. Seeking is a deliberate act that wants room
                  and both hands' worth of precision, so the scrubber lives in
                  the expanded player only. Down here it crowded the card and
                  ate horizontal swipes meant for skipping tracks. */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <div
                  onClick={expandFromMini}
                  style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0, flex: 1, cursor: "pointer" }}>
                  <AlbumArt title={dispName(currentSong)} size={40} active playing={isPlaying} customPhoto={nowPlayingPhoto(currentSong)} T={TH} />
                  {/* Keyed on the song so every track change remounts this and
                      replays the slide-in; the inline transform handles the
                      live drag between those animations. */}
                  <div
                    key={currentSong.id}
                    className={titleDir === 1 ? "mp-title-r" : "mp-title-l"}
                    style={{
                      minWidth: 0,
                      transform: titleDragX ? `translateX(${titleDragX}px)` : undefined,
                      transition: titleDragX ? "none" : "transform 0.18s cubic-bezier(0.22, 1, 0.36, 1)",
                    }}
                  >
                    {/* A long name moves, as in the big player (Marquee). */}
                    <Marquee text={dispName(currentSong)} style={{ fontSize: 14, fontWeight: "700", color: TH.text, maxWidth: 160 }} />
                    <div style={{ fontSize: 12, color: TH.muted, marginTop: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 160 }}>{dispArtist(currentSong) || t("Unknown Artist")}</div>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 2, flexShrink: 0 }}>
                  <button onClick={e => { e.stopPropagation(); toggleShuffleFromPlayer(); }} style={{ background: "transparent", border: "none", color: playMode === "shuffle" ? TH.violet : TH.muted, cursor: "pointer", padding: 6, display: "flex", position: "relative" }}>
                    <IC.Shuffle />
                    {playMode === "shuffle" && <span style={{ position: "absolute", bottom: 3, left: "50%", transform: "translateX(-50%)", width: 4, height: 4, borderRadius: "50%", background: TH.violet }} />}
                  </button>
                  <button onClick={e => { e.stopPropagation(); skip(-1); }} style={{ background: "transparent", border: "none", color: TH.muted, cursor: "pointer", padding: 6, display: "flex" }}><IC.SkipB /></button>
                  <button onClick={e => { e.stopPropagation(); togglePlay(); }} style={{ background: TH.playBtnBg, border: "none", color: TH.playBtnFg, width: 42, height: 42, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                    {isPlaying ? <IC.Pause /> : <IC.Play />}
                  </button>
                  <button onClick={e => { e.stopPropagation(); skip(1); }} style={{ background: "transparent", border: "none", color: TH.muted, cursor: "pointer", padding: 6, display: "flex" }}><IC.SkipF /></button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* ═══ MULTI-SELECT BAR ════════════════════════════════════════════ */}
        {selectMode && (
          <MultiSelectBar
            count={selected.size} totalCount={displayList.length} allLiked={allSelectedLiked}
            onLikeAll={() => multiLikeWithMeta(true)} onUnlikeAll={() => multiLikeWithMeta(false)}
            onShuffleSelection={multiShuffleSelection}
            onPlayNext={() => { handlePlayManyNext([...selected]); exitSelectMode(); }}
            onShare={() => { void shareSongs([...selected]); }}
            onDelete={() => setRemoveMultiConfirm(true)}
            // One song picked by a long press: only Play leaves the picking,
            // the rest is done and you are still there (Caelan, 21 Nov). The
            // bin takes the song off the list, so that goes back too.
            single={onePicked ? {
                isLiked: isLiked(onePicked),
                isNext: isNextUp(onePicked),
                isRingtone: isRingtone(onePicked),
                onPlay: () => { exitSelectMode(); playTapped(onePicked); },
                onPlayNext: () => handlePlayNext(onePicked),
                onAddToPlaylist: () => { setMultiIds([onePicked.id]); setMultiAddOpen(true); },
                // Not multiLikeWithMeta: that one ends the picking.
                onToggleLike: () => {
                  hapticImpact("light");
                  const s = onePicked;
                  setMeta(prev => { const cur = prev[s.id] || {}; const nowLiked = !cur.liked; showToast(nowLiked ? t("Liked") : t("Removed from favorites")); return { ...prev, [s.id]: { ...cur, liked: nowLiked } }; });
                },
                onShare: () => { void shareSong(onePicked); },
                onEditLyrics: () => openLyricsSheet(onePicked),
                onCut: () => { void openCutSheet(onePicked); },
                onSetRingtone: () => { void setSongAsRingtone(onePicked); },
                onChangePhoto: () => { setEditFocusPhoto(true); setEditSong(onePicked); },
                onEdit: () => { setEditFocusPhoto(false); setEditSong(onePicked); },
                onBin: () => { exitSelectMode(); setRemoveSong(onePicked); },
            } : null}
            onBulkEdit={() => { setMultiIds([...selected]); setBulkEditOpen(true); }}
            onAddToPlaylist={() => { setMultiIds([...selected]); setMultiAddOpen(true); }}
            onSelectAll={() => setSelected(new Set(displayList.map(s => s.id)))} onClearAll={() => setSelected(new Set())}
            onClose={exitSelectMode} T={TH} />
        )}
        </>}

        {/* ═══ ON A TV ════════════════════════════════════════════════════ */}
        {/* The landscape screen for the remote: songs left, the player always
            open on the right (src/tv/TvView.tsx). It replaces the phone's
            header card, list and players above; the sheets below open over it. */}
        {isTv && (
          <TvView
            TH={TH} songs={displayList} allSongs={songs} libraryReady={libraryReady}
            search={search} setSearch={setSearch} filter={filter} setFilter={setFilter}
            playlists={playlists} meta={getMeta} dispName={dispName} dispArtist={dispArtist}
            current={currentSong} isPlaying={isPlaying} currentTime={currentTime} duration={duration}
            upNext={(() => { const at = currentSong ? queue.findIndex(x => x.id === currentSong.id) : -1; return at >= 0 ? queue.slice(at + 1, at + 4) : []; })()}
            playMode={playMode} repeatOne={repeatOn} repeatAll={repeatAll} nowPlayingPhoto={nowPlayingPhoto}
            onPlay={(song, list) => { setPlayMode("off"); playContextRef.current = list; setPlaySource(null); playSong(song, list); }}
            onToggle={togglePlay} onSkip={skip} onSeek={seekTo}
            onShuffleAll={() => {
              if (!displayList.length) return;
              const q = buildShuffleQ(displayList); setPlayMode("shuffle"); playContextRef.current = displayList; setPlaySource(null); playSong(q[0], q);
            }}
            onShuffleToggle={toggleShuffleFromPlayer} onRepeat={toggleRepeatFromPlayer}
            onAccount={() => setAccountOpen(true)} onSettings={() => setSettingsOpen(true)}
            setBack={setTvBack}
          />
        )}

        {lyricsSong && (
          <LyricsSheet
            lyrics={getMeta(lyricsSong).customLyrics}
            onSave={l => saveLyrics(lyricsSong, l)}
            onSearch={() => searchLyricsOnline(lyricsSong)}
            onClose={() => setLyricsSong(null)}
            backRef={lyricsBackRef}
            T={TH}
          />
        )}

        {/* Both portalled to <body>: in a playlist the selection bars are
            there (PlaylistsView portals them), and from in here these sheets
            opened underneath them, Apply hidden behind the bottom bar. */}
        {bulkEditOpen && createPortal(
          <BulkEditSheet
            songs={multiIds.map(id => songs.find(s => s.id === id)).filter((s): s is Song => !!s).map(s => ({ song: s, artist: dispArtist(s), photo: getMeta(s).customPhoto }))}
            hasOwn={multiIds.some(id => !!meta[id]?.customArtist || !!meta[id]?.customPhoto)}
            onSave={u => { applyBulkEdit(multiIds, u); setBulkEditOpen(false); exitSelectMode(); }}
            onClose={() => setBulkEditOpen(false)}
            T={TH}
          />,
          document.body
        )}

        {multiAddOpen && createPortal(
          <AddToPlaylistSheet
            ids={multiIds}
            playlists={playlists}
            songs={songs}
            photoOf={id => meta[id]?.customPhoto}
            onAdd={(id, ids) => { multiAddedRef.current = true; putInPlaylist(id, ids); }}
            onTake={takeFromPlaylist}
            onCreate={name => { multiAddedRef.current = true; handleCreatePlaylistWithSongs(name, multiIds); }}
            onClose={closeMultiAdd}
            T={TH}
          />,
          document.body
        )}

        {/* ═══ SHEETS ══════════════════════════════════════════════════════ */}
        {/* Above the open player (400) when it is there. */}
        {menuSong && (
          <div style={{ position: "relative", zIndex: playerExpanded ? 410 : 390 }}>
          <SongMenuSheet
            song={menuSong}
            startOnPlaylists={menuStartPlaylists}
            dispName={dispName(menuSong)}
            dispArtist={dispArtist(menuSong)}
            customPhoto={getMeta(menuSong).customPhoto}
            isLiked={isLiked(menuSong)}
            isNext={isNextUp(menuSong)}
            isRingtone={isRingtone(menuSong)}
            playlists={playlists}
            songs={songs}
            photoOf={id => meta[id]?.customPhoto}
            onPlay={() => { const s = menuSong; setMenuSong(null); if (playerExpanded) playFromQueue(s); else handleTap(s); }}
            onPlayNext={() => handlePlayNext(menuSong)}
            onAddToPlaylist={id => putInPlaylist(id, [menuSong.id])}
            onTakeFromPlaylist={id => takeFromPlaylist(id, [menuSong.id])}
            onCreatePlaylistWithSong={name => handleCreatePlaylistWithSong(name, menuSong)}
            // Open after everything but Play and the bin (Caelan, 21 Nov):
            // what it opens comes over it (SongMenuSheet), and back here.
            onEdit={() => { setEditFocusPhoto(false); setEditSong(menuSong); }}
            onChangePhoto={() => { setEditFocusPhoto(true); setEditSong(menuSong); }}
            onSetRingtone={() => { void setSongAsRingtone(menuSong); }}
            onEditLyrics={() => openLyricsSheet(menuSong)}
            onCut={() => { void openCutSheet(menuSong); }}
            onToggleLike={() => {
              hapticImpact("light");
              const s = menuSong;
              setMeta(prev => {
                const cur = prev[s.id] || {};
                const nowLiked = !cur.liked;
                showToast(nowLiked ? t("Liked") : t("Removed from favorites"));
                return { ...prev, [s.id]: { ...cur, liked: nowLiked } };
              });
            }}
            onShare={() => { void shareSong(menuSong); }}
            onRemove={() => { const s = menuSong; setMenuSong(null); setRemoveSong(s); }}
            onClose={() => setMenuSong(null)}
            T={TH}
          />
          </div>
        )}
        {editSong && <div style={{ position: "relative", zIndex: 460 }}><EditSheet key={editSong.id} song={editSong} name={dispName(editSong)} artist={dispArtist(editSong)} currentPhoto={getMeta(editSong).customPhoto} noCover={!!getMeta(editSong).noCover} photoFromFile={!!getMeta(editSong).photoFromFile} focusPhoto={editFocusPhoto} onSave={u => applyEdit(editSong, u)} onClose={() => { setEditSong(null); setEditFocusPhoto(false); }} T={TH} /></div>}
        {binManyIds && <ConfirmSheet title={t("Remove {n} songs", { n: binManyIds.length })} body={t("{n} songs will be moved to the bin. You can restore them from Settings.", { n: binManyIds.length })} confirmLabel={t("Move {n} to bin", { n: binManyIds.length })} onConfirm={() => { removeMany(binManyIds); setBinManyIds(null); }} onCancel={() => setBinManyIds(null)} T={TH} />}
        {removeMultiConfirm && <ConfirmSheet title={t("Remove {n} songs", { n: selected.size })} body={t("{n} songs will be moved to the bin. You can restore them from Settings.", { n: selected.size })} confirmLabel={t("Move {n} to bin", { n: selected.size })} onConfirm={multiRemove} onCancel={() => setRemoveMultiConfirm(false)} T={TH} />}
        {musicHowOpen && <MusicHowSheet onClose={() => setMusicHowOpen(false)} T={TH} />}
        {cutSong && <div style={{ position: "relative", zIndex: 455 }}><CutTrackSheet song={{ ...cutSong, title: dispName(cutSong) }} totalMs={cutDuration} art={<AlbumArt title="" size={44} customPhoto={getMeta(cutSong).customPhoto} songPath={cutSong.uri} albumId={cutSong.albumId} T={TH} />} onSave={(start, end, name, ring) => saveCutTrack(cutSong, start, end, name, ring)} onClose={() => setCutSong(null)} T={TH} /></div>}
        {settingsOpen && (
          <SettingsSheet
            tv={isTv}
            binCount={removedSongs.length}
            pro={pro}
            hidden={lookOpen && lookLoaded}
            onOpenPro={() => setProOpen(true, "settings")}
            onOpenLook={openLook}
            onOpenAccount={() => setAccountOpen(true)}
            onOpenCleanup={() => (pro ? setCleanupOpen : setProOpen)(true)}
            cleanupCount={cleanupFound}
            onViewBin={() => setBinOpen(true)}
            onOpenAudioEffects={openEQSheet}
            onBackup={openBackup}
            sleepUntil={sleepUntil}
            sleepEndOfTrack={sleepEndOfTrack}
            uiSize={uiSize} onSetUiSize={changeUiSize}
            lang={langPref} onSetLang={changeLang}
            updateNotices={__DISTRIBUTION__ === "demo" ? null : updateNotices}
            onSetUpdateNotices={changeUpdateNotices}
            mixOthers={mixOthers} onSetMix={changeMix}
            onFeedback={sendFeedback}
            onRate={__DISTRIBUTION__ === "play"
              ? () => openExternal("market://details?id=com.caelan.mptree", t("Could not open Google Play"))
              : undefined}
            onPrivacy={() => { Browser.open({ url: "https://mp-tree.net/privacy.html" }).catch(() => {}); }}
            onClose={() => setSettingsOpen(false)}
            backRef={settingsBackRef}
            T={TH} />
        )}

        <PageExit open={lookOpen || !!lookWarm} seen={lookOpen}>{(lookOpen || !!lookWarm) && (() => {
          // What the small player shows: the song that is on, or the first.
          const lookSong = currentSong ?? displayList[0];
          // The first songs, for the preview's list: the one on first.
          // The list as it is, in its own order; the song that is on lit, as
          // on the real page (Caelan, 11 Dec: the preview was not the page).
          const previewRow = (x: Song) => ({ title: dispName(x), artist: dispArtist(x), time: rowLength(x) > 0 ? fmt(rowLength(x)) : undefined,
            photo: getMeta(x).customPhoto, uri: x.uri, albumId: x.albumId, active: !!currentSong && x.id === currentSong.id });
          const previewRows = displayList.slice(0, 9).map(previewRow);
          const previewNow = lookSong ? previewRow(lookSong) : undefined;
          const sheet = (
          <div key="look">
          <LookScope.Provider value={{ preview: true, mode: lookOpen ? lookTheme : theme }}>
          <LookSheet
            theme={lookOpen ? lookTheme : theme} onSetTheme={setLookTheme} onApplyTheme={setTheme}
            rows={previewRows} nowRow={previewNow} songCount={displayList.length}
            // The real player, for the small screen next to the copy of the
            // list. Its buttons do nothing there; it is only looked at.
            // Handed the preview's colours by LookSheet, which works them out
            // from the look being tried.
            player={lookSong ? (previewTH: typeof TH) => (
              <PlayerExpandSheet
              rowSize={{ h: ROW_H, art: ART, title: ROW_TITLE, sub: ROW_SUB }}
                onNoCover={() => {}}
                song={lookSong}
                dispName={dispName(lookSong)}
                dispArtist={dispArtist(lookSong)}
                // No cover here, even when the song has one: with a cover the
                // record can be the cover itself, and the record is what is
                // being chosen.
                isPlaying={true}
                currentTime={currentTime}
                duration={duration}
                playMode={playMode}
                repeatOn={false}
                repeatAll={false}
                isLiked={isLiked(lookSong)}
                playbackSpeed={playbackSpeed}
                onPlaybackSpeedChange={() => {}}
                upNextQueue={queue}
                playNextQueue={playNextQueue}
                getDispName={dispName}
                getDispArtist={dispArtist}
                getCustomPhoto={s => getMeta(s).customPhoto}
                onTogglePlay={() => {}}
                onSkip={() => {}}
                onToggleShuffle={() => {}}
                onToggleRepeat={() => {}}
                onSeek={() => {}}
                onSeekStart={() => {}}
                onSeekEnd={() => {}}
                onToggleLike={() => {}}
                onRemove={() => {}}
                onShare={() => {}}
                lyrics={getMeta(lookSong).customLyrics}
                onSkipUpNext={() => {}}
                onQueueMove={() => {}}
                onPlayFromQueue={() => {}}
                onOpenSongMenu={() => {}}
                onClose={() => {}}
                dragProgress={null}
                dragSettling={false}
                skipEnter={true}
                T={previewTH}
              />
            ) : undefined}
            onNeedPro={() => setProOpen(true, "look")}
            onToast={showToast}
            onClose={closeLook}
            T={TH} />
          </LookScope.Provider>
          </div>
          );
          // Made ahead, hidden (lookWarm), laid out once out of sight, and
          // then kept hidden until the tap, which only shows it: the same
          // tree in the same place, open or not. Hidden twice over: a part
          // that says visible itself shows through visibility alone, never
          // through opacity 0, and it sits under the app (9 Dec).
          if (lookOpen || lookWarm === "lay" || !lookHeld.current) lookHeld.current = sheet;
          return (
            <div aria-hidden={lookOpen ? undefined : "true"} inert={!lookOpen}
              style={lookOpen ? { display: "contents" } : { position: "fixed", inset: 0, visibility: "hidden", pointerEvents: "none", zIndex: -1, opacity: 0, contain: "strict" }}>
              <Activity mode={lookOpen || lookWarm === "lay" ? "visible" : "hidden"}>{lookHeld.current}</Activity>
            </div>
          );
        })()}</PageExit>
        <PageExit open={cleanupOpen}>{cleanupOpen && (
          <CleanupSheet
            suspects={cleanupSuspects}
            twins={cleanupTwins.twins}
            sameName={cleanupTwins.sameName}
            meta={meta}
            songCount={songs.length}
            backRef={cleanupBackRef}
            onBin={(ids, folds) => {
              setCleanupOpen(false);
              // A copy's names, cover, likes and playlists go to the song that
              // stays first; then the copy goes to the bin like any other.
              if (folds.length) {
                const next = foldCopies(folds, { meta: metaRef.current, playlists: playlistsRef.current, songs: [] as Song[], removed: [] as Song[] });
                metaRef.current = next.meta; setMeta(next.meta); void saveMetaNow(next.meta);
                playlistsRef.current = next.playlists; setPlaylists(next.playlists); void savePlaylists(next.playlists);
              }
              removeMany(ids);
            }}
            onPlay={(song, list) => { setPlayMode("off"); playContextRef.current = list; setPlaySource(null); playSong(song, list); }}
            onTogglePlay={togglePlay}
            currentSongId={currentSong?.id ?? null}
            isPlaying={isPlaying}
            onClose={() => setCleanupOpen(false)}
            T={TH} />
        )}</PageExit>
        <PageExit open={accountOpen}>{accountOpen && (
          <AccountSheet
            pro={pro}
            onClose={() => setAccountOpen(false)}
            onToast={showToast}
            backRef={accountBackRef}
            T={TH} />
        )}</PageExit>
        <PageExit open={proOpen}>{proOpen && (
          <ProSheet
            onClose={() => setProOpen(false)}
            onToast={showToast}
            onOpenStore={() => openExternal("market://details?id=com.caelan.mptree", t("Could not open Google Play"))}
            onOpenAccount={() => { setProOpen(false); setAccountOpen(true); }}
            onOpenLook={() => { setProOpen(false); openLook(); }}
            from={proFrom}
            T={TH} />
        )}</PageExit>
        {showAdPrompt && adStage !== null && (
          <AdDayPrompt stage={adStage} onWatch={adWatch} onBought={() => { setProOffNote(false); showToast(t("Pro unlocked. Thank you!")); }} onToast={showToast} onNotNow={adNotNow} T={TH} />
        )}
        {/* The Christmas present being opened: what is in it flies through
            Settings into Personalise, and Christmas opens there. */}
        {unwrapping && (
          <PresentUnwrap T={TH} pro={pro} onOpened={markXmasOpened}
            idleRef={presentIdleRef}
            onLater={() => { setUnwrapping(false); setPresentLater(true); }}
            onSettings={() => setSettingsOpen(true)}
            onPersonalise={openLook}
            onDone={() => setUnwrapping(false)} />
        )}

        {welcome && (
          <WelcomeScreen
            lang={langPref} onPickLang={changeLang}
            music={musicAccess}
            onAllowMusic={() => { holdScanRef.current = false; setMusicAsked(true); runLibraryScanRef.current?.(); }}
            onOpenAppSettings={openAppSettings}
            updateNotices={__DISTRIBUTION__ === "demo" ? null : updateNotices}
            onSetUpdateNotices={changeUpdateNotices}
            onEnter={() => setWelcome("entering")}
            // No tour any more (Dec 2026): the library opens on Songs with the
            // header out, and the only pointer is the balloon at Discover,
            // where new people get their first songs.
            onEntered={() => { setWelcome(null); setPage("songs"); openChrome(); finishOnboarding(); }}
            backRef={welcomeBackRef}
            T={TH}
          />
        )}

        <PageExit open={binOpen}>{binOpen && (
          <BinView
            removedSongs={removedSongs}
            meta={meta}
            onRestore={doRestore}
            onDeleteForever={handleDeleteForever}
            onEmptyBin={handleEmptyBin}
            deleteNote={songs => {
              const w = deleteWarnings(songs);
              const lines: string[] = [];
              if (w.elsewhere) lines.push(tn(w.elsewhere, "It only goes from this device. Your other devices keep it, and you can get it back under Permanently deleted.", "They only go from this device. Your other devices keep {n} of them, and you can get those back under Permanently deleted."));
              if (w.lastCopy) lines.push(tn(w.lastCopy, "No other device has this song. After this it is gone everywhere.", "No other device has {n} of these. After this they are gone everywhere."));
              return lines.join("\n\n") || null;
            }}
            deleted={signedIn ? sync.deleted : undefined}
            deletedLoading={signedIn && !sync.deletedLoaded && !sync.problem}
            onRestoreDeleted={fps => { void restoreDeleted(fps); showToast(t("Coming back from your other devices")); }}
            onPlaySong={(song, list) => { setPlayMode("off"); playContextRef.current = list; setPlaySource(null); playSong(song, list); }}
            onTogglePlay={togglePlay}
            currentSongId={currentSong?.id ?? null}
            isPlaying={isPlaying}
            onClose={() => setBinOpen(false)}
            T={TH}
          />
        )}</PageExit>

        <PageExit open={!!backupStep}>{backupStep && (
          <BackupPage
            step={backupStep}
            onStep={setBackupStep}
            onClose={closeBackup}
            songs={songs}
            playlists={playlists}
            meta={meta}
            clouds={backupClouds}
            last={lastBackup}
            sizes={backupSizes}
            copies={backupCopies.length}
            onRemoveCopies={() => { void removeBackupCopies(); }}
            onOpenSettings={openAppSettings}
            onSave={(pick, app) => { void doBackup(pick, app); }}
            onGetApp={app => { BackupNative.getApp({ app }).catch(() => {}); }}
            onStop={() => { backupCancelRef.current = true; BackupNative.stopPack().catch(() => {}); }}
            onFrom={from => { void doPickBackup(from); }}
            onRestore={pick => { void doRestoreBackup(pick); }}
            T={TH}
          />
        )}</PageExit>

        {(playerExpanded || expandDrag !== null || playerWarm) && currentSong && (() => {
          // Not live: the copy made ahead, which must not move the mini player.
          const live = playerExpanded || expandDrag !== null;
          const sheet = (
            <PlayerExpandSheet
              rowSize={{ h: ROW_H, art: ART, title: ROW_TITLE, sub: ROW_SUB }}
              onNoCover={() => showToast(t("This song has no cover. Add one with Edit."))}
              onChangePhoto={() => { setEditFocusPhoto(true); setEditSong(currentSong); }}
              song={currentSong}
              dispName={dispName(currentSong)}
              dispArtist={dispArtist(currentSong)}
              customPhoto={nowPlayingPhoto(currentSong)}
              backdropPhoto={nowPlayingPhoto(currentSong)}
              isPlaying={isPlaying}
              currentTime={currentTime}
              duration={duration}
              playMode={playMode}
              repeatOn={repeatOn}
              repeatAll={repeatAll}
              isLiked={isLiked(currentSong)}
              playbackSpeed={playbackSpeed}
              onPlaybackSpeedChange={setPlaybackSpeed}
              upNextQueue={queue}
              playNextQueue={playNextQueue}
              getDispName={dispName}
              getDispArtist={dispArtist}
              getCustomPhoto={s => getMeta(s).customPhoto}
              onTogglePlay={togglePlay}
              onSkip={skip}
              onToggleShuffle={toggleShuffleFromPlayer}
              onToggleRepeat={toggleRepeatFromPlayer}
              onSeek={ms => setCurrentTime(ms)}
              onSeekStart={() => setDragging(true)}
              onSeekEnd={async ms => { setDragging(false); await seekTo(ms); }}
              onToggleLike={() => { hapticImpact("light"); setMeta(prev => { const cur = prev[currentSong.id] || {}; const nowLiked = !cur.liked; showToast(nowLiked ? t("Liked") : t("Removed from favorites")); return { ...prev, [currentSong.id]: { ...cur, liked: nowLiked } }; }); }}
              // The player stays open: the question comes over it.
              onRemove={() => setRemoveSong(currentSong)}
              onShare={() => shareSong(currentSong)}
              lyrics={getMeta(currentSong).customLyrics}
              onSaveLyrics={(l, s) => saveLyrics(s, l)}
              onSearchLyrics={searchLyricsOnline}
              backRef={live ? playerBackRef : undefined}
              sourceLabel={playSourceLabel}
              onSkipUpNext={skipUpNext}
              onQueueMove={moveInQueue}
              onPlayFromQueue={playFromQueue}
              // Over the player, which stays where it is with Next up open: the
              // menu and what it opens come over it, and go back to it
              // (Caelan, 23 Dec).
              onOpenSongMenu={s => setMenuSong(s)}
              menuActions={(() => {
                // What opens a sheet of its own closes the player first, as the
                // menu did when it was a sheet; the rest happens in place.
                const away = (go: () => void) => () => { setPlayerExpanded(false); openedByDragRef.current = false; go(); };
                return {
                  isLiked: isLiked(currentSong),
                  isRingtone: isRingtone(currentSong),
                  onPlay: () => { void seekTo(0); },
                  onPlayNext: () => handlePlayNext(currentSong),
                  onAddToPlaylist: away(() => { setMenuStartPlaylists(true); setMenuSong(currentSong); }),
                  onToggleLike: () => { hapticImpact("light"); setMeta(prev => { const cur = prev[currentSong.id] || {}; const nowLiked = !cur.liked; showToast(nowLiked ? t("Liked") : t("Removed from favorites")); return { ...prev, [currentSong.id]: { ...cur, liked: nowLiked } }; }); },
                  onShare: () => shareSong(currentSong),
                  onCut: away(() => openCutSheet(currentSong)),
                  onSetRingtone: () => { void setSongAsRingtone(currentSong); },
                  onChangePhoto: () => { setEditFocusPhoto(true); setEditSong(currentSong); },
                  onEdit: () => { setEditFocusPhoto(false); setEditSong(currentSong); },
                  onBin: () => setRemoveSong(currentSong),
                };
              })()}
              onClose={() => { setPlayerExpanded(false); openedByDragRef.current = false; setMiniMorph(null); }}
              dragProgress={playerExpanded ? null : expandDrag}
              dragSettling={expandSettling}
              skipEnter={openedByDragRef.current}
              fromRect={live ? miniRect : null}
              onCardTop={live ? setCardTop : undefined}
              onGrow={live ? miniGrow : undefined}
              onCloseDrag={miniDrag}
              onCloseStart={miniBack}
              T={TH}
            />
          );
          if (live) return sheet;
          // Made ahead once (playerWarm), laid out for real but never drawn:
          // the first opening spent most of its time laying out its words for
          // the first time. Opened for real, it is a fresh one.
          return (
            <div aria-hidden="true" inert style={{ position: "fixed", inset: 0, visibility: "hidden", pointerEvents: "none", zIndex: -1, opacity: 0, contain: "strict" }}>
              {sheet}
            </div>
          );
        })()}

        {/* After the player, so the question comes over it. */}
        {removeSong && <ConfirmSheet title={t("Remove song")} body={t("\"{name}\" will be moved to the bin. You can restore it from Settings.", { name: dispName(removeSong) })} confirmLabel={t("Move to bin")} onConfirm={() => doRemove(removeSong)} onCancel={() => setRemoveSong(null)} T={TH} />}
        <PageExit open={eqOpen}>{eqOpen && (
          <EQSheet
            eqInfo={eqInfo}
            eqEnabled={eqEnabled}
            bandLevels={eqBandLevels}
            crossfadeMs={crossfadeMs}
            onToggleEnabled={setEqEnabled}
            onLevelsChange={setEqBandLevels}
            onCrossfadeChange={setCrossfadeMs}
            sleepUntil={sleepUntil}
            sleepEndOfTrack={sleepEndOfTrack}
            sleepMinutes={sleepMinutes}
            hasCurrentSong={!!currentSong}
            onSetSleepTimer={setSleepTimer}
            onClose={() => setEqOpen(false)}
            T={TH} />
        )}</PageExit>

        {toast && <Toast msg={toast.msg} action={toast.action} onDone={() => setToast(null)} T={TH} />}
        {libMenu && page === "playlists" && !discoverOpen && (
          <LibMenu
            anchor={libTabRef.current} modes={LIB_MODES} labels={LIB_LABEL} mode={libMode}
            onPick={m => { hapticImpact("light"); setLibMenu(false); setLibMode(m); }}
            onClose={() => setLibMenu(false)}
            T={CT}
          />
        )}
        {/* MPTree's own volume, when a volume key is pressed (VolumeHud). */}
        <VolumeHud T={TH} />
        {!isInitializing && libraryReady && showOnboarding && !welcome && !isTv && (
          <OnboardingOverlay onDone={finishOnboarding} T={TH} />
        )}

        {/* ═══ LOADING SCREEN ══════════════════════════════════════════════
            Overlays everything above while initialize() is still running,
            so the empty/incomplete list never flashes on screen. Fades out
            and unmounts itself once isInitializing becomes false. */}
        <LoadingScreen theme={theme} palette={startLook ? { ...TH, bg: startLook.bg, text: startLook.text, muted: startLook.muted } : TH}
          ready={!!startLook || !isInitializing} covered={splashUp}
          onReady={m => { System.startReady(m).catch(() => {}).finally(() => setSplashUp(false)); }}
          visible={isInitializing} onHidden={() => {
          if (firstRunRef.current === null) { hiddenBeforeKnown.current = true; return; }
          if (!firstRunRef.current || grantedAtStart.current) runLibraryScanRef.current?.();
        }} />

        {permissionDenied && !isInitializing && !welcome && (
          <div style={{ position: "fixed", inset: 0, zIndex: 850, background: TH.bg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "32px 28px", textAlign: "center" }}>
            <div style={{ width: 72, height: 72, borderRadius: 20, background: TH.surface, border: `1px solid ${TH.border}`, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 24 }}>
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke={TH.text} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
            </div>
            <div style={{ fontSize: 21, fontWeight: 800, color: TH.text, marginBottom: 10 }}>{t("Music access needed")}</div>
            <div style={{ fontSize: 15, color: TH.textSub, lineHeight: 1.55, maxWidth: 320, marginBottom: 28 }}>
              {t("MPTree plays the songs on your device, so it needs permission to read your audio files. It never uploads or shares anything. Everything stays on your phone.")}
            </div>
            <button
              onClick={openAppSettings}
              style={{ width: "100%", maxWidth: 300, padding: 15, background: TH.playBtnBg, color: TH.playBtnFg, border: "none", borderRadius: 14, fontSize: 15, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
              {t("Open app settings")}
            </button>
            <div style={{ fontSize: 12.5, color: TH.muted, marginTop: 20, maxWidth: 300, lineHeight: 1.5 }}>
              {t("Tap \"Open app settings\", then Permissions > Music and audio > Allow.")}
            </div>
          </div>
        )}
      </div>
    </>
  );
}