import { useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Ads } from "../plugins";
import { NATIVE_UNIT, usePro } from "../pro";
import type { T } from "../themes";

// ─── THE AD ON DISCOVER ──────────────────────────────────────────────────────
// One native ad under Popular this week, for people without Pro. The page
// leaves a gap for it; Android draws the ad itself (AdsPlugin.loadNative) and
// it follows the gap as the page scrolls. A native view always sits above the
// page, so what floats over the page (`data-over-ad`: the header card, the
// small player, a note) is cut out of the ad, in its own place and shape, every
// frame. It was cut at a height told by the app instead: that height was the
// open header's and the small player's even when both were gone, and the ad
// was chopped off in the middle of the page (Caelan, 23 Dec). Anything else
// over the gap (a sheet, the song card) hides the ad.

const HEIGHT = 312;

const hex = (c: string, fallback: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : fallback);

export function DiscoverAd({ active, T }: {
  /** Discover is the page on show, with no list or card over its home. */
  active: boolean;
  T: T;
}) {
  const pro = usePro();
  const can = !pro && NATIVE_UNIT !== "" && Capacitor.getPlatform() === "android";
  const [loaded, setLoaded] = useState(false);
  const gap = useRef<HTMLDivElement | null>(null);

  // Asked for once Discover is first shown, and again after Pro is lost.
  useEffect(() => {
    if (!can || !active || loaded) return;
    let gone = false;
    Ads.loadNative({
      adUnitId: NATIVE_UNIT,
      colours: {
        text: hex(T.text, "#ffffff"), muted: hex(T.muted, "#9a9a9a"), card: hex(T.card, "#141414"),
        border: hex(T.border, "#2a2a2a"), accent: hex(T.accent, "#ffffff"), onAccent: hex(T.playBtnFg, "#000000"),
      },
    }).then(r => { if (!gone) setLoaded(r.loaded); }).catch(() => {});
    return () => { gone = true; };
  }, [can, active, loaded, T]);

  // Pro bought: the ad goes for good.
  useEffect(() => {
    if (pro && loaded) Ads.destroyNative().catch(() => {}).then(() => setLoaded(false));
  }, [pro, loaded]);

  // Follows the gap every frame while the page is up, telling Android only
  // when something moved.
  useEffect(() => {
    if (!loaded) return;
    if (!active) { Ads.placeNative({ visible: false }).catch(() => {}); return; }
    let raf = 0, last = "";
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const el = gap.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const bottom = window.innerHeight;
      // [x, y, width, height, corner] of all that floats over the page.
      let top = 0;
      const holes: number[][] = [];
      for (const over of document.querySelectorAll<HTMLElement>("[data-over-ad]")) {
        const b = over.getBoundingClientRect();
        if (!b.width || !b.height) continue;
        // Over the open header is the status bar, and the hat: no ad there.
        if (over.dataset.overAd === "top" && b.width > window.innerWidth / 2) top = b.top + b.height / 2;
        const round = getComputedStyle(over).borderTopLeftRadius;
        // While the header folds it is a mix: "calc(20% + 13px)".
        const part = (unit: string) => parseFloat(round.match(new RegExp(`([\\d.]+)${unit}`))?.[1] ?? "0");
        const corner = part("%") / 100 * Math.min(b.width, b.height) + part("px");
        holes.push([b.left, b.top, b.width, b.height, Math.min(corner, b.width / 2, b.height / 2)].map(n => Math.round(n * 10) / 10));
      }
      const from = Math.max(r.top, top), to = Math.min(r.bottom, bottom);
      let visible = to - from > 4 && !document.hidden;
      if (visible) {
        for (const f of [0.08, 0.5, 0.92]) {
          const hit = document.elementFromPoint(r.left + r.width / 2, from + (to - from) * f);
          if (!hit || !(el.contains(hit) || hit.closest("[data-over-ad]"))) { visible = false; break; }
        }
      }
      const key = visible ? `${[r.left, r.top, r.width, top, bottom].map(Math.round)}|${holes}` : "hidden";
      if (key === last) return;
      last = key;
      Ads.placeNative(visible
        ? { visible: true, x: r.left, y: r.top, w: r.width, h: r.height, clipTop: top, clipBottom: bottom, holes }
        : { visible: false }).catch(() => {});
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); Ads.placeNative({ visible: false }).catch(() => {}); };
  }, [loaded, active]);

  if (!loaded) return null;
  // The ad's own ground, so the page never shows a hole where the ad is cut.
  return <div ref={gap} aria-hidden="true" style={{ height: HEIGHT, margin: "18px 16px 0", boxSizing: "border-box", borderRadius: 16, background: T.card, border: `1px solid ${T.border}` }} />;
}
