// ─── Missing-artist detection ─────────────────────────────────────────────────
//
// Android's MediaStore scanner uses different strings to indicate "no artist":
//   "<unknown>"       — the most common one, returned by older AOSP builds
//   "Unknown"         — returned by many OEM ROMs (Samsung, Xiaomi, etc.)
//   "Unknown Artist"  — another OEM variant
//   ""                — empty string, from files with no ID3 tag at all
//
// Used by App.tsx for dispArtist / toNativeTrack to decide whether a native
// artist string should be shown to the user or treated as "no artist".
export function isMissingArtist(artist: string | null | undefined): boolean {
  if (!artist || !artist.trim()) return true;
  const lower = artist.trim().toLowerCase();
  return (
    lower === "<unknown>"       ||
    lower === "unknown"         ||
    lower === "unknown artist"  ||
    lower === "unknown artists" ||
    lower === "various artists" ||
    lower === "various"
  );
}

// ─── Dominant color extraction ────────────────────────────────────────────────
//
// Used to tint the mini-player background and blur the expanded-player backdrop
// with a color pulled from the current track's album art, instead of a flat
// theme color. Downsamples to a tiny canvas for speed and picks a reasonably
// saturated, mid-brightness average so the result works as a UI tint (avoids
// near-white/near-black art washing out to an unusable color).
export function extractDominantColor(imageUrl: string): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.onload = () => {
        try {
          const SIZE = 24; // tiny — this is a color estimate, not a rendering
          const canvas = document.createElement("canvas");
          canvas.width = SIZE; canvas.height = SIZE;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          if (!ctx) { resolve(null); return; }
          ctx.drawImage(img, 0, 0, SIZE, SIZE);
          const { data } = ctx.getImageData(0, 0, SIZE, SIZE);

          let r = 0, g = 0, b = 0, n = 0;
          for (let i = 0; i < data.length; i += 4) {
            const alpha = data[i + 3];
            if (alpha < 128) continue; // skip transparent pixels
            const pr = data[i], pg = data[i + 1], pb = data[i + 2];
            // Skip near-white and near-black pixels — they wash out as a tint
            // and are usually letterboxing/background, not the art's color.
            const max = Math.max(pr, pg, pb), min = Math.min(pr, pg, pb);
            if (max > 235 && min > 215) continue; // near white
            if (max < 25) continue;               // near black
            r += pr; g += pg; b += pb; n++;
          }
          if (n === 0) { resolve(null); return; }
          r = Math.round(r / n); g = Math.round(g / n); b = Math.round(b / n);
          resolve(`rgb(${r}, ${g}, ${b})`);
        } catch {
          resolve(null); // canvas can throw on some malformed images — degrade quietly
        }
      };
      img.onerror = () => resolve(null);
      img.src = imageUrl;
    } catch {
      resolve(null);
    }
  });
}

// ─── COVER PHOTOS ────────────────────────────────────────────────────────────
//
// A photo chosen from the gallery arrives at full camera resolution, and reading
// it with FileReader.readAsDataURL stores it verbatim: a 3 MB photo becomes
// roughly 4 MB of base64 sitting in song meta.
//
// That is expensive in every direction. Meta is serialised to Preferences as one
// JSON blob, so every write pays for every photo; the whole store is parsed on
// launch; backups carry it; and it crosses the bridge again to reach the lock
// screen. Cover art is displayed at 268px at the very largest, so none of that
// size was ever visible.
//
// 640px on the long edge, JPEG, keeps a cover sharp on any phone screen and
// turns megabytes into tens of kilobytes.
const COVER_MAX_PX = 640;
const COVER_QUALITY = 0.82;
/** A photo on its way to being cropped is read larger than a cover is kept,
 *  so that what is left after zooming in is still sharp. */
export const CROP_SOURCE_PX = 1600;

export function readCoverPhoto(file: File, maxPx = COVER_MAX_PX): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read that image"));
    reader.onload = () => {
      const original = reader.result as string;
      const img = new Image();
      // If anything about the decode or the canvas fails, fall back to the
      // original rather than losing the user's photo.
      img.onerror = () => resolve(original);
      img.onload = () => {
        try {
          const longest = Math.max(img.width, img.height);
          if (longest <= maxPx) { resolve(original); return; }

          const scale = maxPx / longest;
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext("2d");
          if (!ctx) { resolve(original); return; }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", COVER_QUALITY));
        } catch {
          resolve(original);
        }
      };
      img.src = original;
    };
    reader.readAsDataURL(file);
  });
}

// ── Landscape ────────────────────────────────────────────────────────────────
// On a phone turned sideways the app is a column (index.css), and the body is
// the frame of everything fixed. Wide enough, the column sits on the right and
// the room on its left holds the player (SidePlayer), so neither the header
// nor a player card at the bottom has to share the short height with the
// list. These give the sizes, for code that measures the window itself.
export const COLUMN_QUERY = "(orientation: landscape) and (max-height: 600px) and (min-width: 700px)";
export const COLUMN_W = 600;
const inColumn = () => typeof window !== "undefined" && !!window.matchMedia?.(COLUMN_QUERY).matches;
/** The player's room on the left in landscape, or 0. */
export const sideW = (): number => {
  if (!inColumn()) return 0;
  const w = window.innerWidth;
  return w >= 760 ? Math.min(400, Math.round(w * 0.4)) : 0;
};
// Which side the player is on: left by default, dragged to the right if the
// person wants it there. Kept in the WebView's own storage, which is read at
// once, because the column has to be laid out before anything else draws.
const SIDE_KEY = "mptree_side_right";
let right = (() => { try { return localStorage.getItem(SIDE_KEY) === "1"; } catch { return false; } })();
/** Whether the player sits right of the list in landscape. */
export const sideOnRight = (): boolean => right;
export function setSideOnRight(v: boolean): void {
  right = v;
  try { localStorage.setItem(SIDE_KEY, v ? "1" : "0"); } catch { /* left next time */ }
  applyColumn();
}
/** The width the app is drawn in: the window's, or the column's. */
export const viewW = (): number => {
  if (!inColumn()) return window.innerWidth;
  const side = sideW();
  return side ? window.innerWidth - side : Math.min(COLUMN_W, window.innerWidth);
};
/** How far the column starts from the window's left edge (0 when upright). */
export const viewLeft = (): number => {
  if (!inColumn()) return 0;
  const side = sideW();
  return side ? (right ? 0 : side) : Math.max(0, (window.innerWidth - COLUMN_W) / 2);
};
/** Puts the column's size where index.css reads it. */
export function applyColumn(): void {
  const root = document.documentElement;
  if (!inColumn()) { root.style.removeProperty("--mp-col"); root.style.removeProperty("--mp-left"); return; }
  root.style.setProperty("--mp-col", `${viewW()}px`);
  root.style.setProperty("--mp-left", `${viewLeft()}px`);
}

/** Songs by id, for looking many up at once without a search through the
 *  whole library for each. The first song of an id wins, as with find(). */
export function indexById<S extends { id: string }>(list: readonly S[]): Map<string, S> {
  const m = new Map<string, S>();
  for (const s of list) if (!m.has(s.id)) m.set(s.id, s);
  return m;
}

/** Runs `go` once, no sooner than `after` ms from now, and only once the
 *  screen has been left alone (no touch, tap, key or scroll) for `quiet` ms.
 *  For work done ahead, out of sight: it must never land on a finger that is
 *  scrolling. Gives back a stop.
 *  Not while MPTree is in the background either, and coming back counts as a
 *  touch: a timer that ran out while the app was away fired in the very first
 *  frames back, which are Android's showing the app again (9 Dec).
 */
export function whenQuiet(after: number, quiet: number, go: () => void): () => void {
  const EVENTS = ["pointerdown", "touchstart", "click", "keydown", "scroll", "wheel"];
  const due = Date.now() + after;
  let last = 0;
  let id = 0;
  const touched = () => { last = Date.now(); };
  const away = () => typeof document !== "undefined" && document.visibilityState === "hidden";
  const seen = () => {
    last = Date.now();
    window.clearTimeout(id);
    if (!away()) id = window.setTimeout(check, quiet);
  };
  const stop = () => {
    window.clearTimeout(id);
    for (const e of EVENTS) window.removeEventListener(e, touched, true);
    document.removeEventListener("visibilitychange", seen);
  };
  const check = () => {
    // Away: `seen` starts it again on the way back.
    if (away()) return;
    const at = Math.max(due, last + quiet);
    if (Date.now() < at) { id = window.setTimeout(check, at - Date.now()); return; }
    stop();
    go();
  };
  for (const e of EVENTS) window.addEventListener(e, touched, { capture: true, passive: true });
  document.addEventListener("visibilitychange", seen);
  id = window.setTimeout(check, after);
  return stop;
}
