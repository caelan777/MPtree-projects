import { memo, type ReactNode } from "react";
import type { Song } from "../types";
import { useAlbumArt } from "../hooks/useAlbumArt";
import { fitTitle } from "./fit";

// ─── SLEEVES ─────────────────────────────────────────────────────────────────
// What a record is kept in. A song with a cover shows that. One without gets a
// plain sleeve with the name of the record set on it, the way a white label
// comes with a name and nothing else: black, white and the greys between.
// Which one it is follows from the record, so songs of one record look alike.

export type Cloth = { bg: string; ink: string; line?: string; tab?: string; marble?: boolean };
export const CLOTHS: readonly Cloth[] = [
  { bg: "#262626", ink: "#fff" },
  { bg: "repeating-linear-gradient(90deg,#fff 0 10px,#0a0a0a 10px 20px)", ink: "#fff", tab: "#0a0a0a" },
  { bg: "#8f8f8f", ink: "#000" },
  { bg: "#dddddd", ink: "#000", tab: "#f4f4f4", marble: true },
  { bg: "#0a0a0a", ink: "#fff", line: "#6a6a6a" },
  { bg: "#d9d9d9", ink: "#000" },
  { bg: "#ffffff", ink: "#000", line: "#d0d0d0" },
];
/** Always the same number for the same words. */
export function hashOf(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
// The plain ones only: stripes and marble are for playlists, one at a time.
const PLAIN = [CLOTHS[0], CLOTHS[2], CLOTHS[4], CLOTHS[5], CLOTHS[6]];
export const clothOf = (key: string): Cloth => PLAIN[hashOf(key) % PLAIN.length];

/** The sleeves of the playlists: the same one for a playlist every time, and
 *  never two alike next to each other. */
export function clothsFor(ids: readonly string[]): Cloth[] {
  let last = -1;
  return ids.map(id => {
    let n = hashOf(id) % CLOTHS.length;
    if (n === last) n = (n + 1) % CLOTHS.length;
    last = n;
    return CLOTHS[n];
  });
}
/** A playlist's sleeve no bigger than a letter, before its name in a list. */
export function TinySleeve({ cloth, photo, edge, size = 22 }: { cloth: Cloth; photo?: string; edge: string; size?: number }) {
  return <span aria-hidden="true" style={{
    width: size, height: size, flexShrink: 0, boxShadow: `inset 0 0 0 1px ${edge}`,
    background: photo ? `center/cover url("${photo}")` : cloth.marble ? 'center/300% url("/marble-big.webp")' : cloth.tab ? "repeating-linear-gradient(90deg,#fff 0 3px,#0a0a0a 3px 6px)" : cloth.bg,
  }} />;
}
/** The same sleeve as a picture that fills its box: its name on it, or its photo. */
export function ListSleeve({ name, cloth, photo }: { name: string; cloth: Cloth; photo?: string }) {
  if (photo) return <img src={photo} alt="" draggable={false} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />;
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", containerType: "inline-size", background: cloth.marble ? 'center/170% url("/marble-big.webp")' : cloth.bg, color: cloth.ink, boxShadow: cloth.line ? `inset 0 0 0 1px ${cloth.line}` : undefined }}>
      <span style={{ position: "absolute", left: 0, top: 0, maxWidth: "100%", boxSizing: "border-box", padding: "7cqw 8cqw", background: cloth.tab, fontSize: "14cqw", lineHeight: 1.08, fontWeight: 500, letterSpacing: "-.02em", overflowWrap: "anywhere" }}>
        <span style={{ display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 3, overflow: "hidden" }}>{name}</span>
      </span>
    </div>
  );
}
/** One with a photo of its own: the photo, with the words on a label. */
export const PHOTO_CLOTH: Cloth = { bg: "#262626", ink: "#fff", tab: "#0a0a0a" };

export const SongSleeve = memo(function SongSleeve({ song, name, artist, photo, size, children }: {
  song: Song; name: string; artist: string; photo?: string; size: number; children?: ReactNode;
}) {
  const inside = useAlbumArt(song.uri, song.albumId, !photo, true);
  const cover = photo || inside || undefined;
  const box: React.CSSProperties = { position: "relative", width: size, height: size, overflow: "hidden", flexShrink: 0, textShadow: "none" };
  if (cover) return <div style={box}><img src={cover} alt="" draggable={false} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />{children}</div>;
  const album = (song.album ?? "").trim();
  const words = album && !/^(unknown|<unknown>|music|mptree|downloads?)$/i.test(album) ? album : name;
  const c = clothOf(`${artist}|${album || name}`);
  const pad = Math.round(size * 0.075);
  const fit = fitTitle(words, size - pad * 2, size * 0.19, 12, 3, -0.02);
  return (
    <div style={{ ...box, background: c.bg, color: c.ink, boxShadow: c.line ? `inset 0 0 0 1px ${c.line}` : undefined, padding: pad, display: "flex", flexDirection: "column" }}>
      <div style={{ fontSize: fit.size, lineHeight: `${fit.line}px`, fontWeight: 500, letterSpacing: "-.02em", overflow: "hidden", overflowWrap: "anywhere", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 3, marginTop: -fit.size * 0.12 }}>{words}</div>
      <div style={{ marginTop: "auto", fontSize: Math.max(11.5, size * 0.068), lineHeight: 1.25, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", opacity: 0.86 }}>{artist}</div>
      {children}
    </div>
  );
});
