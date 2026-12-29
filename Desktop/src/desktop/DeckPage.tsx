import { useMemo, useRef, useState } from "react";
import { isDarkPalette, type T } from "../themes";
import type { PlayMode, Song } from "../types";
import type { TimelineKind } from "../look";
import { Timeline } from "../components/Timeline";
import { t } from "../i18n";
import { Key, ModeKeys } from "./BigSong";
import { D } from "./DeckIcons";
import { DotRing } from "./DotRing";
import { UpNext } from "./UpNext";
import { Words } from "./Words";
import { FOOT_H, clamp, cornerRoom, grooveOf, needleAt, placeOf, playLayout, wordsPlace, type Deck } from "./deck";
import { fitTitle, widthPerPx } from "./fit";
import { still } from "./spin";

// ─── WHAT IS PLAYING ─────────────────────────────────────────────────────────
// The whole deck. Everything on it does what it does on a turntable: the arm is
// lifted to another moment, the slider on the right makes it go faster, the
// square starts and stops it. Beside it the name and what is next. The button in
// the corner above the record puts the lyrics in the record's place, over that
// whole side; only the keys stay, in one line under them.

export type DeckMore = {
  queue: Song[];
  /** Put in front with Play next. */
  pinned: string[];
  lyrics?: string;
  /** The lyrics are there instead of the record. Only with some to show. */
  reading: boolean; onReading: (on: boolean) => void;
  onSpeed: (s: number) => void; onPlayFrom: (s: Song) => void; onUpNext: (songs: Song[]) => void; onEditLyrics: () => void;
  timeline: TimelineKind;
};

const NORMAL = 1, SLOW = 0.5, FAST = 2;
const TICKS = 20;

/** The speed: up is faster, and the middle notch is the speed it was made at. */
function Fader({ T, x, y, h, s, speed, onSpeed }: { T: T; x: number; y: number; h: number; s: number; speed: number; onSpeed: (s: number) => void }) {
  const holding = useRef(false);
  const at = (v: number) => (FAST - v) / (FAST - SLOW) * h;
  const set = (v: number) => {
    const r = Math.round(clamp(v, SLOW, FAST) * 20) / 20;
    onSpeed(Math.abs(r - NORMAL) < 0.06 ? NORMAL : r);
  };
  const w = Math.max(30, 40 * s), tall = Math.max(16, 22 * s), font = clamp(16 * s, 13, 19);
  return (
    <div role="slider" tabIndex={0} aria-label={t("Playback speed")} aria-orientation="vertical" aria-valuemin={SLOW} aria-valuemax={FAST} aria-valuenow={speed} aria-valuetext={`${speed}×`}
      title={t("Playback speed")} className="sfader"
      onPointerDown={e => { if (e.button !== 0) return; holding.current = true; e.currentTarget.setPointerCapture(e.pointerId); const b = e.currentTarget.getBoundingClientRect(); set(FAST - (e.clientY - b.top - 14) / h * (FAST - SLOW)); }}
      onPointerMove={e => { if (!holding.current) return; const b = e.currentTarget.getBoundingClientRect(); set(FAST - (e.clientY - b.top - 14) / h * (FAST - SLOW)); }}
      onPointerUp={() => { holding.current = false; }} onPointerCancel={() => { holding.current = false; }}
      onDoubleClick={() => onSpeed(NORMAL)}
      onWheel={e => set(speed - Math.sign(e.deltaY) * 0.05)}
      onKeyDown={e => {
        const step = e.key === "ArrowUp" ? 0.05 : e.key === "ArrowDown" ? -0.05 : 0;
        if (step) { e.preventDefault(); e.stopPropagation(); set(speed + step + (Math.abs(speed - NORMAL) < 0.01 ? Math.sign(step) * 0.05 : 0)); }
        if (e.key === "Home" || e.key === "0") { e.preventDefault(); e.stopPropagation(); onSpeed(NORMAL); }
      }}
      style={{ position: "absolute", left: x - w / 2 - 14 * s, top: y - 14, width: w + 14 * s + 50, height: h + 28, zIndex: 4, cursor: "pointer", touchAction: "none", color: T.text }}>
      <svg width="1" height="1" style={{ position: "absolute", left: w / 2 + 14 * s, top: 14, overflow: "visible" }} aria-hidden="true">
        <line x1="0" y1="0" x2="0" y2={h} stroke={T.muted} strokeWidth={Math.max(1.5, 3 * s)} opacity=".7" />
        {Array.from({ length: TICKS + 1 }, (_, i) => {
          const long = i % 5 === 0;
          return <line key={i} x1={-(long ? 34 : 26) * s} x2={-14 * s} y1={h * i / TICKS} y2={h * i / TICKS} stroke={T.muted} strokeWidth="1" opacity={long ? 1 : 0.65} />;
        })}
      </svg>
      {[FAST, 1.5, NORMAL, SLOW].map(v => {
        const on = Math.abs(speed - v) < 0.01;
        return <span key={v} style={{ position: "absolute", left: w / 2 + 14 * s + 34 * s, top: 14 + at(v), transform: "translateY(-50%)", fontSize: font, color: on ? T.text : T.textSub, fontWeight: on ? 500 : 400, whiteSpace: "nowrap" }}>{v}×</span>;
      })}
      {![FAST, 1.5, NORMAL, SLOW].some(v => Math.abs(speed - v) < 0.01) && (
        <span style={{ position: "absolute", left: w / 2 + 14 * s + 34 * s, top: 14 + at(speed), transform: "translateY(-50%)", fontSize: font, fontWeight: 500, background: T.bg, padding: "2px 0", whiteSpace: "nowrap" }}>{speed}×</span>
      )}
      <span style={{ position: "absolute", left: 14 * s, top: 14 + at(speed) - tall / 2, width: w, height: tall, borderRadius: 3, background: T.text, transition: still() ? "none" : "top .12s ease-out" }}>
        <span style={{ position: "absolute", left: 0, right: 0, top: "50%", height: 2, marginTop: -1, background: T.bg }} />
      </span>
    </div>
  );
}

/** The record and the arm under the pointer: which moment a groove is, the
 *  needle put down there, and the arm taken by its head. */
function Reach({ d, T, at, length, fmt, cover, disc, onDisc, onScrub, onSeek }: {
  d: Deck; T: T; at: number; length: number; fmt: (ms: number) => string;
  cover: boolean; disc: boolean; onDisc: () => void;
  onScrub: (at: number | null) => void; onSeek: (ms: number) => void;
}) {
  const [over, setOver] = useState<{ x: number; y: number; at: number } | null>(null);
  const hold = useRef<{ off: number; at: number } | null>(null);
  const place = (e: React.PointerEvent) => {
    const b = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  };
  const what = (x: number, y: number): "arm" | "groove" | "label" | null => {
    const n = needleAt(d, grooveOf(d, at)), a = Math.atan2(n.y - d.py, n.x - d.px);
    const dx = x - n.x, dy = y - n.y, along = dx * Math.cos(a) + dy * Math.sin(a), across = -dx * Math.sin(a) + dy * Math.cos(a);
    if (along > -d.L * 0.72 && along < 30 * d.k + 6 && Math.abs(across) < (along > -110 * d.k ? 26 : 11) * d.k + 8) return "arm";
    const r = Math.hypot(x - d.cx, y - d.cy);
    return r < d.R * 0.24 ? "label" : r < d.R ? "groove" : null;
  };
  const lost = () => setOver(null);
  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 2, touchAction: "none" }}
      onPointerLeave={lost}
      onPointerMove={e => {
        const p = place(e), h = hold.current;
        if (h) { h.at = placeOf(d, Math.hypot(p.x - d.cx, p.y - d.cy) + h.off); onScrub(h.at); setOver({ ...p, at: h.at }); return; }
        const w = what(p.x, p.y);
        e.currentTarget.style.cursor = w === "arm" ? "grab" : w === "groove" || (w === "label" && cover) ? "pointer" : "";
        e.currentTarget.title = w === "arm" ? t("Drag the arm to another moment") : w === "label" && cover ? (disc ? t("Cover on the label") : t("Cover on the whole record")) : "";
        if (w === "groove" && length > 0) setOver({ ...p, at: placeOf(d, Math.hypot(p.x - d.cx, p.y - d.cy)) }); else if (over) lost();
      }}
      onPointerDown={e => {
        if (e.button !== 0) return;
        const p = place(e), w = what(p.x, p.y);
        if (w === "arm") {
          hold.current = { off: grooveOf(d, at) - Math.hypot(p.x - d.cx, p.y - d.cy), at };
          e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.style.cursor = "grabbing"; onScrub(at);
        } else if (w === "groove" && length > 0) onSeek(placeOf(d, Math.hypot(p.x - d.cx, p.y - d.cy)) * length);
        else if (w === "label" && cover) onDisc();
      }}
      onPointerUp={e => { const h = hold.current; hold.current = null; e.currentTarget.style.cursor = ""; if (h) { onScrub(null); onSeek(h.at * length); lost(); } }}
      onPointerCancel={() => { if (hold.current) onScrub(null); hold.current = null; lost(); }}>
      {over && (
        <>
          {!hold.current && (
            <svg width={2 * d.R} height={2 * d.R} style={{ position: "absolute", left: d.cx - d.R, top: d.cy - d.R, pointerEvents: "none" }} aria-hidden="true">
              <circle cx={d.R} cy={d.R} r={grooveOf(d, over.at)} fill="none" stroke="#000" strokeOpacity=".5" strokeWidth="3" />
              <circle cx={d.R} cy={d.R} r={grooveOf(d, over.at)} fill="none" stroke="#fff" strokeOpacity=".9" strokeWidth="1.2" />
            </svg>
          )}
          <span style={{ position: "absolute", left: over.x + 16, top: over.y - 34, padding: "3px 9px", borderRadius: 3, background: T.text, color: T.bg, fontSize: 16, fontVariantNumeric: "tabular-nums", pointerEvents: "none" }}>{fmt(over.at * length)}</span>
        </>
      )}
    </div>
  );
}

export function DeckPage({ T, W, H, onPhoto, song, name, artist, photo, isPlaying, time, length, speed, fmt, liked, playMode, repeatOn, repeatAll, at, disc, onDisc,
  onToggle, onSkip, onShuffle, onRepeat, onLike, onMenu, onScrub, onSeek, nameOf, artistOf, timeOf, more }: {
  T: T; W: number; H: number;
  /** Their own photo is the ground. */
  onPhoto?: boolean;
  song: Song; name: string; artist: string; photo?: string;
  isPlaying: boolean; time: number; length: number; speed: number; fmt: (ms: number) => string; liked: boolean;
  playMode: PlayMode; repeatOn: boolean; repeatAll: boolean;
  /** Where the needle is, 0 to 1, also while the arm is held. */
  at: number; disc: boolean; onDisc: () => void;
  onToggle: () => void; onSkip: (dir: 1 | -1) => void; onShuffle: () => void; onRepeat: () => void; onLike: () => void; onMenu: () => void;
  onScrub: (at: number | null) => void; onSeek: (ms: number) => void;
  nameOf: (s: Song) => string; artistOf: (s: Song) => string; timeOf: (s: Song) => string;
  more: DeckMore;
}) {
  const lay = useMemo(() => playLayout(W, H), [W, H]);
  const place = useMemo(() => wordsPlace(lay), [lay]);
  const { deck: d, s, key, fader, col } = lay;
  const dark = isDarkPalette(T);
  const words = more.lyrics?.trim() ? more.lyrics : "", reading = more.reading && !!words;
  // The ring goes round the record. Without the record it is a line.
  const ring = more.timeline === "ring" && !reading;
  const line = dark ? ["#4d4d4d", "#333"] : ["#b0b0b0", "#d2d2d2"];

  const { queue, pinned } = more;
  const here = queue.findIndex(x => x.id === song.id);
  const next = useMemo(() => {
    const rest = here >= 0 ? queue.slice(here + 1) : queue;
    const front = pinned.map(id => queue.find(x => x.id === id)).filter((x): x is Song => !!x && x.id !== song.id);
    const set = new Set(pinned);
    return { list: [...front, ...rest.filter(x => !set.has(x.id))], first: front.length };
  }, [queue, pinned, here, song.id]);

  const title = fitTitle(name, col.w, clamp(58 * s, 30, 78), 24, 3);
  const row = clamp(32 * s, 30, 40);
  const small = clamp(16 * s, 15, 18);
  const icon = clamp(22 * s, 19, 26), btn = clamp(44 * s, 36, 50);
  const strobe = speed === NORMAL || !isPlaying || still() ? undefined : `sturn ${(9 / Math.abs(speed - NORMAL)).toFixed(1)}s linear infinite ${speed < NORMAL ? "reverse" : ""}`;
  const modes = <ModeKeys T={T} size={btn} icon={icon} playMode={playMode} repeatOn={repeatOn} repeatAll={repeatAll} onShuffle={onShuffle} onRepeat={onRepeat} />;
  // In a low window the corner above the record is small: then only its sign.
  const word = t("Lyrics"), { button } = place;
  const said = reading || button.x + 29 + widthPerPx(word, 500) * 18 <= cornerRoom(d, button.y + button.h - 8);

  return (
    <section className="spage" aria-label={t("Now playing")} style={{ position: "absolute", inset: 0, zIndex: 2, color: T.text }}>
      <div style={{ position: "absolute", inset: 0, zIndex: 2, opacity: reading ? 0 : 1, visibility: reading ? "hidden" : "inherit", transition: `opacity .3s ease, visibility 0s ${reading ? 300 : 0}ms` }}>
        <svg width={W} height={H} fill="none" aria-hidden="true" style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}>
          <circle cx={d.cx} cy={d.cy} r={d.R + 34 * s} stroke={line[1]} />
          <circle cx={d.px} cy={d.py} r={66 * s} stroke={line[0]} /><circle cx={d.px} cy={d.py} r={58 * s} stroke={line[1]} />
        </svg>
        {/* The dots stand still at the right speed and drift at any other, as
            the lamp on a turntable makes them do. With the ring for a timeline
            they are the timeline. */}
        <DotRing d={d} dim={T.muted + "aa"} lit={T.text} count={0} />
        <div aria-hidden="true" style={{ position: "absolute", left: d.cx, top: d.cy, width: 0, height: 0, animation: ring || reading ? undefined : strobe }}>
          <DotRing d={{ ...d, cx: 0, cy: 0 }} dim="transparent" lit={T.text} count={ring ? Math.max(1, at * 240) : 13} from={ring ? -90 : 131} />
        </div>
        <Reach d={d} T={T} at={at} length={length} fmt={fmt} cover={!!photo} disc={disc} onDisc={onDisc} onScrub={onScrub} onSeek={onSeek} />
        <Fader T={T} x={fader.x} y={fader.y} h={fader.h} s={s} speed={speed} onSpeed={more.onSpeed} />
      </div>
      {reading && <Words key={song.id} T={T} place={place} words={words} time={time} speed={speed} isPlaying={isPlaying} busy={onPhoto} onSeek={onSeek} onEdit={more.onEditLyrics} />}

      <button type="button" className="sread" aria-pressed={words ? reading : undefined} aria-label={words ? word : t("Add lyrics")} title={reading ? t("Back to the record") : words ? word : t("Add lyrics")}
        onClick={() => (words ? more.onReading(!reading) : more.onEditLyrics())}
        style={{ left: button.x - 12, top: button.y, height: button.h, color: T.text, background: reading ? T.dim : undefined, ["--hover" as string]: T.dim }}>
        {words ? <D.Words size={20} /> : <D.Plus size={19} />}{said && word}{reading && <D.Close size={16} />}
      </button>
      {!reading && <div data-tour="d-player" style={{ position: "absolute", left: key.x - 10, top: key.y - btn - 8, display: "flex", zIndex: 4 }}>{modes}</div>}
      <Key label={isPlaying ? t("Pause") : t("Play")} size={key.size} onClick={onToggle} style={{ position: "absolute", left: key.x, top: key.y, zIndex: 4, border: `1.5px solid ${dark ? "#8c8c8c" : "#707070"}`, borderRadius: 4, background: T.bg }}>
        {isPlaying ? <D.Pause size={30 * Math.max(0.75, s)} /> : <D.Play size={30 * Math.max(0.75, s)} />}
      </Key>
      <div style={{ position: "absolute", left: key.x + key.size + 10 * s, top: reading ? key.y + (key.size - btn) / 2 : key.y + key.size - btn, display: "flex", zIndex: 4 }}>
        <Key label={t("Previous")} size={btn} onClick={() => onSkip(-1)}><D.Prev size={icon} /></Key>
        <Key label={t("Next")} size={btn} onClick={() => onSkip(1)}><D.Next size={icon} /></Key>
        {reading && modes}
      </div>

      <div onContextMenu={e => { if (!(e.target as HTMLElement).closest(".srow")) { e.preventDefault(); onMenu(); } }}
        style={{ position: "absolute", left: col.x, top: col.top, width: col.w, bottom: FOOT_H + 6, display: "flex", flexDirection: "column", zIndex: 3, minHeight: 0 }}>
        <h1 title={name} style={{ margin: 0, marginLeft: -title.size * 0.03, fontSize: title.size, lineHeight: `${title.line}px`, fontWeight: 500, letterSpacing: "-.025em", overflow: "hidden", overflowWrap: "anywhere", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: title.lines, paddingBottom: ".08em", flexShrink: 0 }}>{name}</h1>
        <div style={{ fontSize: clamp(22 * s, 17, 27), lineHeight: 1.45, opacity: 0.85, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", flexShrink: 0 }}>{artist}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 2, marginTop: 6 * s, flexShrink: 0 }}>
          <span style={{ fontSize: clamp(17 * s, 15, 20), color: T.textSub, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", marginRight: 8 }}>{t("{at} of {all}", { at: fmt(time), all: fmt(length) })}</span>
          <Key label={liked ? t("Unlike") : t("Like")} size={btn * 0.9} pressed={liked} color={liked ? T.text : T.textSub} onClick={onLike}><D.Heart size={icon - 2} on={liked} /></Key>
          <Key label={t("More options for {name}", { name })} size={btn * 0.9} color={T.textSub} onClick={onMenu}><D.More size={icon - 2} /></Key>
        </div>
        {!ring && (
          <div style={{ marginTop: 4 * s, flexShrink: 0, maxWidth: 520 }}>
            {more.timeline === "line" || more.timeline === "ring" ? (
              <input type="range" className="sline" min={0} max={length || 100} step={250} value={Math.min(time, length || 100)} aria-label={t("Position in the song")} aria-valuetext={fmt(time)}
                onPointerDown={() => onScrub(at)} onChange={e => onScrub(length > 0 ? Number(e.target.value) / length : null)}
                onPointerUp={e => { onScrub(null); onSeek(Number((e.target as HTMLInputElement).value)); }}
                onKeyDown={e => { if (e.key.startsWith("Arrow")) e.preventDefault(); }}
                style={{ width: "100%", display: "block", ["--on" as string]: T.text, ["--off" as string]: T.sliderBg, ["--at" as string]: `${(at * 100).toFixed(2)}%` }} />
            ) : (
              <Timeline kind={more.timeline} currentTime={time} duration={length} fmt={fmt} seed={song.id + name} T={T}
                onSeekStart={() => onScrub(at)} onSeek={ms => onScrub(length > 0 ? ms / length : null)} onSeekEnd={ms => { onScrub(null); onSeek(ms); }} />
            )}
          </div>
        )}
        <div style={{ height: clamp(26 * s, 10, 40), flexShrink: 0 }} />
        <h2 style={{ margin: 0, fontSize: small, lineHeight: "30px", fontWeight: 400, color: T.textSub, flexShrink: 0 }}>{t("Up next")}</h2>
        <div style={{ flex: 1, minHeight: 0 }}>
          {next.list.length === 0
            ? <div style={{ fontSize: small, color: T.textSub, lineHeight: `${row}px` }}>{t("Nothing after this song.")}</div>
            : <UpNext T={T} songs={next.list} first={next.first} row={row + 4} nameOf={nameOf} artistOf={artistOf} timeOf={timeOf} onPlay={more.onPlayFrom} onChange={more.onUpNext} />}
        </div>
      </div>
    </section>
  );
}
