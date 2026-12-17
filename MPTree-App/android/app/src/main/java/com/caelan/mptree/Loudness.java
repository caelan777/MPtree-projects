package com.caelan.mptree;

import android.content.Context;
import android.content.SharedPreferences;
import android.media.AudioManager;

/**
 * MPTree's own volume, 0 to 300%, worked by the phone's volume keys while
 * MPTree is on screen (Caelan, 16 Dec, after Lark). Up to 100% it is the
 * phone's media volume, step for step. Past that the phone is all the way up
 * and AudioEngine makes the sound louder itself, in three steps only: 150,
 * 200 and 300% (Caelan, 17 Dec). Down goes the same way back. The page shows the bar (VolumeHud).
 */
final class Loudness {
    private Loudness() {}

    static final String PREFS = "mptree_loudness";
    /** The boost's steps: off, then 150, 200 and 300%. */
    static final float[] LEVELS = { 1f, 1.5f, 2f, 3f };

    /** The nearest step. */
    private static float clamp(float b) {
        float best = LEVELS[0];
        for (float l : LEVELS) if (Math.abs(l - b) < Math.abs(best - b)) best = l;
        return best;
    }
    private static float above(float b) { for (float l : LEVELS) if (l > b + 0.01f) return l; return LEVELS[LEVELS.length - 1]; }
    private static float below(float b) { for (int i = LEVELS.length - 1; i >= 0; i--) if (LEVELS[i] < b - 0.01f) return LEVELS[i]; return LEVELS[0]; }

    /** The boost as it was left, for an engine that starts. */
    static void load(Context c) {
        AudioEngine.boost = clamp(c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getFloat("boost", 1f));
    }

    private static void setBoost(Context c, float b) {
        b = clamp(b);
        AudioEngine.boost = b;
        SharedPreferences.Editor e = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit();
        e.putFloat("boost", b).apply();
    }

    private static AudioManager am(Context c) { return (AudioManager) c.getSystemService(Context.AUDIO_SERVICE); }

    /** Whether MPTree may work the keys: a phone whose volume is fixed keeps its own. */
    static boolean usable(Context c) {
        AudioManager am = am(c);
        return am != null && !am.isVolumeFixed();
    }

    /** Where it is now, 0 to 300. */
    static int percent(Context c) {
        AudioManager am = am(c);
        if (am == null) return 100;
        int cur = am.getStreamVolume(AudioManager.STREAM_MUSIC), max = Math.max(1, am.getStreamMaxVolume(AudioManager.STREAM_MUSIC));
        // Turned down some other way (the shade, a headset): no boost then.
        if (cur < max && AudioEngine.boost > 1f) setBoost(c, 1f);
        return cur < max ? Math.round(cur * 100f / max) : Math.round(100f * AudioEngine.boost);
    }

    /** One press of a volume key. */
    static int step(Context c, boolean up) {
        AudioManager am = am(c);
        if (am == null) return 100;
        int cur = am.getStreamVolume(AudioManager.STREAM_MUSIC), max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
        if (up) {
            if (cur < max) { setBoost(c, 1f); am.setStreamVolume(AudioManager.STREAM_MUSIC, cur + 1, 0); }
            else setBoost(c, above(AudioEngine.boost));
        } else {
            if (cur >= max && AudioEngine.boost > 1f) setBoost(c, below(AudioEngine.boost));
            else if (cur > 0) am.setStreamVolume(AudioManager.STREAM_MUSIC, cur - 1, 0);
        }
        return percent(c);
    }

    /** Dragged on the bar: straight to this, 0 to 300. */
    static int set(Context c, int percent) {
        AudioManager am = am(c);
        if (am == null) return 100;
        int max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
        percent = Math.max(0, Math.min(300, percent));
        if (percent <= 100) {
            setBoost(c, 1f);
            am.setStreamVolume(AudioManager.STREAM_MUSIC, Math.round(percent * max / 100f), 0);
        } else {
            am.setStreamVolume(AudioManager.STREAM_MUSIC, max, 0);
            setBoost(c, percent / 100f);
        }
        return percent(c);
    }
}
