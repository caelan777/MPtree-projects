package com.caelan.mptree;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.StatFs;
import android.provider.Settings;
import android.view.WindowManager;
import android.util.Base64;
import android.webkit.MimeTypeMap;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.CRC32;

/**
 * The file side of the MPTree account: everything src/sync needs that a
 * WebView cannot do well by itself.
 *
 * Songs are big, so they never cross the JS bridge whole. Going to or coming
 * from Drive they stream straight between the file and the network here; going
 * phone to phone (WebRTC, in JS) they cross in chunks of about a megabyte.
 * A song that arrives is written to a temp file first and only then published
 * into Music/MPTree, so a transfer that breaks off leaves nothing half-written
 * in the library.
 *
 * The same song has a different path on every phone, so phones name songs by a
 * fingerprint instead: the size in bytes and a checksum of 16 KB from the
 * middle of the file. Cheap to take, and two different songs practically never
 * share both.
 */
@CapacitorPlugin(name = "Sync")
public class SyncPlugin extends Plugin {

    private static final String DRIVE = "https://www.googleapis.com";
    private final ExecutorService io = Executors.newFixedThreadPool(3);
    /** Discover's downloads and covers have their own two lanes: in the three
     *  above they waited behind the account's songs, which can be many. */
    private final ExecutorService web = Executors.newFixedThreadPool(2);

    private File tempDir() {
        File d = new File(getContext().getCacheDir(), "sync");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    private File tempFile(String tid) {
        return new File(tempDir(), tid.replaceAll("[^A-Za-z0-9_-]", "_") + ".part");
    }

    // ── Which phone this is ─────────────────────────────────────────────────
    // Android's own id for this app on this phone. It stays the same when
    // MPTree is uninstalled and installed again, so a reinstall does not use up
    // one of the account's three places; a factory reset gives a new one. Kept
    // in the no-backup folder too, so a phone that already had an id keeps it,
    // and Android's backup never carries it to another phone.
    @PluginMethod
    public void deviceId(PluginCall call) {
        try {
            File f = new File(getContext().getNoBackupFilesDir(), "mptree-device-id");
            String id = null;
            // No file yet: the first start of this install. Android's backup
            // never brings the file along, so on a reinstall or a new phone
            // that got MPTree's settings back it is the one thing still missing.
            boolean fresh = !f.exists();
            if (!fresh) id = new String(readAll(new FileInputStream(f)), StandardCharsets.UTF_8).trim();
            if (id == null || id.isEmpty()) {
                String android = Settings.Secure.getString(getContext().getContentResolver(), Settings.Secure.ANDROID_ID);
                id = android != null && android.length() >= 8
                        ? android.toLowerCase()
                        : UUID.randomUUID().toString().replace("-", "").substring(0, 16);
                try (FileOutputStream os = new FileOutputStream(f)) { os.write(id.getBytes(StandardCharsets.UTF_8)); }
            }
            JSObject r = new JSObject();
            r.put("id", id);
            r.put("fresh", fresh);
            call.resolve(r);
        } catch (Exception e) {
            call.reject("No device id: " + e.getMessage());
        }
    }

    // ── Network ─────────────────────────────────────────────────────────────
    /** online: there is a network. unmetered: it does not count against a data
     *  plan, which in practice means wifi. */
    @PluginMethod
    public void network(PluginCall call) {
        JSObject r = new JSObject();
        boolean online = false, unmetered = false;
        try {
            ConnectivityManager cm = (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
            Network n = cm.getActiveNetwork();
            NetworkCapabilities caps = n != null ? cm.getNetworkCapabilities(n) : null;
            if (caps != null) {
                online = caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
                unmetered = caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED);
            }
        } catch (Exception ignored) { }
        r.put("online", online);
        r.put("unmetered", unmetered);
        call.resolve(r);
    }

    // ── Room ────────────────────────────────────────────────────────────────
    /** Bytes free where songs go, so a phone is not filled to the brim. */
    @PluginMethod
    public void freeSpace(PluginCall call) {
        JSObject r = new JSObject();
        try {
            StatFs st = new StatFs(android.os.Environment.getExternalStorageDirectory().getPath());
            r.put("bytes", st.getAvailableBytes());
        } catch (Exception e) {
            r.put("bytes", -1);
        }
        call.resolve(r);
    }

    /** Keeps the screen on while songs move: with the screen off Android
     *  pauses the app, and the song on its way with it. */
    @PluginMethod
    public void keepScreenOn(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            call.resolve();
        });
    }

    // ── Fingerprints ────────────────────────────────────────────────────────
    private JSONObject fpCache;

    private File fpCacheFile() { return new File(getContext().getNoBackupFilesDir(), "mptree-fingerprints.json"); }

    private static String fingerprint(File f, long size) throws Exception {
        CRC32 crc = new CRC32();
        int len = (int) Math.min(16 * 1024, size);
        long from = Math.max(0, size / 2 - len / 2);
        byte[] buf = new byte[len];
        try (RandomAccessFile raf = new RandomAccessFile(f, "r")) {
            raf.seek(from);
            raf.readFully(buf);
        }
        crc.update(buf);
        return Long.toString(size, 36) + "-" + Long.toHexString(crc.getValue());
    }

    // ── Is a song the scan no longer lists really gone? ──────────────────────
    /** { paths } to { states }: for each path "here" (the file is there), "gone"
     *  (it is not, but the storage it was on is) or "away" (that storage is not
     *  there now: a memory card taken out). The engine asks before it concludes
     *  a song was deleted, because that puts it in the bin on every device. */
    @PluginMethod
    public void pathStates(PluginCall call) {
        JSArray paths = call.getArray("paths");
        io.execute(() -> {
            try {
                JSArray out = new JSArray();
                java.util.Map<String, Boolean> volumes = new java.util.HashMap<>();
                for (int i = 0; paths != null && i < paths.length(); i++) {
                    String p = paths.getString(i);
                    if (p.startsWith("file://")) p = p.substring("file://".length());
                    String volume = volumeOf(p);
                    Boolean there = volumes.get(volume);
                    if (there == null) { there = new File(volume).exists(); volumes.put(volume, there); }
                    out.put(!there ? "away" : new File(p).isFile() ? "here" : "gone");
                }
                JSObject r = new JSObject();
                r.put("states", out);
                call.resolve(r);
            } catch (Exception e) {
                call.reject("Could not look: " + e.getMessage());
            }
        });
    }

    /** /storage/emulated/0 for the phone's own storage, /storage/1A2B-3C4D for
     *  a memory card. */
    private static String volumeOf(String path) {
        String[] parts = path.split("/");
        if (parts.length > 3 && "storage".equals(parts[1])) {
            return "emulated".equals(parts[2]) && parts.length > 4
                    ? "/storage/emulated/" + parts[3]
                    : "/storage/" + parts[2];
        }
        return "/";
    }

    /** { paths } to { items: [{ path, size, fp }] }. Files that cannot be read
     *  are left out. Answers from a cache for files that have not changed. */
    @PluginMethod
    public void fingerprints(PluginCall call) {
        JSArray paths = call.getArray("paths");
        io.execute(() -> {
            try {
                synchronized (this) {
                    if (fpCache == null) {
                        File cf = fpCacheFile();
                        fpCache = cf.exists()
                                ? new JSONObject(new String(readAll(new FileInputStream(cf)), StandardCharsets.UTF_8))
                                : new JSONObject();
                    }
                    JSONObject next = new JSONObject();
                    boolean changed = false;
                    JSArray items = new JSArray();
                    for (int i = 0; paths != null && i < paths.length(); i++) {
                        String p = paths.getString(i);
                        File f = new File(p);
                        if (!f.isFile()) continue;
                        long size = f.length();
                        String key = p + "|" + size + "|" + f.lastModified();
                        String fp = fpCache.optString(key, null);
                        if (fp == null) {
                            try { fp = fingerprint(f, size); } catch (Exception e) { continue; }
                            changed = true;
                        }
                        next.put(key, fp);
                        JSObject it = new JSObject();
                        it.put("path", p);
                        it.put("size", size);
                        it.put("fp", fp);
                        items.put(it);
                    }
                    // Only what was asked about is kept, so songs that left the
                    // phone leave the cache too.
                    if (changed || next.length() != fpCache.length()) {
                        fpCache = next;
                        try (FileOutputStream os = new FileOutputStream(fpCacheFile())) {
                            os.write(next.toString().getBytes(StandardCharsets.UTF_8));
                        }
                    }
                    JSObject r = new JSObject();
                    r.put("items", items);
                    call.resolve(r);
                }
            } catch (Exception e) {
                call.reject("Fingerprints failed: " + e.getMessage());
            }
        });
    }

    // ── Reading a song, a piece at a time ───────────────────────────────────
    @PluginMethod
    public void readChunk(PluginCall call) {
        String path = call.getString("path");
        long offset = call.getLong("offset", 0L);
        int length = call.getInt("length", 1024 * 1024);
        io.execute(() -> {
            try (RandomAccessFile raf = new RandomAccessFile(path, "r")) {
                long size = raf.length();
                int n = (int) Math.max(0, Math.min(length, size - offset));
                byte[] buf = new byte[n];
                raf.seek(offset);
                raf.readFully(buf);
                JSObject r = new JSObject();
                r.put("data", Base64.encodeToString(buf, Base64.NO_WRAP));
                r.put("size", size);
                call.resolve(r);
            } catch (Exception e) {
                call.reject("Read failed: " + e.getMessage());
            }
        });
    }

    // ── Writing a song that arrives ─────────────────────────────────────────
    @PluginMethod
    public void beginFile(PluginCall call) {
        String tid = call.getString("tid");
        io.execute(() -> {
            try {
                new FileOutputStream(tempFile(tid)).close();
                call.resolve();
            } catch (Exception e) {
                call.reject("Could not start file: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void appendChunk(PluginCall call) {
        String tid = call.getString("tid");
        String data = call.getString("data", "");
        io.execute(() -> {
            try (FileOutputStream os = new FileOutputStream(tempFile(tid), true)) {
                os.write(Base64.decode(data, Base64.DEFAULT));
                call.resolve();
            } catch (Exception e) {
                call.reject(isFull(e) ? "ENOSPC" : "Write failed: " + e.getMessage(), isFull(e) ? "FULL" : null);
            }
        });
    }

    /** Publishes the temp file into Music/MPTree and resolves { path }. With
     *  size, a file that did not arrive whole is thrown away instead. */
    @PluginMethod
    public void finishFile(PluginCall call) {
        String tid = call.getString("tid");
        String name = safeName(call.getString("name", "song.mp3"));
        long size = call.getLong("size", -1L);
        io.execute(() -> {
            File tmp = tempFile(tid);
            try {
                if (size >= 0 && tmp.length() != size) {
                    tmp.delete();
                    call.reject("Incomplete: " + tmp.length() + " of " + size, "INCOMPLETE");
                    return;
                }
                String title = name.contains(".") ? name.substring(0, name.lastIndexOf('.')) : name;
                JSObject out = MusicScannerPlugin.publishToMusic(getContext(), tmp, name, title, 0, mimeFor(name));
                call.resolve(out);
            } catch (Exception e) {
                call.reject(isFull(e) ? "ENOSPC" : "Could not save: " + e.getMessage(), isFull(e) ? "FULL" : null);
            } finally {
                tmp.delete();
            }
        });
    }

    @PluginMethod
    public void abortFile(PluginCall call) {
        tempFile(call.getString("tid", "x")).delete();
        call.resolve();
    }

    // ── Drive, for songs that wait there ────────────────────────────────────
    // A resumable upload, streamed from the file. Resolves { id }.
    @PluginMethod
    public void driveUpload(PluginCall call) {
        String token = call.getString("token");
        String path = call.getString("path");
        String name = call.getString("name");
        String tid = call.getString("tid", "");
        JSObject props = call.getObject("appProperties", new JSObject());
        io.execute(() -> {
            HttpURLConnection c = null;
            try {
                File f = new File(path);
                long size = f.length();
                JSONObject meta = new JSONObject();
                meta.put("name", name);
                meta.put("parents", new JSONArray().put("appDataFolder"));
                meta.put("appProperties", props);
                byte[] body = meta.toString().getBytes(StandardCharsets.UTF_8);

                c = (HttpURLConnection) new URL(DRIVE + "/upload/drive/v3/files?uploadType=resumable&fields=id").openConnection();
                c.setRequestMethod("POST");
                c.setDoOutput(true);
                c.setRequestProperty("Authorization", "Bearer " + token);
                c.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
                c.setRequestProperty("X-Upload-Content-Type", "application/octet-stream");
                c.setRequestProperty("X-Upload-Content-Length", String.valueOf(size));
                c.setFixedLengthStreamingMode(body.length);
                try (OutputStream os = c.getOutputStream()) { os.write(body); }
                int code = c.getResponseCode();
                if (code != 200) { failHttp(call, c, code); return; }
                String session = c.getHeaderField("Location");
                c.disconnect();

                c = (HttpURLConnection) new URL(session).openConnection();
                c.setRequestMethod("PUT");
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/octet-stream");
                c.setFixedLengthStreamingMode(size);
                try (OutputStream os = c.getOutputStream(); InputStream is = new FileInputStream(f)) {
                    copy(is, os, tid, size);
                }
                code = c.getResponseCode();
                if (code != 200 && code != 201) { failHttp(call, c, code); return; }
                JSONObject res = new JSONObject(new String(readAll(c.getInputStream()), StandardCharsets.UTF_8));
                JSObject r = new JSObject();
                r.put("id", res.optString("id"));
                call.resolve(r);
            } catch (Exception e) {
                call.reject("Upload failed: " + e.getMessage(), "NETWORK");
            } finally {
                if (c != null) c.disconnect();
            }
        });
    }

    /** Downloads a Drive file into the temp file for tid. Resolves { size };
     *  finishFile then publishes it. */
    @PluginMethod
    public void driveDownload(PluginCall call) {
        String token = call.getString("token");
        String fileId = call.getString("fileId");
        String tid = call.getString("tid");
        long total = call.getLong("size", -1L);
        io.execute(() -> {
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL(DRIVE + "/drive/v3/files/" + fileId + "?alt=media").openConnection();
                c.setRequestProperty("Authorization", "Bearer " + token);
                int code = c.getResponseCode();
                if (code != 200) { failHttp(call, c, code); return; }
                File tmp = tempFile(tid);
                try (InputStream is = c.getInputStream(); OutputStream os = new FileOutputStream(tmp)) {
                    copy(is, os, tid, total);
                }
                JSObject r = new JSObject();
                r.put("size", tmp.length());
                call.resolve(r);
            } catch (Exception e) {
                tempFile(tid).delete();
                call.reject(isFull(e) ? "ENOSPC" : "Download failed: " + e.getMessage(), isFull(e) ? "FULL" : "NETWORK");
            } finally {
                if (c != null) c.disconnect();
            }
        });
    }

    /** Downloads a file the source offers for download (Discover) into the
     *  temp file for tid, following its redirect. Resolves { size };
     *  finishFile then publishes it. Rejects NOT_AUDIO for a page or a
     *  message instead of a song: that used to be saved as one that would
     *  not play. */
    @PluginMethod
    public void urlDownload(PluginCall call) {
        String url = call.getString("url");
        String tid = call.getString("tid");
        if (url == null || !url.startsWith("https://")) { call.reject("Only https", "BAD_URL"); return; }
        web.execute(() -> {
            HttpURLConnection c = null;
            dropOldParts();
            try {
                c = (HttpURLConnection) new URL(url).openConnection();
                c.setInstanceFollowRedirects(true);
                c.setConnectTimeout(20000);
                c.setReadTimeout(30000);
                int code = c.getResponseCode();
                if (code != 200) { failHttp(call, c, code); return; }
                String type = String.valueOf(c.getContentType()).toLowerCase();
                if (type.startsWith("text/") || type.contains("json") || type.contains("xml")) {
                    call.reject("Not a song: " + type, "NOT_AUDIO");
                    return;
                }
                long total = c.getContentLengthLong();
                File tmp = tempFile(tid);
                try (InputStream is = c.getInputStream(); OutputStream os = new FileOutputStream(tmp)) {
                    copy(is, os, tid, total);
                }
                if (total > 0 && tmp.length() != total) {
                    tmp.delete();
                    call.reject("Incomplete", "INCOMPLETE");
                    return;
                }
                if (!looksLikeAudio(tmp)) {
                    tmp.delete();
                    call.reject("Not a song", "NOT_AUDIO");
                    return;
                }
                JSObject r = new JSObject();
                r.put("size", tmp.length());
                call.resolve(r);
            } catch (Exception e) {
                tempFile(tid).delete();
                call.reject(isFull(e) ? "ENOSPC" : "Download failed: " + e.getMessage(), isFull(e) ? "FULL" : "NETWORK");
            } finally {
                if (c != null) c.disconnect();
            }
        });
    }

    /** What a song file starts with: not "<" or "{", as a web page or an
     *  error message does, and not empty. */
    private static boolean looksLikeAudio(File f) {
        if (f.length() < 1024) return false;
        try (InputStream in = new FileInputStream(f)) {
            int b;
            do { b = in.read(); } while (b == ' ' || b == '\n' || b == '\r' || b == '\t' || b == 0xEF || b == 0xBB || b == 0xBF);
            return b != '<' && b != '{' && b != '[' && b != -1;
        } catch (Exception e) {
            return false;
        }
    }

    /** A download that never finished (MPTree was stopped halfway) leaves its
     *  part behind: gone after a day. */
    private void dropOldParts() {
        File[] parts = tempDir().listFiles((d, n) -> n.startsWith("discover-") && n.endsWith(".part"));
        long now = System.currentTimeMillis();
        if (parts != null) for (File f : parts) if (now - f.lastModified() > 86_400_000L) f.delete();
    }

    /** A cover for a Discover download, as { data: base64, type }. Fetched
     *  here, not by the web page: the page's fetch goes through Capacitor's
     *  HTTP, which hands pictures over garbled, so most downloads came
     *  without their cover (Caelan, 29 Nov). At most `max` bytes. */
    @PluginMethod
    public void fetchPicture(PluginCall call) {
        String url = call.getString("url");
        long max = call.getLong("max", 30_000_000L);
        if (url == null || !url.startsWith("https://")) { call.reject("Only https", "BAD_URL"); return; }
        web.execute(() -> {
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL(url).openConnection();
                c.setInstanceFollowRedirects(true);
                c.setConnectTimeout(15000);
                c.setReadTimeout(20000);
                int code = c.getResponseCode();
                if (code != 200) { call.reject("HTTP " + code, "HTTP"); return; }
                String type = String.valueOf(c.getContentType()).toLowerCase();
                if (type.startsWith("text/") || type.contains("json")) { call.reject("Not a picture", "NOT_PICTURE"); return; }
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                try (InputStream is = c.getInputStream()) {
                    byte[] buf = new byte[64 * 1024];
                    int n;
                    while ((n = is.read(buf)) > 0) {
                        out.write(buf, 0, n);
                        if (out.size() > max) { call.reject("Too big", "TOO_BIG"); return; }
                    }
                }
                byte[] b = out.toByteArray();
                if (b.length == 0) { call.reject("Empty", "NOT_PICTURE"); return; }
                JSObject r = new JSObject();
                r.put("data", Base64.encodeToString(b, Base64.NO_WRAP));
                r.put("type", pictureType(b, type));
                call.resolve(r);
            } catch (Exception e) {
                call.reject("Could not fetch: " + e.getMessage(), "NETWORK");
            } finally {
                if (c != null) c.disconnect();
            }
        });
    }

    /** The picture's type from its first bytes; the server's word when those
     *  say nothing. */
    private static String pictureType(byte[] b, String said) {
        if (b.length > 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8) return "image/jpeg";
        if (b.length > 8 && (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G') return "image/png";
        if (b.length > 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F' && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return "image/webp";
        if (b.length > 6 && b[0] == 'G' && b[1] == 'I' && b[2] == 'F') return "image/gif";
        return said.startsWith("image/") ? said.split(";")[0].trim() : "image/jpeg";
    }

    private void copy(InputStream is, OutputStream os, String tid, long total) throws Exception {
        byte[] buf = new byte[64 * 1024];
        long done = 0, told = 0;
        int n;
        while ((n = is.read(buf)) > 0) {
            os.write(buf, 0, n);
            done += n;
            if (!tid.isEmpty() && done - told >= 256 * 1024) {
                told = done;
                JSObject p = new JSObject();
                p.put("tid", tid);
                p.put("done", done);
                p.put("total", total);
                notifyListeners("progress", p);
            }
        }
    }

    /** Rejects with the HTTP status as the code and Google's reason in the
     *  message, so JS can tell an expired token (401) from a full Drive. */
    private void failHttp(PluginCall call, HttpURLConnection c, int code) {
        String reason = "";
        try {
            InputStream es = c.getErrorStream();
            if (es != null) reason = new String(readAll(es), StandardCharsets.UTF_8);
        } catch (Exception ignored) { }
        call.reject("HTTP " + code + " " + reason, String.valueOf(code));
    }

    private static byte[] readAll(InputStream is) throws Exception {
        try (InputStream in = is; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[16 * 1024];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toByteArray();
        }
    }

    private static boolean isFull(Exception e) {
        String m = String.valueOf(e.getMessage()).toLowerCase();
        return m.contains("enospc") || m.contains("no space");
    }

    private static String safeName(String name) {
        String s = name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
        if (s.isEmpty() || s.startsWith(".")) s = "song" + s;
        return s.length() > 120 ? s.substring(s.length() - 120) : s;
    }

    private static String mimeFor(String name) {
        String ext = name.contains(".") ? name.substring(name.lastIndexOf('.') + 1).toLowerCase() : "";
        String m = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
        return m != null && m.startsWith("audio/") ? m : "audio/mpeg";
    }
}
