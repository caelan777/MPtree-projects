package com.caelan.mptree;

import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.view.inputmethod.InputMethodManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;

import androidx.core.splashscreen.SplashScreen;
import androidx.core.splashscreen.SplashScreenViewProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsAnimationCompat;
import java.util.List;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.PluginHandle;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    /** What another app asked for as it opened MPTree, until the app takes it
     *  (SystemPlugin.takeAction). The MPTree TV launcher's Shuffle music button
     *  sends "shuffle": shuffle all songs. */
    static volatile String pendingAction = null;
    /** MPTree is on screen: no note about new music then (NewMusicJob). */
    static volatile boolean shown = false;

    private static void takeActionFrom(Intent intent) {
        if (intent == null) return;
        String action = intent.getStringExtra("mptree_action");
        if (action != null) {
            pendingAction = action;
            intent.removeExtra("mptree_action");
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        takeActionFrom(intent);
    }

    // ── The start ──────────────────────────────────────────────────────────
    // Android's splash used to go as soon as the window had a first frame,
    // which is before the page has one: the mark, black, dark grey, and then
    // the theme (Caelan, 30 Nov). It stays now until the page says its first
    // frame is there, moves its mark onto the page's, and fades.
    private SplashScreenViewProvider splash = null;
    private boolean splashLeaving = false, pageIsReady = false;
    private float markSize;
    /** A page that never says so (an error in it) is shown as it is. */
    private static final long SPLASH_MAX_MS = 3500;
    private final Handler handler = new Handler(Looper.getMainLooper());

    /** The page waits for the splash to be gone before it goes on. */
    private final java.util.ArrayList<Runnable> onSplashGone = new java.util.ArrayList<>();
    /** A start that gets no splash at all is not held up for longer. */
    private static final long NO_SPLASH_MS = 700;

    void pageReady(float size, Runnable gone) {
        markSize = size;
        onSplashGone.add(gone);
        // Two frames for the WebView to draw what the page has.
        handler.postDelayed(() -> { pageIsReady = true; leaveSplash(); }, 50);
        if (splash == null) handler.postDelayed(() -> { if (splash == null) tellSplashGone(); }, splashSeen ? 0 : NO_SPLASH_MS);
    }

    private void tellSplashGone() {
        java.util.ArrayList<Runnable> all = new java.util.ArrayList<>(onSplashGone);
        onSplashGone.clear();
        for (Runnable r : all) r.run();
    }

    // Opened again right after it was swiped away, MPTree is there before its
    // window has finished growing out of its icon and before the bars' sizes
    // are in: the page still moved after it had said where its mark was. The
    // splash's mark was sent to the old place, and there were two marks, one
    // above the other (Caelan's video, 1 Dec). So: not before the window is
    // there, and not before the mark has been in one place for a moment.
    private boolean windowHere = false;
    private static final long PLACE_MAX_MS = 900;
    private static final String WHERE_MARK = "(function(){var e=document.querySelector('[data-start-mark]');if(!e)return null;"
            + "var r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r.width,window.innerWidth]})()";

    /** Something that takes a place: java.util.function needs Android 7. */
    private interface Place { void at(float[] xyw); }

    @Override
    public void onEnterAnimationComplete() {
        super.onEnterAnimationComplete();
        windowHere = true;
    }

    /** Where the page's mark is in the window, once it is the same a few times
     *  in a row; null when it does not come to rest in time. */
    private void findMark(long until, float[] before, int same, Place then) {
        WebView web = bridge != null ? bridge.getWebView() : null;
        if (web == null || SystemClock.uptimeMillis() > until) { then.at(same >= 3 ? before : null); return; }
        web.evaluateJavascript(WHERE_MARK, json -> {
            float[] here;
            try {
                org.json.JSONArray a = new org.json.JSONArray(json);
                float k = web.getWidth() / (float) a.getDouble(3);
                int[] w = new int[2];
                web.getLocationInWindow(w);
                here = new float[] { w[0] + (float) a.getDouble(0) * k, w[1] + (float) a.getDouble(1) * k, (float) a.getDouble(2) * k };
            } catch (Exception notThere) {
                then.at(null);
                return;
            }
            boolean still = before != null && Math.abs(here[0] - before[0]) < 1f && Math.abs(here[1] - before[1]) < 1f;
            int n = still ? same + 1 : 0;
            if (n >= 3 && windowHere) { then.at(here); return; }
            handler.postDelayed(() -> findMark(until, here, n, then), 40);
        });
    }

    /** Android hands its splash over, and it stays on top of the page until
     *  it is taken away. Not only at the start: MPTree coming back from the
     *  background can get one too, when Android has no picture of it left to
     *  show. Only the first one was ever taken away, and any later one stood
     *  there for good: a black screen that answers to nothing (Caelan, 1 Dec,
     *  since 144). */
    private void splashHere(SplashScreenViewProvider p) {
        if (splash != null) dropSplash();
        splash = p;
        splashLeaving = false;
        returning = splashSeen;
        if (splashSeen) {
            // The page is under it, as it was left: no mark to fly to.
            markSize = 0;
            leaveSplash();
        } else if (pageIsReady) {
            leaveSplash();
        } else {
            handler.postDelayed(this::leaveSplash, SPLASH_MAX_MS);
        }
        splashSeen = true;
    }

    private boolean splashSeen = false;
    /** Back from the background, the mark stays a moment longer before it
     *  fades: half a second more than it did (Caelan, 18 Dec). */
    private static final long RETURN_HOLD_MS = 500;
    private boolean returning = false;

    private void leaveSplash() {
        if (splash == null || splashLeaving) return;
        splashLeaving = true;
        final SplashScreenViewProvider p = splash;
        // Never for long, whatever the page answers, or if it does not answer.
        handler.postDelayed(() -> dropSplash(p), PLACE_MAX_MS + 1200);
        if (!pageIsReady || markSize <= 0) { fadeSplash(p, returning ? RETURN_HOLD_MS : 0); return; }
        findMark(SystemClock.uptimeMillis() + PLACE_MAX_MS, null, 0, at -> {
            if (splash != p) return;
            long wait = 0;
            try {
                View icon = p.getIconView();
                if (at != null && icon.getWidth() > 0) {
                    // The mark's share of its drawing (splash_mark.xml); on the
                    // page it is as wide as its box. They are the same size,
                    // give or take. A phone that draws the splash in another
                    // way is not resized: that would be a jump of its own.
                    float scale = at[2] / (icon.getWidth() * 0.36111f);
                    if (scale < 0.9f || scale > 1.1f) scale = 1f;
                    int[] a = new int[2];
                    icon.getLocationInWindow(a);
                    float dx = at[0] - (a[0] + icon.getWidth() / 2f);
                    float dy = at[1] - (a[1] + icon.getHeight() / 2f);
                    // They are both in the middle, give or take the bars.
                    float far = 48 * getResources().getDisplayMetrics().density;
                    if (Math.abs(dx) < far && Math.abs(dy) < far) {
                        icon.animate().translationXBy(dx).translationYBy(dy).scaleX(scale).scaleY(scale).setDuration(120)
                                .setInterpolator(new android.view.animation.DecelerateInterpolator());
                        wait = 140;
                    }
                }
            } catch (Throwable ignored) {
                // Some phones give no icon here: it fades where it is.
            }
            fadeSplash(p, wait);
        });
    }

    private void fadeSplash(SplashScreenViewProvider p, long wait) {
        if (splash != p) return;
        try {
            p.getView().animate().alpha(0f).setStartDelay(wait).setDuration(160).withEndAction(() -> dropSplash(p));
        } catch (Throwable ignored) { }
        // And gone for certain, whatever became of the animation.
        handler.postDelayed(() -> dropSplash(p), wait + 600);
    }

    private void dropSplash() { if (splash != null) dropSplash(splash); }

    private void dropSplash(SplashScreenViewProvider p) {
        // An older one's timer does not take a newer one's place.
        if (splash != p) return;
        splash = null;
        tellSplashGone();
        try { p.remove(); } catch (Exception ignored) {
            // Out of reach at the least, whatever the phone made of it.
            try { p.getView().setVisibility(View.GONE); } catch (Exception gone) { }
        }
    }

    /** Behind the page: its own ground, not black. */
    private void showGround() {
        Integer g = SystemPlugin.groundNow;
        if (g == null) g = getSharedPreferences(SystemPlugin.START, MODE_PRIVATE).getInt("ground", Color.BLACK);
        getWindow().setBackgroundDrawable(new ColorDrawable(g));
        if (bridge != null && bridge.getWebView() != null) bridge.getWebView().setBackgroundColor(g);
    }

    /** Night mode, the screen's size or its turn changed, also while MPTree
     *  was in the background: Capacitor's SystemBars then paints the window
     *  black and takes the phone's light or dark for the bars. They stay as
     *  the app had them. */
    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        boolean status = c.isAppearanceLightStatusBars(), nav = c.isAppearanceLightNavigationBars();
        super.onConfigurationChanged(newConfig);
        c.setAppearanceLightStatusBars(status);
        c.setAppearanceLightNavigationBars(nav);
        showGround();
    }

    // ── A keyboard that is not MPTree's ─────────────────────────────────────
    // Coming back, Android can say for a moment that a keyboard is up: the one
    // of the launcher's search MPTree was opened from, or the one MPTree had
    // when it was left. Capacitor's SystemBars then ends the page above it, and
    // the small player stood in the middle of the screen until the keyboard
    // was gone (Caelan, 30 Nov). While MPTree is away, and for a moment after
    // it is back with nothing to type in, the page does not hear of it. After
    // that it is asked again, so a keyboard that is really there counts.
    private static final long STRAY_MS = 800;
    private boolean away = false;
    private long strayUntil = 0;

    private boolean strayKeyboard() {
        if (away) return true;
        if (SystemClock.uptimeMillis() > strayUntil) return false;
        InputMethodManager imm = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
        return imm == null || !imm.isAcceptingText();
    }

    private void watchKeyboard() {
        // Older Androids cannot leave the keyboard out of what they report.
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return;
        View content = findViewById(android.R.id.content);
        if (content == null) return;
        final int ime = WindowInsetsCompat.Type.ime();
        // The keyboard and the page (Caelan, 16 and 17 Dec): the page used to
        // be made shorter in one go when Android said where the keyboard would
        // end, so everything on it jumped while the keyboard was still on its
        // way, and the page's own bottom inset followed a frame later. Going
        // away it left a white flash, the page drawn anew at its old size.
        // Now the page never changes size for the keyboard. Android's word of
        // it stops here, before Capacitor's SystemBars and the WebView hear of
        // it, and the page is told instead, frame by frame as the keyboard
        // moves, how much of the screen it covers (--mp-kb, index.css). The
        // page makes room for it itself, in step with the keyboard.
        ViewCompat.setOnApplyWindowInsetsListener(content, (v, insets) -> {
            if (!keyboardMoving) tellKeyboard(insets.isVisible(ime) && !strayKeyboard() ? insets : null, false);
            return insets.isVisible(ime)
                    ? new WindowInsetsCompat.Builder(insets).setInsets(ime, Insets.NONE).setVisible(ime, false).build()
                    : insets;
        });
        ViewCompat.setWindowInsetsAnimationCallback(content, new WindowInsetsAnimationCompat.Callback(
                WindowInsetsAnimationCompat.Callback.DISPATCH_MODE_CONTINUE_ON_SUBTREE) {
            @Override
            public void onPrepare(WindowInsetsAnimationCompat a) {
                if ((a.getTypeMask() & ime) == 0) return;
                keyboardMoving = true;
                WindowInsetsCompat before = ViewCompat.getRootWindowInsets(content);
                imeFrom = before != null ? before.getInsets(ime).bottom : 0;
                // Before its first frame: going down, the page lets go of the
                // room it made, so no strip of its ground shows above the
                // falling keys while word of them is on its way (keyboard.ts).
                if (keyboardTold > 0 && bridge != null && bridge.getWebView() != null) {
                    bridge.getWebView().evaluateJavascript("window.mpKeyboardStart&&window.mpKeyboardStart()", null);
                }
            }

            @Override
            public WindowInsetsAnimationCompat.BoundsCompat onStart(WindowInsetsAnimationCompat a, WindowInsetsAnimationCompat.BoundsCompat bounds) {
                if ((a.getTypeMask() & ime) != 0) {
                    // After onPrepare the root insets already stand where the
                    // keyboard will end.
                    WindowInsetsCompat after = ViewCompat.getRootWindowInsets(content);
                    imeTo = after != null && after.isVisible(ime) ? after.getInsets(ime).bottom : 0;
                    imeStartAt = SystemClock.uptimeMillis();
                }
                return bounds;
            }

            @Override
            public WindowInsetsCompat onProgress(WindowInsetsCompat insets, List<WindowInsetsAnimationCompat> running) {
                boolean mine = false;
                for (WindowInsetsAnimationCompat a : running) mine |= (a.getTypeMask() & ime) != 0;
                if (mine && !strayKeyboard()) {
                    WindowInsetsAnimationCompat a = null;
                    for (WindowInsetsAnimationCompat r : running) if ((r.getTypeMask() & ime) != 0) a = r;
                    Integer ahead = a != null ? imeAhead(a) : null;
                    if (ahead != null) tellKeyboardAt(ahead, false);
                    else tellKeyboard(insets, false);
                }
                return insets;
            }

            @Override
            public void onEnd(WindowInsetsAnimationCompat a) {
                if ((a.getTypeMask() & ime) == 0) return;
                keyboardMoving = false;
                WindowInsetsCompat now = ViewCompat.getRootWindowInsets(content);
                tellKeyboard(now != null && now.isVisible(ime) && !strayKeyboard() ? now : null, true);
            }
        });
    }

    // One frame ahead (Caelan, 18 Dec: "het moet perfect zijn"). Word of
    // the keyboard reaches the page a frame after Android draws the keys
    // there, so what rides along with it trailed the keys by that frame:
    // going up the keys covered the player's edge, going down a strip of
    // ground showed. The keyboard's own curve, duration and start are known,
    // so the page is told where the keys will be when its frame shows.
    private int imeFrom = 0, imeTo = 0;
    private long imeStartAt = 0;

    private Integer imeAhead(WindowInsetsAnimationCompat a) {
        android.view.animation.Interpolator curve = a.getInterpolator();
        long dur = a.getDurationMillis();
        // A keyboard that drives its own motion gives no curve: say what is.
        if (curve == null || dur <= 0 || imeStartAt == 0 || imeFrom == imeTo) return null;
        float hz = 60f;
        try {
            android.view.Display d = getWindow().getDecorView().getDisplay();
            if (d != null && d.getRefreshRate() > 1) hz = d.getRefreshRate();
        } catch (Exception ignored) {}
        float t = (SystemClock.uptimeMillis() - imeStartAt + 1000f / hz) / dur;
        if (t >= 1f) return imeTo;
        float f = curve.getInterpolation(Math.max(0f, t));
        return Math.round(imeFrom + (imeTo - imeFrom) * f);
    }

    /** As tellKeyboard, for a keyboard height (in device pixels) worked out
     *  rather than read from insets. */
    private void tellKeyboardAt(int ime, boolean settled) {
        WindowInsetsCompat built = new WindowInsetsCompat.Builder()
                .setInsets(WindowInsetsCompat.Type.ime(), Insets.of(0, 0, 0, ime))
                .setVisible(WindowInsetsCompat.Type.ime(), ime > 0)
                .build();
        tellKeyboard(ime > 0 ? built : null, settled);
    }

    /** The keyboard is moving: its place is told frame by frame. */
    private boolean keyboardMoving = false;
    private int keyboardTold = -1;

    /** How much of the screen the keyboard covers, in CSS pixels; null insets for none. `settled`: it stopped moving, and
     *  the page brings the field being typed in into view. */
    private void tellKeyboard(WindowInsetsCompat insets, boolean settled) {
        if (bridge == null || bridge.getWebView() == null) return;
        WebView web = bridge.getWebView();
        int px = 0;
        if (insets != null) {
            // How much of the page itself the keyboard covers, measured from
            // where the page really ends. On some phones the page ends above
            // the navigation bar (SystemBars pads the WebView), on others it
            // runs under it. 178 left the bar out and 179 counted it in; on a
            // phone where the page ends above the bar, 179 made the page end a
            // bar's height above the keys, and the page's ground showed there
            // as a white line in Playlists and Discover (Caelan, 17 Dec).
            int ime = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom;
            int[] at = new int[2];
            web.getLocationInWindow(at);
            int pageBottom = at[1] + web.getHeight();
            int keysTop = web.getRootView().getHeight() - ime;
            px = Math.max(0, pageBottom - keysTop);
        }
        // In CSS pixels, not rounded: a rounded value could leave a hairline.
        int hundredths = Math.round(px * 100f / getResources().getDisplayMetrics().density);
        if (hundredths == keyboardTold && !settled) return;
        keyboardTold = hundredths;
        String css = String.format(java.util.Locale.US, "%.2f", hundredths / 100f);
        web.evaluateJavascript("window.mpKeyboard&&window.mpKeyboard(" + css + "," + settled + ")", null);
    }

    private void askInsets() {
        View content = findViewById(android.R.id.content);
        if (content != null) ViewCompat.requestApplyInsets(content);
    }

    // ── The mark on coming back ─────────────────────────────────────────────
    // Every return from the background shows the start-up mark for a moment,
    // still, on the app's ground, and fades into the app: whatever the page
    // draws in its first frames back stays under it (Caelan, 11 Dec). Put up
    // as the app leaves the screen, so it is there in the very first frame.
    private static final long COVER_MS = 380, COVER_FADE_MS = 120; // 0.5 s in all (Caelan, 11 Dec)
    private View cover = null;
    private boolean stopped = false;

    private void putCover() {
        if (cover != null) return;
        ViewGroup root = findViewById(android.R.id.content);
        if (root == null) return;
        Integer g = SystemPlugin.groundNow;
        if (g == null) g = getSharedPreferences(SystemPlugin.START, MODE_PRIVATE).getInt("ground", Color.BLACK);
        boolean light = (Color.red(g) * 299 + Color.green(g) * 587 + Color.blue(g) * 114) / 1000 > 140;
        FrameLayout f = new FrameLayout(this);
        f.setBackgroundColor(g);
        f.setClickable(true);
        ImageView mark = new ImageView(this);
        mark.setImageResource(light ? R.drawable.splash_mark_dark : R.drawable.splash_mark);
        mark.setScaleType(ImageView.ScaleType.FIT_CENTER);
        // The splash's own size, so the mark stands where it stood at start-up.
        int px = Math.round(288 * getResources().getDisplayMetrics().density);
        f.addView(mark, new FrameLayout.LayoutParams(px, px, Gravity.CENTER));
        root.addView(f, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        cover = f;
    }

    private void liftCover() {
        final View c = cover;
        if (c == null) return;
        c.animate().alpha(0f).setStartDelay(COVER_MS).setDuration(COVER_FADE_MS).withEndAction(() -> {
            if (cover == c) cover = null;
            ViewGroup parent = (ViewGroup) c.getParent();
            if (parent != null) parent.removeView(c);
        });
    }

    @Override
    public void onStop() {
        super.onStop();
        stopped = true;
        putCover();
    }

    @Override
    public void onStart() {
        super.onStart();
        if (stopped) { stopped = false; liftCover(); }
    }

    @Override
    public void onPause() {
        super.onPause();
        away = true;
        shown = false;
        // While it is still on screen, so the page is whole when it comes back.
        askInsets();
    }

    @Override
    public void onResume() {
        away = false;
        shown = true;
        strayUntil = SystemClock.uptimeMillis() + STRAY_MS;
        super.onResume();
        askInsets();
        handler.postDelayed(this::askInsets, STRAY_MS + 50);
    }

    // Android can take the page's own process away while MPTree is in the
    // background, for memory. The whole app then went down with it, music and
    // all. The page is made again instead; the music plays on.
    private static long lastPageLost = 0;
    private final WebViewListener pageLost = new WebViewListener() {
        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            long now = SystemClock.elapsedRealtime();
            // Twice in a short time is not memory: let it be seen.
            if (lastPageLost > 0 && now - lastPageLost < 20_000) return false;
            lastPageLost = now;
            if (!isFinishing() && !isDestroyed()) handler.post(MainActivity.this::recreate);
            return true;
        }
    };

    @Override
    public void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        dropSplash();
        tellSplashGone();
        super.onDestroy();
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this).setOnExitAnimationListener(this::splashHere);

        registerPlugin(MusicScannerPlugin.class);
        registerPlugin(AudioPlayerPlugin.class);
        registerPlugin(SystemPlugin.class);
        registerPlugin(BillingPlugin.class);
        registerPlugin(AccountPlugin.class);
        registerPlugin(SyncPlugin.class);
        registerPlugin(AdsPlugin.class);
        registerPlugin(BackupPlugin.class);
        super.onCreate(savedInstanceState);
        // No offscreen pre-raster (tried in 161, 9 Dec): it did not stop the
        // flicker on coming back, and drawing tiles outside the screen too
        // leaves the phone less room for them, which is when a page that
        // slides in shows bare tiles for a frame (Caelan, 9 Dec: Songs to
        // Playlists, Settings on Playlists).
        SystemPlugin.groundNow = null;
        showGround();
        watchKeyboard();
        // SystemBars paints the window once more, in a message of its own.
        handler.post(this::showGround);
        if (bridge != null) bridge.addWebViewListener(pageLost);
        takeActionFrom(getIntent());
    }

    /**
     * The remote's search button, on a TV: MPTree searches its own songs by
     * voice instead of Android opening its global search. (Remotes whose
     * microphone button is the Google Assistant button go to the Assistant;
     * the microphone next to the search field in MPTree works on every TV.)
     */
    @Override
    public boolean onSearchRequested() {
        if (bridge != null && SystemPlugin.isTv(this)) {
            PluginHandle h = bridge.getPlugin("System");
            if (h != null && h.getInstance() instanceof SystemPlugin) {
                ((SystemPlugin) h.getInstance()).searchKey();
                return true;
            }
        }
        return super.onSearchRequested();
    }

    // ── MPTree's own volume ─────────────────────────────────────────────────
    // While MPTree is on screen its volume keys work MPTree's bar (VolumeHud
    // in the page) instead of Android's panel: up to 100% the phone's media
    // volume, past it MPTree's own boost to 300% (Loudness.java). In the
    // background, and on a TV, the keys are Android's as always.
    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        int k = e.getKeyCode();
        if ((k == KeyEvent.KEYCODE_VOLUME_UP || k == KeyEvent.KEYCODE_VOLUME_DOWN)
                && bridge != null && !SystemPlugin.isTv(this) && Loudness.usable(this)) {
            PluginHandle h = bridge.getPlugin("System");
            if (h != null && h.getInstance() instanceof SystemPlugin) {
                if (e.getAction() == KeyEvent.ACTION_DOWN) {
                    ((SystemPlugin) h.getInstance()).volumeShown(Loudness.step(this, k == KeyEvent.KEYCODE_VOLUME_UP));
                }
                return true;
            }
        }
        return super.dispatchKeyEvent(e);
    }

    // The navigation bar used to be hidden (immersive mode). It stays now:
    // hidden, it came back over the player on every swipe from the bottom.
    // Capacitor's SystemBars keeps the page clear of it (safe-area insets),
    // and SystemPlugin.setNavBar matches its colour to the theme.
}