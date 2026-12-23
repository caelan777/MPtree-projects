package com.caelan.mptree;

/**
 * Which part of a cover is the picture. Downloads often carry the still of a
 * video: a wide picture, or a wide picture with black (or white) bars above
 * and below to make it square, and the bars showed on every row (Caelan,
 * 23 Dec). Numbers only, no Android, so it can be tried on its own.
 */
final class CoverBox {
    private CoverBox() {}

    /** The picture without its bars: { top, bottom } rows, bottom not
     *  included. The whole height when there are none.
     *
     *  Careful on purpose, as plenty of covers are a mark on plain black: only
     *  two bars as high as each other, with between them exactly the shape of a
     *  video (4:3 or 16:9) that is not itself black down both sides. */
    static int[] rows(int[] px, int w, int h) {
        int[] all = { 0, h };
        if (w < 16 || h < 16) return all;
        int kind = plain(px, w, 0, 0, w, 1);
        if (kind == 0) return all;
        int most = Math.round(h * 0.36f), top = 0, end = 0;
        while (top < most && plain(px, w, 0, top, w, 1) == kind) top++;
        while (end < most && plain(px, w, 0, h - 1 - end, w, 1) == kind) end++;
        if (top < h * 0.04f || end < h * 0.04f || Math.abs(top - end) > Math.max(2, h * 0.03f)) return all;
        int tall = h - top - end;
        float shape = (float) w / tall, off = 1.5f / tall + 0.03f;
        if (Math.abs(shape / (4f / 3f) - 1) > off && Math.abs(shape / (16f / 9f) - 1) > off) return all;
        int side = Math.max(1, Math.round(w * 0.03f));
        boolean left = true, right = true;
        for (int x = 0; x < side; x++) {
            left = left && plain(px, w, x, top, 1, tall) == kind;
            right = right && plain(px, w, w - 1 - x, top, 1, tall) == kind;
        }
        if (left && right) return all;
        // The edge itself is a blur of the two: one row in.
        int in = Math.max(1, Math.round(h * 0.004f));
        return new int[] { top + in, h - end - in };
    }

    /** 1: this strip is black all along, 2: white, 0: neither. */
    private static int plain(int[] px, int w, int x, int y, int sw, int sh) {
        int kind = 0;
        int n = Math.max(sw, sh), step = Math.max(1, n / 64), stray = 0, seen = 0;
        for (int i = 0; i < n; i += step) {
            int p = px[(sh > 1 ? y + i : y) * w + (sw > 1 ? x + i : x)];
            int r = (p >> 16) & 255, g = (p >> 8) & 255, b = p & 255;
            int k = Math.max(r, Math.max(g, b)) <= 26 ? 1 : Math.min(r, Math.min(g, b)) >= 238 ? 2 : 0;
            seen++;
            if (kind == 0 && k != 0) kind = k;
            if (k == 0 || k != kind) stray++;
        }
        // A speck from the JPEG does not count.
        return stray * 50 > seen ? 0 : kind;
    }
}
