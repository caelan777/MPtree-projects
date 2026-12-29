import { useState, type ReactNode } from "react";
import type { T } from "../themes";
import type { VinylSkin } from "../look";
import { t } from "../i18n";
import { D } from "./DeckIcons";
import { Key } from "./BigSong";
import { BigRecord } from "./BigRecord";

/** The volume: a click on the sign switches the sound off and back on. Where
 *  there is no room for the line it stands up from the sign, while the pointer
 *  or the keyboard is on it. */
export function Volume({ T, value, onChange, width = 132 }: { T: T; value: number; onChange: (v: number) => void; width?: number }) {
  // What it goes back to when the sound comes on again.
  const [before, setBefore] = useState(1);
  const [up, setUp] = useState(false);
  const pct = Math.round(value * 100);
  const line = (style: React.CSSProperties, hidden?: boolean) => (
    <input type="range" className="sline" min={0} max={1} step={0.01} value={value} aria-label={t("Volume")} aria-valuetext={`${pct}%`} title={`${pct}%`} tabIndex={hidden ? -1 : undefined} aria-hidden={hidden || undefined}
      onChange={e => onChange(Number(e.target.value))}
      style={{ ["--on" as string]: T.text, ["--off" as string]: T.sliderBg, ["--at" as string]: `${pct}%`, ...style }} />
  );
  return (
    <div style={{ display: "flex", alignItems: "center", gap: width > 0 ? 4 : 0, color: T.text, position: "relative" }}
      onPointerEnter={() => setUp(true)} onPointerLeave={() => setUp(false)} onFocus={() => setUp(true)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setUp(false); }}
      onWheel={e => onChange(Math.min(1, Math.max(0, Math.round((value - Math.sign(e.deltaY) * 0.05) * 100) / 100)))}>
      <Key label={value > 0 ? t("Mute") : t("Unmute")} size={36} onClick={() => { if (value > 0) { setBefore(value); onChange(0); } else onChange(before > 0 ? before : 1); }}>
        <D.Volume size={20} off={value === 0} low={value < 0.5} />
      </Key>
      {line({ width, opacity: width > 0 ? 1 : 0, transition: "width .28s cubic-bezier(.22, 1, .36, 1), opacity .2s", pointerEvents: width > 0 ? undefined : "none" }, width === 0)}
      {width === 0 && up && (
        // The box reaches down to the sign, or the line would go before the
        // pointer is on it.
        <div style={{ position: "absolute", left: 0, bottom: "100%", width: 36, paddingBottom: 4 }}>
          <div className="spop" style={{ height: 156, background: T.sheetBg, border: `1px solid ${T.border}`, borderRadius: 4, boxShadow: "0 14px 36px rgba(0,0,0,.38)", position: "relative" }}>
            {line({ position: "absolute", left: 17 - 66, top: 77 - 12, width: 132, transform: "rotate(-90deg)" })}
          </div>
        </div>
      )}
    </div>
  );
}

/** What is playing, small: on every page where it is not already there large. */
export function NowStrip({ T, name, artist, skin, photo, disc, ground, isPlaying, room, full = false, onOpen, onToggle, onSkip }: {
  T: T; name: string; artist: string; skin: VinylSkin; photo?: string; disc: boolean; ground: "dark" | "light"; isPlaying: boolean;
  /** How wide it may be; from 92 up. */
  room: number;
  /** All of that, and larger: under a list rather than in the bottom line. */
  full?: boolean;
  onOpen: () => void; onToggle: () => void; onSkip: (dir: 1 | -1) => void;
}) {
  // With little room the name goes first: the way back is left out, then the
  // way on, and at last only the record and its key are there.
  const tight = room < (full ? 330 : 300), R = full ? (tight ? 24 : 30) : 22;
  const named = full || room >= 170, next = full || room >= 240 || (!named && room >= 134);
  return (
    <div data-tour="d-player" className="spage" style={{ display: "flex", alignItems: "center", gap: 2, minWidth: 0, width: full ? room : undefined, maxWidth: room, color: T.text }}>
      <button type="button" className="splain splate" onClick={onOpen} title={`${name}\n${t("Open the player")}`} aria-label={`${t("Open the player")}: ${name}, ${artist}`}
        style={{ ["--out" as string]: named ? "-6px -8px -6px -6px" : "-6px", ["--round" as string]: named ? `${R + 6}px 6px 6px ${R + 6}px` : "50%", display: "flex", alignItems: "center", gap: full && !tight ? 16 : 13, minWidth: 0, flex: full ? 1 : undefined, borderRadius: 4 }}>
        <BigRecord R={R} skin={skin} photo={photo} disc={disc} on={isPlaying} ground={ground} label={0.36} />
        {named && <span style={{ minWidth: 0, flex: 1 }}>
          <span style={{ display: "block", fontSize: full ? (tight ? 18 : 20) : 17, lineHeight: full ? "25px" : "22px", fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{name}</span>
          <span style={{ display: "block", fontSize: full ? 16 : 14, lineHeight: full ? "22px" : "18px", color: T.textSub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{artist}</span>
        </span>}
      </button>
      {named && <span style={{ width: 8, flexShrink: 0 }} />}
      {!tight && <Key label={t("Previous")} size={38} onClick={() => onSkip(-1)}><D.Prev size={20} /></Key>}
      <Key label={isPlaying ? t("Pause") : t("Play")} size={38} onClick={onToggle}>{isPlaying ? <D.Pause size={22} /> : <D.Play size={22} />}</Key>
      {next && <Key label={t("Next")} size={38} onClick={() => onSkip(1)}><D.Next size={20} /></Key>}
    </div>
  );
}

/** The line along the bottom. What belongs to the page stands on the left. */
export function FootLine({ left, x, right, height, pad, children }: { left?: ReactNode; x: number; right?: ReactNode; height: number; pad: number; children?: ReactNode }) {
  return (
    <footer className="sfoot" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height, zIndex: 50, pointerEvents: "none", display: "flex", alignItems: "center", gap: 20, padding: `0 ${pad}px 10px ${x}px` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 4, pointerEvents: "auto", minWidth: 0 }}>{left}</div>
      <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 14, pointerEvents: "auto", minWidth: 0 }}>{right}</div>
      {children}
    </footer>
  );
}
