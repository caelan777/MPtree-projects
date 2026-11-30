package com.caelan.mptree;

import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.View;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;

import androidx.core.splashscreen.SplashScreen;
import androidx.core.splashscreen.SplashScreenViewProvider;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.PluginHandle;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    /** What another app asked for as it opened MPTree, until the app takes it
     *  (SystemPlugin.takeAction). The MPTree TV launcher's Shuffle music button
     *  sends "shuffle": shuffle all songs. */
    static volatile String pendingAction = null;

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
    private float markX, markY, markSize;
    /** A page that never says so (an error in it) is shown as it is. */
    private static final long SPLASH_MAX_MS = 3500;
    private final Handler handler = new Handler(Looper.getMainLooper());

    void pageReady(float x, float y, float size) {
        markX = x; markY = y; markSize = size;
        // Two frames for the WebView to draw what the page has.
        handler.postDelayed(() -> { pageIsReady = true; leaveSplash(); }, 50);
    }

    private void leaveSplash() {
        if (splash == null || splashLeaving) return;
        splashLeaving = true;
        final SplashScreenViewProvider p = splash;
        final View v = p.getView();
        long wait = 0;
        try {
            View icon = p.getIconView();
            WebView web = bridge != null ? bridge.getWebView() : null;
            if (pageIsReady && markSize > 0 && web != null && icon.getWidth() > 0) {
                // The mark's share of its drawing (splash_mark.xml); on the
                // page it is as wide as its box. They are the same size, give
                // or take. A phone that draws the splash in another way is
                // not resized: that would be a jump of its own.
                float d = getResources().getDisplayMetrics().density;
                float scale = markSize * d / (icon.getWidth() * 0.36111f);
                if (scale < 0.9f || scale > 1.1f) scale = 1f;
                int[] a = new int[2], b = new int[2];
                icon.getLocationInWindow(a);
                web.getLocationInWindow(b);
                float dx = b[0] + markX * d - (a[0] + icon.getWidth() / 2f);
                float dy = b[1] + markY * d - (a[1] + icon.getHeight() / 2f);
                icon.animate().translationXBy(dx).translationYBy(dy).scaleX(scale).scaleY(scale).setDuration(120)
                        .setInterpolator(new android.view.animation.DecelerateInterpolator());
                wait = 100;
            }
        } catch (Throwable ignored) {
            // Some phones give no icon here: it fades where it is.
        }
        v.animate().alpha(0f).setStartDelay(wait).setDuration(160).withEndAction(this::dropSplash);
        // And gone for certain, whatever became of the animation.
        handler.postDelayed(this::dropSplash, wait + 600);
    }

    private void dropSplash() {
        if (splash == null) return;
        try { splash.remove(); } catch (Exception ignored) { }
        splash = null;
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
        super.onDestroy();
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this).setOnExitAnimationListener(p -> {
            splash = p;
            if (pageIsReady) leaveSplash();
            else handler.postDelayed(this::leaveSplash, SPLASH_MAX_MS);
        });

        registerPlugin(MusicScannerPlugin.class);
        registerPlugin(AudioPlayerPlugin.class);
        registerPlugin(SystemPlugin.class);
        registerPlugin(BillingPlugin.class);
        registerPlugin(AccountPlugin.class);
        registerPlugin(SyncPlugin.class);
        registerPlugin(AdsPlugin.class);
        registerPlugin(BackupPlugin.class);
        super.onCreate(savedInstanceState);
        SystemPlugin.groundNow = null;
        showGround();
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

    // The navigation bar used to be hidden (immersive mode). It stays now:
    // hidden, it came back over the player on every swipe from the bottom.
    // Capacitor's SystemBars keeps the page clear of it (safe-area insets),
    // and SystemPlugin.setNavBar matches its colour to the theme.
}