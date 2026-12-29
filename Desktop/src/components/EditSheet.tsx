import { useEffect, useRef, useState } from "react";
import { isWide, makeSH, fs, fw, rad, type T } from "../themes";
import type { Song } from "../types";
import { t } from "../i18n";
import { IC } from "./Icons";
import { readCoverPhoto, CROP_SOURCE_PX } from "../utils";
import { CropSheet } from "../lazySheets";
import { AlbumArt } from "./AlbumArt";
import { CoverPick, FormBox } from "../desktop/FormBox";

// ─── EDIT SHEET ──────────────────────────────────────────────────────────────
//
// FIX: now receives currentPhoto so submitting without changing the photo
// no longer wipes previously stored cover art.
//
// The onSave payload uses three values for customPhoto:
//   undefined  → no change (don't touch stored customPhoto)
//   null       → user explicitly removed the photo
//   string     → new photo data URI

type EditSheetProps = {
  name: string;
  artist: string;
  currentPhoto?: string;
  /** The song itself, for the cover that is in its file. */
  song?: Song;
  /** Open straight onto the photo picker. Used by the menu's "Photo" button,
   *  which is the same edit, just aimed at one field. */
  focusPhoto?: boolean;
  onSave: (u: {
    customName?:   string;
    customArtist?: string;
    customPhoto?:  string | null;
  }) => void;
  onClose: () => void;
  T: T;
};

export function EditSheet({ name: initName, artist: initArtist, currentPhoto, song, focusPhoto = false, onSave, onClose, T }: EditSheetProps) {
  const [name,   setName]   = useState(initName);
  const [artist, setArtist] = useState(initArtist);
  // undefined = unchanged, null = cleared, string = new photo
  const [photo,  setPhoto]  = useState<string | null | undefined>(undefined);
  // A photo that was just picked, waiting to be cropped before it counts.
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const sh = makeSH(T);

  // "Photo" in the song menu opens this sheet aimed at one field, so the picker
  // comes up on its own. The click has to come from a real element rather than
  // input.click() on a detached node, or Android's WebView ignores it.
  const pickerRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (!focusPhoto) return;
    const id = setTimeout(() => pickerRef.current?.click(), 260);
    return () => clearTimeout(id);
  }, [focusPhoto]);

  const previewPhoto = photo !== undefined ? photo : currentPhoto;

  const handleSave = () => {
    onSave({
      // Only what was typed: a name that was just shown stays the file's own.
      customName:   name   !== initName   ? name.trim()   || undefined : undefined,
      customArtist: artist !== initArtist ? artist.trim() || undefined : undefined,
      // Only include in payload if something actually changed
      ...(photo !== undefined ? { customPhoto: photo } : {}),
    });
  };

  if (isWide()) return (
    <>
      <FormBox title={t("Edit song")} T={T} width={640} onClose={onClose} keep={photo !== undefined || name !== initName || artist !== initArtist} go={{ label: t("Save"), onClick: handleSave }}>
        <div style={{ display: "grid", gridTemplateColumns: "184px minmax(0, 1fr)", columnGap: 30, alignItems: "start" }}>
          <CoverPick T={T} input={pickerRef} picture={previewPhoto} say={previewPhoto ? t("Change") : t("Choose a picture")}
            under={song && <AlbumArt title="" size={184} songPath={song.uri} albumId={song.albumId} big radius={0} T={T} />}
            onRemove={previewPhoto ? () => setPhoto(null) : undefined}
            onFile={f => { readCoverPhoto(f, CROP_SOURCE_PX).then(setCropSrc).catch(() => {}); }} />
          <div>
            <label htmlFor="edit-title" style={{ ...sh.lbl, display: "block", marginTop: 0 }}>{t("Title")}</label>
            <input id="edit-title" autoFocus={!focusPhoto} value={name} onChange={e => setName(e.target.value)} spellCheck={false} autoComplete="off" style={sh.inp} />
            <label htmlFor="edit-artist" style={{ ...sh.lbl, display: "block", marginTop: 26 }}>{t("Artist")}</label>
            <input id="edit-artist" value={artist} onChange={e => setArtist(e.target.value)} placeholder={t("Add artist name…")} spellCheck={false} autoComplete="off" style={sh.inp} />
          </div>
        </div>
      </FormBox>
      {cropSrc && <CropSheet src={cropSrc} T={T} onCancel={() => setCropSrc(null)} onUse={d => { setPhoto(d); setCropSrc(null); }} />}
    </>
  );
  return (
    <div style={sh.overlay}>
      <div style={sh.sheet}>
        <div style={sh.handle} />
        <div style={sh.hdr}>
          <span style={sh.title}>{t("Edit song")}</span>
          <button onClick={onClose} style={sh.xBtn}><IC.Close /></button>
        </div>
        <div style={{ padding: "0 20px" }}>
          <div style={sh.lbl}>{t("Title")}</div>
          <input value={name} onChange={e => setName(e.target.value)} style={sh.inp} />
          <div style={sh.lbl}>{t("Artist")}</div>
          <input value={artist} onChange={e => setArtist(e.target.value)} placeholder={t("Add artist name…")} style={sh.inp} />
          <div style={sh.lbl}>{t("Cover photo")}</div>

          {previewPhoto ? (
            <div style={{ display: "flex", alignItems: "center", gap: 12, background: T.inputBg, borderRadius: rad(10), padding: "10px 14px" }}>
              <img src={previewPhoto} alt={t("Cover")} style={{ width: 44, height: 44, borderRadius: rad(6), objectFit: "cover" }} />
              <span style={{ flex: 1, fontSize: fs(14), color: T.text }}>{t("Cover photo set")}</span>
              <label style={{ cursor: "pointer" }}>
                <span style={{ fontSize: fs(13), color: T.text, fontWeight: fw(600), textDecoration: "underline" }}>{t("Change")}</span>
                <input ref={pickerRef} type="file" accept="image/*" style={{ display: "none" }} onChange={e => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  e.target.value = ""; readCoverPhoto(f, CROP_SOURCE_PX).then(setCropSrc).catch(() => {});
                }} />
              </label>
              <button
                onClick={() => setPhoto(null)}
                style={{ background: "transparent", border: "none", color: T.muted, cursor: "pointer", padding: 4, display: "flex" }}>
                <IC.Close />
              </button>
            </div>
          ) : (
            <label style={sh.photoRow}>
              <IC.Photo />
              <span style={{ marginLeft: 8, fontSize: fs(14), color: T.muted }}>{t("Choose from device")}</span>
              <input ref={pickerRef} type="file" accept="image/*" style={{ display: "none" }} onChange={e => {
                const f = e.target.files?.[0];
                if (!f) return;
                e.target.value = ""; readCoverPhoto(f, CROP_SOURCE_PX).then(setCropSrc).catch(() => {});
              }} />
            </label>
          )}
        </div>
        <div style={{ padding: "20px 20px 0" }}>
          <button onClick={handleSave} style={sh.saveBtn}>{t("Save")}</button>
        </div>
      </div>
      {cropSrc && (
        <CropSheet src={cropSrc} T={T} onCancel={() => setCropSrc(null)} onUse={d => { setPhoto(d); setCropSrc(null); }} />
      )}
    </div>
  );
}