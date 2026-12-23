package com.caelan.mptree;

import android.Manifest;
import android.app.Activity;
import android.app.RecoverableSecurityException;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.Intent;
import android.content.IntentSender;
import android.database.Cursor;
import android.net.Uri;
import android.provider.Settings;
import android.content.ContentValues;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.media.MediaMuxer;
import android.media.MediaScannerConnection;
import android.os.Build;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;

import java.io.OutputStream;
import java.nio.ByteBuffer;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.PermissionState;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.File;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

@CapacitorPlugin(
        name = "MusicScanner",
        // Without these the answer to Android's "allow MPTree to delete?" never
        // reaches this plugin: Capacitor hands an activity result only to the
        // plugin that lists its request code. The delete then never finished,
        // and had to be pressed a second time.
        requestCodes = { 51234, 51235 },
        permissions = {
                @Permission(strings = { Manifest.permission.READ_MEDIA_AUDIO }, alias = "audio33"),
                @Permission(strings = { Manifest.permission.READ_EXTERNAL_STORAGE }, alias = "audioLegacy"),
                // Android 9 and older: writing a backup, a restored song or a
                // Discover download into Download/ and Music/ needs this too.
                // Asked together with reading, so no second question.
                @Permission(strings = { Manifest.permission.READ_EXTERNAL_STORAGE, Manifest.permission.WRITE_EXTERNAL_STORAGE }, alias = "audio28")
        }
)
public class MusicScannerPlugin extends Plugin {

    // Two separate aliases (not one alias with both strings!) because on
    // API 33+ READ_EXTERNAL_STORAGE is capped via maxSdkVersion in the
    // manifest and will never report granted — bundling both into one
    // alias would make the alias permanently "denied" on new Android.
    private String currentAlias() {
        if (Build.VERSION.SDK_INT >= 33) return "audio33";
        return Build.VERSION.SDK_INT <= 28 ? "audio28" : "audioLegacy";
    }

    // ── hasAccess ─────────────────────────────────────────────────────────
    // Whether MPTree may read audio files right now, without asking. The
    // first-launch welcome page keys off this as well as the "tutorial seen"
    // flag, because that flag lives in preferences Android restores from a
    // Google backup on reinstall, while the permission itself is never
    // restored: a reinstall came back looking like an old user with no access.

    @PluginMethod
    public void hasAccess(PluginCall call) {
        JSObject ret = new JSObject();
        // Reading is what counts here. On Android 9 and older the scan also
        // asks for writing, which Android then gives without a question.
        String read = Build.VERSION.SDK_INT >= 33 ? "audio33" : "audioLegacy";
        ret.put("granted", getPermissionState(read) == PermissionState.GRANTED);
        call.resolve(ret);
    }

    // ── scan ──────────────────────────────────────────────────────────────

    @PluginMethod
    public void scan(PluginCall call) {
        String alias = currentAlias();
        if (getPermissionState(alias) != PermissionState.GRANTED) {
            requestPermissionForAlias(alias, call, "permsCallback");
            return;
        }
        doScan(call);
    }

    @PermissionCallback
    private void permsCallback(PluginCall call) {
        if (getPermissionState(currentAlias()) == PermissionState.GRANTED) {
            doScan(call);
        } else {
            call.reject("Permission to read audio files was denied");
        }
    }

    private void doScan(PluginCall call) {
        try {
            List<Song> songs = MusicScanner.getDeviceSongs(getContext());

            JSArray songsArray = new JSArray();
            for (Song song : songs) {
                songsArray.put(song.toJSObject());
            }

            JSObject ret = new JSObject();
            ret.put("songs", songsArray);
            call.resolve(ret);

        } catch (Exception e) {
            call.reject("Failed to scan music from device", e);
        }
    }

    // ── scanFolder ────────────────────────────────────────────────────────
    //
    // Tells Android's MediaScannerConnection to index every audio file in the
    // given absolute folder path.  This is essential after copying backup audio
    // files to external storage: without it, MediaStore won't know about them
    // until the system's own background scanner runs (which can take a long
    // time), so MusicScanner.scan() wouldn't find the restored songs.
    //
    // Supported audio extensions are kept in sync with what MediaStore
    // typically indexes — covering the formats supported by Android's
    // MediaPlayer (what AudioPlayerPlugin uses under the hood).

    private static final String[] AUDIO_EXTENSIONS = {
            ".mp3", ".m4a", ".flac", ".ogg", ".wav",
            ".aac", ".opus", ".wma", ".aiff", ".alac"
    };

    @PluginMethod
    public void scanFolder(PluginCall call) {
        String folderPath = call.getString("path");
        if (folderPath == null || folderPath.isEmpty()) {
            call.reject("path is required");
            return;
        }

        File folder = new File(folderPath);
        if (!folder.exists() || !folder.isDirectory()) {
            // Folder doesn't exist yet (e.g. no music was copied) — not an error.
            call.resolve();
            return;
        }

        File[] files = folder.listFiles();
        if (files == null || files.length == 0) {
            call.resolve();
            return;
        }

        // Collect paths of audio files only (skip .nomedia sentinel, etc.).
        List<String> audioPaths = new ArrayList<>();
        for (File f : files) {
            if (!f.isFile()) continue;
            String name = f.getName().toLowerCase();
            for (String ext : AUDIO_EXTENSIONS) {
                if (name.endsWith(ext)) {
                    audioPaths.add(f.getAbsolutePath());
                    break;
                }
            }
        }

        if (audioPaths.isEmpty()) {
            call.resolve();
            return;
        }

        String[] pathsArray = audioPaths.toArray(new String[0]);

        // AtomicInteger tracks how many scan callbacks have fired so we
        // know when the last file is done and can resolve the JS call.
        final AtomicInteger remaining = new AtomicInteger(pathsArray.length);

        // FIX: MediaScannerConnection.scanFile is NOT guaranteed to invoke its
        // callback for every path (locked/corrupt files, provider hiccups). If
        // even one callback never fires, the counter never reaches zero and the
        // JS promise hangs forever — freezing the restore flow on "Indexing
        // music…". Guard with a one-shot resolve: whichever happens first,
        // "all callbacks done" or a timeout, resolves the call exactly once.
        final AtomicBoolean resolved = new AtomicBoolean(false);
        final Handler timeoutHandler = new Handler(Looper.getMainLooper());

        // Scale the timeout with the number of files, capped so a huge library
        // can't wedge the UI. ~40ms/file, floor 4s, ceiling 30s.
        // A restore can ask for longer (maxWaitMs), up to five minutes.
        final long cap = Math.min(300_000L, Math.max(30_000L, call.getLong("maxWaitMs", 30_000L)));
        final long timeoutMs = Math.min(cap, Math.max(4_000L, pathsArray.length * 40L));

        final Runnable timeoutRunnable = () -> {
            if (resolved.compareAndSet(false, true)) {
                // Timed out — some files may not be indexed yet, but they'll be
                // picked up by the system's own background scan eventually. We
                // resolve so the restore flow can complete rather than hang.
                call.resolve();
            }
        };
        timeoutHandler.postDelayed(timeoutRunnable, timeoutMs);

        MediaScannerConnection.scanFile(
                getContext(),
                pathsArray,
                null, // let MediaScanner detect MIME types automatically
                (scannedPath, uri) -> {
                    // This callback fires once per file.  When the counter hits
                    // zero every file has been processed (successfully or not).
                    if (remaining.decrementAndGet() == 0) {
                        if (resolved.compareAndSet(false, true)) {
                            timeoutHandler.removeCallbacks(timeoutRunnable);
                            call.resolve();
                        }
                    }
                }
        );
    }

    // ── deleteFile ─────────────────────────────────────────────────────────
    //
    // Permanently deletes an audio file from the device via MediaStore.
    //
    // Why native: on Android 10+ (scoped storage) the JS @capacitor/filesystem
    // deleteFile CANNOT remove files it didn't create — the shared Music store
    // is owned by MediaStore, so the JS delete silently fails and the song only
    // disappears from the app's bin while the actual file stays on the phone.
    // Deleting through the MediaStore ContentResolver is the supported path.
    //
    // On Android 11+ MediaStore.createDeleteRequest() shows a system
    // confirmation dialog. On Android 10 a file the app doesn't own throws a
    // RecoverableSecurityException whose IntentSender we launch to get consent.
    //
    // Resolves { deleted: true } on success, { deleted: false } if the user
    // cancelled the confirmation, or rejects on hard error.

    private static final int DELETE_REQUEST_CODE = 51234;
    private static final int DELETE_MANY_REQUEST_CODE = 51235;
    private PluginCall pendingDeleteCall;
    private PluginCall pendingDeleteManyCall;
    private List<String> pendingDeleteManyDone;
    private List<String> pendingDeleteManyAsked;

    // ── deleteFiles ────────────────────────────────────────────────────────
    //
    // Deletes many files with at most ONE system question. Asking file by file
    // put up a dialog per song, which is what emptying the bin or signing out
    // with "delete the songs from my other devices" did. Files MPTree may
    // delete on its own (the ones it saved itself) go straight away; the rest
    // are asked about together. Resolves { deleted: [paths] }.
    @PluginMethod
    public void deleteFiles(PluginCall call) {
        JSArray arr = call.getArray("paths");
        List<String> paths = new ArrayList<>();
        try { if (arr != null) for (int i = 0; i < arr.length(); i++) paths.add(arr.getString(i)); } catch (Exception ignored) {}
        ContentResolver resolver = getContext().getContentResolver();
        List<String> done = new ArrayList<>();
        List<String> askPaths = new ArrayList<>();
        List<Uri> askUris = new ArrayList<>();
        for (String raw : paths) {
            String path = raw.startsWith("file://") ? raw.substring("file://".length()) : raw;
            Uri uri = findAudioUriForPath(path);
            if (uri == null) { if (tryPlainFileDelete(path)) done.add(raw); continue; }
            try {
                if (resolver.delete(uri, null, null) > 0) done.add(raw);
            } catch (SecurityException sec) {
                askPaths.add(raw);
                askUris.add(uri);
            } catch (Exception ignored) { }
        }
        if (askUris.isEmpty() || Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
            resolveMany(call, done);
            return;
        }
        try {
            android.app.PendingIntent pi = MediaStore.createDeleteRequest(resolver, askUris);
            pendingDeleteManyCall = call;
            pendingDeleteManyDone = done;
            pendingDeleteManyAsked = askPaths;
            bridge.getActivity().startIntentSenderForResult(pi.getIntentSender(), DELETE_MANY_REQUEST_CODE, null, 0, 0, 0);
        } catch (Exception e) {
            pendingDeleteManyCall = null;
            resolveMany(call, done);
        }
    }

    private void resolveMany(PluginCall call, List<String> deleted) {
        JSObject ret = new JSObject();
        JSArray out = new JSArray();
        for (String p : deleted) out.put(p);
        ret.put("deleted", out);
        call.resolve(ret);
    }

    @PluginMethod
    public void deleteFile(PluginCall call) {
        String path = call.getString("path");
        if (path == null || path.isEmpty()) { call.reject("path is required"); return; }
        if (path.startsWith("file://")) path = path.substring("file://".length());

        Uri mediaUri = findAudioUriForPath(path);
        ContentResolver resolver = getContext().getContentResolver();

        // Android 11+ : system delete-request dialog (works for any file).
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            if (mediaUri == null) { resolveDeleted(call, tryPlainFileDelete(path)); return; }
            try {
                List<Uri> uris = new ArrayList<>();
                uris.add(mediaUri);
                android.app.PendingIntent pi = MediaStore.createDeleteRequest(resolver, uris);
                launchConsent(call, pi.getIntentSender());
            } catch (Exception e) {
                call.reject("Delete request failed: " + e.getMessage());
            }
            return;
        }

        // Android 10 and below.
        if (mediaUri == null) { resolveDeleted(call, tryPlainFileDelete(path)); return; }
        try {
            int rows = resolver.delete(mediaUri, null, null);
            resolveDeleted(call, rows > 0);
        } catch (SecurityException sec) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                    && sec instanceof RecoverableSecurityException) {
                try {
                    IntentSender sender = ((RecoverableSecurityException) sec)
                            .getUserAction().getActionIntent().getIntentSender();
                    launchConsent(call, sender);
                } catch (Exception e) {
                    call.reject("Delete permission request failed: " + e.getMessage());
                }
            } else {
                call.reject("No permission to delete this file");
            }
        } catch (Exception e) {
            call.reject("Could not delete file: " + e.getMessage());
        }
    }

    private void launchConsent(PluginCall call, IntentSender sender) {
        try {
            pendingDeleteCall = call;
            bridge.getActivity().startIntentSenderForResult(
                    sender, DELETE_REQUEST_CODE, null, 0, 0, 0);
        } catch (Exception e) {
            pendingDeleteCall = null;
            call.reject("Could not launch delete confirmation: " + e.getMessage());
        }
    }

    @Override
    protected void handleOnActivityResult(int requestCode, int resultCode, Intent data) {
        super.handleOnActivityResult(requestCode, resultCode, data);
        if (requestCode == DELETE_REQUEST_CODE && pendingDeleteCall != null) {
            boolean ok = resultCode == Activity.RESULT_OK;
            resolveDeleted(pendingDeleteCall, ok);
            pendingDeleteCall = null;
        }
        if (requestCode == DELETE_MANY_REQUEST_CODE && pendingDeleteManyCall != null) {
            // The ones asked about went only if the person said yes.
            List<String> deleted = new ArrayList<>(pendingDeleteManyDone);
            if (resultCode == Activity.RESULT_OK) deleted.addAll(pendingDeleteManyAsked);
            resolveMany(pendingDeleteManyCall, deleted);
            pendingDeleteManyCall = null;
            pendingDeleteManyDone = null;
            pendingDeleteManyAsked = null;
        }
    }

    private void resolveDeleted(PluginCall call, boolean deleted) {
        JSObject ret = new JSObject();
        ret.put("deleted", deleted);
        call.resolve(ret);
    }

    private boolean tryPlainFileDelete(String path) {
        try {
            File f = new File(path);
            return !f.exists() || f.delete();
        } catch (Exception e) {
            return false;
        }
    }

    /** Looks up the MediaStore content:// URI for a given absolute file path,
     *  or null if the file isn't indexed. */
    private Uri findAudioUriForPath(String path) {
        Uri collection = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;
        String[] projection = { MediaStore.Audio.Media._ID };
        String selection = MediaStore.Audio.Media.DATA + " = ?";
        String[] args = { path };
        Cursor cursor = null;
        try {
            cursor = getContext().getContentResolver()
                    .query(collection, projection, selection, args, null);
            if (cursor != null && cursor.moveToFirst()) {
                long id = cursor.getLong(cursor.getColumnIndexOrThrow(MediaStore.Audio.Media._ID));
                return ContentUris.withAppendedId(collection, id);
            }
        } catch (Exception ignored) {
        } finally {
            if (cursor != null) cursor.close();
        }
        return null;
    }

    // ── getWaveform ──────────────────────────────────────────────────────────
    // How loud the song is from start to end, for the wave on the Cut screen:
    // a short look at each of `bars` moments instead of decoding all of it,
    // which takes many seconds on a slow phone. Its own thread and its own
    // decoder; what plays is not touched.
    @PluginMethod
    public void getWaveform(PluginCall call) {
        final String path = normalizePath(call.getString("path"));
        final int bars = Math.max(8, Math.min(120, call.getInt("bars", 56)));
        if (path == null) { call.reject("path is required"); return; }
        new Thread(() -> {
            CodecSource src = new CodecSource(getContext(), new AudioEngine.Item(path, "", "", 0, 0, null));
            try {
                src.open(0);
                long dur = src.durationUs();
                if (dur <= 0) { call.reject("no length"); return; }
                float[] buf = new float[4096 * 2];
                float[] peak = new float[bars];
                float top = 0;
                long until = System.currentTimeMillis() + 8000;
                for (int b = 0; b < bars; b++) {
                    if (System.currentTimeMillis() > until) { call.reject("too slow"); return; }
                    src.seek(dur * (2L * b + 1) / (2L * bars));
                    int got = 0, empty = 0;
                    double sum = 0;
                    // About a tenth of a second of sound.
                    while (got < AudioEngine.RATE / 10 && empty < 60) {
                        int n = src.read(buf, 4096);
                        if (n < 0) break;
                        if (n == 0) { empty++; continue; }
                        for (int i = 0; i < n * 2; i++) sum += buf[i] * buf[i];
                        got += n;
                    }
                    peak[b] = got == 0 ? 0 : (float) Math.sqrt(sum / (got * 2.0));
                    top = Math.max(top, peak[b]);
                }
                JSArray out = new JSArray();
                for (float p : peak) out.put((double) (top > 0 ? p / top : 0));
                JSObject ret = new JSObject();
                ret.put("peaks", out);
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("No wave: " + e.getMessage());
            } finally {
                src.close();
            }
        }, "mptree-wave").start();
    }

    // ── cutTrack ─────────────────────────────────────────────────────────────
    //
    // Losslessly exports a time segment [startMs, endMs] of an audio file to a
    // NEW real file on the device, in Music/MPTree, and registers it with
    // MediaStore so it shows up as a normal song in the library on next scan.
    //
    // Uses MediaExtractor + MediaMuxer, which COPIES the compressed samples in
    // the requested range without re-encoding — fast, and no quality loss. The
    // output container is chosen from the source: MP4/M4A/AAC → .m4a,
    // otherwise we still try an .m4a mux (works for AAC/MP3-in-MP4). Raw .mp3
    // and other non-MP4-muxable codecs fall back to a clear error so the JS
    // side can keep the old metadata-only "cut" behaviour for those.
    //
    // Runs off the main thread. Resolves { uri, path, title, duration } for the
    // new file, or rejects with a message.
    @PluginMethod
    public void cutTrack(PluginCall call) {
        final String sourcePath = normalizePath(call.getString("path"));
        // Read as int, not long: Capacitor's getLong returns the default for
        // plain JS integers, which made every cut arrive as [0, 0] and trip the
        // "Invalid cut range" guard below. Milliseconds fit in an int easily
        // (max ~24 days), and this matches how seekTo etc. read ms elsewhere.
        final long startMs = call.getInt("startMs", 0);
        final long endMs   = call.getInt("endMs", 0);
        final String outName = call.getString("name", "Cut");

        if (sourcePath == null) { call.reject("path is required"); return; }
        if (endMs <= startMs)   { call.reject("Invalid cut range"); return; }

        new Thread(() -> {
            try {
                JSObject result = doCutTrack(sourcePath, startMs, endMs, outName);
                call.resolve(result);
            } catch (UnsupportedOperationException uoe) {
                call.reject("UNSUPPORTED_FORMAT", uoe.getMessage());
            } catch (Exception e) {
                call.reject("Cut export failed: " + e.getMessage());
            }
        }).start();
    }

    private String normalizePath(String p) {
        if (p == null) return null;
        if (p.startsWith("file://")) return p.substring("file://".length());
        return p;
    }

    private JSObject doCutTrack(String sourcePath, long startMs, long endMs, String outName) throws Exception {
        // Sanitize the output filename (no path separators / illegal chars).
        String safe = outName.replaceAll("[\\\\/:*?\"<>|]", "_").trim();
        if (safe.isEmpty()) safe = "Cut";

        // Pick a lossless strategy based on the source codec.
        String mime = detectAudioMime(sourcePath);
        if (mime == null) throw new Exception("No audio track found");

        if (mime.contains("mp4a") || mime.contains("aac")) {
            File tmp = cutAacToM4a(sourcePath, startMs, endMs);
            JSObject out = publishToMusic(getContext(), tmp, safe + ".m4a", outName, endMs - startMs, "audio/mp4");
            try { tmp.delete(); } catch (Exception ignored) {}
            return out;
        } else if (mime.contains("mpeg") || mime.contains("mp3")) {
            File tmp = cutMp3(sourcePath, startMs, endMs);
            JSObject out = publishToMusic(getContext(), tmp, safe + ".mp3", outName, endMs - startMs, "audio/mpeg");
            try { tmp.delete(); } catch (Exception ignored) {}
            return out;
        }

        // FLAC / OGG / WAV / etc.: no cheap lossless file cut here, so tell JS to
        // keep the in-app metadata-only cut instead of failing outright.
        throw new UnsupportedOperationException(
                "This audio format can't be exported to a file yet. Kept as an in-app cut instead.");
    }

    /** MIME of the first audio track, or null if there is none. */
    private String detectAudioMime(String sourcePath) throws Exception {
        MediaExtractor extractor = new MediaExtractor();
        try {
            extractor.setDataSource(sourcePath);
            for (int i = 0; i < extractor.getTrackCount(); i++) {
                String mime = extractor.getTrackFormat(i).getString(MediaFormat.KEY_MIME);
                if (mime != null && mime.startsWith("audio/")) return mime;
            }
            return null;
        } finally {
            extractor.release();
        }
    }

    /** Lossless AAC/M4A cut: copy the compressed samples in [startMs,endMs] into a new .m4a. */
    private File cutAacToM4a(String sourcePath, long startMs, long endMs) throws Exception {
        MediaExtractor extractor = new MediaExtractor();
        extractor.setDataSource(sourcePath);

        int audioTrackIndex = -1;
        MediaFormat audioFormat = null;
        for (int i = 0; i < extractor.getTrackCount(); i++) {
            MediaFormat fmt = extractor.getTrackFormat(i);
            String mime = fmt.getString(MediaFormat.KEY_MIME);
            if (mime != null && mime.startsWith("audio/")) { audioTrackIndex = i; audioFormat = fmt; break; }
        }
        if (audioTrackIndex < 0) { extractor.release(); throw new Exception("No audio track found"); }
        extractor.selectTrack(audioTrackIndex);

        // Temp file first, then publish to MediaStore — muxing straight to a
        // MediaStore FD is finicky across API levels.
        File tmp = File.createTempFile("mptree_cut", ".m4a", getContext().getCacheDir());
        MediaMuxer muxer = new MediaMuxer(tmp.getAbsolutePath(), MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
        int outTrack = muxer.addTrack(audioFormat);
        muxer.start();

        int maxChunk = 256 * 1024;
        if (audioFormat.containsKey(MediaFormat.KEY_MAX_INPUT_SIZE)) {
            int declared = audioFormat.getInteger(MediaFormat.KEY_MAX_INPUT_SIZE);
            if (declared > 0) maxChunk = declared;
        }
        ByteBuffer buffer = ByteBuffer.allocate(maxChunk);
        android.media.MediaCodec.BufferInfo info = new android.media.MediaCodec.BufferInfo();

        long startUs = startMs * 1000L, endUs = endMs * 1000L;
        extractor.seekTo(startUs, MediaExtractor.SEEK_TO_CLOSEST_SYNC);

        long firstSampleUs = -1;
        while (true) {
            long sampleTime = extractor.getSampleTime();
            if (sampleTime < 0) break;
            if (sampleTime > endUs) break;
            int size = extractor.readSampleData(buffer, 0);
            if (size < 0) break;
            if (sampleTime >= startUs) {
                if (firstSampleUs < 0) firstSampleUs = sampleTime;
                info.offset = 0;
                info.size = size;
                info.presentationTimeUs = sampleTime - firstSampleUs; // re-base to 0
                info.flags = (extractor.getSampleFlags() & MediaExtractor.SAMPLE_FLAG_SYNC) != 0
                        ? android.media.MediaCodec.BUFFER_FLAG_KEY_FRAME : 0;
                muxer.writeSampleData(outTrack, buffer, info);
            }
            extractor.advance();
        }
        try { muxer.stop(); } catch (Exception ignored) {}
        muxer.release();
        extractor.release();
        return tmp;
    }

    /**
     * Lossless MP3 cut. MP3 is a stream of self-contained frames, so we copy the
     * whole frames whose playback time falls in [startMs,endMs] byte-for-byte into
     * a new .mp3 — no re-encode, no quality loss. Cuts land on frame boundaries
     * (~26ms), which is inaudible here. Throws if the stream can't be parsed, so
     * the caller falls back to the in-app metadata cut.
     */
    /** The frames of an MP3 between two times, with a header frame in front
     *  that says how many there are. It used to copy the file's own header
     *  frame along with a cut from the start, and every frame to the end of a
     *  cut to the end, tags and all: that header still counted the whole song,
     *  so the next time the library was read (deleting the original, for one)
     *  the cut showed the full song's length, and to the end it took the
     *  original's name from its tag. The same as cut_mp3 in the Windows app. */
    private File cutMp3(String sourcePath, long startMs, long endMs) throws Exception {
        File src = new File(sourcePath);
        long len = src.length();
        if (len <= 0 || len > 200L * 1024 * 1024) throw new Exception("MP3 too large or empty");
        byte[] data = new byte[(int) len];
        try (java.io.FileInputStream is = new java.io.FileInputStream(src)) {
            int off = 0, n;
            while (off < data.length && (n = is.read(data, off, data.length - off)) > 0) off += n;
        }

        int audioStart = 0;
        // Skip an ID3v2 tag if present (size is stored as a 28-bit synchsafe int).
        if (data.length > 10 && data[0] == 'I' && data[1] == 'D' && data[2] == '3') {
            int size = ((data[6] & 0x7F) << 21) | ((data[7] & 0x7F) << 14)
                     | ((data[8] & 0x7F) << 7) | (data[9] & 0x7F);
            audioStart = 10 + size;
            if ((data[5] & 0x10) != 0) audioStart += 10; // footer present
            if (audioStart < 0 || audioStart > data.length) audioStart = 0;
        }

        // The first frame: one that is followed by another, so a stray FF in a
        // tag is not taken for one.
        int pos = audioStart;
        Mp3Frame first;
        while (true) {
            if (pos + 4 > data.length || pos > audioStart + 2 * 1024 * 1024) {
                throw new UnsupportedOperationException("No MP3 frames found");
            }
            Mp3Frame f = mp3Frame(data, pos);
            if (f != null && f.len > 4 && mp3Frame(data, pos + f.len) != null) { first = f; break; }
            pos++;
        }
        // The file's own header frame carries the old counts: left behind.
        if (bytesAre(data, pos + first.xingAt, "Xing") || bytesAre(data, pos + first.xingAt, "Info")
                || bytesAre(data, pos + 36, "VBRI")) {
            pos += first.len;
        }

        java.io.ByteArrayOutputStream kept = new java.io.ByteArrayOutputStream();
        int frames = 0;
        long samplesDone = 0;
        int rate = first.rate;
        byte[] head = null;
        while (true) {
            Mp3Frame f = mp3Frame(data, pos);
            if (f == null || pos + f.len > data.length) break;
            long atMs = samplesDone * 1000 / f.rate;
            if (atMs >= endMs) break;
            if (atMs >= startMs) {
                if (head == null) {
                    head = new byte[]{ data[pos], data[pos + 1], data[pos + 2], data[pos + 3] };
                    rate = f.rate;
                }
                kept.write(data, pos, f.len);
                frames++;
            }
            samplesDone += f.samples;
            pos += f.len;
        }
        if (head == null) throw new Exception("Empty MP3 cut range");

        // The header frame: a silent frame of the same kind, holding "Xing", how
        // many frames follow and how many bytes the whole file is.
        head[1] |= 0x01;          // no checksum after the header
        head[2] &= (byte) ~0x02;  // no padding
        Mp3Frame info = mp3Frame(head, 0);
        while (info != null && info.len < info.xingAt + 16 && ((head[2] >> 4) & 0xF) < 14) {
            head[2] += 0x10;      // a higher bitrate: a longer frame
            info = mp3Frame(head, 0);
        }
        if (info == null || info.len < info.xingAt + 16) throw new UnsupportedOperationException("No room for an MP3 header frame");
        byte[] out = new byte[info.len];
        System.arraycopy(head, 0, out, 0, 4);
        int x = info.xingAt;
        out[x] = 'X'; out[x + 1] = 'i'; out[x + 2] = 'n'; out[x + 3] = 'g';
        putInt(out, x + 4, 3);    // frames and bytes follow
        putInt(out, x + 8, frames);
        putInt(out, x + 12, info.len + kept.size());

        File tmp = File.createTempFile("mptree_cut", ".mp3", getContext().getCacheDir());
        try (java.io.FileOutputStream os = new java.io.FileOutputStream(tmp)) {
            os.write(out);
            kept.writeTo(os);
        }
        return tmp;
    }

    private static final class Mp3Frame {
        final int len, samples, rate;
        /** Where a Xing or Info tag would stand, counted from the frame's start. */
        final int xingAt;
        Mp3Frame(int len, int samples, int rate, int xingAt) { this.len = len; this.samples = samples; this.rate = rate; this.xingAt = xingAt; }
    }

    /** One MPEG-audio Layer III frame header at i, or null. */
    private static Mp3Frame mp3Frame(byte[] d, int i) {
        if (i < 0 || i + 4 > d.length) return null;
        if ((d[i] & 0xFF) != 0xFF || (d[i + 1] & 0xE0) != 0xE0) return null;
        int b1 = d[i + 1] & 0xFF, b2 = d[i + 2] & 0xFF, b3 = d[i + 3] & 0xFF;
        int versionBits = (b1 >> 3) & 0x3; // 3=MPEG1, 2=MPEG2, 0=MPEG2.5, 1=reserved
        int layerBits   = (b1 >> 1) & 0x3; // 1=Layer III
        if (versionBits == 1 || layerBits != 1) return null;
        int bitrateIdx = (b2 >> 4) & 0xF;
        int srIdx      = (b2 >> 2) & 0x3;
        int padding    = (b2 >> 1) & 0x1;
        if (bitrateIdx == 0 || bitrateIdx == 15 || srIdx == 3) return null;
        boolean mono = (b3 >> 6) == 3;

        boolean v1 = versionBits == 3;
        int[] brV1 = {0,32,40,48,56,64,80,96,112,128,160,192,224,256,320};
        int[] brV2 = {0,8,16,24,32,40,48,56,64,80,96,112,128,144,160};
        int bitrate = (v1 ? brV1[bitrateIdx] : brV2[bitrateIdx]) * 1000;

        int[] srV1  = {44100,48000,32000};
        int[] srV2  = {22050,24000,16000};
        int[] srV25 = {11025,12000,8000};
        int sampleRate = versionBits == 3 ? srV1[srIdx] : versionBits == 2 ? srV2[srIdx] : srV25[srIdx];

        int frameLen = (v1 ? 144 : 72) * bitrate / sampleRate + padding;
        int side = v1 ? (mono ? 17 : 32) : (mono ? 9 : 17);
        return new Mp3Frame(frameLen, v1 ? 1152 : 576, sampleRate, 4 + side);
    }

    private static boolean bytesAre(byte[] d, int at, String s) {
        if (at < 0 || at + s.length() > d.length) return false;
        for (int k = 0; k < s.length(); k++) if (d[at + k] != (byte) s.charAt(k)) return false;
        return true;
    }

    private static void putInt(byte[] d, int at, int v) {
        d[at] = (byte) (v >>> 24); d[at + 1] = (byte) (v >>> 16); d[at + 2] = (byte) (v >>> 8); d[at + 3] = (byte) v;
    }

    /** Copies `tmp` into the shared Music/MPTree collection via MediaStore and
     *  returns { uri, path, title, duration }. Uses the modern IS_PENDING flow
     *  on API 29+, and a direct file write + scan on older devices. Also used by
     *  SyncPlugin, for songs that arrive from another phone. */
    static JSObject publishToMusic(android.content.Context ctx, File tmp, String fileName, String title, long durationMs, String mimeType) throws Exception {
        ContentResolver resolver = ctx.getContentResolver();

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContentValues values = new ContentValues();
            values.put(MediaStore.Audio.Media.DISPLAY_NAME, fileName);
            values.put(MediaStore.Audio.Media.MIME_TYPE, mimeType);
            values.put(MediaStore.Audio.Media.TITLE, title);
            values.put(MediaStore.Audio.Media.RELATIVE_PATH, Environment.DIRECTORY_MUSIC + "/MPTree");
            values.put(MediaStore.Audio.Media.IS_MUSIC, 1);
            values.put(MediaStore.Audio.Media.IS_PENDING, 1);

            Uri collection = MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
            Uri item = resolver.insert(collection, values);
            if (item == null) throw new Exception("Could not create MediaStore entry");

            try (OutputStream os = resolver.openOutputStream(item);
                 java.io.FileInputStream is = new java.io.FileInputStream(tmp)) {
                if (os == null) throw new Exception("Could not open output stream");
                byte[] buf = new byte[64 * 1024];
                int n;
                while ((n = is.read(buf)) > 0) os.write(buf, 0, n);
            }

            values.clear();
            values.put(MediaStore.Audio.Media.IS_PENDING, 0);
            resolver.update(item, values, null, null);

            // Resolve the real on-disk path for the app's file-path-based player.
            // Where the DATA column is empty, the path is where it was put:
            // without one the download counted as failed though the file was
            // there, and trying again made a second copy.
            String realPath = queryPathForUri(ctx, item);
            if (realPath == null) {
                String shown = fileName;
                try (android.database.Cursor c = resolver.query(item, new String[]{ MediaStore.MediaColumns.DISPLAY_NAME }, null, null, null)) {
                    if (c != null && c.moveToFirst() && c.getString(0) != null) shown = c.getString(0);
                } catch (Exception ignored) {}
                File guess = new File(new File(Environment.getExternalStorageDirectory(), Environment.DIRECTORY_MUSIC + "/MPTree"), shown);
                if (guess.isFile()) realPath = guess.getAbsolutePath();
            }
            JSObject out = new JSObject();
            out.put("uri", realPath != null ? realPath : item.toString());
            out.put("path", realPath);
            out.put("contentUri", item.toString());
            out.put("title", title);
            out.put("duration", durationMs);
            return out;
        } else {
            // Legacy: write straight into the public Music/MPTree dir + scan.
            File musicDir = new File(
                    Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_MUSIC), "MPTree");
            if (!musicDir.exists()) musicDir.mkdirs();
            File dest = new File(musicDir, fileName);
            try (java.io.FileInputStream is = new java.io.FileInputStream(tmp);
                 java.io.FileOutputStream os = new java.io.FileOutputStream(dest)) {
                byte[] buf = new byte[64 * 1024];
                int n;
                while ((n = is.read(buf)) > 0) os.write(buf, 0, n);
            }
            final String destPath = dest.getAbsolutePath();
            MediaScannerConnection.scanFile(ctx, new String[]{ destPath }, null, null);
            JSObject out = new JSObject();
            out.put("uri", destPath);
            out.put("path", destPath);
            out.put("title", title);
            out.put("duration", durationMs);
            return out;
        }
    }

    private static String queryPathForUri(android.content.Context ctx, Uri uri) {
        Cursor c = null;
        try {
            c = ctx.getContentResolver().query(
                    uri, new String[]{ MediaStore.Audio.Media.DATA }, null, null, null);
            if (c != null && c.moveToFirst()) {
                return c.getString(c.getColumnIndexOrThrow(MediaStore.Audio.Media.DATA));
            }
        } catch (Exception ignored) {
        } finally {
            if (c != null) c.close();
        }
        return null;
    }

    // ── openAppSettings ──────────────────────────────────────────────────────
    // Opens this app's "App info" screen in system Settings, so the user can
    // grant the media permission after choosing "Don't ask again" (at which
    // point the in-app prompt no longer appears).
    @PluginMethod
    public void openAppSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(Uri.fromParts("package", getContext().getPackageName(), null));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not open settings: " + e.getMessage());
        }
    }

    // ── getLyrics ────────────────────────────────────────────────────────────
    //
    // Lyrics come off the device, never off the internet. MPTree is an offline
    // player and its privacy policy says the update check is the only request it
    // makes; fetching lyrics from a server would quietly make that untrue.
    //
    // So we read a sidecar file sitting next to the audio: "song.mp3" pairs with
    // "song.lrc", the de facto standard, or "song.txt". Lyrics embedded in the
    // file's own ID3 frames are NOT read: that means hand-parsing USLT frames,
    // which is a real chunk of work, and the sidecar covers how lyrics are
    // actually distributed. Better to do one thing correctly than two badly.
    @PluginMethod
    public void getLyrics(PluginCall call) {
        String path = call.getString("path");
        JSObject ret = new JSObject();
        ret.put("lyrics", "");
        if (path == null || path.isEmpty()) { call.resolve(ret); return; }

        try {
            int dot = path.lastIndexOf('.');
            String base = dot > 0 ? path.substring(0, dot) : path;
            String[] candidates = { base + ".lrc", base + ".LRC", base + ".txt", base + ".TXT" };

            for (String c : candidates) {
                File f = new File(c);
                if (!f.exists() || !f.canRead()) continue;
                // A lyrics file this large is not lyrics.
                if (f.length() > 512 * 1024) continue;

                StringBuilder sb = new StringBuilder();
                java.io.BufferedReader r = new java.io.BufferedReader(
                        new java.io.InputStreamReader(new java.io.FileInputStream(f), "UTF-8"));
                try {
                    String line;
                    while ((line = r.readLine()) != null) sb.append(line).append('\n');
                } finally {
                    try { r.close(); } catch (Exception ignored) {}
                }
                ret.put("lyrics", sb.toString());
                ret.put("source", f.getName());
                break;
            }
            call.resolve(ret);
        } catch (Exception e) {
            call.resolve(ret);
        }
    }

    // ── setAsRingtone ────────────────────────────────────────────────────────
    //
    // Two gates stand between us and setting a ringtone, and they fail in
    // different ways, so JS is told which one it hit:
    //
    //   needsPermission  Android treats writing system settings as special. It
    //                    is not a runtime permission dialog; the user has to
    //                    flip a switch on a dedicated Settings screen. We open
    //                    it for them and report back so the UI can explain why
    //                    nothing happened yet.
    //   ok:false         The file is not in MediaStore (a cut track that was
    //                    never scanned, say), so there is no content URI to
    //                    hand to RingtoneManager.
    @PluginMethod
    public void setAsRingtone(PluginCall call) {
        String path = call.getString("path");
        if (path == null || path.isEmpty()) { call.reject("path is required"); return; }

        JSObject ret = new JSObject();

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                && !Settings.System.canWrite(getContext())) {
            try {
                Intent intent = new Intent(Settings.ACTION_MANAGE_WRITE_SETTINGS);
                intent.setData(Uri.parse("package:" + getContext().getPackageName()));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(intent);
            } catch (Exception ignored) {
                // Some devices have no such screen. Reporting the state is still
                // more useful than throwing.
            }
            ret.put("ok", false);
            ret.put("needsPermission", true);
            call.resolve(ret);
            return;
        }

        try {
            ContentResolver resolver = getContext().getContentResolver();
            Uri collection = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;

            Long id = null;
            Cursor c = resolver.query(collection, new String[]{ MediaStore.Audio.Media._ID },
                    MediaStore.Audio.Media.DATA + "=?", new String[]{ path }, null);
            if (c != null) {
                try { if (c.moveToFirst()) id = c.getLong(0); } finally { c.close(); }
            }
            if (id == null) {
                ret.put("ok", false);
                ret.put("needsPermission", false);
                ret.put("reason", "notIndexed");
                call.resolve(ret);
                return;
            }

            Uri songUri = ContentUris.withAppendedId(collection, id);

            // Mark it ringtone-eligible. Harmless if it already is, and on some
            // OEM builds the picker will not show a track without this.
            try {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Audio.Media.IS_RINGTONE, true);
                resolver.update(songUri, values, null, null);
            } catch (Exception ignored) {
                // Not fatal: setActualDefaultRingtoneUri below is what matters.
            }

            android.media.RingtoneManager.setActualDefaultRingtoneUri(
                    getContext(), android.media.RingtoneManager.TYPE_RINGTONE, songUri);

            ret.put("ok", true);
            ret.put("needsPermission", false);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Could not set ringtone: " + e.getMessage(), e);
        }
    }

    // ── getRingtone ──────────────────────────────────────────────────────────
    //
    // The file the phone rings with now, so the song menu can light the
    // Ringtone tile of that song. Reading the setting needs no permission; the
    // file behind it is looked up in MediaStore, which the scan's media
    // permission covers. A tone of the phone's own, no permission yet, or
    // anything going wrong: no path, and so no tile lit.
    @PluginMethod
    public void getRingtone(PluginCall call) {
        JSObject ret = new JSObject();
        try {
            Uri uri = android.media.RingtoneManager.getActualDefaultRingtoneUri(
                    getContext(), android.media.RingtoneManager.TYPE_RINGTONE);
            if (uri != null && "media".equals(uri.getAuthority())) {
                Cursor c = getContext().getContentResolver().query(
                        uri, new String[]{ MediaStore.Audio.Media.DATA }, null, null, null);
                if (c != null) {
                    try {
                        if (c.moveToFirst()) {
                            String path = c.getString(0);
                            if (path != null) ret.put("path", path);
                        }
                    } finally { c.close(); }
                }
            }
        } catch (Exception ignored) {
            // See above: no path.
        }
        call.resolve(ret);
    }
}