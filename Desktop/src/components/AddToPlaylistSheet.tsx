import { useState } from "react";
import { isWide, makeSH, fs, fw, rad, type T } from "../themes";
import { t, tn } from "../i18n";
import type { Playlist } from "../types";
import { IC } from "./Icons";
import { D } from "../desktop/DeckIcons";
import { FormBox } from "../desktop/FormBox";
import { typeTo } from "../desktop/trap";
import { clothsFor, TinySleeve } from "../desktop/Sleeve";

// ─── ADD TO PLAYLIST SHEET ───────────────────────────────────────────────────
// Standalone playlist picker, used when the songs being added are NOT a single
// row — multi-select on the Songs page. The one-song case lives inline in
// SongMenuSheet, because there it is one continuous choice inside a menu that
// is already open; here there is no menu to nest inside.

type AddToPlaylistSheetProps = {
  /** How many songs are being added — shown in the title. */
  count: number;
  playlists: Playlist[];
  onAddToPlaylist: (playlistId: string) => void;
  onCreatePlaylist: (name: string) => void;
  onClose: () => void;
  T: T;
};

export function AddToPlaylistSheet({
  count, playlists, onAddToPlaylist, onCreatePlaylist, onClose, T,
}: AddToPlaylistSheetProps) {
  const sh = makeSH(T);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);

  if (isWide()) {
    const make = () => { const n = newName.trim(); if (n) onCreatePlaylist(n); };
    // The same sleeves as on the playlists page.
    const cloths = clothsFor(playlists.map(p => p.id));
    const row: React.CSSProperties = { display: "flex", alignItems: "center", gap: 14, width: "100%", minHeight: 46, padding: "0 12px", borderRadius: 2, fontSize: 19, lineHeight: "26px" };
    return (
      <FormBox title={tn(count, "Add {n} song to…", "Add {n} songs to…")} T={T} width={480} onClose={onClose} keep={!!newName.trim()}
        go={creating ? { label: t("Create"), onClick: make, disabled: !newName.trim() } : undefined}>
        <div style={{ margin: "-4px -12px 0", paddingBottom: creating ? 0 : 20, ["--hover" as string]: T.dim }}
          onKeyDown={e => {
            if ((e.target as HTMLElement).tagName === "INPUT") return;
            const all = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-row]")], i = all.indexOf(document.activeElement as HTMLElement);
            const to = e.key === "ArrowDown" ? i + 1 : e.key === "ArrowUp" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : -2;
            if (to !== -2) { all[Math.max(0, Math.min(all.length - 1, to))]?.focus(); e.preventDefault(); e.stopPropagation(); }
            else if (!e.ctrlKey && !e.metaKey && !e.altKey && typeTo(all, e.key)) { e.preventDefault(); e.stopPropagation(); }
          }}>
          {creating ? (
            <div style={{ padding: "0 12px 14px" }}>
              <input autoFocus value={newName} onChange={e => setNewName(e.target.value)} placeholder={t("Playlist name")} aria-label={t("Playlist name")} spellCheck={false} autoComplete="off" style={sh.inp}
                onKeyDown={e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setCreating(false); setNewName(""); } }} />
            </div>
          ) : (
            <button type="button" autoFocus data-row="" className="splain sitem" onClick={() => setCreating(true)} style={row}>
              <span style={{ width: 24, display: "grid", placeItems: "center", flexShrink: 0 }}><D.Plus size={21} /></span>{t("New playlist")}
            </button>
          )}
          {playlists.length === 0 && !creating && <p style={{ margin: "8px 12px 0", fontSize: 17, lineHeight: "25px", color: T.textSub }}>{t("No playlists yet. Create one to add these songs to it.")}</p>}
          {playlists.map((pl, i) => (
            <button key={pl.id} type="button" data-row="" data-say={pl.name} className="splain sitem" onClick={() => onAddToPlaylist(pl.id)} style={row}>
              <TinySleeve cloth={cloths[i]} photo={pl.coverPhoto} edge={T.border} size={24} />
              <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{pl.name}</span>
              <span style={{ fontSize: 16, color: T.textSub, fontVariantNumeric: "tabular-nums" }}>{pl.songIds.length}</span>
            </button>
          ))}
        </div>
      </FormBox>
    );
  }

  return (
    <div style={{ ...sh.overlay, zIndex: 420 }} onClick={onClose}>
      <div
        style={{ ...sh.sheet, paddingBottom: 24, maxHeight: "80vh", display: "flex", flexDirection: "column" }}
        onClick={e => e.stopPropagation()}
      >
        <div style={sh.handle} />

        <div style={{ ...sh.hdr, flexShrink: 0 }}>
          <span style={sh.title}>
            {tn(count, "Add {n} song to…", "Add {n} songs to…")}
          </span>
          <button onClick={onClose} style={sh.xBtn}><IC.Close /></button>
        </div>

        <div style={{ height: 1, background: T.border, flexShrink: 0 }} />

        <div style={{ overflowY: "auto", WebkitOverflowScrolling: "touch" }}>
          {creating ? (
            <div style={{ padding: "14px 20px 8px" }}>
              <input
                autoFocus value={newName} onChange={e => setNewName(e.target.value)}
                placeholder={t("Playlist name")} style={sh.inp}
                onKeyDown={e => {
                  if (e.key === "Enter" && newName.trim()) onCreatePlaylist(newName.trim());
                  if (e.key === "Escape") { setCreating(false); setNewName(""); }
                }}
              />
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                <button
                  onClick={() => { setCreating(false); setNewName(""); }}
                  style={{ flex: 1, padding: 12, background: T.dim, color: T.text, border: "none", borderRadius: rad(12), fontSize: fs(14), fontWeight: fw(700), cursor: "pointer", fontFamily: "inherit" }}
                >
                  {t("Cancel")}
                </button>
                <button
                  onClick={() => { if (newName.trim()) onCreatePlaylist(newName.trim()); }}
                  disabled={!newName.trim()}
                  style={{ flex: 1, padding: 12, background: T.accent, color: T.playBtnFg, border: "none", borderRadius: rad(12), fontSize: fs(14), fontWeight: fw(700), cursor: newName.trim() ? "pointer" : "default", opacity: newName.trim() ? 1 : 0.5, fontFamily: "inherit" }}
                >
                  {t("Create")}
                </button>
              </div>
            </div>
          ) : (
            <Row icon={<IC.Plus />} label={t("New playlist")} onClick={() => setCreating(true)} T={T} />
          )}

          {playlists.length === 0 && !creating && (
            <div style={{ padding: "18px 20px 24px", color: T.muted, fontSize: fs(13), lineHeight: 1.6 }}>
              {t("No playlists yet. Create one to add these songs to it.")}
            </div>
          )}

          {playlists.map(pl => (
            <Row
              key={pl.id}
              icon={
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />
                </svg>
              }
              label={pl.name}
              trailing={<span style={{ color: T.muted, fontSize: fs(12) }}>{pl.songIds.length}</span>}
              onClick={() => onAddToPlaylist(pl.id)}
              T={T}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function Row({ icon, label, trailing, onClick, T }: {
  icon: React.ReactNode; label: string; trailing?: React.ReactNode; onClick: () => void; T: T;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        width: "100%", background: "transparent", border: "none",
        padding: "14px 20px", cursor: "pointer", fontFamily: "inherit",
        color: T.text, fontSize: fs(15), textAlign: "left",
      }}
    >
      <span style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <span style={{ display: "flex", width: 20, justifyContent: "center", flexShrink: 0 }}>{icon}</span>
        {label}
      </span>
      {trailing}
    </button>
  );
}
