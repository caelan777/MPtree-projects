import { memo, useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type Ref, type RefObject } from "react";
import { flushSync } from "react-dom";
import type { T } from "../themes";
import type { Song } from "../types";
import { t } from "../i18n";
import { D } from "./DeckIcons";
import { DotRing, DOT_STEP } from "./DotRing";
import { onRecord } from "./pointer";
import { still } from "./spin";
import {
  FOOT_H, TOP_H, bigRows, clamp, fadeRoom, grooveOf, listTall, needleAt, placeOf, rowHeight, rowTall, rowTop, rowsBetween, sideAt, sidePad,
  type Deck, type ListShape,
} from "./deck";

// ─── THE SONGS, ALONG THE RECORD ─────────────────────────────────────────────
// Every song in the library, its name beginning where the record ends. The one
// that is on stands large in the middle, at the needle, with the others above
// and below it.
//
// It scrolls like any list: there is a real scroller with the real height, so
// the wheel, a touchpad and the keyboard do what they always do. But the rows
// do not hang in it. They are in one pane that stays put, and are placed there
// by hand from how far it is scrolled, because their left edge depends on where
// they are on the screen. Left and right would run behind up and down
// otherwise, and the names would swim.
//
// Only the rows in view exist, so ten thousand songs cost as much as twenty.

export type CurveHandle = {
  /** Brings this song into view, without moving more than needed. */
  /** Into view; to the middle when it was a jump of a whole screen. */
  reveal: (id: string, middle?: boolean) => void;
  /** Back to the song that is on. */
  toBig: () => void;
};

export type TailRow = { key: string; text: string; sub?: string; head?: boolean };

export type CurveActions = {
  focus: (s: Song) => void; play: (s: Song) => void; /** `range`: with Shift, everything from the last one to this one. */
  pick: (s: Song, range: boolean) => void;
  menu: (s: Song) => void; like: (s: Song) => void;
};

const GLIDE_MS = 560;
/** How small the large name is when it comes from, or goes back into, the list. */
const SMALL = 0.36;

type RowProps = {
  i: number; song: Song; name: string; artist: string; time: string; liked: boolean;
  on: boolean; playing: boolean; picked: boolean; picking: boolean; focused: boolean;
  h: number; pad: number; T: T; act: RefObject<CurveActions>;
};

const Row = memo(function Row({ i, song, name, artist, time, liked, on, playing, picked, picking, focused, h, pad, T, act }: RowProps) {
  const font = Math.round(h * 0.47), sub = clamp(Math.round(h * 0.295), 13, 19);
  const plain: React.CSSProperties = { width: 36, height: 36, color: T.textSub, display: "grid", placeItems: "center" };
  return (
    <div data-i={i} className={`srow${focused ? " is-focus" : ""}${on ? " is-on" : ""}`} style={{ position: "absolute", left: 0, top: 0, width: "100%", height: h, pointerEvents: "none", willChange: "transform", visibility: "hidden" }}>
      <div
        data-song-row="" id={`song-${i}`} role="option" aria-selected={picking ? picked : focused} aria-label={`${name}, ${artist}`}
        onClick={e => { if (picking || e.ctrlKey || e.metaKey || e.shiftKey) act.current.pick(song, e.shiftKey); else act.current.focus(song); }}
        onDoubleClick={picking ? undefined : e => { if (!e.ctrlKey && !e.metaKey && !e.shiftKey) act.current.play(song); }}
        onContextMenu={e => { e.preventDefault(); act.current.focus(song); act.current.menu(song); }}
        style={{ position: "absolute", left: -36, top: 0, width: "calc(100% + 36px)", height: "100%", paddingLeft: 36, pointerEvents: "auto", cursor: "default", willChange: "transform" }}
      >
        <span style={{ position: "absolute", left: 0, top: 0, width: 34, height: "100%", display: "flex", alignItems: "center", justifyContent: "flex-end", paddingRight: 7 }}>
          {picking ? (
            <span className="scheck" style={{ width: 19, height: 19, borderRadius: "50%", display: "grid", placeItems: "center", color: "#fff", background: picked ? T.violet : "transparent", boxShadow: picked ? "none" : `inset 0 0 0 1.5px ${T.textSub}` }}>
              {picked && <D.Check size={13} />}
            </span>
          ) : (
            <button type="button" className="splain sgo" tabIndex={-1} aria-label={t("Play {name}", { name })} title={t("Play")}
              onClick={e => { e.stopPropagation(); act.current.play(song); }} onDoubleClick={e => e.stopPropagation()}
              style={{ padding: 4, margin: -4, color: T.text }}>
              {on && playing ? <D.Volume size={15} /> : <D.Play size={14} />}
            </button>
          )}
        </span>
        {/* The name goes first: with too little room for both, the artist goes
            to a second line, which is out of sight. */}
        <span style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", alignContent: "flex-start", columnGap: Math.round(font * 0.6), maxWidth: "var(--w)", height: h, lineHeight: `${h}px`, whiteSpace: "nowrap", overflow: "hidden" }}>
          <span style={{ fontSize: font, letterSpacing: "-.005em", fontWeight: on ? 500 : 400, color: T.text, overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%" }}>{name}</span>
          <span style={{ fontSize: sub, color: T.textSub, overflow: "hidden", textOverflow: "ellipsis", flex: "1 1 4em", minWidth: 0 }}>{artist}</span>
        </span>
      </div>
      <div className="sright" style={{ position: "absolute", right: pad, top: 0, height: "100%", display: "flex", alignItems: "center", fontSize: sub, color: T.textSub, fontVariantNumeric: "tabular-nums", willChange: "opacity" }}>
        {song.isCut && <span title={t("Cut")} style={{ fontSize: Math.max(12, sub - 3), marginRight: 8 }}>{t("Cut")}</span>}
        {!picking && <>
          <button type="button" className={`splain${liked ? "" : " smore"}`} tabIndex={-1} aria-pressed={liked} aria-label={liked ? t("Unlike") : t("Like")}
            onClick={() => act.current.like(song)} style={{ ...plain, pointerEvents: "auto", color: liked ? T.text : T.textSub }}><D.Heart size={18} on={liked} /></button>
          <button type="button" className="splain smore" tabIndex={-1} aria-label={t("More options for {name}", { name })}
            onClick={() => { act.current.focus(song); act.current.menu(song); }} style={{ ...plain, pointerEvents: "auto" }}><D.More size={19} /></button>
        </>}
        <span style={{ minWidth: "3.1em", textAlign: "right" }}>{time}</span>
      </div>
    </div>
  );
});

type Glide = { from: ListShape; top: number; t0: number };

export function SongCurve({
  T, d, W, H, scrollRef, handle, songs, listKey, bigId, bigView, compact, tail,
  nameOf, artistOf, timeOf, likedOf, playingId, isPlaying, focusId, picked, picking, act,
  at, onOpen, onScrub, onSeek, onBigSeen, busy, children,
}: {
  /** A photo behind the words: they stay as they are at the edges. */
  busy?: boolean;
  T: T; d: Deck; W: number; H: number;
  scrollRef: RefObject<HTMLElement | null>; handle: Ref<CurveHandle>;
  songs: Song[];
  /** Which list this is: another order, search or artist is another list. */
  listKey: string;
  /** The song that stands large, and what it looks like there. */
  bigId: string | null; bigView: (width: number, tall: number) => ReactNode;
  compact: boolean;
  /** Rows after the last song: what is still on its way from other devices. */
  tail: TailRow[];
  /** In place of the songs when there are none. */
  nameOf: (s: Song) => string; artistOf: (s: Song) => string; timeOf: (s: Song) => string; likedOf: (s: Song) => boolean;
  playingId: string | null; isPlaying: boolean; focusId: string | null;
  picked: ReadonlySet<string>; picking: boolean;
  act: RefObject<CurveActions>;
  /** How far the song is, 0 to 1, or null with nothing playing. */
  at: number | null;
  onOpen: () => void;
  /** The arm is held at this point of the song; null when it is let go. */
  onScrub: (at: number | null) => void; onSeek: (at: number) => void;
  onBigSeen: (seen: boolean) => void;
  children?: ReactNode;
}) {
  const row = rowHeight(H, compact);
  const tall = bigRows(compact) * row;
  const pad = sidePad(W);
  const big = useMemo(() => (bigId ? songs.findIndex(s => s.id === bigId) : -1), [songs, bigId]);
  const shape = useMemo<ListShape>(() => {
    const top = TOP_H + 20, foot = FOOT_H + 16;
    const l: ListShape = { count: songs.length, big, rows: bigRows(compact), row, before: top, after: foot, tail: tail.length };
    if (big < 0) return l;
    // Room for the large one to stand in the middle, wherever in the list it is.
    const under = songs.length - 1 - big + tail.length;
    return { ...l, before: Math.max(top, d.cy - tall / 2 - big * row), after: Math.max(foot, H - d.cy - tall / 2 - under * row) };
  }, [songs.length, big, row, compact, tail.length, d.cy, tall, H]);
  const total = Math.max(H, listTall(shape));
  const bigX = Math.round(sideAt(d, d.cy));
  const far = busy ? 0.04 : fadeRoom(T.textSub, T.bg);

  const [range, setRange] = useState<[number, number]>([0, 0]);
  const pane = useRef<HTMLDivElement | null>(null);
  const bigEl = useRef<HTMLDivElement | null>(null);
  const oldEl = useRef<HTMLDivElement | null>(null);
  const litRef = useRef<SVGSVGElement | null>(null);
  const glide = useRef<Glide | null>(null);
  const frame = useRef(0);
  const lastTop = useRef(0);
  const seen = useRef<boolean | null>(null);
  // The name that was large and goes back into the list.
  const [old, setOld] = useState<{ i: number; name: string } | null>(null);

  // The dots of the ring that are in the window, and how many of them show how
  // much of the list does.
  const arc = Math.asin(clamp((d.cy - TOP_H + 8) / d.ring, 0, 1)) * 180 / Math.PI;
  const share = clamp(H / total, 0, 1);
  const lit = share >= 0.999 ? 0 : Math.max(7, Math.round(2 * arc / DOT_STEP * share));

  const wider = useCallback((need: [number, number]): [number, number] => [Math.max(0, need[0] - 8), Math.min(shape.count + shape.tail - 1, need[1] + 8)], [shape]);

  /** Puts everything where it belongs for how far the list is scrolled. */
  const place = useCallback(() => {
    const el = scrollRef.current, box = pane.current;
    if (!el || !box) return;
    const top = el.scrollTop;
    lastTop.current = top;
    const g = glide.current;
    let e = 1;
    if (g) {
      const p = Math.min(1, (performance.now() - g.t0) / GLIDE_MS);
      e = p < 1 ? 1 - Math.pow(1 - p, 3) : 1;
      if (p >= 1) glide.current = null;
    }
    const px = window.devicePixelRatio || 1;
    const snap = (v: number) => Math.round(v * px) / px;
    const mid = (l: ListShape, i: number, tp: number) => rowTop(l, i) + rowTall(l, i) / 2 - tp;
    /** Where a row is now, on its way from where it was. */
    const where = (i: number) => {
      const to = mid(shape, i, top);
      return g ? to + clamp(mid(g.from, i, g.top) - to, -7 * row, 7 * row) * (1 - e) : to;
    };
    // Full strength at the middle, a little less further away, and gone under
    // the menu and the line at the bottom.
    const tone = (c: number) => {
      const edge = Math.min(clamp((c - TOP_H + 4) / 34, 0, 1), clamp((H - FOOT_H + 6 - c) / 34, 0, 1));
      return edge * (1 - far * Math.min(1, Math.abs(c - d.cy) / (H * 0.48)));
    };
    for (const node of box.children as HTMLCollectionOf<HTMLElement>) {
      const i = Number(node.dataset.i);
      if (!(i >= 0)) continue;
      const c = where(i);
      const o = tone(c) * (old && i === old.i ? e : 1);
      const shown = o > 0.02;
      // Not "visible": that would show through a hidden copy of the page, as
      // Personalise makes one.
      node.style.visibility = shown ? "inherit" : "hidden";
      if (!shown) continue;
      const x = snap(sideAt(d, c));
      node.style.transform = `translate3d(0, ${snap(c - row / 2)}px, 0)`;
      const l = node.children[0] as HTMLElement, r = node.children[1] as HTMLElement | undefined;
      l.style.transform = `translate3d(${x}px, 0, 0)`;
      l.style.opacity = o.toFixed(3);
      if (r) r.style.opacity = o.toFixed(3);
      l.style.setProperty("--w", `${Math.round((W - pad - x - (r ? r.offsetWidth + 18 : 0)) / 4) * 4}px`);
    }
    // The large one is gone before its name reaches the menu, and before its
    // buttons reach the line at the bottom.
    const whole = (c: number) => Math.min(clamp((c - tall * 0.23 - TOP_H - 6) / 30, 0, 1), clamp((H - FOOT_H - 8 - c - tall * 0.25) / 30, 0, 1));
    const lay = (node: HTMLElement | null, i: number, size: number, o: number) => {
      if (!node || i < 0) return;
      const c = where(i);
      // The point of it nearest to the middle, where the record is widest.
      const x = snap(sideAt(d, clamp(d.cy, c - tall / 2, c + tall / 2)));
      const edge = whole(c);
      node.style.transform = `translate3d(${x}px, ${snap(c - tall / 2)}px, 0) scale(${size.toFixed(4)})`;
      node.style.opacity = (o * edge).toFixed(3);
      node.style.visibility = o * edge > 0.02 ? "inherit" : "hidden";
    };
    lay(bigEl.current, shape.big, g ? SMALL + (1 - SMALL) * e : 1, g ? clamp(e * 1.25 - 0.1, 0, 1) : 1);
    lay(oldEl.current, old ? old.i : -1, 1 - (1 - SMALL) * e, clamp(1 - e * 1.7, 0, 1));
    if (shape.big >= 0) {
      const now = whole(where(shape.big)) > 0.4;
      if (now !== seen.current) { seen.current = now; onBigSeen(now); }
    } else if (seen.current !== false) { seen.current = false; onBigSeen(false); }
    const most = total - H;
    if (litRef.current) {
      const first = -arc + (2 * arc - lit * DOT_STEP) * (most > 0 ? clamp(top / most, 0, 1) : 0);
      litRef.current.style.transform = `rotate(${(Math.round(first / DOT_STEP) * DOT_STEP).toFixed(2)}deg)`;
    }
    if (glide.current) { cancelAnimationFrame(frame.current); frame.current = requestAnimationFrame(place); }
    else if (g && old) setOld(null);
  }, [scrollRef, shape, d, H, W, row, tall, pad, far, old, total, arc, lit, onBigSeen]);

  const fill = useCallback((now: boolean) => {
    const top = scrollRef.current?.scrollTop ?? 0;
    const need = rowsBetween(shape, top, top + H);
    setRange(have => {
      const bare = need[0] < have[0] || need[1] > have[1] || have[1] > shape.count + shape.tail - 1;
      const thin = (have[0] > 0 && need[0] - have[0] < 3) || (have[1] < shape.count + shape.tail - 1 && have[1] - need[1] < 3) || have[1] - have[0] > need[1] - need[0] + 60;
      return bare || thin || now ? wider(need) : have;
    });
  }, [scrollRef, shape, H, wider]);

  const onScroll = () => {
    const top = scrollRef.current?.scrollTop ?? 0;
    const need = rowsBetween(shape, top, top + H);
    // Rows that are in view are there in the same frame; the spare ones after.
    if (need[0] < range[0] || need[1] > range[1]) flushSync(() => fill(true)); else fill(false);
    place();
  };

  // ── Another song, another list, another size ───────────────────────────────
  const was = useRef<{ shape: ListShape; songs: Song[]; listKey: string; bigId: string | null; names: string } | null>(null);
  const centre = (l: ListShape, i: number) => rowTop(l, i) + rowTall(l, i) / 2 - d.cy;
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const before = was.current;
    was.current = { shape, songs, listKey, bigId, names: big >= 0 ? nameOf(songs[big]) : "" };
    if (before && before.shape === shape && before.songs === songs) return;
    const oldTop = lastTop.current;
    let top = big >= 0 ? centre(shape, big) : 0;
    if (before && before.listKey === listKey) {
      const inView = (l: ListShape, i: number) => { const c = rowTop(l, i) + rowTall(l, i) / 2 - oldTop; return c > TOP_H - row && c < H - FOOT_H + row; };
      const oldBig = before.shape.big;
      const moved = before.bigId !== bigId;
      const from = big >= 0 && before.songs === songs ? big : -1;
      const near = (oldBig >= 0 && inView(before.shape, oldBig)) || (from >= 0 && inView(before.shape, from)) || before.bigId === null;
      if (moved && big >= 0 && near) {
        if (before.songs === songs && !still()) {
          glide.current = { from: before.shape, top: oldTop, t0: performance.now() };
          setOld(oldBig >= 0 && oldBig < songs.length ? { i: oldBig, name: before.names } : null);
        }
      } else {
        // Nothing to go to: what is in view stays where it is.
        const first = rowsBetween(before.shape, oldTop + TOP_H, oldTop + H)[0];
        const hold = big >= 0 && !moved && inView(before.shape, oldBig) ? bigId : before.songs[Math.min(first, before.songs.length - 1)]?.id;
        const i0 = before.songs.findIndex(s => s.id === hold), i1 = songs.findIndex(s => s.id === hold);
        top = i0 >= 0 && i1 >= 0
          ? oldTop + (rowTop(shape, i1) + rowTall(shape, i1) / 2) - (rowTop(before.shape, i0) + rowTall(before.shape, i0) / 2)
          : oldTop;
      }
    }
    el.scrollTop = top;
    fill(true);
    // d.cy and H come with the shape.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shape, songs, listKey, bigId]);

  useLayoutEffect(() => { place(); });
  useLayoutEffect(() => () => { cancelAnimationFrame(frame.current); onRecord(false); }, []);

  useImperativeHandle(handle, () => ({
    reveal: (id, middle) => {
      const el = scrollRef.current, i = songs.findIndex(s => s.id === id);
      if (!el || i < 0) return;
      if (middle) { el.scrollTop = centre(shape, i); return; }
      const c = rowTop(shape, i) + rowTall(shape, i) / 2 - el.scrollTop, half = rowTall(shape, i) / 2;
      const lo = TOP_H + 14 + half, hi = H - FOOT_H - 10 - half;
      if (c < lo) el.scrollTop += c - lo; else if (c > hi) el.scrollTop += c - hi;
    },
    toBig: () => { if (shape.big >= 0) scrollRef.current?.scrollTo({ top: centre(shape, shape.big), behavior: still() ? "auto" : "smooth" }); },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [shape, songs, H, d]);

  // ── The record under the hand ──────────────────────────────────────────────
  // The record, the arm and the ring lie under this pane, so what is done to
  // them comes in here, by where the pointer is.
  const hold = useRef<{ what: "arm" | "ring" | "record"; at: number; x: number; y: number; from: number } | null>(null);
  const over = (x: number, y: number): "arm" | "ring" | "record" | null => {
    const r = Math.hypot(x - d.cx, y - d.cy);
    if (at !== null) {
      const n = needleAt(d, grooveOf(d, at)), up = Math.atan2(n.y - d.py, n.x - d.px);
      // The head of the arm: a bar along the arm's own line.
      const dx = x - n.x, dy = y - n.y, along = dx * Math.cos(up) + dy * Math.sin(up), across = -dx * Math.sin(up) + dy * Math.cos(up);
      if (along > -96 * d.k && along < 22 * d.k + 8 && Math.abs(across) < 20 * d.k + 8) return "arm";
    }
    if (Math.abs(r - d.ring) < 9 && lit > 0 && x > d.cx) return "ring";
    return r < d.R ? "record" : null;
  };
  const point = (e: React.PointerEvent | React.MouseEvent) => {
    const b = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  };
  const scrollBy = (x: number, y: number) => {
    const el = scrollRef.current, h = hold.current;
    if (!el || !h) return;
    const deg = Math.atan2(y - d.cy, x - d.cx) * 180 / Math.PI;
    el.scrollTop = h.from + (deg - h.at) / Math.max(1, 2 * arc - lit * DOT_STEP) * (total - H);
  };

  const [from, to] = range;
  const shown: ReactNode[] = [];
  for (let i = from; i <= Math.min(to, shape.count + shape.tail - 1); i++) {
    if (i === shape.big) continue;
    if (i >= shape.count) {
      const r = tail[i - shape.count];
      shown.push(
        <div key={`tail:${r.key}`} data-i={i} style={{ position: "absolute", left: 0, top: 0, width: "100%", height: row, pointerEvents: "none", visibility: "hidden", willChange: "transform" }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 14, lineHeight: `${row}px`, whiteSpace: "nowrap", maxWidth: "var(--w)", willChange: "transform" }}>
            <span style={{ fontSize: r.head ? clamp(Math.round(row * 0.31), 14, 20) : Math.round(row * 0.42), color: r.head ? T.text : T.textSub, fontWeight: r.head ? 500 : 400, overflow: "hidden", textOverflow: "ellipsis" }}>{r.text}</span>
            {r.sub && <span style={{ fontSize: clamp(Math.round(row * 0.28), 13, 18), color: T.textSub, overflow: "hidden", textOverflow: "ellipsis" }}>{r.sub}</span>}
          </div>
        </div>,
      );
      continue;
    }
    const s = songs[i];
    if (!s) continue;
    shown.push(
      <Row key={s.id} i={i} song={s} name={nameOf(s)} artist={artistOf(s)} time={timeOf(s)} liked={likedOf(s)}
        on={playingId === s.id} playing={playingId === s.id && isPlaying} picked={picking && picked.has(s.id)} picking={picking} focused={focusId === s.id}
        h={row} pad={pad} T={T} act={act} />,
    );
  }
  const focusRow = focusId ? songs.findIndex(s => s.id === focusId) : -1;

  return (
    <main ref={scrollRef} className="dcurve" data-tour="songs" onScroll={onScroll}
      role="listbox" aria-label={t("Songs")} aria-multiselectable={picking || undefined} aria-activedescendant={focusRow >= 0 ? `song-${focusRow}` : undefined}
      style={{ position: "absolute", inset: 0, zIndex: 2, overflowX: "hidden", overflowY: "auto", overflowAnchor: "none" }}>
      <div style={{ height: total, position: "relative" }}>
        <div style={{ position: "sticky", top: 0, height: H, width: "100%", overflow: "hidden", contain: "strict" }}>
          <DotRing d={d} dim={T.muted + "aa"} lit={T.text} count={lit} litRef={litRef} />
          <div
            style={{ position: "absolute", inset: 0, touchAction: "none" }}
            onPointerMove={e => {
              const p = point(e), h = hold.current;
              if (!h) {
                const what = over(p.x, p.y);
                onRecord(what === "record" && (at !== null || shape.big >= 0));
                e.currentTarget.style.cursor = what === "arm" ? "grab" : what ? "pointer" : "";
                e.currentTarget.title = what === "arm" ? t("Drag the arm to another moment") : what === "record" ? (at !== null ? t("Open the player") : shape.big >= 0 ? t("Play") : "") : "";
                return;
              }
              if (h.what === "arm") { const a = placeOf(d, Math.hypot(p.x - d.cx, p.y - d.cy) + h.at); h.from = a; onScrub(a); }
              if (h.what === "ring") scrollBy(p.x, p.y);
            }}
            onPointerLeave={() => onRecord(false)}
            onPointerDown={e => {
              if (e.button !== 0) return;
              const p = point(e), what = over(p.x, p.y);
              if (!what) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              const r = Math.hypot(p.x - d.cx, p.y - d.cy);
              hold.current = { what, x: p.x, y: p.y, from: what === "ring" ? scrollRef.current?.scrollTop ?? 0 : at ?? 0,
                at: what === "ring" ? Math.atan2(p.y - d.cy, p.x - d.cx) * 180 / Math.PI : what === "arm" ? grooveOf(d, at ?? 0) - r : 0 };
              if (what === "arm") { e.currentTarget.style.cursor = "grabbing"; onScrub(at ?? 0); }
              if (what === "ring" && litRef.current) {
                // A press beside the lit dots brings them there first.
                const top = scrollRef.current?.scrollTop ?? 0, first = -arc + (2 * arc - lit * DOT_STEP) * clamp(top / Math.max(1, total - H), 0, 1);
                if (hold.current.at < first || hold.current.at > first + lit * DOT_STEP) {
                  const to = clamp((hold.current.at - lit * DOT_STEP / 2 + arc) / Math.max(1, 2 * arc - lit * DOT_STEP), 0, 1) * (total - H);
                  if (scrollRef.current) scrollRef.current.scrollTop = to;
                  hold.current.from = to;
                }
              }
            }}
            onPointerUp={e => {
              const h = hold.current, p = point(e);
              hold.current = null;
              e.currentTarget.style.cursor = "";
              if (h?.what === "arm") { onScrub(null); onSeek(h.from); }
              if (h?.what === "record" && Math.hypot(p.x - h.x, p.y - h.y) < 6) onOpen();
            }}
            onPointerCancel={() => { if (hold.current?.what === "arm") onScrub(null); hold.current = null; }}
          />
          <div ref={pane}>{shown}</div>
          {old && (
            <div ref={oldEl} aria-hidden="true" style={{ position: "absolute", left: 0, top: 0, width: W - bigX - pad, height: tall, transformOrigin: "0 50%", pointerEvents: "none", display: "flex", alignItems: "center", visibility: "hidden", willChange: "transform, opacity" }}>
              <div style={{ fontSize: Math.round(row * 1.3), fontWeight: 500, letterSpacing: "-.025em", whiteSpace: "nowrap", overflow: "hidden", color: T.text }}>{old.name}</div>
            </div>
          )}
          {shape.big >= 0 && (
            <div ref={bigEl} key={bigId} data-song-row="" data-big="" style={{ position: "absolute", left: 0, top: 0, width: W - bigX - pad, height: tall, transformOrigin: "0 50%", visibility: "hidden", willChange: "transform, opacity" }}>
              {bigView(W - bigX - pad, tall)}
            </div>
          )}
          {children}
        </div>
      </div>
    </main>
  );
}
