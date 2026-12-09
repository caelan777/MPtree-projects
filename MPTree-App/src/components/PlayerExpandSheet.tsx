import { useState, useRef, useEffect, useLayoutEffect, useCallback, memo } from "react";
import { viewW, COLUMN_QUERY } from "../utils";
import { TAB_MS, TAB_MOTION, type T } from "../themes";
import { t, tn } from "../i18n";
import type { Song, PlayMode } from "../types";
import { AlbumArt } from "./AlbumArt";
import { PlayerArt } from "./PlayerArt";
import { Marquee } from "./Marquee";
import { Timeline } from "./Timeline";
import { useLook } from "../look";
import { IC } from "./Icons";
import { SongActionTiles, type SongActions } from "./MultiSelectBar";

/**
 * The blurred album-art wash behind the player.
 *
 * Two things make this affordable. It is memoised, because it depends on the
 * photo alone and the position ticker re-renders the sheet twice a second: it
 * used to be rebuilt on every one of those, and a 46px blur over a full-bleed
 * image is among the most expensive things a mobile GPU can be asked for.
 *
 * And the blur is done at quarter scale. Blur cost grows with area times radius,
 * so blurring a quarter-size image by a quarter of the radius and scaling the
 * result up costs roughly a sixteenth as much and looks the same: the output is
 * a smooth wash either way, and there is no detail left to lose.
 */
const Backdrop = memo(function Backdrop({ photo, sheetBg }: { photo?: string; sheetBg: string }) {
  if (!photo) return null;
  return (
    <div style={{
      position: "absolute", inset: 0, zIndex: 0, overflow: "hidden",
      borderRadius: "20px 20px 0 0", pointerEvents: "none",
      // Its own layer, and nothing inside can affect anything outside it.
      contain: "paint", willChange: "transform",
    }}>
      <img
        src={photo}
        alt=""
        // Drawn with the player, never a frame after it: a big picture is
        // otherwise left out of the first frames while it decodes.
        decoding="sync"
        style={{
          position: "absolute", top: "-15%", left: "-15%",
          width: "32.5%", height: "32.5%",
          transform: "scale(4)", transformOrigin: "top left",
          objectFit: "cover", filter: "blur(11.5px) saturate(1.4)",
          opacity: 0.42,
        }}
      />
      {/* Gradient scrim so text stays readable over the blur. */}
      <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, ${sheetBg}66 0%, ${sheetBg}cc 55%, ${sheetBg} 100%)` }} />
    </div>
  );
});

/** How far down "Next up" goes. A whole library can be the queue; past a few
 *  hundred songs nobody is reading the list any more. */
const MAX_UP_NEXT = 500;
/** Rows are added as you scroll rather than all at once: 500 rows, each with
 *  its own cover lookup, would make opening the list stutter. */
const FIRST_ROWS = 40;
const MORE_ROWS = 60;

/** The pill at the top of a sheet that says it can be pulled. */
function Handle({ T }: { T: T }) {
  return <div style={{ width: 36, height: 4, background: T.dim, borderRadius: 2, margin: "10px auto 0", flexShrink: 0 }} />;
}

// ─── PLAYER EXPAND SHEET ─────────────────────────────────────────────────────

type PlayerExpandSheetProps = {
  song: Song;
  dispName: string;
  dispArtist: string;
  customPhoto?: string;
  /** Album art (custom or embedded) used for the blurred backdrop. May equal
   *  customPhoto; separate so the caller controls when a backdrop is shown. */
  backdropPhoto?: string;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  playMode: PlayMode;
  /** Repeat the song that is on. */
  repeatOn: boolean;
  /** Repeat the whole queue. The repeat button goes round off, all, one. */
  repeatAll: boolean;
  isLiked: boolean;
  /** Current playback speed multiplier (1 = normal). */
  playbackSpeed: number;
  onPlaybackSpeedChange: (speed: number) => void;
  // Up Next
  upNextQueue?: Song[];
  playNextQueue?: string[];
  /** What the queue was drawn from ("All songs", a playlist's name), shown
   *  next to "Next up". Left out when there is nothing sensible to call it. */
  sourceLabel?: string;
  getDispName?: (s: Song) => string;
  getDispArtist?: (s: Song) => string;
  getCustomPhoto?: (s: Song) => string | undefined;
  onTogglePlay: () => void;
  onSkip: (dir: -1 | 1) => void;
  /** Shuffle and repeat each have a button, and each is on or off by itself. */
  onToggleShuffle: () => void;
  onToggleRepeat: () => void;
  onSeek: (ms: number) => void;
  onSeekStart: () => void;
  onSeekEnd: (ms: number) => void;
  onToggleLike: () => void;
  onRemove: () => void;
  onShare: () => void;
  /** "Skip" next to the next song: it goes to the end of the queue. */
  onSkipUpNext: () => void;
  /** A song in "Next up" moved by its handle: positions counted from the
   *  first song after the one that is on. */
  onQueueMove: (from: number, to: number) => void;
  /** A tap on a song in "Next up": it plays now, and the queue stays. */
  onPlayFromQueue: (song: Song) => void;
  /** The size of a row in Songs, so "Next up" rows match it. */
  rowSize?: { h: number; art: number; title: number; sub: number };
  /** The "⋮" on a row in "Next up". */
  onOpenSongMenu: (song: Song) => void;
  /** Lyrics saved for this song, if any. Their absence is what makes the Lyrics
   *  button offer to add some instead of showing an empty panel. */
  lyrics?: string;
  /** Stores pasted lyrics for this song (null clears them). Pasting happens in
   *  the card itself, where the record was, not on a page of its own. */
  onSaveLyrics?: (lyrics: string | null) => void;
  /** Opens a web search for this song's lyrics in the user's own browser. */
  onSearchLyrics?: () => void;
  /** What the "⋮" can do with this track. Its tiles open in the card, where the
   *  record was, the way the lyrics do. Lyrics is handled in here. */
  menuActions?: Omit<SongActions, "onEditLyrics">;
  /** A tap on the record of a song without a cover. */
  onNoCover?: () => void;
  /** A tap on the record: change the song's photo. */
  onChangePhoto?: () => void;
  /** The small button on the record: opens the record skins. Tapping the
   *  record itself still turns it between photo and record. */
  onClose: () => void;
  /** 0..1 while the mini-player drag is pulling the sheet up (null = normal). */
  dragProgress?: number | null;
  /** True while a released under-threshold drag is settling back down. */
  dragSettling?: boolean;
  /** Skip the enter keyframe (the drag already brought the sheet into place). */
  skipEnter?: boolean;
  /** The mini player's card on the screen when it was tapped or pulled:
   *  the big player grows out of it and shrinks back into it. */
  fromRect?: { top: number; left: number; right: number; bottom: number } | null;
  /** The close starts (its animation), so the mini player can come back with it. */
  onCloseStart?: () => void;
  /** The card starts to grow (the frame after it is drawn): the mini player
   *  starts moving then too, so the two move as one from the first frame. */
  onGrow?: () => void;
  /** The open player pulled down by this many pixels (0 when let go): the
   *  mini player, hidden on top of it, keeps to its top edge. */
  onCloseDrag?: (dy: number) => void;
  /** Where the sheet's top lies on the screen, measured as it opens. */
  onCardTop?: (top: number) => void;
  T: T;
};

export function PlayerExpandSheet({
  song, dispName, dispArtist, customPhoto, backdropPhoto,
  isPlaying, currentTime, duration, playMode, repeatOn, repeatAll, isLiked,
  playbackSpeed, onPlaybackSpeedChange,
  rowSize = { h: 68, art: 48, title: 15, sub: 13 },
  upNextQueue, playNextQueue = [], sourceLabel, getDispName, getDispArtist, getCustomPhoto,
  onTogglePlay, onSkip, onToggleShuffle, onToggleRepeat,
  onSeek, onSeekStart, onSeekEnd,
  onToggleLike, onRemove, onShare,
  onSkipUpNext, onQueueMove, onPlayFromQueue, onOpenSongMenu,
  lyrics, onSaveLyrics, onSearchLyrics, menuActions, onClose, onNoCover, onChangePhoto,
  dragProgress = null, dragSettling = false, skipEnter = false,
  fromRect = null, onCloseStart, onCardTop, onGrow, onCloseDrag,
  T,
}: PlayerExpandSheetProps) {
  // The record gives way to the words, and back. Tied to the song, so moving to
  // the next track always lands you on the record rather than the last song’s
  // lyrics.
  // The same goes for the menu and for pasting lyrics: all three take the
  // record's place in the card, and only one at a time.
  const [panelState, setPanelState] = useState<{ kind: "lyrics" | "paste" | "menu"; id: string } | null>(null);
  const panel = panelState && panelState.id === song.id ? panelState.kind : null;
  const lyricsOpen = panel === "lyrics" || panel === "paste";
  const hasLyrics = !!lyrics && lyrics.trim().length > 0;
  const openPanel = (kind: "lyrics" | "paste" | "menu" | null) => setPanelState(kind ? { kind, id: song.id } : null);

  // With no lyrics stored, the Lyrics button opens the paste box straight away.
  const toggleLyrics = () => openPanel(lyricsOpen ? null : hasLyrics ? "lyrics" : "paste");
  const toggleMenu = () => openPanel(panel === "menu" ? null : "menu");
  const panelBody = (full: boolean) =>
    panel === "menu" && menuActions ? (
      <MenuPanel title={full ? dispName : undefined} artist={dispArtist} onDone={() => openPanel(null)} T={T}
        actions={{ ...menuActions, onEditLyrics: () => openPanel(hasLyrics ? "lyrics" : "paste") }} />
    ) : panel === "paste" ? (
      <PastePanel key={song.id} full={full} current={lyrics} T={T}
        onSearch={onSearchLyrics}
        onCancel={() => openPanel(hasLyrics ? "lyrics" : null)}
        onSave={l => { onSaveLyrics?.(l); openPanel(l ? "lyrics" : null); }} />
    ) : (
      <LyricsPanel text={lyrics ?? ""} title={full ? dispName : undefined} artist={full ? dispArtist : undefined} onEdit={() => openPanel("paste")} T={T} />
    );

  // How the player shows what plays, and which timeline it has (Personalise,
  // the Player page). The ring needs the record to go round; with any other
  // style the line takes its place.
  const look = useLook();
  const timelineKind = look.timeline === "ring" && (look.playerStyle !== "record" || !!panel) ? "line" : look.timeline;

  const fmt = (ms: number) => {
    const s = Math.floor(ms / 1000);
    return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;
  };

  // ── Playback speed ────────────────────────────────────────────────────────
  const SPEED_STOPS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
  const cycleSpeed = () => {
    // Advance to the next stop, wrapping back to 1× after the top.
    let idx = SPEED_STOPS.findIndex(s => Math.abs(s - playbackSpeed) < 0.01);
    if (idx === -1) idx = SPEED_STOPS.indexOf(1);
    const next = SPEED_STOPS[(idx + 1) % SPEED_STOPS.length];
    onPlaybackSpeedChange(next);
  };
  const speedLabel = `${playbackSpeed}×`;

  /** The shuffle or the repeat button: coloured, with a dot under it, while
   *  on. Repeat this song wears a small 1. */
  const modeButton = (mode: "shuffle" | "repeat") => {
    const on = mode === "shuffle" ? playMode === "shuffle" : repeatOn || repeatAll;
    const tint = mode === "shuffle" ? T.violet : T.repeat;
    const label = mode === "shuffle" ? t("Shuffle") : repeatOn ? t("Repeat this song") : repeatAll ? t("Repeat all") : t("Repeat");
    return (
      <button
        onClick={mode === "shuffle" ? onToggleShuffle : onToggleRepeat}
        aria-pressed={on}
        aria-label={label}
        style={{ background: "transparent", border: "none", color: on ? tint : T.muted, cursor: "pointer", padding: 6, display: "flex", position: "relative" }}
      >
        {mode === "shuffle" ? <IC.Shuffle /> : <IC.Repeat />}
        {mode === "repeat" && repeatOn && (
          <span style={{ position: "absolute", top: 2, right: 0, minWidth: 13, height: 13, borderRadius: 7, background: tint, color: "#fff", fontSize: 9, fontWeight: 800, lineHeight: "13px", textAlign: "center" }}>1</span>
        )}
        {on && <span style={{ position: "absolute", bottom: 1, left: "50%", transform: "translateX(-50%)", width: 4, height: 4, borderRadius: "50%", background: tint }} />}
      </button>
    );
  };

  // ── The queue ─────────────────────────────────────────────────────────────
  const queue = upNextQueue ?? [];
  const curIdx = queue.findIndex(s => s.id === song.id);
  const upcoming = curIdx >= 0 ? queue.slice(curIdx + 1) : [];
  const listed = upcoming.slice(0, MAX_UP_NEXT - 1);
  const nextSong = upcoming[0] ?? null;
  const pinned = new Set(playNextQueue);

  const getName   = (s: Song) => getDispName   ? getDispName(s)   : s.title;
  const getArtist = (s: Song) => getDispArtist ? getDispArtist(s) : s.artist;
  const getPhoto  = (s: Song) => getCustomPhoto ? getCustomPhoto(s) : undefined;

  // ── Close with a slide-down animation ─────────────────────────────────────
  // `closing` swaps the CSS classes to the exit animations; the real onClose
  // (which unmounts us) fires when the slide finishes. Guarded so double-taps
  // during the animation don't call onClose twice.
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);

  // ── The mini player, grown ────────────────────────────────────────────────
  // The mini player IS the big player (Caelan, 21 Nov): the sheet starts as
  // the mini player's own card, solid all the way, and grows from there to its
  // full size, by a tap or under the finger; closing shrinks it back into the
  // card. The big player's insides come up as it grows (a veil of the sheet's
  // colour over them lifts), while the mini player's own fade on top of it
  // (App.tsx, miniPhase). The card is cut out of the sheet with clip-path, so
  // nothing in the player is moved or scaled. `grow` 0 is the card, 1 the sheet.
  const sheetRef = useRef<HTMLDivElement>(null);
  const [card, setCard] = useState<{ t: number; r: number; b: number; l: number } | null>(null);
  const [armed, setArmed] = useState(false);
  useLayoutEffect(() => {
    const el = sheetRef.current;
    if (!fromRect || (skipEnter && dragProgress === null) || !el) return;
    setCard({
      t: Math.max(0, Math.round(fromRect.top - el.offsetTop)),
      r: Math.max(0, Math.round(window.innerWidth - fromRect.right)),
      b: Math.max(0, Math.round(window.innerHeight - fromRect.bottom)),
      l: Math.max(0, Math.round(fromRect.left)),
    });
    // Where the sheet's top will be: the mini player moves up to it (App).
    onCardTop?.(el.offsetTop);
    // The card is drawn first, then it grows, one frame on.
    const first = requestAnimationFrame(() => { onGrow?.(); setArmed(true); });
    return () => cancelAnimationFrame(first);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const grow = dragProgress !== null ? dragProgress : closing || !armed ? 0 : 1;

  const animatedClose = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    onCloseStart?.();
    setTimeout(onClose, TAB_MS + 40); // just after the card shrinks, or .pes-sheet-out
  };

  // ── The "Next up" page ────────────────────────────────────────────────────
  // The full queue is a page of its own that comes up over the player when
  // you keep pushing upwards, and goes back down when you pull it at its top.
  const [upOpen, setUpOpen]   = useState(false);
  /** Pixels the page is pulled by a finger: up from closed, down from open. */
  const [upPull, setUpPull]   = useState(0);
  const [upSnap, setUpSnap]   = useState(false);
  const [rowsShown, setRowsShown] = useState(FIRST_ROWS);
  const listRef = useRef<HTMLDivElement>(null);
  const onListScroll = () => {
    const el = listRef.current;
    if (!el || rowsShown >= listed.length) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 900) setRowsShown(n => n + MORE_ROWS);
  };
  const openUpNext = () => {
    setUpSnap(true); setUpOpen(true); setUpPull(0);
    setTimeout(() => setUpSnap(false), TAB_MS + 20);
  };
  const closeUpNext = () => {
    setUpSnap(true); setUpOpen(false); setUpPull(0);
    setTimeout(() => setUpSnap(false), TAB_MS + 20);
  };

  // ── Drags ─────────────────────────────────────────────────────────────────
  // On the player, pulling down closes it from anywhere (not only the top
  // bar), and pushing up brings the "Next up" page. On that page, pulling
  // down while its list is at the top sends it back. A drag decides its
  // direction once, after the first few pixels, and then follows the finger.
  const [closeDragY, setCloseDragY] = useState(0);
  const [closeSnap, setCloseSnap]   = useState(false);
  // While the player is pulled down it is moved here, straight on the element.
  // It went through state, so the whole player was drawn again for every
  // touch, and the first moments of a pull stuttered (Caelan, 30 Nov).
  const [pulling, setPulling] = useState(false);
  const pullY   = useRef(0);
  const pullRaf = useRef(0);
  const scrimRef = useRef<HTMLDivElement>(null);
  const placePull = () => {
    pullRaf.current = 0;
    const el = sheetRef.current;
    if (el) el.style.transform = `translateY(${pullY.current}px)`;
    if (scrimRef.current) scrimRef.current.style.opacity = String(Math.max(0, 1 - pullY.current / (vh() * 0.7)));
    onCloseDrag?.(pullY.current);
  };
  useEffect(() => () => cancelAnimationFrame(pullRaf.current), []);
  /** `base`: where the sheet stood when it was grabbed (it can be on its way
   *  up). `trail`: the last moments of the finger, for how fast it let go. */
  const drag = useRef<{ y: number; x: number; t: number; mode: null | "close" | "up" | "back" | "none"; on: "player" | "page"; inList: boolean; base: number; trail: { y: number; t: number }[] } | null>(null);
  const playerRef = useRef<HTMLDivElement>(null);
  const vh = () => window.innerHeight || 800;

  const dragStart = (on: "player" | "page") => (e: React.TouchEvent) => {
    if (closingRef.current) return;
    const el = e.target as HTMLElement;
    // The timeline, the lyrics and a row's handle have drags of their own.
    if (el.closest("input, [data-own-drag]")) { drag.current = null; return; }
    drag.current = { y: e.touches[0].clientY, x: e.touches[0].clientX, t: Date.now(), mode: null, on, inList: !!el.closest("[data-up-list]"), base: 0, trail: [] };
    setCloseSnap(false);
  };
  const dragMove = (e: TouchEvent) => {
    const d = drag.current;
    if (!d || dragIdx !== null) return;
    d.trail.push({ y: e.touches[0].clientY, t: e.timeStamp });
    while (d.trail.length > 2 && e.timeStamp - d.trail[0].t > 100) d.trail.shift();
    const dy = e.touches[0].clientY - d.y;
    const dx = e.touches[0].clientX - d.x;
    if (d.mode === null) {
      if (Math.abs(dy) < 4 && Math.abs(dx) < 4) return;
      if (Math.abs(dx) > Math.abs(dy)) { d.mode = "none"; return; }
      if (d.on === "page") {
        // The handle and the title pull the page down wherever the list is;
        // only in the list itself does a downward drag scroll back first.
        const atTop = !d.inList || (listRef.current?.scrollTop ?? 0) <= 0;
        d.mode = dy > 0 && atTop ? "back" : "none";
      } else {
        const p = playerRef.current;
        const atTop = !p || p.scrollTop <= 0;
        const atBottom = !p || p.scrollTop + p.clientHeight >= p.scrollHeight - 2;
        d.mode = dy > 0 && atTop ? "close" : dy < 0 && atBottom ? "up" : "none";
      }
      if (d.mode !== "none") {
        // From where the finger is now: what it moved to show its direction
        // is not jumped to all at once.
        d.y = e.touches[0].clientY;
        if (d.mode === "close") {
          const m = sheetRef.current ? new DOMMatrixReadOnly(getComputedStyle(sheetRef.current).transform) : null;
          d.base = Math.max(0, m?.m42 ?? 0);
          pullY.current = d.base;
          if (sheetRef.current) sheetRef.current.style.transition = "none";
          if (scrimRef.current) scrimRef.current.style.transition = "none";
          placePull();
          setPulling(true);
        }
      }
    }
    if (d.mode === "none") return;
    // Ours: otherwise the browser takes the touch for scrolling, which ended
    // the pull after a moment (a cancel) and left the player where it was.
    if (e.cancelable) e.preventDefault();
    const by = e.touches[0].clientY - d.y;
    if (d.mode === "close") {
      pullY.current = Math.max(0, d.base + by);
      if (!pullRaf.current) pullRaf.current = requestAnimationFrame(placePull);
    }
    else if (d.mode === "up") setUpPull(Math.max(0, -by));
    else if (d.mode === "back") setUpPull(Math.max(0, by));
  };
  // Not through React: its touchmove is passive, and cannot keep a touch from
  // becoming a scroll.
  const pageRef = useRef<HTMLDivElement>(null);
  const moveNow = useRef(dragMove);
  useEffect(() => { moveNow.current = dragMove; });
  useEffect(() => {
    const on = (e: TouchEvent) => moveNow.current(e);
    const els = [playerRef.current, pageRef.current].filter((x): x is HTMLDivElement => !!x);
    for (const el of els) el.addEventListener("touchmove", on, { passive: false });
    return () => { for (const el of els) el.removeEventListener("touchmove", on); };
  }, []);
  const dragEnd = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.mode || d.mode === "none") return;
    // A quick flick counts as much as a long drag.
    // Its speed as it let go, not over the whole pull: a short pause before
    // the flick used to make it not count.
    const moved = d.mode === "close" ? pullY.current : upPull;
    const first = d.trail[0], last = d.trail[d.trail.length - 1];
    const speed = first && last && last.t > first.t ? (last.y - first.y) / (last.t - first.t) : 0;
    const away = d.mode === "up" ? -speed : speed;
    const flick = moved > 16 && away > 0.35;
    if (d.mode === "close") {
      cancelAnimationFrame(pullRaf.current);
      placePull();
      setPulling(false);
      const motion = card ? `clip-path ${TAB_MOTION}, transform ${TAB_MOTION}` : `transform ${TAB_MOTION}`;
      if (sheetRef.current) sheetRef.current.style.transition = motion;
      if (scrimRef.current) scrimRef.current.style.transition = `opacity ${TAB_MS}ms linear`;
      // Pulled back up at the end: it stays open, however far it was.
      if ((pullY.current > vh() * 0.12 && away > -0.35) || flick) {
        if (closingRef.current) return;
        closingRef.current = true;
        onCloseStart?.();
        if (card) {
          // From where the finger let go back into the mini player's card,
          // the same way a tap closes it (Caelan, 21 Nov).
          setClosing(true);
          setCloseDragY(0);
        } else {
          setCloseSnap(true);
          setCloseDragY(vh());       // glide the rest of the way down
        }
        setTimeout(onClose, TAB_MS + 40); // just after, never mid-way
      } else {
        setCloseSnap(true);
        setCloseDragY(0);            // snap back up
        // By hand too: to React it never left its place.
        if (sheetRef.current) sheetRef.current.style.transform = "translateY(0px)";
        if (scrimRef.current) scrimRef.current.style.opacity = "1";
        onCloseDrag?.(0);
        setTimeout(() => setCloseSnap(false), TAB_MS + 20);
      }
    } else if (d.mode === "up") {
      if (upPull > vh() * 0.08 || flick) openUpNext(); else closeUpNext();
    } else if (d.mode === "back") {
      if (upPull > vh() * 0.1 || flick) closeUpNext(); else openUpNext();
    }
  };

  // ── Moving a song by its handle ───────────────────────────────────────────
  // The handle alone starts a drag, so a row can still be scrolled past and
  // tapped. While a drag is on, the list does not scroll under the finger.
  const [dragIdx,     setDragIdx]     = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);

  const onHandleTouchStart = (i: number) => (e: React.TouchEvent) => {
    e.stopPropagation();
    setDragIdx(i);
    setDragOverIdx(i);
  };
  const onListTouchMove = (e: React.TouchEvent) => {
    if (dragIdx === null) return;
    e.stopPropagation();
    const y = e.touches[0].clientY;
    for (let j = 0; j < itemRefs.current.length; j++) {
      const el = itemRefs.current[j];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (y >= r.top && y <= r.bottom) { setDragOverIdx(j); break; }
    }
  };
  const onListTouchEnd = (e: React.TouchEvent) => {
    if (dragIdx === null) return;
    e.stopPropagation();
    if (dragOverIdx !== null && dragIdx !== dragOverIdx) onQueueMove(dragIdx, dragOverIdx);
    setDragIdx(null);
    setDragOverIdx(null);
  };

  const isDraggingOpen  = dragProgress !== null && !dragSettling;
  const isDraggingClose = pulling;
  // Live transform: opening drag positions by progress; closing drag by pixels.
  const sheetTransform =
    dragProgress !== null ? `translateY(${Math.round((1 - dragProgress) * 100)}%)` :
    pulling ? `translateY(${pullY.current}px)` :
    (closeDragY > 0 || closeSnap) ? `translateY(${Math.round(closeDragY)}px)` : undefined;
  // The dim over the list. Only the dim fades: the player itself never does
  // (Caelan, 21 Nov: the mini player IS the big one, solid all the way).
  const scrimOpacity =
    dragProgress !== null ? dragProgress
    : closing ? 0
    : pulling || closeDragY > 0 ? Math.max(0, 1 - (pulling ? pullY.current : closeDragY) / (vh() * 0.7))
    : card && !armed ? 0
    : 1;
  // Where the "Next up" page stands: off the bottom when closed, pulled up by
  // the finger, at the top when open, pulled down by the finger.
  const upTransform = upOpen
    ? `translateY(${Math.round(upPull)}px)`
    : `translateY(calc(100% - ${Math.round(upPull)}px))`;
  const upMoving = drag.current?.mode === "up" || drag.current?.mode === "back";

  // The record at the size it always had. The player is as tall as what it
  // holds, so nothing is stretched to fill a screen.
  const winW = typeof window !== "undefined" ? viewW() : 375;
  // Sideways on a phone the record goes left of the title and the controls,
  // sized to the height there is, so the whole player fits on the screen.
  const land = typeof window !== "undefined" && !!window.matchMedia?.(COLUMN_QUERY).matches;
  const discSize = land ? Math.max(140, Math.min(230, window.innerHeight - 150)) : Math.min(268, winW - 84);
  // Height of the record and title together, so the lyrics can take exactly
  // that room: opening them moves nothing else in the card.
  // Watched, not read: reading offsetHeight in a ref that ran on every render
  // made the browser lay out the whole page in the middle of each one, and
  // that was the longest piece of Personalise's first opening (9 Dec). A
  // ResizeObserver is told after the layout the frame does anyway.
  const [topH, setTopH] = useState(0);
  const topWatch = useRef<ResizeObserver | null>(null);
  const measureTop = useCallback((el: HTMLDivElement | null) => {
    topWatch.current?.disconnect();
    topWatch.current = null;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(entries => {
      const box = entries[0]?.borderBoxSize?.[0];
      const h = Math.round(box ? box.blockSize : el.getBoundingClientRect().height);
      // Sideways the box is "display: contents" and has no height of its own.
      if (h > 0) setTopH(h);
    });
    ro.observe(el, { box: "border-box" });
    topWatch.current = ro;
  }, []);
  useEffect(() => () => topWatch.current?.disconnect(), []);

  /** One part of the bar under the player. The bar is drawn like a segmented
   *  control: a rounded track, the parts inside it rounded on their outer
   *  side only. */
  const barPart = (key: string, label: string, on: boolean, onClick: () => void, body: React.ReactNode, at: "first" | "mid" | "last") => (
    <button
      key={key}
      onClick={onClick}
      aria-label={label}
      aria-pressed={on || undefined}
      style={{
        flex: 1, minWidth: 0, height: 48,
        borderRadius: at === "first" ? "24px 10px 10px 24px" : at === "last" ? "10px 24px 24px 10px" : 10,
        background: on ? T.accent : T.dim,
        color: on ? T.playBtnFg : T.text,
        border: "none", cursor: "pointer", fontFamily: "inherit",
        display: "flex", alignItems: "center", justifyContent: "center",
        transition: "background 0.15s, color 0.15s",
      }}
    >
      {body}
    </button>
  );

  /** A row on the "Next up" page. Square edged: only the song that is on is
   *  drawn as a rounded tile, so it stands out from the flat list under it. */
  const queueRow = (s: Song, i: number) => {
    const name = getName(s);
    const isDragging = dragIdx === i;
    const isOver = dragIdx !== null && dragOverIdx === i && dragIdx !== i;
    return (
      <div
        key={`${s.id}:${i}`}
        ref={el => { itemRefs.current[i] = el; }}
        onClick={() => { if (dragIdx === null) onPlayFromQueue(s); }}
        style={{
          display: "flex", alignItems: "center", gap: 12,
          height: rowSize.h, padding: "0 8px 0 4px", cursor: "pointer",
          opacity: isDragging ? 0.4 : 1,
          boxShadow: isOver ? `inset 0 ${dragIdx! < i ? -2 : 2}px 0 ${T.accent}` : "none",
          transition: "opacity 0.12s",
        }}
      >
        <div
          data-own-drag=""
          onTouchStart={onHandleTouchStart(i)}
          onClick={e => e.stopPropagation()}
          aria-label={t("Drag to move")}
          style={{ color: T.muted, display: "flex", flexShrink: 0, padding: "12px 8px 12px 12px", touchAction: "none", cursor: "grab" }}
        >
          <svg width="14" height="18" viewBox="0 0 14 18" fill="currentColor" aria-hidden="true">
            <circle cx="3.5" cy="3" r="1.7"/><circle cx="10.5" cy="3" r="1.7"/>
            <circle cx="3.5" cy="9" r="1.7"/><circle cx="10.5" cy="9" r="1.7"/>
            <circle cx="3.5" cy="15" r="1.7"/><circle cx="10.5" cy="15" r="1.7"/>
          </svg>
        </div>
        <AlbumArt title={name} size={rowSize.art} customPhoto={getPhoto(s)} songPath={s.uri} albumId={s.albumId} T={T} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: rowSize.title, fontWeight: 600, color: T.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {name}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 2 }}>
            {pinned.has(s.id) && (
              <span style={{ fontSize: 9, fontWeight: 700, color: T.textSub, background: T.dim, borderRadius: 4, padding: "1px 5px", letterSpacing: "0.04em", flexShrink: 0 }}>
                {t("NEXT")}
              </span>
            )}
            <span style={{ fontSize: rowSize.sub, color: T.textSub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {getArtist(s)}
            </span>
          </div>
        </div>
        <button
          onClick={e => { e.stopPropagation(); onOpenSongMenu(s); }}
          aria-label={t("More options for {name}", { name })}
          style={{ background: "transparent", border: "none", color: T.muted, cursor: "pointer", padding: 8, display: "flex", flexShrink: 0 }}
        >
          <IC.Dots />
        </button>
      </div>
    );
  };

  const countLine = upcoming.length === 0
    ? t("Nothing lined up after this song.")
    : tn(upcoming.length, "{n} song lined up.", "{n} songs lined up.");

  return (
    <div
      style={{ position: "fixed", inset: 0, zIndex: 400 }}
      onClick={() => { if (upOpen) closeUpNext(); else animatedClose(); }}
    >
      <div aria-hidden="true" ref={scrimRef}
        className={fromRect || closing || dragProgress !== null || skipEnter ? "pes-scrim" : "pes-scrim pes-overlay-in"}
        style={{
          position: "absolute", inset: 0, background: T.overlayBg, opacity: scrimOpacity,
          transition: isDraggingOpen || isDraggingClose || (card && !armed) ? "none" : `opacity ${TAB_MS}ms linear`,
        }} />
      <style href="mp-player" precedence="mp">{`
        @keyframes pesSlideUp   { from { transform: translateY(100%); } to { transform: translateY(0); } }
        @keyframes pesSlideDown { from { transform: translateY(0); } to { transform: translateY(100%); } }
        @keyframes pesFadeIn    { from { opacity: 0; } to { opacity: 1; } }
        /* Enter animations use fill-mode "backwards", NOT "both". With "both"
           the finished animation keeps asserting transform/opacity forever,
           which outranks the inline styles the drag-to-close writes — so a
           sheet opened by TAP could not be dragged back down. "backwards"
           hands control back once the animation ends. The exit animations do
           need "both" to hold their final state until unmount. */
        .pes-overlay-in  { animation: pesFadeIn ${TAB_MS}ms linear backwards; }
        .pes-sheet-in    { animation: pesSlideUp ${TAB_MOTION} backwards; }
        .pes-sheet-out   { animation: pesSlideDown ${TAB_MOTION} both; }
        @media (prefers-reduced-motion: reduce) {
          .pes-overlay-in, .pes-sheet-in, .pes-sheet-out { animation: none; }
          .pes-grow, .pes-scrim { transition: none !important; }
        }
      `}</style>
      {/* A sheet from the bottom, as tall as the player needs, with the list
          dimmed above it. Never taller than the screen under the status bar
          (the WebView runs edge to edge); on a short screen it scrolls. */}
      <div
        ref={sheetRef}
        className={
          card ? "pes-grow"
          : closing ? "pes-sheet-out"
          : dragProgress !== null || skipEnter || fromRect ? undefined
          : "pes-sheet-in"}
        onClick={e => e.stopPropagation()}
        style={{
          position: "absolute", left: 0, right: 0, bottom: 0,
          maxHeight: "calc(100% - env(safe-area-inset-top, 0px) - 8px)",
          display: "flex", flexDirection: "column",
          background: T.sheetBg,
          borderRadius: "20px 20px 0 0",
          overflow: "hidden",
          // Out of the mini player's card (see `grow`); before the card is
          // measured, the whole sheet is held to nothing so it never flashes.
          ...(card ? {
            // The whole sheet sits lower by what is left of the card's top, so
            // the player inside moves up with the card's top edge (the mini
            // player is that top); the clip cuts the card's sides and bottom.
            clipPath: grow >= 1
              ? "inset(0px 0px 0px 0px round 20px 20px 0px 0px)"
              : `inset(0px ${Math.round(card.r * (1 - grow))}px ${Math.round((card.b + card.t) * (1 - grow))}px ${Math.round(card.l * (1 - grow))}px round ${Math.round(22 - 2 * grow)}px)`,
          } : fromRect && !(skipEnter && dragProgress === null) ? { clipPath: "inset(100% 0px 0px 0px)" } : null),
          transform: card && !(pulling || closeDragY > 0 || closeSnap) ? `translateY(${Math.round(card.t * (1 - grow))}px)` : sheetTransform,
          // The card itself is drawn at once; only from there on does it move.
          transition: isDraggingOpen || isDraggingClose || (card && !armed && dragProgress === null) ? "none"
            // Closing is opening backwards, both as quick as a tab switch
            // (Caelan, 21 Nov).
            : card ? `clip-path ${TAB_MOTION}, transform ${TAB_MOTION}`
            : `transform ${TAB_MOTION}`,
        }}
      >
        <Backdrop photo={backdropPhoto} sheetBg={T.sheetBg} />
        {/* The veil: the sheet's colour over the player while it is still the
            card, lifting as it grows, so the card is solid from the start. */}
        {card && (
          <div aria-hidden="true" style={{
            position: "absolute", inset: 0, zIndex: 30, pointerEvents: "none", background: T.sheetBg,
            opacity: dragProgress !== null ? Math.max(0, 1 - dragProgress * 2) : grow >= 1 ? 0 : 1,
            transition: isDraggingOpen ? "none" : `opacity ${TAB_MS}ms linear`,
          }} />
        )}

        {/* ── The player ─────────────────────────────────────────────────── */}
        <div
          ref={playerRef}
          onTouchStart={dragStart("player")}
          onTouchEnd={dragEnd}
          onTouchCancel={dragEnd}
          style={{
            position: "relative", zIndex: 1, flex: "0 1 auto", minHeight: 0,
            display: "flex", flexDirection: "column",
            overflowY: "auto", overscrollBehavior: "none",
            paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 18px)", boxSizing: "border-box",
          }}
        >
          <Handle T={T} />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 14px 0", flexShrink: 0 }}>
            <button onClick={animatedClose}
              aria-label={t("Close player")}
              style={{ background: "transparent", border: "none", color: T.muted, cursor: "pointer", padding: 8, display: "flex" }}>
              <IC.ChevronDown />
            </button>
            <div style={{ display: "flex", alignItems: "center", gap: 2 }}>
              {/* Swaps the record for the words. With no lyrics stored it opens
                  the sheet to add some, rather than showing an empty panel. */}
              <button
                onClick={toggleLyrics}
                aria-label={t("Lyrics")}
                aria-pressed={lyricsOpen}
                style={{
                  display: "inline-flex", alignItems: "center", gap: 5,
                  background: lyricsOpen ? T.dim : "transparent",
                  border: "none", borderRadius: 16, padding: "6px 10px",
                  color: lyricsOpen ? T.text : T.muted,
                  fontSize: 12, fontWeight: 700, fontFamily: "inherit", cursor: "pointer",
                }}
              >
                <IC.Lyrics />
                <span>{t("Lyrics")}</span>
              </button>
              <button
                onClick={toggleMenu}
                aria-pressed={panel === "menu"}
                aria-label={t("More options for {name}", { name: dispName })}
                style={{
                  background: panel === "menu" ? T.dim : "transparent", borderRadius: 20,
                  border: "none", color: panel === "menu" ? T.text : T.muted, cursor: "pointer", padding: 8, display: "flex",
                }}>
                <IC.Dots />
              </button>
            </div>
          </div>

          {/* The card, with the border it always had. */}
          <div style={{
            background: T.card, borderRadius: 14, margin: "4px 16px 0", padding: "14px 14px 12px",
            border: `1px solid ${T.accent}44`, boxShadow: "0 4px 20px rgba(0,0,0,0.18)",
            flexShrink: 0,
            ...(land ? { display: "grid", gridTemplateColumns: `${discSize}px minmax(0, 1fr)`, columnGap: 22, alignItems: "center", alignContent: "center" } : null),
          }}>
            {/* Portrait: the words take the whole top of the card, record and
                title both, at the height the record had, so the timeline and
                the buttons stay exactly where they were. */}
            {panel && !land ? (
              <div data-own-drag="" style={{ marginBottom: 14, marginTop: 6, height: topH || discSize + 80 }}>
                {panelBody(true)}
              </div>
            ) : (
            <div ref={measureTop} style={land ? { display: "contents" } : { display: "flex", flexDirection: "column", alignItems: "center", gap: 16, marginBottom: 14, marginTop: 6 }}>
              {panel ? (
                <div data-own-drag="" style={land ? { gridColumn: 1, gridRow: "1 / span 3" } : undefined}>
                  <div style={{ width: discSize, height: discSize }}>
                    {panelBody(false)}
                  </div>
                </div>
              ) : (
                <div style={{ position: "relative", ...(land ? { gridColumn: 1, gridRow: "1 / span 3" } : null) }}>
                  <PlayerArt
                    style={look.playerStyle}
                    size={discSize}
                    spinning={isPlaying}
                    title={dispName}
                    artist={dispArtist}
                    customPhoto={customPhoto}
                    onNoCover={onNoCover}
                    onPhoto={onChangePhoto}
                    progress={duration > 0 ? currentTime / duration : 0}
                    ring={timelineKind === "ring" ? { currentTime, duration, onSeek, onSeekStart, onSeekEnd } : undefined}
                    dark={isDarkBg(T.bg)}
                    wordsExtra={land ? 0 : 64}
                    T={T}
                  />
                </div>
              )}
              <div style={{ width: "100%", textAlign: "center", minWidth: 0, ...(land ? { gridColumn: 2, gridRow: 1, alignSelf: "end", marginBottom: 16 } : null), ...(look.playerStyle === "text" && !panel ? { display: "none" } : null) }}>
                {/* One line each, moving when too long (Marquee): a name on
                    two or three lines made the player grow and shrink from
                    song to song (Caelan, 21 Nov). */}
                <Marquee text={dispName} align="center" style={{ fontSize: 18, fontWeight: "700", color: T.accent, lineHeight: 1.3 }} />
                {song.isCut && (
                  <span style={{
                    fontSize: 10, background: T.dim, color: T.textSub,
                    borderRadius: 4, padding: "1px 5px", fontWeight: "700", display: "inline-block", marginTop: 6,
                  }}>CUT</span>
                )}
                <Marquee text={dispArtist} align="center" style={{ fontSize: 14, color: T.textSub, marginTop: 6, lineHeight: 1.3 }} />
              </div>
            </div>
            )}

            {/* Timeline */}
            <div style={{ marginBottom: 6, ...(land ? { gridColumn: 2, gridRow: 2 } : null) }}>
              <Timeline kind={timelineKind} currentTime={currentTime} duration={duration} onSeek={onSeek} onSeekStart={onSeekStart} onSeekEnd={onSeekEnd} fmt={fmt} seed={song.id} T={T} />
            </div>

            {/* Transport */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: land ? 6 : 18, marginTop: 10, ...(land ? { gridColumn: 2, gridRow: 3, alignSelf: "start" } : null) }}>
              {/* Shuffle and repeat used to be one button that went round
                  off, shuffle, repeat: reaching repeat meant shuffling first.
                  Each has its own now, at either end, with a dot when on. */}
              {modeButton("shuffle")}
              <button onClick={() => onSkip(-1)} aria-label={t("Previous")} style={{ background: "transparent", border: "none", color: T.text, cursor: "pointer", padding: 6, display: "flex" }}><IC.SkipB /></button>
              <button
                onClick={onTogglePlay}
                aria-label={isPlaying ? t("Pause") : t("Play")}
                style={{ background: T.playBtnBg, border: "none", color: T.playBtnFg, width: 56, height: 56, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
              >
                {isPlaying ? <IC.Pause /> : <IC.Play />}
              </button>
              <button onClick={() => onSkip(1)} aria-label={t("Next")} style={{ background: "transparent", border: "none", color: T.text, cursor: "pointer", padding: 6, display: "flex" }}><IC.SkipF /></button>
              {modeButton("repeat")}
            </div>
          </div>

          <div style={{ height: 14, flexShrink: 0 }} />

          {/* ── Speed, like, share, remove ────────────────────────────────
              One bar instead of four chips. Edit and Cut live behind the
              "⋮" at the top: they take you out of the player entirely. */}
          <div style={{
            display: "flex", gap: 4, margin: "0 16px", padding: 5, flexShrink: 0,
            borderRadius: 29, background: T.card, border: `1px solid ${T.border}`,
          }}>
            {barPart("speed", t("Playback speed"), playbackSpeed !== 1, cycleSpeed,
              <span style={{ fontSize: 15, fontWeight: 700 }}>{speedLabel}</span>, "first")}
            {barPart("like", isLiked ? t("Unlike") : t("Like"), isLiked, onToggleLike,
              <IC.Heart filled={isLiked} size={20} />, "mid")}
            {barPart("share", t("Share"), false, onShare, <IC.Share />, "mid")}
            {barPart("remove", t("Remove"), false, onRemove, <IC.Trash />, "last")}
          </div>

          {/* ── Up next: the one song, and a way to the rest ──────────────
              The whole list is a page of its own: push up, or tap here. */}
          <div style={{ height: 16, flexShrink: 0 }} />
          <div style={{ margin: "0 16px", flexShrink: 0 }}>
            <button
              onClick={openUpNext}
              style={{
                display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%",
                background: "transparent", border: "none", padding: "0 2px 8px", cursor: "pointer", fontFamily: "inherit",
              }}
            >
              <span style={{ fontSize: 12, fontWeight: 700, color: T.muted, letterSpacing: "0.06em", textTransform: "uppercase" }}>
                {t("Next up")}
              </span>
              <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 600, color: T.muted }}>
                {tn(upcoming.length, "{n} song", "{n} songs")}
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15"/></svg>
              </span>
            </button>
            {nextSong ? (
              <div style={{
                // The size of a row in Songs, so it reads as the next row of the list.
                display: "flex", alignItems: "center", gap: 12, boxSizing: "border-box",
                minHeight: rowSize.h, padding: "0 10px", borderRadius: 12,
                background: T.card, border: `1px solid ${T.border}`,
              }}>
                <AlbumArt title={getName(nextSong)} size={rowSize.art} customPhoto={getPhoto(nextSong)} songPath={nextSong.uri} albumId={nextSong.albumId} T={T} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: rowSize.title, fontWeight: 600, color: T.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {getName(nextSong)}
                  </div>
                  <div style={{ fontSize: rowSize.sub, color: T.textSub, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {getArtist(nextSong)}
                  </div>
                </div>
                <button
                  onClick={onSkipUpNext}
                  title={t("Skip this song")}
                  style={{
                    background: "transparent", border: "none", color: T.muted,
                    cursor: "pointer", padding: "4px 6px", display: "flex",
                    alignItems: "center", gap: 4, flexShrink: 0,
                    fontSize: 12, fontWeight: 600, fontFamily: "inherit",
                  }}
                >
                  <IC.SkipF />
                  {t("Skip")}
                </button>
              </div>
            ) : (
              <div style={{ fontSize: 13, color: T.muted, padding: "4px 2px" }}>{countLine}</div>
            )}
          </div>
        </div>

        {/* ── The "Next up" page: inside the sheet, so it is exactly as tall
              as the player and comes up over it, not over the whole screen. */}
        <div
          onClick={e => e.stopPropagation()}
          ref={pageRef}
          onTouchStart={dragStart("page")}
          onTouchEnd={dragEnd}
          onTouchCancel={dragEnd}
          aria-hidden={!upOpen}
          style={{
            position: "absolute", inset: 0, zIndex: 2,
            background: T.sheetBg, borderRadius: "20px 20px 0 0",
            boxShadow: upOpen || upPull > 0 ? "0 -8px 30px rgba(0,0,0,0.35)" : "none",
            display: "flex", flexDirection: "column",
            transform: upTransform,
            transition: upMoving ? "none" : `transform ${TAB_MOTION}`,
            visibility: upOpen || upPull > 0 || upSnap ? "visible" : "hidden",
          }}
        >
          <div onClick={closeUpNext} style={{ cursor: "pointer", paddingBottom: 4, flexShrink: 0 }}><Handle T={T} /></div>
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, padding: "14px 20px 14px", flexShrink: 0 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 26, fontWeight: 800, color: T.text, lineHeight: 1.15 }}>{t("Next up")}</div>
              <div style={{ fontSize: 14, color: T.textSub, marginTop: 4 }}>{countLine}</div>
            </div>
            {sourceLabel && (
              <div style={{
                display: "flex", alignItems: "center", gap: 7, minWidth: 0, maxWidth: "52%",
                padding: "9px 14px", borderRadius: 20, background: T.dim, color: T.text,
                fontSize: 13, fontWeight: 600, flexShrink: 1,
              }}>
                {playMode === "shuffle" ? <span style={{ display: "flex", color: T.violet, flexShrink: 0 }}><IC.Shuffle /></span> : (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ flexShrink: 0 }} aria-hidden="true">
                    <line x1="3" y1="6" x2="15" y2="6"/><line x1="3" y1="12" x2="15" y2="12"/><line x1="3" y1="18" x2="11" y2="18"/><path d="M19 15V5l3 1"/><circle cx="17" cy="16" r="2"/>
                  </svg>
                )}
                <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{sourceLabel}</span>
              </div>
            )}
          </div>

          <div
            ref={listRef}
            data-up-list=""
            onScroll={onListScroll}
            style={{
              flex: 1, minHeight: 0, overscrollBehavior: "none",
              overflowY: dragIdx !== null ? "hidden" : "auto", WebkitOverflowScrolling: "touch",
              paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 24px)",
            }}
          >
            {/* The song that is on, at the head of the list: the one rounded
                tile, with its bars moving while it plays. */}
            <div style={{
              display: "flex", alignItems: "center", gap: 12,
              margin: "0 12px 6px", padding: "10px 14px", borderRadius: 18,
              background: T.card, border: `1px solid ${T.border}`,
            }}>
              <AlbumArt title={dispName} size={rowSize.art} active playing={isPlaying} customPhoto={getPhoto(song)} songPath={song.uri} albumId={song.albumId} T={T} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: rowSize.title, fontWeight: 700, color: T.accent, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{dispName}</div>
                <div style={{ fontSize: rowSize.sub, color: T.textSub, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{dispArtist}</div>
              </div>
            </div>

            <div
              onTouchMove={dragIdx !== null ? onListTouchMove : undefined}
              onTouchEnd={dragIdx !== null ? onListTouchEnd : undefined}
              onTouchCancel={dragIdx !== null ? onListTouchEnd : undefined}
              style={{ padding: "0 4px" }}
            >
              {(upOpen || upPull > 0) && listed.slice(0, rowsShown).map(queueRow)}
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
/**
 * The saved lyrics, in the record's place. Plain scrolling text: MPTree stores
 * whatever you pasted, so there are no timings to follow and pretending
 * otherwise would just be a panel that never moves.
 */
function LyricsPanel({ text, title, artist, onEdit, T }: {
  text: string; title?: string; artist?: string; onEdit: () => void; T: T;
}) {
  // With a title it is the portrait card (design L1): the song on one small
  // line above the words, a hairline under it, no box of its own. Without, it
  // is the square in landscape's record column.
  const full = title !== undefined;
  return (
    <div style={{
      width: "100%", height: "100%",
      borderRadius: full ? 0 : 16, background: full ? "transparent" : T.dim,
      display: "flex", flexDirection: "column",
      overflow: "hidden",
    }}>
      <div style={{
        display: "flex", alignItems: "baseline", gap: 8,
        padding: full ? "0 2px 9px" : "10px 14px 6px", flexShrink: 0,
        borderBottom: full ? `1px solid ${T.border}` : "none",
      }}>
        {full ? (
          <span style={{ flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            <span style={{ fontSize: 14.5, fontWeight: 700, color: T.accent }}>{title}</span>
            {artist ? <span style={{ fontSize: 12.5, color: T.textSub, marginLeft: 8 }}>{artist}</span> : null}
          </span>
        ) : (
          <span style={{ flex: 1, fontSize: 11, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: T.muted }}>
            {t("Lyrics")}
          </span>
        )}
        <button
          onClick={onEdit}
          style={{ background: "transparent", border: "none", color: T.muted, fontSize: 12, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", padding: 2, flexShrink: 0 }}
        >
          {t("Edit")}
        </button>
      </div>
      <div style={{
        flex: 1, minHeight: 0, overflowY: "auto", WebkitOverflowScrolling: "touch",
        padding: full ? "12px 4px 52px" : "0 16px 14px",
        fontSize: full ? 16 : 15, lineHeight: 1.75, color: T.text, whiteSpace: "pre-wrap",
        // The last lines fade out, so it reads as more below rather than cut off.
        ...(full ? { WebkitMaskImage: "linear-gradient(#000 85%, transparent)", maskImage: "linear-gradient(#000 85%, transparent)" } : null),
      }}>
        {text.trim()}
      </div>
    </div>
  );
}

/** The song on one small line, and a button on the right: the head of every
 *  panel that takes the record's place in the portrait card. */
function PanelHead({ title, artist, action, onAction, T }: {
  title?: string; artist?: string; action: string; onAction: () => void; T: T;
}) {
  const full = title !== undefined;
  return (
    <div style={{
      display: "flex", alignItems: "baseline", gap: 8, flexShrink: 0,
      padding: full ? "0 2px 9px" : "10px 14px 6px",
      borderBottom: full ? `1px solid ${T.border}` : "none",
    }}>
      <span style={{ flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
        {full ? (
          <>
            <span style={{ fontSize: 14.5, fontWeight: 700, color: T.accent }}>{title}</span>
            {artist ? <span style={{ fontSize: 12.5, color: T.textSub, marginLeft: 8 }}>{artist}</span> : null}
          </>
        ) : null}
      </span>
      <button onClick={onAction}
        style={{ background: "transparent", border: "none", color: T.muted, fontSize: 12, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", padding: 2, flexShrink: 0 }}>
        {action}
      </button>
    </div>
  );
}

/** The "⋮" menu, in the card: the same tiles as the menu on a list row. */
function MenuPanel({ title, artist, actions, onDone, T }: {
  title?: string; artist?: string; actions: SongActions; onDone: () => void; T: T;
}) {
  const full = title !== undefined;
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", overflow: "hidden",
      borderRadius: full ? 0 : 16, background: full ? "transparent" : T.dim }}>
      <PanelHead title={title} artist={artist} action={t("Done")} onAction={onDone} T={T} />
      <div style={{ flex: 1, minHeight: 0, overflowY: "auto", WebkitOverflowScrolling: "touch", padding: "16px 0 8px", display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <SongActionTiles a={actions} T={T} />
      </div>
    </div>
  );
}

/** Pasting lyrics, in the card. MPTree does not fetch lyrics: Search opens the
 *  user's own browser on a search, and they paste what they find here. */
function PastePanel({ full, current, onSave, onSearch, onCancel, T }: {
  full: boolean; current?: string; onSave: (lyrics: string | null) => void;
  onSearch?: () => void; onCancel: () => void; T: T;
}) {
  const [text, setText] = useState(current ?? "");
  const pill = (filled: boolean) => ({
    display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6,
    background: filled ? T.accent : "transparent", color: filled ? T.playBtnFg : T.text,
    border: filled ? "none" : `1px solid ${T.chipBorder}`, borderRadius: 20, padding: "8px 14px",
    fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", flexShrink: 0,
  } as const);
  const clearing = !!current && !text.trim();
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", gap: 10,
      ...(full ? null : { background: T.dim, borderRadius: 16, padding: 10, boxSizing: "border-box" as const }) }}>
      <textarea
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder={t("Paste the lyrics here…")}
        style={{
          flex: 1, minHeight: 0, width: "100%", boxSizing: "border-box", resize: "none",
          background: full ? T.dim : T.card, color: T.text, border: "none", borderRadius: 12,
          padding: "12px 14px", fontSize: 15, lineHeight: 1.7, fontFamily: "inherit", outline: "none",
        }}
      />
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
        {onSearch && <button onClick={onSearch} style={pill(false)}>{IC.Search(T.text)}{t("Search online")}</button>}
        <span style={{ flex: 1 }} />
        <button onClick={clearing ? () => onSave(null) : onCancel}
          style={{ ...pill(false), border: "none", color: clearing ? "#e8445a" : T.muted }}>
          {clearing ? t("Delete") : t("Cancel")}
        </button>
        <button onClick={() => { if (text.trim()) onSave(text); }} disabled={!text.trim()}
          style={{ ...pill(true), opacity: text.trim() ? 1 : 0.45 }}>{t("Save")}</button>
      </div>
    </div>
  );
}

/** Whether a colour is dark: the turntable is drawn black on a dark app and
 *  light on a light one. */
function isDarkBg(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return true;
  const n = parseInt(m[1], 16);
  const lum = (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
  return lum < 0.45;
}
