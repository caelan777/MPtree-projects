import { useState } from "react";
import { type T } from "../themes";
import { t, tn } from "../i18n";
import type { Song } from "../types";
import { readCoverPhoto, CROP_SOURCE_PX } from "../utils";
import { CropSheet } from "../lazySheets";
import { AlbumArt } from "./AlbumArt";
import { CardSheet } from "./CardSheet";
import { EditFields, EditRow, UndoIcon } from "./EditFields";
import { quietBtn, wideBtn } from "./cardStyles";

// ─── EDIT SEVERAL SONGS ──────────────────────────────────────────────────────
// The same screen as one song, without the title: that is the one field that
// is truly per song. What you leave alone stays as it is, and the line under
// the heading always says in words what Save will do (Caelan, 22 Dec: it had
// to be simpler to understand).

export type BulkEdit = {
  customArtist?: string | null;
  customPhoto?:  string | null;
};

type BulkEditSheetProps = {
  songs: { song: Song; artist: string; photo?: string }[];
  /** Some of them have an artist or a cover you gave them. */
  hasOwn: boolean;
  onSave: (u: BulkEdit) => void;
  onClose: () => void;
  T: T;
};

export function BulkEditSheet({ songs, hasOwn, onSave, onClose, T }: BulkEditSheetProps) {
  const n = songs.length;
  const [artist, setArtist] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  // What the files say comes back: your artists and covers go.
  const [back, setBack] = useState(false);
  const typed = artist.trim();
  const filled = !!typed || !!photo;
  const says = back ? t("Their own artists and covers come back.")
    : typed && photo ? t("All {n} get this cover and this artist.", { n })
    : photo ? t("All {n} get this cover.", { n })
    : typed ? t("All {n} get this artist.", { n })
    : t("Change the cover, the artist, or both.");
  const same = songs.every(s => s.artist === songs[0]?.artist) ? songs[0]?.artist : "";

  const save = () => onSave(back ? { customArtist: null, customPhoto: null }
    : { ...(typed ? { customArtist: typed } : {}), ...(photo ? { customPhoto: photo } : {}) });
  // First what you just filled in, then, asked again, what you gave them before.
  const undo = () => { if (filled || back) { setArtist(""); setPhoto(null); setBack(false); } else setBack(true); };

  const art = (i: number, size: number, place: React.CSSProperties) => {
    const s = songs[i];
    return <div style={{ position: "absolute", ...place }}><AlbumArt title="" size={size} radius={20} big customPhoto={back ? undefined : s.photo} songPath={s.song.uri} albumId={s.song.albumId} T={T} /></div>;
  };

  return (<>
    <CardSheet title={tn(n, "Edit {n} song", "Edit {n} songs")} sub={says} onClose={onClose} onBeside={filled || back ? undefined : onClose} z={400} T={T}
      foot={<>
        {(filled || back || hasOwn) && <button style={quietBtn(T)} onClick={undo}><UndoIcon />{filled || back ? t("Cancel changes") : t("Back to their own artist and cover")}</button>}
        <button onClick={save} disabled={!filled && !back} style={{ ...wideBtn(T, filled || back), ...(filled || back ? null : { color: T.textSub, cursor: "default" }) }}>{t("Save")}</button>
      </>}>
      <EditFields label={t("Choose one cover for all of them")} T={T}
        art={photo
          ? <AlbumArt title="" size={168} radius={22} customPhoto={photo} T={T} />
          : <div style={{ position: "relative", width: 196, height: 168 }}>
              {n > 1 && art(1, 146, { right: 0, top: 0 })}
              {art(0, 146, { left: 0, bottom: 0, borderRadius: 24, border: `4px solid ${T.sheetBg}`, margin: -4 })}
            </div>}
        onFile={f => { readCoverPhoto(f, CROP_SOURCE_PX).then(setCropSrc).catch(() => {}); }}>
        <EditRow label={t("Artist")} value={artist} onChange={v => { setArtist(v); setBack(false); }} placeholder={same || t("Different artists")} last T={T} />
      </EditFields>
    </CardSheet>
    {cropSrc && <CropSheet src={cropSrc} T={T} onCancel={() => setCropSrc(null)} onUse={d => { setPhoto(d); setBack(false); setCropSrc(null); }} />}
  </>);
}
