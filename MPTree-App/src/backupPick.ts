import type { Playlist, SongMeta } from "./types";
import type { BackupData, BackupParts } from "./storage";
import type { BackupPlace, CloudApp } from "./plugins";
import { t, tn } from "./i18n";

// ─── WHAT A BACKUP HOLDS ─────────────────────────────────────────────────────
//
// In Backup the person picks tiles: All songs, and any of their playlists
// (BackupPage). Likes, covers, names and settings always go along with the
// songs; the bin never does. Settings only come back with All songs. These two turn a pick into what goes into a
// backup, and into what comes back out of one.

export type BackupPick = {
  /** Every song, not only those in the playlists picked. */
  all: boolean;
  /** The playlists picked, by id. */
  playlists: string[];
};

export const nothingPicked = (p: BackupPick) => !p.all && p.playlists.length === 0;

/** The file a song plays: a cut's id is its file's path with "__cut__..." on it. */
export const fileOf = (id: string) => id.split("__cut__")[0];

/** Which songs (ids) a backup made with `pick` takes. */
export function songIdsFor(pick: BackupPick, songIds: string[], playlists: Playlist[]): Set<string> {
  if (pick.all) return new Set(songIds);
  const picked = new Set(pick.playlists);
  const ids = new Set<string>();
  for (const p of playlists) if (picked.has(p.id)) for (const id of p.songIds) ids.add(id);
  return ids;
}

const CUT = "__cut__";

/** A song's key in a backup: its id when that is its file or a cut of it,
 *  else its path. Playlists and the cut list keep a cut's own id this way, so
 *  a cut comes back as the cut and not as the whole song. */
export const songKey = (s: { id?: string; path: string }) =>
  s.id && fileOf(s.id) === s.path ? s.id : s.path;

/** A key from the old phone on this one: its file moved by `remap`, a cut's
 *  "__cut__..." kept on the end. */
export function remapKey(key: string, remap: (path: string) => string): string {
  const i = key.indexOf(CUT);
  return i >= 0 ? remap(key.slice(0, i)) + key.slice(i) : remap(key);
}

/** The name each song gets in the backup's music folder: its own file name,
 *  and for a second song of the same name "name (2).mp3". Before, the second
 *  was left out, and on restore both pointed at the first one's file. */
export function entryNames(paths: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  const taken = new Set<string>();
  for (const p of paths) {
    if (out[p]) continue;
    const base = (p.split(/[\\/]/).pop() || "song").replace(/[\\/:*?"<>|]/g, "_");
    const dot = base.lastIndexOf(".");
    const stem = dot > 0 ? base.slice(0, dot) : base, ext = dot > 0 ? base.slice(dot) : "";
    let name = base;
    for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${stem} (${n})${ext}`;
    taken.add(name.toLowerCase());
    out[p] = name;
  }
  return out;
}

/** The name a song has in a backup's music folder. Backups from before
 *  entryNames have only the file name. */
export const nameInBackup = (data: BackupData, path: string) =>
  data.musicNames?.[path] ?? (path.split(/[\\/]/).pop() ?? path);

/** A backup cut down to what was picked to come back: the playlists picked,
 *  and the songs of All songs or of those playlists, with their likes, covers
 *  and names. `files`: the original paths of the songs to unpack. The
 *  settings only come back with All songs: someone restoring one playlist
 *  does not want their language and theme changed. */
export function restoreOf(data: BackupData, pick: BackupPick): { data: BackupData; files: string[] } {
  const picked = new Set(pick.playlists);
  const playlists = (data.playlists ?? []).filter(p => picked.has(p.id));
  const wanted = new Set<string>();
  for (const p of playlists) for (const s of p.songs) wanted.add(fileOf(s.path));
  const keep = (key: string) => pick.all || wanted.has(fileOf(key));
  const meta: BackupData["meta"] = {};
  for (const [key, value] of Object.entries(data.meta ?? {})) if (keep(key)) meta[key] = value;
  const files = (data.musicFiles ?? []).filter(keep);
  const was: BackupParts = data.parts ?? { playlists: true, covers: true, details: true, bin: true, settings: false };
  return {
    data: {
      ...data,
      playlists,
      meta,
      liked: (data.liked ?? []).filter(keep),
      cutTracks: (data.cutTracks ?? []).filter(c => keep(c.path)),
      removedSongs: [],
      musicFiles: files,
      settings: pick.all ? data.settings : undefined,
      // No playlist picked: the playlists here are left as they are.
      parts: { ...was, playlists: playlists.length > 0, bin: false, settings: pick.all && was.settings },
    },
    files,
  };
}

/** About how big a set of songs is, from their length: 256 kbps, and 4 MB
 *  for a song whose length is not known. */
export function bytesOf(durationsMs: (number | undefined)[]): number {
  let n = 0;
  for (const d of durationsMs) n += d && d > 0 ? (d / 1000) * 32_000 : 4_000_000;
  return n;
}

/** How big a backup of these songs is: each file once (a cut is its song's
 *  file), at its real size where it is known. The guess from the length alone
 *  was far too small for FLAC and WAV: "about 1 GB" became "needs 4 GB". */
export function backupBytes(songs: { uri: string; duration?: number; isCut?: boolean }[], sizes: Map<string, number> | null): number {
  const seen = new Set<string>();
  let n = 0;
  for (const s of songs) {
    const f = fileOf(s.uri);
    if (seen.has(f)) continue;
    seen.add(f);
    const real = sizes?.get(f);
    n += real !== undefined && real >= 0 ? real : bytesOf([s.isCut ? undefined : s.duration]);
  }
  return n;
}

// ── Copies an earlier restore made ─────────────────────────────────────────
// A restore in 1.7.0 and 1.7.1 unpacked every song into
// Music/MPTree/MPTree_Backup_..., also songs that were still on the phone,
// so restoring on the same phone put the whole library in twice (and again at
// every restore). The copy is the same file: same name, same size.

const RESTORE_FOLDER = /[\\/]MPTree[\\/]MPTree_Backup_[^\\/]+[\\/]/;
export const inRestoreFolder = (path: string) => RESTORE_FOLDER.test(path);

/** Each extra copy, with the song it is a copy of: a file in a restore's
 *  folder with the same name and size as a song elsewhere, or as an earlier
 *  copy when the song itself is not here any more. Only files in a restore's
 *  folder are ever named; two songs of the person's own are left alone. */
export function restoreCopies(songs: { uri: string; isCut?: boolean; dateAdded?: number }[], sizes: Map<string, number>): { copy: string; keep: string }[] {
  const groups = new Map<string, { uri: string; at: number }[]>();
  const seen = new Set<string>();
  for (const s of songs) {
    if (s.isCut || seen.has(s.uri)) continue;
    seen.add(s.uri);
    const size = sizes.get(s.uri);
    if (size === undefined || size < 0) continue;
    const key = `${(s.uri.split(/[\\/]/).pop() ?? "").toLowerCase()}|${size}`;
    const g = groups.get(key);
    if (g) g.push({ uri: s.uri, at: s.dateAdded ?? 0 }); else groups.set(key, [{ uri: s.uri, at: s.dateAdded ?? 0 }]);
  }
  const out: { copy: string; keep: string }[] = [];
  for (const g of groups.values()) {
    if (g.length < 2 || !g.some(x => inRestoreFolder(x.uri))) continue;
    const own = g.find(x => !inRestoreFolder(x.uri));
    const keep = own ?? [...g].sort((a, b) => a.at - b.at || a.uri.localeCompare(b.uri))[0];
    for (const x of g) if (x !== keep && inRestoreFolder(x.uri)) out.push({ copy: x.uri, keep: keep.uri });
  }
  return out;
}

type Meta = Record<string, SongMeta>;
type Movable = { id: string; uri: string; isCut?: boolean };

/** What stays once the copies are gone: each copy's names, cover, likes and
 *  plays joined to the song it is a copy of (where both have something, the
 *  copy's, as the playlists pointed at it after the restore, so that is the
 *  one that was edited), playlists and cuts pointing at the song, the copy out
 *  of the bin. */
export function foldCopies<S extends Movable>(
  pairs: { copy: string; keep: string }[],
  lib: { meta: Meta; playlists: Playlist[]; songs: S[]; removed: S[] },
): { meta: Meta; playlists: Playlist[]; songs: S[]; removed: S[] } {
  const to = new Map(pairs.map(p => [p.copy, p.keep]));
  const move = (id: string) => {
    const i = id.indexOf(CUT);
    const file = i >= 0 ? id.slice(0, i) : id;
    const keep = to.get(file);
    return keep ? keep + (i >= 0 ? id.slice(i) : "") : id;
  };
  const meta: Meta = { ...lib.meta };
  for (const id of Object.keys(lib.meta)) {
    const next = move(id);
    if (next === id) continue;
    const c = lib.meta[id], k = meta[next] ?? {};
    const joined: SongMeta = { ...k };
    for (const f of ["customName", "customArtist", "customGenre", "customLyrics", "customPhoto"] as const) if (c[f]) joined[f] = c[f];
    if (c.liked || k.liked) joined.liked = true;
    const plays = Math.max(c.playCount ?? 0, k.playCount ?? 0);
    if (plays) joined.playCount = plays;
    const last = Math.max(c.lastPlayedAt ?? 0, k.lastPlayedAt ?? 0);
    if (last) joined.lastPlayedAt = last;
    meta[next] = joined;
    delete meta[id];
  }
  const playlists = lib.playlists.map(p => {
    const ids = [...new Set(p.songIds.map(move))];
    return ids.length === p.songIds.length && ids.every((x, i) => x === p.songIds[i]) ? p : { ...p, songIds: ids };
  });
  const moveSongs = (list: S[]) => {
    const out: S[] = [];
    const have = new Set<string>();
    for (const s of list) {
      if (!s.isCut && to.has(s.uri)) continue;
      const m = s.isCut && to.has(s.uri) ? { ...s, id: move(s.id), uri: to.get(s.uri)! } : s;
      if (have.has(m.id)) continue;
      have.add(m.id);
      out.push(m);
    }
    return out;
  };
  return { meta, playlists, songs: moveSongs(lib.songs), removed: moveSongs(lib.removed) };
}

/** For tests and logs; the pages use fmtBytes. */
export function sizeText(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  return `${Math.max(1, Math.round(bytes / 1e6))} MB`;
}

// ── The steps of the Backup pages (components/BackupPage.tsx) ──────────────

export type BackupStep =
  | { kind: "home" }
  | { kind: "pick"; initial?: BackupPick }
  | { kind: "where"; pick: BackupPick }
  | { kind: "busy"; title: string; line: string; done: number; total: number; unit: "songs" | "bytes" | "none"; stop?: boolean }
  | { kind: "made"; app: BackupPlace; what: string; failed?: number }
  | { kind: "from" }
  | { kind: "restorePick"; data: BackupData }
  | { kind: "restored"; songs: number; playlists: number; missing?: number; restart?: boolean }
  /** `retry`: Try again goes back to picking from this backup, without
   *  reading it in once more. `settings`: the fix is in Android's settings
   *  for MPTree (music access), so the page offers to open them. */
  | { kind: "error"; message: string; back: "home" | "from"; retry?: BackupData; settings?: boolean };

export const CLOUD_NAME: Record<CloudApp, string> = { drive: "Google Drive", onedrive: "OneDrive", dropbox: "Dropbox" };

/** Where the back arrow (and Android's back) goes from a step; null leaves
 *  Backup, "stay" is a step that cannot be left halfway. */
export function backOf(s: BackupStep): BackupStep | null | "stay" {
  switch (s.kind) {
    case "home": return null;
    case "pick": return { kind: "home" };
    case "where": return { kind: "pick", initial: s.pick };
    case "busy": return "stay";
    case "made": case "restored": return null;
    case "from": return { kind: "home" };
    case "restorePick": return { kind: "from" };
    case "error": return s.retry ? { kind: "restorePick", data: s.retry } : { kind: s.back };
  }
}

/** "All songs, 2 playlists", "3 playlists", "All songs". */
export function pickText(pick: BackupPick, total: number): string {
  const lists = pick.playlists.length;
  if (pick.all && lists > 0 && lists === total) return t("Everything");
  if (pick.all && lists > 0) return `${t("All songs")}, ${tn(lists, "{n} playlist", "{n} playlists")}`;
  if (pick.all) return t("All songs");
  return tn(lists, "{n} playlist", "{n} playlists");
}
