import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { T } from "../themes";
import { t } from "../i18n";
import { useAway } from "./away";
import type { WordsPlace } from "./deck";
import { lineAt, plainWords, timedLines, withRests, type TimedLine } from "./lrc";
import { still } from "./spin";

// ─── THE LYRICS ──────────────────────────────────────────────────────────────
// In the place of the record: large, one line under the other. With moments in
// them (an .lrc) the line that is sung is lit and stays at one height while the
// others go by, and a click on a line goes there. Without, they are there to
// read, and scrolled by hand.

/** A line is lit this much before it is sung: reading takes a moment too. */
const AHEAD_MS = 150;
const GLIDE_MS = 560;
/** Scrolled by hand, they are left alone for this long. */
const ALONE_MS = 5000;
/** How high the line that is sung stands: a part of the height. */
const LEVEL = 0.4;

/** Which line is sung now. The player says how far the song is a few times a
 *  second; a line that begins in between comes at its own moment. */
function useLine(lines: TimedLine[] | null, time: number, speed: number): number {
  const at = lines ? lineAt(lines, time + AHEAD_MS) : -1;
  const [early, setEarly] = useState({ line: -1, time: 0 });
  useEffect(() => {
    const next = lines?.[at + 1];
    if (!next || speed <= 0) return;
    const wait = (next.at - AHEAD_MS - time) / speed;
    if (wait > 1500) return;
    const id = setTimeout(() => setEarly({ line: at + 1, time }), wait);
    return () => clearTimeout(id);
  }, [lines, at, time, speed]);
  // It stays on that line when the player is a little behind the clock.
  const ahead = lines?.[at + 1];
  return ahead && early.line === at + 1 && time >= early.time && ahead.at - AHEAD_MS - time < 300 ? early.line : at;
}

export function Words({ T, place, words, time, speed, isPlaying, busy, onSeek, onEdit }: {
  T: T; place: Pick<WordsPlace, "x" | "y" | "w" | "h" | "size">; words: string; time: number; speed: number; isPlaying: boolean;
  /** A photo behind the words: what is not sung stays easier to read. */
  busy?: boolean;
  onSeek: (ms: number) => void;
  /** The way to change them, after the last line. */
  onEdit?: () => void;
}) {
  const timed = useMemo(() => { const l = timedLines(words); return l && withRests(l); }, [words]);
  const now = useLine(timed, time, isPlaying ? speed : 0);
  const away = useAway();
  const box = useRef<HTMLDivElement | null>(null);
  const alone = useRef(0), glide = useRef(0), first = useRef(true);
  // The lines that come in one after the other: the ones in sight at first.
  const [from] = useState(() => Math.max(0, now - 3));

  const goTo = useCallback((to: number, atOnce: boolean) => {
    const el = box.current;
    if (!el) return;
    cancelAnimationFrame(glide.current);
    const a = el.scrollTop, b = Math.max(0, Math.min(to, el.scrollHeight - el.clientHeight)), t0 = performance.now();
    if (atOnce || Math.abs(b - a) < 1) { el.scrollTop = b; return; }
    const step = (at: number) => {
      const k = Math.max(0, Math.min(1, (at - t0) / GLIDE_MS));
      el.scrollTop = a + (b - a) * (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2);
      if (k < 1) glide.current = requestAnimationFrame(step);
    };
    glide.current = requestAnimationFrame(step);
  }, []);
  useEffect(() => () => cancelAnimationFrame(glide.current), []);

  /** The line that is sung, at its height. */
  const follow = useCallback((atOnce: boolean) => {
    const el = box.current, line = el?.querySelector<HTMLElement>(`[data-line="${now}"]`);
    if (el && timed) goTo(line ? line.offsetTop + line.offsetHeight / 2 - el.clientHeight * LEVEL : 0, atOnce);
  }, [now, timed, goTo]);
  const latest = useRef(follow);
  useLayoutEffect(() => { latest.current = follow; });
  useLayoutEffect(() => {
    if (performance.now() < alone.current) return;
    follow(first.current || away || still());
    first.current = false;
  }, [follow, away]);
  // Another size, or the lettering comes in: it is there at once.
  useLayoutEffect(() => { latest.current(true); }, [place.w, place.h, place.size]);
  useEffect(() => { document.fonts?.ready.then(() => { if (box.current) latest.current(true); }).catch(() => {}); }, []);

  const hands = () => { cancelAnimationFrame(glide.current); alone.current = performance.now() + ALONE_MS; };
  /** What has gone up fades out at the top; at the start nothing has. */
  const top = useRef(-1);
  const edge = () => {
    const el = box.current, up = Math.round(Math.min(48, el?.scrollTop ?? 0));
    if (el && up !== top.current) { top.current = up; el.style.setProperty("--up", `${up}px`); }
  };
  useLayoutEffect(edge);

  const enter = (i: number) => (i >= from && i < from + 16 ? { ["--i" as string]: i - from } : { animation: "none" });
  return (
    <div ref={box} className="swords" tabIndex={0} role="region" aria-label={t("Lyrics")} onScroll={edge} onWheel={hands} onTouchMove={hands}
      onKeyDown={e => { if (/^(Arrow(Up|Down)|Page|Home|End)/.test(e.key)) hands(); }}
      style={{
        position: "absolute", left: place.x, top: place.y, width: place.w, height: place.h, zIndex: 3, fontSize: place.size,
        ["--on" as string]: T.text, ["--off" as string]: `color-mix(in srgb, ${T.text} ${busy ? 64 : 46}%, transparent)`,
      }}>
      <div style={{ height: 12 }} />
      {timed ? timed.map((l, i) => (
        l.text ? (
          <button key={i} type="button" data-line={i} className="splain sword" aria-current={i === now || undefined} style={enter(i)}
            onClick={() => { alone.current = 0; onSeek(l.at); }}>{l.text}</button>
        ) : l.rest ? (
          <div key={i} data-line={i} className="sword srest" aria-hidden="true" data-now={i === now || undefined} style={enter(i)}><i /><i /><i /></div>
        ) : <div key={i} data-line={i} style={{ height: ".5em" }} />
      )) : plainWords(words).split("\n").map((l, i) => {
        // "[Chorus]" is about the words and not one of them.
        const part = /^\s*\[([^\]]+)\]\s*$/.exec(l)?.[1];
        return !l.trim() ? <div key={i} style={{ height: ".62em" }} />
          : <p key={i} className={part ? "sword spart" : "sword is-plain"} style={enter(i)}>{part ?? l.trim()}</p>;
      })}
      {onEdit && <button type="button" className="slink" onClick={onEdit} style={{ display: "block", margin: "26px 0 0 -8px", padding: "8px", fontSize: 17, fontWeight: 400, letterSpacing: 0, color: T.textSub }}>{t("Edit lyrics")}</button>}
      {/* Room for the last line to come up to its height too. */}
      <div style={{ height: timed ? `${Math.round((1 - LEVEL) * 100) - 12}%` : 40 }} />
    </div>
  );
}
