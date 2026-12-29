import { WebPlugin } from "@capacitor/core";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import type { Song } from "../types";
import { readNames } from "./names";

const KEY = "mptree_desktop_folder";

/** The folder the library is read from. Empty means the whole user folder. */
export function musicFolder(): string {
  try { return localStorage.getItem(KEY) || ""; } catch { return ""; }
}

/** Asks for a folder. Resolves the choice, or null when the dialog was closed. */
export async function chooseMusicFolder(): Promise<string | null> {
  const picked = await open({ directory: true, multiple: false, defaultPath: musicFolder() || undefined });
  if (typeof picked !== "string") return null;
  localStorage.setItem(KEY, picked);
  return picked;
}

/** Stands where the MediaStore scan stands on Android: reads a folder instead. */
export class MusicScannerDesktop extends WebPlugin {
  /** The songs of the last scan, with their names read. */
  private last: Song[] = [];

  /** Windows has no media permission to grant. */
  async hasAccess() { return { granted: true }; }

  async scan(): Promise<{ songs: Song[] }> {
    const songs = await invoke<Song[]>("scan", { folder: musicFolder() }), last = this.last;
    // Nearly every scan finds what was there already: then so are the names.
    const same = songs.length === last.length && songs.every((s, i) => s.uri === last[i].uri && s.title === last[i].title && s.artist === last[i].artist);
    this.last = same ? songs.map((s, i) => (last[i].shown ? { ...s, shown: last[i].shown } : s)) : readNames(songs);
    return { songs: this.last };
  }

  /** The next scan reads the disk again anyway. */
  async scanFolder(): Promise<void> {}

  async deleteFile(options: { path: string }) {
    const { deleted } = await this.deleteFiles({ paths: [options.path] });
    return { deleted: deleted.length > 0 };
  }

  /** To the Recycle Bin, so a wrong tap can be undone from Windows itself. */
  async deleteFiles(options: { paths: string[] }) {
    return { deleted: await invoke<string[]>("trash_files", { paths: options.paths }) };
  }

  async getLyrics(options: { path: string }) {
    try { return { lyrics: await invoke<string>("lyrics", { path: options.path }) }; }
    catch { return { lyrics: "" }; }
  }

  async openAppSettings(): Promise<void> {}

  async setAsRingtone() { return { ok: false }; }

  /** A computer has no ringtone. */
  async getRingtone(): Promise<{ path?: string }> { return {}; }

  /** A piece of a song as a file of its own (MP3 and WAV). Anything else
   *  rejects with UNSUPPORTED_FORMAT, and App.tsx keeps the cut as two markers
   *  on the original, which the player then keeps to. */
  async cutTrack(o: { path: string; startMs: number; endMs: number; name: string; artist: string }) {
    try {
      return await invoke<{ uri: string; title: string; duration: number }>("cut_track", { path: o.path, startMs: o.startMs, endMs: o.endMs, name: o.name, artist: o.artist });
    } catch (e) {
      // "CODE: what happened", as every command here says it.
      const text = String((e as { message?: string })?.message ?? e);
      const m = /^([A-Z_]+): ([\s\S]*)$/.exec(text);
      throw Object.assign(new Error(m ? m[2] : text), { code: m ? m[1] : "" });
    }
  }
}
