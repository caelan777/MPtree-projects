// The part of MPTree for Windows that a window cannot do by itself: reading a
// folder of music, its tags and covers, and letting the window play the files.
// Playback itself is in the window (src/desktop/AudioPlayerDesktop.ts).

mod account;
mod backup;
mod media;
mod sync;

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, UNIX_EPOCH};

use base64::Engine;
use lofty::file::{AudioFile, TaggedFileExt};
use lofty::tag::Accessor;
use serde::Serialize;
use tauri::{Emitter, LogicalPosition, Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent};
use walkdir::WalkDir;

// What WebView2 can decode. A format outside this list would show in the
// library and then refuse to play.
const AUDIO_EXTENSIONS: [&str; 8] = ["mp3", "m4a", "aac", "flac", "wav", "ogg", "opus", "weba"];

/// The same shape as `Song` in src/types.ts.
#[derive(serde::Deserialize, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct Song {
    id: String,
    title: String,
    artist: String,
    uri: String,
    date_added: u64,
    duration: u64,
    album: String,
    track: u32,
    disc: u32,
    year: u32,
    genre: String,
}

fn is_audio(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|e| AUDIO_EXTENSIONS.contains(&e.to_ascii_lowercase().as_str()))
        .unwrap_or(false)
}

fn read_song(path: &Path) -> Song {
    let uri = path.to_string_lossy().to_string();
    let stem = path.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
    let date_added = std::fs::metadata(path)
        .ok()
        .and_then(|m| m.created().or_else(|_| m.modified()).ok())
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0);

    let mut song = Song {
        id: uri.clone(),
        title: stem,
        artist: String::new(),
        uri,
        date_added,
        duration: 0,
        album: String::new(),
        track: 0,
        disc: 0,
        year: 0,
        genre: String::new(),
    };

    // A file with broken or missing tags still belongs in the library, under
    // its file name.
    // By its name first; then by what it really is, for a download saved under
    // the wrong name; and a Matroska file, which lofty does not read at all,
    // at least says how long it is.
    let tagged = lofty::read_from_path(path).ok().or_else(|| {
        lofty::probe::Probe::open(path).ok()?.guess_file_type().ok()?.read().ok()
    });
    if tagged.is_none() {
        song.duration = media::matroska_duration(path).unwrap_or(0);
    }
    if let Some(file) = tagged {
        song.duration = file.properties().duration().as_millis() as u64;
        if let Some(tag) = file.primary_tag().or_else(|| file.first_tag()) {
            if let Some(t) = tag.title().filter(|t| !t.trim().is_empty()) {
                song.title = t.to_string();
            }
            song.artist = tag.artist().map(|a| a.to_string()).unwrap_or_default();
            song.album = tag.album().map(|a| a.to_string()).unwrap_or_default();
            song.genre = tag.genre().map(|g| g.to_string()).unwrap_or_default();
            song.track = tag.track().unwrap_or(0);
            song.disc = tag.disk().unwrap_or(0);
            song.year = tag.year().unwrap_or(0);
        }
    }
    song
}

// Folders that hold programs and their data, never somebody's music. Skipping
// them is what keeps a scan of the whole user folder short: one anaconda3 is
// more folders than all the rest together.
const SKIP_DIRS: [&str; 11] = [
    "appdata", "node_modules", "target", "$recycle.bin", "windows", "program files", "program files (x86)", "programdata",
    "anaconda3", "miniconda3", "site-packages",
];

fn worth_entering(entry: &walkdir::DirEntry) -> bool {
    if !entry.file_type().is_dir() || entry.depth() == 0 {
        return true;
    }
    let name = entry.file_name().to_string_lossy().to_ascii_lowercase();
    !name.starts_with('.') && !SKIP_DIRS.contains(&name.as_str())
}

/// The source of a program: what sounds in there belongs to that. Not asked of
/// a folder somebody chose, nor of the Music folder.
fn is_source(entry: &walkdir::DirEntry, music: Option<&Path>) -> bool {
    entry.file_type().is_dir() && entry.depth() > 0 && Some(entry.path()) != music && entry.path().join(".git").exists()
}

/// Every song under `folder`. With no folder chosen it looks through the whole
/// user folder (Music, Downloads, Desktop, Documents and the rest), and leaves
/// out anything under half a minute, which there is a sound effect, not a song.
/// Tags already read, with the size and the time the file had then. The sync
/// engine scans on every round and the window on every return to it; without
/// this each of those read every file on the disk again. They are kept in a
/// file as well (tags.json), so a start does not read them all again either.
#[derive(Default)]
struct Tags {
    known: Arc<Mutex<HashMap<PathBuf, (u64, u64, Song)>>>,
    /// One scan at a time: the second one waits and finds the tags read.
    turn: tauri::async_runtime::Mutex<()>,
}

/// tags.json. Another version of MPTree may read tags better, so it starts over.
#[derive(serde::Deserialize, Serialize)]
struct KeptTags {
    by: String,
    songs: Vec<(u64, u64, Song)>,
}

fn tags_file(app: &tauri::AppHandle) -> Option<PathBuf> {
    app.path().app_cache_dir().ok().map(|d| d.join("tags.json"))
}

fn kept_tags(file: &Path) -> HashMap<PathBuf, (u64, u64, Song)> {
    std::fs::read(file)
        .ok()
        .and_then(|bytes| serde_json::from_slice::<KeptTags>(&bytes).ok())
        .filter(|kept| kept.by == env!("CARGO_PKG_VERSION"))
        .map(|kept| kept.songs.into_iter().map(|(size, changed, song)| (PathBuf::from(&song.uri), (size, changed, song))).collect())
        .unwrap_or_default()
}

/// The ones of the files that were there just now; what is gone falls out. One
/// that could not be read (another program had it) gets another try next time.
fn keep_tags(file: &Path, known: &HashMap<PathBuf, (u64, u64, Song)>, paths: &[(PathBuf, u64, u64)]) {
    let songs = paths.iter().filter_map(|(p, _, _)| known.get(p)).filter(|(_, _, song)| song.duration > 0).cloned().collect();
    if let Ok(json) = serde_json::to_vec(&KeptTags { by: env!("CARGO_PKG_VERSION").into(), songs }) {
        let _ = file.parent().map(std::fs::create_dir_all);
        let _ = std::fs::write(file, json);
    }
}

/// Size and time of change, and whether the file is on this disk at all.
/// A file that OneDrive (or any cloud folder) keeps online only has a name
/// here and nothing behind it: reading its tags would download it, and a
/// library of them would download in full on the first scan.
fn on_disk(path: &Path) -> Option<(u64, u64)> {
    let meta = std::fs::metadata(path).ok()?;
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        // OFFLINE, RECALL_ON_OPEN, RECALL_ON_DATA_ACCESS
        if meta.file_attributes() & (0x1000 | 0x0004_0000 | 0x0040_0000) != 0 {
            return None;
        }
    }
    let changed = meta.modified().ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map(|d| d.as_millis() as u64).unwrap_or(0);
    Some((meta.len(), changed))
}

#[tauri::command]
async fn scan(app: tauri::AppHandle, tags: tauri::State<'_, Tags>, folder: String) -> Result<Vec<Song>, String> {
    let _turn = tags.turn.lock().await;
    let known = tags.known.clone();
    let everywhere = folder.is_empty();
    let root = if everywhere {
        app.path().home_dir().map_err(|e| e.to_string())?
    } else {
        PathBuf::from(folder)
    };

    // Songs that arrived from the other devices on the account are part of the
    // library whichever folder was chosen.
    let incoming = sync::incoming_dir(&app).ok().filter(|d| d.is_dir());
    let music = app.path().audio_dir().ok();

    let progress = app.clone();
    let file = tags_file(&app);
    let songs = tauri::async_runtime::spawn_blocking(move || {
        if let Some(file) = file.as_ref().filter(|_| known.lock().unwrap().is_empty()) {
            *known.lock().unwrap() = kept_tags(file);
        }
        let fresh = AtomicBool::new(false);
        // First the names, which is quick; then the tags, which is the slow
        // part and the part the loading screen counts.
        let mut paths: Vec<PathBuf> = WalkDir::new(&root)
            .follow_links(false)
            .into_iter()
            .filter_entry(|e| worth_entering(e) && !(everywhere && is_source(e, music.as_deref())))
            .filter_map(|e| e.ok())
            .filter(|e| e.file_type().is_file() && is_audio(e.path()))
            .map(|e| e.into_path())
            .collect();
        if let Some(d) = incoming.as_ref().filter(|d| !d.starts_with(&root)) {
            paths.extend(
                WalkDir::new(d)
                    .into_iter()
                    .filter_map(|e| e.ok())
                    .filter(|e| e.file_type().is_file() && is_audio(e.path()))
                    .map(|e| e.into_path()),
            );
        }
        // Each file with what it is now; the ones that are online only fall out.
        let paths: Vec<(PathBuf, u64, u64)> = paths
            .into_iter()
            .filter_map(|p| on_disk(&p).map(|(size, changed)| (p, size, changed)))
            .collect();
        let total = paths.len();
        let done = AtomicUsize::new(0);
        let keep = |s: &Song| {
            if !everywhere || s.duration >= 30_000 {
                return true;
            }
            let path = Path::new(&s.uri);
            // A song from another device on the account always belongs here.
            if incoming.as_ref().is_some_and(|d| path.starts_with(d)) {
                return true;
            }
            // A length that could not be read is not a short one: a download
            // saved as .mp3 that is another format inside, say. A file that
            // size is a song, not a sound effect.
            s.duration == 0 && std::fs::metadata(path).map(|m| m.len() > 500 * 1024).unwrap_or(false)
        };
        let mut found: Vec<Song> = Vec::with_capacity(total);
        std::thread::scope(|scope| {
            let workers: Vec<_> = paths
                .chunks(total.div_ceil(4).max(1))
                .map(|part| {
                    let (done, progress, keep, known, fresh) = (&done, &progress, &keep, &known, &fresh);
                    scope.spawn(move || {
                        part.iter()
                            .map(|(p, size, changed)| {
                                let hit = known.lock().unwrap().get(p).filter(|(s, c, _)| s == size && c == changed).map(|(_, _, song)| song.clone());
                                let song = hit.unwrap_or_else(|| {
                                    let song = read_song(p);
                                    known.lock().unwrap().insert(p.clone(), (*size, *changed, song.clone()));
                                    fresh.store(true, Ordering::Relaxed);
                                    song
                                });
                                let n = done.fetch_add(1, Ordering::Relaxed) + 1;
                                if n % 20 == 0 || n == total {
                                    let _ = progress.emit("scan-progress", (n, total));
                                }
                                song
                            })
                            .filter(|s| keep(s))
                            .collect::<Vec<_>>()
                    })
                })
                .collect();
            for w in workers {
                found.extend(w.join().unwrap_or_default());
            }
        });
        if let Some(file) = file.as_ref().filter(|_| fresh.load(Ordering::Relaxed)) {
            keep_tags(file, &known.lock().unwrap(), &paths);
        }
        found
    })
    .await
    .map_err(|e| e.to_string())?;

    // The window may only load files from folders a song was found in.
    let scope = app.asset_protocol_scope();
    let mut seen = std::collections::HashSet::new();
    for song in &songs {
        if let Some(dir) = Path::new(&song.uri).parent() {
            if seen.insert(dir.to_path_buf()) {
                let _ = scope.allow_directory(dir, false);
            }
        }
    }
    Ok(songs)
}

/// The embedded cover as a data URL, or "" when the file has none.
#[tauri::command]
async fn album_art(path: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let Ok(file) = lofty::read_from_path(&path) else { return String::new() };
        let Some(tag) = file.primary_tag().or_else(|| file.first_tag()) else { return String::new() };
        let Some(pic) = tag.pictures().first() else { return String::new() };
        let mime = pic.mime_type().map(|m| m.as_str().to_string()).unwrap_or_else(|| "image/jpeg".into());
        format!("data:{};base64,{}", mime, base64::engine::general_purpose::STANDARD.encode(pic.data()))
    })
    .await
    .map_err(|e| e.to_string())
}

/// Lyrics from a file next to the song (song.lrc, then song.txt), as on Android.
#[tauri::command]
fn lyrics(path: String) -> String {
    let p = Path::new(&path);
    for ext in ["lrc", "txt"] {
        if let Ok(text) = std::fs::read_to_string(p.with_extension(ext)) {
            return text;
        }
    }
    String::new()
}

/// Moves the files to the Recycle Bin. Returns the ones that went.
#[tauri::command]
fn trash_files(paths: Vec<String>) -> Vec<String> {
    // A network drive or a stick has no Recycle Bin. MPTree only gets here
    // after saying the song goes for good, so there it does.
    paths
        .into_iter()
        .filter(|p| trash::delete(p).is_ok() || (Path::new(p).is_file() && std::fs::remove_file(p).is_ok()))
        .collect()
}

#[derive(Serialize)]
struct Cut {
    uri: String,
    title: String,
    duration: u64,
}

/// A piece of a song as a file of its own, in Music/MPTree, where the songs
/// from the other devices land too. MP3 and WAV only (see media.rs); anything
/// else answers UNSUPPORTED_FORMAT and the window keeps the cut as markers.
#[tauri::command]
async fn cut_track(app: tauri::AppHandle, path: String, start_ms: u64, end_ms: u64, name: String, artist: String) -> Result<Cut, String> {
    let dir = sync::incoming_dir(&app)?;
    let scope = app.asset_protocol_scope();
    tauri::async_runtime::spawn_blocking(move || {
        let src = PathBuf::from(&path);
        let ext = src.extension().and_then(|e| e.to_str()).unwrap_or("").to_ascii_lowercase();
        if ext != "mp3" && ext != "wav" {
            return Err(media::UNSUPPORTED.to_string());
        }
        // Songs are a few megabytes; a "song" that is not gets the markers.
        if std::fs::metadata(&src).map(|m| m.len()).unwrap_or(u64::MAX) > 400 * 1024 * 1024 {
            return Err(media::UNSUPPORTED.to_string());
        }
        let bytes = std::fs::read(&src).map_err(|e| format!("READ_FAILED: {e}"))?;
        let (out, duration) = if ext == "mp3" { media::cut_mp3(&bytes, start_ms, end_ms)? } else { media::cut_wav(&bytes, start_ms, end_ms)? };

        std::fs::create_dir_all(&dir).map_err(|e| format!("WRITE_FAILED: {e}"))?;
        let stem = sync::safe_name(name.trim());
        let stem = if stem.is_empty() { "Cut".to_string() } else { stem };
        let mut dest = dir.join(format!("{stem}.{ext}"));
        let mut n = 2;
        while dest.exists() {
            dest = dir.join(format!("{stem} ({n}).{ext}"));
            n += 1;
        }
        std::fs::write(&dest, out).map_err(|e| format!("WRITE_FAILED: {e}"))?;

        // The name it was given as its title, and the artist as the song is
        // shown with. Not being able to write them is not a reason to lose the cut.
        if ext == "mp3" {
            use lofty::config::WriteOptions;
            use lofty::tag::{Tag, TagExt, TagType};
            let mut tag = Tag::new(TagType::Id3v2);
            tag.set_title(name.trim().to_string());
            if !artist.trim().is_empty() {
                tag.set_artist(artist.trim().to_string());
            }
            let _ = tag.save_to_path(&dest, WriteOptions::default());
        }
        if let Some(parent) = dest.parent() {
            let _ = scope.allow_directory(parent, false);
        }
        Ok(Cut { uri: dest.to_string_lossy().to_string(), title: name.trim().to_string(), duration })
    })
    .await
    .map_err(|e| e.to_string())?
}

// ── What is remembered of the windows ──────────────────────────────────────

struct Windows {
    saved: Mutex<Saved>,
    /// The big one has a new place that is not in the file yet.
    moved: AtomicBool,
    /// Nobody can see the big one, and its page has been told.
    away: AtomicBool,
}

/// A window's place, in real pixels. With `max` it filled the screen, and the
/// rest is what it goes back to.
#[derive(Clone, Copy, PartialEq, serde::Deserialize, Serialize)]
struct Place {
    x: i32,
    y: i32,
    w: i32,
    h: i32,
    max: bool,
}

/// What is remembered between runs, in shortcut.json in the app's data folder:
/// a name from when it was about a button that floated on the screen.
#[derive(Clone, Copy, serde::Deserialize, Serialize)]
#[serde(default)]
struct Saved {
    /// The small player comes up when MPTree is minimised.
    small: bool,
    /// Where it was put, in real pixels.
    sleeve: Option<(i32, i32)>,
    /// Where the big window was left.
    window: Option<Place>,
}

impl Default for Saved {
    fn default() -> Self {
        Saved { small: true, sleeve: None, window: None }
    }
}

/// The Windows 11 taskbar.
const TASKBAR: f64 = 48.0;

// What Tauri has no call for: a window in the shape of what is drawn in it, the
// part of the screen the taskbar leaves free, and what is in front of a window.
#[cfg(windows)]
mod win {
    #[repr(C)]
    #[derive(Default)]
    pub struct Rect {
        pub left: i32,
        pub top: i32,
        pub right: i32,
        pub bottom: i32,
    }
    #[link(name = "gdi32")]
    extern "system" {
        pub fn CreateEllipticRgn(x1: i32, y1: i32, x2: i32, y2: i32) -> isize;
        pub fn CreateRectRgn(x1: i32, y1: i32, x2: i32, y2: i32) -> isize;
        pub fn CombineRgn(to: isize, a: isize, b: isize, how: i32) -> i32;
        pub fn DeleteObject(object: isize) -> i32;
    }
    #[link(name = "kernel32")]
    extern "system" {
        pub fn CreateMutexW(attrs: *const core::ffi::c_void, owned: i32, name: *const u16) -> isize;
        pub fn CreateEventW(attrs: *const core::ffi::c_void, manual: i32, set: i32, name: *const u16) -> isize;
        pub fn OpenEventW(access: u32, inherit: i32, name: *const u16) -> isize;
        pub fn SetEvent(event: isize) -> i32;
        pub fn WaitForSingleObject(handle: isize, ms: u32) -> u32;
        pub fn GetLastError() -> u32;
    }
    #[link(name = "comctl32")]
    extern "system" {
        pub fn SetWindowSubclass(hwnd: isize, proc: SubclassProc, id: usize, data: usize) -> i32;
        pub fn DefSubclassProc(hwnd: isize, msg: u32, wparam: usize, lparam: isize) -> isize;
    }
    pub type SubclassProc = unsafe extern "system" fn(isize, u32, usize, isize, usize, usize) -> isize;
    pub const WM_NCPAINT: u32 = 0x0085;
    pub const WM_NCACTIVATE: u32 = 0x0086;
    /// Two messages Windows keeps to itself, for drawing a title bar and frame.
    pub const WM_NCUAHDRAWCAPTION: u32 = 0x00AE;
    pub const WM_NCUAHDRAWFRAME: u32 = 0x00AF;
    #[link(name = "user32")]
    extern "system" {
        pub fn AllowSetForegroundWindow(process: u32) -> i32;
        pub fn SetWindowPos(hwnd: isize, after: isize, x: i32, y: i32, w: i32, h: i32, flags: u32) -> i32;
        pub fn SetWindowRgn(hwnd: isize, rgn: isize, redraw: i32) -> i32;
        pub fn SystemParametersInfoW(action: u32, param: u32, data: *mut core::ffi::c_void, ini: u32) -> i32;
    }
    #[link(name = "user32")]
    extern "system" {
        pub fn EnumWindows(each: unsafe extern "system" fn(isize, isize) -> i32, data: isize) -> i32;
        pub fn IsWindowVisible(hwnd: isize) -> i32;
        pub fn IsIconic(hwnd: isize) -> i32;
        pub fn GetForegroundWindow() -> isize;
        pub fn GetWindowLongW(hwnd: isize, index: i32) -> i32;
        pub fn GetLayeredWindowAttributes(hwnd: isize, key: *mut u32, alpha: *mut u8, how: *mut u32) -> i32;
        pub fn GetWindowRgnBox(hwnd: isize, rect: *mut Rect) -> i32;
    }
    #[link(name = "dwmapi")]
    extern "system" {
        pub fn DwmGetWindowAttribute(hwnd: isize, what: u32, out: *mut core::ffi::c_void, size: u32) -> i32;
    }
    pub const SPI_GETWORKAREA: u32 = 0x0030;
    pub const SWP_NOZORDER: u32 = 0x0004;
    pub const SWP_NOACTIVATE: u32 = 0x0010;
}

/// A window without decorations still has a title bar as far as Windows is
/// concerned, and one cut to a shape gets it drawn the old way: straight onto
/// the window, in white, whenever a press makes it the active one. This keeps
/// Windows from drawing any of it.
#[cfg(windows)]
unsafe extern "system" fn no_frame(hwnd: isize, msg: u32, wparam: usize, lparam: isize, _id: usize, _data: usize) -> isize {
    match msg {
        win::WM_NCPAINT | win::WM_NCUAHDRAWCAPTION | win::WM_NCUAHDRAWFRAME => 0,
        // -1: note the change, draw nothing.
        win::WM_NCACTIVATE => win::DefSubclassProc(hwnd, msg, wparam, -1),
        _ => win::DefSubclassProc(hwnd, msg, wparam, lparam),
    }
}

#[cfg(windows)]
fn no_frame_drawing(window: &tauri::WebviewWindow) {
    if let Ok(hwnd) = window.hwnd() {
        unsafe { win::SetWindowSubclass(hwnd.0 as isize, no_frame, 1, 0) };
    }
}
#[cfg(not(windows))]
fn no_frame_drawing(_window: &tauri::WebviewWindow) {}

/// The screen without the taskbar, in logical pixels: (x, y, width, height).
/// A taskbar set to hide itself takes no room in Windows' own answer and then
/// slides up over whatever is there, so its height is taken off here anyway.
fn work_area(main: &tauri::WebviewWindow) -> (f64, f64, f64, f64) {
    let scale = main.scale_factor().unwrap_or(1.0);
    let screen = main
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| main.primary_monitor().ok().flatten())
        .map(|m| (m.size().width as f64 / scale, m.size().height as f64 / scale))
        .unwrap_or((1280.0, 720.0));
    #[cfg(windows)]
    {
        let mut r = win::Rect::default();
        let ok = unsafe { win::SystemParametersInfoW(win::SPI_GETWORKAREA, 0, &mut r as *mut _ as *mut _, 0) };
        if ok != 0 {
            let (x, y) = (r.left as f64 / scale, r.top as f64 / scale);
            let (w, mut h) = ((r.right - r.left) as f64 / scale, (r.bottom - r.top) as f64 / scale);
            if h >= screen.1 - 1.0 {
                h -= TASKBAR;
            }
            return (x, y, w, h);
        }
    }
    (0.0, 0.0, screen.0, screen.1 - TASKBAR)
}

fn saved_file(app: &tauri::AppHandle) -> Option<PathBuf> {
    let dir = app.path().app_data_dir().ok()?;
    std::fs::create_dir_all(&dir).ok()?;
    Some(dir.join("shortcut.json"))
}

fn save(app: &tauri::AppHandle) {
    let saved = *app.state::<Windows>().saved.lock().unwrap();
    if let (Some(file), Ok(json)) = (saved_file(app), serde_json::to_string(&saved)) {
        let _ = std::fs::write(file, json);
    }
}

// ── Where the big window is ────────────────────────────────────────────────
// It comes back as it was left: the same place and size, filling the screen or
// not. The first time it has the size in tauri.conf.json, or less on a screen
// that is too small for that.

/// The screen that most of this is on. None when no part of it is on any.
fn screen_of(main: &tauri::WebviewWindow, x: i32, y: i32, w: i32, h: i32) -> Option<tauri::Monitor> {
    let shared = |m: &tauri::Monitor| {
        let (p, s) = (m.position(), m.size());
        let wide = (x + w).min(p.x + s.width as i32) - x.max(p.x);
        let high = (y + h).min(p.y + s.height as i32) - y.max(p.y);
        wide.max(0) as i64 * high.max(0) as i64
    };
    main.available_monitors().ok()?.into_iter().filter(|m| shared(m) > 0).max_by_key(|m| shared(m))
}

/// The place, wholly on the screen it is mostly on.
fn fit_on_screen(main: &tauri::WebviewWindow, p: Place) -> Option<Place> {
    let screen = screen_of(main, p.x, p.y, p.w, p.h)?;
    let area = screen.work_area();
    // The strip at the sides and the bottom that the window is made larger by is
    // part of its size and not to be seen: that may be off the screen.
    let edge = (8.0 * screen.scale_factor()).ceil() as i32;
    let (left, top) = (area.position.x - edge, area.position.y);
    let (wide, high) = (area.size.width as i32 + 2 * edge, area.size.height as i32 + edge);
    let (w, h) = (p.w.min(wide), p.h.min(high));
    Some(Place { x: p.x.clamp(left, left + wide - w), y: p.y.clamp(top, top + high - h), w, h, max: p.max })
}

fn place_now(main: &tauri::WebviewWindow) -> Option<Place> {
    let (at, size) = (main.outer_position().ok()?, main.outer_size().ok()?);
    Some(Place { x: at.x, y: at.y, w: size.width as i32, h: size.height as i32, max: false })
}

/// Not with set_size: that takes the size of the page, and reckons with a title
/// bar as long as the window has not been shown.
#[cfg(windows)]
fn put(main: &tauri::WebviewWindow, p: Place) {
    let Ok(hwnd) = main.hwnd() else { return };
    // Twice: coming on a screen with another scale changes the size as well.
    for _ in 0..2 {
        unsafe { win::SetWindowPos(hwnd.0 as isize, 0, p.x, p.y, p.w, p.h, win::SWP_NOZORDER | win::SWP_NOACTIVATE) };
    }
}
#[cfg(not(windows))]
fn put(main: &tauri::WebviewWindow, p: Place) {
    let _ = main.set_position(tauri::PhysicalPosition::new(p.x, p.y));
    let _ = main.set_size(tauri::PhysicalSize::new(p.w as u32, p.h as u32));
}

/// The window is made hidden (tauri.conf.json) and shown here, in its place.
fn bring_back(main: &tauri::WebviewWindow, left: Option<Place>) {
    let first = || place_now(main).and_then(|p| fit_on_screen(main, p));
    if let Some(p) = left.and_then(|p| fit_on_screen(main, p)).or_else(first) {
        put(main, p);
        if p.max {
            let _ = main.maximize();
        }
    }
    let _ = main.show();
    let _ = main.set_focus();
}

fn keep_place(app: &tauri::AppHandle) {
    let Some(main) = app.get_webview_window("main") else { return };
    let state = app.state::<Windows>();
    if main.is_minimized().unwrap_or(true) || !main.is_visible().unwrap_or(false) {
        return;
    }
    let max = main.is_maximized().unwrap_or(false);
    let Some(now) = place_now(&main) else { return };
    let mut saved = state.saved.lock().unwrap();
    let next = if max { Place { max, ..saved.window.unwrap_or(now) } } else { now };
    if saved.window != Some(next) {
        saved.window = Some(next);
        state.moved.store(true, Ordering::Relaxed);
    }
}

/// Written when the window is left or closed, not at every step of a drag.
fn save_place(app: &tauri::AppHandle) {
    if app.state::<Windows>().moved.swap(false, Ordering::Relaxed) {
        save(app);
    }
}

// ── Whether anybody can see it ─────────────────────────────────────────────
// The WebView draws a window that is minimised, or wholly behind others, as if
// it were in sight, and music mostly plays behind something else. So the page is
// told when nobody can see it, and lets the record rest (src/desktop/away.ts).

/// Minimised, on another desktop, or with nothing left of it between the windows
/// in front.
#[cfg(windows)]
fn out_of_sight(hwnd: isize) -> bool {
    struct Look {
        me: isize,
        left: isize,
        gone: bool,
    }
    fn cloaked(hwnd: isize) -> bool {
        let mut how = 0u32;
        // 14: DWMWA_CLOAKED.
        unsafe { win::DwmGetWindowAttribute(hwnd, 14, &mut how as *mut _ as *mut _, 4) == 0 && how != 0 }
    }
    fn region(hwnd: isize) -> Option<isize> {
        let mut r = win::Rect::default();
        // 9: DWMWA_EXTENDED_FRAME_BOUNDS, the window as it is seen.
        let ok = unsafe { win::DwmGetWindowAttribute(hwnd, 9, &mut r as *mut _ as *mut _, 16) } == 0;
        ok.then(|| unsafe { win::CreateRectRgn(r.left, r.top, r.right, r.bottom) })
    }
    /// An app's window hides what is behind it. A layer over the screen, such as
    /// a floating button, may be there to be looked through, and Windows does not
    /// say so: only its styles tell the two apart. In doubt it hides nothing, for
    /// a record that stands still in sight is worse than one that turns unseen.
    fn hides(hwnd: isize) -> bool {
        // Clicks go through it, it is a tool, or it never takes the focus.
        const FLOATS: i32 = 0x20 | 0x80 | 0x0800_0000;
        const CAPTION: i32 = 0x00C0_0000;
        const LAYERED: i32 = 0x0008_0000;
        const NO_PICTURE: i32 = 0x0020_0000;
        unsafe {
            let (style, more) = (win::GetWindowLongW(hwnd, -16), win::GetWindowLongW(hwnd, -20));
            let (mut key, mut alpha, mut how) = (0u32, 0u8, 0u32);
            win::IsWindowVisible(hwnd) != 0
                && win::IsIconic(hwnd) == 0
                && more & FLOATS == 0
                && (style & CAPTION == CAPTION || more & (LAYERED | NO_PICTURE) == 0)
                // 2: it goes by alpha alone, and that is full.
                && (more & LAYERED == 0
                    || win::GetLayeredWindowAttributes(hwnd, &mut key, &mut alpha, &mut how) != 0
                        && how == 2
                        && alpha == 255)
                // 0: no shape of its own.
                && win::GetWindowRgnBox(hwnd, &mut win::Rect::default()) == 0
                && !cloaked(hwnd)
        }
    }
    /// From the one in front to the back, until it is MPTree's own turn.
    unsafe extern "system" fn each(hwnd: isize, look: isize) -> i32 {
        let look = &mut *(look as *mut Look);
        if hwnd == look.me {
            return 0;
        }
        if let Some(over) = hides(hwnd).then(|| region(hwnd)).flatten() {
            // 4: what is left without it. 1: nothing.
            look.gone = win::CombineRgn(look.left, look.left, over, 4) == 1;
            win::DeleteObject(over);
        }
        i32::from(!look.gone)
    }
    if unsafe { win::IsIconic(hwnd) } != 0 || cloaked(hwnd) {
        return true;
    }
    // The one in use is in sight, whatever floats above it.
    if unsafe { win::GetForegroundWindow() } == hwnd {
        return false;
    }
    let Some(left) = region(hwnd) else { return false };
    let mut look = Look { me: hwnd, left, gone: false };
    unsafe {
        win::EnumWindows(each, &mut look as *mut Look as isize);
        win::DeleteObject(left);
    }
    look.gone
}

#[cfg(windows)]
fn tell_sight(app: &tauri::AppHandle, hwnd: isize) {
    let away = out_of_sight(hwnd);
    if app.state::<Windows>().away.swap(away, Ordering::Relaxed) != away {
        let _ = app.emit_to("main", "away", away);
    }
}

/// At once when the window itself changes; and every now and then, because it
/// hears nothing when another window comes in front of it.
fn look_at_sight(main: &tauri::WebviewWindow) {
    #[cfg(windows)]
    if let Ok(hwnd) = main.hwnd() {
        tell_sight(main.app_handle(), hwnd.0 as isize);
    }
    #[cfg(not(windows))]
    let _ = main;
}

fn watch_sight(main: &tauri::WebviewWindow) {
    #[cfg(windows)]
    if let Ok(hwnd) = main.hwnd() {
        let (app, hwnd) = (main.app_handle().clone(), hwnd.0 as isize);
        std::thread::spawn(move || loop {
            std::thread::sleep(Duration::from_millis(400));
            tell_sight(&app, hwnd);
        });
    }
    #[cfg(not(windows))]
    let _ = main;
}

/// For a page that was not there yet when it was told.
#[tauri::command]
fn is_away(app: tauri::AppHandle) -> bool {
    app.state::<Windows>().away.load(Ordering::Relaxed)
}

fn on_main_event(app: &tauri::AppHandle, event: &WindowEvent) {
    match event {
        WindowEvent::Resized(_) => {
            let Some(main) = app.get_webview_window("main") else { return };
            look_at_sight(&main);
            keep_place(app);
            // Minimised or back again, by whichever way: its own button, the
            // taskbar, the keyboard, all windows at once.
            let gone = main.is_minimized().unwrap_or(false);
            if app.state::<Sleeve>().instead.swap(gone, Ordering::Relaxed) != gone {
                if gone {
                    want_sleeve(app);
                } else {
                    put_sleeve_away(app);
                }
            }
        }
        WindowEvent::Moved(_) => keep_place(app),
        WindowEvent::CloseRequested { .. } => save_place(app),
        WindowEvent::Focused(true) => {
            let Some(main) = app.get_webview_window("main") else { return };
            look_at_sight(&main);
            if !main.is_minimized().unwrap_or(false) {
                put_sleeve_away(app);
            }
        }
        WindowEvent::Focused(false) => save_place(app),
        // The small player is a window too, and would keep the app alive by itself.
        WindowEvent::Destroyed => app.exit(0),
        _ => {}
    }
}

// ── The small player ───────────────────────────────────────────────────────
// MPTree as a record sleeve that floats above other windows, with the name of
// the song on it and the record half out of it while it plays. It is there
// instead of the big window: when that is minimised, unless Settings says not
// to, and from the button at its bottom right. The big one keeps playing and
// says what is on (sleeve_now); what is pressed on the sleeve goes back to it as
// an event (src/desktop/small.ts, public/sleeve.html).

#[derive(Default)]
struct Sleeve {
    up: AtomicBool,
    /// The big window is minimised.
    instead: AtomicBool,
    /// The record is out of it, so the window is cut wider.
    out: AtomicBool,
    now: Mutex<String>,
}

const SLEEVE: f64 = 228.0;
const SLEEVE_RECORD: f64 = 212.0;
/// How far the record comes out, playing and paused.
const SLEEVE_OUT: f64 = 140.0;
const SLEEVE_IN: f64 = 16.0;

/// Cuts the window to the sleeve and the part of the record that is out, so
/// what is beside it catches its own clicks.
#[cfg(windows)]
fn shape_sleeve(window: &tauri::WebviewWindow, out: bool) {
    let (Ok(hwnd), Ok(scale)) = (window.hwnd(), window.scale_factor()) else { return };
    let px = |v: f64| (v * scale).round() as i32;
    let left = SLEEVE - SLEEVE_RECORD + if out { SLEEVE_OUT } else { SLEEVE_IN };
    let top = (SLEEVE - SLEEVE_RECORD) / 2.0;
    unsafe {
        let all = win::CreateRectRgn(0, 0, px(SLEEVE), px(SLEEVE));
        let record = win::CreateEllipticRgn(px(left) - 1, px(top) - 1, px(left + SLEEVE_RECORD) + 2, px(top + SLEEVE_RECORD) + 2);
        win::CombineRgn(all, all, record, 2);
        win::DeleteObject(record);
        // The region is the window's from here on.
        win::SetWindowRgn(hwnd.0 as isize, all, 1);
    }
}
#[cfg(not(windows))]
fn shape_sleeve(_window: &tauri::WebviewWindow, _out: bool) {}

/// The nearest place to (x, y) where the sleeve is wholly on a screen: the one
/// it is mostly on already, or none when no part of it is on any.
fn sleeve_on_screen(main: &tauri::WebviewWindow, x: i32, y: i32, w: i32, h: i32) -> Option<(i32, i32)> {
    let m = screen_of(main, x, y, w, h)?;
    let (p, s) = (m.position(), m.size());
    Some((x.clamp(p.x, (p.x + s.width as i32 - w).max(p.x)), y.clamp(p.y, (p.y + s.height as i32 - h).max(p.y))))
}

/// Where it is the first time: in the corner by the clock.
fn sleeve_corner(main: &tauri::WebviewWindow) -> LogicalPosition<f64> {
    let (wx, wy, ww, wh) = work_area(main);
    LogicalPosition::new(wx + ww - SLEEVE - SLEEVE_OUT - 24.0, wy + wh - SLEEVE - 24.0)
}

/// The big window is asked to bring it up: only that one knows what to put on
/// it, and with no songs there is nothing to put on it.
fn want_sleeve(app: &tauri::AppHandle) {
    if app.state::<Windows>().saved.lock().unwrap().small && !app.state::<Sleeve>().up.load(Ordering::Relaxed) {
        let _ = app.emit_to("main", "sleeve", "wanted");
    }
}

/// Brings it up. With `minimise` the big window goes away for it; without, that
/// was minimised already, and when it is back in the meantime this comes too
/// late. Answers whether it is there.
#[tauri::command]
fn sleeve_show(app: tauri::AppHandle, minimise: bool) -> bool {
    let (Some(main), Some(sleeve)) = (app.get_webview_window("main"), app.get_webview_window("sleeve")) else { return false };
    if !minimise && !main.is_minimized().unwrap_or(false) {
        return false;
    }
    let scale = sleeve.scale_factor().unwrap_or(1.0);
    let (w, h) = (((SLEEVE + SLEEVE_OUT) * scale) as i32, (SLEEVE * scale) as i32);
    let kept = app.state::<Windows>().saved.lock().unwrap().sleeve;
    match kept.and_then(|(x, y)| sleeve_on_screen(&main, x, y, w, h)) {
        Some((x, y)) => {
            let _ = sleeve.set_position(tauri::PhysicalPosition::new(x, y));
        }
        None => {
            let _ = sleeve.set_position(sleeve_corner(&main));
        }
    }
    shape_sleeve(&sleeve, app.state::<Sleeve>().out.load(Ordering::Relaxed));
    app.state::<Sleeve>().up.store(true, Ordering::Relaxed);
    let _ = sleeve.eval("window.setSeen&&setSeen(true)");
    let _ = sleeve.show();
    if minimise {
        let _ = main.minimize();
    }
    true
}

fn put_sleeve_away(app: &tauri::AppHandle) {
    if !app.state::<Sleeve>().up.swap(false, Ordering::Relaxed) {
        return;
    }
    if let Some(sleeve) = app.get_webview_window("sleeve") {
        let _ = sleeve.hide();
        // A hidden window is drawn as if it were there: its record rests.
        let _ = sleeve.eval("window.setSeen&&setSeen(false)");
    }
    let _ = app.emit_to("main", "sleeve", "gone");
}

/// Away again: with the big window back in its place, or without.
#[tauri::command]
fn sleeve_hide(app: tauri::AppHandle, back: bool) {
    if let Some(main) = app.get_webview_window("main").filter(|_| back) {
        let _ = main.unminimize();
        let _ = main.show();
        let _ = main.set_focus();
    }
    put_sleeve_away(&app);
}

/// Whether it comes up when MPTree is minimised. With a value that is set and
/// kept; either way the answer is how it is now.
#[tauri::command]
fn sleeve_auto(app: tauri::AppHandle, on: Option<bool>) -> bool {
    if let Some(on) = on {
        app.state::<Windows>().saved.lock().unwrap().small = on;
        save(&app);
    }
    let now = app.state::<Windows>().saved.lock().unwrap().small;
    now
}

/// What is playing, from the big window. Without it is the sleeve's own page
/// that asks, once it is there: whether it is up already, and what was said last.
#[tauri::command]
fn sleeve_now(app: tauri::AppHandle, now: Option<String>) -> (bool, String) {
    let state = app.state::<Sleeve>();
    let up = state.up.load(Ordering::Relaxed);
    let mut kept = state.now.lock().unwrap();
    let Some(next) = now else { return (up, kept.clone()) };
    if let Some(sleeve) = app.get_webview_window("sleeve") {
        // It is JSON, made by the big window, which is a value in JavaScript too.
        let _ = sleeve.eval(&format!("window.setNow&&setNow({next})"));
    }
    *kept = next;
    (up, String::new())
}

#[tauri::command]
fn sleeve_do(app: tauri::AppHandle, what: String) {
    let _ = app.emit_to("main", "sleeve", what);
}

#[tauri::command]
fn sleeve_shape(app: tauri::AppHandle, out: bool) {
    app.state::<Sleeve>().out.store(out, Ordering::Relaxed);
    if let Some(sleeve) = app.get_webview_window("sleeve") {
        shape_sleeve(&sleeve, out);
    }
}

/// The sleeve being dragged: its top left corner, in screen coordinates.
#[tauri::command]
fn sleeve_move(app: tauri::AppHandle, phase: String, x: f64, y: f64) {
    let (Some(main), Some(sleeve)) = (app.get_webview_window("main"), app.get_webview_window("sleeve")) else { return };
    let _ = sleeve.set_position(LogicalPosition::new(x, y));
    if phase != "end" {
        return;
    }
    let (Ok(p), Ok(s)) = (sleeve.outer_position(), sleeve.outer_size()) else { return };
    let place = sleeve_on_screen(&main, p.x, p.y, s.width as i32, s.height as i32)
        .unwrap_or_else(|| sleeve_corner(&main).to_physical::<i32>(sleeve.scale_factor().unwrap_or(1.0)).into());
    if place != (p.x, p.y) {
        let _ = sleeve.set_position(tauri::PhysicalPosition::new(place.0, place.1));
    }
    app.state::<Windows>().saved.lock().unwrap().sleeve = Some(place);
    save(&app);
}

fn make_sleeve(app: &tauri::App) -> tauri::Result<()> {
    let sleeve = WebviewWindowBuilder::new(app, "sleeve", WebviewUrl::App("sleeve.html".into()))
        .title("MPTree")
        .inner_size(SLEEVE + SLEEVE_OUT, SLEEVE)
        .decorations(false)
        .transparent(true)
        // Said out loud as well: while it repaints for a press, WebView2
        // filled what is see-through with its own white.
        .background_color(tauri::window::Color(0, 0, 0, 0))
        .shadow(false)
        .resizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .focused(false)
        // A press must not make it the active window: that takes the focus
        // from what is being worked in, and has Windows repaint the frame it
        // does not have.
        .focusable(false)
        .visible(false)
        .build()?;
    no_frame_drawing(&sleeve);
    shape_sleeve(&sleeve, false);
    // The shape is cut in real pixels, so a screen with another scale needs it
    // cut again.
    let shaped = sleeve.clone();
    sleeve.on_window_event(move |event| {
        if let WindowEvent::ScaleFactorChanged { .. } = event {
            shape_sleeve(&shaped, shaped.state::<Sleeve>().out.load(Ordering::Relaxed));
        }
    });
    Ok(())
}

// ── Backup ─────────────────────────────────────────────────────────────────
// A backup is a folder in Downloads: one JSON file, and the songs next to it
// in "music" when they were asked for. The same shape the phone writes, so a
// backup made on one can be restored on the other.

fn backup_dir(app: &tauri::AppHandle, folder: &str) -> Result<PathBuf, String> {
    Ok(app.path().download_dir().map_err(|e| e.to_string())?.join(sync::safe_name(folder)))
}

/// A full disk is told apart from every other failure: the window stops the
/// backup for it, where it only counts a file it could not read.
fn backup_error(e: std::io::Error) -> String {
    match e.raw_os_error() {
        Some(39) | Some(112) => format!("ENOSPC: {e}"),
        _ => e.to_string(),
    }
}

/// Writes one text file into the backup folder and answers where it is.
#[tauri::command]
fn backup_write(app: tauri::AppHandle, folder: String, name: String, text: String) -> Result<String, String> {
    let dir = backup_dir(&app, &folder)?;
    std::fs::create_dir_all(&dir).map_err(backup_error)?;
    let file = dir.join(sync::safe_name(&name));
    std::fs::write(&file, text).map_err(backup_error)?;
    Ok(file.to_string_lossy().into_owned())
}

/// Copies one song into the backup's music folder.
#[tauri::command]
async fn backup_copy(app: tauri::AppHandle, folder: String, from: String) -> Result<(), String> {
    let dir = backup_dir(&app, &folder)?.join("music");
    std::fs::create_dir_all(&dir).map_err(backup_error)?;
    let from = PathBuf::from(from);
    let name = from.file_name().ok_or("no file name")?;
    std::fs::copy(&from, dir.join(name)).map_err(backup_error)?;
    Ok(())
}

/// Shows the backup folder in Explorer.
#[tauri::command]
fn backup_reveal(app: tauri::AppHandle, folder: String) -> Result<(), String> {
    open::that(backup_dir(&app, &folder)?).map_err(|e| e.to_string())
}

// ── One MPTree at a time ───────────────────────────────────────────────────
// A second start must not open a second MPTree: the two would play over each
// other, and both speak for this computer on the account. The first one holds
// a named mutex; a later one finds it taken, raises a named event and leaves,
// and the first one, waiting on that event, comes to the front.
//
// The names carry the app's identifier. A test build has an identifier of its
// own (tauri.test.conf.json), so it runs next to the real MPTree, with its own
// library, settings and sign-in.

static ID: OnceLock<String> = OnceLock::new();

pub(crate) fn app_id() -> &'static str {
    ID.get().map_or("net.mp-tree.desktop", String::as_str)
}

#[cfg(windows)]
fn local_name(what: &str) -> Vec<u16> {
    let id = app_id();
    format!("Local\\{id}.{what}").encode_utf16().chain(std::iter::once(0)).collect()
}

/// False when another MPTree was running already: it has been told to show
/// itself, and this one should end.
fn first_instance() -> bool {
    #[cfg(windows)]
    unsafe {
        let mutex = win::CreateMutexW(std::ptr::null(), 0, local_name("one").as_ptr());
        // 183: ERROR_ALREADY_EXISTS. The handle is kept for as long as MPTree
        // runs, which is what makes the name taken.
        if mutex != 0 && win::GetLastError() == 183 {
            let event = win::OpenEventW(0x0002, 0, local_name("show").as_ptr());
            if event != 0 {
                // Windows only lets the program in front hand the front on.
                win::AllowSetForegroundWindow(u32::MAX);
                win::SetEvent(event);
            }
            return false;
        }
    }
    true
}

/// Waits to be asked to show itself, for as long as MPTree runs.
fn answer_second_starts(app: tauri::AppHandle) {
    #[cfg(windows)]
    std::thread::spawn(move || unsafe {
        let event = win::CreateEventW(std::ptr::null(), 0, 0, local_name("show").as_ptr());
        if event == 0 {
            return;
        }
        loop {
            if win::WaitForSingleObject(event, u32::MAX) != 0 {
                return;
            }
            if let Some(main) = app.get_webview_window("main") {
                let _ = main.unminimize();
                let _ = main.show();
                let _ = main.set_focus();
            }
        }
    });
    #[cfg(not(windows))]
    let _ = app;
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut context: tauri::Context<tauri::Wry> = tauri::generate_context!();
    // A test build can be started under another name, with a library, settings
    // and sign-in of its own. So it can be checked and leaves alone what is in
    // the test version of somebody who uses that.
    let test = |id: &String| id.ends_with(".test");
    if let Some(id) = std::env::var("MPTREE_TEST_ID").ok().filter(|id| test(id) && test(&context.config().identifier)) {
        context.config_mut().identifier = id;
    }
    let _ = ID.set(context.config().identifier.clone());
    if !first_instance() {
        return;
    }
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(account::Access::default())
        .manage(Tags::default())
        .setup(|app| {
            let saved: Saved = saved_file(app.handle())
                .and_then(|f| std::fs::read_to_string(f).ok())
                .and_then(|t| serde_json::from_str(&t).ok())
                .unwrap_or_default();
            app.manage(Windows { saved: Mutex::new(saved), moved: AtomicBool::new(false), away: AtomicBool::new(false) });
            app.manage(Sleeve::default());
            make_sleeve(app)?;

            if let Some(main) = app.get_webview_window("main") {
                let handle = app.handle().clone();
                main.on_window_event(move |event| on_main_event(&handle, event));
                bring_back(&main, saved.window);
                watch_sight(&main);
            }
            answer_second_starts(app.handle().clone());
            sync::clear_parts(app.handle());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            scan, album_art, lyrics, trash_files, cut_track,
            backup_write, backup_copy, backup_reveal,
            is_away, sleeve_show, sleeve_hide, sleeve_auto, sleeve_now, sleeve_do, sleeve_shape, sleeve_move,
            account::google_sign_in, account::google_cancel_sign_in, account::google_token, account::google_clear_token,
            account::google_sign_out, account::google_available,
            sync::sync_device_id, sync::host_name, sync::sync_free_space, sync::sync_fingerprints,
            sync::sync_read_chunk, sync::sync_begin_file, sync::sync_append_chunk, sync::sync_finish_file,
            sync::sync_abort_file, sync::sync_drive_upload, sync::sync_drive_download, sync::open_external,
            sync::sync_path_states, sync::sync_url_download,
            backup::backup_clouds, backup::backup_get_app, backup::backup_room, backup::backup_pack,
            backup::backup_stop_pack, backup::backup_send, backup::backup_pick, backup::backup_unpack,
        ])
        .run(context)
        .expect("MPTree could not start");
}
