package com.caelan.mptree;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;

/** A cover out of a file, made to fill a square: its bars cut off (CoverBox)
 *  and the middle kept of what is wider or taller. The file is not changed. */
final class CoverArt {
    private CoverArt() {}

    /** Decoded no larger than it needs to be, but with its short side, which is
     *  what a square keeps, never made smaller than this. Null when it is not a
     *  picture. */
    static Bitmap decode(byte[] raw, int shortPx) {
        BitmapFactory.Options bounds = new BitmapFactory.Options();
        bounds.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(raw, 0, raw.length, bounds);
        int sample = 1;
        while (Math.min(bounds.outWidth, bounds.outHeight) / (sample * 2) >= shortPx) sample *= 2;
        BitmapFactory.Options opts = new BitmapFactory.Options();
        opts.inSampleSize = sample;
        return BitmapFactory.decodeByteArray(raw, 0, raw.length, opts);
    }

    /** The same bitmap when nothing has to go; otherwise a new one, and the
     *  one given is let go. square false: only the bars. */
    static Bitmap fit(Bitmap from, boolean square) {
        if (from == null) return null;
        try {
            int w = from.getWidth(), h = from.getHeight();
            Bitmap readable = from.getConfig() == Bitmap.Config.HARDWARE ? from.copy(Bitmap.Config.ARGB_8888, false) : from;
            if (readable == null) return from;
            int[] rows;
            // Looked at small: the bars are as clear there, at a fraction of the work.
            float f = Math.min(1f, 200f / Math.max(w, h));
            int sw = Math.max(1, Math.round(w * f)), sh = Math.max(1, Math.round(h * f));
            Bitmap small = f < 1f ? Bitmap.createScaledBitmap(readable, sw, sh, true) : readable;
            int[] px = new int[sw * sh];
            small.getPixels(px, 0, sw, 0, 0, sw, sh);
            rows = CoverBox.rows(px, sw, sh);
            if (small != readable) small.recycle();
            int top = Math.round(rows[0] * (float) h / sh), bottom = Math.min(h, Math.round(rows[1] * (float) h / sh));
            int x = 0, y = top, cw = w, ch = bottom - top;
            if (square && Math.abs(cw - ch) > Math.max(cw, ch) * 0.02f) {
                int side = Math.min(cw, ch);
                x = (cw - side) / 2; y = top + (ch - side) / 2;
                cw = side; ch = side;
            }
            if (cw == w && ch == h) { if (readable != from) readable.recycle(); return from; }
            Bitmap out = Bitmap.createBitmap(readable, x, y, cw, ch);
            if (readable != from) readable.recycle();
            if (out != from) from.recycle();
            return out;
        } catch (Throwable e) {
            return from;
        }
    }

    /** A small square cover at the size the player shows it (CoverSmooth). */
    private static Bitmap sharper(Bitmap from) {
        int n = from.getWidth(), to = 720;
        if (n < 48 || n >= 600 || Math.abs(from.getHeight() - n) > n * 0.02f) return from;
        try {
            // A pixel or two off square: the same number both ways.
            n = Math.min(n, from.getHeight());
            int[] px = new int[n * n];
            Bitmap soft = from.getConfig() == Bitmap.Config.ARGB_8888 ? from : from.copy(Bitmap.Config.ARGB_8888, false);
            soft.getPixels(px, 0, n, 0, 0, n, n);
            if (soft != from) soft.recycle();
            // See-through anywhere: left as it is, it would come out black.
            for (int p : px) if ((p >>> 24) < 250) return from;
            Bitmap out = Bitmap.createBitmap(CoverSmooth.enlarge(px, n, to), to, to, Bitmap.Config.ARGB_8888);
            from.recycle();
            return out;
        } catch (Throwable e) {
            return from;
        }
    }

    /** The picture as it is in the file when it already fits, else a JPEG of
     *  the part that counts. */
    static byte[] fit(byte[] raw, boolean square) {
        Bitmap look = decode(raw, 720);
        if (look == null) return raw;
        int w = look.getWidth(), h = look.getHeight();
        Bitmap out = fit(look, square);
        if (square) out = sharper(out);
        try {
            if (out.getWidth() == w && out.getHeight() == h) return raw;
            java.io.ByteArrayOutputStream to = new java.io.ByteArrayOutputStream();
            out.compress(Bitmap.CompressFormat.JPEG, 93, to);
            return to.toByteArray();
        } finally {
            out.recycle();
        }
    }
}
