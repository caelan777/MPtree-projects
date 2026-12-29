// Backup on Windows: the phone's zip, made in Downloads and moved into an
// MPTree folder in the folder a cloud's program keeps on this computer
// (OneDrive, Google Drive for desktop, Dropbox), and read back from wherever
// it is picked. Stands where BackupPlugin.java stands on Android and answers
// the same way (src/desktop/BackupDesktop.ts), so a backup made on the phone
// restores here and the other way round.
//
// The zip is written here without a crate: stored entries (songs are packed
// already), with zip64 once a backup passes 4 GB. Reading takes stored and
// deflated entries, which is what the phone's java.util.zip writes.
//
// Errors go to the window as "CODE: what happened", as in sync.rs; FULL
// carries "need <bytes> free <bytes>".

use std::collections::HashSet;
use std::fs::{self, File};
use std::io::{self, BufReader, BufWriter, Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

use serde::Serialize;
use tauri::{Emitter, Manager};
use tauri_plugin_dialog::DialogExt;

use crate::sync::safe_name;

/// Stop was pressed while a backup was being packed.
static STOP: AtomicBool = AtomicBool::new(false);

#[derive(Serialize, Clone)]
struct Progress {
    phase: &'static str,
    done: u64,
    total: u64,
}

fn progress(app: &tauri::AppHandle, phase: &'static str, done: u64, total: u64) {
    let _ = app.emit("backup-progress", Progress { phase, done, total });
}

fn is_full(e: &io::Error) -> bool {
    // 112 is ERROR_DISK_FULL, 39 ERROR_HANDLE_DISK_FULL.
    matches!(e.raw_os_error(), Some(112) | Some(39))
}

// ── Where the clouds are ───────────────────────────────────────────────────

fn env_dir(name: &str) -> Option<PathBuf> {
    std::env::var_os(name).map(PathBuf::from).filter(|p| p.is_dir())
}

/// Dropbox writes where it keeps its folder to info.json.
fn dropbox_dir() -> Option<PathBuf> {
    for base in ["LOCALAPPDATA", "APPDATA"] {
        let Some(dir) = env_dir(base) else { continue };
        let Ok(text) = fs::read_to_string(dir.join("Dropbox").join("info.json")) else { continue };
        let Ok(v) = serde_json::from_str::<serde_json::Value>(&text) else { continue };
        for kind in ["personal", "business"] {
            if let Some(p) = v.get(kind).and_then(|k| k.get("path")).and_then(|p| p.as_str()) {
                let p = PathBuf::from(p);
                if p.is_dir() {
                    return Some(p);
                }
            }
        }
    }
    None
}

/// Google Drive for desktop: a drive of its own (G: unless it was moved) with
/// "My Drive" in it, named in Windows' language; or, mirrored, a folder in the
/// user's own.
fn drive_dir(home: Option<&Path>) -> Option<PathBuf> {
    const NAMES: [&str; 5] = ["My Drive", "Mijn Drive", "Mi unidad", "Мой диск", "Google Drive"];
    if let Some(h) = home {
        for name in NAMES {
            let p = h.join(name);
            if p.is_dir() {
                return Some(p);
            }
        }
    }
    // G: first, where it goes by itself; then the other letters.
    let letters = std::iter::once(b'G').chain((b'D'..=b'Z').filter(|l| *l != b'G'));
    for letter in letters {
        for name in &NAMES[..4] {
            let p = PathBuf::from(format!("{}:\\{name}", letter as char));
            if p.is_dir() {
                return Some(p);
            }
        }
    }
    None
}

/// The folder a cloud's program keeps on this computer, if it is here.
fn cloud_dir(which: &str) -> Option<PathBuf> {
    let home = env_dir("USERPROFILE");
    match which {
        "onedrive" => env_dir("OneDrive")
            .or_else(|| env_dir("OneDriveConsumer"))
            .or_else(|| home.as_ref().map(|h| h.join("OneDrive")).filter(|p| p.is_dir())),
        "dropbox" => dropbox_dir().or_else(|| home.as_ref().map(|h| h.join("Dropbox")).filter(|p| p.is_dir())),
        "drive" => drive_dir(home.as_deref()),
        _ => None,
    }
}

/// Which of the three clouds have their folder on this computer.
#[tauri::command]
pub async fn backup_clouds() -> serde_json::Value {
    let found = tauri::async_runtime::spawn_blocking(|| {
        ["drive", "onedrive", "dropbox"].map(|c| cloud_dir(c).is_some())
    })
    .await
    .unwrap_or([false; 3]);
    serde_json::json!({ "drive": found[0], "onedrive": found[1], "dropbox": found[2] })
}

/// The program's own download page, for a cloud that is not on this computer.
fn open_get_page(which: &str) -> Result<(), String> {
    let url = match which {
        "drive" => "https://www.google.com/drive/download/",
        "onedrive" => "https://www.microsoft.com/microsoft-365/onedrive/download",
        "dropbox" => "https://www.dropbox.com/install",
        _ => return Err("bad arguments".into()),
    };
    open::that(url).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn backup_get_app(app: String) -> Result<(), String> {
    open_get_page(&app)
}

// ── Room ───────────────────────────────────────────────────────────────────

#[cfg(windows)]
#[link(name = "kernel32")]
extern "system" {
    fn GetDiskFreeSpaceExW(dir: *const u16, free_to_caller: *mut u64, total: *mut u64, total_free: *mut u64) -> i32;
}

/// Bytes free on the disk `dir` is on; u64::MAX when it cannot be told.
fn free_at(dir: &Path) -> u64 {
    #[cfg(windows)]
    {
        use std::os::windows::ffi::OsStrExt;
        let wide: Vec<u16> = dir.as_os_str().encode_wide().chain(std::iter::once(0)).collect();
        let mut free = 0u64;
        let ok = unsafe { GetDiskFreeSpaceExW(wide.as_ptr(), &mut free, std::ptr::null_mut(), std::ptr::null_mut()) };
        if ok != 0 {
            return free;
        }
    }
    let _ = dir;
    u64::MAX
}

/// A name that is not taken yet: a second backup on one day never replaces
/// the first. "x.zip", then "x (2).zip".
fn free_name(dir: &Path, file: &str) -> PathBuf {
    let (stem, ext) = file.rsplit_once('.').map_or((file, String::new()), |(s, e)| (s, format!(".{e}")));
    let mut p = dir.join(file);
    let mut n = 2;
    while p.exists() {
        p = dir.join(format!("{stem} ({n}){ext}"));
        n += 1;
    }
    p
}

fn downloads(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let d = app.path().download_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&d).map_err(|e| e.to_string())?;
    Ok(d)
}

/// What a backup of these songs needs: the songs, the zip's bookkeeping, and
/// a little to spare. The same sum as the phone's.
fn need(paths: &[String], json: u64) -> u64 {
    let songs: u64 = paths.iter().filter_map(|p| fs::metadata(p).ok()).filter(|m| m.is_file()).map(|m| m.len()).sum();
    let sum = json + songs;
    sum + sum / 100 + 4 * 1024 * 1024
}

#[derive(Serialize)]
pub struct Room {
    need: u64,
    free: u64,
}

#[tauri::command]
pub async fn backup_room(app: tauri::AppHandle, paths: Vec<String>) -> Result<Room, String> {
    let dir = downloads(&app)?;
    tauri::async_runtime::spawn_blocking(move || Room { need: need(&paths, 0), free: free_at(&dir) })
        .await
        .map_err(|e| e.to_string())
}

// ── Writing a zip ──────────────────────────────────────────────────────────

/// A date and time as a zip keeps them (MS-DOS), from now, in UTC.
fn dos_now() -> (u16, u16) {
    let secs = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
    let days = (secs / 86_400) as i64;
    let rem = secs % 86_400;
    // Days since 1970 to a civil date (Howard Hinnant's algorithm).
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = yoe + era * 400 + if m <= 2 { 1 } else { 0 };
    let y = y.clamp(1980, 2107);
    let time = ((rem / 3600) << 11 | ((rem % 3600) / 60) << 5 | (rem % 60) / 2) as u16;
    let date = (((y - 1980) << 9) | (m << 5) | d) as u16;
    (time, date)
}

struct Entry {
    name: Vec<u8>,
    crc: u32,
    size: u64,
    offset: u64,
}

/// A zip being written, every entry stored as it is. The local header is
/// written first and its sizes and checksum filled in once the data is in,
/// so the zip needs no data descriptors.
struct ZipOut<W: Write + Seek> {
    w: W,
    pos: u64,
    entries: Vec<Entry>,
    time: u16,
    date: u16,
}

const MAX32: u64 = 0xFFFF_FFFF;

impl<W: Write + Seek> ZipOut<W> {
    fn new(w: W) -> Self {
        let (time, date) = dos_now();
        ZipOut { w, pos: 0, entries: Vec::new(), time, date }
    }

    fn put(&mut self, bytes: &[u8]) -> io::Result<()> {
        self.w.write_all(bytes)?;
        self.pos += bytes.len() as u64;
        Ok(())
    }

    /// One file into the zip. On a failure halfway, the zip is cut back to
    /// where this entry began, so what is already in it stays readable.
    fn add(&mut self, name: &str, src: &mut dyn Read) -> io::Result<()> {
        let start = self.pos;
        let r = self.add_inner(name, src);
        if r.is_err() {
            self.w.seek(SeekFrom::Start(start))?;
            self.pos = start;
        }
        r
    }

    fn add_inner(&mut self, name: &str, src: &mut dyn Read) -> io::Result<()> {
        let start = self.pos;
        let name = name.as_bytes().to_vec();
        let mut h = Vec::with_capacity(30 + name.len());
        h.extend_from_slice(&0x0403_4b50u32.to_le_bytes());
        h.extend_from_slice(&20u16.to_le_bytes()); // version needed
        h.extend_from_slice(&0x0800u16.to_le_bytes()); // names in UTF-8
        h.extend_from_slice(&0u16.to_le_bytes()); // stored
        h.extend_from_slice(&self.time.to_le_bytes());
        h.extend_from_slice(&self.date.to_le_bytes());
        h.extend_from_slice(&[0u8; 12]); // crc and sizes, filled in below
        h.extend_from_slice(&(name.len() as u16).to_le_bytes());
        h.extend_from_slice(&0u16.to_le_bytes());
        h.extend_from_slice(&name);
        self.put(&h)?;

        let mut crc = crc32fast::Hasher::new();
        let mut size = 0u64;
        let mut buf = vec![0u8; 256 * 1024];
        loop {
            if STOP.load(Ordering::SeqCst) {
                return Err(io::Error::new(io::ErrorKind::Interrupted, "stopped"));
            }
            let n = src.read(&mut buf)?;
            if n == 0 {
                break;
            }
            crc.update(&buf[..n]);
            self.put(&buf[..n])?;
            size += n as u64;
        }
        // One song of 4 GB or more is not a song.
        if size >= MAX32 {
            return Err(io::Error::new(io::ErrorKind::InvalidData, "file too big for a backup"));
        }
        let crc = crc.finalize();
        let end = self.pos;
        let mut fill = Vec::with_capacity(12);
        fill.extend_from_slice(&crc.to_le_bytes());
        fill.extend_from_slice(&(size as u32).to_le_bytes());
        fill.extend_from_slice(&(size as u32).to_le_bytes());
        self.w.seek(SeekFrom::Start(start + 14))?;
        self.w.write_all(&fill)?;
        self.w.seek(SeekFrom::Start(end))?;
        self.entries.push(Entry { name, crc, size, offset: start });
        Ok(())
    }

    /// The central directory and its end, with zip64 records where an offset
    /// or the count passes what the plain ones can hold. Answers where the zip
    /// ends: a last entry that failed halfway may have left bytes behind that.
    fn finish(mut self) -> io::Result<(W, u64)> {
        let cd_start = self.pos;
        let entries = std::mem::take(&mut self.entries);
        for e in &entries {
            let big = e.offset >= MAX32;
            let mut c = Vec::with_capacity(46 + e.name.len() + 12);
            c.extend_from_slice(&0x0201_4b50u32.to_le_bytes());
            c.extend_from_slice(&(if big { 45u16 } else { 20u16 }).to_le_bytes()); // made by (MS-DOS)
            c.extend_from_slice(&(if big { 45u16 } else { 20u16 }).to_le_bytes()); // needed
            c.extend_from_slice(&0x0800u16.to_le_bytes());
            c.extend_from_slice(&0u16.to_le_bytes());
            c.extend_from_slice(&self.time.to_le_bytes());
            c.extend_from_slice(&self.date.to_le_bytes());
            c.extend_from_slice(&e.crc.to_le_bytes());
            c.extend_from_slice(&(e.size as u32).to_le_bytes());
            c.extend_from_slice(&(e.size as u32).to_le_bytes());
            c.extend_from_slice(&(e.name.len() as u16).to_le_bytes());
            c.extend_from_slice(&(if big { 12u16 } else { 0u16 }).to_le_bytes());
            c.extend_from_slice(&0u16.to_le_bytes()); // comment
            c.extend_from_slice(&0u16.to_le_bytes()); // disk
            c.extend_from_slice(&0u16.to_le_bytes()); // internal attributes
            c.extend_from_slice(&0u32.to_le_bytes()); // external attributes
            c.extend_from_slice(&(if big { MAX32 as u32 } else { e.offset as u32 }).to_le_bytes());
            c.extend_from_slice(&e.name);
            if big {
                c.extend_from_slice(&1u16.to_le_bytes());
                c.extend_from_slice(&8u16.to_le_bytes());
                c.extend_from_slice(&e.offset.to_le_bytes());
            }
            self.put(&c)?;
        }
        let cd_size = self.pos - cd_start;
        let count = entries.len() as u64;
        if cd_start >= MAX32 || cd_size >= MAX32 || count >= 0xFFFF {
            let z64 = self.pos;
            let mut r = Vec::with_capacity(56 + 20);
            r.extend_from_slice(&0x0606_4b50u32.to_le_bytes());
            r.extend_from_slice(&44u64.to_le_bytes());
            r.extend_from_slice(&45u16.to_le_bytes());
            r.extend_from_slice(&45u16.to_le_bytes());
            r.extend_from_slice(&0u32.to_le_bytes());
            r.extend_from_slice(&0u32.to_le_bytes());
            r.extend_from_slice(&count.to_le_bytes());
            r.extend_from_slice(&count.to_le_bytes());
            r.extend_from_slice(&cd_size.to_le_bytes());
            r.extend_from_slice(&cd_start.to_le_bytes());
            r.extend_from_slice(&0x0706_4b50u32.to_le_bytes());
            r.extend_from_slice(&0u32.to_le_bytes());
            r.extend_from_slice(&z64.to_le_bytes());
            r.extend_from_slice(&1u32.to_le_bytes());
            self.put(&r)?;
        }
        let mut end = Vec::with_capacity(22);
        end.extend_from_slice(&0x0605_4b50u32.to_le_bytes());
        end.extend_from_slice(&0u16.to_le_bytes());
        end.extend_from_slice(&0u16.to_le_bytes());
        end.extend_from_slice(&(count.min(0xFFFF) as u16).to_le_bytes());
        end.extend_from_slice(&(count.min(0xFFFF) as u16).to_le_bytes());
        end.extend_from_slice(&(cd_size.min(MAX32) as u32).to_le_bytes());
        end.extend_from_slice(&(cd_start.min(MAX32) as u32).to_le_bytes());
        end.extend_from_slice(&0u16.to_le_bytes());
        self.put(&end)?;
        self.w.flush()?;
        let at = self.pos;
        Ok((self.w, at))
    }
}

#[derive(Serialize)]
pub struct Packed {
    stopped: bool,
    uri: Option<String>,
    size: Option<u64>,
    failed: u32,
}

/// Packs `json` (as mptree_backup_<at>.json) and the songs at `paths` into
/// Downloads\<name>.zip, as the phone does: <name>/ with the json in it and
/// the songs in <name>/music/.
#[tauri::command]
pub async fn backup_pack(app: tauri::AppHandle, name: String, at: String, json: String, paths: Vec<String>) -> Result<Packed, String> {
    if name.is_empty() || name.contains('/') || name.contains('\\') || name.contains("..") {
        return Err("BAD: bad name".into());
    }
    STOP.store(false, Ordering::SeqCst);
    let dir = downloads(&app)?;
    tauri::async_runtime::spawn_blocking(move || pack(&app, &dir, &name, &at, &json, &paths))
        .await
        .map_err(|e| e.to_string())?
}

fn pack(app: &tauri::AppHandle, dir: &Path, name: &str, at: &str, json: &str, paths: &[String]) -> Result<Packed, String> {
    let needed = need(paths, json.len() as u64);
    let room = free_at(dir);
    if needed > room {
        return Err(format!("FULL: need {needed} free {room}"));
    }
    let out = free_name(dir, &format!("{}.zip", safe_name(name)));
    let file = File::create(&out).map_err(|e| if is_full(&e) { format!("FULL: need {needed} free {room}") } else { format!("WRITE: {e}") })?;
    let mut zip = ZipOut::new(BufWriter::with_capacity(256 * 1024, file));
    let total = paths.len() as u64;
    let gone = |e: String| {
        let _ = fs::remove_file(&out);
        e
    };

    zip.add(&format!("{name}/mptree_backup_{at}.json"), &mut json.as_bytes())
        .map_err(|e| gone(if is_full(&e) { format!("FULL: need {needed} free {room}") } else { format!("WRITE: {e}") }))?;
    progress(app, "pack", 0, total);
    // Two songs of one name: the backup holds one of them, as a folder could.
    // Without regard to case, since Windows' folders do not tell them apart.
    let mut taken = HashSet::new();
    let mut failed = 0u32;
    let mut stopped = false;
    for (i, p) in paths.iter().enumerate() {
        if STOP.load(Ordering::SeqCst) {
            stopped = true;
            break;
        }
        let path = Path::new(p);
        let base = path.file_name().and_then(|n| n.to_str()).unwrap_or("").to_string();
        if !path.is_file() || base.is_empty() || !taken.insert(base.to_lowercase()) {
            failed += 1;
        } else {
            match File::open(path) {
                Ok(f) => match zip.add(&format!("{name}/music/{base}"), &mut BufReader::with_capacity(256 * 1024, f)) {
                    Ok(()) => {}
                    Err(e) if e.kind() == io::ErrorKind::Interrupted => {
                        stopped = true;
                        break;
                    }
                    Err(e) if is_full(&e) => return Err(gone(format!("FULL: need {needed} free {}", free_at(dir)))),
                    Err(_) => failed += 1,
                },
                Err(_) => failed += 1,
            }
        }
        progress(app, "pack", i as u64 + 1, total);
    }
    if stopped {
        drop(zip);
        let _ = fs::remove_file(&out);
        return Ok(Packed { stopped: true, uri: None, size: None, failed });
    }
    let (w, end) = zip.finish().map_err(|e| gone(if is_full(&e) { format!("FULL: need {needed} free {room}") } else { format!("WRITE: {e}") }))?;
    let file = w.into_inner().map_err(|e| gone(format!("WRITE: {e}")))?;
    file.set_len(end).map_err(|e| gone(format!("WRITE: {e}")))?;
    Ok(Packed { stopped: false, uri: Some(out.to_string_lossy().into_owned()), size: Some(end), failed })
}

#[tauri::command]
pub fn backup_stop_pack() {
    STOP.store(true, Ordering::SeqCst);
}

#[derive(Serialize)]
pub struct Sent {
    sent: bool,
    store: bool,
}

/// Moves the zip made in Downloads into the cloud's folder, in a folder
/// MPTree of its own; the cloud's program takes it from there. A cloud whose
/// program is not here: its download page, as the phone opens Play.
#[tauri::command]
pub async fn backup_send(path: String, app: String) -> Result<Sent, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let Some(cloud) = cloud_dir(&app) else {
            let _ = open_get_page(&app);
            return Ok(Sent { sent: false, store: true });
        };
        let src = PathBuf::from(&path);
        let file = src.file_name().ok_or("BAD: no file name")?.to_string_lossy().into_owned();
        let dir = cloud.join("MPTree");
        fs::create_dir_all(&dir).map_err(|e| format!("WRITE: {e}"))?;
        let dest = free_name(&dir, &file);
        if fs::rename(&src, &dest).is_err() {
            // Another disk (Google Drive's own letter): copied, then gone here.
            fs::copy(&src, &dest).map_err(|e| {
                let _ = fs::remove_file(&dest);
                if is_full(&e) { "FULL: the cloud's folder is full".to_string() } else { format!("WRITE: {e}") }
            })?;
            let _ = fs::remove_file(&src);
        }
        Ok(Sent { sent: true, store: false })
    })
    .await
    .map_err(|e| e.to_string())?
}

// ── Reading a zip ──────────────────────────────────────────────────────────

struct ZipEntryInfo {
    name: String,
    method: u16,
    csize: u64,
    offset: u64,
    size: u64,
}

fn u16_at(b: &[u8], i: usize) -> u16 {
    u16::from_le_bytes([b[i], b[i + 1]])
}
fn u32_at(b: &[u8], i: usize) -> u32 {
    u32::from_le_bytes([b[i], b[i + 1], b[i + 2], b[i + 3]])
}
fn u64_at(b: &[u8], i: usize) -> u64 {
    u64::from_le_bytes(b[i..i + 8].try_into().unwrap_or([0; 8]))
}
fn bad() -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, "not a zip")
}

/// Every entry of the zip, from its central directory.
fn entries(f: &mut File) -> io::Result<Vec<ZipEntryInfo>> {
    let len = f.seek(SeekFrom::End(0))?;
    let tail = len.min(65_557 + 20);
    f.seek(SeekFrom::Start(len - tail))?;
    let mut buf = vec![0u8; tail as usize];
    f.read_exact(&mut buf)?;
    let at = (0..buf.len().saturating_sub(21)).rev().find(|&i| u32_at(&buf, i) == 0x0605_4b50).ok_or_else(bad)?;
    let mut count = u16_at(&buf, at + 10) as u64;
    let mut cd_size = u32_at(&buf, at + 12) as u64;
    let mut cd_off = u32_at(&buf, at + 16) as u64;
    if at >= 20 && u32_at(&buf, at - 20) == 0x0706_4b50 {
        let z64 = u64_at(&buf, at - 20 + 8);
        f.seek(SeekFrom::Start(z64))?;
        let mut r = [0u8; 56];
        f.read_exact(&mut r)?;
        if u32_at(&r, 0) != 0x0606_4b50 {
            return Err(bad());
        }
        count = u64_at(&r, 32);
        cd_size = u64_at(&r, 40);
        cd_off = u64_at(&r, 48);
    }
    if cd_size > 256 * 1024 * 1024 || cd_off.saturating_add(cd_size) > len {
        return Err(bad());
    }
    f.seek(SeekFrom::Start(cd_off))?;
    let mut cd = vec![0u8; cd_size as usize];
    f.read_exact(&mut cd)?;
    let mut out = Vec::with_capacity(count.min(100_000) as usize);
    let mut i = 0usize;
    while i + 46 <= cd.len() && u32_at(&cd, i) == 0x0201_4b50 {
        let method = u16_at(&cd, i + 10);
        let mut csize = u32_at(&cd, i + 20) as u64;
        let mut size = u32_at(&cd, i + 24) as u64;
        let nlen = u16_at(&cd, i + 28) as usize;
        let xlen = u16_at(&cd, i + 30) as usize;
        let clen = u16_at(&cd, i + 32) as usize;
        let mut offset = u32_at(&cd, i + 42) as u64;
        let name_end = i + 46 + nlen;
        if name_end + xlen > cd.len() {
            return Err(bad());
        }
        let name = String::from_utf8_lossy(&cd[i + 46..name_end]).into_owned();
        // zip64: the fields that did not fit are in extra field 1, in order.
        let mut x = name_end;
        while x + 4 <= name_end + xlen {
            let id = u16_at(&cd, x);
            let sz = u16_at(&cd, x + 2) as usize;
            if x + 4 + sz > name_end + xlen {
                break;
            }
            if id == 1 {
                let mut j = x + 4;
                if size == MAX32 && j + 8 <= x + 4 + sz { size = u64_at(&cd, j); j += 8; }
                if csize == MAX32 && j + 8 <= x + 4 + sz { csize = u64_at(&cd, j); j += 8; }
                if offset == MAX32 && j + 8 <= x + 4 + sz { offset = u64_at(&cd, j); }
            }
            x += 4 + sz;
        }
        out.push(ZipEntryInfo { name, method, csize, offset, size });
        i = name_end + xlen + clen;
    }
    Ok(out)
}

/// Reads one entry: stored, or deflated as java.util.zip writes it.
fn open_entry<'a>(f: &'a mut File, e: &ZipEntryInfo) -> io::Result<Box<dyn Read + 'a>> {
    f.seek(SeekFrom::Start(e.offset))?;
    let mut h = [0u8; 30];
    f.read_exact(&mut h)?;
    if u32_at(&h, 0) != 0x0403_4b50 {
        return Err(bad());
    }
    let skip = u16_at(&h, 26) as i64 + u16_at(&h, 28) as i64;
    f.seek(SeekFrom::Current(skip))?;
    let data = f.take(e.csize);
    match e.method {
        0 => Ok(Box::new(data)),
        8 => Ok(Box::new(flate2::read::DeflateDecoder::new(data))),
        _ => Err(io::Error::new(io::ErrorKind::Unsupported, "packed in a way MPTree does not read")),
    }
}

fn base_name(name: &str) -> &str {
    name.rsplit(['/', '\\']).next().unwrap_or(name)
}

/// A song of the backup: anything under a music/ folder in the zip.
fn is_song(e: &ZipEntryInfo) -> bool {
    let name = format!("/{}", e.name.replace('\\', "/"));
    let base = base_name(&name);
    !name.ends_with('/') && name.contains("/music/") && !base.is_empty() && !base.starts_with('.')
}

#[derive(Serialize, Default)]
pub struct Picked {
    #[serde(skip_serializing_if = "Option::is_none")]
    cancelled: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    kind: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    json: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    zip: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    names: Option<Vec<String>>,
}

/// What is in the backup at `path`: its json, and the songs' file names.
fn read_picked(path: &Path) -> Result<Picked, String> {
    let mut f = File::open(path).map_err(|e| format!("READ: read failed: {e}"))?;
    let mut magic = [0u8; 2];
    let is_zip = f.read_exact(&mut magic).is_ok() && &magic == b"PK";
    if !is_zip {
        // A backup from before 1.6.3: the .json on its own.
        let text = fs::read_to_string(path).map_err(|_| "READ: not a backup".to_string())?;
        return Ok(Picked { kind: Some("json"), json: Some(text), ..Default::default() });
    }
    let list = entries(&mut f).map_err(|_| "READ: not a backup".to_string())?;
    let mut json = None;
    let mut names = Vec::new();
    for e in &list {
        let base = base_name(&e.name);
        if json.is_none() && base.starts_with("mptree_backup") && base.ends_with(".json") && e.size < 512 * 1024 * 1024 {
            let mut text = String::new();
            open_entry(&mut f, e).and_then(|mut r| r.read_to_string(&mut text)).map_err(|_| "READ: not a backup".to_string())?;
            json = Some(text);
        } else if is_song(e) {
            names.push(base.to_string());
        }
    }
    let json = json.ok_or("READ: not a backup")?;
    Ok(Picked { kind: Some("zip"), json: Some(json), zip: Some(path.to_string_lossy().into_owned()), names: Some(names), ..Default::default() })
}

/// Lets the person pick a backup: in the cloud's folder when one is given,
/// else in Downloads. The zip is read where it is.
#[tauri::command]
pub async fn backup_pick(handle: tauri::AppHandle, app: Option<String>) -> Result<Picked, String> {
    let start = app.as_deref().and_then(|a| {
        cloud_dir(a).map(|d| if d.join("MPTree").is_dir() { d.join("MPTree") } else { d })
    });
    let start = match start {
        Some(d) => d,
        None => {
            if let Some(a) = app.as_deref() {
                // Its program is not on this computer.
                let _ = open_get_page(a);
                return Ok(Picked { cancelled: Some(true), ..Default::default() });
            }
            downloads(&handle)?
        }
    };
    tauri::async_runtime::spawn_blocking(move || {
        let mut dialog = handle
            .dialog()
            .file()
            .add_filter("MPTree backup", &["zip", "json"])
            .set_directory(start);
        // Held to the window, so it cannot end up behind it while the page
        // waits for an answer.
        if let Some(main) = handle.get_webview_window("main") {
            dialog = dialog.set_parent(&main);
        }
        let picked = dialog.blocking_pick_file();
        let Some(path) = picked.and_then(|p| p.into_path().ok()) else {
            return Ok(Picked { cancelled: Some(true), ..Default::default() });
        };
        read_picked(&path)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[derive(Serialize)]
pub struct Unpacked {
    folder: String,
    files: u32,
}

/// Unpacks the songs named (file names, as backup_pick listed them) from the
/// zip into `to`, "Music/MPTree/<backup>" as the phone says it: here the
/// Music folder's MPTree.
#[tauri::command]
pub async fn backup_unpack(handle: tauri::AppHandle, zip: String, names: Vec<String>, to: String) -> Result<Unpacked, String> {
    let music = handle.path().audio_dir().map_err(|e| e.to_string())?;
    let rel = to.trim_start_matches("Music/").trim_start_matches("Music\\");
    let mut dest = music;
    for part in rel.split(['/', '\\']).filter(|p| !p.is_empty() && *p != "." && *p != "..") {
        dest.push(safe_name(part));
    }
    tauri::async_runtime::spawn_blocking(move || {
        let want: HashSet<&str> = names.iter().map(|s| s.as_str()).collect();
        let mut f = File::open(&zip).map_err(|e| format!("READ: unpack failed: {e}"))?;
        let list = entries(&mut f).map_err(|e| format!("READ: unpack failed: {e}"))?;
        let songs: Vec<&ZipEntryInfo> = list.iter().filter(|e| is_song(e) && want.contains(base_name(&e.name))).collect();
        let bytes: u64 = songs.iter().map(|e| e.size).sum();
        fs::create_dir_all(&dest).map_err(|e| format!("WRITE: {e}"))?;
        let free = free_at(&dest);
        if bytes > free {
            return Err(format!("FULL: need {bytes} free {free}"));
        }
        let total = songs.len() as u64;
        progress(&handle, "unpack", 0, total);
        let mut done = 0u32;
        for e in songs {
            // The name only, never a path from the zip: nothing can land
            // outside the folder.
            let out = dest.join(safe_name(base_name(&e.name)));
            let copied = open_entry(&mut f, e).and_then(|mut r| {
                let mut w = BufWriter::with_capacity(256 * 1024, File::create(&out)?);
                io::copy(&mut r, &mut w)?;
                w.flush()
            });
            if let Err(err) = copied {
                let _ = fs::remove_file(&out);
                if is_full(&err) {
                    return Err(format!("FULL: need {bytes} free {}", free_at(&dest)));
                }
                return Err(format!("READ: unpack failed: {err}"));
            }
            done += 1;
            progress(&handle, "unpack", done as u64, total);
        }
        Ok(Unpacked { folder: dest.to_string_lossy().into_owned(), files: done })
    })
    .await
    .map_err(|e| e.to_string())?
}
