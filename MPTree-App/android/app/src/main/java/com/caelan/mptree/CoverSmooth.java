package com.caelan.mptree;

/**
 * A small cover made larger without its pixels and JPEG blocks showing. Many
 * files hold a cover of no more than 180 pixels, and the player shows it at
 * 600 and up: stretched by the page it was all little squares (Caelan, 23
 * Dec). It cannot bring back detail that was never there. Numbers only, no
 * Android, so it can be tried on its own.
 */
final class CoverSmooth {
    private CoverSmooth() {}

    /** The square picture of `n` pixels at `to` pixels. */
    static int[] enlarge(int[] px, int n, int to) {
        float scale = (float) to / n;
        // The blocks' edges, rubbed out a little; more when enlarged more.
        float side = Math.min(0.08f, 0.025f * (scale - 1)), mid = 1 - 2 * side;
        float[][] out = new float[3][];
        for (int c = 0; c < 3; c++) {
            int shift = 16 - 8 * c;
            float[] a = new float[n * n];
            for (int i = 0; i < a.length; i++) a[i] = (px[i] >> shift) & 255;
            a = blur(blur(a, n, side, mid, 1), n, side, mid, n);
            float[] b = grow(a, n, n, to);
            out[c] = grow(b, n, to, to);
        }
        // Edges a little firmer again, against their own surroundings.
        int r = Math.max(1, Math.round(scale * 0.7f));
        int[] made = new int[to * to];
        java.util.Arrays.fill(made, 0xFF000000);
        for (int c = 0; c < 3; c++) {
            float[] a = out[c], soft = box(box(a, to, r, true), to, r, false);
            int shift = 16 - 8 * c;
            for (int i = 0; i < a.length; i++) {
                float d = (a[i] - soft[i]) * 1.1f;
                int v = Math.round(a[i] + Math.max(-22, Math.min(22, d)));
                made[i] |= Math.max(0, Math.min(255, v)) << shift;
            }
        }
        return made;
    }

    private static float[] blur(float[] a, int n, float side, float mid, int step) {
        float[] o = new float[a.length];
        for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) {
            int i = y * n + x, at = step == 1 ? x : y;
            o[i] = a[i] * mid + a[at > 0 ? i - step : i] * side + a[at < n - 1 ? i + step : i] * side;
        }
        return o;
    }

    /** `rows` rows of `n` to rows of `to`, turned on their side, so twice is
     *  both ways. A cubic curve through the pixels. */
    private static float[] grow(float[] a, int n, int rows, int to) {
        float[] o = new float[to * rows];
        for (int x = 0; x < to; x++) {
            float at = (x + 0.5f) * n / to - 0.5f;
            int i = (int) Math.floor(at);
            float t = at - i, t2 = t * t, t3 = t2 * t;
            // Between a soft and a sharp cubic (Mitchell).
            float w0 = (1 - 3 * t + 3 * t2 - t3) / 18 + (-t + 2 * t2 - t3) / 3;
            float w3 = t3 / 18 + (t3 - t2) / 3;
            float w1 = (16 - 36 * t2 + 21 * t3) / 18;
            float w2 = 1 - w0 - w1 - w3;
            int i0 = in(i - 1, n), i1 = in(i, n), i2 = in(i + 1, n), i3 = in(i + 2, n);
            for (int y = 0; y < rows; y++) {
                int l = y * n;
                o[x * rows + y] = a[l + i0] * w0 + a[l + i1] * w1 + a[l + i2] * w2 + a[l + i3] * w3;
            }
        }
        return o;
    }

    private static float[] box(float[] a, int n, int r, boolean across) {
        float[] o = new float[a.length];
        int step = across ? 1 : n, line = across ? n : 1;
        for (int l = 0; l < n; l++) {
            int s = l * line;
            float sum = 0;
            for (int k = -r; k <= r; k++) sum += a[s + in(k, n) * step];
            for (int i = 0; i < n; i++) {
                o[s + i * step] = sum / (2 * r + 1);
                sum += a[s + in(i + r + 1, n) * step] - a[s + in(i - r, n) * step];
            }
        }
        return o;
    }

    private static int in(int i, int n) { return i < 0 ? 0 : Math.min(i, n - 1); }
}
