import { WebPlugin } from "@capacitor/core";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { BackupNativePlugin, BackupPicked, CloudApp } from "../plugins";

// The Windows side of Backup. The work is in Rust (src-tauri/src/backup.rs);
// this answers the way BackupPlugin.java does on the phone, so App.tsx and
// BackupPage do not know which of the two they talk to.
//
// The three clouds are the folders their programs keep on this computer
// (OneDrive, Google Drive for desktop, Dropbox). A backup is the phone's zip:
// made in Downloads, then moved into an MPTree folder in the cloud's folder.
// Restoring reads a zip where it is, so nothing is copied first.

/** Rust rejects with "CODE: what happened". App reads `code` (and "full"). */
async function call<R>(cmd: string, args?: Record<string, unknown>): Promise<R> {
  try {
    return await invoke<R>(cmd, args);
  } catch (e) {
    const text = String(e);
    const m = /^([A-Za-z_]+): (.*)$/s.exec(text);
    const code = m?.[1] === "FULL" ? "full" : m?.[1];
    // Too little room: what is needed and what is free, as the phone says it.
    const room = /need (\d+) free (\d+)/.exec(text);
    throw Object.assign(new Error(code === "full" ? "full" : m ? m[2] : text), code ? { code } : {},
      room ? { data: { need: Number(room[1]), free: Number(room[2]) } } : {});
  }
}

class BackupDesktopPlugin extends WebPlugin {
  constructor() {
    super();
    listen<{ phase: "read" | "unpack" | "pack"; done: number; total: number }>("backup-progress", e => this.notifyListeners("progress", e.payload))
      .catch(() => {});
  }
  clouds() { return call<Record<CloudApp, boolean>>("backup_clouds"); }
  /** The program's own download page, in the browser. */
  getApp(o: { app: CloudApp }) { return call<void>("backup_get_app", o); }
  sendTo(o: { path: string; app: CloudApp }) { return call<{ sent: boolean; store?: boolean }>("backup_send", o); }
  pick(o: { app?: CloudApp }) { return call<BackupPicked>("backup_pick", { app: o.app ?? null }); }
  unpack(o: { zip: string; names: string[]; to: string }) { return call<{ folder: string; files: number }>("backup_unpack", o); }
  /** Nothing to clear up: the zip picked was read where it is. */
  async discard() {}
  room(o: { paths: string[] }) { return call<{ need: number; free: number }>("backup_room", o); }
  pack(o: { name: string; at: string; json: string; paths: string[] }) {
    return call<{ stopped?: boolean; uri?: string; size?: number; failed?: number }>("backup_pack", o);
  }
  stopPack() { return call<void>("backup_stop_pack"); }
}

export const BackupDesktop = new BackupDesktopPlugin() as unknown as BackupNativePlugin;
