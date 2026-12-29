import { useState } from "react";
import type { SongMenuSheetProps } from "../components/SongMenuSheet";
import { useAlbumArt } from "../hooks/useAlbumArt";
import { t } from "../i18n";
import { D } from "./DeckIcons";
import { PopMenu, PopRow, type PopItem } from "./PopMenu";
import { menuSpot } from "./pointer";

/** Everything that can be done with one song, in the wide window: a menu where
 *  the pointer is. The phone layout has SongMenuSheet for it, with the same
 *  things in it. */
export function SongMenu({
  song, dispName, dispArtist, customPhoto, isLiked, isNext, playlists,
  onPlay, onPlayNext, onAddToPlaylist, onCreatePlaylistWithSong, onEdit, onChangePhoto, onEditLyrics, onCut, onToggleLike, onShare, onRemove, onRemoveFromPlaylist,
  inPlaylistName, startOnPlaylists = false, onClose, T,
}: SongMenuSheetProps) {
  const [at] = useState(menuSpot);
  const [lists, setLists] = useState(startOnPlaylists);
  const [name, setName] = useState<string | null>(null);
  const inside = useAlbumArt(song.uri, song.albumId, !customPhoto);
  const cover = customPhoto || inside;
  const create = () => { const n = (name ?? "").trim(); if (n) { onCreatePlaylistWithSong(n); onClose(); } };

  const items: PopItem[] = [
    { id: "play", icon: <D.Play size={16} />, label: t("Play"), onClick: onPlay },
    { id: "next", icon: <D.After size={18} />, label: t("Play next"), on: isNext, note: isNext ? <D.Check size={16} /> : undefined, onClick: onPlayNext },
    { id: "add", icon: <D.Plus size={18} />, label: t("Add to playlist"), more: true, onClick: () => setLists(true) },
    { id: "like", icon: <D.Heart size={18} on={isLiked} />, label: isLiked ? t("Unlike") : t("Like"), onClick: onToggleLike },
    "line",
    { id: "edit", icon: <D.Edit size={18} />, label: t("Edit"), onClick: onEdit },
    { id: "photo", icon: <D.Image size={18} />, label: t("Photo"), onClick: onChangePhoto },
    { id: "words", icon: <D.Words size={18} />, label: t("Lyrics"), onClick: onEditLyrics },
    { id: "cut", icon: <D.Cut size={18} />, label: t("Cut"), onClick: onCut },
    { id: "share", icon: <D.Share size={18} />, label: t("Share"), onClick: onShare },
    "line",
    ...(onRemoveFromPlaylist ? [{ id: "out", icon: <D.Out size={18} />, label: t("Out of playlist"), onClick: onRemoveFromPlaylist }] : []),
    { id: "bin", icon: <D.Bin size={18} />, label: t("Move to bin"), danger: true, onClick: onRemove },
  ];

  const top = (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "6px 8px 10px" }}>
      <span style={{ width: 40, height: 40, flexShrink: 0, background: T.dim, display: "grid", placeItems: "center", color: T.textSub }}>
        {cover ? <img src={cover} alt="" style={{ width: 40, height: 40, objectFit: "cover", display: "block" }} /> : <D.Play size={14} />}
      </span>
      <span style={{ minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 17, lineHeight: "21px", fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{dispName}</span>
        <span style={{ display: "block", fontSize: 14, lineHeight: "18px", color: T.textSub, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {[dispArtist, inPlaylistName && t("in {name}", { name: inPlaylistName })].filter(Boolean).join(", ")}
        </span>
      </span>
    </div>
  );

  if (!lists) return <PopMenu T={T} at={at} label={dispName} head={top} items={items} onClose={onClose} />;
  return (
    <PopMenu T={T} at={at} width={280} label={t("Add to playlist")} onClose={onClose} head={
      <button type="button" data-pop="" className="splain sitem" onClick={() => setLists(false)} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", minHeight: 40, padding: "0 8px", borderRadius: 2, fontWeight: 500 }}>
        <D.Back size={18} />{t("Add to playlist")}
      </button>
    }>
      <div style={{ height: 1, margin: "4px 8px 6px", background: T.border }} />
      {name === null
        ? <PopRow T={T} onClose={onClose} item={{ id: "new", icon: <D.Plus size={18} />, label: t("New playlist"), stay: true, onClick: () => setName("") }} />
        : (
          <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "2px 6px 6px" }}>
            <input autoFocus value={name} onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === "Enter") create(); }} placeholder={t("Playlist name")} aria-label={t("Playlist name")} spellCheck={false}
              style={{ flex: 1, minWidth: 0, height: 36, border: 0, outline: "none", borderBottom: `1.5px solid ${T.text}`, background: "transparent", color: T.text, font: "inherit", padding: "0 4px" }} />
            <button type="button" className="slink" disabled={!name.trim()} onClick={create} style={{ height: 36, padding: "0 10px", color: name.trim() ? T.text : T.textSub, fontWeight: 500 }}>{t("Create")}</button>
          </div>
        )}
      {playlists.map(p => {
        const already = p.songIds.includes(song.id);
        return <PopRow key={p.id} T={T} onClose={onClose} item={{
          id: p.id, label: p.name, stay: true, on: already, icon: already ? <D.Check size={17} /> : null, note: String(p.songIds.length),
          onClick: () => { if (!already) onAddToPlaylist(p.id); },
        }} />;
      })}
    </PopMenu>
  );
}
