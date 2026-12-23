import { useState, useEffect, useRef, type ReactNode } from "react";
import type { T } from "../themes";
import { t } from "../i18n";
import type { Song } from "../types";
import { IC } from "./Icons";
import { AudioPlayer, MusicScanner, System } from "../plugins";
import { CardSheet } from "./CardSheet";
import { EditRow } from "./EditFields";
import { Switch } from "./Switch";
import { wideBtn } from "./cardStyles";

// ─── CUT TRACK SHEET ─────────────────────────────────────────────────────────
// Pick the piece of a song you want to keep, and save it as its own track.
//
// The song as a sound wave with two grips on it, how long the piece is in
// large figures, one button to hear it, a name, whether it should be the
// ringtone, and Save (Caelan, 22 Dec). Buttons to move a grip by a tenth of a
// second and a second way of listening were here for a while, and made a small
// job look like a big one. The grips move in tenths.
//
// The wave is the real one (MusicScanner.getWaveform). Until it is there, and
// for a file the phone cannot read that way, the bars are all the same low
// height: no wave is made up.
//
// Nothing plays until it is asked to.

type CutTrackSheetProps = {
  song: Song;
  totalMs: number;
  /** The song's cover, small, beside the title. */
  art?: ReactNode;
  onSave: (startMs: number, endMs: number, newName: string, asRingtone: boolean) => void;
  onClose: () => void;
  T: T;
};

const MIN_LEN = 1000;
const STEP = 100;
const GRIP = 22;
const WAVE_H = 124;
const BARS = 56;

type Grip = "start" | "end";

const fmt = (ms: number) => {
  const tenths = Math.max(0, Math.round(ms / 100));
  const s = Math.floor(tenths / 10);
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}.${tenths % 10}`;
};

export function CutTrackSheet({ song, totalMs, art, onSave, onClose, T }: CutTrackSheetProps) {
  // The length comes with the song. A file that never said how long it is gets
  // asked once, loaded but not started.
  const [total, setTotal] = useState(totalMs > 0 ? totalMs : 0);
  const [startMs, setStartMs] = useState(song.cutFrom ?? 0);
  const [endMs, setEndMs] = useState(song.cutTo ?? totalMs);
  const fallbackName = t("{title} (cut)", { title: song.title });
  const [newName, setNewName] = useState(fallbackName);
  const [playheadMs, setPlayheadMs] = useState<number | null>(null);
  const [listening, setListening] = useState(false);
  const listeningRef = useRef(false);
  useEffect(() => { listeningRef.current = listening; }, [listening]);
  const bar = useRef<HTMLDivElement>(null);
  const held = useRef<Grip | null>(null);
  const [ring, setRing] = useState(false);
  // Android has to allow this once, on a page of its own in Settings. Asked at
  // the switch, not after Save: this card stays, and the switch goes on when
  // you come back having allowed it (Caelan, 22 Dec).
  const asked = useRef(false);
  const mayRing = () => System.getPermissions().then(p => p.ringtone).catch(() => true);
  const toggleRing = async () => {
    if (ring) { setRing(false); return; }
    if (await mayRing()) { setRing(true); return; }
    asked.current = true;
    await System.openPermission({ which: "ringtone" }).catch(() => {});
  };
  useEffect(() => {
    const back = () => {
      if (document.visibilityState !== "visible" || !asked.current) return;
      void mayRing().then(yes => { if (yes) { asked.current = false; setRing(true); } });
    };
    document.addEventListener("visibilitychange", back);
    window.addEventListener("focus", back);
    return () => { document.removeEventListener("visibilitychange", back); window.removeEventListener("focus", back); };
  }, []);
  const [peaks, setPeaks] = useState<number[] | null>(null);
  useEffect(() => {
    let off = false;
    MusicScanner.getWaveform({ path: song.uri, bars: BARS })
      .then(r => { if (!off && r.peaks.length === BARS) setPeaks(r.peaks); }).catch(() => {});
    return () => { off = true; };
  }, [song.uri]);

  useEffect(() => {
    if (total > 0) return;
    let off = false;
    (async () => {
      try {
        await AudioPlayer.play({ path: song.uri, title: song.title, artist: song.artist });
        await AudioPlayer.pause();
        for (let i = 0; i < 30 && !off; i++) {
          const { duration } = await AudioPlayer.getDuration();
          if (duration > 0) { setTotal(duration); setEndMs(e => (e > 0 ? e : duration)); return; }
          await new Promise(r => setTimeout(r, 100));
        }
      } catch { /* the sheet stays as it is: nothing to cut without a length */ }
    })();
    return () => { off = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Closing the sheet ends what it started.
  useEffect(() => () => { if (listeningRef.current) AudioPlayer.pause().catch(() => {}); }, []);

  const stop = async () => {
    setListening(false);
    setPlayheadMs(null);
    await AudioPlayer.pause().catch(() => {});
  };

  // While listening, follow the position and stop where the piece ends.
  useEffect(() => {
    if (!listening) return;
    const iv = setInterval(async () => {
      try {
        const { position } = await AudioPlayer.getCurrentPosition();
        // 0 while the file is still loading; the playhead waits where it is.
        if (position > 0) setPlayheadMs(position);
        if (position >= endMs - 60) void stop();
      } catch { /* ignore */ }
    }, 100);
    return () => clearInterval(iv);
  }, [listening, endMs]);

  const listen = async () => {
    if (listening) { await stop(); return; }
    setPlayheadMs(startMs);
    setListening(true);
    try {
      await AudioPlayer.play({ path: song.uri, title: song.title, artist: song.artist, cutFrom: Math.round(startMs) });
    } catch { setListening(false); setPlayheadMs(null); }
  };

  const move = (grip: Grip, ms: number) => {
    if (listeningRef.current) void stop();
    const v = Math.round(ms / STEP) * STEP;
    if (grip === "start") setStartMs(Math.min(Math.max(0, v), endMs - MIN_LEN));
    else setEndMs(Math.max(Math.min(total, v), startMs + MIN_LEN));
  };

  const msAt = (clientX: number) => {
    const r = bar.current?.getBoundingClientRect();
    if (!r || r.width <= 0) return 0;
    return Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * total;
  };

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!total) return;
    const ms = msAt(e.clientX);
    // The nearer grip is the one meant; touching the bar brings it there.
    const grip: Grip = Math.abs(ms - startMs) <= Math.abs(ms - endMs) ? "start" : "end";
    held.current = grip;
    e.currentTarget.setPointerCapture(e.pointerId);
    move(grip, ms);
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (held.current) move(held.current, msAt(e.clientX));
  };
  const onUp = () => { held.current = null; };

  const pct = (ms: number) => (total > 0 ? Math.min(100, Math.max(0, (ms / total) * 100)) : 0);
  const ready = total > 0;

  const grip = (ms: number) => (
    <div style={{
      position: "absolute", top: 0, bottom: 0, left: `${pct(ms)}%`, width: GRIP, transform: "translateX(-50%)",
      borderRadius: GRIP / 2, background: T.accent, pointerEvents: "none", display: "flex", alignItems: "center", justifyContent: "center",
      boxShadow: `0 0 0 2px ${T.sheetBg}`,
    }}><span style={{ width: 3, height: 26, borderRadius: 2, background: T.playBtnFg }} /></div>
  );

  // The times stand under their grips, and beside each other when those are close.
  const atA = Math.min(pct(startMs), 80), atB = Math.max(pct(endMs), atA + 20);
  const label = (ms: number, at: number) => (
    <span style={{ position: "absolute", left: `clamp(16px, ${at}%, calc(100% - 16px))`, transform: "translateX(-50%)", fontSize: 14, fontWeight: 700, color: T.text, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{fmt(ms)}</span>
  );

  return (
    <CardSheet title={t("Cut track")} sub={song.title} lead={art} onClose={onClose} z={400} T={T}
      foot={
        <button disabled={!ready} onClick={() => onSave(startMs, endMs, newName.trim() || fallbackName, ring)} style={{ ...wideBtn(T), opacity: ready ? 1 : 0.45 }}>
          {t("Save as a new song")}
        </button>
      }>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 44, fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1, fontVariantNumeric: "tabular-nums", color: T.text }}>{fmt(endMs - startMs)}</div>
        <div style={{ marginTop: 6, fontSize: 14, color: T.textSub }}>{t("of {len}", { len: fmt(total) })}</div>
      </div>

      {/* The wave. Its side margins leave room for a grip at either end. */}
      <div style={{ margin: `16px ${GRIP / 2 + 3}px 0`, opacity: ready ? 1 : 0.45 }}>
        <div ref={bar} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
          style={{ position: "relative", height: WAVE_H, touchAction: "none", cursor: ready ? "pointer" : "default" }}>
          <div aria-hidden="true" style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", gap: 2 }}>
            {Array.from({ length: BARS }, (_, i) => {
              const mid = ((i + 0.5) / BARS) * 100;
              const kept = mid >= pct(startMs) && mid <= pct(endMs);
              return <span key={i} style={{ flex: 1, minWidth: 0, height: peaks ? Math.max(6, Math.round(peaks[i] * (WAVE_H - 12))) : 14, borderRadius: 2, background: kept ? T.accent : T.sliderBg, transition: "height 0.35s cubic-bezier(.2,.8,.2,1)" }} />;
            })}
          </div>
          {playheadMs != null && (
            <div style={{ position: "absolute", top: 4, bottom: 4, left: `${pct(playheadMs)}%`, transform: "translateX(-50%)", width: 2, borderRadius: 1, background: T.heart, transition: "left 0.1s linear" }} />
          )}
          {grip(startMs)}
          {grip(endMs)}
        </div>
        <div style={{ position: "relative", height: 20, marginTop: 8 }}>{label(startMs, atA)}{label(endMs, atB)}</div>
      </div>

      <button onClick={listen} disabled={!ready} style={{ ...wideBtn(T, false), marginTop: 14, opacity: ready ? 1 : 0.45 }}>
        {listening ? <IC.Pause /> : <IC.Play />}
        {listening ? t("Stop") : t("Listen to this part")}
      </button>

      <div style={{ marginTop: 14, borderRadius: 18, background: T.inputBg, overflow: "hidden" }}>
        <EditRow label={t("Name")} value={newName} onChange={setNewName} placeholder={fallbackName} T={T} />
        <button role="switch" aria-checked={ring} onClick={() => { void toggleRing(); }} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 56, padding: "8px 16px", border: "none", background: "transparent", color: T.text, fontSize: 15, fontFamily: "inherit", textAlign: "left", cursor: "pointer" }}>
          <IC.Bell /><span style={{ flex: 1, minWidth: 0 }}>{t("Use as ringtone")}</span><Switch on={ring} T={T} />
        </button>
      </div>
    </CardSheet>
  );
}
