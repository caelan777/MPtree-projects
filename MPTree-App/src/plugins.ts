import { Capacitor, registerPlugin } from "@capacitor/core";
import type { Song } from "./types";
import { AudioPlayerWeb } from "./web/AudioPlayerWeb";
import { MusicScannerWeb } from "./web/MusicScannerWeb";

// ─── PLUGINS ─────────────────────────────────────────────────────────────────
//
// Resolved here, once, and imported everywhere else.
//
// The platform is switched on explicitly rather than handed to registerPlugin's
// `web` option. That option is only consulted for the FIRST registration of a
// given name — later ones just warn and hand back the original proxy — which
// made whether the browser build worked depend on module evaluation order.
// Choosing here is deterministic and says plainly what runs where.
//
// In a browser the stand-ins below run: they are what makes the playable demo
// on the website work. On Android the real native plugins are used and the
// stand-ins, though bundled, are never constructed.

export type MusicScannerPlugin = {
  /** How loud a song is, start to end, in `bars` steps from 0 to 1: the sound
   *  wave on the Cut screen. Rejects for a file the phone cannot decode. */
  getWaveform(options: { path: string; bars: number }): Promise<{ peaks: number[] }>;
  scan(): Promise<{ songs: Song[] }>;
  /** Whether reading audio files is already allowed. Never prompts. */
  hasAccess(): Promise<{ granted: boolean }>;
  /** `maxWaitMs`: how long to wait for Android at most (30 s to 5 min). */
  scanFolder(options: { path: string; maxWaitMs?: number }): Promise<void>;
  // Permanently deletes an audio file from the device via MediaStore.
  // Resolves { deleted: true } on success, { deleted: false } if the user
  // declined the system confirmation dialog (Android 11+).
  deleteFile(options: { path: string }): Promise<{ deleted: boolean }>;
  /** Many at once, with at most one system question. */
  deleteFiles(options: { paths: string[] }): Promise<{ deleted: string[] }>;
  // Losslessly exports a segment [startMs, endMs] of an audio file to a real
  // file in Music/MPTree and registers it with MediaStore. Rejects with code
  // "UNSUPPORTED_FORMAT" when the source codec can't be muxed losslessly.
  cutTrack(options: { path: string; startMs: number; endMs: number; name: string }):
    Promise<{ uri: string; path: string | null; contentUri?: string; title: string; duration: number }>;
  // Opens this app's system settings page (App info), where the user can grant
  // the media permission after having denied it with "Don't ask again".
  openAppSettings(): Promise<void>;
  // Makes this track the device ringtone. Android gates writing system settings
  // behind a switch on its own Settings screen rather than a permission dialog,
  // so this can come back ok:false with needsPermission:true after opening that
  // screen, meaning "ask again once they have flipped it".
  setAsRingtone(options: { path: string }):
    Promise<{ ok: boolean; needsPermission?: boolean; reason?: string }>;
  // The file the phone rings with now, when it is a song on the phone (a tone
  // of the phone's own has no path here).
  getRingtone(): Promise<{ path?: string }>;
  // Lyrics from a sidecar file next to the audio (song.lrc / song.txt). Always
  // local: see the note in MusicScannerPlugin.getLyrics.
  getLyrics(options: { path: string }): Promise<{ lyrics: string; source?: string }>;
};

export type AudioPlayerPlugin = {
  /** cutFrom and cutTo: only this part of the file is played (a cut that is
   *  not a file of its own). The service starts and ends there by itself. */
  play(options: { path: string; title?: string; artist?: string; cutFrom?: number; cutTo?: number; blend?: boolean }): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  getCurrentPosition(): Promise<{ position: number }>;
  getDuration(): Promise<{ duration: number }>;
  getState(): Promise<{ position: number; duration: number }>;
  getCurrentSong(): Promise<{ path: string; isPlaying: boolean }>;
  seekTo(options: { milliseconds: number }): Promise<void>;
  addListener(event: "trackComplete", handler: () => void): Promise<{ remove(): void }>;
  /** Song after song would not play, so it stopped: what went wrong. */
  addListener(event: "playError", handler: (data: { why: string }) => void): Promise<{ remove(): void }>;
  /** The sleep timer ran out and the music stopped. */
  addListener(event: "sleepDone", handler: () => void): Promise<{ remove(): void }>;
  addListener(event: "stateChange", handler: (data: { isPlaying: boolean; path: string; index?: number }) => void): Promise<{ remove(): void }>;
  setQueue(options: { tracks: { path: string; title: string; artist: string; isCut?: boolean; cutFrom?: number; cutTo?: number }[]; currentIndex: number }): Promise<void>;
  /** The queue the service plays. shuffledAll: it made it itself (the TV
   *  launcher's Shuffle music), so the app takes it over. */
  getQueue(): Promise<{ paths: string[]; index: number; shuffledAll: boolean }>;
  setPlayMode(options: { mode: string }): Promise<void>;
  setCrossfadeDuration(options: { milliseconds: number }): Promise<void>;
  setPlaybackSpeed(options: { speed: number }): Promise<void>;
  /** The sleep timer, kept by the service: the page stands still once the
   *  screen is off. milliseconds 0 and endOfTrack false: no timer. */
  setSleepTimer(options: { milliseconds: number; endOfTrack: boolean }): Promise<void>;
  getPlaybackSpeed(): Promise<{ speed: number }>;
  /** The cover in the file, cut to a square without its bars (CoverArt.java).
   *  original: all of the picture, for placing it by hand. */
  getAlbumArt(options: { path: string; original?: boolean }): Promise<{ art: string }>;
  /** A small JPEG of the embedded cover, for list rows. "" when there is none.
   *  ready is false when the playback service had not bound yet, meaning "ask
   *  again", not "this file has no cover". */
  getAlbumArtThumb(options: { path: string; albumId?: number; maxPx?: number }): Promise<{ art: string; ready?: boolean }>;
  /** Hand native the user's chosen cover for one track, so the lock screen shows
   *  it. dataUrl null clears it. */
  setTrackArt(options: { path: string; dataUrl: string | null }): Promise<void>;
  setEqualizerEnabled(options: { enabled: boolean }): Promise<void>;
  setEqualizerBandLevels(options: { levels: number[] }): Promise<void>;
  getEqualizerInfo(): Promise<{ available: boolean; bandFreqsHz: number[]; minMillibel: number; maxMillibel: number }>;
  /** mix: keep playing when another app starts sound. duck: also ask Android to
   *  lower that app, until it asks for the sound back. */
  setMixMode(options: { mix: boolean; duck: boolean }): Promise<void>;
};

export type SystemPlugin = {
  /** What was copied last, as text; empty when there is none. The WebView does
   *  not let the page read it by itself. */
  readClipboard(): Promise<{ text: string }>;
  /** What Android allows MPTree now, and whether it tells of new songs. Asks nothing. */
  getPermissions(): Promise<{ notifications: boolean; ringtone: boolean; newSongs: boolean }>;
  /** Android's question, or its own page where the answer can be changed. */
  openPermission(options: { which: "notifications" | "ringtone" }): Promise<void>;
  setNewSongNotes(options: { on: boolean }): Promise<void>;
  /** A copy of a song to share, named "Artist - Title" and, for an mp3, with
   *  the title, artist and cover written in. Resolves its path. */
  prepareShare(options: { path: string; title: string; artist: string; cover?: string; clear?: boolean }): Promise<{ path: string }>;
  /** The share sheet with these files, sent as files (documents), so apps
   *  like WhatsApp keep their names. Android only. */
  shareFiles(options: { paths: string[]; title?: string; dialogTitle?: string; text?: string }): Promise<void>;
  /** Android's navigation bar: light (dark buttons) or dark, and its colour.
   *  `ground`: the page's background, for the window and the WebView behind it. */
  setNavBar(options: { light: boolean; color?: string; ground?: string }): Promise<void>;
  /** The page is drawn: Android's own splash may go, its mark moving onto the
   *  page's (its size in CSS pixels; MainActivity asks where it is). Answers
   *  when the splash is gone. */
  startReady(options: { x: number; y: number; size: number }): Promise<void>;
  /** What the next start looks like, before the page is there. */
  setStart(options: { dark: boolean; ground: string }): Promise<void>;
  /** Up to three colours of the home screen's wallpaper ("#rrggbb"), as
   *  Android gives them to any app; empty when it gives none. */
  wallpaperColors(): Promise<{ colors: string[] }>;
  getDeviceInfo(): Promise<{ manufacturer: string; model: string; androidVersion: string; sdk: number }>;
  /** Android says this is a TV (its TV mode, or the leanback feature). */
  isTelevision(): Promise<{ tv: boolean }>;
  /** What another app asked for as it opened MPTree, once: "shuffle" from the TV launcher. */
  takeAction(): Promise<{ action: string | null }>;
  /** Listens (on a TV: the remote's microphone) and gives back what was said; no
   *  text when nothing was said. Rejects with code UNAVAILABLE without a recognizer. */
  voiceSearch(options?: { prompt?: string }): Promise<{ text?: string }>;
  /** The remote's search button was pressed (on a TV). */
  addListener(event: "searchKey", handler: () => void): Promise<{ remove(): void }>;
  /** A volume key was pressed while MPTree is on screen: where MPTree's
   *  volume is now, 0 to 300 (past 100 is MPTree's own boost). */
  addListener(event: "volume", handler: (e: { percent: number }) => void): Promise<{ remove(): void }>;
  /** Dragged on the volume bar: straight to this, 0 to 300. Answers where it is. */
  setVolume(options: { percent: number }): Promise<{ percent: number }>;
  getVolume(): Promise<{ percent: number }>;
  /** 0.9, 1 or 1.15, on top of the phone's own font size. */
  setTextZoom(options: { factor: number }): Promise<void>;
  /** mailto:, market: or https:. Rejects with code NO_HANDLER when nothing on
   *  the phone can open it. */
  openExternal(options: { url: string }): Promise<void>;
  checkPlayUpdate(): Promise<{ available: boolean; versionCode?: number }>;
  startPlayUpdate(): Promise<void>;
  /** Which launcher icon is switched on: "classic", "light", "vinyl" or "stamp". */
  getAppIcon(): Promise<{ icon: string }>;
  /** Google Play's own review card, over the app. Resolves whether Play
   *  could be asked; whether the card was shown, or what was given, is not
   *  told (Play keeps that to itself). */
  askReview(): Promise<{ asked: boolean }>;
  /** Switches the launcher icon. Android ends the app's window when it does,
   *  so the switch waits until MPTree leaves the screen; with restart: true
   *  MPTree closes itself right away to make it. Some launchers then move the
   *  icon off the home screen, to the app list. */
  setAppIcon(options: { icon: string; restart?: boolean }): Promise<void>;
  /** Asks the launcher to pin an extra MPTree shortcut with this picture on
   *  it. Resolves supported:false when the launcher cannot pin shortcuts. The
   *  launcher shows its own confirmation; this does not wait for it. */
  pinPhotoShortcut(options: { dataUrl: string; label: string }): Promise<{ supported: boolean }>;
  /** The home screen widgets' colour, whether they show the cover, and the
   *  app's own colours for "Same as app" (WidgetRenderer.java). */
  setWidgetConfig(options: {
    colour?: string; palette?: Record<string, string>; pro?: boolean;
    /** The record on, as a PNG in base64, with its label's colours. */
    record?: string; labelBg?: string; labelInk?: string; photoDisc?: boolean;
  }): Promise<void>;
  /** Asks the launcher to add one of the widgets ("bar", "card", "record",
   *  "pill"). supported:false where the launcher cannot. */
  pinWidget(options: { kind: string }): Promise<{ supported: boolean }>;
  /** The time (ms) MPTree was last opened, for new songs since; 0 the first time. */
  takeNewSongs(): Promise<{ since: number }>;
  /** Android asks for notifications, once ever (new-songs notes). */
  askNotifications(): Promise<void>;
};

/** Google Play Billing, for MPTree Pro. Only works in a build Play installed. */
export type BillingPlugin = {
  /** price is Play's own formatted price in the person's currency. */
  getProduct(options: { productId: string }): Promise<{ price: string }>;
  /** Opens Play's purchase sheet. Resolves when the person has finished with it.
   *  accountTag ties the purchase to an MPTree account; tag is the one it has. */
  purchase(options: { productId: string; accountTag?: string }): Promise<{ owned: boolean; pending?: boolean; cancelled?: boolean; tag?: string }>;
  /** What this Google account already owns. ok:false means Play could not be reached. */
  restore(options: { productId: string }): Promise<{ ok: boolean; owned: boolean; tag?: string }>;
};

/** Rewarded video ads (AdMob), for a day of Pro. See AdsPlugin.java. */
export type AdsPlugin = {
  /** Asks the consent question first where the law wants one. reason, when
   *  not rewarded: offline, consent, none (no ad to show), closed or failed. */
  showRewarded(options: { adUnitId: string }): Promise<{ rewarded: boolean; reason?: string }>;
  /** Whether Settings must offer a way to change the consent answer. */
  privacyOptions(): Promise<{ required: boolean }>;
  showPrivacyOptions(): Promise<void>;
  /** The native ad on Discover: drawn by Android over a gap the page leaves. */
  loadNative(options: { adUnitId: string; colours: Record<string, string> }): Promise<{ loaded: boolean }>;
  placeNative(options: { visible: boolean; x?: number; y?: number; w?: number; h?: number; clipTop?: number; clipBottom?: number; holes?: number[][] }): Promise<void>;
  destroyNative(): Promise<void>;
};

/** Sign in with Google, for the MPTree account. See AccountPlugin.java. */
export type AccountPlugin = {
  signIn(): Promise<{ token?: string; cancelled?: boolean }>;
  /** Rejects with code NEEDS_SIGN_IN when the grant is gone. */
  getToken(options: { email?: string }): Promise<{ token: string }>;
  clearToken(options: { token: string }): Promise<void>;
  signOut(options: { email?: string; token?: string }): Promise<void>;
};

/** Files for the MPTree account: fingerprints, and songs moving in and out.
 *  See SyncPlugin.java. Chunks are base64. */
export type SyncPlugin = {
  /** `fresh`: the first start of this install. */
  deviceId(): Promise<{ id: string; fresh?: boolean }>;
  network(): Promise<{ online: boolean; unmetered: boolean }>;
  /** Bytes free where songs go; -1 when unknown. */
  freeSpace(): Promise<{ bytes: number }>;
  keepScreenOn(options: { on: boolean }): Promise<void>;
  fingerprints(options: { paths: string[] }): Promise<{ items: { path: string; size: number; fp: string }[] }>;
  /** For each path, in order: "here" (the file is there), "gone" (it is not,
   *  but the storage it was on is) or "away" (that storage is not there now). */
  pathStates(options: { paths: string[] }): Promise<{ states: string[] }>;
  readChunk(options: { path: string; offset: number; length: number }): Promise<{ data: string; size: number }>;
  beginFile(options: { tid: string }): Promise<void>;
  appendChunk(options: { tid: string; data: string }): Promise<void>;
  /** Publishes into Music/MPTree. Rejects with INCOMPLETE when size is given
   *  and the file is not that size, and with FULL when the phone is full. */
  finishFile(options: { tid: string; name: string; size?: number }): Promise<{ path: string | null; uri: string }>;
  abortFile(options: { tid: string }): Promise<void>;
  driveUpload(options: { token: string; path: string; name: string; tid?: string; appProperties: Record<string, string> }): Promise<{ id: string }>;
  driveDownload(options: { token: string; fileId: string; tid: string; size?: number }): Promise<{ size: number }>;
  /** A file a Discover source offers for download, into the temp file for tid. */
  urlDownload(options: { url: string; tid: string }): Promise<{ size: number }>;
  /** A picture fetched by the phone itself, as base64 and its type. */
  fetchPicture(options: { url: string; max?: number }): Promise<{ data: string; type: string }>;
  addListener(event: "progress", handler: (p: { tid: string; done: number; total: number }) => void): Promise<{ remove(): void }>;
};

// The browser has none of this. The stand-in answers the way a phone with
// nothing special about it would, so the demo and the dev server run the same
// code paths.
const webAllowed = { notifications: true, ringtone: false, newSongs: true };
const SystemWeb: SystemPlugin = {
  readClipboard: async () => ({ text: localStorage.getItem("mptree_dev_clip") ?? await navigator.clipboard.readText() }),
  getPermissions: async () => ({ ...webAllowed }),
  openPermission: async ({ which }) => { webAllowed[which] = !webAllowed[which]; },
  setNewSongNotes: async ({ on }) => { webAllowed.newSongs = on; },
  prepareShare:  async ({ path }) => ({ path }),
  setNavBar:     async () => {},
  startReady:    async () => {},
  setStart:      async () => {},
  // A phone with a blue evening wallpaper, so the Icons page looks as it will.
  wallpaperColors: async () => ({ colors: ["#24395a", "#4f6f8f", "#d9b48f"] }),
  shareFiles:    async () => { throw new Error("unavailable"); },
  getDeviceInfo: async () => ({ manufacturer: "browser", model: navigator.userAgent.slice(0, 60), androidVersion: "", sdk: 0 }),
  isTelevision: async () => ({ tv: false }),
  takeAction: async () => ({ action: null }),
  voiceSearch: async () => { throw Object.assign(new Error("No voice search in a browser"), { code: "UNAVAILABLE" }); },
  // In a browser there are no volume keys: a "mptree-volume" event on the
  // window stands in for one, for checks.
  addListener: (async (event: string, handler: (e: { percent: number }) => void) => {
    if (event !== "volume") return { remove() {} };
    const on = (e: Event) => handler({ percent: (e as CustomEvent<number>).detail });
    window.addEventListener("mptree-volume", on);
    return { remove() { window.removeEventListener("mptree-volume", on); } };
  }) as SystemPlugin["addListener"],
  // As Loudness.java: past 100 only 150, 200 and 300.
  setVolume: async ({ percent }) => ({ percent: percent <= 100 ? Math.max(0, Math.round(percent)) : [150, 200, 300].reduce((a, b) => Math.abs(b - percent) < Math.abs(a - percent) ? b : a) }),
  getVolume: async () => ({ percent: 100 }),
  setTextZoom:   async () => {},
  openExternal:  async ({ url }) => { window.open(url, "_blank", "noopener"); },
  checkPlayUpdate:   async () => ({ available: false }),
  startPlayUpdate:   async () => {},
  getAppIcon:        async () => ({ icon: "classic" }),
  askReview:         async () => ({ asked: false }),
  setAppIcon:        async () => {},
  pinPhotoShortcut:  async () => ({ supported: false }),
  setWidgetConfig:   async () => {},
  pinWidget:         async () => ({ supported: false }),
  takeNewSongs:      async () => ({ since: 0 }),
  askNotifications:  async () => {},
};

const BillingWeb: BillingPlugin = {
  getProduct: async () => { throw new Error("Play Billing is not available here"); },
  purchase:   async () => { throw new Error("Play Billing is not available here"); },
  restore:    async () => ({ ok: false, owned: false }),
};

// No ads in a browser: the demo unlocks Pro with a tap instead.
const AdsWeb: AdsPlugin = {
  showRewarded:       async () => ({ rewarded: false, reason: "failed" }),
  privacyOptions:     async () => ({ required: false }),
  showPrivacyOptions: async () => {},
  loadNative:         async () => ({ loaded: false }),
  placeNative:        async () => {},
  destroyNative:      async () => {},
};

// No Google sign-in in a browser. On the dev server a stand-in account can be
// switched on with localStorage.mptree_dev_account = "1": it keeps the "Drive"
// in localStorage too (see sync/drive.ts), so two tabs act as two phones.
const devAccount = () => { try { return import.meta.env.DEV && localStorage.getItem("mptree_dev_account") === "1"; } catch { return false; } };
const unavailable = () => Promise.reject(Object.assign(new Error("Only in the app"), { code: "UNAVAILABLE" }));
const AccountWeb: AccountPlugin = {
  signIn:     async () => devAccount() ? { token: "dev" } : unavailable(),
  getToken:   async () => devAccount() ? { token: "dev" } : unavailable(),
  clearToken: async () => {},
  signOut:    async () => {},
};
const SyncWeb: SyncPlugin = {
  deviceId: async () => {
    let id = sessionStorage.getItem("mptree_dev_device");
    if (!id) { id = Math.random().toString(36).slice(2, 10); sessionStorage.setItem("mptree_dev_device", id); }
    return { id };
  },
  network:      async () => ({ online: navigator.onLine, unmetered: true }),
  freeSpace:    async () => ({ bytes: -1 }),
  keepScreenOn: async () => {},
  // The demo songs are the same in every tab, so a name is fingerprint enough.
  fingerprints: async ({ paths }) => ({ items: paths.map(p => ({ path: p, size: 0, fp: "web-" + p.split("/").pop() })) }),
  pathStates:   async ({ paths }) => ({ states: paths.map(() => "gone") }),
  readChunk:    unavailable,
  beginFile:    unavailable,
  appendChunk:  unavailable,
  finishFile:   unavailable,
  abortFile:    async () => {},
  urlDownload:  unavailable,
  fetchPicture: unavailable,
  driveUpload:  unavailable,
  driveDownload: unavailable,
  addListener:  async () => ({ remove() {} }),
};

const isWeb = Capacitor.getPlatform() === "web";

export const MusicScanner: MusicScannerPlugin = isWeb
  ? (new MusicScannerWeb() as unknown as MusicScannerPlugin)
  : registerPlugin<MusicScannerPlugin>("MusicScanner");

export const AudioPlayer: AudioPlayerPlugin = isWeb
  ? (new AudioPlayerWeb() as unknown as AudioPlayerPlugin)
  : registerPlugin<AudioPlayerPlugin>("AudioPlayer");

export const System: SystemPlugin = isWeb
  ? SystemWeb
  : registerPlugin<SystemPlugin>("System");

export const Billing: BillingPlugin = isWeb
  ? BillingWeb
  : registerPlugin<BillingPlugin>("Billing");

export const Ads: AdsPlugin = isWeb
  ? AdsWeb
  : registerPlugin<AdsPlugin>("Ads");

export const Account: AccountPlugin = isWeb
  ? AccountWeb
  : registerPlugin<AccountPlugin>("Account");

export const Sync: SyncPlugin = isWeb
  ? SyncWeb
  : registerPlugin<SyncPlugin>("Sync");

// ─── BACKUP ──────────────────────────────────────────────────────────────────
// A backup to and from the person's own cloud app (BackupPlugin.java).

export type CloudApp = "drive" | "onedrive" | "dropbox";
/** Where a backup goes: a cloud app, the share menu ("share"), or a folder
 *  on the phone picked in Android's own save window ("phone"). */
export type BackupPlace = CloudApp | "share" | "phone";

export interface BackupPicked {
  /** Nothing picked; `store` when the app was not there and its Play page opened. */
  cancelled?: boolean;
  store?: boolean;
  /** Stopped with Stop while it was read. */
  stopped?: boolean;
  /** "zip": a backup made from 1.6.3 on, songs inside. "json": an older one. */
  kind?: "zip" | "json";
  json?: string;
  /** Where the copy of the zip is, for unpack. */
  zip?: string;
  /** The file names of the songs in the zip. */
  names?: string[];
}

export interface BackupNativePlugin {
  clouds(): Promise<Record<CloudApp, boolean>>;
  /** Its Play Store page, for an app that is not on the phone. */
  getApp(options: { app: CloudApp }): Promise<void>;
  /** "phone": copied to where the person chooses, with progress ("save"). */
  sendTo(options: { path: string; app: BackupPlace }): Promise<{ sent: boolean; store?: boolean; stopped?: boolean }>;
  /** Each file's size in bytes, -1 for one that is not there. */
  sizes(options: { paths: string[] }): Promise<{ sizes: number[] }>;
  /** `app` left out: anywhere on the phone. */
  pick(options: { app?: CloudApp }): Promise<BackupPicked>;
  /** `keep`: name in the zip -> the song's path on the phone it came from;
   *  a song still there (same size) is used there instead of unpacked again.
   *  `placed`: name in the zip -> where that song is on this phone now. */
  unpack(options: { zip: string; names: string[]; to: string; keep?: Record<string, string> }): Promise<{ folder: string; files: number; placed?: Record<string, string> }>;
  discard(): Promise<void>;
  /** What a backup of these songs needs on the phone (bytes), and what is free. */
  room(options: { paths: string[] }): Promise<{ need: number; free: number }>;
  /** The backup as <cache>/backups/<name>.zip, the songs packed straight from where
   *  they are. Rejects "full" (data: need, free) when the phone has no room. */
  pack(options: { name: string; at: string; json: string; paths: string[]; names?: string[] }): Promise<{ stopped?: boolean; uri?: string; size?: number; failed?: number }>;
  /** Stops packing, saving, reading or unpacking; unpack then rejects "stopped". */
  stopPack(): Promise<void>;
  /** Removes backups handed to a cloud app more than an hour ago. */
  tidy(): Promise<void>;
  addListener(event: "progress", handler: (p: { phase: "read" | "unpack" | "pack" | "save"; done: number; total: number }) => void): Promise<{ remove(): void }>;
}

// In the browser demo there are no cloud apps to hand a file to.
const BackupWeb: BackupNativePlugin = {
  clouds:      async () => ({ drive: true, onedrive: false, dropbox: false }),
  getApp:      async () => {},
  sendTo:      async () => ({ sent: false }),
  sizes:       async ({ paths }) => ({ sizes: paths.map(() => -1) }),
  pick:        async () => ({ cancelled: true }),
  unpack:      async () => { throw new Error("not available"); },
  discard:     async () => {},
  room:        async () => ({ need: 0, free: Number.MAX_SAFE_INTEGER }),
  pack:        async () => { throw new Error("not available"); },
  stopPack:    async () => {},
  tidy:        async () => {},
  addListener: async () => ({ remove() {} }),
};

export const BackupNative: BackupNativePlugin = isWeb
  ? BackupWeb
  : registerPlugin<BackupNativePlugin>("Backup");
