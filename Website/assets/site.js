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

  /* ── The thin line under the top bar ─────────────────────────────────
   * It fills as the page is read, the way the intro's line fills.
   */
  var bar = document.querySelector(".bar");
  if (bar && !reduceMotion) {
    var lineEl = document.createElement("span");
    lineEl.className = "bar-line";
    lineEl.setAttribute("aria-hidden", "true");
    bar.appendChild(lineEl);
    var lineTick = false;
    function read() {
      lineTick = false;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      lineEl.style.setProperty("--read", max > 0 ? Math.min(1, window.scrollY / max).toFixed(4) : "0");
    }
    window.addEventListener("scroll", function () {
      if (lineTick) return;
      lineTick = true;
      window.requestAnimationFrame(read);
    }, { passive: true });
    read();
  }

  /* The comment section used to be loaded here, lazily, from Cusdis. Their
   * service returns 521 and their repository is archived, so the whole thing
   * is gone. Nothing on the site loads from a third party any more. */
})();
