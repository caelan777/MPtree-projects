import { Preferences } from "@capacitor/preferences";
import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";
import { CapacitorZip } from "@capgo/capacitor-zip";
import type { Song, FilterId, PlayMode, Playlist, Theme } from "./types";
import { makeCutId } from "./types";
import { remapKey, songKey } from "./backupPick";
// Registered once in plugins.ts; see the note there.
import { MusicScanner } from "./plugins";

// ─── Keys ─────────────────────────────────────────────────────────────────────

const KEY_SESSION    = "mptree_session";
const KEY_META       = "mptree_meta";
const KEY_REMOVED    = "mptree_removed";
const KEY_CUT_TRACKS = "mptree_cut_tracks";
const KEY_PLAYLISTS  = "mptree_playlists";

// ─── Session ──────────────────────────────────────────────────────────────────

export interface Session {
  filter?:         FilterId;
  playMode?:       PlayMode;
  /** Repeat the song that is on. Before it was its own switch it was
   *  playMode "repeat", which is still read as this. */
  repeat?:         boolean;
  /** Repeat the whole queue: after the last song the first comes again. */
  repeatAll?:      boolean;
  currentId?:      string;
  /** The queue, when it is not simply the Songs list in its order: shuffled,
   *  or a playlist's. */
  queueIds?:       string[];
  /** Where the music plays from: "pl:<id>", "smart:<id>", or absent for the
   *  Songs page. Without it a reopened app forgot the playlist, said "All
   *  songs" over its queue, and fell back to the whole library at the next
   *  song. */
  playSource?:     string;
  positionMs?:     number;
  isPlaying?:      boolean;
  crossfadeMs?:    number;
  playbackSpeed?:  number;
  eqEnabled?:      boolean;
  eqBandLevels?:   number[];
  theme?:          Theme;
  playNextQueue?:  string[];
}

export async function saveSession(session: Session): Promise<void> {
  try {
    await Preferences.set({ key: KEY_SESSION, value: JSON.stringify(session) });
  } catch { /* ignore — best effort */ }
}

export async function loadSession(): Promise<Session> {
  try {
    const { value } = await Preferences.get({ key: KEY_SESSION });
    if (value) return JSON.parse(value) as Session;
  } catch { /* fall through */ }
  return {};
}

// ─── Meta ─────────────────────────────────────────────────────────────────────

export type SongMetaStore = Record<string, {
  customName?:   string;
  customArtist?: string;
  customGenre?:  string;
  customLyrics?: string;
  customPhoto?:  string;
  noCover?:      boolean;
  photoFromFile?: boolean;
  liked?:        boolean;
  lastPlayedAt?: number;
  playCount?:    number;
}>;

// ── Debounced meta save ───────────────────────────────────────────────────────

let _metaFlushTimer: ReturnType<typeof setTimeout> | null = null;
let _pendingMeta:    SongMetaStore | null = null;

// ── When the details could not be read ───────────────────────────────────────
// The details (names, artists, covers, likes, plays) are one big entry, mostly
// covers. loadMeta used to give an empty list for any failure, and the app
// went on as if there were no details: the next save wrote that empty list
// over them, and sync told the account every name and cover had been taken
// off. Now a read that fails is tried again; if it still fails, nothing is
// written over what is stored and sync holds off (metaHeld), until the next
// start reads it. A stored entry that is not a list at all cannot come back:
// it is kept aside under KEY_META_BAD, and saving goes on.

const KEY_META_BAD = "mptree_meta_unreadable";
let _metaHeld = false;
/** True when the details could not be read at start: nothing may be written
 *  over them, and the MPTree account waits. */
export const metaHeld = () => _metaHeld;

// ── A second copy, in a file ─────────────────────────────────────────────────
// A tester's names, artists and covers went back to nothing every few days
// (L, 3 Dec, 1.7.5) while the playlists stayed: the one big entry came back
// unreadable at a start and the empty list was saved over it. Every good save
// now also goes to a file in the app's own folder. A start that finds the
// entry gone or unreadable takes the file instead and writes it back.

const META_FILE = "mptree-meta.json";
const META_FILE_TMP = "mptree-meta.tmp.json";

const isMetaStore = (v: unknown): v is SongMetaStore =>
  !!v && typeof v === "object" && !Array.isArray(v);

async function _writeMetaFile(text: string): Promise<void> {
  try {
    // Written aside first, then put in place: a write cut off halfway
    // leaves the last good copy as it was.
    await Filesystem.writeFile({ path: META_FILE_TMP, data: text, directory: Directory.Data, encoding: Encoding.UTF8 });
    await Filesystem.deleteFile({ path: META_FILE, directory: Directory.Data }).catch(() => {});
    await Filesystem.rename({ from: META_FILE_TMP, to: META_FILE, directory: Directory.Data, toDirectory: Directory.Data });
  } catch { /* the entry itself was saved; the copy waits for the next save */ }
}

async function _readMetaFile(): Promise<SongMetaStore | null> {
  for (const path of [META_FILE, META_FILE_TMP]) {
    try {
      const { data } = await Filesystem.readFile({ path, directory: Directory.Data, encoding: Encoding.UTF8 });
      const parsed = JSON.parse(typeof data === "string" ? data : "") as unknown;
      if (isMetaStore(parsed) && Object.keys(parsed).length) return parsed;
    } catch { /* not there or not whole: the next one */ }
  }
  return null;
}

// ── A copy per day ───────────────────────────────────────────────────────────
// One listener still lost every name and cover every few days after 1.7.8
// (Caelan, 16 Dec): whatever saves the empty list also writes it over the
// file copy above. So each day's last save that has names or covers in it is
// kept as well, for a week, and never overwritten by an empty one. A start
// that reads no names or covers at all, while one of those days had some,
// takes them back (likes and plays stay as they are now).

const DAY_DIR = "meta-days";
const KEEP_DAYS = 7;
/** Fewer than this is not worth putting back over what is there. */
const MIN_TO_RESTORE = 3;
const isDayFile = (n: string) => /^\d{4}-\d\d-\d\d\.json$/.test(n);

/** How many songs have a name, artist or cover of their own. */
export const customCount = (m: SongMetaStore): number =>
  Object.values(m).filter(x => !!x && Object.keys(x).some(k => k.startsWith("custom") && !!(x as Record<string, unknown>)[k])).length;

let _metaRestored = 0;
/** How many songs got their names and covers back at this start. */
export const metaRestored = () => _metaRestored;

let _dayKept = "";
async function _writeDayCopy(text: string, stored: SongMetaStore): Promise<void> {
  if (!customCount(stored)) return;
  const day = new Date().toISOString().slice(0, 10);
  try {
    await Filesystem.writeFile({ path: `${DAY_DIR}/${day}.json`, data: text, directory: Directory.Data, encoding: Encoding.UTF8, recursive: true });
    if (_dayKept === day) return;
    _dayKept = day;
    const { files } = await Filesystem.readdir({ path: DAY_DIR, directory: Directory.Data });
    const names = files.map(f => (typeof f === "string" ? f : f.name)).filter(isDayFile).sort();
    for (const n of names.slice(0, Math.max(0, names.length - KEEP_DAYS))) {
      await Filesystem.deleteFile({ path: `${DAY_DIR}/${n}`, directory: Directory.Data }).catch(() => {});
    }
  } catch { /* the entry and the file copy were saved; this one waits */ }
}

/** The kept days, newest first. */
async function _readDayCopies(): Promise<SongMetaStore[]> {
  try {
    const { files } = await Filesystem.readdir({ path: DAY_DIR, directory: Directory.Data });
    const names = files.map(f => (typeof f === "string" ? f : f.name)).filter(isDayFile).sort().reverse();
    const out: SongMetaStore[] = [];
    for (const n of names) {
      try {
        const { data } = await Filesystem.readFile({ path: `${DAY_DIR}/${n}`, directory: Directory.Data, encoding: Encoding.UTF8 });
        const parsed = JSON.parse(typeof data === "string" ? data : "") as unknown;
        if (isMetaStore(parsed)) out.push(parsed);
      } catch { /* a broken day: the next */ }
    }
    return out;
  } catch { return []; }
}

/** What is there now, with the names and covers of the newest kept day put
 *  back in. Null when there is nothing to put back. Exported for the tests. */
export function withDayCopy(now: SongMetaStore, day: SongMetaStore): { meta: SongMetaStore; songs: number } | null {
  if (customCount(now) || customCount(day) < MIN_TO_RESTORE) return null;
  const meta: SongMetaStore = { ...now };
  let songs = 0;
  for (const [id, m] of Object.entries(day)) {
    if (!m) continue;
    const own = Object.fromEntries(Object.entries(m).filter(([k, v]) => k.startsWith("custom") && !!v));
    if (!Object.keys(own).length) continue;
    meta[id] = { ...(meta[id] ?? {}), ...own };
    songs++;
  }
  return songs ? { meta, songs } : null;
}

async function _restoreFromDays(now: SongMetaStore): Promise<SongMetaStore | null> {
  for (const day of await _readDayCopies()) {
    const back = withDayCopy(now, day);
    if (!back) continue;
    await Preferences.set({ key: KEY_META, value: JSON.stringify(back.meta) }).catch(() => {});
    _metaRestored = back.songs;
    return back.meta;
  }
  return null;
}

// ── Covers in files of their own ─────────────────────────────────────────────
// The covers made the entry above up to 20 MB, one string, read and written
// whole at every start and every change: the most likely reason it came back
// broken (L, 3 Dec). Since 1.7.9 each cover is a file in covers/, named after
// what is in it, and the entry holds "mpfile:<name>" in its place. In memory
// nothing changes: loadMeta puts the pictures back in, so the rest of the app,
// backups and sync still see the picture itself. An entry from before still
// has its covers in it; the first save moves them out.

const COVER_DIR = "covers";
const COVER_REF = "mpfile:";
/** Cover files known to be there, so a save only writes new ones. */
const _coversHere = new Set<string>();

/** A name for a cover from what is in it (cyrb53): the same picture, the same file. */
function coverName(data: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < data.length; i++) {
    const c = data.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, "0")}${(h1 >>> 0).toString(16).padStart(8, "0")}-${data.length}.txt`;
}

/** The entry as it is stored: every cover that could be put in a file is a
 *  reference to it. A cover whose file could not be written stays in. */
async function toStored(meta: SongMetaStore): Promise<SongMetaStore> {
  const out: SongMetaStore = {};
  for (const [id, m] of Object.entries(meta)) {
    const photo = m.customPhoto;
    if (!photo || photo.startsWith(COVER_REF)) { out[id] = m; continue; }
    const name = coverName(photo);
    if (!_coversHere.has(name)) {
      try {
        await Filesystem.writeFile({ path: `${COVER_DIR}/${name}`, data: photo, directory: Directory.Data, encoding: Encoding.UTF8, recursive: true });
        _coversHere.add(name);
      } catch { out[id] = m; continue; }
    }
    out[id] = { ...m, customPhoto: COVER_REF + name };
  }
  return out;
}

/** The entry as the app uses it: every reference is the picture again. A
 *  cover whose file is gone is left off. */
async function fromStored(stored: SongMetaStore): Promise<SongMetaStore> {
  const out: SongMetaStore = {};
  const read = new Map<string, Promise<string | null>>();
  const readCover = (name: string) => {
    if (!read.has(name)) read.set(name, Filesystem.readFile({ path: `${COVER_DIR}/${name}`, directory: Directory.Data, encoding: Encoding.UTF8 })
      .then(r => (typeof r.data === "string" && r.data ? r.data : null)).catch(() => null));
    return read.get(name)!;
  };
  await Promise.all(Object.entries(stored).map(async ([id, m]) => {
    const photo = m.customPhoto;
    if (!photo || !photo.startsWith(COVER_REF)) { out[id] = m; return; }
    const name = photo.slice(COVER_REF.length);
    const data = await readCover(name);
    if (data) { _coversHere.add(name); out[id] = { ...m, customPhoto: data }; return; }
    const rest = { ...m };
    delete rest.customPhoto;
    out[id] = rest;
  }));
  return out;
}

/** Cover files no song points at any more are taken away, a while after a
 *  start that read the entry well. */
function tidyCovers(stored: SongMetaStore): void {
  const refs = (m: SongMetaStore) => Object.values(m).map(x => x?.customPhoto).filter((p): p is string => !!p?.startsWith(COVER_REF)).map(p => p.slice(COVER_REF.length));
  const used = new Set(refs(stored));
  setTimeout(async () => {
    // A cover a kept day points at stays too, or putting that day back would
    // bring the names without their pictures.
    for (const day of await _readDayCopies()) for (const r of refs(day)) used.add(r);
    Filesystem.readdir({ path: COVER_DIR, directory: Directory.Data }).then(async ({ files }) => {
      for (const f of files) {
        const name = typeof f === "string" ? f : f.name;
        if (used.has(name) || _coversHere.has(name)) continue;
        await Filesystem.deleteFile({ path: `${COVER_DIR}/${name}`, directory: Directory.Data }).catch(() => {});
      }
    }).catch(() => {});
  }, 60_000);
}

async function _writeMeta(meta: SongMetaStore): Promise<boolean> {
  if (_metaHeld) return false;
  const stored = await toStored(meta);
  const text = JSON.stringify(stored);
  try {
    await Preferences.set({ key: KEY_META, value: text });
  } catch {
    return false;
  }
  await _writeMetaFile(text);
  await _writeDayCopy(text, stored);
  return true;
}

async function _flushMeta(): Promise<void> {
  if (!_pendingMeta) return;
  const snapshot = _pendingMeta;
  _pendingMeta       = null;
  _metaFlushTimer    = null;
  await _writeMeta(snapshot);
}

export function saveMeta(meta: SongMetaStore): void {
  _pendingMeta = meta;
  if (_metaFlushTimer) return;
  _metaFlushTimer = setTimeout(_flushMeta, 4_000);
}

/** False when it could not be saved (or may not be, see metaHeld). */
export async function saveMetaNow(meta: SongMetaStore): Promise<boolean> {
  if (_metaFlushTimer) { clearTimeout(_metaFlushTimer); _metaFlushTimer = null; }
  _pendingMeta = null;
  return _writeMeta(meta);
}

export async function loadMeta(): Promise<SongMetaStore> {
  for (let attempt = 0; attempt < 3; attempt++) {
    let value: string | null;
    try {
      value = (await Preferences.get({ key: KEY_META })).value;
    } catch {
      await new Promise(r => setTimeout(r, 500 * (attempt + 1)));
      continue;
    }
    if (value) {
      try {
        const parsed = JSON.parse(value) as unknown;
        if (isMetaStore(parsed)) {
          const use = (await _restoreFromDays(parsed)) ?? parsed;
          tidyCovers(use);
          return fromStored(use);
        }
      } catch { /* not a list: below */ }
      await Preferences.set({ key: KEY_META_BAD, value }).catch(() => {});
    }
    // Gone or unreadable: the copy in the file, if there is one, is put back.
    const copy = await _readMetaFile();
    if (copy) {
      await Preferences.set({ key: KEY_META, value: JSON.stringify(copy) }).catch(() => {});
      return fromStored(copy);
    }
    // No file copy either: a kept day, if there is one.
    const back = await _restoreFromDays({});
    return back ? fromStored(back) : {};
  }
  // The entry could not be read at all: the file may still give the details,
  // but nothing is written until a start reads the entry itself.
  _metaHeld = true;
  const copy = await _readMetaFile();
  return copy ? fromStored(copy) : {};
}

// ─── Removed (bin) ────────────────────────────────────────────────────────────

export async function saveRemovedTracksToStorage(songs: Song[]): Promise<void> {
  try {
    await Preferences.set({ key: KEY_REMOVED, value: JSON.stringify(songs) });
  } catch { /* ignore */ }
}

export async function loadRemovedTracks(): Promise<Song[]> {
  try {
    const { value } = await Preferences.get({ key: KEY_REMOVED });
    if (value) return JSON.parse(value) as Song[];
  } catch { /* fall through */ }
  return [];
}

// ─── Cut tracks ───────────────────────────────────────────────────────────────

export async function saveCutTracksToStorage(songs: Song[]): Promise<void> {
  try {
    await Preferences.set({ key: KEY_CUT_TRACKS, value: JSON.stringify(songs) });
  } catch { /* ignore */ }
}

export async function loadCutTracks(): Promise<Song[]> {
  try {
    const { value } = await Preferences.get({ key: KEY_CUT_TRACKS });
    if (value) return JSON.parse(value) as Song[];
  } catch { /* fall through */ }
  return [];
}

// ─── Playlists ────────────────────────────────────────────────────────────────

export async function loadPlaylists(): Promise<Playlist[]> {
  try {
    const { value } = await Preferences.get({ key: KEY_PLAYLISTS });
    if (value) return JSON.parse(value) as Playlist[];
  } catch { /* fall through */ }
  return [];
}

export async function savePlaylists(playlists: Playlist[]): Promise<void> {
  try {
    await Preferences.set({ key: KEY_PLAYLISTS, value: JSON.stringify(playlists) });
  } catch { /* ignore */ }
}

// ─── Backup ───────────────────────────────────────────────────────────────────

export interface BackupSong {
  id: string;
  title: string;
  artist: string;
  path: string;
  duration?: number;
}

export interface BackupPlaylist {
  id: string;
  name: string;
  createdAt: number;
  coverPhoto?: string;
  songs: BackupSong[];
}

export interface BackupRemovedSong {
  id: string;
  title: string;
  artist: string;
  path: string;
  dateAdded?: number;
}

export interface BackupCutTrack {
  id: string;
  title: string;
  artist: string;
  path: string;
  cutFrom?: number;
  cutTo?: number;
}

export interface BackupData {
  version:      number;
  exportedAt:   number;
  playlists:    BackupPlaylist[];
  meta:         SongMetaStore;
  removedSongs: BackupRemovedSong[];
  cutTracks:    BackupCutTrack[];
  liked:        string[];
  // Music file backup fields (v1 extension: present when includeMusic=true)
  includeMusic?: boolean;
  musicDir?:     string; // e.g. "Download/MPTree_Backup_1234567890"
  /** Version 2: which parts this backup holds. A part that is not in it is
   *  left alone on restore, so a backup of only the playlists does not wipe
   *  anyone's likes. Absent (version 1) means everything is in it. */
  parts?: BackupParts;
  /** Version 2: the original paths of the audio files that were copied. Only
   *  these are pointed at the backup's music folder on restore. */
  musicFiles?: string[];
  /** Each song's name in the zip's music folder, by its original path. Only
   *  in backups from 1.7.2 on; before, a song had its file name there, and of
   *  two songs with one name only the first was in the backup. */
  musicNames?: Record<string, string>;
  /** Version 2: the settings, as the Preferences entries they are stored in. */
  settings?: Record<string, string>;
}

export interface BackupParts {
  playlists: boolean;
  /** Song covers and playlist covers. */
  covers:    boolean;
  /** Names, artists, lyrics, genres, likes, play counts, cut tracks. */
  details:   boolean;
  /** The list of songs in the bin (their audio is in musicFiles). */
  bin:       boolean;
  settings:  boolean;
}

// ── Settings in a backup ──────────────────────────────────────────────────────
// Everything a person set, and nothing about what was playing: restoring on
// another phone should look and sound the same, not resume a stranger's queue.
// Pro is not in here: that belongs to the Google account, not the backup.
const SETTINGS_KEYS = [
  "mptree_ui_size", "mptree_lang", "mptree_update_notices",
  "mptree_mix_others", "mptree_auto_collapse",
  "mptree_look", "mptree_pl_tiles", "mptree_songs_layout", "mptree_pl_layout",
];
const SESSION_SETTINGS: (keyof Session)[] = ["filter", "playMode", "repeat", "repeatAll", "crossfadeMs", "playbackSpeed", "eqEnabled", "eqBandLevels", "theme"];

function pickSession(from: Partial<Session>): Partial<Session> {
  const kept: Partial<Session> = {};
  for (const k of SESSION_SETTINGS) if (from[k] !== undefined) (kept as Record<string, unknown>)[k] = from[k];
  return kept;
}

export async function collectSettings(): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const key of SETTINGS_KEYS) {
    const { value } = await Preferences.get({ key }).catch(() => ({ value: null }));
    if (value !== null) out[key] = value;
  }
  out[KEY_SESSION] = JSON.stringify(pickSession(await loadSession()));
  return out;
}

// ── Settings in the MPTree account ────────────────────────────────────────────
// Signed in, the settings are the same on every phone, except a few that stay
// with each phone: the language, the text size, the equalizer (it suits the
// phone's own speaker or headphones) and the app icon.
const DEVICE_ONLY = ["mptree_lang", "mptree_ui_size"];

/** The settings the account keeps. */
export async function collectShared(): Promise<Record<string, string>> {
  const out = await collectSettings();
  for (const key of DEVICE_ONLY) delete out[key];
  try {
    const session = JSON.parse(out[KEY_SESSION] ?? "{}") as Partial<Session>;
    delete session.eqEnabled; delete session.eqBandLevels;
    out[KEY_SESSION] = JSON.stringify(session);
  } catch { /* keep as it is */ }
  if (out.mptree_look) {
    try { const look = JSON.parse(out.mptree_look); delete look.icon; out.mptree_look = JSON.stringify(look); } catch { /* keep */ }
  }
  return out;
}

/** Puts the account's settings in place, keeping what stays with the phone. */
export async function restoreShared(settings: Record<string, string>): Promise<void> {
  const next = { ...settings };
  for (const key of DEVICE_ONLY) delete next[key];
  if (next.mptree_look) {
    try {
      const look = JSON.parse(next.mptree_look);
      const { value } = await Preferences.get({ key: "mptree_look" });
      const icon = value ? JSON.parse(value).icon : undefined;
      if (icon) look.icon = icon; else delete look.icon;
      next.mptree_look = JSON.stringify(look);
    } catch { /* keep */ }
  }
  if (next[KEY_SESSION]) {
    try {
      const session = JSON.parse(next[KEY_SESSION]) as Partial<Session>;
      delete session.eqEnabled; delete session.eqBandLevels;
      next[KEY_SESSION] = JSON.stringify(session);
    } catch { /* keep */ }
  }
  await restoreSettings(next);
}

/** Writes restored settings. The app reloads afterwards to pick them up. */
export async function restoreSettings(settings: Record<string, string>): Promise<void> {
  for (const [key, value] of Object.entries(settings)) {
    if (key === KEY_SESSION) {
      // Merged into the current session rather than replacing it, so what is
      // playing on this phone keeps playing.
      let incoming: Partial<Session> = {};
      try { incoming = JSON.parse(value); } catch { /* skip */ }
      await saveSession({ ...(await loadSession()), ...pickSession(incoming) });
    } else if (SETTINGS_KEYS.includes(key)) {
      await Preferences.set({ key, value }).catch(() => {});
    }
  }
}

// ── Export result ─────────────────────────────────────────────────────────────

export interface ExportResult {
  /** Human-readable relative path, e.g. "MPTree_Backup_1234567890" */
  folderName: string;
  /** file:// URI of the JSON file for sharing */
  jsonUri: string;
  /** Number of audio files that failed to copy */
  failedCount: number;
}

// ── Storage-full detection ────────────────────────────────────────────────────

function isStorageFullError(e: unknown): boolean {
  const msg = String(e).toLowerCase();
  return msg.includes("enospc") || msg.includes("no space") || msg.includes("not enough space");
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Extract the filename from an absolute path. */
function basename(filePath: string): string {
  return filePath.split(/[\\/]/).pop() ?? filePath;
}

/**
 * Copy one audio file into the backup music subfolder.
 * Returns true on success, false if the copy failed (caller handles it).
 * Re-throws ENOSPC errors so the caller can stop the loop.
 */
async function copyAudioFile(
  srcAbsPath: string,
  destRelDir: string,
): Promise<boolean> {
  try {
    const filename = basename(srcAbsPath);
    await Filesystem.copy({
      from:          srcAbsPath,
      to:            `${destRelDir}/${filename}`,
      toDirectory:   Directory.ExternalStorage,
    });
    return true;
  } catch (e) {
    if (isStorageFullError(e)) throw e; // propagate — stop the backup
    return false; // other errors (missing file, permission) → skip silently
  }
}

// ── Export ────────────────────────────────────────────────────────────────────

/**
 * Export a backup (always includes music files).
 *
 * @param data        The metadata/playlist payload to serialise.
 * @param songPaths   Absolute audio file paths to copy into the backup folder.
 * @param backupName  Custom folder name (without "Download/" prefix).
 * @param onProgress  Called after each file is processed (done, total).
 * @param cancelRef   If cancelRef.current becomes true, the copy loop stops.
 * @returns           ExportResult with folder name, JSON URI, and failed count.
 */
export async function exportBackup(
  data: BackupData,
  songPaths: string[],
  backupName: string,
  onProgress?: (done: number, total: number) => void,
  cancelRef?: { current: boolean },
): Promise<ExportResult> {
  const backupFolder = `Download/${backupName}`;
  const musicSubdir  = `${backupFolder}/music`;
  const withMusic    = songPaths.length > 0;

  // Create the music subdirectory by writing a sentinel file. A backup of
  // only playlists and settings has no music folder at all.
  if (withMusic) {
    await Filesystem.writeFile({
      path:      `${musicSubdir}/.nomedia`,
      data:      "",
      directory: Directory.ExternalStorage,
      encoding:  Encoding.UTF8,
      recursive: true,
    });
  }

  // Write JSON first so partial backups are recoverable.
  const ts = data.exportedAt;
  const jsonFilename = `mptree_backup_${ts}.json`;
  data.includeMusic = withMusic;
  data.musicDir     = withMusic ? backupFolder : undefined;
  data.musicFiles   = withMusic ? songPaths : undefined;

  await Filesystem.writeFile({
    path:      `${backupFolder}/${jsonFilename}`,
    data:      JSON.stringify(data, null, 2),
    directory: Directory.ExternalStorage,
    encoding:  Encoding.UTF8,
    recursive: true,
  });

  // Copy audio files one by one.
  let done        = 0;
  let failedCount = 0;
  const total     = songPaths.length;

  for (const srcPath of songPaths) {
    if (cancelRef?.current) break;

    try {
      const ok = await copyAudioFile(srcPath, musicSubdir);
      if (!ok) failedCount++;
    } catch (e) {
      // Storage full — stop and surface a clear message.
      if (isStorageFullError(e)) {
        const { uri: jsonUri } = await Filesystem.getUri({
          directory: Directory.ExternalStorage,
          path: `${backupFolder}/${jsonFilename}`,
        });
        // Throw a special object so the caller can distinguish ENOSPC.
        throw Object.assign(new Error("ENOSPC"), {
          isStorageFull: true,
          copiedCount:   done,
          jsonUri,
          folderName:    backupName,
        });
      }
      failedCount++;
    }

    done++;
    onProgress?.(done, total);
  }

  // Get the file:// URI for the JSON so the share sheet can reference it.
  const { uri: jsonUri } = await Filesystem.getUri({
    directory: Directory.ExternalStorage,
    path: `${backupFolder}/${jsonFilename}`,
  });

  return { folderName: backupName, jsonUri, failedCount };
}

// ── Zip the whole backup folder (JSON + music) for sharing ────────────────────

export interface ZipResult {
  /** file:// URI of the created .zip, ready to pass to Share.share() */
  zipUri: string;
}

/**
 * Zips the entire backup folder (JSON + music/ subfolder) into a single
 * `[backupName].zip` placed alongside it in Download/, using native zip4j
 * (no JS-bridge/base64 overhead — safe for large music libraries).
 */
export async function zipBackupFolder(backupName: string): Promise<ZipResult> {
  const backupFolder = `Download/${backupName}`;

  const { uri: folderUri } = await Filesystem.getUri({
    directory: Directory.ExternalStorage,
    path: backupFolder,
  });

  // CapacitorZip wants plain absolute paths, not file:// URIs.
  const sourcePath = folderUri.replace(/^file:\/\//, "");
  const zipFilename = `${backupName}.zip`;
  const zipRelPath  = `Download/${zipFilename}`;

  const { uri: zipFolderUri } = await Filesystem.getUri({
    directory: Directory.ExternalStorage,
    path: "Download",
  });
  const destinationPath = `${zipFolderUri.replace(/^file:\/\//, "")}/${zipFilename}`;

  await CapacitorZip.zip({
    source:      sourcePath,
    destination: destinationPath,
  });

  const { uri: zipUri } = await Filesystem.getUri({
    directory: Directory.ExternalStorage,
    path: zipRelPath,
  });

  return { zipUri };
}

// ── Scan backup music folder so Android indexes the copied files ──────────────

/** `maxWaitMs`: how long to wait for Android at most; a big restore needs
 *  longer than the 30 s the scan gives up after on its own. */
export async function scanBackupFolder(absoluteFolderPath: string, maxWaitMs?: number): Promise<void> {
  try {
    await MusicScanner.scanFolder({ path: absoluteFolderPath, ...(maxWaitMs ? { maxWaitMs } : {}) });
  } catch {
    // Non-fatal — the user can pull-to-refresh manually.
  }
}

// ── Parse ─────────────────────────────────────────────────────────────────────

/** A backup's JSON. A version newer than this app knows is left for the
 *  caller to say so (it reads `version`); only something that is no backup at
 *  all throws. It used to take version 1 only, so every backup made since
 *  version 2 (with parts and settings) was turned away as not a backup. */
export function parseBackup(json: string): BackupData {
  const raw = JSON.parse(json) as Record<string, unknown>;
  if (typeof raw !== "object" || raw === null || typeof raw["version"] !== "number" || (raw["version"] as number) < 1
    || !Array.isArray(raw["playlists"])) {
    throw new Error("Unsupported backup version");
  }
  return raw as unknown as BackupData;
}

// ── Import ────────────────────────────────────────────────────────────────────

const plName = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/** The backup's playlists added to the ones here. One with the same id takes
 *  that one's place. One with the same name as a playlist here (made again on
 *  a new phone, or on another) joins it: its songs that are not in it yet go
 *  on the end, and its cover comes along when that playlist has none. It used
 *  to become a second playlist of that name. */
export function joinPlaylists(here: Playlist[], restored: Playlist[]): Playlist[] {
  const incoming = new Set(restored.map(p => p.id));
  const out = here.filter(p => !incoming.has(p.id));
  for (const r of restored) {
    const twin = out.find(p => !incoming.has(p.id) && plName(p.name) === plName(r.name));
    if (!twin) { out.push(r); continue; }
    const have = new Set(twin.songIds);
    const songIds = [...twin.songIds, ...r.songIds.filter(id => !have.has(id))];
    const joined: Playlist = { ...twin, songIds };
    if (!twin.coverPhoto && r.coverPhoto) joined.coverPhoto = r.coverPhoto;
    out[out.indexOf(twin)] = joined;
  }
  return out;
}

export async function importBackup(
  data: BackupData,
  pathRemap: Map<string, string> | undefined,
  current: { playlists: Playlist[]; meta: SongMetaStore; removedSongs: Song[]; cutTracks: Song[] },
  /** Add the backup's playlists to the ones here (one with the same id is
   *  replaced), instead of putting the backup's in place of all of them: a
   *  restore of a few playlists leaves the rest alone. */
  options: { mergePlaylists?: boolean } = {},
): Promise<{
  playlists:    Playlist[];
  meta:         SongMetaStore;
  removedSongs: Song[];
  cutTracks:    Song[];
}> {
  const remapPath = (p: string) => pathRemap?.get(p) ?? p;
  // A cut keeps its "__cut__..." when its file moves (backupPick.remapKey).
  const remap = (key: string) => remapKey(key, remapPath);
  // Version 1 backups hold everything but settings.
  const parts: BackupParts = data.parts ?? { playlists: true, covers: true, details: true, bin: true, settings: false };

  const fromBackup: Playlist[] = (data.playlists ?? []).map(pl => ({
    id:         pl.id,
    name:       pl.name,
    songIds:    [...new Set(pl.songs.map(s => remap(songKey(s))))],
    createdAt:  pl.createdAt,
    coverPhoto: pl.coverPhoto,
  }));
  const playlists: Playlist[] = !parts.playlists ? current.playlists
    : options.mergePlaylists ? joinPlaylists(current.playlists, fromBackup)
    : fromBackup;

  // Song details are merged per song: what the backup says wins, and a song
  // it says nothing about keeps what it has. So restoring covers alone adds
  // covers without touching anyone's likes.
  const metaOut: SongMetaStore = { ...current.meta };
  for (const [oldKey, value] of Object.entries(data.meta ?? {})) {
    const key = remap(oldKey);
    metaOut[key] = { ...(metaOut[key] ?? {}), ...value };
  }
  if (parts.details) {
    for (const origPath of data.liked ?? []) {
      const key = remap(origPath);
      metaOut[key] = { ...(metaOut[key] ?? {}), liked: true };
    }
  }

  const removedSongs: Song[] = parts.bin
    ? (data.removedSongs ?? []).map(s => ({
        id:        remap(s.path),
        title:     s.title,
        artist:    s.artist,
        uri:       remap(s.path),
        dateAdded: s.dateAdded ?? 0,
      }))
    : current.removedSongs;

  // The backup's cuts are added to the ones here. They used to take the place
  // of all of them, so any restore emptied the list of cuts this phone had,
  // and each cut came back under its whole song's id, pushing that song out.
  const restoredCuts: Song[] = parts.details
    ? (data.cutTracks ?? []).map(s => {
        const key = songKey(s);
        const id = key.includes("__cut__") ? remap(key) : makeCutId(remapPath(s.path), s.cutFrom ?? 0, s.cutTo ?? 0);
        return {
          id,
          title:     s.title,
          artist:    s.artist,
          uri:       remapPath(s.path),
          dateAdded: Date.now(),
          isCut:     true as const,
          cutFrom:   s.cutFrom,
          cutTo:     s.cutTo,
        };
      })
    : [];
  const restoredIds = new Set(restoredCuts.map(s => s.id));
  const cutTracks: Song[] = [...restoredCuts, ...current.cutTracks.filter(s => !restoredIds.has(s.id))];

  const [, metaSaved] = await Promise.all([
    savePlaylists(playlists),
    saveMetaNow(metaOut),
    saveRemovedTracksToStorage(removedSongs),
    saveCutTracksToStorage(cutTracks),
  ]);
  // Not "Restored" when the names and covers did not stick: they would be
  // back for a moment and gone at the next start.
  if (!metaSaved) throw new Error("details not saved");
  if (data.settings && parts.settings !== false) await restoreSettings(data.settings);

  return { playlists, meta: metaOut, removedSongs, cutTracks };
}
