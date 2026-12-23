import { useEffect, useRef, useState } from "react";
import { type T } from "../themes";
import { t } from "../i18n";
import type { Song } from "../types";
import { readCoverPhoto, isMissingArtist, CROP_SOURCE_PX } from "../utils";
import { CropSheet } from "../lazySheets";
import { AudioPlayer } from "../plugins";
import { artKey, peekArt } from "../artCache";
import { useAlbumArt } from "../hooks/useAlbumArt";
import { AlbumArt } from "./AlbumArt";
import { IC } from "./Icons";
import { CardSheet } from "./CardSheet";
import { EditFields, EditRow, UndoIcon } from "./EditFields";
import { quietBtn, wideBtn } from "./cardStyles";

// ─── EDIT SONG ───────────────────────────────────────────────────────────────
// The cover large with a camera on it, the title, the artist, and Save
// (Caelan, 22 Dec). "Cancel changes" puts the song's own title, artist and
// cover back, as they are in the file; it only shows when there is something
// to put back, and like everything here it counts once you tap Save.

/** undefined: not touched. null: yours is taken off, so the file's shows again. */
export type SongEdit = { customName?: string | null; customArtist?: string | null; customPhoto?: string | null; noCover?: boolean; photoFromFile?: boolean };

type EditSheetProps = {
  song: Song;
  /** As they show now. */
  name: string;
  artist: string;
  /** The photo you gave it, if any; without one the file's cover shows. */
  currentPhoto?: string;
  /** The photo was taken off before. */
  noCover?: boolean;
  /** Your photo is the file's cover, placed by hand. */
  photoFromFile?: boolean;
  /** Open straight onto the photo picker, for a song without a photo. Used by
   *  the menu's "Photo" button, the same edit aimed at one field. With a photo
   *  there is a choice: another one, adjust it, or take it off. */
  focusPhoto?: boolean;
  onSave: (u: SongEdit) => void;
  onClose: () => void;
  T: T;
};

export function EditSheet({ song, name: nameNow, artist: artistNow, currentPhoto, noCover = false, photoFromFile = false, focusPhoto = false, onSave, onClose, T }: EditSheetProps) {
  const ownName = song.title, ownArtist = isMissingArtist(song.artist) ? "" : song.artist;
  const [name,   setName]   = useState(nameNow);
  const [artist, setArtist] = useState(artistNow);
  const [photo,  setPhoto]  = useState<string | null | undefined>(undefined);
  // A photo that was just picked, waiting to be cropped before it counts.
  const [crop, setCrop] = useState<{ src: string; file: boolean } | null>(null);
  // Where the photo that shows was cut from, to place it again from the whole.
  const [from, setFrom] = useState<{ src: string | null; file: boolean }>({ src: null, file: photoFromFile });
  const [gone, setGone] = useState(noCover);
  const fileArt = useAlbumArt(song.uri, song.albumId, true, true, true);
  const [hadPhoto] = useState(() => !noCover && !!(currentPhoto || peekArt(artKey(song.uri, song.albumId)) || fileArt));

  // "Photo" in the song menu opens this aimed at one field, so the picker
  // comes up on its own. The click has to come from a real element rather than
  // input.click() on a detached node, or Android's WebView ignores it.
  const pickerRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (!focusPhoto || hadPhoto) return;
    const id = setTimeout(() => pickerRef.current?.click(), 260);
    return () => clearTimeout(id);
  }, [focusPhoto, hadPhoto]);

  const yours = photo === undefined ? currentPhoto : photo ?? undefined;
  const shown = gone ? undefined : yours ?? fileArt ?? undefined;
  const adjust = async () => {
    const file = !yours || from.file;
    if (!file) { setCrop({ src: from.src ?? yours!, file }); return; }
    const { art } = await AudioPlayer.getAlbumArt({ path: song.uri, original: true }).catch(() => ({ art: "" }));
    const src = art ? `data:image/jpeg;base64,${art}` : shown;
    if (src) setCrop({ src, file });
  };
  const small: React.CSSProperties = { ...wideBtn(T, false), width: "auto", minHeight: 40, padding: "0 16px", borderRadius: 20, fontSize: 13.5, gap: 7 };
  // An emptied field is the file's own again: the placeholder shows what that is.
  const nm = name.trim() || ownName, ar = artist.trim() || ownArtist;
  const photoChanged = photo !== undefined || gone !== noCover;
  const changed = nm !== nameNow || ar !== artistNow || photoChanged;
  const isOwn = name.trim() === ownName && artist.trim() === ownArtist && !yours && !gone;

  const save = () => {
    if (!changed) { onClose(); return; }
    onSave({
      ...(nm !== nameNow ? { customName: nm === ownName ? null : nm } : {}),
      ...(ar !== artistNow ? { customArtist: ar === ownArtist ? null : ar } : {}),
      ...(photoChanged ? { customPhoto: gone ? null : photo === undefined ? currentPhoto ?? null : photo, noCover: gone, photoFromFile: !gone && !!yours && from.file } : {}),
    });
  };

  return (<>
    <CardSheet title={t("Edit song")} sub={t("Your music file stays as it is")} onClose={onClose} onBeside={changed ? undefined : onClose} z={400} T={T}
      foot={<>
        {!isOwn && <button style={quietBtn(T)} onClick={() => { setName(ownName); setArtist(ownArtist); setPhoto(currentPhoto ? null : undefined); setGone(false); }}><UndoIcon />{t("Cancel changes")}</button>}
        <button onClick={save} style={wideBtn(T)}>{t("Save")}</button>
      </>}>
      <EditFields inputRef={pickerRef} label={t("Choose another cover")} T={T}
        art={<AlbumArt title={nm} size={168} radius={22} big customPhoto={shown} T={T} />}
        under={shown && <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
          <button onClick={() => { void adjust(); }} style={small}><IC.Crop />{t("Adjust photo")}</button>
          <button onClick={() => { setGone(true); setPhoto(currentPhoto ? null : undefined); }} style={{ ...small, color: T.heart }}><IC.Trash />{t("Remove photo")}</button>
        </div>}
        onFile={f => { readCoverPhoto(f, CROP_SOURCE_PX).then(src => setCrop({ src, file: false })).catch(() => {}); }}>
        <EditRow label={t("Title")} value={name} onChange={setName} placeholder={ownName} T={T} />
        <EditRow label={t("Artist")} value={artist} onChange={setArtist} placeholder={ownArtist || t("Add artist name…")} last T={T} />
      </EditFields>
    </CardSheet>
    {crop && <CropSheet src={crop.src} T={T} onCancel={() => setCrop(null)} onUse={d => { setPhoto(d); setGone(false); setFrom({ src: crop.file ? null : crop.src, file: crop.file }); setCrop(null); }} />}
  </>);
}
