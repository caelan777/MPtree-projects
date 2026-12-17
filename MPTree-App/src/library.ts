// ─── FOLDERS AND ALBUMS ──────────────────────────────────────────────────────
//
// The Playlists tab has three faces (Caelan, 17 Dec): Playlists, Folders and
// Albums, picked from a menu on the tab. Folders are the phone's own folders
// the songs are in; Albums are the album names in the files' tags. Both are
// worked out from the songs each time, nothing is stored but the folders
// someone hid ("Move to hidden files"). A hidden folder's songs leave Songs,
// the auto playlists, Folders and Albums; the files stay where they are, and
// "View hidden files" brings them back. Playlists of your own keep them: you
// put them there yourself.

import type { Song } from "./types";

export type LibMode = "playlists" | "folders" | "albums";
export const LIB_MODES: LibMode[] = ["playlists", "folders", "albums"];
export const isLibMode = (v: unknown): v is LibMode => LIB_MODES.includes(v as LibMode);
export const LIB_MODE_KEY = "mptree_lib_mode";
export const HIDDEN_FOLDERS_KEY = "mptree_hidden_folders";

/** The folder a song's file is in, without the slash at the end. A cut lives
 *  in its source's folder. */
export function folderOf(uri: string): string {
  const path = uri.replace(/^file:\/\//, "");
  const at = path.lastIndexOf("/");
  return at > 0 ? path.slice(0, at) : "/";
}

/** What a folder is called: its last part. */
export function folderName(path: string): string {
  const at = path.lastIndexOf("/");
  return at >= 0 && at < path.length - 1 ? path.slice(at + 1) : path;
}

export type Group = {
  /** The folder's path, or the album's name ("" for songs without one). */
  key: string;
  name: string;
  songs: Song[];
};

/** Newest first, as on Songs: the two lines on a card are the newest two. */
const newestFirst = (a: Song, b: Song) => (b.dateAdded || 0) - (a.dateAdded || 0);

/** Folders with songs in them, most songs first, then by name. */
export function groupFolders(songs: Song[]): Group[] {
  const by = new Map<string, Song[]>();
  for (const s of songs) {
    const f = folderOf(s.uri);
    const list = by.get(f);
    if (list) list.push(s); else by.set(f, [s]);
  }
  return [...by.entries()]
    .map(([key, list]) => ({ key, name: folderName(key), songs: list.sort(newestFirst) }))
    .sort((a, b) => b.songs.length - a.songs.length || a.name.localeCompare(b.name));
}

/** Albums by the name in their tags, A to Z. A track number puts an album's
 *  songs in their order; songs without an album come last, together. */
export function groupAlbums(songs: Song[], noAlbum: string): Group[] {
  const by = new Map<string, Song[]>();
  for (const s of songs) {
    const a = (s.album ?? "").trim();
    const list = by.get(a);
    if (list) list.push(s); else by.set(a, [s]);
  }
  const inOrder = (a: Song, b: Song) =>
    (a.disc ?? 0) - (b.disc ?? 0) || (a.track ?? 0) - (b.track ?? 0) || newestFirst(a, b);
  const named = [...by.entries()].filter(([k]) => k !== "")
    .map(([key, list]) => ({ key, name: key, songs: list.sort(inOrder) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const none = by.get("");
  return none ? [...named, { key: "", name: noAlbum, songs: none.sort(newestFirst) }] : named;
}

/** The songs that are not in a hidden folder. The same array when nothing is hidden. */
export function withoutHidden(songs: Song[], hidden: ReadonlySet<string>): Song[] {
  return hidden.size === 0 ? songs : songs.filter(s => !hidden.has(folderOf(s.uri)));
}

export function parseHidden(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch { return []; }
}

/** Where the albums were moved by hand (Caelan, 17 Dec), by key. */
export const ALBUM_ORDER_KEY = "mptree_album_order";

/** The groups in the order moved by hand: those in `order` first, in that
 *  order; any not in it (a new album) after them, in their own order. */
export function orderGroups(groups: Group[], order: string[]): Group[] {
  if (!order.length) return groups;
  const at = new Map(order.map((k, i) => [k, i]));
  const placed = groups.filter(g => at.has(g.key)).sort((a, b) => at.get(a.key)! - at.get(b.key)!);
  return [...placed, ...groups.filter(g => !at.has(g.key))];
}

/** A list of keys kept as JSON; anything else reads as empty. */
export function parseKeys(raw: string | null | undefined): string[] {
  try {
    const v = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch { return []; }
}
