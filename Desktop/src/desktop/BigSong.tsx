import type { ReactNode } from "react";
import type { T } from "../themes";
import type { PlayMode } from "../types";
import { t } from "../i18n";
import { D } from "./DeckIcons";
import { fitTitle } from "./fit";
import { clamp } from "./deck";

/** A button that is only its sign. */
export function Key({ label, size = 44, color, pressed, disabled, solid, onClick, onContextMenu, children, tour, style }: {
  label: string; size?: number; color?: string; pressed?: boolean; disabled?: boolean;
  /** It has a colour of its own behind the sign. */
  solid?: boolean;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void; onContextMenu?: (e: React.MouseEvent) => void;
  children: ReactNode; tour?: string; style?: React.CSSProperties;
}) {
  return (
    <button type="button" className={solid ? "skey is-solid" : "skey"} data-tour={tour} aria-label={label} title={label} aria-pressed={pressed} disabled={disabled}
      onClick={onClick} onContextMenu={onContextMenu} onDoubleClick={e => e.stopPropagation()}
      style={{ width: size, height: size, color, position: "relative", ...style }}>
      {children}
    </button>
  );
}

/** Shuffle and repeat, which look the same wherever they stand. Violet is
 *  shuffle's own colour, and nothing else's here. */
export function ModeKeys({ T, size, icon, playMode, repeatOn, repeatAll, onShuffle, onRepeat }: {
  T: T; size: number; icon: number; playMode: PlayMode; repeatOn: boolean; repeatAll: boolean; onShuffle: () => void; onRepeat: () => void;
}) {
  const shuffled = playMode === "shuffle", again = repeatOn || repeatAll;
  const dot = (color: string) => <span aria-hidden="true" style={{ position: "absolute", left: "50%", bottom: size * 0.1, width: 4, height: 4, marginLeft: -2, borderRadius: "50%", background: color }} />;
  return (
    <>
      <Key label={t("Shuffle")} size={size} pressed={shuffled} color={shuffled ? T.violet : T.textSub} onClick={onShuffle}><D.Shuffle size={icon} />{shuffled && dot(T.violet)}</Key>
      <Key label={repeatOn ? t("Repeat this song") : repeatAll ? t("Repeat all") : t("Repeat")} size={size} pressed={again} color={again ? T.text : T.textSub} onClick={onRepeat}><D.Repeat size={icon} one={repeatOn} />{again && dot(T.text)}</Key>
    </>
  );
}

/** The song that is on, large, with everything to play it by. */
export function BigSong({ T, name, artist, width, tall, ready, isPlaying, time, length, fmt, liked, playMode, repeatOn, repeatAll, picking, picked, onPick, onOpen, onToggle, onSkip, onShuffle, onRepeat, onLike, onMenu }: {
  T: T; name: string; artist: string; width: number; tall: number;
  /** Nothing has been played yet: this is the song the needle would come down on. */
  ready: boolean;
  isPlaying: boolean; time: number; length: number; fmt: (ms: number) => string; liked: boolean;
  playMode: PlayMode; repeatOn: boolean; repeatAll: boolean;
  picking: boolean; picked: boolean; onPick: () => void;
  onOpen: () => void; onToggle: () => void; onSkip: (dir: 1 | -1) => void; onShuffle: () => void; onRepeat: () => void; onLike: () => void; onMenu: () => void;
}) {
  const s = clamp(tall / 255, 0.62, 1.3);
  const title = fitTitle(name, width, 84 * s, 26, 2);
  const key = clamp(Math.round(44 * s), 38, 52), main = clamp(Math.round(56 * s), 46, 68), icon = clamp(Math.round(24 * s), 20, 28);
  return (
    <div onContextMenu={e => { e.preventDefault(); onMenu(); }} onClick={picking ? onPick : undefined}
      style={{ height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", color: T.text }}>
      <div style={{ position: "relative" }}>
        {picking && (
          <span style={{ position: "absolute", left: -30, top: title.line / 2 - 11, width: 22, height: 22, borderRadius: "50%", display: "grid", placeItems: "center", color: "#fff", background: picked ? T.violet : "transparent", boxShadow: picked ? "none" : `inset 0 0 0 1.5px ${T.textSub}` }}>{picked && <D.Check size={15} />}</span>
        )}
        <button type="button" className="splain splate" onClick={picking ? undefined : onOpen} title={picking ? name : `${name}\n${ready ? t("Play") : t("Open the player")}`} aria-label={ready ? t("Play {name}", { name }) : `${t("Open the player")}: ${name}, ${artist}`} style={{ display: "block", maxWidth: "100%" }}>
          <h1 style={{
            margin: 0, marginLeft: -title.size * 0.035, fontSize: title.size, lineHeight: `${title.line}px`, fontWeight: 500, letterSpacing: "-.025em", color: T.text,
            overflow: "hidden", overflowWrap: "anywhere", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: title.lines, paddingBottom: ".06em",
          }}>{name}</h1>
          <span style={{ display: "flex", alignItems: "baseline", gap: 16 * s, marginTop: 2 * s, fontSize: clamp(23 * s, 16, 30), lineHeight: 1.4, color: T.text, whiteSpace: "nowrap" }}>
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", opacity: 0.8 }}>{artist}</span>
            <span style={{ color: T.textSub, fontSize: clamp(19 * s, 14, 24), fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>
              {ready ? fmt(length) : t("{at} of {all}", { at: fmt(time), all: fmt(length) })}
            </span>
          </span>
        </button>
      </div>
      <div data-tour="d-player" style={{ display: "flex", alignItems: "center", gap: 4 * s, margin: `${14 * s}px 0 0 ${-(key - icon) / 2}px`, pointerEvents: picking ? "none" : "auto", opacity: picking ? 0.4 : 1 }}>
        <Key label={t("Previous")} size={key} onClick={() => onSkip(-1)}><D.Prev size={icon} /></Key>
        <Key label={isPlaying ? t("Pause") : t("Play")} size={main} solid onClick={onToggle} style={{ borderRadius: "50%", background: T.playBtnBg, color: T.playBtnFg, margin: `0 ${6 * s}px` }}>
          {isPlaying ? <D.Pause size={icon + 2} /> : <D.Play size={icon + 2} />}
        </Key>
        <Key label={t("Next")} size={key} onClick={() => onSkip(1)}><D.Next size={icon} /></Key>
        <ModeKeys T={T} size={key} icon={icon - 2} playMode={playMode} repeatOn={repeatOn} repeatAll={repeatAll} onShuffle={onShuffle} onRepeat={onRepeat} />
        <Key label={liked ? t("Unlike") : t("Like")} size={key} pressed={liked} color={liked ? T.text : T.textSub} onClick={onLike}><D.Heart size={icon - 2} on={liked} /></Key>
        <Key label={t("More options for {name}", { name })} size={key} color={T.textSub} onClick={onMenu}><D.More size={icon - 2} /></Key>
      </div>
    </div>
  );
}
