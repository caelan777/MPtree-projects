import React, { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { isDarkPalette, type T } from "../themes";
import { t } from "../i18n";
import { Logo } from "./Logo";
import { SpinningDisc } from "./SpinningDisc";
import { SnowFall, ChristmasHat, XmasIcon } from "./XmasArt";
import { LOCK_RED } from "./lockRed";
import { XMAS, setArrival, askXmasReveal } from "../xmas";
import { preparePresentSounds, presentPaperSound, presentChimesSound } from "../sfx";

// ─── THE CHRISTMAS PRESENT, ON SCREEN ────────────────────────────────────────
// What xmas.ts keeps, as the app shows it: the present as a popup over the
// songs, the unwrapping, and snow over the app.
//
// The unwrapping (Caelan, 3 Dec): a 3D present pops up over the songs; held
// down it shakes harder and harder until it bursts open (Later puts it off
// until MPTree is opened again). The lid flies off and five things come out, the red record, the green one, the
// hat on the mark, snow in the app and the Christmas icon. The green record,
// the snow and the icon wear a red lock without Pro, and say they are there
// until 26 December only (the limited edition, xmas.ts). OK sends them into the real app, not a drawing of it:
// Settings comes up and they fly into its Personalise row, Personalise opens
// and they fly on into the Christmas tile, and Christmas opens out of it the
// way a tap on the tile opens it. It ends in Personalise, on Christmas.

const BOUNCE = "cubic-bezier(0.34,1.56,0.64,1)";
/** How long Settings takes to come up under the present, with room for a
 *  slow phone: mounting it is the costly part. */
const SETTLE_MS = 450;

// ─── The present in 3D ───────────────────────────────────────────────────────
// A wrapped box drawn with CSS 3D (Caelan, 3 Dec: "a 3D present you hold,
// it shakes and opens"). Six faces for the box, five for the lid, a ribbon
// across every face and a bow that turns to face you. `lid` and `box` are
// handed out so the hold can shake them without a render per frame.

const GW = 128, GH = 92, GD = 128, LH = 26, LO = 8;

function face(w: number, h: number, transform: string, bg: string): CSSProperties {
  return { position: "absolute", left: -w / 2, top: -h / 2, width: w, height: h, transform, background: bg, backfaceVisibility: "hidden" };
}
/** A red side with a snow-white ribbon down its middle. */
const ribbon = (shade: string, across = false) =>
  `linear-gradient(${across ? 0 : 90}deg, ${shade} 0 43%, ${XMAS.snow} 43% 57%, ${shade} 57%)`;
/** The top of a box: the ribbon both ways. */
const cross = (shade: string) =>
  `linear-gradient(90deg, transparent 0 43%, ${XMAS.snow} 43% 57%, transparent 57%), linear-gradient(0deg, ${shade} 0 43%, ${XMAS.snow} 43% 57%, ${shade} 57%)`;

const FRONT = XMAS.red, SIDE = "#a3141f", TOP = "#de3443", DARK = "#7c0d18";

function Gift3D({ boxRef, lidRef, open }: { boxRef: React.Ref<HTMLDivElement>; lidRef: React.Ref<HTMLDivElement>; open: boolean }) {
  const lidY = -GH / 2 - LH / 2 + 4;
  return (
    <div style={{ width: 0, height: 0, position: "relative", perspective: 900, perspectiveOrigin: "50% -40%" }}>
      <div ref={boxRef} style={{ position: "absolute", transformStyle: "preserve-3d", transform: "rotateX(-20deg) rotateY(-34deg)" }}>
        {/* The box */}
        <div style={face(GW, GH, `translateZ(${GD / 2}px)`, ribbon(FRONT))} />
        <div style={face(GW, GH, `rotateY(180deg) translateZ(${GD / 2}px)`, ribbon(DARK))} />
        <div style={face(GD, GH, `rotateY(90deg) translateZ(${GW / 2}px)`, ribbon(SIDE))} />
        <div style={face(GD, GH, `rotateY(-90deg) translateZ(${GW / 2}px)`, ribbon(SIDE))} />
        <div style={face(GW, GD, `rotateX(-90deg) translateZ(${GH / 2}px)`, DARK)} />
        {/* What is inside, glowing, seen once the lid lifts */}
        <div style={{ ...face(GW - 4, GD - 4, `rotateX(90deg) translateZ(${GH / 2 - 2}px)`, `radial-gradient(circle, #fff6d8 0%, ${XMAS.gold} 45%, ${DARK} 100%)`), backfaceVisibility: "visible" }} />
        {/* The lid */}
        <div ref={lidRef} style={{ position: "absolute", transformStyle: "preserve-3d", transform: `translateY(${lidY}px)`,
          transition: open ? "transform 0.8s cubic-bezier(0.2,1.1,0.5,1), opacity 0.4s ease-in 0.45s" : "none",
          ...(open ? { transform: `translateY(${lidY - 320}px) translateX(70px) rotateZ(38deg) rotateX(30deg)`, opacity: 0 } : null) }}>
          <div style={face(GW + LO * 2, LH, `translateZ(${GD / 2 + LO}px)`, ribbon(FRONT))} />
          <div style={face(GW + LO * 2, LH, `rotateY(180deg) translateZ(${GD / 2 + LO}px)`, ribbon(DARK))} />
          <div style={face(GD + LO * 2, LH, `rotateY(90deg) translateZ(${GW / 2 + LO}px)`, ribbon(SIDE))} />
          <div style={face(GD + LO * 2, LH, `rotateY(-90deg) translateZ(${GW / 2 + LO}px)`, ribbon(SIDE))} />
          <div style={face(GW + LO * 2, GD + LO * 2, `rotateX(90deg) translateZ(${LH / 2}px)`, cross(TOP))} />
          {/* The bow, turned to face you */}
          <div style={{ position: "absolute", left: -46, top: -LH / 2 - 52, width: 92, height: 56, transform: "rotateY(34deg) rotateX(20deg)", transformOrigin: "50% 100%" }}>
            <svg width="92" height="56" viewBox="0 0 92 56" aria-hidden="true" style={{ display: "block", overflow: "visible" }}>
              <path d="M46 50C30 18 4 10 6 32c1 14 22 18 40 18z" fill={XMAS.snow} />
              <path d="M46 50C62 18 88 10 86 32c-1 14-22 18-40 18z" fill="#e9e1d1" />
              <path d="M46 50C34 26 16 22 16 34c0 8 14 12 30 16z" fill="#d8cdb8" opacity=".55" />
              <path d="M46 50C58 26 76 22 76 34c0 8-14 12-30 16z" fill="#c9bea8" opacity=".55" />
              <ellipse cx="46" cy="48" rx="9" ry="8" fill={XMAS.snow} />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Snow over the app ───────────────────────────────────────────────────────

/** Snow over the whole app, behind the songs and the buttons. Grey on a
 *  light colour, where white would not be seen. */
export function AppSnow({ light, covered = false, strength = 1 }: { light: boolean; covered?: boolean; strength?: number }) {
  // While the big player grows over the app and stays open, the snow behind
  // it fades out and is taken off the screen: a layer moving under a layer
  // that moves flickered on some phones (Caelan, 6 Dec). Back once it shrinks.
  return <SnowFall amount={28} size={2.4} speed={16} dark={light} freeze background fade={(light ? 0.5 : 0.9) * strength}
    style={{ position: "fixed", zIndex: -1, contain: "strict", transform: "translateZ(0)",
      opacity: covered ? 0 : 1, visibility: covered ? "hidden" : "visible",
      transition: covered ? "opacity 0.15s linear, visibility 0s linear 0.15s" : "opacity 0.3s linear 0.1s" }} />;
}

// ─── The unwrapping ──────────────────────────────────────────────────────────
// Drawn on a 390 by 844 stage scaled to the screen, so it is the same on every
// phone and in a screen recording. The flights into the app are measured on
// the real screen and turned into the stage's own units.

type Point = { x: number; y: number };
type Item = {
  id: "red" | "green" | "hat" | "snow" | "icon"; x: number; y: number; w: number; h: number; label: string;
  /** Wears the red lock: Pro is not there. */
  locked: boolean;
  /** Part of the limited edition. */
  limited: boolean;
};

/** 0 shut, 1 lid off, 2 out, 3 seen with OK, 4 into the app. */
type Step = 0 | 1 | 2 | 3 | 4;

/** Waits for an element to be on screen, a frame at a time, up to `ms`. */
function waitFor(selector: string, ms: number, then: (el: HTMLElement | null) => void): () => void {
  const until = performance.now() + ms;
  let id = 0;
  const look = () => {
    const el = document.querySelector<HTMLElement>(selector);
    const r = el?.getBoundingClientRect();
    if (el && r && r.width > 0 && r.top >= 0 && r.bottom <= window.innerHeight + 1) { then(el); return; }
    if (performance.now() > until) { then(null); return; }
    id = requestAnimationFrame(look);
  };
  id = requestAnimationFrame(look);
  return () => cancelAnimationFrame(id);
}
const centre = (el: HTMLElement): Point => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};
/** A little bounce on something of the app's, as if it were tapped. */
const bump = (el: HTMLElement, to: number) => el.animate(
  [{ transform: "scale(1)" }, { transform: `scale(${to})`, offset: 0.4 }, { transform: "scale(1)" }],
  { duration: 460, easing: "ease-out" },
);

const Lock = ({ T, size = 34 }: { T: T; size?: number }) => (
  <span aria-hidden="true" style={{
    position: "absolute", right: -6, bottom: -6, width: size, height: size, borderRadius: size / 2, background: T.sheetBg, border: `1px solid ${T.border}`,
    display: "grid", placeItems: "center", color: LOCK_RED, boxShadow: "0 4px 12px rgba(0,0,0,0.3)", zIndex: 2,
  }}>
    <svg width={size * 0.5} height={size * 0.5} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
  </span>
);

export function PresentUnwrap({ T, pro, onOpened, onSettings, onPersonalise, onDone, onLater, idleRef }: {
  T: T;
  pro: boolean;
  /** "Later": the popup goes, the present stays wrapped. */
  onLater: () => void;
  /** True while it is still the popup, so Android's back can mean Later. */
  idleRef?: React.MutableRefObject<boolean>;
  /** The lid is off: the present is theirs. */
  onOpened: () => void;
  /** OK: Settings comes up, for the things to fly into Personalise. */
  onSettings: () => void;
  /** They are in the Personalise row: Personalise opens. */
  onPersonalise: () => void;
  /** All done, Christmas is opening in Personalise. */
  onDone: () => void;
}) {
  const [k, setK] = useState<Step>(0);
  const [win, setWin] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const m = () => setWin({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", m);
    return () => window.removeEventListener("resize", m);
  }, []);
  const scale = Math.min(win.w / 390, win.h / 844);
  // Its two sounds, ready before they are needed (sfx.ts).
  useEffect(() => { preparePresentSounds(); }, []);

  const stage = useRef<HTMLDivElement>(null);
  const els = useRef<(HTMLDivElement | null)[]>([]);
  const timers = useRef<number[]>([]);
  const stops = useRef<(() => void)[]>([]);
  const done = useRef(false);
  const going = useRef(false);
  const later =(ms: number, fn: () => void) => { timers.current.push(window.setTimeout(fn, ms)); };
  useEffect(() => () => {
    timers.current.forEach(clearTimeout);
    stops.current.forEach(s => s());
    setArrival("none");
  }, []);

  // Two records on top, the hat, the icon and the snow under them.
  const items: Item[] = [
    { id: "red", x: 105, y: 300, w: 140, h: 140, label: t("Christmas Red"), locked: false, limited: false },
    { id: "green", x: 285, y: 300, w: 140, h: 140, label: t("Christmas Green"), locked: !pro, limited: true },
    { id: "hat", x: 72, y: 540, w: 104, h: 104, label: t("A hat on the logo"), locked: false, limited: false },
    { id: "icon", x: 195, y: 540, w: 92, h: 92, label: t("Christmas icon"), locked: !pro, limited: true },
    { id: "snow", x: 318, y: 540, w: 92, h: 124, label: t("Snow in the app"), locked: !pro, limited: true },
  ];
  /** Where a row's names start: under the tallest thing in it. */
  const labelTop = (it: Item) => (it.y < 400 ? 300 + 70 + 14 : 540 + 62 + 12);
  const CX = 195, CY = 440;

  /** A point on the screen, in the stage's units. */
  const onStage = (p: Point): Point => {
    const r = stage.current!.getBoundingClientRect();
    return { x: (p.x - r.left) / scale, y: (p.y - r.top) / scale };
  };
  const move = (it: Item, p: Point, s: number) => `translate(${(p.x - it.x).toFixed(1)}px, ${(p.y - it.y).toFixed(1)}px) scale(${s})`;

  const finish = (at: Point | null) => {
    if (done.current) return;
    done.current = true;
    if (at) askXmasReveal(at);
    onDone();
  };

  const start = () => {
    if (k !== 0) return;
    navigator.vibrate?.(12);
    presentPaperSound();
    onOpened();
    setK(1);
    later(620, () => { setK(2); presentChimesSound(); });
    later(620 + 1350, () => setK(3));
  };

  useEffect(() => { if (idleRef) idleRef.current = k === 0; }, [idleRef, k]);

  // Hold to open: the longer the hold, the harder it shakes. Let go early
  // and it settles back. Drawn straight onto the box, not through React.
  const box = useRef<HTMLDivElement>(null);
  const lid = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const hold = useRef({ down: false, p: 0, raf: 0, last: 0, buzz: 0 });
  const HOLD_MS = 1300;
  const tick = (now: number) => {
    const h = hold.current;
    const dt = h.last ? now - h.last : 16;
    h.last = now;
    h.p = Math.max(0, Math.min(1, h.p + (h.down ? dt / HOLD_MS : -dt / (HOLD_MS / 2.5))));
    const p = h.p, a = p * p;
    const jx = Math.sin(now * 0.071) * 7 * a, jy = Math.sin(now * 0.113 + 1) * 4 * a, jr = Math.sin(now * 0.093 + 2) * 6 * a;
    if (box.current) box.current.style.transform = `translate(${jx.toFixed(1)}px, ${jy.toFixed(1)}px) rotateZ(${jr.toFixed(1)}deg) rotateX(-20deg) rotateY(${(-34 + p * 10).toFixed(1)}deg) scale(${(1 + p * 0.1).toFixed(3)})`;
    if (lid.current && k === 0) lid.current.style.transform = `translateY(${(-GH / 2 - LH / 2 + 4 - a * 14).toFixed(1)}px) rotateZ(${(jr * 0.6).toFixed(1)}deg)`;
    if (bar.current) bar.current.style.transform = `scaleX(${p.toFixed(3)})`;
    if (h.down && now - h.buzz > 260 - 180 * p) { h.buzz = now; navigator.vibrate?.(Math.round(6 + 14 * p)); }
    if (p >= 1) { h.down = false; h.raf = 0; start(); return; }
    if (h.down || p > 0) h.raf = requestAnimationFrame(tick); else { h.raf = 0; h.last = 0; }
  };
  const press = (down: boolean) => {
    if (k !== 0) return;
    const h = hold.current;
    h.down = down;
    if (!h.raf) { h.last = 0; h.raf = requestAnimationFrame(tick); }
  };
  useEffect(() => () => cancelAnimationFrame(hold.current.raf), []);

  // Into the Personalise row of the real Settings.
  const intoSettings = () => {
    if (k !== 3 || going.current) return;
    going.current = true;
    // Settings opens first, under the present's own ground, and the ground
    // goes only once it is up: opening it as the ground faded made one
    // stutter and a sheet sliding through a fade (Caelan, 6 Dec: it flickers).
    onSettings();
    later(SETTLE_MS, () => setK(4));
    later(SETTLE_MS + 520, () => {
      const row = document.querySelector<HTMLElement>('[data-xmas-to="personalise"]');
      if (!row) { intoPersonalise(null); return; }
      const to = onStage(centre(row));
      const flights = items.map((it, i) => {
        const el = els.current[i];
        if (!el) return null;
        const mid = { x: (it.x + to.x) / 2 + (i % 2 ? 30 : -30), y: Math.min(it.y, to.y) - 90 };
        return el.animate([
          { transform: "none" },
          { transform: move(it, mid, 0.55), offset: 0.5 },
          { transform: move(it, to, 0.06) },
        ], { duration: 900, delay: i * 90, easing: "cubic-bezier(0.45, 0, 0.6, 1)", fill: "forwards" });
      });
      Promise.all(flights.map(f => f?.finished)).then(() => {
        bump(row, 1.04);
        navigator.vibrate?.(8);
        later(260, () => intoPersonalise(to));
      }).catch(() => {});
    });
  };

  // Personalise opens; from where they went in, they fly on into Christmas.
  const intoPersonalise = (from: Point | null) => {
    setArrival("coming");
    onPersonalise();
    stops.current.push(waitFor("[data-xmas-tile]", 3000, tile => {
      if (!tile) { finish(null); return; }
      later(420, () => {
        const at = centre(tile);
        const to = onStage(at);
        const src = from ?? { x: 195, y: 700 };
        const flights = items.map((it, i) => {
          const el = els.current[i];
          if (!el) return null;
          const out = { x: src.x + (i - (items.length - 1) / 2) * 40, y: src.y - 80 };
          const mid = { x: (out.x + to.x) / 2, y: Math.min(out.y, to.y) - 70 };
          return el.animate([
            { transform: move(it, src, 0.06) },
            { transform: move(it, out, 0.42), offset: 0.3 },
            { transform: move(it, mid, 0.32), offset: 0.62 },
            { transform: move(it, to, 0.08) },
          ], { duration: 1150, delay: i * 110, easing: "cubic-bezier(0.4, 0, 0.3, 1)", fill: "forwards" });
        });
        Promise.all(flights.map(f => f?.finished)).then(() => {
          for (const el of els.current) el?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: "forwards" });
          setArrival("landed");
          bump(tile, 1.08);
          navigator.vibrate?.(14);
          later(380, () => finish(centre(tile)));
        }).catch(() => {});
      });
    }));
  };

  const place = (i: number): CSSProperties => (k <= 1
    ? { transform: `translate(${CX - items[i].x}px, ${CY - items[i].y}px) scale(0.05) rotate(-140deg)`, opacity: 0, transition: "none" }
    : { transform: "none", opacity: 1, transition: `transform 0.8s ${BOUNCE} ${i * 150}ms, opacity 0.3s ease ${i * 150}ms` });

  const rnd = (i: number, s: number) => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); };
  const COLS = [XMAS.red, XMAS.snow, XMAS.pine, XMAS.snow, XMAS.gold];
  const shadow = "0 16px 30px rgba(0,0,0,0.45)";
  const light = !isDarkPalette(T);
  const away = k >= 4;

  const drawItem = (it: Item): ReactNode => {
    if (it.id === "red" || it.id === "green") {
      // The shadow is a still patch under the record, not a drop-shadow
      // filter: that one was worked out anew on every frame the record
      // turned, and the phone had no time left, so the music stuttered
      // (Caelan, 11 Dec).
      return (
        <div style={{ position: "relative" }}>
          <div aria-hidden="true" style={{ position: "absolute", left: "6%", right: "6%", top: "14%", bottom: "-10%", borderRadius: "50%", background: "radial-gradient(closest-side, rgba(0,0,0,0.5), rgba(0,0,0,0))", pointerEvents: "none" }} />
          <div style={{ position: "relative" }}><SpinningDisc size={it.w} skin={it.id === "red" ? "xmas-red" : "xmas-green"} spinning /></div>
        </div>
      );
    }
    if (it.id === "hat") {
      return (
        <div style={{ width: it.w, height: it.h, borderRadius: 26, background: T.playerBg, border: `1px solid ${T.border}`, boxSizing: "border-box", display: "grid", placeItems: "center", boxShadow: shadow }}>
          <span style={{ position: "relative", display: "block", margin: "16px 0 0 12px" }}>
            <Logo size={56} color={T.text} />
            <ChristmasHat size={0.72} />
          </span>
        </div>
      );
    }
    if (it.id === "icon") return <XmasIcon size={it.w} style={{ boxShadow: shadow }} />;
    return (
      <div style={{ position: "relative", width: it.w, height: it.h, borderRadius: 20, background: T.bg, border: `1px solid ${T.border}`, boxSizing: "border-box", overflow: "hidden", boxShadow: shadow }}>
        <span style={{ position: "absolute", left: 8, right: 8, top: 8, height: 34, borderRadius: 10, background: T.playerBg, border: `1px solid ${T.border}` }} />
        <span style={{ position: "absolute", left: 16, top: 20, width: 14, height: 12, borderRadius: 2, background: T.text }} />
        {[58, 84, 110].map(y => (
          <span key={y}>
            <span style={{ position: "absolute", left: 12, top: y, width: 20, height: 20, borderRadius: 5, background: T.dim }} />
            <span style={{ position: "absolute", left: 40, top: y + 3, width: 54, height: 6, borderRadius: 3, background: T.text }} />
            <span style={{ position: "absolute", left: 40, top: y + 13, width: 34, height: 4, borderRadius: 2, background: T.muted }} />
          </span>
        ))}
        {k >= 2 && <SnowFall amount={10} size={1.8} speed={6} dark={light} />}
      </div>
    );
  };

  return (
    <div role="dialog" aria-label={t("A present for you")} style={{ position: "fixed", inset: 0, zIndex: 900, overflow: "hidden" }}>
      {/* The ground: the app's own colour, gone once they fly into the app. */}
      <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.62)", opacity: k === 0 ? 1 : 0, transition: "opacity 0.4s ease" }} />
      <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: T.bg, opacity: away || k === 0 ? 0 : 1, transition: "opacity 0.4s ease" }}>
        {k >= 1 && <SnowFall amount={14} size={1.6} speed={14} dark={light} style={{ opacity: 0.5 }} />}
      </div>
      <div ref={stage} style={{ position: "absolute", left: "50%", top: "50%", width: 390, height: 844, marginLeft: -195, marginTop: -422, transform: `scale(${scale})`, color: T.text }}>
        <div aria-hidden="true" style={{ position: "absolute", left: -80, top: 190, width: 550, height: 500, background: "radial-gradient(closest-side, rgba(200,32,47,0.22), rgba(200,32,47,0))", opacity: k >= 1 && !away ? 1 : 0, transition: "opacity 0.6s ease" }} />

        <div style={{ position: "absolute", left: 28, right: 28, top: 170, display: "flex", flexDirection: "column", alignItems: "center", gap: 8, textAlign: "center", color: "#fff", opacity: k === 0 ? 1 : 0, transform: k === 0 ? "none" : "translateY(-10px)", transition: "all 0.35s ease", pointerEvents: "none" }}>
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "rgba(255,255,255,0.6)" }}>{t("Christmas")}</span>
          <span style={{ fontSize: 30, fontWeight: 900, letterSpacing: "-0.02em", lineHeight: 1.1 }}>{t("A present for you")}</span>
        </div>
        <div style={{ position: "absolute", left: 28, right: 28, top: 110, zIndex: 22, display: "flex", flexDirection: "column", alignItems: "center", gap: 8, textAlign: "center", pointerEvents: "none",
          opacity: (k === 2 || k === 3) ? 1 : 0, transform: (k === 2 || k === 3) ? "none" : "translateY(12px) scale(0.96)", transition: `all 0.5s ${BOUNCE}${k === 2 ? " 0.5s" : ""}` }}>
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: T.muted }}>{t("Your present")}</span>
          <span style={{ fontSize: 30, fontWeight: 900, letterSpacing: "-0.02em", lineHeight: 1.1 }}>{t("Merry Christmas")}</span>
        </div>

        {/* Confetti in Christmas colours, thrown out as the lid goes. */}
        {Array.from({ length: 18 }, (_, i) => {
          const a = i / 18 * Math.PI * 2 + rnd(i, 1) * 0.3, d = 110 + rnd(i, 2) * 90;
          const dx = Math.cos(a) * d, dy = Math.sin(a) * d - 30;
          const w = 6 + Math.round(rnd(i, 3) * 5), h = i % 3 === 0 ? w : Math.round(w * 0.5), rr = Math.round((rnd(i, 4) - 0.5) * 540);
          const base: CSSProperties = { position: "absolute", left: CX - w / 2, top: CY - h / 2, width: w, height: h, borderRadius: i % 3 === 0 ? "50%" : 2, background: COLS[i % 5], zIndex: 15, pointerEvents: "none" };
          const st: CSSProperties = k === 1 ? { transform: `translate(${dx}px,${dy}px) rotate(${rr}deg)`, opacity: 1, transition: "transform 0.55s cubic-bezier(0.2,0.9,0.3,1), opacity 0.1s" }
            : k === 2 ? { transform: `translate(${dx * 1.35}px,${dy * 1.35 + 180}px) rotate(${rr * 2}deg)`, opacity: 0, transition: "transform 1.2s ease-in, opacity 1.2s ease-in" }
            : { transform: "scale(0)", opacity: 0, transition: "none" };
          return <i key={i} style={{ ...base, ...st }} />;
        })}
        {(k === 1 || k === 2) && (
          <div aria-hidden="true" style={{ position: "absolute", left: CX - 70, top: CY - 70, width: 140, height: 140, borderRadius: "50%", pointerEvents: "none",
            background: "radial-gradient(circle, rgba(246,241,231,0.95) 0%, rgba(200,32,47,0.55) 45%, rgba(200,32,47,0) 70%)", animation: "mpXmasBurst 0.9s ease-out forwards" }} />
        )}

        {/* The present: hold it. */}
        <div aria-hidden="true" style={{ position: "absolute", left: CX - 150, top: CY - 150, width: 300, height: 300, borderRadius: "50%", pointerEvents: "none",
          background: `radial-gradient(closest-side, rgba(217,178,95,0.45), rgba(217,178,95,0))`, opacity: k === 0 ? 1 : 0, transition: "opacity 0.3s ease",
          animation: k === 0 ? "mpXmasGlow 2.4s ease-in-out infinite" : "none" }} />
        <button
          aria-label={t("Hold to open the present")}
          onPointerDown={e => { e.currentTarget.setPointerCapture?.(e.pointerId); press(true); }}
          onPointerUp={() => press(false)}
          onPointerCancel={() => press(false)}
          onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); start(); } }}
          onContextMenu={e => e.preventDefault()}
          style={{ position: "absolute", left: CX - 110, top: CY - 110, width: 220, height: 220, padding: 0, border: "none", background: "transparent", cursor: k === 0 ? "pointer" : "default", zIndex: 14,
            touchAction: "none", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none",
            transform: k >= 2 ? "translateY(80px) scale(0.3)" : "none", opacity: k >= 2 ? 0 : 1, transition: k === 0 ? "none" : "all 0.45s ease-in 0.15s", pointerEvents: k === 0 ? "auto" : "none" } as CSSProperties}>
          <span style={{ position: "absolute", left: 110, top: 128, display: "block", animation: k === 0 ? "mpXmasFloat 3s ease-in-out infinite" : "none" }}>
            <Gift3D boxRef={box} lidRef={lid} open={k >= 1} />
          </span>
        </button>
        <div style={{ position: "absolute", left: 0, right: 0, top: CY + 130, display: "flex", flexDirection: "column", alignItems: "center", gap: 12, pointerEvents: "none", opacity: k === 0 ? 1 : 0, transition: "opacity 0.3s ease" }}>
          <span style={{ fontSize: 15, fontWeight: 800, color: "#fff", animation: k === 0 ? "mpXmasTap 1.6s ease-in-out infinite" : "none" }}>{t("Hold to open")}</span>
          <span style={{ width: 150, height: 6, borderRadius: 3, background: "rgba(255,255,255,0.22)", overflow: "hidden" }}>
            <span ref={bar} style={{ display: "block", width: "100%", height: "100%", background: XMAS.gold, transform: "scaleX(0)", transformOrigin: "0 50%" }} />
          </span>
        </div>
        <button onClick={onLater} style={{ position: "absolute", left: 120, width: 150, top: 742, height: 44, borderRadius: 22, border: "none", background: "transparent", color: "rgba(255,255,255,0.7)",
          fontSize: 15, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", zIndex: 23, opacity: k === 0 ? 1 : 0, pointerEvents: k === 0 ? "auto" : "none", transition: "opacity 0.25s ease" }}>{t("Later")}</button>

        {/* What came out. */}
        {items.map((it, i) => (
          <div key={it.id} ref={el => { els.current[i] = el; }} style={{ position: "absolute", left: it.x - it.w / 2, top: it.y - it.h / 2, width: it.w, height: it.h, zIndex: 20, pointerEvents: "none", ...place(i) }}>
            {drawItem(it)}
            {it.locked && <Lock T={T} />}
          </div>
        ))}
        {items.map((it, i) => {
          const wide = it.y < 400 ? 170 : 118;
          return (
            <span key={`l${it.id}`} style={{ position: "absolute", left: it.x - wide / 2, top: labelTop(it), width: wide, textAlign: "center", fontSize: it.y < 400 ? 14 : 13, fontWeight: 700, lineHeight: 1.25, zIndex: 21, pointerEvents: "none",
              opacity: k === 3 ? 1 : 0, transform: k === 3 ? "none" : "translateY(8px)", transition: `all 0.35s ease ${k === 3 ? i * 110 : 0}ms` }}>
              {it.label}
            </span>
          );
        })}

        <button onClick={intoSettings} disabled={k !== 3} style={{
          position: "absolute", left: 75, width: 240, top: 734, height: 54, borderRadius: 27, border: "none", zIndex: 23,
          background: T.accent, color: T.playBtnFg, fontSize: 17, fontWeight: 800, fontFamily: "inherit", cursor: "pointer",
          opacity: k === 3 ? 1 : 0, transform: k === 3 ? "none" : "translateY(14px)", transition: `all 0.4s ${BOUNCE} ${k === 3 ? "0.45s" : "0s"}`,
          pointerEvents: k === 3 ? "auto" : "none",
        }}>{t("OK")}</button>
      </div>
      <style>{`
        @keyframes mpXmasFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-10px); } }
        @keyframes mpXmasGlow { 0%, 100% { transform: scale(0.92); opacity: 0.75; } 50% { transform: scale(1.06); opacity: 1; } }
        @media (prefers-reduced-motion: reduce) { [style*="mpXmasFloat"], [style*="mpXmasGlow"] { animation: none !important; } }
        @keyframes mpXmasBurst { 0% { transform: scale(0.2); opacity: 0.95; } 100% { transform: scale(3.2); opacity: 0; } }
        @keyframes mpXmasTap { 0%, 100% { opacity: 0.55; transform: translateY(0); } 50% { opacity: 1; transform: translateY(-3px); } }
      `}</style>
    </div>
  );
}
