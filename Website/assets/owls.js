/* The owls of the app's welcome pages, on the website.
 *
 * A copy of MPTree-App/src/components/WelcomeOwls.tsx and owlArt.ts (no shared
 * code between the surfaces yet, see CLAUDE.md): the same pixel art and the
 * same 560 ms step, painted on a canvas in whole screen pixels.
 *
 *   canvas[data-owls="hero"]  the white owl in the middle of the record, on a
 *                             portrait screen, standing, facing you.
 *   canvas[data-owls="get"]   both owls beside "Get MPTree": when the box
 *                             scrolls in they walk in from the sides in
 *                             profile, hop, turn to you and stand.
 * Facing you they stand still and blink; with reduced motion they do not walk in.
 */
(function () {
  "use strict";
  var canvases = document.querySelectorAll("canvas[data-owls]");
  if (!canvases.length || !canvases[0].getContext) return;
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function R(d) {
    var out = [], re = /M(\d+) (\d+)h(\d+)v(\d+)/g, m;
    while ((m = re.exec(d))) out.push([+m[1], +m[2], +m[3], +m[4]]);
    return out;
  }
  var F = {
    body: R("M6 5h2v1h-2zM16 5h2v1h-2zM6 6h4v1h-4zM14 6h4v1h-4zM6 7h12v1h-12zM6 8h12v1h-12zM6 9h1v1h-1zM11 9h2v1h-2zM17 9h1v1h-1zM6 10h1v1h-1zM8 10h2v1h-2zM11 10h2v1h-2zM14 10h2v1h-2zM17 10h1v1h-1zM6 11h1v1h-1zM17 11h1v1h-1zM6 12h5v1h-5zM13 12h5v1h-5zM6 13h12v1h-12zM6 14h12v1h-12zM6 15h12v1h-12zM6 16h12v1h-12zM7 17h10v1h-10z"),
    shade: R("M7 9h4v1h-4zM13 9h4v1h-4zM5 11h1v1h-1zM4 12h2v1h-2zM4 13h2v1h-2zM4 14h2v1h-2zM5 15h1v1h-1zM18 11h1v1h-1zM18 12h2v1h-2zM18 13h2v1h-2zM18 14h2v1h-2zM18 15h1v1h-1z"),
    eyes: R("M7 10h1v1h-1zM10 10h1v1h-1zM13 10h1v1h-1zM16 10h1v1h-1zM7 11h4v1h-4zM13 11h4v1h-4z"),
    lids: R("M7 10h1v1h-1zM10 10h1v1h-1zM13 10h1v1h-1zM16 10h1v1h-1z"),
    nose: R("M11 11h2v1h-2zM11 12h2v1h-2z"),
    phones: R("M7 3h10v1h-10zM5 4h2v1h-2zM17 4h2v1h-2zM4 5h1v2h-1zM19 5h1v2h-1zM3 7h3v4h-3zM18 7h3v4h-3z"),
    shadow: R("M6 20h12v1h-12z"),
    trail: R("M8 18h2v1h-2z"),
    lead: R("M14 18h2v1h-2z")
  };
  var S = {
    body: R("M7 12h10v1h-10zM7 13h10v1h-10zM7 14h10v1h-10zM7 15h10v1h-10zM7 16h10v1h-10zM8 17h8v1h-8zM8 8h3v1h-3zM8 9h3v1h-3zM8 10h3v1h-3zM8 11h3v1h-3z"),
    wing: R("M8 12h4v1h-4zM8 13h5v1h-5zM8 14h5v1h-5zM9 15h4v1h-4z"),
    head: R("M9 5h2v1h-2zM9 6h3v1h-3zM8 7h8v1h-8zM8 8h9v1h-9zM8 9h9v1h-9zM8 10h9v1h-9zM8 11h8v1h-8zM14 12h2v1h-2z"),
    brow: R("M13 8h3v1h-3z"),
    eye: R("M13 9h1v1h-1zM15 9h1v1h-1zM13 10h3v1h-3z"),
    lids: R("M13 9h1v1h-1zM15 9h1v1h-1z"),
    beak: R("M16 11h2v1h-2zM16 12h2v1h-2z"),
    phones: R("M10 6h4v1h-4zM9 7h1v1h-1zM8 8h3v1h-3zM8 9h3v1h-3zM8 10h3v1h-3z"),
    shadow: R("M7 20h10v1h-10z"),
    bf: R("M9 18h2v1h-2z"),
    ff: R("M13 18h2v1h-2z")
  };
  var PAPER = { body: "#F7F2E8", shade: "#D8CDB8", eye: "#1D1A15", lid: "#F7F2E8", nose: "#D4502A", beak: "#A63E1F", phones: "#1D1A15", blinkMs: 4400, blinkAt: 0 };
  /* The ink owl is nearly black: on the black page it gets a soft light halo. */
  var INK = { body: "#1D1A15", shade: "#5A5348", eye: "#F7F2E8", lid: "#1D1A15", nose: "#E3A63A", beak: "#E3A63A", blinkMs: 5600, blinkAt: 2100, glow: true };
  var SHADOW = "rgba(255,255,255,0.10)";
  var STEP = 560, ROWS = 19, HEAD = 3, WALK = 4 * STEP;
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function ease(x) { x = clamp01(x); return x * x * (3 - 2 * x); }

  /* One owl into a sprite (24 x 24 units, feet on row 21), so a halo or a
     mirror is one drawImage. side: in profile; flip: facing left. */
  var sprite = document.createElement("canvas"), sx = sprite.getContext("2d");
  function owl(ctx, c, X, Y, D, side, flip, t, alpha) {
    sprite.width = 24 * D; sprite.height = 24 * D;
    var p = still ? 0 : (t % STEP) / STEP;
    var blink = !still && ((t + c.blinkAt) % c.blinkMs) / c.blinkMs, lids = blink !== false && blink >= 0.93 && blink < 0.965;
    function put(rs, color, dx, dy) {
      sx.fillStyle = color;
      for (var i = 0; i < rs.length; i++) {
        var r = rs[i], col = r[0] - 2 + Math.round((dx || 0) * 2) / 2;
        if (flip) col = 22 - col - r[2];
        sx.fillRect(Math.round(col * D), Math.round((r[1] + (dy || 0)) * D), r[2] * D, r[3] * D);
      }
    }
    if (!side) {
      /* Facing you they stand still and only blink (Caelan, 17 Dec). */
      put(F.body, c.body); put(F.shade, c.shade); put(F.eyes, c.eye);
      if (lids) put(F.lids, c.lid);
      put(F.nose, c.nose);
      if (c.phones) put(F.phones, c.phones);
      put(F.trail, c.shade); put(F.lead, c.shade);
    } else {
      var swing = function (a) { return 3 * ease((p - a) / 0.375) - 3 * p; };
      var hx = Math.max(0, 3 * ease(p / 0.4) - 3 * p);
      put(S.body, c.body); put(S.wing, c.shade);
      put(S.head, c.body, hx); put(S.brow, c.shade, hx); put(S.eye, c.eye, hx);
      if (lids) put(S.lids, c.lid, hx);
      put(S.beak, c.beak, hx);
      if (c.phones) put(S.phones, c.phones, hx);
      put(S.bf, c.shade, swing(0.55), -Math.sin(Math.PI * clamp01((p - 0.55) / 0.375)));
      put(S.ff, c.shade, swing(0.2), -Math.sin(Math.PI * clamp01((p - 0.2) / 0.375)));
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    if (c.glow) { ctx.shadowColor = "rgba(255,255,255,0.45)"; ctx.shadowBlur = 1.4 * D; }
    ctx.drawImage(sprite, Math.round(X), Math.round(Y));
    ctx.restore();
  }
  /* The line on the ground. A mirrored owl stands two units further, so its line moves along. */
  function shadow(ctx, X, Y, D, side, alpha, flip) {
    ctx.globalAlpha = alpha; ctx.fillStyle = SHADOW;
    ctx.fillRect(Math.round(X) + ((side ? 5 : 4) + (flip ? 2 : 0)) * D, Math.round(Y) + 20 * D, (side ? 10 : 12) * D, D);
    ctx.globalAlpha = 1;
  }

  function Stage(canvas) {
    var ctx = canvas.getContext("2d"), mode = canvas.getAttribute("data-owls");
    var box = canvas.parentNode, title = mode === "get" ? box.querySelector("h2") : null;
    var W = 0, H = 0, D = 1, left = 0, right = 0, start = -1, visible = false, raf = 0;
    function size() {
      var dpr = window.devicePixelRatio || 1;
      var u = parseFloat(getComputedStyle(canvas).getPropertyValue("--u")) || 4;
      D = Math.max(1, Math.round(u * dpr));
      if (mode === "get") {
        /* The width of the box, the owls' feet on the line under the title's letters. */
        var b = box.getBoundingClientRect(), r = document.createRange();
        r.selectNodeContents(title);
        var tr = r.getBoundingClientRect(), gap = Math.round(14 * dpr);
        W = Math.round(b.width * dpr); H = (ROWS + HEAD + 3) * D;
        canvas.style.width = b.width + "px"; canvas.style.height = H / dpr + "px";
        canvas.style.top = (tr.bottom - b.top - (ROWS + HEAD) * D / dpr + 2) + "px";
        left = Math.round((tr.left - b.left) * dpr) - gap - 21 * D;
        right = Math.round((tr.right - b.left) * dpr) + gap - D;
      } else {
        /* Facing you the art spans sprite columns 1 to 19: 20 units centre it. */
        W = 20 * D; H = (ROWS + HEAD + 3) * D;
        canvas.style.width = W / dpr + "px"; canvas.style.height = H / dpr + "px";
      }
      canvas.width = W; canvas.height = H;
    }
    function paint(t) {
      ctx.clearRect(0, 0, W, H);
      var y = HEAD * D - 2 * D;
      if (mode === "hero") { shadow(ctx, 0, y, D, false, 1); owl(ctx, PAPER, 0, y, D, false, false, t, 1); return; }
      if (start < 0 && !still) return;
      var s = still ? 1e9 : t - start;
      /* Walking in: 12 units, four steps, in profile; then a hop, turning at its top. */
      var off = (1 - clamp01(s / WALK)) * 12 * D, fade = clamp01(s / 300);
      var hs = s - WALK, hop = hs > 0 && hs < 320 ? -2 * D * Math.sin(Math.PI * hs / 320) : 0;
      var side = s < WALK + 160;
      shadow(ctx, left - off, y, D, side, fade); owl(ctx, PAPER, left - off, y + hop, D, side, false, t, fade);
      shadow(ctx, right + off, y, D, side, fade, true); owl(ctx, INK, right + off, y + hop, D, side, true, t + 210, fade);
    }
    function frame(t) {
      raf = 0;
      if (start < 0 && visible && mode === "get") start = t;
      paint(t);
      if (visible && !still) raf = requestAnimationFrame(frame);
    }
    function wake() { if (!raf) raf = requestAnimationFrame(frame); }
    size(); paint(performance.now());
    window.addEventListener("resize", function () { size(); wake(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { size(); wake(); });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) { visible = en[en.length - 1].isIntersecting; if (visible) wake(); },
        { threshold: mode === "get" ? 0.9 : 0 }).observe(canvas);
    } else { visible = true; wake(); }
  }
  for (var i = 0; i < canvases.length; i++) Stage(canvases[i]);
})();
