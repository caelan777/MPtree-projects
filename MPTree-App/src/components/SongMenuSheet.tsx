import { useState } from "react";
import { makeSH, type T } from "../themes";
import { t } from "../i18n";
import type { Song, Playlist } from "../types";
import { AlbumArt } from "./AlbumArt";
import { IC } from "./Icons";
import { SongActionTiles } from "./MultiSelectBar";
import { PlaylistTicks } from "./PlaylistTicks";
import { floatCard, roundBtn, wideBtn } from "./cardStyles";

// ─── SONG MENU SHEET ─────────────────────────────────────────────────────────
// The per-song action menu, opened from the "⋮" button on a row. It is the
// selection's actions card: the same floating card, the same tiles four to a
// row, the same round close button. Picking one song and opening its menu
// therefore look like one thing, which they are.
//
// Two panes live in here: the tiles, and the "add to playlist" picker.
// Keeping the picker inline avoids a second stacked overlay for what is really
// one continuous choice.

type SongMenuSheetProps = {
  song: Song;
  dispName: string;
  dispArtist: string;
  customPhoto?: string;
  isLiked: boolean;
  /** Set to play next / the phone's ringtone: their tiles light up. */
  isNext?: boolean;
  isRingtone?: boolean;
  playlists: Playlist[];
  /** The library and the photos you gave songs, for the playlists' covers. */
  songs: Song[];
  photoOf: (id: string) => string | undefined;
  onPlay: () => void;
  onPlayNext: () => void;
  onAddToPlaylist: (playlistId: string) => void;
  /** A second tap on a playlist it is in: out of it again. */
  onTakeFromPlaylist: (playlistId: string) => void;
  onCreatePlaylistWithSong: (name: string) => void;
  onEdit: () => void;
  /** Opens the same edit sheet aimed at the cover photo. */
  onChangePhoto: () => void;
  /** Makes this track the device ringtone. */
  onSetRingtone: () => void;
  /** Paste, look up, or clear this song's lyrics. */
  onEditLyrics: () => void;
  onCut: () => void;
  onToggleLike: () => void;
  onShare: () => void;
  /** Sends the song to the bin. */
  onRemove: () => void;
  /** Only supplied when the menu was opened from inside a real playlist:
   *  pulls the song out of that playlist without touching the library. */
  onRemoveFromPlaylist?: () => void;
  /** The playlist the menu was opened in, said under the artist. */
  inPlaylistName?: string;
  /** Open straight on the playlist picker: "Add to" in the player's menu. */
  startOnPlaylists?: boolean;
  onClose: () => void;
  T: T;
};

export function SongMenuSheet({
  song, dispName, dispArtist, customPhoto, isLiked, isNext, isRingtone, playlists, songs, photoOf,
  onPlay, onPlayNext, onAddToPlaylist, onTakeFromPlaylist, onCreatePlaylistWithSong,
  onEdit, onChangePhoto, onSetRingtone, onEditLyrics, onCut, onToggleLike, onShare, onRemove, onRemoveFromPlaylist,
  inPlaylistName, startOnPlaylists = false, onClose, T,
}: SongMenuSheetProps) {
  const sh = makeSH(T);
  const [pane, setPane] = useState<"actions" | "playlists">(startOnPlaylists ? "playlists" : "actions");
  const sub = pane === "playlists" ? t("Tick every playlist it belongs in") : [dispArtist, inPlaylistName && t("in {name}", { name: inPlaylistName })].filter(Boolean).join(" · ");

  return (
    // It stays open after everything but Play (Caelan, 21 Nov), so it sits
    // just under what it opens: Edit, Cut, Lyrics, the question before the bin
    // (all 400 and up) and the toasts (500). Still over the mini player.
    <div style={{ ...sh.overlay, zIndex: 390, padding: "0 12px calc(env(safe-area-inset-bottom, 0px) + 12px)", boxSizing: "border-box" }} onClick={onClose}>
      <div
        style={{ ...floatCard(T), width: "100%", maxHeight: "min(82vh, calc(100% - env(safe-area-inset-top, 0px) - 12px))", display: "flex", flexDirection: "column", padding: 12, animation: "mpCardUp 0.3s cubic-bezier(0.22, 1, 0.36, 1) both" }}
        onClick={e => e.stopPropagation()}
      >
        {/* Song header: what the tiles apply to. */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "2px 2px 12px 4px", flexShrink: 0 }}>
          <AlbumArt title={dispName} size={44} active={false} customPhoto={customPhoto} songPath={song.uri} albumId={song.albumId} T={T} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 16, fontWeight: "700", color: T.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {dispName}
            </div>
            {sub && (
              <div style={{ fontSize: 13, color: T.textSub, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {sub}
              </div>
            )}
          </div>
          <button onClick={onClose} aria-label={t("Close")} style={roundBtn(T)}><IC.Close /></button>
        </div>

        {pane === "actions" ? (
          <SongActionTiles T={T} a={{
            isLiked, isNext, isRingtone, onPlay, onPlayNext, onToggleLike, onShare, onEditLyrics, onCut, onSetRingtone,
            onChangePhoto, onEdit, onRemoveFromPlaylist, onBin: onRemove,
            onAddToPlaylist: () => setPane("playlists"),
          }} />
        ) : (
          <>
            <div style={{ overflowY: "auto", WebkitOverflowScrolling: "touch", minHeight: 0 }}>
              <PlaylistTicks playlists={playlists} ids={[song.id]} songs={songs} photoOf={photoOf}
                onAdd={onAddToPlaylist} onTake={onTakeFromPlaylist} onCreate={onCreatePlaylistWithSong} T={T} />
            </div>
            <button onClick={() => { if (startOnPlaylists) onClose(); else setPane("actions"); }} style={{ ...wideBtn(T), marginTop: 10, flexShrink: 0 }}>{t("Done")}</button>
          </>
        )}
      </div>
    </div>
  );
}
