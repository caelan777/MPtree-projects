import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { isDarkPalette, type T } from "../themes";
import { t } from "../i18n";
import { Logo } from "./Logo";
import { SpinningDisc } from "./SpinningDisc";
import { SnowFall, CardHat, SnowCap, GiftArt, KlassiekHat } from "./XmasArt";
import { usePro, watchAdForPresent, adFailText, type AdResult } from "../pro";
import { presentName } from "../xmasWear";
import {
  useXmas, xmasNow, presentsOn, afterXmas, canOpen, unlockAfter,
  countdown, OPENS, GONE, type XmasDeco, type XmasRecord,
} from "../xmas";

// ─── THE CHRISTMAS PRESENTS, ON SCREEN ───────────────────────────────────────
// What xmas.ts keeps, as the app shows it: the row of three presents under
// the header card, the sheet that opens a limited one, the unwrapping, and
// the little header card the Christmas page and the unwrapping draw.
// Designed on the canvas "MPTree Christmas presents" (3 Dec 2026).

const RED = "#c8202f";
const SNOW = "#f6f1e7";
const PINE = "#0f3d2e";
const BOUNCE = "cubic-bezier(0.34,1.56,0.64,1)";

// ─── The header card, small ──────────────────────────────────────────────────

/** The header card at 358 by 150, with the hat or snow on it, shrunk by
 *  `scale`. Drawn, not copied: for the unwrapping and the Christmas page. */
export function MiniCard({ deco, T, scale = 1, style }: { deco: XmasDeco; T: T; scale?: number; style?: CSSProperties }) {
  const hat = deco === "hat" || deco === "both";
  const snow = deco === "snow" || deco === "both";
  return (
    <div style={{ width: 358 * scale, height: 150 * scale, position: "relative", ...style }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: 358, height: 150, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
        <div style={{ position: "absolute", inset: 0, borderRadius: 22, background: T.playerBg, border: `1px solid ${T.border}`, boxSizing: "border-box", overflow: "hidden" }}>
          {snow && <SnowFall amount={9} size={1.6} speed={7} />}
          <span style={{ position: "absolute", left: 18, top: 22, display: "flex" }}><Logo size={44} color={T.text} /></span>
          <div style={{ position: "absolute", right: 16, top: 26, display: "flex", padding: 3, borderRadius: 20, background: T.surface, border: `1px solid ${T.border}` }}>
            <span style={{ padding: "7px 14px", borderRadius: 17, background: T.accent, color: T.playBtnFg, fontSize: 13, fontWeight: 700 }}>{t("Songs")}</span>
            <span style={{ padding: "7px 14px", fontSize: 13, fontWeight: 700, color: T.muted }}>{t("Playlists")}</span>
          </div>
          <div style={{ position: "absolute", left: 14, right: 14, bottom: 16, height: 42, borderRadius: 12, background: T.inputBg, display: "flex", alignItems: "center", gap: 10, padding: "0 14px", boxSizing: "border-box", color: T.muted, fontSize: 14 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          </div>
        </div>
        {snow && <SnowCap style={{ position: "absolute", left: 0, top: -7, width: 358, height: 24 }} />}
        {hat && <CardHat width={76} style={{ left: 300, top: -40 }} />}
      </div>
    </div>
  );
}

// ─── The row under the header card ───────────────────────────────────────────

/** Ticks once a second while something counts down. */
function useNow(on: boolean): number {
  const [now, setNow] = useState(() => xmasNow());
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => setNow(xmasNow()), 1000);
    return () => clearInterval(id);
  }, [on]);
  return on ? now : xmasNow();
}

/** The three presents, linked by dotted arcs, at the top of the songs. */
export function PresentsRow({ T, onTap, onHeight }: { T: T; onTap: (n: number) => void; onHeight: (h: number) => void }) {
  const s = useXmas();
  const now = useNow(true);
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => onHeight(el.offsetHeight));
    ro.observe(el);
    onHeight(el.offsetHeight);
    return () => { ro.disconnect(); onHeight(0); };
  }, [onHeight]);
  if (!presentsOn(s, now)) return null;

  const firstShut = [1, 2, 3].find(n => !canOpen(n, s, now)) ?? 0;
  const lastDays = now >= OPENS[2];
  const DATES = ["", t("11 Dec"), t("25 Dec")];
  const gift = (n: number) => {
    const ready = canOpen(n, s, now);
    const opened = s.opened[n - 1];
    const name = opened ? presentName(n) : t("Present {n}", { n });
    const sub = opened ? t("Opened")
      : ready ? (lastDays ? t("{time} left", { time: countdown(GONE, now) }) : t("Tap to open"))
      : n === firstShut ? t("in {time}", { time: countdown(OPENS[n - 1], now) })
      : DATES[n - 1];
    const live = ready && !opened;
    return (
      <button key={n} onClick={() => onTap(n)} disabled={!live}
        aria-label={opened ? `${t("Present {n}", { n })}, ${t("Opened")}: ${presentName(n)}` : `${t("Present {n}", { n })}, ${sub}`}
        style={{ width: 92, flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, background: "transparent", border: "none", padding: 0, cursor: live ? "pointer" : "default", fontFamily: "inherit", color: T.text }}>
        <span className={live ? "mp-xmas-wiggle" : undefined} style={{ display: "block", transformOrigin: "50% 90%" }}>
          <GiftArt size={44} open={opened}
            body={opened || !ready ? "none" : RED} ribbon={opened ? T.muted : ready ? SNOW : T.muted}
            line={opened || !ready ? T.muted : undefined} />
        </span>
        <span style={{ fontSize: 13, fontWeight: 700, color: opened ? T.muted : T.text, whiteSpace: "nowrap" }}>{name}</span>
        <span style={{ fontSize: 12, color: live ? (isDarkPalette(T) ? "#e0a3ab" : RED) : T.muted, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{sub}</span>
      </button>
    );
  };
  const arc = (done: boolean) => (
    <svg aria-hidden="true" viewBox="0 0 100 30" preserveAspectRatio="none" style={{ flex: 1, height: 30, marginTop: 2, alignSelf: "flex-start", overflow: "visible" }}>
      <path className={done ? undefined : "mp-xmas-march"} d="M6 26Q50 -8 94 26" fill="none" stroke={done ? T.text : T.muted} strokeOpacity={done ? 1 : 0.6}
        strokeWidth="2.4" strokeLinecap="round" strokeDasharray="0 7" vectorEffect="non-scaling-stroke" />
    </svg>
  );
  return (
    <div ref={box} style={{ padding: "6px 10px 12px" }}>
      <style>{`
        @keyframes mpXmasWiggle { 0%, 82%, 100% { transform: rotate(0); } 86% { transform: rotate(-8deg); } 90% { transform: rotate(7deg); } 94% { transform: rotate(-4deg); } 97% { transform: rotate(2deg); } }
        @keyframes mpXmasMarch { to { stroke-dashoffset: -14; } }
        .mp-xmas-wiggle { animation: mpXmasWiggle 3.4s ease-in-out infinite; }
        .mp-xmas-march { animation: mpXmasMarch 1.6s linear infinite; }
        @media (prefers-reduced-motion: reduce) { .mp-xmas-wiggle, .mp-xmas-march { animation: none !important; } }
      `}</style>
      <div style={{ display: "flex", alignItems: "flex-start" }}>
        {gift(1)}
        {arc(s.opened[0] && canOpen(2, s, now))}
        {gift(2)}
        {arc(s.opened[1] && canOpen(3, s, now))}
        {gift(3)}
      </div>
    </div>
  );
}

// ─── Opening a limited one ───────────────────────────────────────────────────

/** Presents 2 and 3: open with Pro or an ad until Christmas is over, then
 *  with Pro and an ad. Before then what is inside stays a surprise. */
export function PresentLock({ n, T, onClose, onNeedPro, onOpen, onToast }: {
  n: 2 | 3; T: T; onClose: () => void; onNeedPro: () => void;
  /** It may be opened: App unwraps it (before Christmas is over) or it is
   *  simply unlocked (after). */
  onOpen: (n: 2 | 3) => void;
  onToast: (msg: string) => void;
}) {
  const pro = usePro();
  const after = afterXmas();
  const [busy, setBusy] = useState(false);
  const ad = async () => {
    if (busy) return;
    setBusy(true);
    const r = await watchAdForPresent();
    setBusy(false);
    if (r === "ok") { if (after) unlockAfter(n); onOpen(n); }
    else onToast(adFailText(r as AdResult));
  };
  const list = n === 2 ? [t("Christmas Red"), t("Frost"), t("Snow in the app")] : [t("Christmas Night"), t("Snow on the header card")];
  const primary = !after ? (pro ? t("Open") : t("Open with an ad")) : (pro ? t("Watch an ad to open") : t("Pro first"));
  const onPrimary = !after ? (pro ? () => onOpen(n) : ad) : (pro ? ad : onNeedPro);
  const btn: CSSProperties = { minHeight: 52, borderRadius: 26, fontSize: 16, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", width: "100%" };
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 700, background: T.overlayBg, display: "flex", alignItems: "flex-end" }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{
        width: "100%", background: T.sheetBg, borderRadius: "26px 26px 0 0", borderTop: `1px solid ${T.border}`,
        padding: "12px 20px calc(28px + env(safe-area-inset-bottom, 0px))", display: "flex", flexDirection: "column", gap: 18, boxSizing: "border-box",
      }}>
        <span style={{ width: 40, height: 5, margin: "0 auto", borderRadius: 3, background: T.dim }} />
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <span className="mp-xmas-wiggle" style={{ display: "block", transformOrigin: "50% 90%" }}><GiftArt size={62} body={RED} ribbon={SNOW} /></span>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: T.muted }}>{t("Limited edition")}</span>
            <span style={{ fontSize: 26, fontWeight: 900, letterSpacing: "-0.02em", color: T.text }}>{after ? presentName(n) : t("Present {n}", { n })}</span>
          </div>
        </div>
        {after ? (
          <div style={{ border: `1px solid ${T.border}`, borderRadius: 18, padding: "6px 16px" }}>
            {list.map(x => (
              <div key={x} style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 44, fontSize: 15, fontWeight: 600, color: T.text }}>
                <span style={{ width: 6, height: 6, borderRadius: 3, background: T.text, flexShrink: 0 }} />{x}
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, border: `1px solid ${T.border}`, borderRadius: 18, padding: "18px 14px" }}>
            <div style={{ display: "flex", gap: 12 }}>
              {[0, 1, 2].map(i => (
                <span key={i} style={{ width: 62, height: 62, borderRadius: 16, border: `1.5px dashed ${T.muted}`, display: "grid", placeItems: "center", fontSize: 24, fontWeight: 900, color: T.muted }}>?</span>
              ))}
            </div>
            <span style={{ fontSize: 14, lineHeight: 1.45, color: T.textSub, textAlign: "center" }}>{t("What is inside, you only see once you open it.")}</span>
          </div>
        )}
        <span style={{ fontSize: 13, lineHeight: 1.45, color: T.muted, textAlign: "center" }}>
          {after ? t("Christmas is over. Limited edition: now only with Pro and an ad.") : t("Limited edition. Yours to open until 27 December.")}
        </span>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <button onClick={onPrimary} disabled={busy} style={{ ...btn, border: "none", background: T.accent, color: T.playBtnFg, opacity: busy ? 0.7 : 1 }}>{busy ? "…" : primary}</button>
          {!after && !pro && (
            <button onClick={onNeedPro} style={{ ...btn, border: `1px solid ${T.text}`, background: "transparent", color: T.text }}>{t("Open with Pro")}</button>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── The unwrapping ──────────────────────────────────────────────────────────
// Playful, with a bounce, and good enough to film: the present wiggles, the
// lid flies off, what is inside pops out and is seen, then Settings comes up,
// the things fly into Personalise and from there into Christmas. About eight
// seconds. Drawn on a 390 by 844 stage scaled to the screen, so it is the
// same on every phone (and in a screen recording).

type Item = { kind: "card" | "vinyl" | "player" | "pro"; deco?: XmasDeco; skin?: XmasRecord; size?: number; w: number; h: number; seen: { x: number; y: number; s: number }; label: string };

function itemsOf(n: number): Item[] {
  if (n === 1) return [
    { kind: "card", deco: "hat", w: 358, h: 150, seen: { x: 195, y: 262, s: 0.86 }, label: t("A hat on the header card") },
    { kind: "vinyl", skin: "xmas-snow", size: 210, w: 210, h: 210, seen: { x: 195, y: 520, s: 1 }, label: t("Snowfall") },
  ];
  if (n === 2) return [
    { kind: "vinyl", skin: "xmas-red", size: 150, w: 150, h: 150, seen: { x: 104, y: 300, s: 1 }, label: t("Christmas Red") },
    { kind: "player", w: 150, h: 210, seen: { x: 195, y: 548, s: 1 }, label: t("Snow in the app") },
    { kind: "vinyl", skin: "xmas-frost", size: 150, w: 150, h: 150, seen: { x: 286, y: 300, s: 1 }, label: t("Frost") },
  ];
  return [
    { kind: "card", deco: "snow", w: 358, h: 150, seen: { x: 195, y: 262, s: 0.86 }, label: t("Snow on the header card") },
    { kind: "vinyl", skin: "xmas-night", size: 160, w: 160, h: 160, seen: { x: 110, y: 520, s: 1 }, label: t("Christmas Night") },
    { kind: "pro", w: 130, h: 130, seen: { x: 286, y: 520, s: 1 }, label: t("7 days of Pro") },
  ];
}

/** 0 shut, 1 lid off, 2 out, 3 seen, 4 Settings, 5 into Personalise,
 *  6 Personalise, 7 into Christmas, 8 done. */
const STEPS: [number, number][] = [[1, 0], [2, 620], [3, 1150], [4, 1900], [5, 800], [6, 950], [7, 600], [8, 1250]];

export function PresentUnwrap({ n, T, onDone }: { n: number; T: T; onDone: () => void }) {
  const [k, setK] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const done = useRef(false);
  const finish = () => { if (done.current) return; done.current = true; timers.current.forEach(clearTimeout); onDone(); };
  const start = () => {
    if (k !== 0) return;
    navigator.vibrate?.(12);
    let at = 0;
    timers.current = STEPS.map(([step, wait]) => { at += wait; return setTimeout(() => setK(step), at); });
    timers.current.push(setTimeout(finish, at + 1500));
  };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const [win, setWin] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const m = () => setWin({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", m);
    return () => window.removeEventListener("resize", m);
  }, []);
  const scale = Math.min(win.w / 390, win.h / 844);

  const items = itemsOf(n);
  const CX = 195, CY = 430;
  const place = (it: Item, i: number) => {
    const m = items.length;
    if (k <= 1) return { x: CX, y: CY, s: 0.05, r: -140, o: 0, tr: "none" };
    if (k <= 3) return { ...it.seen, r: 0, o: 1, tr: `all 0.8s ${BOUNCE} ${i * 240}ms` };
    if (k === 4) return { x: CX + (i - (m - 1) / 2) * 112, y: 168, s: 96 / it.w, r: 0, o: 1, tr: `all 0.6s ${BOUNCE} ${i * 70}ms` };
    if (k === 5) return { x: 46, y: 350, s: 22 / it.w, r: -24, o: 1, tr: `all 0.62s cubic-bezier(0.55,-0.35,0.7,1) ${i * 140}ms` };
    if (k === 6) return { x: 34, y: 284, s: 22 / it.w, r: 0, o: 1, tr: `all 0.45s ease ${i * 60}ms` };
    if (k === 7) return { x: 322, y: 412, s: 46 / it.w, r: 18, o: 1, tr: `all 0.7s ${BOUNCE} ${i * 170}ms` };
    return { x: 322, y: 412, s: 0.01, r: 0, o: 0, tr: `all 0.3s ease-in ${i * 90}ms` };
  };
  const rnd = (i: number, s: number) => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); };
  const COLS = [RED, SNOW, PINE, SNOW, "#d9b25f"];
  const sheetUp = k >= 4;
  const head = n === 1 ? [t("Present {n}", { n: 1 }), t("Christmas is here")] : n === 2 ? [t("Limited edition"), t("Red, frost and snow")] : [t("Limited edition"), t("Merry Christmas")];
  const ROWS: [string, string][] = [
    [t("Personalise"), "M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.5-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4-4-7.6-9-7.6zM7.5 12.5h.01M10 8h.01M14.5 8h.01"],
    [t("Account"), "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"],
    [t("Backup"), "M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19.5 10 4 4 0 0 1 18 18zM12 11v6M9.5 13.5L12 11l2.5 2.5"],
    [t("Language"), "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"],
    [t("About MPTree"), "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01"],
  ];
  const tileSkin: XmasRecord = n === 1 ? "xmas-snow" : n === 2 ? "xmas-red" : "xmas-night";
  const fade = (on: boolean, extra = ""): CSSProperties => ({ opacity: on ? 1 : 0, transition: `opacity 0.35s ease${extra}` });

  const drawItem = (it: Item): ReactNode =>
    it.kind === "card" ? <MiniCard deco={it.deco!} T={T} />
    : it.kind === "vinyl" ? <div style={{ filter: "drop-shadow(0 16px 24px rgba(0,0,0,0.5))" }}><SpinningDisc size={it.size!} skin={it.skin} spinning /></div>
    : it.kind === "player" ? (
      <div style={{ position: "relative", width: 150, height: 210, borderRadius: 20, background: T.playerBg, border: `1px solid ${T.border}`, boxSizing: "border-box", overflow: "hidden", boxShadow: "0 16px 30px rgba(0,0,0,0.45)" }}>
        <span style={{ position: "absolute", left: 21, top: 14 }}><SpinningDisc size={108} skin="xmas-red" spinning /></span>
        <span style={{ position: "absolute", left: 14, right: 14, top: 134, height: 7, borderRadius: 4, background: T.text }} />
        <span style={{ position: "absolute", left: 14, width: 60, top: 150, height: 6, borderRadius: 3, background: T.muted }} />
        <span style={{ position: "absolute", left: 14, right: 14, top: 172, height: 3, borderRadius: 2, background: T.dim }} />
        <span style={{ position: "absolute", left: 64, top: 182, width: 22, height: 22, borderRadius: 11, background: T.accent }} />
        <SnowFall amount={10} size={1.8} speed={6} />
      </div>
    ) : (
      <div style={{ width: 130, height: 130, borderRadius: 26, background: T.accent, color: T.playBtnFg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", boxShadow: "0 16px 30px rgba(0,0,0,0.45)" }}>
        <span style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1 }}>PRO</span>
        <span style={{ fontSize: 14, fontWeight: 700, marginTop: 4 }}>{t("7 days")}</span>
      </div>
    );

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 900, background: T.bg, overflow: "hidden" }}>
      <SnowFall amount={14} size={1.6} speed={14} style={{ opacity: 0.5 }} />
      <div style={{ position: "absolute", left: "50%", top: "50%", width: 390, height: 844, marginLeft: -195, marginTop: -422, transform: `scale(${scale})`, color: T.text }}>
        <div aria-hidden="true" style={{ position: "absolute", left: -80, top: 180, width: 550, height: 500, background: "radial-gradient(closest-side, rgba(200,32,47,0.22), rgba(200,32,47,0))", ...fade(k <= 3, ", 0.6s") }} />

        <div style={{ position: "absolute", left: 28, right: 28, top: 96, display: "flex", flexDirection: "column", alignItems: "center", gap: 8, textAlign: "center", opacity: k === 0 ? 1 : 0, transform: k === 0 ? "none" : "translateY(-10px)", transition: "all 0.35s ease" }}>
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: T.muted }}>{t("Present {n}", { n })}</span>
          <span style={{ fontSize: 30, fontWeight: 900, letterSpacing: "-0.02em", lineHeight: 1.1 }}>{t("Something is waiting for you")}</span>
        </div>
        <div style={{ position: "absolute", left: 28, right: 28, top: 96, zIndex: 22, display: "flex", flexDirection: "column", alignItems: "center", gap: 8, textAlign: "center", pointerEvents: "none",
          opacity: k === 2 || k === 3 ? 1 : 0, transform: k === 2 || k === 3 ? "none" : "translateY(12px) scale(0.96)", transition: `all 0.5s ${BOUNCE}${k === 2 ? " 0.5s" : ""}` }}>
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: T.muted }}>{head[0]}</span>
          <span style={{ fontSize: 30, fontWeight: 900, letterSpacing: "-0.02em", lineHeight: 1.1 }}>{head[1]}</span>
        </div>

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
          <div aria-hidden="true" style={{ position: "absolute", left: 125, top: 360, width: 140, height: 140, borderRadius: "50%", pointerEvents: "none",
            background: "radial-gradient(circle, rgba(246,241,231,0.95) 0%, rgba(200,32,47,0.55) 45%, rgba(200,32,47,0) 70%)", animation: "mpXmasBurst 0.9s ease-out forwards" }} />
        )}

        <button onClick={start} aria-label={t("Open the present")} style={{ position: "absolute", left: CX - 85, top: CY - 95, width: 170, height: 170, padding: 0, border: "none", background: "transparent", cursor: k === 0 ? "pointer" : "default", zIndex: 14,
          transform: k >= 2 ? "translateY(70px) scale(0.25)" : "none", opacity: k >= 2 ? 0 : 1, transition: k === 0 ? "none" : "all 0.45s ease-in 0.05s" }}>
          <span style={{ display: "block", transformOrigin: "50% 90%", animation: k === 0 ? "mpXmasGiftWiggle 2.6s ease-in-out infinite" : "none" }}>
            <svg width="170" height="170" viewBox="0 0 120 120" aria-hidden="true" style={{ display: "block", overflow: "visible", filter: "drop-shadow(0 14px 22px rgba(0,0,0,0.45))" }}>
              <g style={{ transformBox: "fill-box", transformOrigin: "50% 100%", transform: k === 1 ? "scale(1.1,0.86)" : "none", transition: k === 0 ? "none" : "transform 0.22s ease-out" }}>
                <rect x="16" y="52" width="88" height="58" rx="7" fill={RED} />
                <rect x="16" y="52" width="88" height="10" fill="#a3141f" opacity=".55" />
                <rect x="54" y="52" width="12" height="58" fill={SNOW} />
              </g>
              <g style={{ transformBox: "fill-box", transformOrigin: "50% 100%", transform: k >= 1 ? "translate(46px,-190px) rotate(52deg)" : "none", opacity: k >= 1 ? 0 : 1,
                transition: k === 0 ? "none" : "transform 0.75s cubic-bezier(0.2,1.2,0.5,1), opacity 0.5s ease-in 0.3s" }}>
                <rect x="10" y="34" width="100" height="22" rx="6" fill={RED} />
                <rect x="54" y="34" width="12" height="22" fill={SNOW} />
                <path d="M60 34c-10-18-30-18-25-5 4 7 15 5 25 5zm0 0c10-18 30-18 25-5-4 7-15 5-25 5z" fill={SNOW} />
              </g>
            </svg>
          </span>
        </button>
        <span style={{ position: "absolute", left: 0, right: 0, top: 560, textAlign: "center", fontSize: 14, fontWeight: 700, color: T.muted, pointerEvents: "none", ...fade(k === 0), animation: k === 0 ? "mpXmasTap 1.6s ease-in-out infinite" : "none" }}>{t("Tap the present")}</span>

        <div aria-hidden="true" style={{ position: "absolute", inset: -400, background: "rgba(0,0,0,0.45)", zIndex: 16, pointerEvents: "none", ...fade(sheetUp, "") }} />
        <div style={{ position: "absolute", left: 0, right: 0, top: 244, height: 900, borderRadius: "26px 26px 0 0", background: T.sheetBg, borderTop: `1px solid ${T.border}`, zIndex: 17, overflow: "hidden",
          transform: sheetUp ? "none" : "translateY(640px)", transition: `transform 0.65s ${BOUNCE}` }}>
          <span style={{ position: "absolute", left: "50%", top: 10, width: 40, height: 4, marginLeft: -20, borderRadius: 2, background: T.dim }} />
          <div style={{ position: "absolute", inset: 0, opacity: k <= 5 ? 1 : 0, transform: k <= 5 ? "none" : "translateX(-40px)", transition: "all 0.35s ease" }}>
            <span style={{ position: "absolute", left: 24, top: 28, fontSize: 22, fontWeight: 900 }}>{t("Settings")}</span>
            <div style={{ position: "absolute", left: 16, right: 16, top: 78, display: "flex", flexDirection: "column", gap: 4 }}>
              {ROWS.map(([label, d], i) => {
                const hit = i === 0 && k === 5;
                return (
                  <div key={label} style={{ display: "flex", alignItems: "center", gap: 12, height: 56, padding: "0 12px", borderRadius: 14,
                    background: hit ? T.dim : i === 0 ? T.surface : "transparent", boxShadow: hit ? `inset 0 0 0 1.5px ${T.text}` : "none",
                    transform: hit ? "scale(1.03)" : "none", transition: `all 0.35s ${BOUNCE}${hit ? " 0.45s" : ""}` }}>
                    <span style={{ width: 36, height: 36, borderRadius: 10, background: T.dim, display: "grid", placeItems: "center", flexShrink: 0 }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
                    </span>
                    <span style={{ fontSize: 15, fontWeight: 700 }}>{label}</span>
                  </div>
                );
              })}
            </div>
          </div>
          <div style={{ position: "absolute", inset: 0, opacity: k >= 6 ? 1 : 0, transform: k >= 6 ? "none" : "translateX(40px)", transition: "all 0.35s ease" }}>
            <span style={{ position: "absolute", left: 20, top: 26, display: "flex", alignItems: "center", gap: 8, fontSize: 22, fontWeight: 900 }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
              {t("Personalise")}
            </span>
            <span style={{ position: "absolute", left: 24, top: 80, fontSize: 12, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: T.muted }}>{t("Styles")}</span>
            {(["Aviela", "Lantern"] as const).map((name, i) => (
              <div key={name} style={{ position: "absolute", left: 16 + i * 127, top: 104, width: 104, display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
                <span style={{ width: 104, height: 118, borderRadius: 16, background: T.bg, border: `1px solid ${T.border}`, boxSizing: "border-box", display: "grid", placeItems: "center" }}>
                  {i === 0
                    ? <svg width="54" height="54" viewBox="0 0 40 40" aria-hidden="true"><g fill={T.text}><circle cx="20" cy="11" r="6" /><circle cx="29" cy="18" r="6" /><circle cx="25.5" cy="28" r="6" /><circle cx="14.5" cy="28" r="6" /><circle cx="11" cy="18" r="6" /></g><circle cx="20" cy="20" r="4.5" fill={T.bg} /></svg>
                    : <svg width="44" height="58" viewBox="0 0 30 40" fill="none" stroke={T.text} strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M11 4h8M15 4v4" /><path d="M8 12h14l-2 22H10z" /><path d="M6 34h18" /><circle cx="15" cy="22" r="3.5" fill={T.text} /></svg>}
                </span>
                <span style={{ fontSize: 13, fontWeight: 700, color: T.muted }}>{name}</span>
              </div>
            ))}
            <div style={{ position: "absolute", left: 270, top: 104, width: 104, display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
              <span style={{ position: "relative", display: "block", width: 104, height: 118, borderRadius: 16, background: PINE, boxSizing: "border-box",
                border: k === 8 ? `2px solid ${SNOW}` : "1px solid #1f5a45", transform: k === 7 ? "scale(1.12)" : "scale(1)", transition: `transform 0.45s ${BOUNCE}${k === 7 ? " 0.35s" : ""}, border 0.2s` }}>
                <span style={{ position: "absolute", left: 10, right: 10, top: 12, height: 26, borderRadius: 7, background: "#000", border: "1px solid #262626" }} />
                {n === 3 ? <span style={{ position: "absolute", left: 12, right: 12, top: 9, height: 6, borderRadius: "6px 6px 3px 3px", background: SNOW }} />
                  : <KlassiekHat width={26} style={{ position: "absolute", left: 70, top: 0, transform: "rotate(28deg)" }} />}
                <span style={{ position: "absolute", left: 24, top: 46 }}><SpinningDisc size={56} skin={tileSkin} spinning /></span>
                <span style={{ position: "absolute", right: -6, top: -8, padding: "3px 8px", borderRadius: 999, background: k === 8 ? SNOW : RED, color: k === 8 ? "#0b0b0c" : "#fff", fontSize: 11, fontWeight: 900,
                  transform: k >= 6 ? "scale(1)" : "scale(0)", transition: `transform 0.4s ${BOUNCE} 0.2s` }}>{k === 8 ? "✓" : "★"}</span>
              </span>
              <span style={{ fontSize: 13, fontWeight: 700 }}>{t("Christmas")}</span>
            </div>
          </div>
        </div>

        {items.map((it, i) => {
          const q = place(it, i);
          return (
            <div key={i} style={{ position: "absolute", left: q.x - it.w / 2, top: q.y - it.h / 2, width: it.w, height: it.h, transform: `scale(${q.s}) rotate(${q.r}deg)`, opacity: q.o, transition: q.tr, zIndex: 20, pointerEvents: "none" }}>
              {drawItem(it)}
            </div>
          );
        })}
        {items.map((it, i) => (
          <span key={`l${i}`} style={{ position: "absolute", left: it.seen.x - 90, top: it.seen.y + it.h * it.seen.s / 2 + 14, width: 180, textAlign: "center", fontSize: 14, fontWeight: 700, zIndex: 21, pointerEvents: "none",
            opacity: k === 3 ? 1 : 0, transform: k === 3 ? "none" : "translateY(8px)", transition: `all 0.35s ease ${k === 3 ? i * 120 : 0}ms` }}>{it.label}</span>
        ))}
      </div>

      {k >= 1 && (
        <button onClick={finish} style={{ position: "absolute", right: 18, top: "calc(env(safe-area-inset-top, 0px) + 14px)", zIndex: 30, border: `1px solid ${T.border}`, background: T.surface, borderRadius: 999, padding: "8px 14px", fontSize: 13, fontWeight: 700, color: T.textSub, fontFamily: "inherit", cursor: "pointer" }}>{t("Skip")}</button>
      )}
      <style>{`
        @keyframes mpXmasGiftWiggle { 0%, 62%, 100% { transform: rotate(0) scale(1); } 68% { transform: rotate(-9deg) scale(1.04); } 74% { transform: rotate(8deg) scale(1.04); } 80% { transform: rotate(-5deg); } 86% { transform: rotate(3deg); } 92% { transform: rotate(-1deg); } }
        @keyframes mpXmasBurst { 0% { transform: scale(0.2); opacity: 0.95; } 100% { transform: scale(3.2); opacity: 0; } }
        @keyframes mpXmasTap { 0%, 100% { opacity: 0.55; transform: translateY(0); } 50% { opacity: 1; transform: translateY(-3px); } }
      `}</style>
    </div>
  );
}

/** Snow over the whole app, behind the songs and the buttons. */
export function AppSnow() {
  return <SnowFall amount={16} size={1.8} speed={16} style={{ position: "fixed", zIndex: -1, opacity: 0.8 }} />;
}

