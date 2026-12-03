import type { Song, SongMeta } from "./types";

// ─── CLEAN UP ────────────────────────────────────────────────────────────────
// Finds what in the library is probably not a song. The sheet that shows the
// list is components/CleanupSheet.tsx.

export type Suspect = { song: Song; why: "short" | "messenger" | "recording" };

const MESSENGER = /\/(whatsapp|whatsapp business|telegram|signal|viber|messenger)\//i;
// WhatsApp names its files PTT-20240101-WA0001 (voice notes) and AUD-...
const MESSENGER_FILE = /\/(PTT|AUD)-\d{8}-WA\d+/i;
const RECORDING = /\/(recordings?|voice ?recorder|sound ?recorder|call ?recordings?|callrecord\w*|voice)\//i;

/** Everything in the library that is probably not a song, most certain first. */
export function findSuspects(songs: Song[]): Suspect[] {
  const out: Suspect[] = [];
  for (const s of songs) {
    // Cut tracks are made on purpose, and are often short on purpose.
    if (s.isCut) continue;
    const path = s.uri || "";
    if (MESSENGER.test(path) || MESSENGER_FILE.test(path)) out.push({ song: s, why: "messenger" });
    else if (RECORDING.test(path)) out.push({ song: s, why: "recording" });
    else if (s.duration !== undefined && s.duration > 0 && s.duration < 60_000) out.push({ song: s, why: "short" });
  }
  const rank = { messenger: 0, recording: 1, short: 2 };
  return out.sort((a, b) => rank[a.why] - rank[b.why] || (a.song.duration ?? 0) - (b.song.duration ?? 0));
}

// ─── TWICE IN THE LIBRARY ────────────────────────────────────────────────────
// The same song more than once (a restore next to the songs it came from, a
// download done twice), and songs that only share a name (Caelan, 3 Dec).

type Meta = Record<string, SongMeta>;

/** Songs that are one song: the same name, the same artist (or none known)
 *  and the same length to within two seconds. `keep` stays; `copies` are
 *  offered for the bin. */
export type Twins = { keep: Song; copies: Song[] };
/** Songs that share a name and are not clearly one song: another length or
 *  another artist. Nothing is offered on its own; the person picks. */
export type SameName = { name: string; songs: Song[] };

/** A name as it is compared: without case, brackets, "feat.", "official
 *  video" and the like, punctuation and spaces. */
export function plainName(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/\.(mp3|m4a|flac|ogg|opus|wav|aac|wma)$/i, "")
    .replace(/[([{].*?[)\]}]/g, " ")
    .replace(/\b(feat|ft|featuring)\b.*$/, " ")
    .replace(/\b(official|audio|video|lyrics?|hq|hd|remastered)\b/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

const MISSING_ARTIST = /^(<unknown>|unknown|unknown artist)?$/i;

/** How much of the person is in a song: edits, likes, plays. The copy with
 *  the most stays. */
function weight(m: SongMeta | undefined): number {
  if (!m) return 0;
  return (m.customName ? 4 : 0) + (m.customArtist ? 4 : 0) + (m.customPhoto ? 4 : 0) + (m.customLyrics ? 2 : 0)
    + (m.liked ? 2 : 0) + Math.min(1, (m.playCount ?? 0) / 100);
}

const RESTORED = /\/MPTree(_Backup_|\/MPTree_Backup_)/i;

/** Every song that is in the library more than once, and every name that more
 *  than one different song has. Cut tracks and `skip` (the not-songs, offered
 *  on their own) are left out. */
export function findTwins(songs: Song[], meta: Meta, skip: Set<string> = new Set()): { twins: Twins[]; sameName: SameName[] } {
  const byName = new Map<string, Song[]>();
  for (const s of songs) {
    if (s.isCut || skip.has(s.id)) continue;
    // The song's own title, from the file: copies of one song share it, even
    // when one of them was renamed in MPTree.
    const key = plainName(s.title || s.uri.split(/[\/]/).pop() || "");
    if (!key) continue;
    const g = byName.get(key);
    if (g) g.push(s); else byName.set(key, [s]);
  }
  const twins: Twins[] = [];
  const sameName: SameName[] = [];
  const artistOf = (s: Song) => {
    const a = s.artist || "";
    return MISSING_ARTIST.test(a.trim()) ? "" : plainName(a);
  };
  for (const group of byName.values()) {
    if (group.length < 2) continue;
    // Within one name: songs of one artist and one length are one song.
    const clusters: Song[][] = [];
    for (const s of group) {
      const a = artistOf(s);
      const home = clusters.find(c => c.some(o => {
        const b = artistOf(o);
        const close = !s.duration || !o.duration || Math.abs(s.duration - o.duration) <= 2000;
        return close && (!a || !b || a === b);
      }));
      if (home) home.push(s); else clusters.push([s]);
    }
    for (const c of clusters) {
      if (c.length < 2) continue;
      const keep = [...c].sort((x, y) =>
        weight(meta[y.id]) - weight(meta[x.id])
        || Number(RESTORED.test(x.uri)) - Number(RESTORED.test(y.uri))
        || (x.dateAdded ?? 0) - (y.dateAdded ?? 0)
        || x.uri.localeCompare(y.uri))[0];
      twins.push({ keep, copies: c.filter(s => s !== keep) });
    }
    if (clusters.length > 1) {
      const first = group[0];
      sameName.push({ name: meta[first.id]?.customName || first.title, songs: group });
    }
  }
  twins.sort((a, b) => (a.keep.title || "").localeCompare(b.keep.title || ""));
  sameName.sort((a, b) => a.name.localeCompare(b.name));
  return { twins, sameName };
}
