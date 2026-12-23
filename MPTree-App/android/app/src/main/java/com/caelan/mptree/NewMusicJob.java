package com.caelan.mptree;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.provider.MediaStore;

import androidx.core.content.ContextCompat;

import androidx.core.app.NotificationCompat;

/**
 * New music on the phone, even with MPTree closed. Android wakes this job when
 * something is added to its music (a download, a copy, Bluetooth); it counts
 * the songs added since MPTree was last opened and shows one notification,
 * "3 new songs", whose number the launcher puts on the icon. Opening MPTree
 * marks them seen (SystemPlugin.takeNewSongs) and takes the notification away.
 *
 * Since 18 Dec (Caelan) it pops up at the top of the screen: one new song by
 * its name, several as "3 new songs" without names. Tapping it plays them in
 * MPTree, newest first, from the top of Songs (the "newsongs" action). It
 * wears the owl, white on a dark MPTree and black on a light one, on the
 * app's own ground colour. Not while MPTree is on screen: songs saved from
 * Discover are already there.
 * A job that waits for a change runs once, so each run sets up the next.
 */
public class NewMusicJob extends JobService {
    private static final int JOB_ID = 7410;
    private static final int NOTE_ID = 7411;
    /** A new id: a channel's importance cannot be raised once it exists, and
     *  the first one ("new_music") did not pop up. */
    private static final String CHANNEL = "new_music_pop";
    private static final String OLD_CHANNEL = "new_music";
    static final String PREFS = "mptree_newmusic";

    /** Waits for the next change to the phone's music. */
    public static void schedule(Context ctx) {
        try {
            SharedPreferences p = ctx.getSharedPreferences(PREFS, MODE_PRIVATE);
            // Counting starts from the first time: what is there already is not new.
            if (!p.contains("seen")) p.edit().putLong("seen", System.currentTimeMillis() / 1000).apply();
            JobScheduler js = ctx.getSystemService(JobScheduler.class);
            if (js == null) return;
            JobInfo job = new JobInfo.Builder(JOB_ID, new ComponentName(ctx, NewMusicJob.class))
                .addTriggerContentUri(new JobInfo.TriggerContentUri(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, JobInfo.TriggerContentUri.FLAG_NOTIFY_FOR_DESCENDANTS))
                .setTriggerContentUpdateDelay(5000)
                .setTriggerContentMaxDelay(60000)
                .build();
            js.schedule(job);
        } catch (Exception ignored) { /* no new-music notes, then */ }
    }

    /** Songs added since `seenSec`. */
    static int countSince(Context ctx, long seenSec) {
        try (Cursor c = ctx.getContentResolver().query(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
                new String[] { MediaStore.Audio.Media._ID },
                MediaStore.Audio.Media.IS_MUSIC + " != 0 AND " + MediaStore.Audio.Media.DATE_ADDED + " > ?",
                new String[] { String.valueOf(seenSec) }, null)) {
            return c == null ? 0 : c.getCount();
        } catch (Exception e) { return 0; }
    }

    /** The title and artist of the newest song added since `seenSec`. */
    static String[] newestSince(Context ctx, long seenSec) {
        try (Cursor c = ctx.getContentResolver().query(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
                new String[] { MediaStore.Audio.Media.TITLE, MediaStore.Audio.Media.ARTIST, MediaStore.Audio.Media.DISPLAY_NAME },
                MediaStore.Audio.Media.IS_MUSIC + " != 0 AND " + MediaStore.Audio.Media.DATE_ADDED + " > ?",
                new String[] { String.valueOf(seenSec) }, MediaStore.Audio.Media.DATE_ADDED + " DESC")) {
            if (c == null || !c.moveToFirst()) return null;
            String title = c.getString(0);
            if (title == null || title.trim().isEmpty()) {
                String file = c.getString(2);
                title = file == null ? "" : file.replaceFirst("\\.[^.]+$", "");
            }
            String artist = c.getString(1);
            if (artist != null && (artist.trim().isEmpty() || "<unknown>".equals(artist))) artist = null;
            return new String[] { title, artist };
        } catch (Exception e) { return null; }
    }

    /** Opening MPTree: everything so far is seen, and the note goes. */
    static long markSeen(Context ctx) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, MODE_PRIVATE);
        long before = p.getLong("seen", System.currentTimeMillis() / 1000);
        p.edit().putLong("seen", System.currentTimeMillis() / 1000).apply();
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm != null) nm.cancel(NOTE_ID);
        return before;
    }

    @Override
    public boolean onStartJob(JobParameters params) {
        Context ctx = getApplicationContext();
        long seen = ctx.getSharedPreferences(PREFS, MODE_PRIVATE).getLong("seen", System.currentTimeMillis() / 1000);
        // Its switch is on the Permissions page in Settings.
        if (!MainActivity.shown && ctx.getSharedPreferences(PREFS, MODE_PRIVATE).getBoolean("notes", true)) {
            String[] newest = newestSince(ctx, seen);
            int n = countSince(ctx, seen);
            if (n > 0) notifyNew(ctx, n, newest);
        }
        schedule(ctx);
        return false;
    }

    @Override
    public boolean onStopJob(JobParameters params) { return true; }

    private static void notifyNew(Context ctx, int n, String[] newest) {
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= 26) {
            try { nm.deleteNotificationChannel(OLD_CHANNEL); } catch (Exception ignored) { }
            NotificationChannel ch = new NotificationChannel(CHANNEL, ctx.getString(R.string.channel_new_music), NotificationManager.IMPORTANCE_HIGH);
            ch.setShowBadge(true);
            nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        open.putExtra("mptree_action", "newsongs");
        PendingIntent pi = PendingIntent.getActivity(ctx, 14, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        String title, text;
        if (n == 1 && newest != null && newest[0] != null && !newest[0].isEmpty()) {
            title = newest[1] != null ? newest[0] + " \u00B7 " + newest[1] : newest[0];
            text = ctx.getString(R.string.new_song_sub);
        } else {
            title = ctx.getResources().getQuantityString(R.plurals.new_songs, n, n);
            text = ctx.getString(n == 1 ? R.string.new_songs_sub : R.string.new_songs_play);
        }
        int ground = ground(ctx);
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_owl)
            .setColor(ground)
            .setContentTitle(title)
            .setContentText(text)
            .setNumber(n)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_RECOMMENDATION)
            .setDefaults(NotificationCompat.DEFAULT_SOUND | NotificationCompat.DEFAULT_VIBRATE)
            .setBadgeIconType(NotificationCompat.BADGE_ICON_SMALL)
            .setAutoCancel(true)
            .setContentIntent(pi);
        Bitmap owl = owl(ctx, ground);
        if (owl != null) b.setLargeIcon(owl);
        try { nm.notify(NOTE_ID, b.build()); } catch (SecurityException ignored) { /* notifications not allowed */ }
    }

    /** The app's ground as it was last shown (SystemPlugin keeps it). */
    private static int ground(Context ctx) {
        Integer g = SystemPlugin.groundNow;
        if (g == null) g = ctx.getSharedPreferences(SystemPlugin.START, MODE_PRIVATE).getInt("ground", Color.BLACK);
        return g;
    }

    /** The owl on the app's ground: the white owl on a dark one, the black owl
     *  on a light one. Android rounds it off itself. */
    private static Bitmap owl(Context ctx, int ground) {
        try {
            double lum = (0.299 * Color.red(ground) + 0.587 * Color.green(ground) + 0.114 * Color.blue(ground)) / 255;
            Drawable d = ContextCompat.getDrawable(ctx, lum < 0.5 ? R.drawable.ic_alt_owl_fg : R.drawable.ic_alt_owlink_fg);
            if (d == null) return null;
            int px = Math.round(64 * ctx.getResources().getDisplayMetrics().density);
            Bitmap bm = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
            Canvas cv = new Canvas(bm);
            cv.drawColor(ground | 0xFF000000);
            // The owl is drawn in the middle 60% of its 108-unit icon: a
            // little larger here, so it fills the round.
            int big = Math.round(px * 1.3f), off = (px - big) / 2;
            d.setBounds(off, off, off + big, off + big);
            d.draw(cv);
            return bm;
        } catch (Exception e) { return null; }
    }
}
