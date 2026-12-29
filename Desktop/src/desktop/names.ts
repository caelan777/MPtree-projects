import type { Song } from "../types";
import { isMissingArtist } from "../utils";

// ─── NAMES, READ FROM THE FILE'S NAME ───────────────────────────────────────
// A lot of music has no tags at all. Then its name is all there is, and that
// says everything at once: "Nine Lanterns - Low Tide (Official Video) (320)".
// On a page where the song's name is the largest thing there is, that will not
// do. So such a name is read, and shown as a song and its artist.
//
// Only shown: title and artist stay what the file says, for the sync knows a
// song by those, and a name somebody typed in Edit always wins.

// These say something about the video or the file, not about the song. The
// second row only does so next to one of the first: "4K Remaster" goes,
// "Remastered" stays.
const NOISE = new Set(("official oficial officiel video videos videoclip clip audio lyric lyrics lyrical letra visualizer visualiser " +
  "hd hq hdhq uhd 4k 8k 720p 1080p 1440p 2160p mv flac mp3 explicit").split(" "));
const SOFT = new Set("music with and in the full new original version song upgrade upscaled remaster remastered animated uncensored screen m v".split(" "));

function isNoise(s: string): boolean {
  if (/^\s*(from the album\b.*|(96|128|160|192|256|320)\s?(k|kbps)?)\s*$/i.test(s)) return true;
  const w = s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return w.every(x => NOISE.has(x) || SOFT.has(x)) && w.some(x => NOISE.has(x));
}

// Characters the name of a file cannot have, and what is often put instead.
const WIDE: Record<string, string> = { "｜": "|", "：": ":", "？": "?", "＂": "\"", "＊": "*", "＜": "<", "＞": ">", "⧸": "/", "⧹": "\\" };

/** Without what is not the song's name. Runs of spaces stay: a dash got lost there. */
function strip(raw: string): string {
  let s = raw.replace(/[｜：？＂＊＜＞⧸⧹]/g, c => WIDE[c]);
  s = /\s/.test(s) ? s.replace(/\s_+(?=\s)/g, " |").replace(/_(?=\s)/g, ":") : s.replace(/_+/g, " ");
  s = s.replace(/\s*[([{【『]([^()[\]{}【】『』]*)[)\]}】』]/g, (all, inside) => (isNoise(inside) ? "" : all));
  // The number of a video, "(1)" behind a second copy, and "07. " in front.
  return s.replace(/\s\[(?=[\w-]*(?:\d|_|[a-z][A-Z]))[\w-]{11}\]$/, "").replace(/\s\(\d\)$/, "")
    .replace(/[🎵🎶🎧]/gu, "").replace(/^(?:0\d|\d{1,3}[.)])[\s._-]+(?=\S)/, "");
}

const ENDS = /[\s|_,;:~-]+$|^[\s|_,;:~.-]+/g;
const TAIL = /\s+(?:official(?:\s+(?:(?:music|lyrics?|hd|4k)\s+)*(?:video|audio|visuali[sz]er|mv))?|(?:with\s+)?lyrics|hq|hd|4k|mv)$/i;
const LAST = /^(.*\S)(?:\s+[-\u2013\u2014|]+\s+|\s{2,})([^\s)\]}][^)\]}]*)$/;
/** Ready to be read. Never empty: then it stays what it was. */
function tidy(s: string): string {
  let t = s.replace(ENDS, "");
  for (;;) {
    const last = LAST.exec(t), next = (last && isNoise(last[2]) ? last[1] : t.replace(TAIL, "")).replace(ENDS, "");
    if (next === t || !next) return t.replace(/\s+/g, " ").replace(/^(["'“‘])([^"'“”‘’]+)["'”’]$/, "$2") || s.trim();
    t = next;
  }
}

/** The same name, however it is written. */
const key = (s: string) => s.toLowerCase().normalize("NFKD").replace(/^the\s+/, "").replace(/[^\p{L}\p{N}]+/gu, "") || s.trim();
/** The artist, without what stands behind it: "Nine Lanterns (Night Trains)". */
const bare = (s: string) => /^([^([{|]*[^\s([{|])/.exec(s)?.[1] ?? s;
const who = (s: string) => key(bare(s));
/** The first of several: "Nine Lanterns & Marrow". */
const first = (s: string) => key(bare(s).split(/\s*[,&]\s*|\s+(?:x|ft\.?|feat\.?|vs\.?)\s+/i)[0]);

// "Artist - Song", at the first dash that stands apart and not in brackets.
// Without one a colon does it; and what is official had a dash, so there two
// spaces are what is left of it.
const [DASH, COLON, GAP] = ["\\s+[-\\u2013\\u2014]{1,3}\\s+", ":\\s+", "\\s{2,}"].map(apart =>
  new RegExp(`^((?:[^([{]|[([{][^)\\]}]*[)\\]}])*?(?:[^\\s([{]|[([{][^)\\]}]*[)\\]}]))${apart}(\\S.*)$`));
function split(s: string, official: boolean): [string, string] | null {
  const m = DASH.exec(s) ?? COLON.exec(s) ?? (official ? GAP.exec(s) : null);
  return m && [tidy(m[1]), tidy(m[2])];
}

/** Every song, with how to show it where the name of its file could be read. */
export function readNames(songs: Song[]): Song[] {
  const read = songs.map(song => {
    const s = strip(song.title);
    return { song, s, tagged: !isMissingArtist(song.artist), parts: split(s, /\bofficial\b/i.test(song.title)) };
  });

  // Who is an artist here: the names in front of a dash, each with its songs.
  // And how a name is written, for one that is written in several ways.
  let front: Map<string, Set<string>>, back: Map<string, Set<string>>, ways: Map<string, Map<string, number>>;
  const add = (to: Map<string, Set<string>>, k: string, v: string) => { const at = to.get(k); if (at) at.add(v); else to.set(k, new Set([v])); };
  const count = () => {
    [front, back, ways] = [new Map(), new Map(), new Map()];
    for (const { song, tagged, parts } of read) {
      const artist = tagged ? song.artist : parts?.[0];
      if (!artist) continue;
      add(front, who(artist), tagged ? key(song.title) : who(parts![1]));
      if (!tagged) add(back, who(parts![1]), who(artist));
      const k = key(artist), w = ways.get(k) ?? new Map<string, number>();
      ways.set(k, w.set(artist, (w.get(artist) ?? 0) + 1));
    }
  };
  const songsOf = (k: string) => front.get(k)?.size ?? 0;
  const write = (s: string) => [...(ways.get(key(s)) ?? [])].sort((a, b) => b[1] - a[1])[0]?.[0] ?? s;

  /** The other way round. What stood behind the artist belongs to the song. */
  const turn = ([song, by]: [string, string]): [string, string] => {
    const artist = bare(by), rest = tidy(by.slice(artist.length));
    return [artist, rest ? `${song} ${/^[([{]/.test(rest) ? rest : `(${rest})`}` : song];
  };
  // "Song - Artist" happens too. For sure when the second one has more songs
  // here and the first one has none; and once those are right, also when it is
  // an artist here at all, or when it stands behind three songs and more.
  const sure = (_x: string, y: string, b: string) => songsOf(y) > 1 || songsOf(first(b)) > 1;
  const likely = (x: string, y: string, b: string) => (!back.has(x) && !!ways.get(y)?.has(bare(b)))
    || (songsOf(y) === 0 && back.get(y)!.size > 2 && [...back.get(y)!].every(k => songsOf(k) === 1));
  for (const wrong of [sure, likely]) {
    count();
    for (const r of read) {
      if (r.tagged || !r.parts) continue;
      const [a, b] = r.parts, x = who(a), y = who(b);
      if (x !== y && songsOf(x) === 1 && wrong(x, y, b)) r.parts = turn(r.parts);
    }
  }
  count();

  return read.map(({ song, s, tagged, parts }) => {
    let shown = { title: tidy(s), artist: tagged ? song.artist : "" };
    if (tagged) {
      // The artist is in the tags, and once more in the name.
      if (parts && who(parts[0]) === who(song.artist)) shown.title = parts[1];
    } else if (parts) {
      shown = { artist: write(parts[0]), title: parts[1] };
    } else {
      // A dash that got lost, with an artist on one side of where it was.
      for (const m of s.matchAll(/\s{2,}|[-|]\s+|\s+[-|]/g)) {
        const [a, b] = [tidy(s.slice(0, m.index)), tidy(s.slice(m.index + m[0].length))];
        if (songsOf(who(a))) { shown = { artist: write(a), title: b }; break; }
        if (songsOf(who(b))) { const [by, title] = turn([a, b]); shown = { artist: write(by), title }; break; }
      }
    }
    // "Artist - Song - Artist".
    const last = LAST.exec(shown.title);
    if (last && who(last[2]) === who(shown.artist)) shown.title = tidy(last[1]);
    return shown.title === song.title && (shown.artist === song.artist || !shown.artist) ? song : { ...song, shown };
  });
}
