import { useRef, useState } from "react";
import type { T } from "../themes";
import type { Song } from "../types";
import { t } from "../i18n";
import { D } from "./DeckIcons";

const MOST = 60;

/** What plays after this song: played, taken out or put in another place. The
 *  order is dragged by hand rather than with the browser's own dragging, which
 *  a Windows window keeps for files. */
export function UpNext({ T, songs, first, row, nameOf, artistOf, timeOf, onPlay, onChange }: {
  T: T; songs: Song[];
  /** How many at the start were put there with Play next. */
  first: number;
  row: number;
  nameOf: (s: Song) => string; artistOf: (s: Song) => string; timeOf: (s: Song) => string;
  onPlay: (s: Song) => void; onChange: (songs: Song[]) => void;
}) {
  const [drag, setDrag] = useState<{ from: number; to: number; dy: number } | null>(null);
  const start = useRef({ y: 0, top: 0 });
  const box = useRef<HTMLDivElement | null>(null);
  const shown = songs.slice(0, MOST);
  const move = (from: number, to: number) => {
    if (to === from) return;
    const list = songs.slice(), [s] = list.splice(from, 1);
    list.splice(to, 0, s);
    onChange(list);
  };
  const follow = (y: number) => {
    const el = box.current;
    if (!el || !drag) return;
    const r = el.getBoundingClientRect();
    if (y < r.top + 34) el.scrollTop -= 10; else if (y > r.bottom - 34) el.scrollTop += 10;
    const dy = y - start.current.y + el.scrollTop - start.current.top;
    setDrag({ from: drag.from, dy, to: Math.max(0, Math.min(shown.length - 1, drag.from + Math.round(dy / row))) });
  };
  return (
    <div ref={box} className="scol" role="list" aria-label={t("Up next")} style={{ height: "100%", margin: "0 -8px", position: "relative", ["--bar" as string]: T.sliderBg }}>
      {shown.map((s, i) => {
        const held = drag?.from === i;
        // The rest makes room for the one in the hand.
        const shift = !drag || held ? 0 : i > drag.from && i <= drag.to ? -row : i < drag.from && i >= drag.to ? row : 0;
        return (
          <div key={s.id} role="listitem" tabIndex={0} className="srow sitem" aria-label={`${nameOf(s)}, ${artistOf(s)}`}
            onDoubleClick={() => onPlay(s)}
            onKeyDown={e => {
              const act = e.key === "Enter" ? () => onPlay(s) : e.key === "Delete" ? () => onChange(songs.filter(x => x.id !== s.id))
                : e.altKey && e.key === "ArrowUp" && i > 0 ? () => move(i, i - 1) : e.altKey && e.key === "ArrowDown" && i < songs.length - 1 ? () => move(i, i + 1) : null;
              if (e.target === e.currentTarget && act) { e.preventDefault(); e.stopPropagation(); act(); }
            }}
            style={{
              ["--hover" as string]: T.dim, height: row, display: "flex", alignItems: "center", gap: 8, padding: "0 8px", borderRadius: 3, color: T.text, position: "relative",
              transform: held ? `translateY(${drag.dy}px)` : shift ? `translateY(${shift}px)` : undefined, transition: drag && !held ? "transform .16s ease" : undefined,
              zIndex: held ? 2 : undefined, background: held ? T.dim : undefined,
            }}>
            {/* The artist as far as there is room for it: with too little, it
                goes to a second line, which is out of sight. */}
            <span style={{ flex: 1, minWidth: 0, height: row, lineHeight: `${row}px`, display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 10, whiteSpace: "nowrap", overflow: "hidden" }}>
              <span style={{ fontSize: Math.min(20, row * 0.55), overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%" }}>{nameOf(s)}</span>
              <span style={{ fontSize: 14, color: T.textSub, overflow: "hidden", textOverflow: "ellipsis", flex: "1 1 4em", minWidth: 0 }}>{artistOf(s)}</span>
            </span>
            {i < first && <span title={t("Play next")} style={{ display: "grid", color: T.textSub }}><D.Next size={13} /></span>}
            <span className="sover" style={{ position: "absolute", right: 0, top: 0, height: "100%", display: "flex", alignItems: "center", paddingRight: 6, background: T.dim }}>
              <button type="button" className="splain" tabIndex={-1} title={t("Drag to another place")} aria-label={t("Drag to another place")}
                onPointerDown={e => { if (e.button !== 0) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); start.current = { y: e.clientY, top: box.current?.scrollTop ?? 0 }; setDrag({ from: i, to: i, dy: 0 }); }}
                onPointerMove={e => { if (drag) follow(e.clientY); }}
                onPointerUp={() => { if (drag) { setDrag(null); move(drag.from, drag.to); } }}
                onPointerCancel={() => setDrag(null)}
                style={{ width: 26, height: 28, display: "grid", placeItems: "center", color: T.textSub, cursor: "grab", touchAction: "none" }}><D.Grip size={16} /></button>
              <button type="button" className="splain" tabIndex={-1} title={t("Take {name} out of Up next", { name: nameOf(s) })} aria-label={t("Take {name} out of Up next", { name: nameOf(s) })}
                onClick={() => onChange(songs.filter(x => x.id !== s.id))} onDoubleClick={e => e.stopPropagation()}
                style={{ width: 26, height: 28, display: "grid", placeItems: "center", color: T.textSub }}><D.Close size={15} /></button>
            </span>
            <span style={{ fontSize: Math.min(17, row * 0.5), color: T.textSub, fontVariantNumeric: "tabular-nums", minWidth: "2.6em", textAlign: "right" }}>{timeOf(s)}</span>
          </div>
        );
      })}
      {songs.length > MOST && <div style={{ padding: "8px", fontSize: 15, color: T.textSub }}>{t("and {n} more", { n: songs.length - MOST })}</div>}
    </div>
  );
}
