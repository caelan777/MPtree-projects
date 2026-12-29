import { useRef, useState } from "react";
import { isWide, makeSH, fs, fw, rad, type T } from "../themes";
import { t, tn } from "../i18n";
import { IC } from "./Icons";
import { readCoverPhoto, CROP_SOURCE_PX } from "../utils";
import { CropSheet } from "../lazySheets";
import { CoverPick, FormBox, Tick } from "../desktop/FormBox";

// ─── BULK EDIT SHEET ─────────────────────────────────────────────────────────
//
// Edit artist and cover for a whole selection at once. Title is
// deliberately absent: a title is the one field that is genuinely per-song, and
// setting fifty songs to the same name is never what anyone wants.
//
// Blank means "leave alone", which is what makes this safe to open on a large
// selection. That has to be explicit in the UI, because the alternative reading
// ("blank it out") would quietly wipe artists off fifty tracks. Clearing is
// possible, but only by asking for it.

export type BulkEdit = {
  customArtist?: string | null;
  customPhoto?:  string | null;
};

type BulkEditSheetProps = {
  count: number;
  onSave: (u: BulkEdit) => void;
  onClose: () => void;
  T: T;
};

export function BulkEditSheet({ count, onSave, onClose, T }: BulkEditSheetProps) {
  const sh = makeSH(T);
  const [artist, setArtist] = useState("");
  // undefined = untouched, null = clear it, string = this new photo
  const [photo,  setPhoto]  = useState<string | null | undefined>(undefined);
  // A photo that was just picked, waiting to be cropped before it counts.
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [clearArtist, setClearArtist] = useState(false);
  const pickerRef = useRef<HTMLInputElement | null>(null);

  const artistChange = clearArtist ? null : (artist.trim() || undefined);
  const nothingToDo = artistChange === undefined && photo === undefined;

  const handleSave = () => {
    if (nothingToDo) return;
    onSave({
      ...(artistChange !== undefined ? { customArtist: artistChange } : {}),
      ...(photo        !== undefined ? { customPhoto:  photo        } : {}),
    });
  };

  const toggle = (on: boolean, set: (v: boolean) => void, label: string) => (
    <button
      onClick={() => set(!on)}
      style={{
        display: "inline-flex", alignItems: "center", gap: 6,
        background: on ? T.violet + "22" : "transparent",
        border: `1px solid ${on ? T.violet : T.border}`,
        color: on ? T.violet : T.muted,
        borderRadius: rad(20), padding: "5px 11px", marginTop: 8,
        fontSize: fs(12), fontWeight: fw(700), cursor: "pointer", fontFamily: "inherit",
      }}
    >
      {on && IC.Check(T.violet)}{label}
    </button>
  );

  if (isWide()) return (
    <>
      <FormBox title={tn(count, "Edit {n} song", "Edit {n} songs")} T={T} width={640} onClose={onClose} keep={!nothingToDo}
        go={{ label: nothingToDo ? t("Nothing to change") : tn(count, "Apply to {n} song", "Apply to {n} songs"), onClick: handleSave, disabled: nothingToDo }}>
        <p style={{ margin: "0 0 20px", fontSize: 17, color: T.textSub, lineHeight: "25px" }}>
          {t("Anything you leave blank stays as it is. Titles are not changed here, since those belong to individual songs.")}
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "184px minmax(0, 1fr)", columnGap: 30, alignItems: "start" }}>
          <CoverPick T={T} input={pickerRef} picture={photo} say={photo ? t("Change") : t("Choose one for all of them")}
            onRemove={photo ? () => setPhoto(undefined) : undefined}
            onFile={f => { readCoverPhoto(f, CROP_SOURCE_PX).then(setCropSrc).catch(() => {}); }} />
          <div>
            <label htmlFor="edit-artists" style={{ ...sh.lbl, display: "block", marginTop: 0 }}>{t("Artist")}</label>
            <input id="edit-artists" autoFocus value={artist} disabled={clearArtist} onChange={e => setArtist(e.target.value)} spellCheck={false} autoComplete="off"
              placeholder={clearArtist ? t("Will be cleared") : t("Leave blank to keep")} style={{ ...sh.inp, opacity: clearArtist ? 0.5 : 1, marginBottom: 14 }} />
            <Tick T={T} on={clearArtist} onChange={setClearArtist}>{t("Clear artist instead")}</Tick>
            {!photo && <Tick T={T} on={photo === null} onChange={on => setPhoto(on ? null : undefined)}>{t("Remove photos instead")}</Tick>}
          </div>
        </div>
      </FormBox>
      {cropSrc && <CropSheet src={cropSrc} T={T} onCancel={() => setCropSrc(null)} onUse={d => { setPhoto(d); setCropSrc(null); }} />}
    </>
  );
  return (
    <div style={sh.overlay} onClick={onClose}>
      <div style={sh.sheet} onClick={e => e.stopPropagation()}>
        <div style={sh.handle} />
        <div style={sh.hdr}>
          <span style={sh.title}>
            {tn(count, "Edit {n} song", "Edit {n} songs")}
          </span>
          <button onClick={onClose} style={sh.xBtn}><IC.Close /></button>
        </div>

        <div style={{ padding: "0 20px" }}>
          <p style={{ margin: "0 0 4px", fontSize: fs(12), color: T.muted, lineHeight: 1.5 }}>
            {t("Anything you leave blank stays as it is. Titles are not changed here, since those belong to individual songs.")}
          </p>

          <div style={sh.lbl}>{t("Artist")}</div>
          <input
            value={artist} disabled={clearArtist}
            onChange={e => setArtist(e.target.value)}
            placeholder={clearArtist ? t("Will be cleared") : t("Leave blank to keep")}
            style={{ ...sh.inp, opacity: clearArtist ? 0.5 : 1 }}
          />
          {toggle(clearArtist, setClearArtist, t("Clear artist instead"))}

          <div style={sh.lbl}>{t("Cover photo")}</div>
          {photo ? (
            <div style={{ display: "flex", alignItems: "center", gap: 12, background: T.inputBg, borderRadius: rad(10), padding: "10px 14px" }}>
              <img src={photo} alt="" style={{ width: 44, height: 44, borderRadius: rad(6), objectFit: "cover" }} />
              <span style={{ flex: 1, fontSize: fs(14), color: T.text }}>
                {t("Will be set on all {n}", { n: count })}
              </span>
              <button onClick={() => setPhoto(undefined)} style={{ background: "transparent", border: "none", color: T.muted, cursor: "pointer", padding: 4, display: "flex" }}>
                <IC.Close />
              </button>
            </div>
          ) : (
            <>
              <label style={sh.photoRow}>
                <IC.Photo />
                <span style={{ marginLeft: 8, fontSize: fs(14), color: T.muted }}>
                  {photo === null ? t("Photos will be removed") : t("Choose one for all of them")}
                </span>
                <input
                  ref={pickerRef} type="file" accept="image/*" style={{ display: "none" }}
                  onChange={e => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    e.target.value = ""; readCoverPhoto(f, CROP_SOURCE_PX).then(setCropSrc).catch(() => {});
                  }}
                />
              </label>
              {toggle(photo === null, on => setPhoto(on ? null : undefined), t("Remove photos instead"))}
            </>
          )}
        </div>

        <div style={{ padding: "20px 20px 0" }}>
          <button
            onClick={handleSave}
            disabled={nothingToDo}
            style={{ ...sh.saveBtn, opacity: nothingToDo ? 0.45 : 1, cursor: nothingToDo ? "default" : "pointer" }}
          >
            {nothingToDo ? t("Nothing to change") : tn(count, "Apply to {n} song", "Apply to {n} songs")}
          </button>
        </div>
      </div>
      {/* Inside the overlay in React's tree, so a tap in the crop window
          bubbled up to the overlay's "tap outside closes" and threw the whole
          edit away, the new cover with it. */}
      {cropSrc && (
        <div onClick={e => e.stopPropagation()}>
          <CropSheet src={cropSrc} T={T} onCancel={() => setCropSrc(null)} onUse={d => { setPhoto(d); setCropSrc(null); }} />
        </div>
      )}
    </div>
  );
}
