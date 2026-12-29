import { useState } from "react";
import { BackButton, PAGE_IN, PageInStyle, WideTop, usePageOnTop } from "./FullPage";
import { Loading } from "./Loading";
import { isWide, pageColumn, pageFrame, pagePad, fs, fw, rad, type T } from "../themes";
import { D } from "../desktop/DeckIcons";
import { t, tn } from "../i18n";
import { isDesktop } from "../plugins";
import type { Song, SongMeta } from "../types";
import { songArtist, songName } from "../utils";
import type { Deleted } from "../sync/engine";
import { AlbumArt } from "./AlbumArt";
import { IC } from "./Icons";
import { ConfirmSheet } from "./ConfirmSheet";

// ─── BIN VIEW ────────────────────────────────────────────────────────────────
// Signed in to an MPTree account the bin has a second tab: songs deleted for
// good on this phone, which the other phones still have and can send back.

type BinViewProps = {
  removedSongs: Song[];
  meta: Record<string, SongMeta>;
  onRestore: (s: Song) => void;
  /** Permanently delete a single song: removes the file from the device too. */
  onDeleteForever: (s: Song) => void;
  /** Permanently delete every song currently in the bin. */
  onEmptyBin: () => void;
  /** What else deleting these for good does, with an MPTree account. */
  deleteNote?: (songs: Song[]) => string | null;
  /** Signed in: songs deleted for good on this device. */
  deleted?: Deleted[];
  /** The list above is not known yet (MPTree was only just opened). */
  deletedLoading?: boolean;
  onRestoreDeleted?: (fps: string[]) => void;
  /** Play a bin song, using the bin as the queue. */
  onPlaySong: (s: Song, list: Song[]) => void;
  /** Pause/resume the current song (tap on the already-playing row). */
  onTogglePlay: () => void;
  /** id of the currently-playing song, to highlight it. */
  currentSongId?: string | null;
  /** Whether playback is running, for the art overlay icon. */
  isPlaying?: boolean;
  onClose: () => void;
  T: T;
};

function TrashIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  );
}

export function BinView({ removedSongs, meta, onRestore, onDeleteForever, onEmptyBin, deleteNote, deleted, deletedLoading, onRestoreDeleted, onPlaySong, onTogglePlay, currentSongId, isPlaying, onClose, T }: BinViewProps) {
  const top = usePageOnTop(410);
  const dispName   = (s: Song) => songName(s, meta[s.id]);
  const dispArtist = (s: Song) => songArtist(s, meta[s.id]);

  // Song pending single-item delete confirmation, or `true` for "empty bin" confirmation.
  const [deleteSong,    setDeleteSong]    = useState<Song | null>(null);
  const [confirmEmpty,  setConfirmEmpty]  = useState(false);
  const [tab, setTab] = useState<"bin" | "deleted">("bin");
  const showDeleted = !!deleted && tab === "deleted";

  const withNote = (body: string, songs: Song[]) => {
    const note = deleteNote?.(songs);
    return note ? `${body}\n\n${note}` : body;
  };

  const questions = (
    <>
      {deleteSong && (
        <ConfirmSheet
          // Windows has a bin of its own, and that is where the file goes.
          title={isDesktop ? t("Delete the file?") : t("Delete permanently")}
          body={withNote(isDesktop ? t("\"{name}\" leaves MPTree, and its file goes to the Recycle Bin of Windows.", { name: dispName(deleteSong) })
            : t("\"{name}\" will be permanently deleted from your device. This can't be undone.", { name: dispName(deleteSong) }), [deleteSong])}
          confirmLabel={isDesktop ? t("Delete") : t("Delete Forever")} forGood
          onConfirm={() => { onDeleteForever(deleteSong); setDeleteSong(null); }}
          onCancel={() => setDeleteSong(null)}
          T={T}
        />
      )}
      {confirmEmpty && (
        <ConfirmSheet
          title={isDesktop ? t("Empty the bin?") : t("Empty bin")}
          body={withNote(isDesktop ? tn(removedSongs.length, "{n} song leaves MPTree, and its file goes to the Recycle Bin of Windows.", "{n} songs leave MPTree, and their files go to the Recycle Bin of Windows.") : tn(removedSongs.length, "{n} song will be permanently deleted from your device. This can't be undone.", "{n} songs will be permanently deleted from your device. This can't be undone."), removedSongs)}
          confirmLabel={t("Delete All")} forGood
          onConfirm={() => { onEmptyBin(); setConfirmEmpty(false); }}
          onCancel={() => setConfirmEmpty(false)}
          T={T}
        />
      )}
    </>
  );

  // The wide window: beside the record, its songs as lines of text.
  if (isWide()) {
    const tab = (id: "bin" | "deleted", label: string, n: number) => (
      <button type="button" role="tab" className="slink" aria-selected={(id === "deleted") === showDeleted} onClick={() => setTab(id)}
        style={{ height: 36, padding: 0, fontSize: 18, color: (id === "deleted") === showDeleted ? T.text : T.textSub, fontWeight: (id === "deleted") === showDeleted ? 500 : 400 }}>{label}{n > 0 ? ` (${n})` : ""}</button>
    );
    return (
      <div className={PAGE_IN} style={{ position: "fixed", inset: 0, background: T.bg, zIndex: 410, display: "flex", flexDirection: "column", ...pageFrame(T, top) }}>
        <PageInStyle />
        <WideTop title={t("Bin")} onLeave={onClose} T={T} right={!showDeleted && removedSongs.length > 0 && (
          <button type="button" className="slink" onClick={() => setConfirmEmpty(true)} style={{ height: 40, padding: "0 10px", color: T.text, fontSize: 17, textDecoration: "underline", textDecorationThickness: 1, textUnderlineOffset: 5 }}>{t("Empty Bin")}</button>
        )} />
        {deleted && <div role="tablist" style={{ display: "flex", gap: 24, paddingBottom: 10, flexShrink: 0 }}>{tab("bin", t("In the bin"), removedSongs.length)}{tab("deleted", t("Deleted here"), deleted.length)}</div>}
        {showDeleted ? (
          deletedLoading && !deleted!.length ? <Loading T={T} /> : <DeletedList deleted={deleted!} onRestore={fps => onRestoreDeleted?.(fps)} T={T} />
        ) : (
          <div className="spage-scroll">
            <div style={{ ...pageColumn(), padding: pagePad(8, 0, 28) }}>
              <p style={{ margin: "0 0 14px", fontSize: 17, lineHeight: "25px", color: T.textSub, maxWidth: 560 }}>
                {removedSongs.length ? t("They stay out of MPTree until you put them back. The files themselves are still on this computer.") : t("Bin is empty. Songs you remove wait here, so you can put them back.")}
              </p>
              {removedSongs.map(song => {
                const on = currentSongId === song.id;
                return (
                  <div key={song.id} className="srow" style={{ display: "flex", alignItems: "center", gap: 14, borderTop: `1px solid ${T.border}`, padding: "9px 0" }}>
                    <button type="button" className="splain" onClick={() => { if (on) onTogglePlay(); else onPlaySong(song, removedSongs); }}
                      aria-label={t(on && isPlaying ? "Pause" : "Play {name}", { name: dispName(song) })} style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 12, borderRadius: 3 }}>
                      <span style={{ width: 18, flexShrink: 0, color: on ? T.text : T.textSub, display: "flex" }}>{on && isPlaying ? <D.Pause size={16} /> : <D.Play size={15} />}</span>
                      <span style={{ minWidth: 0 }}>
                        <span style={{ display: "block", fontSize: 19, lineHeight: "25px", fontWeight: on ? 500 : 400, color: T.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{dispName(song)}</span>
                        <span style={{ display: "block", fontSize: 15.5, lineHeight: "20px", color: T.textSub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{dispArtist(song) || t("Unknown Artist")}</span>
                      </span>
                    </button>
                    <button type="button" className="slink" onClick={() => onRestore(song)} style={{ height: 38, padding: "0 14px", color: T.text, fontSize: 16, boxShadow: `inset 0 0 0 1px ${T.muted}` }}>{t("Restore")}</button>
                    <button type="button" className="skey" onClick={() => setDeleteSong(song)} aria-label={`${t("Delete the file")}: ${dispName(song)}`} title={t("Delete the file")} style={{ width: 38, height: 38, color: T.textSub, marginRight: -9 }}><D.Bin size={20} /></button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        {questions}
      </div>
    );
  }

  const tabBtn = (id: "bin" | "deleted", label: string, n: number) => (
    <button
      role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
      style={{
        flex: 1, padding: "8px 6px", borderRadius: rad(9), border: "none", cursor: "pointer",
        fontSize: fs(13), fontWeight: fw(700), fontFamily: "inherit",
        background: tab === id ? T.accent : "transparent", color: tab === id ? T.playBtnFg : T.muted,
      }}>
      {label}{n > 0 ? ` · ${n}` : ""}
    </button>
  );

  return (
    <div className={PAGE_IN} style={{ position: "fixed", inset: 0, background: T.bg, zIndex: 410, display: "flex", flexDirection: "column", ...pageFrame(T, top) }}>
      <PageInStyle />
      {/* The app draws edge to edge, so a full-screen page has to step over the
          status bar itself. Without this the close button sat under the clock. */}
      <div style={{ display: "flex", alignItems: "center", gap: 2, padding: "calc(env(safe-area-inset-top, 0px) + 8px) 16px 8px 10px", borderBottom: deleted ? "none" : `1px solid ${T.border}` }}>
        <BackButton onClick={onClose} T={T} />
        <span style={{ fontSize: fs(20), fontWeight: fw(800), letterSpacing: "-0.01em", color: T.text }}>{t("Removed Songs")}</span>
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10 }}>
          {!showDeleted && <span style={{ fontSize: fs(13), color: T.muted }}>{tn(removedSongs.length, "{n} song", "{n} songs")}</span>}
          {!showDeleted && removedSongs.length > 0 && (
            <button
              onClick={() => setConfirmEmpty(true)}
              style={{ padding: "6px 11px", background: "transparent", border: "1px solid #e8445a55", borderRadius: rad(8), color: "#e8445a", fontSize: fs(12), fontWeight: fw(700), cursor: "pointer", whiteSpace: "nowrap" }}
            >
              {t("Empty Bin")}
            </button>
          )}
        </div>
      </div>

      {deleted && (
        <div style={{ padding: "0 16px 12px", borderBottom: `1px solid ${T.border}` }}>
          <div role="tablist" style={{ display: "flex", gap: 2, background: T.surface, borderRadius: rad(12), padding: 3, border: `1px solid ${T.border}` }}>
            {tabBtn("bin", t("In the bin"), removedSongs.length)}
            {tabBtn("deleted", t("Deleted here"), deleted.length)}
          </div>
        </div>
      )}

      {showDeleted ? (
        deletedLoading && !deleted!.length
          ? <Loading T={T} />
          : <DeletedList deleted={deleted!} onRestore={fps => onRestoreDeleted?.(fps)} T={T} />
      ) : removedSongs.length === 0 ? (
        <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: T.muted, gap: 12 }}>
          <IC.Bin />
          <div style={{ fontSize: fs(15), fontWeight: fw(600) }}>{t("Bin is empty")}</div>
          <div style={{ fontSize: fs(13) }}>{t("Removed songs appear here")}</div>
        </div>
      ) : (
        <div style={{ flex: 1, overflowY: "auto", WebkitOverflowScrolling: "touch", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
          <div style={{ padding: "10px 16px 6px", fontSize: fs(12), color: T.muted }}>
            {t("These songs won't be re-added when you scan. Tap Restore to bring them back, or use the trash icon to delete a song permanently.")}
          </div>
          {removedSongs.map(song => {
            const isCurrent = currentSongId === song.id;
            return (
            <div key={song.id} style={{ display: "flex", alignItems: "center", padding: "10px 16px", gap: 10, borderBottom: `1px solid ${T.border}`, background: isCurrent ? T.card : "transparent" }}>
              <div
                onClick={() => { if (isCurrent) onTogglePlay(); else onPlaySong(song, removedSongs); }}
                style={{ display: "flex", alignItems: "center", gap: 10, flex: 1, minWidth: 0, cursor: "pointer" }}
              >
                <div style={{ position: "relative", flexShrink: 0 }}>
                  <AlbumArt title={dispName(song)} size={44} active={isCurrent} customPhoto={meta[song.id]?.customPhoto} songPath={song.uri} albumId={song.albumId} T={T} />
                  {isCurrent && (
                    <div style={{ position: "absolute", inset: 0, borderRadius: rad(8), background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {isPlaying
                        ? <svg width="18" height="18" viewBox="0 0 24 24" fill="#fff"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>
                        : <svg width="18" height="18" viewBox="0 0 24 24" fill="#fff"><polygon points="6 4 20 12 6 20 6 4"/></svg>}
                    </div>
                  )}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: fs(15), fontWeight: fw(600), color: isCurrent ? T.accent : T.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {dispName(song)}
                  </div>
                  <div style={{ fontSize: fs(13), color: T.muted, opacity: 0.7, marginTop: 2 }}>
                    {dispArtist(song)}
                  </div>
                </div>
              </div>
              <button
                onClick={() => onRestore(song)}
                style={{ display: "flex", alignItems: "center", gap: 5, padding: "7px 12px", background: T.dim, border: "none", borderRadius: rad(8), color: T.text, fontSize: fs(13), fontWeight: fw(600), cursor: "pointer", flexShrink: 0 }}
              >
                <IC.Restore /> {t("Restore")}
              </button>
              <button
                onClick={() => setDeleteSong(song)}
                title={t("Delete permanently")}
                style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 32, height: 32, background: "transparent", border: "none", borderRadius: rad(8), color: "#e8445a", cursor: "pointer", flexShrink: 0 }}
              >
                <TrashIcon />
              </button>
            </div>
            );
          })}
        </div>
      )}

      {questions}
    </div>
  );
}

/** Songs deleted for good on this device. The ones another device still has
 *  can come back; the rest are gone from every device and shown greyed out. */
function DeletedList({ deleted, onRestore, T }: { deleted: Deleted[]; onRestore: (fps: string[]) => void; T: T }) {
  const back = deleted.filter(d => d.canRestore && !d.restoring);
  if (isWide()) return (
    <div className="spage-scroll">
      <div style={{ ...pageColumn(), padding: pagePad(8, 0, 28) }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 20, marginBottom: 14 }}>
          <p style={{ margin: 0, flex: 1, fontSize: 17, lineHeight: "25px", color: T.textSub, maxWidth: 560 }}>
            {deleted.length ? t("Deleted from this device only. Your other devices still have them. Get one back, and it's copied here again.")
              : t("Delete a song permanently, and it's only gone from this device. Your other devices keep it, and it shows up here so you can get it back.")}
          </p>
          {back.length > 1 && <button type="button" className="slink" onClick={() => onRestore(back.map(d => d.fp))} style={{ height: 26, padding: 0, color: T.text, fontSize: 17, textDecoration: "underline", textDecorationThickness: 1, textUnderlineOffset: 5 }}>{t("Get all back")}</button>}
        </div>
        {deleted.map(d => (
          <div key={d.fp} style={{ display: "flex", alignItems: "center", gap: 14, borderTop: `1px solid ${T.border}`, padding: "9px 0" }}>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontSize: 19, lineHeight: "25px", color: d.canRestore ? T.text : T.textSub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{d.title}</span>
              <span style={{ display: "block", fontSize: 15.5, lineHeight: "20px", color: T.textSub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{d.restoring ? t("Coming back…") : d.canRestore ? d.artist : t("No device has it any more")}</span>
            </span>
            {d.canRestore && !d.restoring && <button type="button" className="slink" onClick={() => onRestore([d.fp])} style={{ height: 38, padding: "0 14px", color: T.text, fontSize: 16, boxShadow: `inset 0 0 0 1px ${T.muted}` }}>{t("Get back")}</button>}
          </div>
        ))}
      </div>
    </div>
  );
  if (!deleted.length) {
    return (
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: T.muted, gap: 10, padding: "0 32px", textAlign: "center" }}>
        <IC.Bin />
        <div style={{ fontSize: fs(15), fontWeight: fw(600) }}>{t("Nothing deleted here")}</div>
        <div style={{ fontSize: fs(13), lineHeight: 1.5 }}>{t("Delete a song permanently, and it's only gone from this device. Your other devices keep it, and it shows up here so you can get it back.")}</div>
      </div>
    );
  }
  return (
    <div style={{ flex: 1, overflowY: "auto", WebkitOverflowScrolling: "touch", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
      <div style={{ padding: "10px 16px 6px", fontSize: fs(12), color: T.muted, lineHeight: 1.5, display: "flex", alignItems: "flex-start", gap: 10 }}>
        <span style={{ flex: 1 }}>{t("Deleted from this device only. Your other devices still have them. Get one back, and it's copied here again.")}</span>
        {back.length > 1 && (
          <button onClick={() => onRestore(back.map(d => d.fp))}
            style={{ flexShrink: 0, padding: "6px 11px", background: T.dim, border: "none", borderRadius: rad(8), color: T.text, fontSize: fs(12), fontWeight: fw(700), cursor: "pointer", fontFamily: "inherit" }}>
            {t("Get all back")}
          </button>
        )}
      </div>
      {deleted.map(d => (
        <div key={d.fp} style={{ display: "flex", alignItems: "center", padding: "10px 16px", gap: 10, borderBottom: `1px solid ${T.border}`, opacity: d.canRestore ? 1 : 0.45 }}>
          <div style={{ width: 44, height: 44, borderRadius: rad(8), background: T.dim, flexShrink: 0 }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: fs(15), fontWeight: fw(600), color: T.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{d.title}</div>
            <div style={{ fontSize: fs(13), color: T.muted, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {d.restoring ? t("Coming back…") : d.canRestore ? (d.artist) : t("No device has it any more")}
            </div>
          </div>
          {d.canRestore && !d.restoring && (
            <button onClick={() => onRestore([d.fp])}
              style={{ display: "flex", alignItems: "center", gap: 5, padding: "7px 12px", background: T.dim, border: "none", borderRadius: rad(8), color: T.text, fontSize: fs(13), fontWeight: fw(600), cursor: "pointer", flexShrink: 0, fontFamily: "inherit" }}>
              <IC.Restore /> {t("Get back")}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
