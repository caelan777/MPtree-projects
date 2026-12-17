import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import type { T } from "../themes";
import { t, phoneLang, LANG_NAMES, type LangPref } from "../i18n";
import { Logo } from "./Logo";
import { Switch } from "./Switch";
import { LanguageSheet } from "./LanguageSheet";
import { IC } from "./Icons";
import { WelcomeOwls } from "./WelcomeOwls";
// The name on the first page is set in Jost, as on the canvas board. Only
// weight 500; each script's file loads when its letters are on screen.
import "@fontsource/jost/500.css";

export type MusicAccess = "unasked" | "asking" | "allowed" | "denied";

/**
 * First launch only, between the loading screen and the library. Built from
 * the "MPTree welkom-flow v2" board on the Owl logo canvas (Dec 2026).
 *
 *   "brand"   an orange pixel curtain rises, MPTree by Verkuijl, Get started
 *   "setup"   language, music access, update notices; the button says Enter
 *   "access"  why MPTree needs the audio files, and Allow (or, once Android
 *             has said no, the three taps in Settings)
 *
 * Two pixel owls walk along the bottom the whole time. They face you on the
 * first page, turn to walk in profile after it, and dash off to the right as
 * the library opens.
 *
 * Nothing here asks Android for anything by itself. The media permission
 * prompt appears when you tap Allow, not because a page came up: a dialog
 * that arrives with its reason already on screen gets answered, one that
 * arrives cold gets refused.
 */
type Stage = "brand" | "setup" | "access";

// The curtain's top edge, one value per column, in px of an 844 px tall
// design: a stepped hill, highest just right of the middle.
const CURTAIN = [432, 432, 445, 445, 458, 445, 432, 419, 419, 406, 419, 432, 445, 432, 419];
const ORANGE = "#D4502A";

const CSS = `
.wl-cur-up{animation:wl-cur-up .62s cubic-bezier(.2,1.15,.35,1) both}
.wl-cur-down{animation:wl-cur-down .42s cubic-bezier(.55,0,.8,.2) both}
@keyframes wl-cur-up{from{transform:translateY(100%)}to{transform:translateY(0)}}
@keyframes wl-cur-down{from{transform:translateY(0)}to{transform:translateY(100%)}}
.wl-in{animation:wl-in .3s ease both}
.wl-in-late{animation:wl-in .32s ease .3s both}
.wl-txt-in{animation:wl-in .4s ease .38s both}
.wl-out{animation:wl-out .26s ease both}
@keyframes wl-in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
@keyframes wl-out{from{opacity:1;transform:translateY(0)}to{opacity:0;transform:translateY(-10px)}}
.wl-leave .wl-d0{animation:wl-fade .16s ease both}
.wl-leave .wl-d1{animation:wl-down .26s cubic-bezier(.4,0,1,1) both}
.wl-leave .wl-d2{animation:wl-down .26s cubic-bezier(.4,0,1,1) .04s both}
.wl-leave .wl-d3{animation:wl-down .26s cubic-bezier(.4,0,1,1) .08s both}
.wl-leave .wl-d4{animation:wl-down .26s cubic-bezier(.4,0,1,1) .12s both}
.wl-leave .wl-btn{animation:wl-down .3s cubic-bezier(.4,0,1,1) .1s both}
@keyframes wl-fade{from{opacity:1}to{opacity:0}}
@keyframes wl-down{from{opacity:1;transform:translateY(0)}to{opacity:0;transform:translateY(16px)}}
.wl-ac-in1{animation:wl-ac .44s cubic-bezier(.2,.8,.2,1) .26s both}
.wl-ac-in2{animation:wl-ac .4s cubic-bezier(.2,.8,.2,1) .36s both}
.wl-ac-in3{animation:wl-ac .4s cubic-bezier(.2,.8,.2,1) .42s both}
.wl-ac-in4{animation:wl-ac .4s cubic-bezier(.2,.8,.2,1) .48s both}
@keyframes wl-ac{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}}
.wl-tile{background:#E7DCC8;color:#C4B59C;transition:background-color .35s ease,color .35s ease}
.wl-open .wl-tile{background:${ORANGE};color:#F7F2E8;animation:wl-pop .42s cubic-bezier(.3,1.5,.5,1) both}
.wl-bars{opacity:1;transition:opacity .2s ease}
.wl-open .wl-bars{opacity:0}
.wl-rowtxt{opacity:0;transform:translateY(4px);transition:opacity .3s ease,transform .3s ease}
.wl-open .wl-rowtxt{opacity:1;transform:translateY(0)}
.wl-badge{background:#1D1A15;transition:background-color .3s ease}
.wl-open .wl-badge{background:${ORANGE};animation:wl-pop .48s cubic-bezier(.3,1.6,.5,1) both}
.wl-lock{opacity:1;transform:scale(1);transition:opacity .15s ease,transform .2s ease}
.wl-open .wl-lock{opacity:0;transform:scale(.4)}
.wl-check{opacity:0;transform:scale(.4);transition:opacity .2s ease .12s,transform .32s cubic-bezier(.3,1.6,.5,1) .12s}
.wl-open .wl-check{opacity:1;transform:scale(1)}
@keyframes wl-pop{0%{transform:scale(1)}45%{transform:scale(1.15)}100%{transform:scale(1)}}
.wl-lbl{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:8px;white-space:nowrap;transition:opacity .22s ease,transform .22s ease}
.wl-on{opacity:1;transform:translateY(0)}
.wl-up{opacity:0;transform:translateY(-10px)}
.wl-dn{opacity:0;transform:translateY(10px)}
@media (prefers-reduced-motion: reduce){
  .wl-cur-up,.wl-cur-down,.wl-in,.wl-in-late,.wl-txt-in,.wl-out,.wl-ac-in1,.wl-ac-in2,.wl-ac-in3,.wl-ac-in4,
  .wl-leave .wl-d0,.wl-leave .wl-d1,.wl-leave .wl-d2,.wl-leave .wl-d3,.wl-leave .wl-d4,.wl-leave .wl-btn,
  .wl-open .wl-tile,.wl-open .wl-badge{animation:none}
  .wl-lbl,.wl-tile,.wl-bars,.wl-rowtxt,.wl-badge,.wl-lock,.wl-check{transition:none}
}
`;

// Placeholder rows on the access card: grey bars that turn into songs once
// MPTree may read them.
const AC_ROWS = [
  { t: "Midnight Drive", a: "Kite Season", w1: 118, w2: 74, d: "0s", d2: ".1s" },
  { t: "Paper Boats", a: "The Halogens", w1: 96, w2: 88, d: ".08s", d2: ".18s" },
  { t: "Static Bloom", a: "Marrow", w1: 108, w2: 56, d: ".16s", d2: ".26s" },
];

/** "Tap **Open app settings**": the starred parts in bold. */
const bold = (s: string): ReactNode => s.split("**").map((p, i) => i % 2 ? <b key={i}>{p}</b> : p);

const note = <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: "block" }}><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>;
const backChevron = <svg aria-hidden="true" width="10" height="17" viewBox="0 0 12 20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ display: "block", flexShrink: 0 }}><path d="M10 2L2 10l8 8" /></svg>;

export function WelcomeScreen({
  lang, onPickLang, music, onAllowMusic, onOpenAppSettings,
  updateNotices, onSetUpdateNotices, onEnter, onEntered, backRef, T,
}: {
  lang: LangPref;
  onPickLang: (l: LangPref) => void;
  music: MusicAccess;
  onAllowMusic: () => void;
  onOpenAppSettings: () => void;
  /** null hides the row: the demo has nothing to update. */
  updateNotices: boolean | null;
  onSetUpdateNotices: (on: boolean) => void;
  /** The tap on Enter, before the page leaves. */
  onEnter: () => void;
  /** The page is gone. */
  onEntered: () => void;
  /** The phone's Back button. The app calls it first while this page is up:
   *  true means it stepped back one level here, false that there is nowhere
   *  left to go back to and the app may close. */
  backRef: RefObject<(() => boolean) | null>;
  T: T;
}) {
  const [stage, setStage] = useState<Stage>("brand");
  const [prev, setPrev] = useState<Stage | null>(null);
  const [langOpen, setLangOpen] = useState(false);
  const [side, setSide] = useState(false);
  const [hop, setHop] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);
  // "Allowed" shows on the access page for a moment before it steps back.
  const [justAllowed, setJustAllowed] = useState(false);

  const timers = useRef<number[]>([]);
  const later = (ms: number, fn: () => void) => { timers.current.push(window.setTimeout(fn, ms)); };
  useEffect(() => {
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, []);

  const go = (to: Stage) => {
    setPrev(stage);
    setStage(to);
    // The owls face you on the first page and walk in profile on the others;
    // they turn in the air, half way through a little hop.
    const toSide = to !== "brand";
    if (toSide !== side) {
      later(240, () => setHop(true));
      later(400, () => setSide(toSide));
      later(640, () => setHop(false));
    }
  };

  // Access granted while the access page is up: the card fills in, the
  // button says Allowed, and the page steps back to the setup.
  const musicRef = useRef(music);
  useEffect(() => {
    const was = musicRef.current;
    musicRef.current = music;
    if (music !== "allowed" || was === "allowed" || stage !== "access") return;
    setJustAllowed(true);
    const id = window.setTimeout(() => { setJustAllowed(false); go("setup"); }, 1150);
    return () => clearTimeout(id);
  }, [music]); // eslint-disable-line react-hooks/exhaustive-deps

  const enter = () => {
    if (leaving) return;
    setLeaving(true);
    onEnter();
    later(1000, () => setGone(true));
    later(1400, onEntered);
  };

  // Back goes one level at a time, the way the page's own Back buttons do:
  // the language list closes, a later page returns to the one before it, and
  // only the first page lets the app close. While leaving it does nothing.
  useEffect(() => {
    backRef.current = () => {
      if (leaving) return true;
      if (langOpen) { setLangOpen(false); return true; }
      if (stage === "access") { go("setup"); return true; }
      if (stage === "setup") { go("brand"); return true; }
      return false;
    };
  });
  useEffect(() => () => { backRef.current = null; }, [backRef]);

  const langName = LANG_NAMES[lang === "auto" ? phoneLang() : lang];
  const allowed = music === "allowed";

  // One button for every page; only its words change, sliding up as you go.
  const labels = [t("Get started"), t("Enter MPTree"), t("Allow"), t("Allowed"), t("Open app settings")];
  const idx = stage === "brand" ? 0 : stage === "setup" ? 1
    : justAllowed || allowed ? 3 : music === "denied" ? 4 : 2;
  const primary = () => {
    if (stage === "brand") go("setup");
    else if (stage === "setup") { if (allowed) enter(); else go("access"); }
    else if (music === "denied") onOpenAppSettings();
    else if (music === "unasked") onAllowMusic();
  };
  const busy = stage === "access" && (music === "asking" || justAllowed);
  const onBrand = stage === "brand";

  const card: CSSProperties = {
    display: "flex", alignItems: "center", gap: 14, width: "100%", textAlign: "left", boxSizing: "border-box",
    background: T.dim, border: "none", borderRadius: 14, padding: "15px 16px",
    color: T.text, fontFamily: "inherit",
  };
  const sub: CSSProperties = { display: "block", fontSize: 12.5, color: T.textSub, lineHeight: 1.45, marginTop: 3 };
  const page: CSSProperties = {
    position: "absolute", inset: 0, boxSizing: "border-box", display: "flex", flexDirection: "column",
    padding: "calc(env(safe-area-inset-top, 0px) + 44px) 22px 0 22px",
  };
  // A round Back button whose left edge sits on the same line as the logo,
  // the heading and the cards, so the page has one clean left edge.
  const backBtn = (to: Stage, cls = "") => (
    <button className={cls} onClick={() => go(to)} aria-label={t("Back")} style={{
      alignSelf: "flex-start", width: 40, height: 40, padding: 0, borderRadius: 20, flexShrink: 0,
      display: "flex", alignItems: "center", justifyContent: "center",
      background: T.dim, border: "none", color: T.text, cursor: "pointer",
    }}><span style={{ marginLeft: -2 }}>{backChevron}</span></button>
  );
  const enterCls = (s: Stage) => prev === null ? "wl-in" : (s === "setup" && prev === "brand") ? "wl-in-late" : "wl-in";

  return (
    <div
      className={leaving ? "wl-leave" : ""}
      style={{
        position: "fixed", inset: 0, zIndex: 410, background: T.bg, color: T.text, overflow: "hidden",
        opacity: gone ? 0 : 1, transition: "opacity 0.35s ease", pointerEvents: leaving ? "none" : undefined,
      }}
    >
      <style>{CSS}</style>

      {/* ── The first page: the orange curtain and the name ── */}
      {(onBrand || prev === "brand") && (
        <div aria-hidden={!onBrand} style={{ position: "absolute", inset: 0, pointerEvents: onBrand ? undefined : "none" }}>
          {CURTAIN.map((top, i) => (
            <div key={i} className={onBrand ? "wl-cur-up" : "wl-cur-down"} style={{
              position: "absolute", bottom: -48, left: `${(i * 100) / CURTAIN.length}%`, width: `calc(${100 / CURTAIN.length}% + 1px)`,
              height: `calc(${((844 - top) / 844) * 100}% + 48px)`, background: ORANGE, animationDelay: `${i * 0.022}s`,
            }} />
          ))}
          <div className={onBrand ? "wl-txt-in" : "wl-out"} style={{ position: "absolute", left: 0, right: 0, top: "18%", textAlign: "center" }}>
            <div style={{ fontSize: 56, fontWeight: 500, lineHeight: "64px", color: T.text, fontFamily: "Jost, system-ui, sans-serif" }}>MPTree</div>
            <div style={{ marginTop: 6, fontSize: 16, fontWeight: 500, letterSpacing: "0.18em", marginRight: "-0.18em", color: T.textSub, fontFamily: "Jost, system-ui, sans-serif" }}>BY VERKUIJL</div>
            <div style={{ margin: "75px auto 0", maxWidth: 300, fontSize: 19, lineHeight: "27px", color: T.text, fontFamily: "'Times New Roman', Georgia, serif" }}>
              {t("A music player for the songs on your phone.")}
            </div>
          </div>
        </div>
      )}

      {/* ── Setup ── */}
      {(stage === "setup" || prev === "setup") && (
        <div key={"setup-" + stage} className={stage === "setup" ? enterCls("setup") : "wl-out"} style={{ ...page, pointerEvents: stage === "setup" ? undefined : "none" }}>
          {backBtn("brand", "wl-d0")}
          <div className="wl-d0" style={{ marginTop: 24 }}><Logo size={56} color={T.text} /></div>
          <div className="wl-d1" style={{ marginTop: 20, fontSize: 26, fontWeight: 800, lineHeight: "32px", letterSpacing: "-0.01em" }}>
            {t("A few things to set up before you start listening.")}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 28 }}>
            <button className="wl-d2" style={{ ...card, cursor: "pointer" }} onClick={() => setLangOpen(true)}>
              <span style={{ flex: 1, fontSize: 15.5, fontWeight: 600 }}>{t("Language")}</span>
              <span style={{ display: "flex", alignItems: "center", gap: 6, color: T.textSub, fontSize: 14 }}>{langName}<IC.ChevronR /></span>
            </button>
            <div className="wl-d3" style={card}>
              <span style={{ flex: 1 }}>
                <span style={{ fontSize: 15.5, fontWeight: 600 }}>{t("Your music")}</span>
                <span style={sub}>{t("MPTree needs to read the audio files on your phone. Nothing leaves it.")}</span>
              </span>
              {allowed
                ? <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13.5, fontWeight: 700, flexShrink: 0 }}>{IC.Check(T.text)}{t("Allowed")}</span>
                : music === "asking"
                ? <span style={{ color: T.textSub, fontSize: 13.5, flexShrink: 0 }}>…</span>
                : <button onClick={() => (music === "denied" ? go("access") : onAllowMusic())} style={{
                    flexShrink: 0, padding: "8px 14px", borderRadius: 18, cursor: "pointer", fontFamily: "inherit",
                    fontSize: 13.5, fontWeight: 700, background: T.accent, color: T.playBtnFg, border: "none",
                  }}>{t("Allow")}</button>}
            </div>
            {updateNotices !== null && (
              <button className="wl-d4" style={{ ...card, cursor: "pointer" }} onClick={() => onSetUpdateNotices(!updateNotices)} aria-pressed={updateNotices}>
                <span style={{ flex: 1 }}>
                  <span style={{ fontSize: 15.5, fontWeight: 600 }}>{t("Update notices")}</span>
                  <span style={sub}>{t("Tell me when a new version of MPTree is out.")}</span>
                </span>
                <Switch on={updateNotices} T={T} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── Music access ── */}
      {(stage === "access" || prev === "access") && (
        <div key={"access-" + stage} className={stage === "access" ? "" : "wl-out"} style={{ ...page, pointerEvents: stage === "access" ? undefined : "none" }}>
          {backBtn("setup")}
          <div className={"wl-ac-in1" + (allowed || justAllowed ? " wl-open" : "")} style={{ position: "relative", marginTop: 12, width: "100%", height: 176, flexShrink: 0 }}>
            <div style={{ position: "absolute", inset: 0, boxSizing: "border-box", borderRadius: 22, background: "#F7F2E8", padding: "16px 18px", display: "flex", flexDirection: "column", gap: 12 }}>
              {AC_ROWS.map(r => (
                <div key={r.t} style={{ display: "flex", alignItems: "center", gap: 14, height: 40 }}>
                  <span className="wl-tile" style={{ width: 40, height: 40, borderRadius: 11, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, transitionDelay: r.d, animationDelay: r.d }}>{note}</span>
                  <span style={{ position: "relative", flex: 1, height: 40 }}>
                    <span className="wl-bars" style={{ position: "absolute", left: 0, top: 8, display: "flex", flexDirection: "column", gap: 7, transitionDelay: r.d }}>
                      <span style={{ display: "block", width: r.w1, height: 10, borderRadius: 5, background: "#E7DCC8" }} />
                      <span style={{ display: "block", width: r.w2, height: 8, borderRadius: 4, background: "#EDE4D4" }} />
                    </span>
                    <span className="wl-rowtxt" style={{ position: "absolute", left: 0, top: 1, display: "flex", flexDirection: "column", transitionDelay: r.d2 }}>
                      <span style={{ fontSize: 14.5, fontWeight: 600, lineHeight: "19px", color: "#1D1A15", whiteSpace: "nowrap" }}>{r.t}</span>
                      <span style={{ fontSize: 12.5, lineHeight: "18px", color: "#5A5348", whiteSpace: "nowrap" }}>{r.a}</span>
                    </span>
                  </span>
                </div>
              ))}
            </div>
            <div className="wl-badge" style={{ position: "absolute", right: -12, bottom: -12, width: 58, height: 58, boxSizing: "border-box", borderRadius: 19, border: `4px solid ${T.bg}` }}>
              <svg className="wl-lock" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#F7F2E8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ position: "absolute", left: 12, top: 12, display: "block" }}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
              <svg className="wl-check" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#F7F2E8" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" style={{ position: "absolute", left: 12, top: 12, display: "block" }}><polyline points="20 6 9 17 4 12" /></svg>
            </div>
          </div>
          <div className="wl-ac-in2" style={{ marginTop: 34, fontSize: 26, fontWeight: 800, lineHeight: "32px", letterSpacing: "-0.01em" }}>{t("Music access needed")}</div>
          <div className="wl-ac-in3" style={{ marginTop: 8, fontSize: 15, lineHeight: "22px", color: T.textSub }}>
            {t("MPTree plays the songs on your device, so it needs permission to read your audio files.")}
          </div>
          {music === "denied" ? (
            <div className="wl-ac-in4" style={{ position: "relative", marginTop: 22, display: "flex", flexDirection: "column", gap: 14 }}>
              <span aria-hidden="true" style={{ position: "absolute", left: 14, top: 15, bottom: 15, width: 2, background: T.border }} />
              {[t("Tap **Open app settings**"), t("Go to **Permissions**"), t("**Music and audio**, then **Allow**")].map((s, i) => (
                <div key={i} style={{ position: "relative", display: "flex", alignItems: "center", gap: 14, minHeight: 30 }}>
                  <span style={{ position: "relative", zIndex: 1, width: 30, height: 30, borderRadius: 15, background: T.accent, color: T.playBtnFg, fontSize: 13, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, boxShadow: `0 0 0 4px ${T.bg}` }}>{i + 1}</span>
                  <span style={{ fontSize: 15, lineHeight: "21px", color: T.text }}>{bold(s)}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="wl-ac-in4" style={{ marginTop: 22, display: "flex", flexDirection: "column", gap: 12 }}>
              {[
                [t("It never uploads or shares anything."), <svg key="s" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>],
                [t("Everything stays on your phone."), <svg key="p" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18h2" /></svg>],
              ].map(([text, icon], i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ width: 32, height: 32, borderRadius: 16, background: T.dim, color: T.text, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{icon}</span>
                  <span style={{ fontSize: 14.5, lineHeight: "20px", color: T.text }}>{text}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── The owls, and the one button under them ── */}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: "calc(env(safe-area-inset-bottom, 0px) + 120px)", height: 114 }}>
        <WelcomeOwls side={side} hop={hop} run={leaving} onOrange={onBrand} />
      </div>
      <button
        className="wl-btn"
        onClick={busy ? undefined : primary}
        aria-label={labels[idx]}
        style={{
          position: "absolute", left: 22, right: 22, bottom: "calc(env(safe-area-inset-bottom, 0px) + 24px)", height: 56,
          overflow: "hidden", border: "none", borderRadius: 14, fontSize: 16, fontWeight: 700, fontFamily: "inherit", cursor: "pointer",
          background: onBrand ? "#F7F2E8" : T.accent, color: onBrand ? "#1D1A15" : T.playBtnFg,
          transition: "background-color .35s ease, color .35s ease, opacity .2s ease",
          opacity: stage === "access" && music === "asking" ? 0.6 : 1,
        }}
      >
        {labels.map((l, i) => (
          <span key={i} aria-hidden="true" className={"wl-lbl " + (i === idx ? "wl-on" : i < idx ? "wl-up" : "wl-dn")}>
            {i === 3 && IC.Check("currentColor")}{l}
          </span>
        ))}
      </button>

      {langOpen && (
        <LanguageSheet value={lang} onPick={l => { onPickLang(l); setLangOpen(false); }} onClose={() => setLangOpen(false)} T={T} />
      )}
    </div>
  );
}
