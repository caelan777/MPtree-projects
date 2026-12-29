import { memo, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type Ref, type RefObject } from "react";
import type { T } from "../themes";
import type { Song } from "../types";
import { t } from "../i18n";
import { D } from "./DeckIcons";
import { SongSleeve } from "./Sleeve";
import type { CurveActions, CurveHandle, TailRow } from "./SongCurve";
import { FOOT_H, TOP_H, coversEdge, sidePad } from "./deck";

// ─── THE SONGS, AS SLEEVES ───────────────────────────────────────────────────
// The two layouts with covers. The record is mostly out of the window here, so
// the sleeves have the room. Only the lines in view exist.

const Cell = memo(function Cell({ song, name, artist, time, photo, size, on, playing, picked, picking, focused, small, T, act }: {
  song: Song; name: string; artist: string; time: string; photo?: string; size: number; on: boolean; playing: boolean;
  picked: boolean; picking: boolean; focused: boolean; small: boolean; T: T; act: RefObject<CurveActions>;
}) {
  return (
    <div className={`srow${focused ? " is-focus" : ""}${on ? " is-on" : ""}`} data-song-row="" role="option" aria-selected={picking ? picked : focused} aria-label={`${name}, ${artist}`}
      onClick={e => { if (picking || e.ctrlKey || e.metaKey || e.shiftKey) act.current.pick(song, e.shiftKey); else act.current.focus(song); }}
      onDoubleClick={picking ? undefined : e => { if (!e.ctrlKey && !e.metaKey && !e.shiftKey) act.current.play(song); }}
      onContextMenu={e => { e.preventDefault(); act.current.focus(song); act.current.menu(song); }}
      style={{ width: size, minWidth: 0 }}>
      <div style={{ position: "relative", width: size, height: size, outline: picked ? `3px solid ${T.violet}` : on || focused ? `2px solid ${T.text}` : "none", outlineOffset: 3 }}>
        <SongSleeve song={song} name={name} artist={artist} photo={photo} size={size} />
        {picking ? (
          <span style={{ position: "absolute", right: 8, top: 8, width: 24, height: 24, borderRadius: "50%", display: "grid", placeItems: "center", color: "#fff", background: picked ? T.violet : "rgba(0,0,0,.55)", boxShadow: picked ? "none" : "inset 0 0 0 1.5px #fff" }}>{picked && <D.Check size={16} />}</span>
        ) : (
          <button type="button" tabIndex={-1} className="skey sgo" aria-label={t("Play {name}", { name })} title={t("Play")}
            onClick={e => { e.stopPropagation(); act.current.play(song); }} onDoubleClick={e => e.stopPropagation()}
            style={{ position: "absolute", right: 8, bottom: 8, width: small ? 34 : 42, height: small ? 34 : 42, borderRadius: "50%", background: "#000", color: "#fff", boxShadow: "0 0 0 1px rgba(255,255,255,.3)" }}>
            {on && playing ? <D.Volume size={small ? 16 : 19} /> : <D.Play size={small ? 16 : 19} />}
          </button>
        )}
      </div>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 4, marginTop: 9, color: T.text }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: small ? 16 : 18, lineHeight: "22px", fontWeight: on ? 500 : 400, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{name}</div>
          <div style={{ fontSize: small ? 13.5 : 14.5, lineHeight: "19px", color: T.textSub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}><bdi>{artist}</bdi>{!small && time ? `, ${time}` : ""}</div>
        </div>
        {!picking && (
          <button type="button" tabIndex={-1} className="splain smore" aria-label={t("More options for {name}", { name })}
            onClick={e => { e.stopPropagation(); act.current.focus(song); act.current.menu(song); }} onDoubleClick={e => e.stopPropagation()}
            style={{ width: 28, height: 28, display: "grid", placeItems: "center", color: T.textSub }}><D.More size={18} /></button>
        )}
      </div>
    </div>
  );
});

export function SongCovers({ T, W, H, scrollRef, handle, songs, listKey, small, tail, nameOf, artistOf, timeOf, photoOf, playingId, isPlaying, focusId, picked, picking, act, onCols, children }: {
  T: T; W: number; H: number; scrollRef: RefObject<HTMLElement | null>; handle: Ref<CurveHandle>;
  songs: Song[]; listKey: string; small: boolean; tail: TailRow[];
  nameOf: (s: Song) => string; artistOf: (s: Song) => string; timeOf: (s: Song) => string; photoOf: (s: Song) => string | undefined;
  playingId: string | null; isPlaying: boolean; focusId: string | null; picked: ReadonlySet<string>; picking: boolean;
  act: RefObject<CurveActions>;
  /** How many stand beside each other, for the arrow keys. */
  onCols: (n: number) => void;
  children?: ReactNode;
}) {
  const left = coversEdge(W) + 46, pad = sidePad(W);
  const room = W - left - pad, gap = small ? 18 : 26;
  const cols = Math.max(2, Math.floor((room + gap) / ((small ? 138 : 196) * Math.min(1.25, Math.max(0.86, H / 900)) + gap)));
  const size = Math.floor((room - gap * (cols - 1)) / cols);
  const line = size + 78;
  const lines = Math.ceil(songs.length / cols);
  const before = TOP_H + 26;
  const total = before + lines * line + FOOT_H + 12;
  const [seen, setSeen] = useState<[number, number]>([0, 8]);

  const fill = () => {
    const top = scrollRef.current?.scrollTop ?? 0;
    const a = Math.max(0, Math.floor((top - before) / line) - 2), b = Math.min(lines - 1, Math.floor((top - before + H) / line) + 2);
    setSeen(s => (s[0] === a && s[1] === b ? s : [a, b]));
  };
  const index = (id: string | null) => (id ? songs.findIndex(s => s.id === id) : -1);

  // Another list starts at its beginning, or at the song that is on. Another
  // size of the covers keeps the line that was at the top.
  const was = useRef<{ listKey: string; cols: number; line: number } | null>(null);
  useLayoutEffect(() => {
    const el = scrollRef.current, w = was.current;
    was.current = { listKey, cols, line };
    if (!el) return;
    if (!w || w.listKey !== listKey) {
      const i = index(playingId);
      el.scrollTop = i >= 0 ? before + Math.floor(i / cols) * line - Math.max(before, (H - line) / 2) : 0;
    } else if (w.cols !== cols || w.line !== line) {
      const first = Math.max(0, Math.round((el.scrollTop) / w.line)) * w.cols;
      el.scrollTop = Math.floor(first / cols) * line;
    }
    fill();
  });
  useLayoutEffect(() => { onCols(cols); }, [cols, onCols]);

  useImperativeHandle(handle, () => ({
    reveal: (id, middle) => {
      const el = scrollRef.current, i = index(id);
      if (!el || i < 0) return;
      if (middle) { el.scrollTop = before + Math.floor(i / cols) * line - (H - line) / 2; return; }
      const y = before + Math.floor(i / cols) * line - el.scrollTop;
      if (y < TOP_H + 14) el.scrollTop += y - TOP_H - 14; else if (y + line > H - FOOT_H) el.scrollTop += y + line - H + FOOT_H;
    },
    toBig: () => { const i = index(playingId); if (i >= 0) scrollRef.current?.scrollTo({ top: before + Math.floor(i / cols) * line - (H - line) / 2 }); },
  }));

  const rows: ReactNode[] = [];
  for (let l = seen[0]; l <= seen[1]; l++) {
    rows.push(
      <div key={l} style={{ position: "absolute", left, top: before + l * line, display: "grid", gridTemplateColumns: `repeat(${cols}, ${size}px)`, columnGap: gap }}>
        {songs.slice(l * cols, (l + 1) * cols).map(s => (
          <Cell key={s.id} song={s} name={nameOf(s)} artist={artistOf(s)} time={timeOf(s)} photo={photoOf(s)} size={size} small={small}
            on={playingId === s.id} playing={playingId === s.id && isPlaying} picked={picking && picked.has(s.id)} picking={picking} focused={focusId === s.id} T={T} act={act} />
        ))}
      </div>,
    );
  }
  return (
    <main ref={scrollRef} className="dscroll sedge" data-tour="songs" role="listbox" aria-label={t("Songs")} aria-multiselectable={picking || undefined} onScroll={fill}
      style={{ position: "absolute", left: 0, right: 0, top: TOP_H, bottom: FOOT_H, zIndex: 2, overflowX: "hidden", overflowY: "auto", overflowAnchor: "none" }}>
      <div style={{ position: "relative", height: total - TOP_H - FOOT_H, marginTop: 0 }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: -TOP_H }}>{rows}</div>
      </div>
      {tail.length > 0 && (
        <div style={{ padding: `8px ${pad}px 24px ${left}px`, color: T.textSub }}>
          {tail.map(r => <div key={r.key} style={{ fontSize: r.head ? 17 : 16, lineHeight: "30px", color: r.head ? T.text : T.textSub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.text}{r.sub ? <span style={{ marginLeft: 12, color: T.textSub }}>{r.sub}</span> : null}</div>)}
        </div>
      )}
      {children}
    </main>
  );
}
