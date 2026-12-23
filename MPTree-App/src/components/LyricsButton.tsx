import type { T } from "../themes";
import { t } from "../i18n";
import { IC } from "./Icons";

/** The Lyrics button at the top of the open player. The lyrics page has the
 *  same one in the same place, filled: one button that goes on and off. Off
 *  it is as quiet as the three dots beside it
 *  (Caelan, 22 Dec). Both top bars have the same sizes for it. */
export function LyricsButton({ on, onClick, T }: { on: boolean; onClick: () => void; T: T }) {
  return (
    <button onClick={onClick} aria-label={t("Lyrics")} aria-pressed={on} style={{
      display: "inline-flex", alignItems: "center", gap: 6, height: 36, padding: "0 14px", flexShrink: 0,
      background: on ? T.accent : "transparent", color: on ? T.playBtnFg : T.muted, border: "none", borderRadius: 18,
      fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer",
    }}>
      <IC.Lyrics /><span>{t("Lyrics")}</span>
    </button>
  );
}
