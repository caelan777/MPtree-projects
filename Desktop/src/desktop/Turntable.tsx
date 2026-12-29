import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent as Click, type ReactNode, type RefObject } from "react";
import "./turntable.css";
import { isDarkPalette, type T } from "../themes";
import type { FilterId, PlayMode, Song } from "../types";
import type { VinylSkin } from "../look";
import { LayoutIcon, layoutName, type ListLayout } from "../components/LayoutIcon";
import { t, tn } from "../i18n";
import { BigSong, Key } from "./BigSong";
import { D } from "./DeckIcons";
import { CratePage, type CrateMore } from "./CratePage";
import { DeckPage, type DeckMore } from "./DeckPage";
import { DeckStage } from "./DeckStage";
import { FootLine, NowStrip, Volume } from "./FootLine";
import { NOTE_H, NoteBar, type Note } from "./NoteBar";
import { EmptySongs, type Empty } from "./EmptySongs";
import { SongCovers } from "./SongCovers";
import { SongCurve, type CurveActions, type CurveHandle, type TailRow } from "./SongCurve";
import { SortMenu } from "./SortMenu";
import { TopMenu, type Place } from "./TopMenu";
import { GuestStrip } from "./DiscoverPage";
import { useGuest } from "./guest";
import { FOOT_H, TOP_H, awayDeck, besideDeck, clamp, coversDeck, coversEdge, crateLayout, playLayout, sidePad, sideAt, songsDeck } from "./deck";
import { widthPerPx } from "./fit";
import { onRecord } from "./pointer";
import { useWindowSize } from "./size";

// ─── THE TURNTABLE ───────────────────────────────────────────────────────────
// The wide window of MPTree for Windows. One record lies under every page: half
// in view beside the songs, whole on the page of what is playing, and out of
// the way elsewhere. App.tsx keeps the state and the player; this draws it.

export type TurntableProps = {
  T: T;
  /** In a window of its own rather than a browser tab. */
  windowed: boolean;
  /** Their own photo is the ground. */
  onPhoto?: boolean;
  view: "songs" | "playlists" | "discover" | "playing";
  /** A page of its own stands beside the record (Settings, Pro, the bin): which
   *  one of the menu it is, or "other". What was there waits under it. */
  aside?: Place | "other" | null;
  onPlace: (p: Place) => void;
  hasDiscover: boolean; binCount: number;
  songsRef?: RefObject<HTMLButtonElement | null>; fresh?: number;
  account?: { name: string; email: string; photo?: string } | null; onAccount: () => void;
  flower?: ReactNode;
  // What the search in the strip is for, which on Discover is Discover's.
  search: string; onSearch: (v: string) => void; searchRef: RefObject<HTMLInputElement | null>; searchHint: string;

  // The songs
  scrollRef: RefObject<HTMLElement | null>; curve: RefObject<CurveHandle | null>;
  songs: Song[]; total: number;
  filter: FilterId; filterText: string; onFilter: (f: FilterId) => void;
  artists: { name: string; count: number }[]; artist: string | null; onArtist: (a: string | null) => void;
  sortOpen: boolean; onSortOpen: (open: boolean) => void;
  layout: ListLayout; onLayout: () => void; onCols: (n: number) => void;
  nameOf: (s: Song) => string; artistOf: (s: Song) => string; timeOf: (s: Song) => string; likedOf: (s: Song) => boolean; coverOf: (s: Song) => string | undefined;
  focusId: string | null; picked: ReadonlySet<string>; picking: boolean; act: CurveActions;
  tail: TailRow[]; empty?: Empty; onShuffleAll: () => void; shuffleAllLabel: string;
  /** Plain text on the left of the bottom line, in place of the count: songs
   *  on their way from another device. */
  busy?: string;

  // What is playing
  song: Song | null; fromPlaylist: boolean; photo?: string;
  isPlaying: boolean; time: number; length: number; speed: number;
  playMode: PlayMode; repeatOn: boolean; repeatAll: boolean; fmt: (ms: number) => string;
  onToggle: () => void; onSkip: (dir: 1 | -1) => void; onShuffle: () => void; onRepeat: () => void;
  onSeek: (ms: number) => void; onOpenPlaying: () => void;
  /** Starts the first song when nothing has played yet. */
  onStart: (s: Song) => void;
  volume: number; onVolume: (v: number) => void; onSmall?: () => void;

  skin: VinylSkin;
  /** What only the page of what is playing needs. */
  deck: DeckMore;
  /** What only the playlists need. */
  crate: CrateMore;
  /** The bar for several songs is up, for the songs or in a playlist. */
  barUp: boolean;
  /** Stickers put down by hand. */
  stickers?: ReactNode;
  children?: ReactNode;
  /** Something to say, along the bottom: a new version, say. */
  note?: Note;
};

/** A button that was clicked with the mouse lets go of the keyboard, or Space
 *  would press it again where it should pause the music. With Tab it stays. */
const letGo = (e: Click) => {
  if (e.detail > 0 && document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
};

export function Turntable(p: TurntableProps) {
  const { T, view, song, isPlaying, fmt } = p;
  const { W, H: windowH } = useWindowSize();
  const note = p.barUp ? undefined : p.note;
  const H = windowH - (note ? NOTE_H : 0);
  const ground = isDarkPalette(T) ? "dark" : "light";
  const pad = sidePad(W);
  const grid = p.layout === "grid" || p.layout === "grid3";
  const decks = useMemo(() => ({ songs: songsDeck(W, H), covers: coversDeck(W, H), beside: besideDeck(W, H), away: awayDeck(W, H) }), [W, H]);
  const play = useMemo(() => playLayout(W, H), [W, H]);
  const lists = p.crate.playlists.length + p.crate.smart.length;
  const crate = useMemo(() => crateLayout(W, H, lists), [W, H, lists]);
  const aside = p.aside ?? null;
  const deck = aside || view === "discover" ? decks.beside : view === "playing" ? play.deck : view === "songs" ? (grid ? decks.covers : decks.songs) : decks.away;
  const x = Math.round(sideAt(decks.songs, 40));
  // The record makes room first and the page comes in after it, so no words
  // stand on the record while it moves.
  const before = useRef(deck);
  useLayoutEffect(() => {
    const from = before.current;
    before.current = deck;
    if (deck !== decks.beside || from.W !== deck.W || from.cx + from.R < deck.cx + deck.R + 8) return;
    const mark = document.documentElement.dataset;
    mark.roll = "1";
    const id = setTimeout(() => { delete mark.roll; }, 900);
    return () => { clearTimeout(id); delete mark.roll; };
  }, [deck, decks]);
  // Where a page beside the record stands (themes.ts, pageFrame).
  useLayoutEffect(() => {
    const el = document.documentElement.style;
    el.setProperty("--page-x", `${x}px`);
    el.setProperty("--page-y", `${TOP_H}px`);
    el.setProperty("--page-b", `${FOOT_H + windowH - H}px`);
    el.setProperty("--bar", T.sliderBg);
    el.setProperty("--ink", T.text);
  }, [x, windowH, H, T.sliderBg, T.text]);

  // On Discover the record is for what is listened to there.
  const found = useGuest(), guest = view === "discover" ? found : null;

  // The lyrics are in the record's place.
  const reading = view === "playing" && !aside && p.deck.reading;

  // The arm is held: where it is then, rather than where the song is.
  const [scrub, setScrub] = useState<number | null>(null);
  const length = p.length || song?.duration || 0;
  const at = scrub ?? (song && length > 0 ? clamp(p.time / length, 0, 1) : null);
  const [bigSeen, setBigSeen] = useState(true);
  // The cover on the label, or over the whole record: a click on the label.
  const [disc, setDisc] = useState(() => { try { return localStorage.getItem("mptree_desktop_disc") === "1"; } catch { return false; } });
  useEffect(() => { try { localStorage.setItem("mptree_desktop_disc", disc ? "1" : "0"); } catch { /* private mode */ } }, [disc]);

  // Always the newest, for rows that are not drawn again for it.
  const act = useRef<CurveActions>(p.act);
  useLayoutEffect(() => { act.current = p.act; });

  const searching = p.search.trim() !== "" && view === "songs";
  // The song that stands large: what is playing, or with nothing on yet the
  // one the needle would come down on. Not in the results of a search, and not
  // when what plays comes from a playlist: it plays there then.
  const onList = !!song && !p.fromPlaylist && p.songs.some(s => s.id === song.id);
  const big = searching ? null : onList ? song : song ? null : p.songs[0] ?? null;
  const ready = !!big && !song;
  const listKey = `${p.search.trim().toLowerCase()}|${p.filter}|${p.artist ?? ""}`;

  const seen = useCallback((v: boolean) => setBigSeen(v), []);
  const strip = song && (aside || (view !== "playing" && !(view === "songs" && !grid && bigSeen && big)));
  const foot = FOOT_H;

  const bigView = (width: number, tall: number) => big && (
    <BigSong
      T={T} width={width} tall={tall} name={p.nameOf(big)} artist={p.artistOf(big)} ready={ready} fmt={fmt}
      isPlaying={!ready && isPlaying} time={scrub !== null ? scrub * length : p.time} length={ready ? big.duration ?? 0 : length} liked={p.likedOf(big)}
      playMode={p.playMode} repeatOn={p.repeatOn} repeatAll={p.repeatAll} picking={p.picking} picked={p.picked.has(big.id)} onPick={() => p.act.pick(big, false)}
      onOpen={ready ? () => p.onStart(big) : p.onOpenPlaying}
      onToggle={ready ? () => p.onStart(big) : p.onToggle} onSkip={p.onSkip} onShuffle={p.onShuffle} onRepeat={p.onRepeat}
      onLike={() => p.act.like(big)} onMenu={() => p.act.menu(big)}
    />
  );
  const list = {
    T, W, H, scrollRef: p.scrollRef, handle: p.curve, songs: p.songs, listKey, tail: p.tail,
    nameOf: p.nameOf, artistOf: p.artistOf, timeOf: p.timeOf, likedOf: p.likedOf, playingId: p.fromPlaylist ? null : song?.id ?? null, isPlaying,
    focusId: p.focusId, picked: p.picked, picking: p.picking, act,
  };

  const emptyX = grid ? coversEdge(W) + 46 : Math.round(sideAt(decks.songs, decks.songs.cy));

  // The line at the bottom has as much room as the window is wide: what is
  // playing gives way first, then the length of the volume's line.
  const footX = !aside && view === "songs" && grid ? coversEdge(W) + 46 : x;
  const countText = p.busy ?? tn(p.songs.length, "{n} song", "{n} songs");
  const leftW = view === "songs" && !aside ? widthPerPx(countText, 400) * 17 + widthPerPx(p.filterText, 500) * 17 + 126 : 0;
  const roomRight = W - footX - pad - leftW - 30;
  const volumeW = roomRight > (strip || guest ? 540 : 200) ? 132 : roomRight > (strip || guest ? 460 : 150) ? 84 : 0;
  const stripRoom = Math.min(380, roomRight - volumeW - 40 - (p.onSmall ? 50 : 0) - 14);
  const guestRoom = Math.min(720, roomRight - volumeW - 40 - (p.onSmall ? 50 : 0) - 14);
  const button = (label: ReactNode, title: string, onClick: () => void, extra?: React.CSSProperties) => (
    <button type="button" className="slink" onClick={onClick} title={title} style={{ height: 40, padding: "0 8px", fontSize: 17, color: T.text, display: "flex", alignItems: "center", gap: 5, minWidth: 0, ...extra }}>{label}</button>
  );

  // The record beside a page can be pressed. Where that is goes with the press,
  // and never hears the pointer leave.
  const beside = (!!aside || view === "discover") && !!(guest || song);
  useLayoutEffect(() => { if (!beside) onRecord(false); }, [beside]);

  return (
    <>
    <div onClickCapture={letGo} style={{ position: "absolute", left: 0, right: 0, top: 0, height: H, overflow: "hidden", textShadow: "var(--halo)" }}>
      <DeckStage d={deck} full={view === "playing" && !aside} away={view === "playlists" && !aside} hideRecord={reading}
        skin={p.skin} photo={guest ? guest.art : song ? p.photo : undefined} disc={disc} on={guest ? guest.playing && !guest.loading : isPlaying && !!song && scrub === null} speed={guest ? 1 : p.speed} ground={ground}
        at={guest ? clamp(guest.pos / Math.max(1, guest.length), 0, 1) : at} held={scrub !== null} />

      {/* Over the record, under the words and the keys. */}
      {p.stickers}

      {beside && (
        <div onClick={guest ? guest.toggle : () => p.onPlace("playing")} onPointerEnter={() => onRecord(true)} onPointerLeave={() => onRecord(false)} title={guest ? (guest.playing ? t("Pause") : t("Play")) : t("Open the player")} style={{ position: "absolute", left: 0, top: TOP_H, bottom: 0, width: x - 44, zIndex: 2, cursor: "pointer" }} />
      )}
      {/* What a page beside the record stands in for is still there, out of
          sight: a list keeps its place, a search its results. */}
      <div inert={!!aside} style={{ display: "contents", visibility: aside ? "hidden" : undefined }}>
      {view === "songs" && !grid && (
        <SongCurve {...list} busy={p.onPhoto} d={decks.songs} bigId={big?.id ?? null} bigView={bigView} compact={p.layout === "compact"}
          at={at} onOpen={song ? p.onOpenPlaying : () => { if (big) p.onStart(big); }} onScrub={setScrub} onSeek={a => p.onSeek(a * length)} onBigSeen={seen} />
      )}
      {view === "songs" && grid && <SongCovers {...list} photoOf={p.coverOf} small={p.layout === "grid3"} onCols={p.onCols} />}
      {view === "songs" && p.songs.length === 0 && p.empty && (
        <EmptySongs T={T} x={emptyX} w={W - emptyX - pad} H={H} what={p.empty} />
      )}
      {view === "playing" && song && (
        <DeckPage T={T} W={W} H={H} onPhoto={p.onPhoto} song={song} name={p.nameOf(song)} artist={p.artistOf(song)} photo={p.photo} isPlaying={isPlaying}
          time={scrub !== null ? scrub * length : p.time} length={length} speed={p.speed} fmt={fmt} liked={p.likedOf(song)} playMode={p.playMode} repeatOn={p.repeatOn} repeatAll={p.repeatAll}
          at={at ?? 0} disc={disc} onDisc={() => setDisc(v => !v)} onToggle={p.onToggle} onSkip={p.onSkip} onShuffle={p.onShuffle} onRepeat={p.onRepeat}
          onLike={() => p.act.like(song)} onMenu={() => p.act.menu(song)} onScrub={setScrub} onSeek={p.onSeek} nameOf={p.nameOf} artistOf={p.artistOf} timeOf={p.timeOf} more={p.deck} />
      )}
      {view === "playlists" && (
        <CratePage T={T} H={H} lay={crate} c={p.crate} song={song} songName={song ? p.nameOf(song) : ""} songArtist={song ? p.artistOf(song) : ""} isPlaying={isPlaying} shuffled={p.playMode === "shuffle"}
          skin={p.skin} photo={p.photo} disc={disc} ground={ground} nameOf={p.nameOf} artistOf={p.artistOf} timeOf={p.timeOf} likedOf={p.likedOf}
          onLike={s => p.act.like(s)} onToggle={p.onToggle} onSkip={p.onSkip} onOpenPlaying={p.onOpenPlaying} />
      )}
      {p.children}
      </div>

      <TopMenu T={T} W={W} x={x} windowed={p.windowed} place={aside ?? view} onPlace={p.onPlace} hasDiscover={p.hasDiscover} binCount={p.binCount} songsRef={p.songsRef} fresh={p.fresh}
        flower={p.flower} search={p.search} onSearch={p.onSearch} searchRef={p.searchRef} hint={p.searchHint} account={p.account} onAccount={p.onAccount} hidden={p.barUp} />

      {!p.barUp && (aside || view === "songs" || view === "discover") && (
        <FootLine height={foot} pad={pad} x={footX - 8}
          left={view === "songs" && !aside && <span data-tour="d-order" style={{ display: "flex", alignItems: "center", minWidth: 0 }}>
            <span style={{ padding: "0 8px", fontSize: 17, color: T.textSub, whiteSpace: "nowrap" }}>{countText}</span>
            {p.artist
              ? button(<><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 180 }}>{p.artist}</span><D.Close size={16} /></>, t("All artists"), () => p.onArtist(null))
              : null}
            {button(<>{p.filterText}<D.Down size={16} /></>, t("Order"), () => p.onSortOpen(!p.sortOpen))}
            <Key label={`${t("Layout")}: ${layoutName(p.layout)}`} size={40} onClick={p.onLayout}><LayoutIcon kind={p.layout} size={18} /></Key>
            {p.songs.length > 0 && <Key tour="shuffle" label={p.shuffleAllLabel} size={40} color={T.violet} onClick={p.onShuffleAll}><D.Shuffle size={21} /></Key>}
          </span>}
          right={<>
            {guest && stripRoom > 170 ? <GuestStrip T={T} g={guest} skin={p.skin} disc={disc} ground={ground} room={guestRoom} /> : strip && stripRoom >= 92 && <NowStrip T={T} name={p.nameOf(song)} artist={p.artistOf(song)} skin={p.skin} photo={p.photo} disc={disc} ground={ground} isPlaying={isPlaying} room={stripRoom} onOpen={p.onOpenPlaying} onToggle={p.onToggle} onSkip={p.onSkip} />}
            <Volume T={T} value={p.volume} onChange={p.onVolume} width={volumeW} />
            {p.onSmall && <Key tour="d-small" label={t("Small player")} size={40} color={T.text} onClick={p.onSmall}><D.Small size={20} /></Key>}
          </>}
        />
      )}
      {!p.barUp && !aside && (view === "playing" || view === "playlists") && (
        <FootLine height={foot} pad={pad} x={(view === "playing" ? play : crate).col.x - 8}
          left={<Volume T={T} value={p.volume} onChange={p.onVolume} width={Math.min(176, (view === "playing" ? play : crate).col.w - 110)} />}
          right={p.onSmall && <Key label={t("Small player")} size={40} color={T.text} onClick={p.onSmall}><D.Small size={20} /></Key>} />
      )}
      {p.sortOpen && view === "songs" && !aside && (
        <SortMenu T={T} x={footX} bottom={foot + 2} maxH={Math.min(520, H - TOP_H - foot - 20)} filter={p.filter} onFilter={p.onFilter} artists={p.artists} artist={p.artist} onArtist={p.onArtist} onClose={() => p.onSortOpen(false)} />
      )}
    </div>
    {note && <NoteBar T={T} note={note} W={W} />}
    </>
  );
}
