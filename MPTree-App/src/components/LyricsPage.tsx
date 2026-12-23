import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { T } from "../themes";
import { t } from "../i18n";
import { System } from "../plugins";
import { IC } from "./Icons";
import { ConfirmSheet } from "./ConfirmSheet";
import { LyricsButton } from "./LyricsButton";
import { wideBtn } from "./cardStyles";

// ─── THE LYRICS ──────────────────────────────────────────────────────────────
// Only the words, as big as the open player (Caelan, 22 Dec): no controls, no
// title. The Lyrics button stays where it was in the player, now filled, and
// turns the page off again. The pencil
// makes them editable in the same place. It fills what it is put in: the open
// player, or the same sized sheet when it is opened from a song's menu
// (LyricsSheet).
//
// MPTree does not fetch lyrics itself. An earlier version called a lyrics API,
// which meant the app was quietly making requests about your music. "Search
// online" opens your own browser on a search instead, and you paste what you
// find. Nothing leaves the device until you tap it, and then it leaves as a
// search you can see.

type Props = {
  /** What is stored for this song, if anything. */
  lyrics?: string;
  onSave: (lyrics: string | null) => void;
  onSearch: () => void;
  /** The Lyrics button: off again. */
  onBack: () => void;
  /** The arrow at the top left. */
  onClose: () => void;
  /** Whether something is being typed: whoever holds the page keeps it open. */
  onEditing?: (on: boolean) => void;
  /** Asks to leave the way the phone's back button does: true when the page
   *  dealt with it (it went from editing to reading, or asks first). */
  leaveRef?: { current: ((then?: () => void) => boolean) | null };
  T: T;
};

export function LyricsPage({ lyrics, onSave, onSearch, onBack, onClose, onEditing, leaveRef, T }: Props) {
  const saved = (lyrics ?? "").trim();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  // What the words were when the typing began: the player can be on another
  // song by the time it ends.
  const [from, setFrom] = useState("");
  const [nothing, setNothing] = useState(false);
  // What to do once "Discard changes?" is answered with yes.
  const [asking, setAsking] = useState<null | (() => void)>(null);
  const area = useRef<HTMLTextAreaElement>(null);

  const edit = (start: string) => {
    setText(start); setFrom(saved); setEditing(true); setNothing(false); onEditing?.(true);
    // The keyboard only comes for a field that is focused in the same tap.
    requestAnimationFrame(() => area.current?.focus({ preventScroll: true }));
  };
  const stop = () => { setEditing(false); setAsking(null); onEditing?.(false); };
  const changed = editing && text.trim() !== from;
  const leave = (then?: () => void) => {
    if (asking) { setAsking(null); return true; }
    if (!editing) return false;
    const go = () => { stop(); then?.(); };
    if (changed) { area.current?.blur(); setAsking(() => go); } else go();
    return true;
  };
  useEffect(() => {
    if (!leaveRef) return;
    leaveRef.current = leave;
    return () => { leaveRef.current = null; };
  });

  const save = () => { if (changed) onSave(text.trim() || null); stop(); };
  const paste = async () => {
    const got = (await System.readClipboard().catch(() => ({ text: "" }))).text.trim();
    if (!got) { setNothing(true); return; }
    if (!editing) { edit(got); return; }
    // Where the cursor is, over what is selected.
    const el = area.current;
    const a = el?.selectionStart ?? text.length, b = el?.selectionEnd ?? text.length;
    setNothing(false);
    setText(text.slice(0, a) + got + text.slice(b));
  };

  const round = { width: 36, height: 38, border: "none", background: "transparent", color: T.muted, padding: 0, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 } as const;
  const pill = { minHeight: 44, borderRadius: 22, border: "none", padding: "0 16px", fontFamily: "inherit", fontSize: 14.5, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, flexShrink: 0 } as const;
  const hint = nothing && <div role="status" style={{ fontSize: 13.5, color: T.textSub, lineHeight: 1.45 }}>{t("Nothing copied yet. Copy the lyrics first, then tap Paste.")}</div>;

  return (
    <div data-lyrics-page="" style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", background: T.sheetBg, color: T.text }}>
      <div style={{ width: 36, height: 4, background: T.dim, borderRadius: 2, margin: "10px auto 0", flexShrink: 0 }} />
      <style href="mp-words" precedence="mp">{"@keyframes mpWordsIn { from { opacity: 0; } }"}</style>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "6px 14px 0", minHeight: 44, boxSizing: "border-box", flexShrink: 0 }}>
        {editing ? (<>
          <button onClick={() => leave()} style={{ ...pill, background: "transparent", color: T.text, fontWeight: 500, padding: "0 12px" }}>{t("Cancel")}</button>
          <span style={{ fontSize: 16, fontWeight: 800, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{from ? t("Edit lyrics") : t("Add lyrics")}</span>
          <button onClick={save} style={{ ...pill, background: T.accent, color: T.playBtnFg }}>{t("Save")}</button>
        </>) : (<>
          <button onClick={onClose} aria-label={t("Close")} style={round}><IC.ChevronDown /></button>
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <LyricsButton on onClick={onBack} T={T} />
            {/* Where the player has its three dots, and as wide. */}
            {saved ? <button onClick={() => edit(saved)} aria-label={t("Edit lyrics")} style={round}><IC.Edit /></button> : <span style={{ width: 36 }} />}
          </div>
        </>)}
      </div>

      {editing ? (<>
        <textarea
          ref={area} value={text} onChange={e => setText(e.target.value)} data-own-drag=""
          placeholder={t("Paste the lyrics here…")}
          style={{
            flex: 1, minHeight: 0, width: "100%", boxSizing: "border-box", resize: "none", border: "none", outline: "none",
            background: "transparent", color: T.text, padding: "12px 24px", fontSize: 18, lineHeight: 1.7, fontFamily: "inherit",
          }}
        />
        <div style={{ borderTop: `1px solid ${T.border}`, padding: "8px 12px calc(env(safe-area-inset-bottom, 0px) + 8px)", flexShrink: 0, display: "flex", flexDirection: "column", gap: 8 }}>
          {hint}
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <button onClick={onSearch} style={{ ...pill, background: T.dim, color: T.text }}>{IC.Search(T.text)}{t("Search online")}</button>
            <button onPointerDown={e => e.preventDefault()} onClick={() => { void paste(); }} style={{ ...pill, background: T.dim, color: T.text }}><PasteIcon />{t("Paste")}</button>
            {text && <button onPointerDown={e => e.preventDefault()} onClick={() => setText("")} style={{ ...pill, background: "transparent", color: T.heart, marginLeft: "auto", padding: "0 10px" }}>{t("Clear all")}</button>}
          </div>
        </div>
      </>) : saved ? (
        <div data-own-drag="" style={{
          animation: "mpWordsIn 0.18s ease backwards",
          flex: 1, minHeight: 0, overflowY: "auto", WebkitOverflowScrolling: "touch", overscrollBehavior: "contain",
          padding: "14px 24px calc(env(safe-area-inset-bottom, 0px) + 72px)",
          fontSize: 26, lineHeight: 1.24, fontWeight: 700, letterSpacing: "-0.01em",
          WebkitMaskImage: "linear-gradient(#000 88%, transparent)", maskImage: "linear-gradient(#000 88%, transparent)",
        }}>
          {saved.split("\n").map((l, i) => l.trim()
            ? <p key={i} style={{ margin: "0 0 12px", textWrap: "balance", overflowWrap: "anywhere" }}>{l}</p>
            : <div key={i} style={{ height: 18 }} />)}
        </div>
      ) : (
        <div style={{ flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column", padding: "0 24px calc(env(safe-area-inset-bottom, 0px) + 40px)" }}>
          <div style={{ margin: "auto 0", display: "flex", flexDirection: "column", gap: 24 }}>
            <div>
              <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1.15 }}>{t("No lyrics yet")}</div>
              <div style={{ fontSize: 16, color: T.textSub, lineHeight: 1.5, marginTop: 10 }}>{t("Find them online, copy them, and come back to paste.")}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button onClick={onSearch} style={wideBtn(T)}>{IC.Search(T.playBtnFg)}{t("Search online")}</button>
              <button onClick={() => { void paste(); }} style={wideBtn(T, false)}><PasteIcon />{t("Paste")}</button>
              <button onClick={() => edit("")} style={wideBtn(T, false)}><IC.Edit />{t("Type them myself")}</button>
              {hint}
            </div>
          </div>
        </div>
      )}

      {/* On the page itself: in here it would be cut off with the player. */}
      {asking && createPortal(
        <div onClick={e => e.stopPropagation()} style={{ position: "relative", zIndex: 470 }}>
          <ConfirmSheet
            title={t("Discard changes?")} body={t("These lyrics are not saved yet.")} confirmLabel={t("Discard")}
            onConfirm={asking} onCancel={() => setAsking(null)} T={T}
          />
        </div>, document.body)}
    </div>
  );
}

function PasteIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="6" y="4" width="12" height="17" rx="2" /><path d="M9 4V2.8h6V4M9 11h6M9 15h4" />
    </svg>
  );
}
