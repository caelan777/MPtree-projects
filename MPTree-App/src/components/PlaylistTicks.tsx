import { memo, useMemo, useState } from "react";
import { makeSH, type T } from "../themes";
import { t, tn } from "../i18n";
import type { Playlist, Song } from "../types";
import { AlbumArt } from "./AlbumArt";
import { IC } from "./Icons";
import { SelectCheck } from "./MultiSelectBar";

// The playlists with a tick each (Caelan, 22 Dec): a tap puts the songs in, a
// second tap takes them out, and it stays open for the next one. Used for one
// song (its menu) and for several (AddToPlaylistSheet).

export function PlaylistTicks({ playlists, ids, songs, photoOf, onAdd, onTake, onCreate, T }: {
  playlists: Playlist[];
  /** The songs being put in. */
  ids: string[];
  /** The library, for the covers. */
  songs: Song[];
  photoOf: (id: string) => string | undefined;
  onAdd: (playlistId: string, ids: string[]) => void;
  onTake: (playlistId: string, ids: string[]) => void;
  onCreate: (name: string) => void;
  T: T;
}) {
  const sh = makeSH(T);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  // What went in from here, per playlist: only that goes out again, so songs
  // that were in it already stay when several are unticked.
  const [put, setPut] = useState<Record<string, string[]>>({});
  const byId = useMemo(() => new Map(songs.map(s => [s.id, s])), [songs]);

  const create = () => {
    const name = newName.trim();
    if (!name) return;
    onCreate(name);
    setCreating(false); setNewName("");
  };
  const half = { flex: 1, minWidth: 0, padding: 13, border: "none", borderRadius: 14, fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" } as const;
  const row = { display: "flex", alignItems: "center", gap: 14, width: "100%", minHeight: 64, background: "transparent", border: "none", padding: "6px 6px", cursor: "pointer", fontFamily: "inherit", color: T.text, textAlign: "left" } as const;

  // Only the name while a new one is made: with a long list under it the field
  // went off the top of the screen above the keyboard.
  if (creating) return (
    <div style={{ padding: "2px 2px 4px" }}>
      <input autoFocus value={newName} onChange={e => setNewName(e.target.value)} placeholder={t("Playlist name")} style={sh.inp}
        onKeyDown={e => { if (e.key === "Enter") create(); if (e.key === "Escape") { setCreating(false); setNewName(""); } }} />
      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
        <button onClick={() => { setCreating(false); setNewName(""); }} style={{ ...half, background: T.dim, color: T.text }}>{t("Cancel")}</button>
        <button onClick={create} disabled={!newName.trim()} style={{ ...half, background: T.accent, color: T.playBtnFg, opacity: newName.trim() ? 1 : 0.5 }}>{t("Create")}</button>
      </div>
    </div>
  );

  return (
    <div>
      <button onClick={() => setCreating(true)} style={row}>
        <span style={{ width: 48, height: 48, borderRadius: 12, background: T.dim, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><IC.Plus /></span>
        <span style={{ fontSize: 16, fontWeight: 700 }}>{t("New playlist")}</span>
      </button>
      {playlists.length === 0 && (
        <div style={{ padding: "8px 6px 12px", color: T.textSub, fontSize: 14, lineHeight: 1.5 }}>
          {ids.length === 1 ? t("No playlists yet. Create one to add this song to it.") : t("No playlists yet. Create one to add these songs to it.")}
        </div>
      )}
      {playlists.map(pl => {
        const have = new Set(pl.songIds);
        const inIt = ids.filter(id => have.has(id)).length;
        const all = ids.length > 0 && inIt === ids.length;
        const mine = put[pl.id]?.filter(id => have.has(id)) ?? [];
        const count = tn(pl.songIds.length, "{n} song", "{n} songs");
        const sub = ids.length === 1 ? count
          : mine.length && mine.length < ids.length ? t("{n} added, {m} were in it already", { n: mine.length, m: ids.length - mine.length })
          : mine.length ? t("{n} added", { n: mine.length })
          : inIt ? t("{n} of {m} are in it already", { n: inIt, m: ids.length }) : count;
        return (
          <button key={pl.id} aria-pressed={all} style={row} onClick={() => {
            if (all) {
              onTake(pl.id, mine.length ? mine : ids);
              setPut(p => ({ ...p, [pl.id]: [] }));
            } else {
              const add = ids.filter(id => !have.has(id));
              onAdd(pl.id, add);
              setPut(p => ({ ...p, [pl.id]: add }));
            }
          }}>
            <PlaylistArt pl={pl} byId={byId} photoOf={photoOf} T={T} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "block", fontSize: 16, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{pl.name}</span>
              <span style={{ display: "block", fontSize: 13, color: T.textSub, marginTop: 3 }}>{sub}</span>
            </span>
            <SelectCheck on={all} size={28} T={T} />
          </button>
        );
      })}
    </div>
  );
}

/** Its own cover, or those of its first four songs. */
const PlaylistArt = memo(function PlaylistArt({ pl, byId, photoOf, T }: { pl: Playlist; byId: Map<string, Song>; photoOf: (id: string) => string | undefined; T: T }) {
  const box = { width: 48, height: 48, borderRadius: 12, overflow: "hidden", flexShrink: 0, background: T.dim } as const;
  if (pl.coverPhoto) return <span style={{ ...box, background: `center/cover no-repeat url(${pl.coverPhoto})` }} />;
  const first = pl.songIds.map(id => byId.get(id)).filter((s): s is Song => !!s).slice(0, 4);
  if (first.length < 4) {
    const s = first[0];
    return <AlbumArt title="" size={48} radius={12} customPhoto={s && photoOf(s.id)} songPath={s?.uri} albumId={s?.albumId} T={T} />;
  }
  return (
    <span style={{ ...box, display: "grid", gridTemplateColumns: "24px 24px" }}>
      {first.map(s => <AlbumArt key={s.id} title="" size={24} radius={0} customPhoto={photoOf(s.id)} songPath={s.uri} albumId={s.albumId} T={T} />)}
    </span>
  );
});
