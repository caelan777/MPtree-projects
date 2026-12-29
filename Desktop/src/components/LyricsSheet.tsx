import { useState } from "react";
import { isWide, makeSH, fs, fw, rad, type T } from "../themes";
import { t, tn } from "../i18n";
import { IC } from "./Icons";
import { boxLink, FormBox } from "../desktop/FormBox";

// ─── LYRICS SHEET ────────────────────────────────────────────────────────────
//
// Two ways to get words onto a song, and this sheet is also where you read them.
//
//   Paste         type or paste them in.
//   Search online opens your browser on a search for this song's lyrics.
//
// MPTree does not fetch lyrics itself. An earlier version called a lyrics API
// directly, which meant the app was quietly making requests about your music;
// handing the search to your browser keeps that decision, and the request, on
// your side of the line. Nothing here leaves the device until you tap Search,
// and then it leaves as a search you can see.

type LyricsSheetProps = {
  dispName: string;
  dispArtist: string;
  /** Whatever is already stored for this song, if anything. */
  current?: string;
  onSave: (lyrics: string | null) => void;
  /** Opens a web search for these lyrics in the user's own browser. */
  onSearchOnline: () => void;
  onClose: () => void;
  T: T;
};

export function LyricsSheet({
  dispName, dispArtist, current, onSave, onSearchOnline, onClose, T,
}: LyricsSheetProps) {
  const sh = makeSH(T);
  const [text, setText] = useState(current ?? "");

  const lineCount = text.split("\n").filter(l => l.trim()).length;

  if (isWide()) return (
    <FormBox title={t("Lyrics")} sub={[dispName, dispArtist].filter(Boolean).join(", ")} T={T} width={660} onClose={onClose} keep={text !== (current ?? "")}
      go={{ label: t("Save"), onClick: () => onSave(text.trim() || null) }} side={current ? { label: t("Remove"), onClick: () => onSave(null) } : undefined}>
      <textarea autoFocus={!current} value={text} onChange={e => setText(e.target.value)} aria-label={t("Lyrics")} placeholder={t("Paste the lyrics here…")} spellCheck={false} className="dscroll"
        // Enter is a new line here, so Ctrl + Enter is the button.
        onKeyDown={e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); onSave(text.trim() || null); } }}
        style={{ display: "block", width: "100%", boxSizing: "border-box", height: "clamp(150px, calc(100vh - 380px), 440px)", resize: "none", outline: "none", background: "transparent", border: `1px solid ${T.muted}`, borderRadius: 2, padding: "12px 14px", color: T.text, fontFamily: "inherit", fontSize: 18, lineHeight: "28px" }} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20, marginTop: 10 }}>
        <span style={{ fontSize: 16, color: T.textSub }}>{lineCount > 0 ? tn(lineCount, "{n} line", "{n} lines") : t("Nothing yet")}</span>
        <button type="button" className="slink" onClick={onSearchOnline} style={boxLink(T)}>{t("Search online")}</button>
      </div>
      <p style={{ margin: "12px 0 0", fontSize: 16, color: T.textSub, lineHeight: "23px" }}>
        {t("Search opens your browser and looks up this song's lyrics. Copy what you find and paste it above.")}{" "}
        {t("Lines with a time in front, like [01:23.45], move along with the song.")}
      </p>
    </FormBox>
  );

  // Above the expanded player rather than level with it. makeSH.overlay is
  // zIndex 400 and so is the player, so at equal depth whichever renders last
  // wins, and this opened behind it.
  return (
    <div style={{ ...sh.overlay, zIndex: 420 }} onClick={onClose}>
      <div
        style={{ ...sh.sheet, maxHeight: "88vh", display: "flex", flexDirection: "column" }}
        onClick={e => e.stopPropagation()}
      >
        <div style={sh.handle} />
        <div style={sh.hdr}>
          <span style={sh.title}>{t("Lyrics")}</span>
          <button onClick={onClose} style={sh.xBtn}><IC.Close /></button>
        </div>

        <div style={{ overflowY: "auto", WebkitOverflowScrolling: "touch", padding: "0 20px 4px" }}>
          <p style={{ margin: "0 0 4px", fontSize: fs(13), color: T.textSub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {dispName}{dispArtist ? " · " + dispArtist : ""}
          </p>

          <textarea
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder={t("Paste the lyrics here…")}
            rows={12}
            style={{
              ...sh.inp, height: "auto", minHeight: 240, resize: "vertical",
              lineHeight: 1.7, fontFamily: "inherit", marginTop: 10,
            }}
          />

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 8 }}>
            <span style={{ fontSize: fs(12), color: T.muted }}>
              {lineCount > 0 ? tn(lineCount, "{n} line", "{n} lines") : t("Nothing yet")}
            </span>
            <button
              onClick={onSearchOnline}
              style={{
                display: "inline-flex", alignItems: "center", gap: 7,
                background: "transparent", border: `1px solid ${T.chipBorder}`,
                borderRadius: rad(20), padding: "7px 13px", color: T.text,
                fontSize: fs(13), fontWeight: fw(700), fontFamily: "inherit", cursor: "pointer",
                flexShrink: 0,
              }}
            >
              {IC.Search(T.text)}
              {t("Search online")}
            </button>
          </div>

          <p style={{ margin: "10px 0 0", fontSize: fs(11), color: T.muted, lineHeight: 1.6 }}>
            {t("Search opens your browser and looks up this song's lyrics. Copy what you find and paste it above.")}
          </p>
        </div>

        <div style={{ padding: "14px 20px 0", display: "flex", gap: 8, flexShrink: 0 }}>
          {current && (
            <button
              onClick={() => onSave(null)}
              style={{
                background: T.binBg, border: `1px solid ${T.binBorder}`, color: "#e8445a",
                borderRadius: rad(10), padding: "13px 16px", fontSize: fs(14), fontWeight: fw(700),
                fontFamily: "inherit", cursor: "pointer", flexShrink: 0,
              }}
            >
              {t("Remove")}
            </button>
          )}
          <button
            onClick={() => onSave(text.trim() || null)}
            style={{ ...sh.saveBtn, flex: 1, marginTop: 0 }}
          >
            {t("Save")}
          </button>
        </div>
      </div>
    </div>
  );
}
