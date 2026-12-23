import type { T } from "../themes";
import { useAlbumArt } from "../hooks/useAlbumArt";

// ─── ALBUM ART ───────────────────────────────────────────────────────────────
// A song with no photo of its own gets the soft tile of a folder
// or an album without a cover (Caelan, 22 Dec), with the filled
// music note. It used
// to be the song's initials on a coloured square, generated from a hue hash,
// which broke the black-and-white brand (see Branding/README.md) and turned the
// list into a patchwork.
//
// One note for every song, deliberately. An earlier pass varied the glyph by a
// hash of the title, which looked lively but was meaningless: the icon appeared
// to say something about the track and did not. A single mark reads as "no
// artwork yet" and lets the titles carry the list.
//
// A song that has a cover inside the file shows that instead. It is fetched
// lazily and cached, one small thumbnail per file: see src/artCache.ts.

type AlbumArtProps = {
  title: string;
  size: number;
  /** The song this art belongs to is the one loaded in the player. */
  active?: boolean;
  /** Show the animated bars overlay. Only pass this where "which song is
   *  playing" is the question being answered, i.e. list rows. */
  playing?: boolean;
  customPhoto?: string;
  /** The song's file path. Given this, a row shows the cover embedded in the
   *  file when the user has not picked a photo of their own. Omit it where a
   *  fetch would be wasted. */
  songPath?: string;
  /** MediaStore album id, when the song has one. Lets every track on an album
   *  share a single cover lookup. */
  albumId?: number;
  /** For the grid layouts: a bigger picture, and corners of this size. */
  big?: boolean;
  radius?: number;
  T: T;
};

/** Four bars that rise and fall while a track plays. Also the playlist cover's
 *  "playing from here" mark. */
export function PlayingBars({ size, color, still = false }: { size: number; color: string; still?: boolean }) {
  const barW = Math.max(2, Math.round(size * 0.075));
  const gap = Math.max(2, Math.round(size * 0.06));
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap, height: size * 0.42 }} aria-hidden="true">
      {[0, 1, 2, 3].map(i => (
        <span
          key={i}
          className="mp-eqbar"
          style={{ width: barW, background: color, borderRadius: 1, animationDelay: `${i * 0.16}s`, animationPlayState: still ? "paused" : undefined }}
        />
      ))}
    </div>
  );
}

export function AlbumArt({ title, size, active = false, playing = false, customPhoto, songPath, albumId, big = false, radius: corner, T }: AlbumArtProps) {
  // The user's own photo always wins, and suppresses the lookup entirely.
  const embedded = useAlbumArt(songPath, albumId, !customPhoto, big);
  const photo = customPhoto || embedded || undefined;
  const radius = corner ?? size * 0.22;
  // 0.58 of the tile. The note sat at half the tile and read as small and
  // tentative against the 48px rows.
  const glyph = 2 * Math.round(size * 0.33);

  return (
    <div style={{
      position: "relative", width: size, height: size, borderRadius: radius, flexShrink: 0,
      overflow: "hidden",
      border: active ? `2px solid ${T.accent}` : "2px solid transparent",
      boxShadow: active ? `0 0 0 1px ${T.accent}33` : "none",
      background: photo ? "transparent" : T.dim,
      display: "flex", alignItems: "center", justifyContent: "center",
      transition: "border-color 0.2s", userSelect: "none", color: T.text,
    }}>
      {photo
        ? <img src={photo} alt={title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        : (
          // The drawing's own middle is at 12.35 by 12.2. A touch further left
          // than that, as the beam on the right makes it look off (Caelan).
          <svg width={glyph} height={glyph} viewBox="1 0.2 24 24" fill="currentColor" opacity="0.2" aria-hidden="true">
            <path d="M20.1 3.02 9.3 4.85A1.55 1.55 0 0 0 8 6.38v8.2a3.6 3.6 0 1 0 2 3.22V9.6l9.9-1.68v4.86a3.6 3.6 0 1 0 2 3.22V4.55a1.55 1.55 0 0 0-1.8-1.53z" />
          </svg>
        )}

      {playing && (
        <div style={{
          position: "absolute", inset: 0, background: "rgba(0,0,0,0.55)",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          <PlayingBars size={size} color="#ffffff" />
        </div>
      )}
    </div>
  );
}
