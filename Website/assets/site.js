/* MPTree website behaviour. Plain JS, no dependencies. */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ── Scroll drives the record ────────────────────────────────────────
   * The disc turns as the page scrolls rather than spinning on its own, so
   * the motion is something the reader causes. Updates are batched into one
   * animation frame per scroll burst to keep it cheap.
   */
  var disc = document.querySelector(".disc");
  if (disc && !reduceMotion) {
    var DEGREES_PER_PIXEL = 0.18;
    var ticking = false;

    function apply() {
      ticking = false;
      var y = window.scrollY || window.pageYOffset || 0;
      disc.style.setProperty("--rot", (y * DEGREES_PER_PIXEL).toFixed(2) + "deg");
    }

    window.addEventListener("scroll", function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(apply);
    }, { passive: true });

    apply();
  }

  /* ── How it looks: Android or Windows ────────────────────────────────
   * Two pictures, one showing. The buttons are tabs in the accessibility
   * sense, so the chosen one is announced as selected.
   */
  var lookTabs = document.querySelectorAll("[data-look]");
  for (var t = 0; t < lookTabs.length; t++) {
    lookTabs[t].addEventListener("click", function () {
      var want = this.getAttribute("data-look");
      for (var k = 0; k < lookTabs.length; k++) {
        var name = lookTabs[k].getAttribute("data-look");
        lookTabs[k].setAttribute("aria-selected", name === want ? "true" : "false");
        var panel = document.getElementById("look-" + name);
        if (panel) panel.hidden = name !== want;
      }
    });
  }

  /* ── Rise into place ─────────────────────────────────────────────────
   * Headings, pictures and rows marked data-reveal start a little lower and
   * transparent, and rise in as they scroll into view, the way the intro's
   * quote does. The class on <html> is set here, so without script nothing
   * is ever hidden.
   */
  var reveal = document.querySelectorAll("[data-reveal]");
  if (reveal.length && "IntersectionObserver" in window && !reduceMotion) {
    document.documentElement.classList.add("reveal");
    var seen = new IntersectionObserver(function (entries) {
      for (var e = 0; e < entries.length; e++) {
        if (entries[e].isIntersecting) { entries[e].target.classList.add("in"); seen.unobserve(entries[e].target); }
      }
    }, { rootMargin: "0px 0px -8% 0px" });
    for (var r = 0; r < reveal.length; r++) seen.observe(reveal[r]);
  }

  /* ── The Download link becomes a store button ───────────────────────
   * Once the hero's store buttons have scrolled away under the top bar, the
   * bar's Download link turns into one: Google Play when the screen stands
   * upright (a phone), the Microsoft Store when it lies down or when the
   * page is on a computer (a mouse), whatever the window's shape.
   * Its width moves from the word to the badge so nothing beside it jumps.
   */
  var bar = document.querySelector(".bar");
  var dl = document.querySelector(".bar-dl");
  var heroCta = document.querySelector(".hero .cta");
  if (bar && dl && heroCta && "IntersectionObserver" in window) {
    var dlText = dl.querySelector(".bar-dl-text");
    var landscape = window.matchMedia("(orientation: landscape)");
    var computer = window.matchMedia("(hover: hover) and (pointer: fine)");
    var playLink = heroCta.querySelector('a[href*="play.google.com"]');
    var msLink = heroCta.querySelector('a[href*="microsoft.com"]');
    var dlHome = { href: dl.getAttribute("href"), target: dl.getAttribute("target") };
    var past = false;
    function badgeWidth(img) { return img.offsetHeight * (img.getAttribute("width") / img.getAttribute("height")); }
    function setDl() {
      var to = !past ? "" : ((landscape.matches || computer.matches) && msLink ? "ms" : (playLink ? "play" : ""));
      bar.classList.toggle("to-play", to === "play");
      bar.classList.toggle("to-ms", to === "ms");
      var img = to ? dl.querySelector(".bar-badge-" + to) : null;
      /* One pixel spare, so a rounded width never shaves the badge's edge. */
      dl.style.width = Math.ceil(img ? badgeWidth(img) + 1 : dlText.offsetWidth) + "px";
      var src = to === "play" ? playLink : to === "ms" ? msLink : null;
      dl.setAttribute("href", src ? src.getAttribute("href") : dlHome.href);
      if (src) {
        dl.setAttribute("target", "_blank"); dl.setAttribute("rel", "noopener");
        dl.setAttribute("aria-label", src.querySelector("img").getAttribute("alt"));
      } else {
        if (dlHome.target) dl.setAttribute("target", dlHome.target); else dl.removeAttribute("target");
        dl.removeAttribute("rel"); dl.removeAttribute("aria-label");
      }
    }
    new IntersectionObserver(function (entries) {
      var en = entries[entries.length - 1];
      past = !en.isIntersecting && en.boundingClientRect.top < 0;
      setDl();
    }, { rootMargin: "-" + bar.offsetHeight + "px 0px 0px 0px" }).observe(heroCta);
    if (landscape.addEventListener) { landscape.addEventListener("change", setDl); computer.addEventListener("change", setDl); }
    window.addEventListener("resize", setDl);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(setDl);
    setDl();
    /* Only now may the width move, so the first paint does not slide. */
    window.requestAnimationFrame(function () { dl.classList.add("can-move"); });
  }

  /* The comment section used to be loaded here, lazily, from Cusdis. Their
   * service returns 521 and their repository is archived, so the whole thing
   * is gone. Nothing on the site loads from a third party any more. */
})();
