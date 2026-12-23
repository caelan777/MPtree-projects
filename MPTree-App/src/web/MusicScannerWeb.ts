import { WebPlugin } from "@capacitor/core";
import { DEMO_TRACKS, type DemoTrack } from "./demoLibrary";

/** Browser stand-in for the native MediaStore scan. See demoLibrary.ts. */
export class MusicScannerWeb extends WebPlugin {
  /** A browser has nothing to grant; the demo library is always readable.
   *  localStorage.mptree_dev_no_access = "1" plays a phone that has not
   *  allowed it yet, which is how a reinstall looks, so the welcome page can be
   *  tried on the dev server with the tutorial already marked as seen. */
  async hasAccess(): Promise<{ granted: boolean }> {
    let off = false;
    try { off = localStorage.getItem("mptree_dev_no_access") === "1"; } catch { /* private mode */ }
    return { granted: !off };
  }

  async scan(): Promise<{ songs: DemoTrack[] }> {
    // A beat of latency so the loading screen is actually seen, the way it is
    // on a real device rather than flashing past.
    await new Promise(r => setTimeout(r, 400));
    // localStorage.mptree_dev_songs = "800" blows the library up to that many
    // songs, the demo ones over and over, to try big lists for speed.
    let many = 0;
    try { many = Number(localStorage.getItem("mptree_dev_songs")) || 0; } catch { /* private mode */ }
    if (many > DEMO_TRACKS.length) {
      return { songs: Array.from({ length: many }, (_, i) => {
        const t = DEMO_TRACKS[i % DEMO_TRACKS.length];
        return { ...t, uri: `${t.uri}-${i}`, title: `${t.title} ${i}`, dateAdded: (t.dateAdded || 0) - i * 1000 };
      }) };
    }
    return { songs: DEMO_TRACKS.map(t => ({ ...t })) };
  }

  /** A made-up wave, the same each time. */
  async getWaveform({ bars }: { bars: number }): Promise<{ peaks: number[] }> {
    await new Promise(r => setTimeout(r, 300));
    return { peaks: Array.from({ length: bars }, (_, i) => 0.25 + 0.7 * Math.abs(Math.sin(i * 0.9) * Math.cos(i * 0.23))) };
  }

  /** Nothing to rescan without a filesystem. */
  async scanFolder(): Promise<void> {
    return;
  }
  /** No sidecar files to read in the browser fixture. */
  async getLyrics(): Promise<{ lyrics: string }> {
    return { lyrics: "" };
  }

  /** The browser has no ringtone to set. */
  async setAsRingtone(): Promise<{ ok: boolean }> {
    return { ok: false };
  }

  /** Nor one to ring with. */
  async getRingtone(): Promise<{ path?: string }> {
    return {};
  }
}
