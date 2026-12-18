import React, { useState, useCallback, useMemo, useRef, useEffect, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import type { Song, SongMeta, Playlist, SmartPlaylist, SmartPlaylistId } from "../types";
import { isMissingArtist, readCoverPhoto, CROP_SOURCE_PX, indexById } from "../utils";
import { CropSheet } from "../lazySheets";
import { AlbumArt, PlayingBars } from "./AlbumArt";
import { SongMenuSheet } from "./SongMenuSheet";
import { MultiSelectBar, SelectCheck, SELECT_TOP_H } from "./MultiSelectBar";
import { floatCard, roundBtn as cardCloseBtn } from "./cardStyles";
import { ConfirmSheet } from "./ConfirmSheet";
import type { ToastAction } from "./Toast";
import { SpinningDisc } from "./SpinningDisc";
import { IC } from "./Icons";
import type { T } from "../themes";
import { useVinyl } from "../look";
import { t as tr, tn } from "../i18n";
import { Preferences } from "@capacitor/preferences";
import { groupFolders, groupAlbums, withoutHidden, folderOf, orderGroups, parseKeys, ALBUM_ORDER_KEY, type LibMode } from "../library";
import { BigRow, FolderArt, AlbumDisc, GroupSelectBar } from "./LibraryRows";

// ─── Types ────────────────────────────────────────────────────────────────────

// "group": a folder or an album open. "hidden": the folders someone hid.
type View = "list" | "detail" | "smartDetail" | "addSongs" | "group" | "hidden";

interface Props {
  /** Height of the floating header card above — content starts below it. */
  topInset?:          number;
  /** Row height from the Size setting. Album art is this minus 20. */
  rowH?:              number;
  /** The font sizes of a song row's name and second line, as on Songs. */
  rowTitle?:          number;
  rowSub?:            number;
  playlists:          Playlist[];
  /** Built-in, auto-generated playlists (Favorites, Recently Played, Most Played, Last Added).
   *  Computed live by App from songs+meta — read-only here, never passed through onPlaylistsChange. */
  smartPlaylists:     SmartPlaylist[];
  songs:              Song[];
  meta:               Record<string, SongMeta>;
  onPlaylistsChange:  (updated: Playlist[]) => void;
  /** Called when user taps Play All or Shuffle — wire to App's playSong + setPlayMode.
   *  `source` names the playlist: "pl:<id>", or "smart:<id>" for an auto one. */
  onPlayPlaylist:     (playlistSongs: Song[], shuffle: boolean, source: string) => void;
  /** Play a single tapped song, using the surrounding list as the queue. */
  onPlaySong:         (song: Song, listSongs: Song[], source: string) => void;
  /** The playlist the music is playing from, in the same "pl:"/"smart:" form,
   *  or null when it plays from the Songs page. Its cover gets the playing
   *  bars, and only its own list marks the song that is on. */
  playingFrom?:       string | null;
  /** id of the currently-playing song, to highlight it in the lists. */
  currentSongId?:     string | null;
  /** Whether the current song is playing (for the play/pause indicator). */
  isPlaying?:         boolean;
  /** Toggle like on a song (long-press action). */
  onToggleLike:       (song: Song) => void;
  /** Queue a song to play right after the current one (long-press action). */
  onPlayNext:         (song: Song) => void;
  /** Long-press actions, shared with the Songs page so the menu is identical. */
  onEditSong:         (song: Song) => void;
  /** Same edit sheet, opened onto the cover photo. */
  onChangePhoto:      (song: Song) => void;
  /** Makes the song the device ringtone. */
  onSetRingtone:      (song: Song) => void;
  onEditLyrics:       (song: Song) => void;
  /** Multi-select actions, shared with the Songs page so the selection bar is
   *  literally the same component rather than a lookalike. */
  onLikeMany:            (ids: string[], liked: boolean) => void;
  onShuffleMany:         (ids: string[]) => void;
  onPlayManyNext:        (ids: string[]) => void;
  onShareMany:           (ids: string[]) => void;
  /** The whole playlist, every song as a file, under the playlist's name. */
  onSharePlaylist?:      (name: string, ids: string[]) => void;
  /** Picking songs in a playlist starts or ends: App hides its header card. */
  onSelectingChange?:    (on: boolean) => void;
  onAddManyToPlaylist:   (ids: string[]) => void;
  onBulkEditMany:        (ids: string[]) => void;
  onCutSong:          (song: Song) => void;
  onShareSong:        (song: Song) => void;
  onRemoveSong:       (song: Song) => void;
  /** Several picked songs to the bin. App asks first. */
  onBinMany:          (ids: string[]) => void;
  /** Whether a song is liked, for the long-press menu label. */
  isLiked:            (song: Song) => boolean;
  /** Set to play next, and the phone's ringtone: lit tiles. */
  isNext?:            (song: Song) => boolean;
  isRingtone?:        (song: Song) => boolean;
  /** Optional light haptic on long-press. */
  onHaptic?:          () => void;
  /** Reports whether a playlist/smart-playlist DETAIL view is open, so App can
   *  block the horizontal page swipe there (it shouldn't jump back to Songs). */
  onDetailChange?:    (isDetail: boolean) => void;
  /** Bottom padding for detail lists so the floating player never covers the
   *  last few songs. */
  bottomInset?:       number;
  /** When true (App switched to the Songs tab), collapse any open detail view
   *  back to the playlist list — otherwise the page-swipe stays disabled. */
  resetToListSignal?: boolean;
  /** Incremented by App when Android's Back is pressed on the Playlists tab.
   *  Each bump pops exactly one level of this component's own navigation. */
  backSignal?: number;
  /** Reports this view's scroll offset so App can fold the floating header away
   *  on the Playlists tab exactly as it does on the Songs list. */
  onBodyScroll?:      (top: number) => void;
  /** Called just before this view moves its own scroll position to make up
   *  for the header folding or unfolding, so App does not read that scroll as
   *  the finger's and fold the header straight back (the flicker). */
  onInsetJump?:       () => void;
  /** Called just before this view scrolls by itself (to the playing song), so
   *  App does not take that scroll for the finger's and fold the header. */
  onAutoScroll?:      () => void;
  /** Mirrors App's `chromeAnimate`: whether the fold is being animated right
   *  now, or jumped (the scroll-to-top button). The insets here have to follow
   *  the same rule as the Songs list or the two tabs fold differently. */
  animateInsets?:     boolean;
  /** The name of the playlist that is open, or null on the list. App shows
   *  it in its tabs: "Playlists › name". */
  onOpenName?:        (name: string | null) => void;
  /** App's toast, for "Undo" after a playlist is deleted with its X. */
  onToast?:           (msg: string, action?: ToastAction) => void;
  /** A song was moved inside a playlist ("Reorder songs"): its songs in their
   *  new order, so music playing from it in order follows the new order. */
  onSongsMoved?:      (source: string, ordered: Song[]) => void;
  /** Bumped when "Playlists" is tapped in App's tabs inside a playlist:
   *  straight back to the list. */
  listSignal?:        number;
  /** Which face the tab shows: your playlists, the phone's folders, or the
   *  albums (Caelan, 17 Dec). Picked from the menu on App's tab. */
  mode?:              LibMode;
  /** Folders left out with "Exclude folder". Their songs are left out of
   *  the library; "View excluded folders" lists them. */
  hiddenFolders?:     string[];
  onHideFolders?:     (paths: string[]) => void;
  onShowFolder?:      (path: string) => void;
  /** Called when the user backs out of the root "list" view — App treats this as "go to Songs page" */
  onClose:            () => void;
  T:                  T;
}


// ─── Record sleeve ────────────────────────────────────────────────────────────
// The top of a playlist: its photo as a record sleeve, with the record half
// out of it. The record is the one picked under Personalise, with the photo on
// its label, and it turns while the music plays from this playlist. Playing,
// it also slides a little further out of the sleeve.
//
// Without a photo the sleeve shows `icon` (the note, or an auto playlist's own
// icon). `onPick` makes the sleeve a button for choosing the photo, with a
// camera badge on it; auto playlists have no photo to choose.
function RecordSleeve({ photo, icon, size, playing, spinning, onPick, T: t }: {
  photo?: string; icon: React.ReactNode; size: number;
  /** The music is playing from this playlist (paused or not). */
  playing: boolean;
  spinning: boolean;
  onPick?: () => void;
  T: T;
}) {
  const vinyl = useVinyl();
  const disc = Math.round(size * 0.94);
  return (
    <div style={{ position: "relative", width: size + disc / 2, height: size, margin: "0 auto" }}>
      <div style={{
        position: "absolute", top: (size - disc) / 2, left: size - disc / 2,
        transform: playing ? `translateX(${Math.round(size * 0.1)}px)` : "none",
        transition: "transform 0.6s cubic-bezier(0.22, 1, 0.36, 1)",
      }}>
        <div data-disc>
          <SpinningDisc size={disc} spinning={spinning} customPhoto={photo} skin={vinyl} />
        </div>
      </div>
      <div
        data-sleeve
        onClick={onPick}
        role={onPick ? "button" : undefined}
        aria-label={onPick ? (photo ? tr("Change photo") : tr("Add photo")) : undefined}
        style={{
          position: "absolute", left: 0, top: 0, width: size, height: size, borderRadius: 14,
          background: photo ? `center/cover no-repeat url(${photo})` : t.dim,
          boxShadow: "0 12px 30px rgba(0,0,0,0.28), inset 0 0 0 1px rgba(255,255,255,0.06)",
          display: "flex", alignItems: "center", justifyContent: "center",
          color: t.muted, cursor: onPick ? "pointer" : "default",
        }}
      >
        {!photo && icon}
        {onPick && (
          <span style={{
            position: "absolute", left: 10, bottom: 10, width: 30, height: 30, borderRadius: "50%",
            background: t.accent, color: t.playBtnFg, display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>
            </svg>
          </span>
        )}
      </div>
    </div>
  );
}

// ─── Add-songs sorting ────────────────────────────────────────────────────────
// The "Add songs" picker used to be search-only, in library order, which made
// finding anything in a large library a scroll. These mirror the Songs page's
// own sort options so the two lists can be reasoned about the same way.
type AddSortId = "newest" | "oldest" | "alphabetical" | "artist" | "favorites";
const ADD_SORTS: { id: AddSortId; label: string }[] = [
  { id: "newest",       label: "Newest"    },
  { id: "oldest",       label: "Oldest"    },
  { id: "alphabetical", label: "A-Z"       },
  { id: "artist",       label: "Artist"    },
  { id: "favorites",    label: "Favorites" },
];

// ─── Smart playlist card styling ───────────────────────────────────────────────
// Mapped by id (not name) so a renamed SmartPlaylist still gets the right icon.

type SmartCardStyle = {
  icon: (size: number) => React.ReactNode;
};

// These four cards used to be coloured gradients (rose, violet, orange, sky).
// Per the brand system in Branding/README.md, MPTree is black and white and
// colour is reserved for functional state, so the cards are now plain surfaces
// and the ICON is what tells them apart. Every icon paints with currentColor
// so it follows the theme.
const SMART_CARD_STYLES: Record<SmartPlaylistId, SmartCardStyle> = {
  favorites: {
    // The same heart as everywhere else. This card used to draw its own,
    // fuller one, so the Favourites card and the mark on a liked song were
    // two different silhouettes.
    icon: (size) => <IC.Heart filled={true} size={size} />,
  },
  recentlyPlayed: {
    icon: (size) => (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>
      </svg>
    ),
  },
  mostPlayed: {
    icon: (size) => (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="3 17 9 11 13 15 21 7"/><polyline points="14 7 21 7 21 14"/>
      </svg>
    ),
  },
  lastAdded: {
    icon: (size) => (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/>
        <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
      </svg>
    ),
  },
};

// Defensive fallback, only reached if a SmartPlaylist with an unrecognized
// id ever shows up (shouldn't happen given SmartPlaylistId, but keeps this
// component from rendering a blank/broken card if that ever changes).
const FALLBACK_SMART_STYLE: SmartCardStyle = {
  icon: (size) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>
    </svg>
  ),
};

// ─── PlaylistsView ────────────────────────────────────────────────────────────
// NOTE: this component no longer owns its own fixed-position full-screen
// overlay. It's rendered inside a sliding panel (see App.tsx) that handles
// positioning, the slide transform, and swipe gestures. This component only
// needs to fill 100% of that panel and manage its own internal navigation
// between the list / detail / smartDetail / addSongs sub-views.

export const PlaylistsView: React.FC<Props> = ({
  topInset = 0,
  rowH = 68, rowTitle = 15, rowSub = 13,
  playlists, smartPlaylists, songs, meta, onPlaylistsChange, onPlayPlaylist,
  onPlaySong, playingFrom = null, currentSongId, isPlaying = false, onToggleLike, onPlayNext,
  onEditSong, onChangePhoto, onSetRingtone, onEditLyrics, onCutSong, onShareSong, onRemoveSong, onBinMany,
  onLikeMany, onShuffleMany, onPlayManyNext, onShareMany, onSharePlaylist, onSelectingChange, onAddManyToPlaylist, onBulkEditMany,
  isLiked, isNext, isRingtone, onHaptic, onDetailChange, bottomInset = 0, resetToListSignal, backSignal = 0,
  onBodyScroll, onInsetJump, onAutoScroll, animateInsets = true, onOpenName, onSongsMoved, listSignal = 0,
  mode = "playlists", hiddenFolders, onHideFolders, onShowFolder, onClose, T,
}) => {
  const [view,            setView]           = useState<View>("list");
  // NOTE: the effect that reports our depth to App lives further down, after
  // every piece of state it reads has been declared — a dependency array is
  // evaluated during render, so it cannot sit above those declarations.
  const [activeId,        setActiveId]       = useState<string | null>(null);
  const [activeSmartId,   setActiveSmartId]  = useState<SmartPlaylistId | null>(null);
  // The folder or album that is open, and the folders being picked (null: not picking).
  const [activeGroup,     setActiveGroup]    = useState<{ kind: "folder" | "album"; key: string } | null>(null);
  const [groupPick,       setGroupPick]      = useState<Set<string> | null>(null);
  // Worked out from the songs each time (src/library.ts). Hidden folders are
  // left out here; they are listed on their own under "View excluded folders".
  const hiddenSet    = useMemo(() => new Set(hiddenFolders ?? []), [hiddenFolders]);
  const shownSongs   = useMemo(() => withoutHidden(songs, hiddenSet), [songs, hiddenSet]);
  const folders      = useMemo(() => groupFolders(shownSongs), [shownSongs]);
  // Albums in the order moved by hand (hold one, then drag: Caelan, 17 Dec).
  const [albumOrder, setAlbumOrderState] = useState<string[]>([]);
  useEffect(() => { Preferences.get({ key: ALBUM_ORDER_KEY }).then(r => setAlbumOrderState(parseKeys(r.value))).catch(() => {}); }, []);
  const albums       = useMemo(() => orderGroups(groupAlbums(shownSongs, tr("Unknown album")), albumOrder), [shownSongs, albumOrder]);
  const [albumEdit, setAlbumEdit] = useState(false);
  const [alDrag, setAlDrag] = useState<{ from: number; over: number } | null>(null);
  const alRowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const hiddenGroups = useMemo(
    () => hiddenSet.size ? groupFolders(songs.filter(s => hiddenSet.has(folderOf(s.uri)))) : [],
    [songs, hiddenSet],
  );
  const openGroup = activeGroup
    ? (activeGroup.kind === "folder" ? folders : albums).find(g => g.key === activeGroup.key) ?? null
    : null;
  const groupSongs = openGroup?.songs ?? [];
  const groupSource = activeGroup ? `${activeGroup.kind}:${activeGroup.key}` : "";

  // When App switches to the Songs tab while a detail view is open, collapse
  // back to the playlist list. Without this the detail stays "open" in the
  // background, keeping the page-swipe disabled even on the Songs page.
  // On Songs a hold that is still counting is thrown away, and one that fires
  // anyway does nothing: Android's Back swipe leaves a hold running on the
  // row under the finger, and picking then came up over Songs (Caelan, 18 Dec).
  const onSongsRef = useRef(!!resetToListSignal);
  onSongsRef.current = !!resetToListSignal;
  useEffect(() => {
    if (resetToListSignal) {
      for (const p of [gPress.current, plPress.current, alPress.current]) { if (p.timer) { clearTimeout(p.timer); p.timer = null; } p.held = false; }
      setView("list");
      setActiveId(null);
      setActiveSmartId(null);
      setActiveGroup(null);
      setGroupPick(null);
      setMenuSong(null);
      setReordering(false);
      setOrdering(false);
    }
  }, [resetToListSignal]);
  const [creating,        setCreating]       = useState(false);
  // New playlist going away: the card sinks and fades with the keyboard
  // instead of vanishing while the keys are still on their way down, which
  // was not smooth (Caelan, 17 Dec). Gone for real once that is over.
  const [createOut,       setCreateOut]      = useState(false);
  const createOutTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeCreate = () => {
    if (createOutTimer.current) return;
    (document.activeElement as HTMLElement | null)?.blur?.();
    setCreateOut(true);
    createOutTimer.current = setTimeout(() => {
      createOutTimer.current = null;
      setCreating(false); setNewName(""); setCreateOut(false);
    }, 260);
  };
  const [newName,         setNewName]        = useState("");
  const [renamingId,      setRenamingId]     = useState<string | null>(null);
  const [renameDraft,     setRenameDraft]    = useState("");
  const [confirmDeleteId, setConfirmDeleteId]= useState<string | null>(null);
  // Moving playlists: on from "Reorder", or by holding a playlist. Each row
  // then has a handle; dragging it moves the playlist, and the order is kept.
  const [reordering,      setReordering]     = useState(false);
  // Looked up per playlist on every render: a Map, not a search through every song.
  const songById = useMemo(() => indexById(songs), [songs]);
  const songsOf = (pl: Playlist) => pl.songIds.map(id => songById.get(id)).filter((s): s is Song => !!s);
  const [plDrag,          setPlDrag]         = useState<{ from: number; over: number } | null>(null);
  const plRowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const plPress   = useRef<{ timer: ReturnType<typeof setTimeout> | null; x: number; y: number; held: boolean }>({ timer: null, x: 0, y: 0, held: false });
  const [selectedAdd,     setSelectedAdd]    = useState<Set<string>>(new Set());
  const [addSearch,       setAddSearch]      = useState("");
  const [addSort,         setAddSort]        = useState<AddSortId>("newest");

  const coverInputRef = useRef<HTMLInputElement>(null);

  // Long-press action menu: which song is open, plus the list it belongs to
  // (so its actions like "remove from playlist" know the context).
  const [menuSong, setMenuSong] = useState<{ song: Song; inPlaylist: boolean } | null>(null);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressStartX = useRef(0);
  const pressStartY = useRef(0);
  const longPressed = useRef(false);
  // A finger is followed by mouse events the browser makes up for it. Those
  // would restart the press and let the click after a long press toggle a row
  // (another one, once the page has moved up for the selection bar).
  const lastTouchAt = useRef(0);
  // The scrollable body + the currently-playing row, so we can (a) cancel a
  // pending long-press the instant the list scrolls — touching a momentum
  // scroll to stop it used to register as a long-press and open select/edit —
  // and (b) scroll the playing song into view.
  const scrollBodyRef = useRef<HTMLDivElement>(null);
  const currentRowRef = useRef<HTMLDivElement>(null);
  const cancelPress = useCallback(() => {
    if (pressTimer.current) { clearTimeout(pressTimer.current); pressTimer.current = null; }
  }, []);

  // ── Opening the "new playlist" field ──────────────────────────────────────
  // The field lives at the top of the scrolled content, which in the list view
  // is the one place it can be seen: the list view carries no top padding on
  // purpose, so anything outside the scroller lands underneath the floating
  // header card and the status bar, where this field used to be invisible.
  // Sending the body back to the top guarantees it is on screen whatever the
  // list was doing, and also brings the header back down through App's
  // "at the top, show the chrome" rule, so the layout is where it expects.
  //
  // The focus is taken by hand with preventScroll rather than with autoFocus.
  // Focusing an element the browser thinks is off screen makes it scroll every
  // ancestor that can scroll until the element is visible, and one of those is
  // the swipeable page area: overflow:hidden does not stop a programmatic
  // scroll. Opening this field mid-swipe therefore shoved both pages sideways by
  // a few hundred pixels and left them there, since nothing else ever touches
  // that element's scrollLeft.
  const createInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!creating) return;
    createInputRef.current?.focus({ preventScroll: true });
  }, [creating]);
  // Only ever over the list: opening anything closes it.
  useEffect(() => { if (view !== "list") setCreating(false); }, [view]);
  const [confirmRemovePhoto, setConfirmRemovePhoto] = useState(false);

  // ── Moving songs inside a playlist ────────────────────────────────────────
  // "Reorder songs" on a playlist's card (Caelan, 27 Nov). Every song then has a
  // handle on the right; dragging it moves the song, the songs it passes make
  // room, and near the top or bottom of the screen the list scrolls along. The
  // new order is kept the moment the song is let go.
  const [ordering, setOrdering] = useState(false);
  const [songDrag, setSongDrag] = useState<{ from: number; over: number; dy: number } | null>(null);
  // The frame right after a drop: the rows take their new places without
  // sliding there from their old ones a second time.
  const [settling, setSettling] = useState(false);
  const songDragRef = useRef<{ from: number; over: number; n: number; startY: number; startTop: number; y: number; raf: number | null } | null>(null);

  // ── Multi-select (playlist detail only) ─────────────────────────────────────
  // Long-pressing a row enters select mode; tapping rows toggles them; a bottom
  // bar removes all selected songs from the playlist at once.
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const exitSelect = useCallback(() => { setSelectMode(false); setSelectedIds(new Set()); }, [setSelectMode, setSelectedIds]);
  // Picking songs and moving them both have App's header card and the player
  // make way, so the page is the list and a plain bar.
  useEffect(() => { onSelectingChange?.(selectMode || ordering || !!groupPick); }, [selectMode, ordering, groupPick, onSelectingChange]);
  const toggleSelect = useCallback((id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, [setSelectedIds]);
  // Leaving the detail view (or App switching to Songs) cancels selection.
  useEffect(() => { if (view === "list") exitSelect(); }, [view, exitSelect]);
  // Moving songs is only for the playlist that is open.
  useEffect(() => { if (view !== "detail") setOrdering(false); }, [view]);

  // Scroll the currently-playing song into view when it changes (or when a
  // detail view opens on the song that is already playing). Small delay so the
  // row has mounted first.
  useEffect(() => {
    if (view !== "detail" && view !== "smartDetail" && view !== "group") return;
    if (!currentSongId) return;
    const open = view === "detail" ? `pl:${activeId}` : view === "group" ? groupSource : `smart:${activeSmartId}`;
    if (playingFrom !== open) return;
    // The app's own scroll: App must not fold the header for it. Folding
    // moved the list under the scroll and stopped it short of the song.
    // Only this list scrolls (scrollIntoView could move the page around it).
    const t = setTimeout(() => {
      const el = scrollBodyRef.current, row = currentRowRef.current;
      if (!el) return;
      let target: number;
      if (row) {
        const box = el.getBoundingClientRect(), r = row.getBoundingClientRect();
        target = el.scrollTop + r.top - box.top - (el.clientHeight - r.height) / 2;
      } else {
        // Out of the drawn window of a long list: found by its place in it.
        const list = view === "group" ? groupSongs : view === "detail" ? playlistSongs : smartPlaylistSongs;
        const idx = list.findIndex(x => x.id === currentSongId);
        const at = rowsTopAt();
        if (idx < 0 || at == null) return;
        target = at + idx * rowH - (el.clientHeight - rowH) / 2;
      }
      const top = Math.max(0, Math.min(Math.round(target), el.scrollHeight - el.clientHeight));
      if (Math.abs(top - el.scrollTop) < 2) return;
      onAutoScroll?.();
      el.scrollTo({ top, behavior: "smooth" });
    }, 120);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSongId, view, playingFrom, activeId, activeSmartId, activeGroup]);
  useEffect(() => { if (resetToListSignal) exitSelect(); }, [resetToListSignal, exitSelect]);

  // ── Depth reporting ───────────────────────────────────────────────────────
  // True whenever we have something of our own to back out of. App uses this
  // twice: to disable the horizontal page swipe (swiping inside a playlist
  // should not jump back to Songs), and to decide whether Android's Back
  // belongs to us or should leave the tab.
  const canPop = view !== "list" || selectMode || !!menuSong || !!groupPick
    || creating || !!renamingId || !!confirmDeleteId || confirmRemovePhoto || reordering || ordering || albumEdit;
  useEffect(() => { onDetailChange?.(canPop); }, [canPop, onDetailChange]);

  // ── Android Back, delegated from App ──────────────────────────────────────
  // Pops exactly one level per bump, topmost first. The first render is not a
  // bump, hence seeding the ref with the incoming value.
  const lastBackSignalRef = useRef(backSignal);
  useEffect(() => {
    if (backSignal === lastBackSignalRef.current) return;
    lastBackSignalRef.current = backSignal;
    if (menuSong)         { setMenuSong(null); return; }
    if (ordering)         { endOrdering(); return; }
    if (reordering)       { setReordering(false); return; }
    if (albumEdit)        { setAlbumEdit(false); return; }
    if (confirmDeleteId)  { setConfirmDeleteId(null); return; }
    if (confirmRemovePhoto) { setConfirmRemovePhoto(false); return; }
    if (renamingId)       { setRenamingId(null); return; }
    if (creating)         { closeCreate(); return; }
    if (selectMode)       { exitSelect(); return; }
    if (groupPick)        { setGroupPick(null); return; }
    if (view === "addSongs") { setView("detail"); return; }
    if (view !== "list")  { setView("list"); setActiveId(null); setActiveSmartId(null); setActiveGroup(null); return; }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backSignal]);

  // ── Moving playlists ──────────────────────────────────────────────────────
  // Holding a playlist turns moving on, the same as the Reorder button. Any
  // movement first cancels the hold, so a scroll or a page swipe never does.
  const plPressStart = (x: number, y: number) => {
    if (reordering) return;
    const p = plPress.current;
    p.x = x; p.y = y; p.held = false;
    if (p.timer) clearTimeout(p.timer);
    p.timer = setTimeout(() => { p.timer = null; if (onSongsRef.current) return; p.held = true; onHaptic?.(); setReordering(true); }, 500);
  };
  const plPressMove = (x: number, y: number) => {
    const p = plPress.current;
    if (p.timer && (Math.abs(x - p.x) > 8 || Math.abs(y - p.y) > 8)) { clearTimeout(p.timer); p.timer = null; }
  };
  const plPressEnd = () => {
    const p = plPress.current;
    if (p.timer) { clearTimeout(p.timer); p.timer = null; }
  };
  const plDragMove = (e: React.TouchEvent) => {
    if (!plDrag) return;
    e.stopPropagation();
    const x = e.touches[0].clientX, y = e.touches[0].clientY;
    for (let j = 0; j < playlists.length; j++) {
      const el = plRowRefs.current[j];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (y >= r.top && y <= r.bottom && x >= r.left && x <= r.right) { if (j !== plDrag.over) setPlDrag({ ...plDrag, over: j }); break; }
    }
  };
  const plDragEnd = (e: React.TouchEvent) => {
    if (!plDrag) return;
    e.stopPropagation();
    const { from, over } = plDrag;
    setPlDrag(null);
    if (from === over) return;
    const next = [...playlists];
    const [moved] = next.splice(from, 1);
    next.splice(over, 0, moved);
    onPlaylistsChange(next);
  };

  // ── Moving albums ─────────────────────────────────────────────────────────
  // As with playlists: hold one and the list turns to moving, each album with
  // a handle to drag it by and a cross to remove it. Removing an album moves
  // its songs to the bin, after a question, so it can be undone from Settings.
  const alPress = useRef<{ timer: ReturnType<typeof setTimeout> | null; x: number; y: number; held: boolean }>({ timer: null, x: 0, y: 0, held: false });
  const alPressStart = (x: number, y: number) => {
    if (albumEdit) return;
    const p = alPress.current;
    p.x = x; p.y = y; p.held = false;
    if (p.timer) clearTimeout(p.timer);
    p.timer = setTimeout(() => { p.timer = null; if (onSongsRef.current) return; p.held = true; onHaptic?.(); setAlbumEdit(true); }, 500);
  };
  const alPressMove = (x: number, y: number) => {
    const p = alPress.current;
    if (p.timer && (Math.abs(x - p.x) > 8 || Math.abs(y - p.y) > 8)) { clearTimeout(p.timer); p.timer = null; }
  };
  const alPressEnd = () => {
    const p = alPress.current;
    if (p.timer) { clearTimeout(p.timer); p.timer = null; }
  };
  const alDragMove = (e: React.TouchEvent) => {
    if (!alDrag) return;
    e.stopPropagation();
    const y = e.touches[0].clientY;
    for (let j = 0; j < albums.length; j++) {
      const el = alRowRefs.current[j];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (y >= r.top && y <= r.bottom) { if (j !== alDrag.over) setAlDrag({ ...alDrag, over: j }); break; }
    }
  };
  const alDragEnd = (e: React.TouchEvent) => {
    if (!alDrag) return;
    e.stopPropagation();
    const { from, over } = alDrag;
    setAlDrag(null);
    if (from === over) return;
    const keys = albums.map(g => g.key);
    const [moved] = keys.splice(from, 1);
    keys.splice(over, 0, moved);
    setAlbumOrderState(keys);
    Preferences.set({ key: ALBUM_ORDER_KEY, value: JSON.stringify(keys) }).catch(() => {});
  };
  /** The six dots to drag a row by, and the round cross, as on playlists. */
  const dragHandle = (start: () => void) => (
    <div
      onTouchStart={e => { e.stopPropagation(); start(); }}
      onMouseDown={e => e.stopPropagation()}
      onClick={e => e.stopPropagation()}
      aria-label={tr("Drag to move")}
      style={{ color: t.text, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, width: 36, alignSelf: "stretch", margin: "-10px -4px -10px -6px", touchAction: "none", cursor: "grab" }}
    >
      <svg width="18" height="26" viewBox="0 0 14 18" fill="currentColor" aria-hidden="true">
        <circle cx="3.5" cy="3" r="1.7"/><circle cx="10.5" cy="3" r="1.7"/>
        <circle cx="3.5" cy="9" r="1.7"/><circle cx="10.5" cy="9" r="1.7"/>
        <circle cx="3.5" cy="15" r="1.7"/><circle cx="10.5" cy="15" r="1.7"/>
      </svg>
    </div>
  );

  /** The red bin, as on a playlist's own page: deleting an album there and
   *  while moving albums (Caelan, 17 Dec). */
  const trashBtn = (label: string, onClick: () => void) => (
    <button
      aria-label={label}
      onTouchStart={e => e.stopPropagation()}
      onMouseDown={e => e.stopPropagation()}
      onClick={e => { e.stopPropagation(); onClick(); }}
      style={{ ...roundBtn, color: "#e8445a", flexShrink: 0 }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
      </svg>
    </button>
  );

  // ── Helpers ───────────────────────────────────────────────────────────────
  const dispName   = (s: Song) => meta[s.id]?.customName   || s.title;
  const dispArtist = (s: Song) => meta[s.id]?.customArtist || (!isMissingArtist(s.artist) ? s.artist : "");
  const fmt = (ms: number) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`; };

  // ── Tappable / long-pressable song row ─────────────────────────────────────
  // Shared by the playlist detail and smart-playlist detail lists. Tap plays
  // the song within its list; long-press opens an action menu.
  // Deliberately a render function, NOT a component.
  //
  // Declared inside the parent, a component is a brand new type on every render,
  // so React unmounts and rebuilds every row rather than updating it. With the
  // position ticker firing twice a second that happened constantly: the playing
  // bars restarted mid-animation (the glitch), and each row's artwork lost its
  // cover lookup and its accent border along with it.
  //
  // Called as a function, the JSX it returns simply becomes part of this
  // component's tree and reconciles by key like any other element.
  const renderSongRow = ({ song, list, inPlaylist, from }: { song: Song; idx: number; list: Song[]; inPlaylist: boolean; from?: string }) => {
    const source = from ?? (inPlaylist ? `pl:${activeId}` : `smart:${activeSmartId}`);
    // Marked only in the list it is playing from.
    const isCurrent = currentSongId === song.id && playingFrom === source;
    const isSelected = selectedIds.has(song.id);
    const startPress = (x: number, y: number) => {
      pressStartX.current = x;
      pressStartY.current = y;
      longPressed.current = false;
      // Long-press starts multi-select, matching the Songs page. Per-song
      // actions live on the "⋮" button now. Smart playlists are read-only, so
      // there is nothing to select there and the press does nothing.
      if (!inPlaylist && !from) return;
      pressTimer.current = setTimeout(() => {
        longPressed.current = true;
        onHaptic?.();
        setSelectMode(true);
        setSelectedIds(prev => new Set(prev).add(song.id));
      }, 500);
    };
    // Any movement — X included — kills the timer, so horizontal page swipes
    // passing over a row can never trigger its long-press.
    const movePress = (x: number, y: number) => {
      if ((Math.abs(y - pressStartY.current) > 8 || Math.abs(x - pressStartX.current) > 8) && pressTimer.current) {
        clearTimeout(pressTimer.current); pressTimer.current = null;
      }
    };
    const endPress = () => { if (pressTimer.current) { clearTimeout(pressTimer.current); pressTimer.current = null; } };

    const handleClick = () => {
      if (longPressed.current) return;
      // While selecting, a tap toggles the row instead of playing it.
      if (selectMode && (inPlaylist || from)) { toggleSelect(song.id); return; }
      onPlaySong(song, list, source);
    };

    return (
      <div
        ref={isCurrent ? currentRowRef : undefined}
        onClick={handleClick}
        onTouchStart={e => { lastTouchAt.current = Date.now(); startPress(e.touches[0].clientX, e.touches[0].clientY); }}
        onTouchMove={e => movePress(e.touches[0].clientX, e.touches[0].clientY)}
        onTouchEnd={() => { lastTouchAt.current = Date.now(); endPress(); }}
        onTouchCancel={() => { lastTouchAt.current = Date.now(); endPress(); }}
        onMouseDown={e => { if (Date.now() - lastTouchAt.current > 1000) startPress(e.clientX, e.clientY); }}
        onMouseMove={e => movePress(e.clientX, e.clientY)}
        onMouseUp={endPress}
        onMouseLeave={endPress}
        style={{
          display: "flex", alignItems: "center",
          padding: "0 8px", margin: "0 8px", gap: 10, cursor: "pointer",
          height: rowH, boxSizing: "border-box",
          // The playing row is a rounded tile, as on the Songs page.
          borderRadius: 14,
          background: isSelected ? t.violet + "18" : isCurrent ? t.card : "transparent",
          boxShadow: isSelected ? `inset 0 0 0 1.5px ${t.violet}55` : isCurrent ? `inset 0 0 0 1px ${t.border}` : "none",
          transition: "background 0.15s, box-shadow 0.15s",
        }}
      >
        <AlbumArt title={dispName(song)} size={rowH - 20} active={isCurrent} playing={isCurrent && isPlaying} customPhoto={meta[song.id]?.customPhoto} songPath={song.uri} albumId={song.albumId} T={t} />
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <span style={{ fontSize: rowTitle, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: isCurrent ? t.accent : t.text }}>{dispName(song)}</span>
            {song.isCut && <span style={{ fontSize: 10, background: t.dim, color: t.textSub, borderRadius: 4, padding: "1px 5px", fontWeight: 700, flexShrink: 0 }}>CUT</span>}
          </div>
          <div style={{ display: "flex", alignItems: "center", marginTop: 2, gap: 6 }}>
            {/* Track number — hidden for now (kept for future use):
            <span style={{ fontSize: 12, fontWeight: 600, color: isCurrent ? t.accent : t.muted, flexShrink: 0 }}>{idx + 1}</span>
            */}
            {/* The length under the name, the artist where the length was. */}
            {song.duration != null && song.duration > 0 && (
              <span style={{ fontSize: rowSub, color: t.muted, flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>{fmt(song.duration)}</span>
            )}
            <span style={{ flex: 1, minWidth: 0, textAlign: "right", fontSize: rowSub, color: t.textSub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{dispArtist(song)}</span>
          </div>
        </div>
        {/* This used to be a hand-drawn heart with a different path from the one
            in Icons.tsx, so the same "liked" mark had two shapes depending on
            which screen you were looking at. One icon now. */}
        {isLiked(song) && !inPlaylist && (
          <span style={{ display: "flex", flexShrink: 0, color: t.accent }}>
            <IC.Heart filled={true} size={16} />
          </span>
        )}
        {!selectMode && (
          <button
            onClick={e => { e.stopPropagation(); setMenuSong({ song, inPlaylist }); }}
            onTouchStart={e => e.stopPropagation()}
            onMouseDown={e => e.stopPropagation()}
            aria-label={tr("More options for {name}", { name: dispName(song) })}
            style={{ background: "transparent", border: "none", cursor: "pointer", padding: "6px 2px 6px 6px", display: "flex", flexShrink: 0, color: t.muted }}
          >
            <IC.Dots />
          </button>
        )}
        {selectMode && (inPlaylist || !!from) && <span style={{ display: "flex", padding: "0 4px 0 6px" }}><SelectCheck on={isSelected} T={t} /></span>}
      </div>
    );
  };

  const activePlaylist = useMemo(
    () => playlists.find(p => p.id === activeId) ?? null,
    [playlists, activeId]
  );

  const activeSmartPlaylist = useMemo(
    () => smartPlaylists.find(p => p.id === activeSmartId) ?? null,
    [smartPlaylists, activeSmartId]
  );

  // Looked up by id (songById, above): finding each song in the whole
  // library made a big playlist in a big library slow to open.
  const playlistSongs = useMemo(() => {
    if (!activePlaylist) return [];
    return activePlaylist.songIds
      .map(id => songById.get(id))
      .filter((s): s is Song => !!s);
  }, [activePlaylist, songById]);

  const smartPlaylistSongs = useMemo(() => {
    if (!activeSmartPlaylist) return [];
    return activeSmartPlaylist.songIds
      .map(id => songById.get(id))
      .filter((s): s is Song => !!s);
  }, [activeSmartPlaylist, songById]);

  // ── Long lists: only the rows near the screen ─────────────────────────────
  // A folder, album or playlist drew every one of its songs the moment it
  // opened: with hundreds the opening stood still for a while and the
  // animation was lost (Caelan, 18 Dec, "the bigger ones are slower to
  // open"). Now a long list draws the rows on screen and a few around them;
  // spacers above and below keep its full height, so the scrollbar and the
  // scroll position are as before. Every row is rowH high, which makes this
  // simple arithmetic.
  const WIN_MIN = 40, WIN_PAD = 10, WIN_STEP = 8;
  const openKey = `${view}|${activeId ?? ""}|${activeSmartId ?? ""}|${activeGroup ? activeGroup.kind + ":" + activeGroup.key : ""}`;
  const screenRows = Math.ceil((typeof window === "undefined" ? 900 : window.innerHeight) / rowH) + 2;
  const [win, setWin] = useState<{ key: string; from: number; to: number }>({ key: openKey, from: 0, to: screenRows + WIN_PAD });
  // A new list starts at its top (the scroller is sent there on every view).
  if (win.key !== openKey) setWin({ key: openKey, from: 0, to: screenRows + WIN_PAD });
  const rowsTopRef = useRef<HTMLDivElement | null>(null);
  /** Where the first row is in the scroller's content, or null. */
  const rowsTopAt = () => {
    const el = scrollBodyRef.current, mark = rowsTopRef.current;
    if (!el || !mark) return null;
    return mark.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop;
  };
  const measureWin = useCallback(() => {
    const el = scrollBodyRef.current;
    const at = rowsTopAt();
    if (!el || at == null) return;
    const first = Math.floor((el.scrollTop - at) / rowH) - WIN_PAD;
    const last = Math.ceil((el.scrollTop + el.clientHeight - at) / rowH) + WIN_PAD;
    const from = Math.max(0, Math.floor(first / WIN_STEP) * WIN_STEP);
    const to = Math.max(from + screenRows, Math.ceil(last / WIN_STEP) * WIN_STEP);
    setWin(w => (w.key === openKey && w.from === from && w.to === to) ? w : { key: openKey, from, to });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openKey, rowH, screenRows]);
  const winRaf = useRef(0);
  const onWinScroll = () => {
    if (winRaf.current) return;
    winRaf.current = requestAnimationFrame(() => { winRaf.current = 0; measureWin(); });
  };
  useEffect(() => () => cancelAnimationFrame(winRaf.current), []);
  // The card going away for picking moves every row: the window follows.
  useLayoutEffect(() => { measureWin(); }, [measureWin, selectMode]);
  useEffect(() => {
    window.addEventListener("resize", measureWin);
    return () => window.removeEventListener("resize", measureWin);
  }, [measureWin]);
  /** A list's rows: all of a short one, the window of a long one. */
  const windowed = (list: Song[], row: (song: Song, idx: number) => React.ReactNode) => {
    if (list.length <= WIN_MIN) return list.map(row);
    const from = Math.min(win.from, list.length), to = Math.min(Math.max(win.to, from), list.length);
    return (
      <>
        <div ref={rowsTopRef} data-rows-gap="" aria-hidden="true" style={{ height: from * rowH }} />
        {list.slice(from, to).map((song, i) => row(song, from + i))}
        <div data-rows-gap="" aria-hidden="true" style={{ height: (list.length - to) * rowH }} />
      </>
    );
  };

  // ── Moving songs: the drag ────────────────────────────────────────────────
  /** The song at `from` (in the list as shown) goes to `to`. Songs of the
   *  playlist that are not on this device keep their place among the rest. */
  const moveSong = (from: number, to: number) => {
    if (!activePlaylist || from === to) return;
    const moved = playlistSongs[from]?.id, target = playlistSongs[to]?.id;
    if (!moved || !target) return;
    const ids = activePlaylist.songIds.filter(id => id !== moved);
    const at = ids.indexOf(target);
    if (at < 0) return;
    ids.splice(from < to ? at + 1 : at, 0, moved);
    onPlaylistsChange(playlists.map(p => (p.id === activePlaylist.id ? { ...p, songIds: ids } : p)));
    const ordered = [...playlistSongs];
    const [song] = ordered.splice(from, 1);
    ordered.splice(to, 0, song);
    onSongsMoved?.(`pl:${activePlaylist.id}`, ordered);
  };

  /** Where the dragged song is now, from the finger and how far the list scrolled. */
  const followSongDrag = () => {
    const g = songDragRef.current, body = scrollBodyRef.current;
    if (!g || !body) return;
    const dy = g.y - g.startY + (body.scrollTop - g.startTop);
    const over = Math.max(0, Math.min(g.n - 1, g.from + Math.round(dy / rowH)));
    g.over = over;
    setSongDrag(prev => (prev && prev.dy === dy && prev.over === over ? prev : { from: g.from, over, dy }));
  };

  /** Near the top or the bottom of the list the list scrolls by itself, faster
   *  the closer the finger is to the edge, so a song can go anywhere. */
  const scrollWhileDragging = () => {
    const g = songDragRef.current, body = scrollBodyRef.current;
    if (!g || !body) return;
    const box = body.getBoundingClientRect();
    const top = box.top + topInset, bottom = box.bottom, zone = 72;
    let v = 0;
    if (g.y < top + zone) v = -Math.ceil(14 * Math.min(1, (top + zone - g.y) / zone));
    else if (g.y > bottom - zone) v = Math.ceil(14 * Math.min(1, (g.y - (bottom - zone)) / zone));
    if (v) {
      const before = body.scrollTop;
      body.scrollTop = before + v;
      if (body.scrollTop !== before) followSongDrag();
    }
    g.raf = requestAnimationFrame(scrollWhileDragging);
  };

  const startSongDrag = (e: React.PointerEvent<HTMLElement>, i: number) => {
    const body = scrollBodyRef.current;
    if (!body || songDragRef.current) return;
    e.stopPropagation();
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* the drag still works without */ }
    onHaptic?.();
    songDragRef.current = { from: i, over: i, n: playlistSongs.length, startY: e.clientY, startTop: body.scrollTop, y: e.clientY, raf: null };
    setSongDrag({ from: i, over: i, dy: 0 });
    songDragRef.current.raf = requestAnimationFrame(scrollWhileDragging);
  };
  const moveSongDrag = (e: React.PointerEvent<HTMLElement>) => {
    const g = songDragRef.current;
    if (!g) return;
    e.stopPropagation();
    g.y = e.clientY;
    followSongDrag();
  };
  const endSongDrag = () => {
    const g = songDragRef.current;
    if (!g) return;
    if (g.raf) cancelAnimationFrame(g.raf);
    songDragRef.current = null;
    setSettling(true);
    setSongDrag(null);
    if (g.over !== g.from) { onHaptic?.(); moveSong(g.from, g.over); }
    requestAnimationFrame(() => requestAnimationFrame(() => setSettling(false)));
  };
  const endOrdering = () => {
    const g = songDragRef.current;
    if (g?.raf) cancelAnimationFrame(g.raf);
    songDragRef.current = null;
    setSongDrag(null);
    setOrdering(false);
  };
  // Never a loop left running behind a closed playlist.
  useEffect(() => () => { const g = songDragRef.current; if (g?.raf) cancelAnimationFrame(g.raf); }, []);

  /** A song while moving songs: no tap, no hold, its handle on the right. The
   *  one being dragged follows the finger; the ones it passes step aside. */
  const renderOrderRow = (song: Song, i: number) => {
    const d = songDrag;
    const dragging = d?.from === i;
    let shift = 0;
    if (d && !dragging) {
      if (d.from < d.over && i > d.from && i <= d.over) shift = -rowH;
      else if (d.over < d.from && i >= d.over && i < d.from) shift = rowH;
    }
    const isCurrent = currentSongId === song.id && playingFrom === `pl:${activeId}`;
    return (
      <div
        key={song.id}
        data-order-row={i}
        style={{
          display: "flex", alignItems: "center", gap: 10,
          height: rowH, boxSizing: "border-box", padding: "0 0 0 8px", margin: "0 8px",
          borderRadius: 14, position: "relative", zIndex: dragging ? 3 : 1,
          background: dragging || isCurrent ? t.card : "transparent",
          boxShadow: dragging ? `0 12px 30px rgba(0,0,0,0.28), inset 0 0 0 1px ${t.border}` : isCurrent ? `inset 0 0 0 1px ${t.border}` : "none",
          transform: dragging ? `translateY(${d!.dy}px) scale(1.02)` : `translateY(${shift}px)`,
          transition: dragging || settling ? "box-shadow 0.15s" : "transform 0.18s cubic-bezier(.2,.7,.2,1), box-shadow 0.15s",
        }}
      >
        <AlbumArt title={dispName(song)} size={rowH - 20} active={isCurrent} playing={isCurrent && isPlaying} customPhoto={meta[song.id]?.customPhoto} songPath={song.uri} albumId={song.albumId} T={t} />
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "center" }}>
          <span style={{ fontSize: rowTitle, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: isCurrent ? t.accent : t.text }}>{dispName(song)}</span>
          <span style={{ marginTop: 2, fontSize: rowSub, color: t.textSub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{dispArtist(song)}</span>
        </div>
        <div
          onPointerDown={e => startSongDrag(e, i)}
          onPointerMove={moveSongDrag}
          onPointerUp={endSongDrag}
          onPointerCancel={endSongDrag}
          onTouchStart={e => e.stopPropagation()}
          onMouseDown={e => e.stopPropagation()}
          onClick={e => e.stopPropagation()}
          aria-label={tr("Drag to move")}
          role="button"
          style={{ alignSelf: "stretch", display: "flex", alignItems: "center", padding: "0 14px 0 12px", color: dragging ? t.text : t.muted, touchAction: "none", cursor: dragging ? "grabbing" : "grab" }}
        >
          <svg width="14" height="18" viewBox="0 0 14 18" fill="currentColor" aria-hidden="true">
            <circle cx="3.5" cy="3" r="1.7"/><circle cx="10.5" cy="3" r="1.7"/>
            <circle cx="3.5" cy="9" r="1.7"/><circle cx="10.5" cy="9" r="1.7"/>
            <circle cx="3.5" cy="15" r="1.7"/><circle cx="10.5" cy="15" r="1.7"/>
          </svg>
        </div>
      </div>
    );
  };

  // What "Select all" covers: whichever detail list is open. Smart playlists are
  // computed, so songs cannot be pulled out of one, but every other action in
  // the bar still applies to them.
  // What App's tabs say inside a playlist.
  const openName = view === "smartDetail" ? activeSmartPlaylist?.name ?? null
    : view === "detail" || view === "addSongs" ? activePlaylist?.name ?? null
    : view === "group" ? openGroup?.name ?? null
    : view === "hidden" ? tr("Excluded folders")
    : null;
  useEffect(() => { onOpenName?.(openName); }, [openName, onOpenName]);

  const selectableIds = useMemo(
    () => (view === "group" ? groupSongs : activePlaylist ? playlistSongs : smartPlaylistSongs).map(s => s.id),
    [view, groupSongs, activePlaylist, playlistSongs, smartPlaylistSongs],
  );

  const filteredAddSongs = useMemo(() => {
    const q = addSearch.trim().toLowerCase();
    const matched = q
      ? songs.filter(s => dispName(s).toLowerCase().includes(q) || dispArtist(s).toLowerCase().includes(q))
      : songs;
    const sorted = [...matched].sort((a, b) => {
      if (addSort === "oldest")       return (a.dateAdded || 0) - (b.dateAdded || 0);
      if (addSort === "alphabetical") return dispName(a).localeCompare(dispName(b));
      if (addSort === "artist")       return (dispArtist(a) || "zzz").localeCompare(dispArtist(b) || "zzz");
      return (b.dateAdded || 0) - (a.dateAdded || 0); // newest, and the base order for favorites
    });
    // "Favorites" is a float-to-top rather than a filter, matching the Songs
    // page: you still see everything, the liked tracks just come first.
    return addSort === "favorites"
      ? [...sorted.filter(isLiked), ...sorted.filter(s => !isLiked(s))]
      : sorted;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [songs, meta, addSearch, addSort]);

  /** The rows in the picker that can actually be ticked (not already added). */
  const addSelectableIds = useMemo(
    () => filteredAddSongs.filter(s => !(activePlaylist?.songIds ?? []).includes(s.id)).map(s => s.id),
    [filteredAddSongs, activePlaylist],
  );
  const allAddSelected = addSelectableIds.length > 0 && addSelectableIds.every(id => selectedAdd.has(id));

  const inPlaylistSet = useMemo(
    () => new Set(activePlaylist?.songIds ?? []),
    [activePlaylist]
  );

  // ── Navigation ────────────────────────────────────────────────────────────
  // Back button always steps inward→outward through the sub-views first;
  // only once we're already at the root "list" view does it hand control
  // back to App (which slides the whole panel away to the Songs page).
  const goBack = useCallback(() => {
    // If we're picking songs, the back arrow cancels selection first.
    if (selectMode) { exitSelect(); return; }
    if (ordering) { endOrdering(); return; }
    if (view === "addSongs") {
      setSelectedAdd(new Set());
      setAddSearch("");
      setView("detail");
    } else if (view === "detail") {
      setActiveId(null);
      setView("list");
    } else if (view === "smartDetail") {
      setActiveSmartId(null);
      setView("list");
    } else if (view === "group" || view === "hidden") {
      setActiveGroup(null);
      setView("list");
    } else {
      onClose();
    }
  }, [view, onClose, selectMode, exitSelect, ordering]);

  /** Straight to the list of playlists, from however deep: App's
   *  "Playlists" tab inside a playlist, and a playlist swiped away. */
  const leaveToList = () => {
    exitSelect(); endOrdering(); setMenuSong(null); setRenamingId(null); setCreating(false);
    setSelectedAdd(new Set()); setAddSearch("");
    setActiveId(null); setActiveSmartId(null); setActiveGroup(null); setGroupPick(null); setAlbumEdit(false); setView("list");
  };
  // An open album whose songs went to the bin is gone: back to the list.
  useEffect(() => {
    if (view === "group" && activeGroup && !openGroup) leaveToList();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, activeGroup, openGroup]);
  // Another face picked on App's tab: back to its list, nothing left picked.
  const lastMode = useRef(mode);
  useEffect(() => {
    if (lastMode.current === mode) return;
    lastMode.current = mode;
    leaveToList();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);
  const lastListSignal = useRef(listSignal);
  useEffect(() => {
    if (listSignal === lastListSignal.current) return;
    lastListSignal.current = listSignal;
    leaveToList();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listSignal]);

  // ── Playlist CRUD ─────────────────────────────────────────────────────────
  const createPlaylist = useCallback(() => {
    const name = newName.trim();
    if (!name) return;
    const newPl: Playlist = {
      id:        Date.now().toString(),
      name,
      songIds:   [],
      createdAt: Date.now(),
    };
    onPlaylistsChange([...playlists, newPl]);
    setNewName("");
    setCreating(false);
    // Straight into it: the next thing anyone does with a new playlist is
    // put songs in it, and "+ Add" is on its card.
    openFreshRef.current = true;
    setActiveId(newPl.id);
    setView("detail");
  }, [newName, playlists, onPlaylistsChange]);

  const confirmRename = useCallback(() => {
    const name = renameDraft.trim();
    if (!name || !renamingId) { setRenamingId(null); return; }
    onPlaylistsChange(playlists.map(p =>
      p.id === renamingId ? { ...p, name } : p
    ));
    setRenamingId(null);
  }, [renameDraft, renamingId, playlists, onPlaylistsChange]);

  const deletePlaylist = useCallback((id: string) => {
    onPlaylistsChange(playlists.filter(p => p.id !== id));
    if (activeId === id) { setView("list"); setActiveId(null); }
    setConfirmDeleteId(null);
  }, [playlists, activeId, onPlaylistsChange]);

  /** "Add to playlist" from a row's ⋮ menu. Silently ignores duplicates. */
  const addSongToPlaylist = useCallback((playlistId: string, songId: string) => {
    onPlaylistsChange(playlists.map(p =>
      p.id === playlistId && !p.songIds.includes(songId)
        ? { ...p, songIds: [...p.songIds, songId] }
        : p
    ));
  }, [playlists, onPlaylistsChange]);

  /** "New playlist" from a row's ⋮ menu — starts with just this song. */
  const createPlaylistWithSong = useCallback((name: string, songId: string) => {
    onPlaylistsChange([...playlists, {
      id:        Date.now().toString(),
      name,
      songIds:   [songId],
      createdAt: Date.now(),
    }]);
  }, [playlists, onPlaylistsChange]);

  const removeFromPlaylist = useCallback((songId: string) => {
    if (!activePlaylist) return;
    onPlaylistsChange(playlists.map(p =>
      p.id === activePlaylist.id
        ? { ...p, songIds: p.songIds.filter(id => id !== songId) }
        : p
    ));
  }, [activePlaylist, playlists, onPlaylistsChange]);

  const removeManyFromPlaylist = useCallback((ids: Set<string>) => {
    if (!activePlaylist || ids.size === 0) return;
    onPlaylistsChange(playlists.map(p =>
      p.id === activePlaylist.id
        ? { ...p, songIds: p.songIds.filter(id => !ids.has(id)) }
        : p
    ));
  }, [activePlaylist, playlists, onPlaylistsChange]);

  const addSelectedSongs = useCallback(() => {
    if (!activePlaylist) return;
    const existing = new Set(activePlaylist.songIds);
    const toAdd = [...selectedAdd].filter(id => !existing.has(id));
    onPlaylistsChange(playlists.map(p =>
      p.id === activePlaylist.id
        ? { ...p, songIds: [...p.songIds, ...toAdd] }
        : p
    ));
    setSelectedAdd(new Set());
    setAddSearch("");
    setView("detail");
  }, [activePlaylist, selectedAdd, playlists, onPlaylistsChange]);

  const toggleAddSelection = useCallback((songId: string) => {
    setSelectedAdd(prev => {
      const next = new Set(prev);
      if (next.has(songId)) next.delete(songId); else next.add(songId);
      return next;
    });
  }, []);

  // ── Cover photo ───────────────────────────────────────────────────────────
  // The picked photo waits here until it has been cropped.
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const pickCoverPhoto = useCallback(() => {
    coverInputRef.current?.click();
  }, []);

  const onCoverFileChosen = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow picking the same file again later
    if (!file || !activePlaylist) return;
    readCoverPhoto(file, CROP_SOURCE_PX).then(setCropSrc).catch(() => {});
  }, [activePlaylist]);

  const keepCroppedCover = (dataUrl: string) => {
    setCropSrc(null);
    if (!activePlaylist) return;
    onPlaylistsChange(playlists.map(p =>
      p.id === activePlaylist.id ? { ...p, coverPhoto: dataUrl } : p
    ));
  };

  const removeCoverPhoto = useCallback(() => {
    if (!activePlaylist) return;
    onPlaylistsChange(playlists.map(p =>
      p.id === activePlaylist.id ? { ...p, coverPhoto: undefined } : p
    ));
  }, [activePlaylist, playlists, onPlaylistsChange]);

  // ── Styles ────────────────────────────────────────────────────────────────
  const t = T;


  // The floating header's height, applied as a spacer INSIDE the scroller on
  // the list and in a playlist, and as padding OUTSIDE it in the add-songs
  // picker.
  //
  // It used to always be padding on this root element, which meant it could
  // never scroll away: folding the header on the Playlists tab left a band of
  // dead black across the top of the screen, where the Songs tab simply lets
  // its rows slide up under the collapsed logo. A playlist's card scrolls with
  // its songs, so it goes inside too. Only the add-songs picker keeps a sticky
  // header row (its search), which has to stay put below the floating card.
  const sticky       = view === "addSongs";
  const insetOutside = sticky ? topInset : 0;
  const insetInside  = sticky ? 0 : topInset;
  // One motion for everything the fold moves, matching CHROME_MOTION in App.
  // The root padding used to have no transition at all, so in a playlist the
  // whole view snapped to its new offset while the logo was still folding: that
  // was the glitchy jump. Spacers animate height, the root animates padding,
  // both on the same curve as the header itself.
  const FOLD_MOTION = "0.24s cubic-bezier(0.22, 1, 0.36, 1)";
  const insetTransition = animateInsets ? `height ${FOLD_MOTION}` : "none";
  // Scrolled down, the fold does not move the rows: the spacer changes at once
  // and the scroll position makes up for it. App is told first. That scroll is
  // the app's own, and read as the finger's it was a drag of the full fold:
  // unfolding folded the header again, which unfolded it again, and the screen
  // flickered between the two.
  const [bodyScrolled, setBodyScrolled] = useState(false);
  const prevInside = useRef(insetInside);
  useLayoutEffect(() => {
    const el = scrollBodyRef.current;
    const delta = insetInside - prevInside.current;
    prevInside.current = insetInside;
    if (!el || !delta || sticky || el.scrollTop <= 0) return;
    onInsetJump?.();
    el.scrollTop += delta;
  }, [insetInside, sticky, onInsetJump]);
  // Each view starts at its top. They share one scroller, so a playlist
  // opened from far down the list used to open scrolled down as far.
  const lastViewRef = useRef(view);
  useLayoutEffect(() => {
    const el = scrollBodyRef.current;
    const was = lastViewRef.current;
    lastViewRef.current = view;
    const back = view === "list" && (was === "detail" || was === "smartDetail" || was === "group");
    if (el && back && listScrollRef.current > 0) {
      const top = Math.min(listScrollRef.current, el.scrollHeight - el.clientHeight);
      listScrollRef.current = 0;
      if (Math.abs(el.scrollTop - top) > 1) { onAutoScroll?.(); el.scrollTop = top; }
    } else if (el && el.scrollTop > 0) el.scrollTop = 0;
    // Back from a playlist, folder or album: the list comes up the way the
    // songs came up when it opened, instead of being there all at once.
    if (el && back && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      const box = el.getBoundingClientRect();
      const ease = "cubic-bezier(0.22, 1, 0.36, 1)";
      let i = 0;
      for (const item of Array.from(el.querySelectorAll<HTMLElement>(":scope > *, :scope > [data-list-body] > *"))) {
        const r = item.getBoundingClientRect();
        if (!r.height || r.bottom < box.top || r.top > box.bottom || item.getAttribute("aria-hidden") === "true") continue;
        item.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 200, delay: i * 18, easing: ease, fill: "backwards" });
        if (++i >= 10) break;
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, activeId, activeSmartId]);
  const rootTransition  = animateInsets ? `padding-top ${FOLD_MOTION}` : "none";

  // ── Opening a playlist ────────────────────────────────────────────────────
  // The card grows out of what was tapped (a playlist's row, an auto
  // playlist's card): drawn where it ends up, clipped to where the row was,
  // and the clip opens. The row's cover flies to the sleeve, the record
  // slides out of it, and the songs come up one after another. Measured here
  // and played with the Web Animations API, so none of it re-renders.
  const cardRef = useRef<HTMLDivElement | null>(null);
  const openFromRef = useRef<{ box: DOMRect; thumb: DOMRect | null } | null>(null);
  /** A playlist just made: there is no row yet, so its card comes up instead. */
  const openFreshRef = useRef(false);
  const openFrom = (row: Element, thumb?: Element | null) => {
    openFromRef.current = { box: row.getBoundingClientRect(), thumb: thumb?.getBoundingClientRect() ?? null };
    listScrollRef.current = scrollBodyRef.current?.scrollTop ?? 0;
  };
  // Where the list was scrolled to when something in it was opened: back
  // from it, you land there again instead of at the top (Caelan, 18 Dec).
  const listScrollRef = useRef(0);
  useLayoutEffect(() => {
    const from = openFromRef.current;
    const fresh = openFreshRef.current;
    openFromRef.current = null;
    openFreshRef.current = false;
    const card = cardRef.current;
    if ((!from && !fresh) || !card || (view !== "detail" && view !== "smartDetail" && view !== "group")) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const ease = "cubic-bezier(0.22, 1, 0.36, 1)";
    if (!from) {
      card.animate([{ opacity: 0, transform: "translateY(28px) scale(0.97)" }, { opacity: 1, transform: "none" }], { duration: 230, easing: ease });
      const d = card.querySelector<HTMLElement>("[data-disc]");
      if (d) d.animate([{ transform: `translateX(-${Math.round(d.offsetWidth / 2)}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 250, delay: 160, easing: ease, fill: "backwards" });
      return;
    }
    const c = card.getBoundingClientRect();
    const top = Math.min(Math.max(0, from.box.top - c.top), c.height - 48);
    const bottom = Math.max(0, c.bottom - from.box.bottom);
    const left = Math.max(0, from.box.left - c.left);
    const right = Math.max(0, c.right - from.box.right);
    card.animate(
      [{ clipPath: `inset(${top}px ${right}px ${bottom}px ${left}px round 14px)` }, { clipPath: "inset(0px 0px 0px 0px round 26px)" }],
      { duration: 250, easing: ease },
    );
    for (const el of Array.from(card.children) as HTMLElement[]) {
      if (el.querySelector("[data-sleeve]")) continue;
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay: 80, easing: "ease", fill: "backwards" });
    }
    const sleeve = card.querySelector<HTMLElement>("[data-sleeve]");
    if (sleeve && from.thumb && from.thumb.width > 0) {
      const sb = sleeve.getBoundingClientRect();
      const k = from.thumb.width / sb.width;
      sleeve.animate([
        { transform: `translate(${from.thumb.left - sb.left}px, ${from.thumb.top - sb.top}px) scale(${k})`, transformOrigin: "0 0" },
        { transform: "none", transformOrigin: "0 0" },
      ], { duration: 250, easing: ease });
    } else if (sleeve) {
      sleeve.animate([{ opacity: 0, transform: "scale(0.85)" }, { opacity: 1, transform: "none" }], { duration: 220, delay: 50, easing: ease, fill: "backwards" });
    }
    const disc = card.querySelector<HTMLElement>("[data-disc]");
    if (disc) disc.animate(
      [{ transform: `translateX(-${Math.round(disc.offsetWidth / 2)}px)`, opacity: 0 }, { transform: "none", opacity: 1 }],
      { duration: 250, delay: 180, easing: ease, fill: "backwards" },
    );
    let row = card.nextElementSibling as HTMLElement | null;
    if (row?.hasAttribute("data-rows-gap")) row = row.nextElementSibling as HTMLElement | null;
    for (let i = 0; row && i < 10; i++, row = row.nextElementSibling as HTMLElement | null) {
      if (row.hasAttribute("data-rows-gap")) break;
      row.animate([{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }], { duration: 200, delay: 110 + i * 21, easing: ease, fill: "backwards" });
    }
  }, [view, activeId, activeSmartId]);

  // ── The playlist's card ───────────────────────────────────────────────────
  // Everything above the songs in one card: the way back, the sleeve with its
  // record, the name, how many songs, Play all and Shuffle, and for a playlist
  // of your own, adding songs and deleting it. App's header (logo, tabs,
  // settings) floats above it on its own. The card scrolls away with the
  // songs. A render function rather than a component, like renderSongRow.
  const roundBtn: React.CSSProperties = {
    width: 38, height: 38, borderRadius: "50%", border: "none", background: t.dim, color: t.text,
    display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0, padding: 0,
  };
  const renderCard = ({ source, name, photo, icon, list, own, onDelete }: {
    source: string; name: string; photo?: string; icon: React.ReactNode; list: Song[];
    /** A playlist of your own: a photo to pick, a name to change, songs to add, and delete. */
    own: boolean;
    /** Not your own, yet it can go: an album (its songs to the bin). */
    onDelete?: () => void;
  }) => {
    const here = playingFrom === source;
    const empty = list.length === 0;
    const bigBtn = (primary: boolean): React.CSSProperties => ({
      flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
      height: 48, borderRadius: 16, fontSize: 15, fontWeight: 700, fontFamily: "inherit",
      background: primary ? t.accent : "transparent", color: primary ? t.playBtnFg : t.text,
      border: primary ? "none" : `1.5px solid ${t.border}`,
      cursor: empty ? "default" : "pointer", opacity: empty ? 0.4 : 1,
    });
    return (
      <div ref={cardRef} style={{
        margin: "4px 12px 8px", padding: "12px 14px 16px", borderRadius: 26,
        background: t.card, border: `1px solid ${t.border}`,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button onClick={goBack} aria-label={tr("Back")} style={roundBtn}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <span style={{ flex: 1 }} />
          {!empty && onSharePlaylist && (
            <button onClick={() => onSharePlaylist(name, list.filter(s => !s.isCut).map(s => s.id))} aria-label={tr("Share playlist")} style={roundBtn}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>
              </svg>
            </button>
          )}
          {own && list.length > 1 && (
            <button onClick={() => { onHaptic?.(); setOrdering(true); }} aria-label={tr("Reorder songs")} style={roundBtn}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M8 4v16M4 8l4-4 4 4M16 20V4M12 16l4 4 4-4"/>
              </svg>
            </button>
          )}
          {own && (
            <>
              <button
                onClick={() => { setSelectedAdd(new Set()); setAddSearch(""); setView("addSongs"); }}
                style={{ ...roundBtn, width: "auto", borderRadius: 19, padding: "0 14px", fontSize: 13.5, fontWeight: 700, fontFamily: "inherit" }}
              >
                {tr("+ Add")}
              </button>
              <button onClick={() => setConfirmDeleteId(activeId)} aria-label={tr("Delete")} style={{ ...roundBtn, color: "#e8445a" }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
                </svg>
              </button>
            </>
          )}
          {!own && onDelete && trashBtn(tr("Delete album"), onDelete)}
        </div>

        <div style={{ marginTop: 8 }}>
          <RecordSleeve
            photo={photo} icon={icon} size={148} T={t}
            playing={here} spinning={here && isPlaying}
            onPick={own ? pickCoverPhoto : undefined}
          />
        </div>

        <div style={{ textAlign: "center", marginTop: 18, padding: "0 6px" }}>
          {own && renamingId === activeId ? (
            <input
              autoFocus
              value={renameDraft}
              onChange={e => setRenameDraft(e.target.value)}
              onBlur={confirmRename}
              onKeyDown={e => { if (e.key === "Enter") confirmRename(); if (e.key === "Escape") setRenamingId(null); }}
              style={{ width: "100%", boxSizing: "border-box", textAlign: "center", background: "transparent", border: "none", borderBottom: `1.5px solid ${t.accent}`, color: t.text, fontSize: 22, fontWeight: 800, outline: "none", padding: "2px 0", fontFamily: "inherit" }}
            />
          ) : (
            <div
              onClick={own ? () => { setRenamingId(activeId); setRenameDraft(name); } : undefined}
              style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.2, letterSpacing: "-0.01em", color: t.text, overflowWrap: "anywhere", cursor: own ? "text" : "default" }}
            >
              {name}
            </div>
          )}
          <div style={{ fontSize: 13, color: t.muted, marginTop: 5, display: "flex", justifyContent: "center", gap: 8 }}>
            <span>{tn(list.length, "{n} song", "{n} songs")}</span>
            {own && photo && (
              <button onClick={() => setConfirmRemovePhoto(true)} style={{ background: "none", border: "none", padding: 0, color: t.muted, fontSize: 13, fontWeight: 600, textDecoration: "underline", cursor: "pointer", fontFamily: "inherit" }}>
                {tr("Remove photo")}
              </button>
            )}
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
          <button onClick={() => { if (!empty) onPlayPlaylist(list, false, source); }} disabled={empty} style={bigBtn(true)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
            {tr("Play All")}
          </button>
          <button onClick={() => { if (!empty) onPlayPlaylist(list, true, source); }} disabled={empty} style={bigBtn(false)}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/>
            </svg>
            {tr("Shuffle")}
          </button>
        </div>
      </div>
    );
  };
  const noteIcon = (
    <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>
    </svg>
  );

  // The list of playlists. A function so it can also be drawn, still and
  // untouchable, behind a playlist being swiped away (`ghost`).
  // ── Folders and albums ────────────────────────────────────────────────────
  // The same big card as a playlist (BigRow). A hold on a folder starts picking
  // folders, with Add to playlist, Play next and Hide (Caelan, 17 Dec).
  const lineOf = (s: Song) => { const a = dispArtist(s); return a ? `${a} - ${dispName(s)}` : dispName(s); };
  const playingAt = (src: string): "on" | "paused" | undefined =>
    playingFrom === src ? (isPlaying ? "on" : "paused") : undefined;
  const gPress = useRef<{ timer: ReturnType<typeof setTimeout> | null; x: number; y: number; held: boolean }>({ timer: null, x: 0, y: 0, held: false });
  const gStart = (key: string, x: number, y: number) => {
    // A new finger: the tap of the press before is no longer coming. Cleared
    // while picking too, or the first tap after a hold was swallowed when
    // the phone sent no tap for the hold itself (Caelan, 18 Dec).
    const p = gPress.current;
    p.held = false;
    if (groupPick) return;
    p.x = x; p.y = y;
    if (p.timer) clearTimeout(p.timer);
    p.timer = setTimeout(() => { p.timer = null; if (onSongsRef.current) return; p.held = true; onHaptic?.(); setGroupPick(new Set([key])); }, 500);
  };
  const gMove = (x: number, y: number) => {
    const p = gPress.current;
    if (p.timer && (Math.abs(x - p.x) > 8 || Math.abs(y - p.y) > 8)) { clearTimeout(p.timer); p.timer = null; }
  };
  const gEnd = () => { const p = gPress.current; if (p.timer) { clearTimeout(p.timer); p.timer = null; } };
  const groupPress = (key: string) => ({
    onTouchStart: (e: React.TouchEvent) => { lastTouchAt.current = Date.now(); gStart(key, e.touches[0].clientX, e.touches[0].clientY); },
    onTouchMove: (e: React.TouchEvent) => gMove(e.touches[0].clientX, e.touches[0].clientY),
    onTouchEnd: () => { lastTouchAt.current = Date.now(); gEnd(); },
    onMouseDown: (e: React.MouseEvent) => { if (Date.now() - lastTouchAt.current > 1000) gStart(key, e.clientX, e.clientY); },
    onMouseMove: (e: React.MouseEvent) => gMove(e.clientX, e.clientY),
    onMouseUp: gEnd,
    onMouseLeave: gEnd,
  });
  const togglePick = (key: string) => setGroupPick(prev => {
    const next = new Set(prev ?? []);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });
  const openGroupFrom = (e: React.MouseEvent<HTMLDivElement>, kind: "folder" | "album", key: string) => {
    openFrom(e.currentTarget, e.currentTarget.querySelector(":scope > div"));
    setActiveGroup({ kind, key });
    setView("group");
  };
  const pickedIds = () => folders.filter(g => groupPick?.has(g.key)).flatMap(g => g.songs.map(s => s.id));

  const emptyNote = (title: string, sub?: string) => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "48px 20px 40px", color: t.muted, textAlign: "center" }}>
      <div style={{ fontSize: 14, fontWeight: 600 }}>{title}</div>
      {sub && <div style={{ fontSize: 13, marginTop: 6, opacity: 0.6 }}>{sub}</div>}
    </div>
  );

  const renderFolders = (ghost: boolean) => (
    <>
      <div style={{ padding: "16px 22px 10px", fontSize: 15, fontWeight: 700, color: t.muted }}>{tr("Internal storage")}</div>
      {folders.length === 0 && emptyNote(tr("No folders with music"))}
      {folders.map(g => (
        <BigRow
          key={g.key}
          art={<FolderArt T={t} />}
          title={g.name}
          count={g.songs.length}
          lines={g.songs.slice(0, 2).map(lineOf)}
          playing={playingAt(`folder:${g.key}`)}
          picked={groupPick ? groupPick.has(g.key) : undefined}
          onClick={e => {
            if (gPress.current.held) { gPress.current.held = false; return; }
            if (groupPick) { togglePick(g.key); return; }
            openGroupFrom(e, "folder", g.key);
          }}
          press={ghost ? undefined : groupPress(g.key)}
          T={t}
        />
      ))}
      {!groupPick && (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "18px 20px 8px" }}>
          <div style={{ fontSize: 14, color: t.muted }}>{tr("Song not found?")}</div>
          <button
            onClick={() => setView("hidden")}
            style={{
              marginTop: 12, background: "transparent", color: t.text, border: `1.5px solid ${t.border}`, borderRadius: 22,
              padding: "10px 20px", fontSize: 14.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer",
            }}
          >
            {hiddenGroups.length > 0 ? tr("View excluded folders ({n})", { n: hiddenGroups.length }) : tr("View excluded folders")}
          </button>
        </div>
      )}
      <div style={{ height: groupPick ? 130 : bottomInset, transition: insetTransition }} aria-hidden="true" />
    </>
  );

  const renderAlbums = (ghost: boolean) => (
    <>
      {albumEdit ? (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 16px 10px 22px" }}>
          <span style={{ fontSize: 13.5, color: t.muted }}>{tr("Drag to move")}</span>
          <button
            onClick={() => { onHaptic?.(); setAlbumEdit(false); }}
            style={{ background: t.accent, color: t.playBtnFg, border: "none", borderRadius: 16, padding: "6px 14px", fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}
          >
            {tr("Done")}
          </button>
        </div>
      ) : <div style={{ height: 14 }} aria-hidden="true" />}
      {albums.length === 0 && emptyNote(tr("No albums yet"))}
      <div onTouchMove={alDrag ? alDragMove : undefined} onTouchEnd={alDrag ? alDragEnd : undefined} onTouchCancel={alDrag ? alDragEnd : undefined}>
      {albums.map((g, i) => (
        <BigRow
          key={g.key || "-"}
          rowRef={ghost ? undefined : el => { alRowRefs.current[i] = el; }}
          art={<AlbumDisc path={g.key ? g.songs[0]?.uri : undefined} albumId={g.key ? g.songs[0]?.albumId : undefined} photo={g.key ? meta[g.songs[0]?.id]?.customPhoto : undefined} T={t} />}
          title={g.name}
          count={g.songs.length}
          lines={g.songs.slice(0, 2).map(lineOf)}
          playing={albumEdit ? undefined : playingAt(`album:${g.key}`)}
          dim={alDrag?.from === i}
          lead={albumEdit && !ghost ? dragHandle(() => { alPressEnd(); setAlDrag({ from: i, over: i }); }) : undefined}
          trail={albumEdit && !ghost ? trashBtn(tr("Delete album"), () => onBinMany(g.songs.map(s => s.id))) : undefined}
          onClick={e => {
            if (alPress.current.held) { alPress.current.held = false; return; }
            if (albumEdit) return;
            openGroupFrom(e, "album", g.key);
          }}
          press={ghost || albumEdit ? undefined : {
            onTouchStart: e => alPressStart(e.touches[0].clientX, e.touches[0].clientY),
            onTouchMove: e => alPressMove(e.touches[0].clientX, e.touches[0].clientY),
            onTouchEnd: alPressEnd,
            onMouseDown: e => alPressStart(e.clientX, e.clientY),
            onMouseMove: e => alPressMove(e.clientX, e.clientY),
            onMouseUp: alPressEnd,
            onMouseLeave: alPressEnd,
          }}
          over={alDrag && alDrag.over === i && alDrag.from !== i ? (alDrag.from < i ? "below" : "above") : undefined}
          T={t}
        />
      ))}
      </div>
      <div style={{ height: bottomInset, transition: insetTransition }} aria-hidden="true" />
    </>
  );

  const renderList = (ghost: boolean) =>
    mode === "folders" ? renderFolders(ghost) : mode === "albums" ? renderAlbums(ghost) : renderPlaylists(ghost);

  const renderPlaylists = (ghost: boolean) => (
    <>
            {/* Auto playlists: always there, read-only, a 2×2 grid of cards.
                No heading and no row of buttons above them any more: the
                cards say what they are, Songs is a tap or a swipe away, and
                making a playlist sits with My playlists, where it lands. */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, padding: "14px 16px 8px" }}>
              {smartPlaylists.map(sp => {
                const count = sp.songIds.length;
                const cardStyle = SMART_CARD_STYLES[sp.id] ?? FALLBACK_SMART_STYLE;
                const playingHere = playingFrom === `smart:${sp.id}`;
                return (
                  <div
                    key={sp.id}
                    onClick={e => { openFrom(e.currentTarget); setActiveSmartId(sp.id); setView("smartDetail"); }}
                    style={{
                      position: "relative", height: 160, borderRadius: 16, padding: 16,
                      background: t.card, border: `1px solid ${playingHere ? t.accent : t.border}`,
                      color: t.text,
                      display: "flex", flexDirection: "column", justifyContent: "space-between",
                      cursor: "pointer", overflow: "hidden",
                    }}
                  >
                    {/* The icon is what distinguishes each card now that they
                        no longer carry a colour. */}
                    <div style={{ position: "absolute", top: 14, right: 14, opacity: 0.16, lineHeight: 0 }}>
                      {cardStyle.icon(64)}
                    </div>

                    <div style={{ position: "relative", fontSize: 16, fontWeight: 700, color: t.text, paddingRight: 46, lineHeight: 1.25 }}>
                      {sp.name}
                    </div>
                    <div style={{ position: "relative", fontSize: 12, fontWeight: 500, color: t.muted }}>
                      {tn(count, "{n} song", "{n} songs")}
                    </div>
                    {/* Playing from here: the same bars a playlist cover gets. */}
                    {playingHere && (
                      <div aria-label={tr("Playing from this playlist")} style={{
                        position: "absolute", right: 12, bottom: 12, width: 34, height: 34, borderRadius: 17,
                        background: t.accent, display: "flex", alignItems: "center", justifyContent: "center",
                      }}>
                        <PlayingBars size={34} color={t.playBtnFg} still={!isPlaying} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* User playlists */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 16px 4px" }}>
              <span style={{ fontSize: 11, color: t.muted, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase" }}>
                {tr("My playlists ({n})", { n: playlists.length })}
              </span>
              {/* Reorder where the layout button was (Caelan, 17 Dec); while
                  moving, Done takes the place of both. */}
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
              {playlists.length > 1 && !reordering && (
                <button
                  onClick={() => { onHaptic?.(); setReordering(true); }}
                  style={{
                    background: "transparent", color: t.text, border: `1px solid ${t.border}`, borderRadius: 16,
                    padding: "5px 13px", fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", flexShrink: 0,
                  }}
                >
                  {tr("Reorder")}
                </button>
              )}
              <button
                onClick={() => {
                  if (reordering) { onHaptic?.(); setReordering(false); return; }
                  setCreating(true); setNewName("");
                }}
                style={{
                  background: t.accent, color: t.playBtnFg, border: "none", borderRadius: 16, padding: "6px 14px",
                  fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", flexShrink: 0,
                }}
              >
                {reordering ? tr("Done") : tr("+ New playlist")}
              </button>
              </div>
            </div>
            {playlists.length === 0 && !creating ? (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "48px 20px 60px", color: t.muted, textAlign: "center" }}>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{tr("No playlists yet")}</div>
                <div style={{ fontSize: 13, marginTop: 6, opacity: 0.6 }}>{tr("Tap \"+ New playlist\" to make your first one")}</div>
              </div>
            ) : (
              /* One layout (Caelan, 17 Dec): the auto playlists' cards, two to a
                 line. Reorder, or a hold on a card, turns on moving: drag a card
                 onto the place it should go. Deleting is in the playlist itself. */
              <div
                onTouchMove={plDrag ? plDragMove : undefined}
                onTouchEnd={plDrag ? plDragEnd : undefined}
                onTouchCancel={plDrag ? plDragEnd : undefined}
                style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, padding: "10px 16px 8px" }}
              >
                {playlists.map((pl, i) => {
                  const count = pl.songIds.filter(id => songById.has(id)).length;
                  const playingHere = playingFrom === `pl:${pl.id}`;
                  const photo = pl.coverPhoto;
                  const isDragging = plDrag?.from === i;
                  const isOver = !!plDrag && plDrag.over === i && plDrag.from !== i;
                  return (
                    <div
                      key={pl.id}
                      ref={ghost ? undefined : el => { plRowRefs.current[i] = el; }}
                      onClick={e => {
                        if (plPress.current.held) { plPress.current.held = false; return; }
                        if (reordering) return;
                        openFrom(e.currentTarget); setActiveId(pl.id); setView("detail");
                      }}
                      onTouchStart={e => { if (!reordering) plPressStart(e.touches[0].clientX, e.touches[0].clientY); }}
                      onTouchMove={reordering ? undefined : e => plPressMove(e.touches[0].clientX, e.touches[0].clientY)}
                      onTouchEnd={reordering ? undefined : plPressEnd}
                      onTouchCancel={reordering ? undefined : plPressEnd}
                      onMouseDown={e => plPressStart(e.clientX, e.clientY)}
                      onMouseMove={e => plPressMove(e.clientX, e.clientY)}
                      onMouseUp={plPressEnd}
                      onMouseLeave={plPressEnd}
                      style={{
                        position: "relative", height: 160, borderRadius: 16, padding: 16,
                        background: photo ? `center/cover no-repeat url(${photo})` : t.card,
                        border: `1px solid ${isOver || (playingHere && !reordering) ? t.accent : t.border}`,
                        boxShadow: isOver ? `0 0 0 1px ${t.accent}` : "none",
                        opacity: isDragging ? 0.4 : 1,
                        color: photo ? "#ffffff" : t.text,
                        display: "flex", flexDirection: "column", justifyContent: "space-between",
                        cursor: reordering ? "default" : "pointer", overflow: "hidden", userSelect: "none",
                      }}
                    >
                      {photo ? (
                        // Dark at the top and bottom, so the name and the count read on any photo.
                        <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: "linear-gradient(rgba(0,0,0,0.55), rgba(0,0,0,0) 42%, rgba(0,0,0,0) 52%, rgba(0,0,0,0.6))" }} />
                      ) : (
                        <div aria-hidden="true" style={{ position: "absolute", top: 14, right: 14, opacity: 0.16, lineHeight: 0 }}>
                          <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke={t.text} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
                        </div>
                      )}
                      <div style={{
                        position: "relative", fontSize: 16, fontWeight: 700, lineHeight: 1.25, paddingRight: photo ? 0 : 46,
                        overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", wordBreak: "break-word",
                      }}>
                        {pl.name}
                      </div>
                      <div style={{ position: "relative", fontSize: 12, fontWeight: 500, color: photo ? "rgba(255,255,255,0.82)" : t.muted, paddingRight: 44 }}>
                        {tn(count, "{n} song", "{n} songs")}
                      </div>
                      {reordering ? (
                        // Moving is only by this handle (Caelan, 17 Dec): big
                        // enough for a thumb, and the rest of the card still
                        // scrolls the page.
                        <div
                          aria-label={tr("Drag to move")}
                          onTouchStart={e => { e.stopPropagation(); if (!ghost) { plPressEnd(); setPlDrag({ from: i, over: i }); } }}
                          onMouseDown={e => e.stopPropagation()}
                          onClick={e => e.stopPropagation()}
                          style={{
                            position: "absolute", right: 8, bottom: 8, width: 52, height: 52, borderRadius: 26,
                            background: photo ? "rgba(0,0,0,0.45)" : t.dim, color: photo ? "#ffffff" : t.text,
                            display: "flex", alignItems: "center", justifyContent: "center", touchAction: "none", cursor: "grab",
                          }}
                        >
                          <svg width="20" height="28" viewBox="0 0 14 18" fill="currentColor" aria-hidden="true">
                            <circle cx="3.5" cy="3" r="1.7"/><circle cx="10.5" cy="3" r="1.7"/>
                            <circle cx="3.5" cy="9" r="1.7"/><circle cx="10.5" cy="9" r="1.7"/>
                            <circle cx="3.5" cy="15" r="1.7"/><circle cx="10.5" cy="15" r="1.7"/>
                          </svg>
                        </div>
                      ) : playingHere ? (
                        <div aria-label={tr("Playing from this playlist")} style={{
                          position: "absolute", right: 12, bottom: 12, width: 34, height: 34, borderRadius: 17,
                          background: t.accent, display: "flex", alignItems: "center", justifyContent: "center",
                        }}>
                          <PlayingBars size={34} color={t.playBtnFg} still={!isPlaying} />
                        </div>
                      ) : count > 0 && (
                        <button
                          aria-label={tr("Play")}
                          onTouchStart={e => e.stopPropagation()}
                          onMouseDown={e => e.stopPropagation()}
                          onClick={e => { e.stopPropagation(); onPlayPlaylist(songsOf(pl), false, `pl:${pl.id}`); }}
                          style={{
                            position: "absolute", right: 12, bottom: 12, width: 34, height: 34, borderRadius: 17,
                            background: t.accent, border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0,
                          }}
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill={t.playBtnFg} aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            {/* The floating mini-player sits over the bottom of this list. The
                detail views already reserved room for it; the playlist list did
                not, so the last couple of playlists were unreachable unless you
                collapsed the player first. The transition matches the Songs
                list's padding-bottom so both tabs fold at the same rate. */}
            <div style={{ height: bottomInset, transition: insetTransition }} aria-hidden="true" />
    </>
  );

  return (
    <div style={{
      position:   "absolute", inset: 0,
      background: t.bg, color: t.text,
      display:    "flex", flexDirection: "column",
      paddingTop: insetOutside,
      transition: rootTransition,
      fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",
      userSelect: "none",
    }}>

      {/* Hidden file input for cover photo selection — triggered by pickCoverPhoto() */}
      <input
        ref={coverInputRef}
        type="file"
        accept="image/*"
        onChange={onCoverFileChosen}
        style={{ display: "none" }}
      />
      {/* On the page itself rather than in here: this view slides, and a
          fixed layer inside something that moves would move with it. */}
      {cropSrc && createPortal(
        <CropSheet src={cropSrc} T={t} onCancel={() => setCropSrc(null)} onUse={keepCroppedCover} />,
        document.body,
      )}

      {/* ── Header ──────────────────────────────────────────────────────── */}
      {/* The add-songs picker only. A playlist carries its back arrow, name
          and buttons in its own card, which scrolls with the songs, and the
          list of playlists needs none. */}
      {view === "addSongs" && !selectMode && (
        <div style={{
          display: "flex", alignItems: "center",
          padding: "14px 16px",
          borderBottom: `1px solid ${t.border}`,
          gap: 10, flexShrink: 0,
        }}>
          {/* Back / close */}
          <button
            onClick={goBack}
            style={{ background: "none", border: "none", color: t.muted, cursor: "pointer", padding: "4px 8px 4px 0", display: "flex", alignItems: "center", gap: 4 }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6"/>
            </svg>
          </button>

          <span style={{ flex: 1, fontSize: 18, fontWeight: 700 }}>{tr("Add songs")}</span>

          {view === "addSongs" && (
            <button
              onClick={addSelectedSongs}
              disabled={selectedAdd.size === 0}
              style={{
                background: selectedAdd.size > 0 ? t.accent : t.border,
                border: "none", borderRadius: 20,
                color: t.playBtnFg, padding: "6px 14px",
                fontSize: 13, fontWeight: 600,
                cursor: selectedAdd.size > 0 ? "pointer" : "default",
                flexShrink: 0, transition: "background 0.15s",
              }}
            >
              {selectedAdd.size > 0 ? tr("Add {n}", { n: selectedAdd.size }) : tr("Add")}
            </button>
          )}
        </div>
      )}

      {/* ── Search bar (add-songs view only) ────────────────────────────── */}
      {view === "addSongs" && (
        <div style={{ padding: "10px 16px", borderBottom: `1px solid ${t.border}`, flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", background: t.surface, borderRadius: 10, padding: "0 12px", height: 38, gap: 8, border: `1px solid ${t.border}` }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={t.muted} strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input
              autoFocus
              value={addSearch}
              onChange={e => setAddSearch(e.target.value)}
              placeholder={tr("Search songs or artists…")}
              style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: t.text, fontSize: 14 }}
            />
            {addSearch && (
              <button onClick={() => setAddSearch("")} style={{ background: "none", border: "none", color: t.muted, cursor: "pointer", padding: 2 }}>✕</button>
            )}
          </div>

          {/* Sort chips. A horizontal strip rather than a dropdown: there are
              only five, and one tap beats open-then-pick when you are hunting
              for songs to add. */}
          <div style={{ display: "flex", gap: 6, marginTop: 8, overflowX: "auto", scrollbarWidth: "none", WebkitOverflowScrolling: "touch" }}>
            {ADD_SORTS.map(opt => {
              const on = addSort === opt.id;
              return (
                <button
                  key={opt.id}
                  onClick={() => setAddSort(opt.id)}
                  style={{
                    flexShrink: 0, padding: "5px 12px", borderRadius: 16,
                    border: `1px solid ${on ? t.accent : t.border}`,
                    background: on ? t.accent : t.surface,
                    color: on ? t.playBtnFg : t.chipColor,
                    fontSize: 12.5, fontWeight: 600, cursor: "pointer",
                    fontFamily: "inherit", whiteSpace: "nowrap",
                  }}
                >
                  {tr(opt.label)}
                </button>
              );
            })}
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 8 }}>
            <span style={{ fontSize: 12, color: selectedAdd.size > 0 ? t.accent : t.muted, fontWeight: 600 }}>
              {selectedAdd.size > 0 ? tr("{n} selected", { n: selectedAdd.size }) : tn(filteredAddSongs.length, "{n} song", "{n} songs")}
            </span>
            <button
              onClick={() => setSelectedAdd(allAddSelected ? new Set() : new Set(addSelectableIds))}
              disabled={addSelectableIds.length === 0}
              style={{
                background: "none", border: "none", padding: "2px 0", fontFamily: "inherit",
                color: addSelectableIds.length === 0 ? t.muted : t.violet,
                fontSize: 12.5, fontWeight: 700,
                cursor: addSelectableIds.length === 0 ? "default" : "pointer",
                opacity: addSelectableIds.length === 0 ? 0.5 : 1,
              }}
            >
              {allAddSelected ? tr("Deselect all") : tr("Select all")}
            </button>
          </div>
        </div>
      )}

      {/* ── Scrollable content ──────────────────────────────────────────── */}
      <div
        ref={scrollBodyRef}
        onScroll={e => {
          cancelPress();
          const top = (e.target as HTMLDivElement).scrollTop;
          if ((top > 0) !== bodyScrolled) setBodyScrolled(top > 0);
          onBodyScroll?.(top);
          onWinScroll();
        }}
        style={{
          flex: 1, overflowY: "auto", WebkitOverflowScrolling: "touch", touchAction: "pan-y", overflowAnchor: "none",
          position: "relative", zIndex: 1,
        }}
      >
        {/* The header's height as a spacer INSIDE the scroller, so rows scroll up
            under the collapsed logo instead of leaving a dead band. Rendered
            unconditionally, even at height 0: a height transition cannot run on a
            node that is being removed, so unmounting it on a view change snapped
            this to zero while the root's padding was still easing in, which read
            as a double jump. */}
        <div style={{ height: insetInside, transition: bodyScrolled && !sticky ? "none" : insetTransition }} aria-hidden="true" />

        {/* ════ PLAYLIST LIST ════════════════════════════════════════════ */}
        {view === "list" && renderList(false)}

        {/* ════ PLAYLIST DETAIL (user playlist) ═══════════════════════════ */}
        {view === "detail" && activePlaylist && (
          <>
            {/* The card. Away while picking songs, so the page is the bar,
                the rows and the actions, as on Songs. */}
            {!selectMode && !ordering && renderCard({
              source: `pl:${activePlaylist.id}`, name: activePlaylist.name, photo: activePlaylist.coverPhoto,
              icon: noteIcon, list: playlistSongs, own: true,
            })}

            {playlistSongs.length === 0 ? (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "60px 20px", color: t.muted, textAlign: "center" }}>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{tr("No songs yet")}</div>
                <div style={{ fontSize: 12, marginTop: 6, opacity: 0.6 }}>{tr("Tap \"+ Add\" at the top to add songs")}</div>
              </div>
            ) : ordering ? (
              playlistSongs.map((song, idx) => renderOrderRow(song, idx))
            ) : (
              windowed(playlistSongs, (song, idx) => (
                <React.Fragment key={song.id}>{renderSongRow({ song, idx, list: playlistSongs, inPlaylist: true })}</React.Fragment>
              ))
            )}
            <div style={{ height: bottomInset, transition: insetTransition }} aria-hidden="true" />
          </>
        )}

        {/* ════ SMART PLAYLIST DETAIL (read-only) ══════════════════════════ */}
        {view === "smartDetail" && activeSmartPlaylist && (
          <>
            {!selectMode && renderCard({
              source: `smart:${activeSmartPlaylist.id}`, name: activeSmartPlaylist.name,
              icon: (SMART_CARD_STYLES[activeSmartPlaylist.id] ?? FALLBACK_SMART_STYLE).icon(52),
              list: smartPlaylistSongs, own: false,
            })}

            {smartPlaylistSongs.length === 0 ? (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "60px 20px", color: t.muted, textAlign: "center" }}>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{tr("Nothing here yet")}</div>
                <div style={{ fontSize: 12, marginTop: 6, opacity: 0.6 }}>
                  {activeSmartPlaylist.id === "favorites"      && tr("Double-tap a song to like it")}
                  {activeSmartPlaylist.id === "recentlyPlayed" && tr("Play a song and it'll show up here")}
                  {activeSmartPlaylist.id === "mostPlayed"     && tr("Play a song and it'll show up here")}
                  {activeSmartPlaylist.id === "lastAdded"      && tr("New songs will show up here")}
                </div>
              </div>
            ) : (
              windowed(smartPlaylistSongs, (song, idx) => (
                <React.Fragment key={song.id}>{renderSongRow({ song, idx, list: smartPlaylistSongs, inPlaylist: false })}</React.Fragment>
              ))
            )}
            <div style={{ height: bottomInset, transition: insetTransition }} aria-hidden="true" />
          </>
        )}

        {/* ════ FOLDER OR ALBUM (read-only) ════════════════════════════════ */}
        {view === "group" && activeGroup && (
          <>
            {renderCard({
              source: groupSource, name: openGroup?.name ?? "",
              // The same marks as the rows that open them, only bigger
              // (Caelan, 18 Dec: inside they were other icons).
              icon: (
                <div style={{ position: "absolute", inset: 0, borderRadius: 14, overflow: "hidden" }}>
                  {activeGroup.kind === "folder"
                    ? <FolderArt T={t} mark={112} />
                    : <AlbumDisc path={activeGroup.key ? groupSongs[0]?.uri : undefined} albumId={activeGroup.key ? groupSongs[0]?.albumId : undefined} photo={activeGroup.key && groupSongs[0] ? meta[groupSongs[0].id]?.customPhoto : undefined} T={t} mark={112} big />}
                </div>
              ),
              list: groupSongs, own: false,
              onDelete: activeGroup.kind === "album" && groupSongs.length ? () => onBinMany(groupSongs.map(x => x.id)) : undefined,
            })}
            {groupSongs.length === 0
              ? emptyNote(tr("Nothing here yet"))
              : windowed(groupSongs, (song, idx) => (
                <React.Fragment key={song.id}>{renderSongRow({ song, idx, list: groupSongs, inPlaylist: false, from: groupSource })}</React.Fragment>
              ))}
            <div style={{ height: bottomInset, transition: insetTransition }} aria-hidden="true" />
          </>
        )}

        {/* ════ HIDDEN FOLDERS ════════════════════════════════════════════ */}
        {view === "hidden" && (
          <>
            <div style={{ margin: "4px 12px 12px", padding: "12px 14px 16px", borderRadius: 26, background: t.card, border: `1px solid ${t.border}` }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <button onClick={goBack} aria-label={tr("Back")} style={roundBtn}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
                </button>
                <span style={{ fontSize: 20, fontWeight: 800, letterSpacing: "-0.01em" }}>{tr("Excluded folders")}</span>
              </div>
              <div style={{ fontSize: 13.5, color: t.muted, lineHeight: 1.45, marginTop: 12 }}>
                {tr("These folders stay on your phone, but MPTree leaves their songs out. Tap Include to bring a folder back.")}
              </div>
            </div>
            {hiddenGroups.length === 0 && emptyNote(tr("Nothing is excluded"), tr("Hold a folder to exclude it"))}
            {hiddenGroups.map(g => (
              <div key={g.key} style={{ position: "relative" }}>
                <BigRow art={<FolderArt T={t} />} title={g.name} count={g.songs.length} lines={g.songs.slice(0, 2).map(lineOf)} onClick={() => {}} T={t} />
                <button
                  onClick={() => onShowFolder?.(g.key)}
                  style={{
                    position: "absolute", right: 24, bottom: 22, background: t.accent, color: t.playBtnFg, border: "none", borderRadius: 16,
                    padding: "7px 14px", fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer",
                  }}
                >
                  {tr("Include")}
                </button>
              </div>
            ))}
            <div style={{ height: bottomInset, transition: insetTransition }} aria-hidden="true" />
          </>
        )}

        {/* ════ ADD SONGS VIEW ═══════════════════════════════════════════ */}
        {view === "addSongs" && <>
          {filteredAddSongs.length === 0 && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "60px 20px", color: t.muted, textAlign: "center" }}>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{tr("No songs found")}</div>
              <div style={{ fontSize: 12, marginTop: 6, opacity: 0.6 }}>{tr("Try a different search")}</div>
            </div>
          )}
          {filteredAddSongs.map(song => {
            const alreadyIn = inPlaylistSet.has(song.id);
            const isSelected = selectedAdd.has(song.id);
            return (
              <div
                key={song.id}
                onClick={() => { if (!alreadyIn) toggleAddSelection(song.id); }}
                style={{
                  display: "flex", alignItems: "center", gap: 12,
                  padding: "10px 16px",
                  background: isSelected ? t.violet + "18" : "transparent",
                  borderLeft: isSelected ? `3px solid ${t.violet}` : "3px solid transparent",
                  cursor: alreadyIn ? "default" : "pointer",
                  opacity: alreadyIn ? 0.45 : 1,
                  transition: "background 0.1s",
                }}
              >
                {/* Checkbox circle */}
                <div style={{
                  width: 22, height: 22, borderRadius: "50%", flexShrink: 0,
                  border: `2px solid ${isSelected ? t.violet : alreadyIn ? t.muted : t.border}`,
                  background: isSelected ? t.violet : "transparent",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  transition: "all 0.12s",
                }}>
                  {isSelected && (
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>
                  )}
                  {alreadyIn && !isSelected && (
                    <svg width="10" height="10" viewBox="0 0 24 24" fill={t.muted}><circle cx="12" cy="12" r="10"/></svg>
                  )}
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: t.text }}>{dispName(song)}</div>
                  <div style={{ fontSize: 12, color: t.muted, marginTop: 1 }}>{dispArtist(song)}</div>
                </div>

                {alreadyIn && <span style={{ fontSize: 11, color: t.muted, flexShrink: 0 }}>{tr("In playlist")}</span>}
              </div>
            );
          })}
          {/* Same reason as the playlist list: the mini-player floats over the
              bottom of this one too. */}
          <div style={{ height: bottomInset, transition: insetTransition }} aria-hidden="true" />
        </>}
      </div>

      {/* ── Long-press song action menu ──────────────────────────────────── */}
      {/* Rendered via a PORTAL to document.body. The playlists panel animates
          with a CSS transform, and a transformed ancestor hijacks position:
          fixed — descendants get positioned relative to the panel and trapped
          in its stacking context, which sits BELOW the mini-player. No z-index
          can fix that from inside; the menu must escape the panel's DOM. */}
      {/* ── Multi-select action bar (playlist detail) ───────────────────────
          The very same bar the Songs page uses, not a second one that looks
          similar. It previously offered exactly one action, which meant the
          gesture taught on one page did nothing familiar on the other. The two
          extra props are the difference a playlist actually justifies: pulling
          songs out of it, and the library removal that on the Songs page lives
          up in the header (there is no header button in here to carry it). */}
      {ordering && view === "detail" && createPortal(
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 110, background: t.bg, paddingTop: "env(safe-area-inset-top, 0px)" }}>
          <div style={{ height: SELECT_TOP_H, display: "flex", alignItems: "center", gap: 12, padding: "0 14px 0 16px" }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: "-0.01em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{tr("Reorder songs")}</div>
              <div style={{ fontSize: 12.5, color: t.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{tr("Drag a song by its handle to move it")}</div>
            </div>
            <button onClick={() => { onHaptic?.(); endOrdering(); }} style={{
              flexShrink: 0, height: 38, padding: "0 18px", borderRadius: 19, border: "none",
              background: t.accent, color: t.playBtnFg, fontSize: 14, fontWeight: 700, fontFamily: "inherit", cursor: "pointer",
            }}>
              {tr("Done")}
            </button>
          </div>
        </div>,
        document.body,
      )}

      {groupPick && view === "list" && mode === "folders" && createPortal(
        <GroupSelectBar
          count={groupPick.size}
          total={folders.length}
          onAdd={() => { const ids = pickedIds(); setGroupPick(null); onAddManyToPlaylist(ids); }}
          onPlayNext={() => { const ids = pickedIds(); setGroupPick(null); onPlayManyNext(ids); }}
          onHide={() => { const keys = [...groupPick]; setGroupPick(null); onHideFolders?.(keys); }}
          onAll={() => setGroupPick(new Set(folders.map(g => g.key)))}
          onNone={() => setGroupPick(new Set())}
          onClose={() => setGroupPick(null)}
          T={t}
        />,
        document.body,
      )}

      {selectMode && createPortal(
        <MultiSelectBar
          count={selectedIds.size}
          totalCount={selectableIds.length}
          allLiked={selectedIds.size > 0 && [...selectedIds].every(id => {
            const song = songs.find(x => x.id === id);
            return song ? isLiked(song) : false;
          })}
          onLikeAll={() => { onLikeMany([...selectedIds], true); }}
          onUnlikeAll={() => { onLikeMany([...selectedIds], false); }}
          onShuffleSelection={() => { const ids = [...selectedIds]; exitSelect(); onShuffleMany(ids); }}
          onAddToPlaylist={() => { onAddManyToPlaylist([...selectedIds]); }}
          onPlayNext={() => { const ids = [...selectedIds]; exitSelect(); onPlayManyNext(ids); }}
          onShare={() => { onShareMany([...selectedIds]); }}
          onBulkEdit={() => { onBulkEditMany([...selectedIds]); }}
          onRemoveFromPlaylist={activePlaylist
            ? () => { const ids = selectedIds; exitSelect(); removeManyFromPlaylist(ids); }
            : undefined}
          onDelete={() => { const ids = [...selectedIds]; exitSelect(); onBinMany(ids); }}
          single={(() => {
            // One song picked: everything its "⋮" menu has. Only Play leaves
            // the picking (Caelan, 21 Nov); out of the playlist and the bin
            // take the song off this list, so those go back too.
            const s = selectedIds.size === 1 ? songs.find(x => selectedIds.has(x.id)) : undefined;
            if (!s) return null;
            const leave = (then: () => void) => () => { exitSelect(); then(); };
            const list = view === "group" ? groupSongs : activePlaylist ? playlistSongs : smartPlaylistSongs;
            const source = view === "group" ? groupSource : activePlaylist ? `pl:${activeId}` : `smart:${activeSmartId}`;
            return {
              isLiked: isLiked(s),
              isNext: isNext?.(s),
              isRingtone: isRingtone?.(s),
              onPlay: leave(() => onPlaySong(s, list.length ? list : [s], source)),
              onPlayNext: () => onPlayNext(s),
              onAddToPlaylist: () => onAddManyToPlaylist([s.id]),
              onToggleLike: () => onToggleLike(s),
              onShare: () => onShareSong(s),
              onEditLyrics: () => onEditLyrics(s),
              onCut: () => onCutSong(s),
              onSetRingtone: () => onSetRingtone(s),
              onChangePhoto: () => onChangePhoto(s),
              onEdit: () => onEditSong(s),
              onRemoveFromPlaylist: activePlaylist ? leave(() => removeFromPlaylist(s.id)) : undefined,
              onBin: leave(() => onRemoveSong(s)),
            };
          })()}
          onSelectAll={() => setSelectedIds(new Set(selectableIds))}
          onClearAll={() => setSelectedIds(new Set())}
          onClose={exitSelect}
          T={t}
        />,
        document.body
      )}

      {/* ── Per-song action menu ──────────────────────────────────────────
          The same sheet the Songs page uses, plus "Remove from playlist" when
          the row belongs to a real (editable) playlist. Portalled out of the
          sliding page so it sits above the floating mini-player; into the app
          itself, not body, so the sheets it opens (App's, which stay inside
          the app) and the toasts come over it while it stays open. Only Play,
          out of the playlist and the bin close it: those last two take the
          song off this list (Caelan, 21 Nov). */}
      {menuSong && createPortal(
        <SongMenuSheet
          song={menuSong.song}
          dispName={dispName(menuSong.song)}
          dispArtist={dispArtist(menuSong.song)}
          customPhoto={meta[menuSong.song.id]?.customPhoto}
          isLiked={isLiked(menuSong.song)}
          isNext={isNext?.(menuSong.song)}
          isRingtone={isRingtone?.(menuSong.song)}
          playlists={playlists}
          onPlay={() => { const m = menuSong; setMenuSong(null); const list = m.inPlaylist ? playlistSongs : smartPlaylistSongs; onPlaySong(m.song, list.length ? list : [m.song], m.inPlaylist ? `pl:${activeId}` : `smart:${activeSmartId}`); }}
          onPlayNext={() => onPlayNext(menuSong.song)}
          onAddToPlaylist={id => addSongToPlaylist(id, menuSong.song.id)}
          onCreatePlaylistWithSong={name => createPlaylistWithSong(name, menuSong.song.id)}
          onEdit={() => onEditSong(menuSong.song)}
          onChangePhoto={() => onChangePhoto(menuSong.song)}
          onSetRingtone={() => onSetRingtone(menuSong.song)}
          onEditLyrics={() => onEditLyrics(menuSong.song)}
          onCut={() => onCutSong(menuSong.song)}
          onToggleLike={() => onToggleLike(menuSong.song)}
          onShare={() => onShareSong(menuSong.song)}
          onRemove={() => { onRemoveSong(menuSong.song); setMenuSong(null); }}
          onRemoveFromPlaylist={menuSong.inPlaylist
            ? () => { removeFromPlaylist(menuSong.song.id); setMenuSong(null); }
            : undefined}
          inPlaylistName={menuSong.inPlaylist ? activePlaylist?.name : undefined}
          onClose={() => setMenuSong(null)}
          T={t}
        />,
        document.querySelector<HTMLElement>("[data-app-shell]") ?? document.body
      )}

      {/* ── New playlist ──────────────────────────────────────────────────
          The floating card every other choice comes up in, along the bottom,
          over the list. The field has a line of its own and the buttons sit
          under it, so with large text on a wide phone nothing goes off the
          edge, as Create and the cross did when all three shared a row. */}
      {creating && createPortal(
        <div
          onClick={closeCreate}
          style={{ position: "fixed", inset: 0, background: t.overlayBg, opacity: createOut ? 0 : 1, transition: "opacity 0.26s ease", pointerEvents: createOut ? "none" : undefined, zIndex: 400, display: "flex", alignItems: "flex-end", padding: "0 12px calc(env(safe-area-inset-bottom, 0px) + 12px)", boxSizing: "border-box" }}
        >
          <div onClick={e => e.stopPropagation()} style={{
            ...floatCard(t), width: "100%", padding: 16,
            animation: createOut ? "none" : "mpCardUp 0.3s cubic-bezier(0.22, 1, 0.36, 1) both",
            transform: createOut ? "translateY(40px)" : "translateY(0)", opacity: createOut ? 0 : 1,
            transition: "transform 0.26s cubic-bezier(0.4, 0, 1, 1), opacity 0.22s ease",
          }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
              <span style={{ minWidth: 0, fontSize: 19, fontWeight: 800, color: t.text, letterSpacing: "-0.01em" }}>{tr("New playlist")}</span>
              <button onClick={closeCreate} aria-label={tr("Close")} style={cardCloseBtn(t)}><IC.Close /></button>
            </div>
            <input
              ref={createInputRef}
              value={newName}
              onChange={e => setNewName(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") createPlaylist(); if (e.key === "Escape") closeCreate(); }}
              placeholder={tr("Playlist name…")}
              style={{ display: "block", width: "100%", minWidth: 0, boxSizing: "border-box", marginTop: 14, background: t.inputBg, border: "none", borderRadius: 14, padding: "14px 16px", color: t.text, fontSize: 16, outline: "none", fontFamily: "inherit" }}
            />
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 14 }}>
              <button
                onClick={closeCreate}
                style={{ flex: "1 1 120px", minHeight: 48, padding: "12px 10px", border: "none", borderRadius: 16, background: t.dim, color: t.text, fontSize: 15, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}
              >
                {tr("Cancel")}
              </button>
              <button
                onClick={createPlaylist}
                disabled={!newName.trim()}
                style={{ flex: "1 1 120px", minHeight: 48, padding: "12px 10px", border: "none", borderRadius: 16, background: t.accent, color: t.playBtnFg, fontSize: 15, fontWeight: 700, cursor: newName.trim() ? "pointer" : "default", opacity: newName.trim() ? 1 : 0.45, fontFamily: "inherit" }}
              >
                {tr("Create")}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── Remove photo: asks first. It went at a tap before. */}
      {confirmRemovePhoto && activePlaylist?.coverPhoto && createPortal(
        <ConfirmSheet
          title={tr("Remove photo?")}
          body={tr("\"{name}\" gets its plain cover back. The photo itself stays on your phone.", { name: activePlaylist.name })}
          confirmLabel={tr("Remove photo")}
          onConfirm={() => { removeCoverPhoto(); setConfirmRemovePhoto(false); }}
          onCancel={() => setConfirmRemovePhoto(false)}
          preview={
            <span style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
              <span style={{ width: 48, height: 48, borderRadius: 10, background: `center/cover no-repeat url(${activePlaylist.coverPhoto})` }} />
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={t.muted} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
              <span style={{ width: 48, height: 48, borderRadius: 10, background: t.dim, color: t.muted, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
              </span>
            </span>
          }
          T={t}
        />,
        document.body
      )}

      {/* ── Delete playlist: asks first, in the same card as every other
          "are you sure?". Portalled: the panel is transformed, which would
          trap a fixed overlay inside it. */}
      {confirmDeleteId && createPortal(
        <ConfirmSheet
          title={tr("Delete playlist?")}
          body={tr("\"{name}\" will be deleted permanently. Your songs won't be affected.", { name: playlists.find(p => p.id === confirmDeleteId)?.name ?? "" })}
          confirmLabel={tr("Delete")}
          onConfirm={() => deletePlaylist(confirmDeleteId)}
          onCancel={() => setConfirmDeleteId(null)}
          T={t}
        />,
        document.body
      )}
    </div>
  );
};