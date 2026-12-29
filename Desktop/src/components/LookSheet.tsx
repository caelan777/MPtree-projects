import { useEffect, useRef, useState, type ReactNode } from "react";
import { BackButton, PAGE_IN, PageInStyle, WideTop, usePageOnTop } from "./FullPage";
import { AskBox } from "./ConfirmSheet";
import { MiniDeck } from "../desktop/DeckFlowers";
import { Timeline } from "./Timeline";
import { viewW, viewLeft } from "../utils";
import { makeSH, cardPalette, isDarkPalette, SHADE_PREVIEW, isWide, pageColumn, pageFrame, pagePad, TITLE_H, fs, fw, rad, type T } from "../themes";
import type { Theme } from "../types";
import { t, tn } from "../i18n";
import { IC } from "./Icons";
import { SpinningDisc } from "./SpinningDisc";
import { LanternGate } from "./LanternGate";
import { StyleReveal } from "./StyleReveal";
import { primeLanternVoice } from "../lanternVoice";
import { usePro, ADS_ON } from "../pro";
import { System, isDesktop } from "../plugins";
import { MARK_PATH } from "./Logo";
import { CropSheet } from "../lazySheets";
import {
  useBackground, previewBackground, keepBackground, endBackgroundPreview, hasBackgroundChanges, hasBackground, STRENGTH_MIN, STRENGTH_MAX,
} from "../background";
import { lanternBackdrop } from "../lanternFigure";
import {
  useLook, getLook, previewLook, keepPreview, endPreview, hasLookChanges, isFreeLook, setLookBack, setLookLeave, isFreeVinyl, loadLanternLock, lanternLockDays, lockLantern, unlockLantern,
  lanternAsked, markLanternAsked, FREE, FLOWER_RECORDS, FLOWER_KINDS, AVIELA_CARDS, LANTERN_RECORDS, LANTERN_CARDS, LANTERN_COLOURS,
  saveLook, isFlowerRecord, isLanternRecord, TIMELINES, customOf, wornFlowers, flowersOf, avielaWith, type TimelineKind,
  type Look, type CardShade, type VinylSkin, type DarkShade, type LightShade, type FlowerRecord, type Flowers, type AvielaFlowers, type LanternRecord, type AppColour, type AppIcon,
} from "../look";
import { groundFlowers, cardFlowers, cornerFlowers, logoFlower, toneOf, type Tone } from "../flowers";
import { ProQuickSheet } from "./ProQuickSheet";
import { LOCK_RED } from "./lockRed";
import { StickerEditor, NameDialog } from "./Stickers";
import { setupById, newSetupId, freeName, MAX_SETUPS, type Sticker, type StickerEnv } from "../stickers";
import { stickerArt } from "../flowers";

// ─── PERSONALISE (Pro) ───────────────────────────────────────────────────────
// Laid out the way Android's own "Wallpaper & style" is: what MPTree will look
// like at the top, large, getting smaller as the page is scrolled; under it one
// the two custom styles side by side, then one row for each kind of choice:
// the background photo, the colours, the header card, the app icon and the
// record. A row opens its choices on a page of its own, laid out over the whole
// width, with a way back; a style's page keeps its choices in sideways rows.
//
// Aviela is pink with flowers, and which flowers is a choice: its records, the
// ways for the app to wear them, and a header card in white, pink or black.
// Lantern is green light: its own records and header cards, on black, white or
// paper. Put on, each brings its own app icon too. Tapping one opens its page.
//
// Lantern asks something first, of whoever has Pro, the first time only: a
// ring comes up with "Are you afraid?" (LanternGate). No lets them in. Yes
// shuts Lantern for a week. Both styles open out of the place that was
// tapped (StyleReveal): green light for Lantern, a pink bloom for Aviela.
//
// Nothing here is kept until Apply. Every pick is shown at once, everywhere,
// and only Apply keeps it; leaving with something not applied asks whether to
// throw it away. The app icon waits for Apply even to be shown, since changing
// it can move it on the home screen. Without Pro, Apply becomes a way to Pro
// as soon as anything locked is on show.
//
// There is no dark or light to choose here. A colour is dark or it is light,
// and picking one puts the app in that mode; the header card and the record
// are one choice, kept for both.
//
// The pictures at the top are not drawings. One is a copy of the app as it is
// on screen right now, taken again after every change (AppCopy); the other is
// the real player sheet, handed in by App. Both are shrunk with a transform.
//

type LookSheetProps = {
  theme: Theme;
  onSetTheme: (t: Theme) => void;
  /** The real player sheet, for the second small screen. Left out where the
   *  player is not a sheet (the wide window on Windows). */
  player?: ReactNode;
  onNeedPro: () => void;
  onToast: (msg: string) => void;
  onClose: () => void;
  /** Drawn out of sight beforehand (App.tsx), so it is not a page yet. */
  warm?: boolean;
  /** Stickers are being put down by hand: the songs show under it meanwhile. */
  onSticking?: (on: boolean) => void;
  T: T;
};

/** A little screen in a palette: the header card, two rows, the play button. */
function Screen({ p }: { p: T }) {
  return (
    <div style={{ width: 64, height: 64, borderRadius: rad(12), background: p.bg, border: `1px solid ${p.border}`, position: "relative", overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 6, right: 6, top: 6, height: 18, borderRadius: rad(6), background: p.playerBg, border: `1px solid ${p.border}` }} />
      <div style={{ position: "absolute", left: 9, top: 32, width: 30, height: 5, borderRadius: 3, background: p.text }} />
      <div style={{ position: "absolute", left: 9, top: 41, width: 20, height: 4, borderRadius: 2, background: p.muted }} />
      <div style={{ position: "absolute", right: 8, bottom: 8, width: 13, height: 13, borderRadius: rad(7), background: p.accent }} />
    </div>
  );
}

/** The header card itself, small, entirely in its own palette. */
function Card({ p }: { p: T }) {
  return (
    <div style={{ width: 92, height: 64, borderRadius: rad(13), background: p.playerBg, border: `1px solid ${p.border}`, position: "relative", overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 9, top: 10, width: 12, height: 11, borderRadius: 2, background: p.text }} />
      <div style={{ position: "absolute", left: 30, top: 9, width: 36, height: 13, borderRadius: rad(7), background: p.surface, border: `1px solid ${p.border}` }}>
        <div style={{ position: "absolute", left: 1, top: 1, width: 17, height: 9, borderRadius: rad(5), background: p.accent }} />
      </div>
      <div style={{ position: "absolute", left: 9, right: 9, top: 32, height: 12, borderRadius: 4, background: p.surface, border: `1px solid ${p.border}` }} />
      <div style={{ position: "absolute", left: 9, top: 50, width: 22, height: 4, borderRadius: 2, background: p.muted }} />
    </div>
  );
}

function Tile({ selected, onClick, label, children, T, locked, round, w }: {
  selected: boolean; onClick: () => void; label: string; children: ReactNode; T: T; locked?: boolean;
  /** Wide window: what is on it is round (a record), so its ring is too. */
  round?: boolean; w?: number;
}) {
  if (isWide()) return (
    <button type="button" className="stile" onClick={onClick} aria-pressed={selected}
      style={{ width: w ?? (round ? 84 : 72), color: selected ? T.text : T.textSub }}>
      <span style={{ position: "relative", display: "block", padding: 4, borderRadius: round ? "50%" : 7, width: w ? "100%" : "max-content", boxSizing: "border-box", boxShadow: `inset 0 0 0 2px ${selected ? T.accent : "transparent"}` }}>
        {children}
        {locked && (
          <span style={{ position: "absolute", right: 2, bottom: 2, width: 20, height: 20, borderRadius: "50%", background: T.bg, boxShadow: `inset 0 0 0 1px ${T.border}`, display: "grid", placeItems: "center", color: LOCK_RED }}>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><rect x="5" y="11" width="14" height="10" rx="1.5" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
          </span>
        )}
      </span>
      <span style={{ display: "block", fontSize: 15, lineHeight: "19px", fontWeight: selected ? 500 : 400, marginTop: 5, padding: "0 4px", overflowWrap: "anywhere" }}>{label}</span>
    </button>
  );
  return (
    <button
      onClick={onClick}
      aria-pressed={selected}
      style={{
        display: "flex", flexDirection: "column", alignItems: "center", gap: 6, flexShrink: 0,
        background: "transparent", border: "none", cursor: "pointer", padding: 0,
        fontFamily: "inherit", color: selected ? T.text : T.muted,
      }}
    >
      <div style={{
        position: "relative", borderRadius: rad(16), padding: 3,
        border: `2px solid ${selected ? T.accent : "transparent"}`,
        transition: "border-color 0.15s ease",
      }}>
        {children}
        {locked && (
          <span style={{ position: "absolute", right: 1, bottom: 1, width: 20, height: 20, borderRadius: 10, background: T.sheetBg, border: `1px solid ${T.border}`, display: "grid", placeItems: "center", color: LOCK_RED }}>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
          </span>
        )}
      </div>
      <span style={{ fontSize: fs(12), fontWeight: selected ? 700 : 500, textAlign: "center", lineHeight: 1.25, maxWidth: 100 }}>{label}</span>
    </button>
  );
}

function Row(p: { title: string; aside?: ReactNode; children: ReactNode; T: T; framed?: boolean }) {
  // The wide window has room for all of them: a name, and the choices beside it.
  if (isWide()) return (
    <section className="sgroup" aria-label={p.title} style={{ borderTop: `1px solid ${p.T.border}` }}>
      <h2 style={{ color: p.T.textSub }}>{p.title}</h2>
      <div className="stiles">{p.children}</div>
    </section>
  );
  return <SideRow {...p} />;
}

function SideRow({ title, aside, children, T, framed }: { title: string; aside?: ReactNode; children: ReactNode; T: T; framed?: boolean }) {
  const scroller = useRef<HTMLDivElement>(null);
  // Whether there is more to the right. A cut-off tile alone is easy to miss,
  // so the edge fades and carries an arrow until the end is reached.
  const [more, setMore] = useState(false);
  const measure = () => {
    const el = scroller.current;
    if (el) setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  };
  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  });

  return (
    <div style={{ marginTop: 16 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: framed ? "0 14px" : "0 20px", marginBottom: 7 }}>
        <span style={{ ...makeSH(T).lbl, margin: 0 }}>{title}</span>
        {aside}
      </div>
      <div style={{ position: "relative" }}>
        {/* Scrolls sideways on a narrow phone rather than wrapping into a grid
            that pushes the last row off the sheet. */}
        <div ref={scroller} onScroll={measure}
          style={{ display: "flex", gap: 8, overflowX: "auto", padding: framed ? "2px 10px 4px" : "2px 16px 4px", scrollbarWidth: "none" }}>
          {children}
        </div>
        <div aria-hidden style={{
          position: "absolute", top: 0, right: 0, bottom: 0, width: 56, pointerEvents: "none",
          background: `linear-gradient(to right, transparent, ${T.sheetBg} 85%)`,
          opacity: more ? 1 : 0, transition: "opacity 0.2s",
        }} />
        {more && (
          <button
            onClick={() => scroller.current?.scrollBy({ left: scroller.current.clientWidth * 0.7, behavior: "smooth" })}
            aria-label={t("More")}
            style={{
              position: "absolute", right: 8, top: 23, width: 28, height: 28, borderRadius: 14,
              display: "grid", placeItems: "center", padding: 0, cursor: "pointer",
              background: T.surface, border: `1px solid ${T.border}`, color: T.text,
              boxShadow: "0 2px 8px rgba(0,0,0,0.18)",
            }}
          >
            <IC.ChevronR />
          </button>
        )}
      </div>
    </div>
  );
}


/** Choices laid out over the width of the page, as many to a line as fit. */
function Grid({ children }: { children: ReactNode }) {
  if (isWide()) return <div className="stiles" style={{ paddingTop: 6 }}>{children}</div>;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(100px, 1fr))", gap: "14px 4px", justifyItems: "center", padding: "6px 12px 0" }}>
      {children}
    </div>
  );
}

/** The app in a named style, small, wearing one kind of flowers or of light.
 *  Drawn at twice the size and halved, so they are the real ones, only smaller. */
function FlowerScreen({ kind, app, card, tone }: { kind: Flowers; app: T; card: T; tone: Tone }) {
  const inCard = cardFlowers(kind, tone);
  const inCorner = cornerFlowers(kind, tone);
  return (
    <div style={{ width: 92, height: 64, borderRadius: rad(13), overflow: "hidden", border: `1px solid ${app.border}`, boxSizing: "border-box" }}>
      <div style={{ width: 184, height: 128, transform: "scale(0.5)", transformOrigin: "top left", position: "relative", backgroundColor: app.bg, ...groundFlowers(kind) }}>
        <div style={{ position: "absolute", left: 10, right: 10, top: 10, height: 62, borderRadius: rad(16), background: card.playerBg, border: `1px solid ${card.border}`, overflow: "hidden", boxSizing: "border-box", zIndex: 0 }}>
          {inCard && <div style={inCard} />}
          {inCorner && <div style={inCorner} />}
          <div style={{ position: "absolute", left: 14, top: 13, width: 26, height: 22, borderRadius: 4, background: card.text }}>
            {kind === "mark" && <span style={{ position: "absolute", right: -13, top: -7, width: 19, height: 19, backgroundImage: logoFlower(), backgroundSize: "contain" }} />}
          </div>
          <div style={{ position: "absolute", left: 14, bottom: 11, width: 44, height: 6, borderRadius: 3, background: card.muted }} />
        </div>
        {kind !== "meadow" && <>
          <div style={{ position: "absolute", left: 16, top: 88, width: 80, height: 9, borderRadius: rad(5), background: app.text }} />
          <div style={{ position: "absolute", left: 16, top: 106, width: 52, height: 7, borderRadius: 4, background: app.muted }} />
        </>}
      </div>
    </div>
  );
}

// ─── THE APP, SMALL ──────────────────────────────────────────────────────────

/**
 * A copy of the app as it is on screen: the same elements with the same
 * styles, cloned and shrunk. Nearly every style in MPTree is written on the
 * element itself, so a clone looks exactly like what it was cloned from. It is
 * taken again whenever `stamp` changes, which is whenever the look does.
 *
 * The pages lying over the app (this one, and Settings under it) are left out.
 */
function AppCopy({ stamp, width, height, scale }: { stamp: string; width: number; height: number; scale: number }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let second = 0;
    // Two frames on: the app has drawn its new colours by then.
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        const app = document.querySelector<HTMLElement>("[data-app-shell]");
        const into = host.current;
        if (!app || !into) return;
        const copy = app.cloneNode(true) as HTMLElement;
        copy.removeAttribute("data-app-shell");
        copy.querySelectorAll<HTMLElement>("*").forEach(n => {
          if (n.style.position === "fixed" && Number(n.style.zIndex) >= 400) n.remove();
        });
        copy.style.minHeight = "0";
        copy.style.height = "100%";
        into.replaceChildren(copy);
      });
    });
    return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); };
  }, [stamp, width, height]);
  // The transform also makes this the box that the app's fixed pieces (the
  // small player, the shuffle button) are placed in, so they land where they
  // are on the real screen.
  return (
    <div ref={host} style={{
      position: "absolute", top: 0, left: 0, width, height, overflow: "hidden",
      transform: `scale(${scale})`, transformOrigin: "top left", pointerEvents: "none",
    }} />
  );
}

/** A whole look in one tile: the app's colour, the header card on it, and
 *  its record in the corner. */
function Swatch({ app, card, vinyl, flowers = "none", tone = "white", height = 76 }: { app: T; card: T; vinyl: VinylSkin; flowers?: Flowers; tone?: Tone; height?: number }) {
  const inCard = cardFlowers(flowers, tone);
  // The corner pictures are larger than this little card, so they are halved.
  const halved = flowers === "sprig" || flowers === "lines" ? { backgroundSize: "65px 42px" } : flowers === "corners" ? { backgroundSize: "39px 26px" } : null;
  return (
    <div style={{ height, borderRadius: rad(12), backgroundColor: app.bg, ...groundFlowers(flowers), border: `1px solid ${app.border}`, position: "relative", overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 7, right: 7, top: 7, height: 24, borderRadius: rad(8), background: card.playerBg, border: `1px solid ${card.border}`, boxSizing: "border-box", overflow: "hidden", zIndex: 0 }}>
        {inCard && <div style={{ ...inCard, ...halved }} />}
        <div style={{ position: "absolute", left: 7, top: 8, width: 18, height: 6, borderRadius: 3, background: card.text }} />
        <div style={{ position: "absolute", right: 7, top: 7, width: 22, height: 8, borderRadius: 4, background: card.accent }} />
      </div>
      <div style={{ position: "absolute", left: 10, top: 42, width: 46, height: 5, borderRadius: 3, background: app.text }} />
      <div style={{ position: "absolute", left: 10, top: 53, width: 30, height: 4, borderRadius: 2, background: app.muted }} />
      <div style={{ position: "absolute", right: 7, bottom: 6 }}><SpinningDisc size={30} skin={vinyl} /></div>
    </div>
  );
}

/** The timeline that is picked, at its real size and to be tried: in the wide
 *  window the player it is for is not in sight here. */
function TimelineTry({ kind, T }: { kind: TimelineKind; T: T }) {
  const all = 214_000;
  const [at, setAt] = useState(86_000);
  const time = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;
  return (
    <div style={{ flexBasis: "100%", maxWidth: 460, padding: "10px 4px 12px" }}>
      {kind === "line" ? (
        <input type="range" className="sline" min={0} max={all} step={250} value={at} aria-label={t("Timeline")} onChange={e => setAt(Number(e.target.value))}
          style={{ width: "100%", display: "block", ["--on" as string]: T.text, ["--off" as string]: T.sliderBg, ["--at" as string]: `${(at / all * 100).toFixed(2)}%` }} />
      ) : <Timeline kind={kind} currentTime={at} duration={all} fmt={time} seed="MPTree" T={T} onSeekStart={() => {}} onSeek={setAt} onSeekEnd={setAt} />}
    </div>
  );
}

/** A timeline drawn small, for the test build's row of them. */
function TimelineArt({ kind, T }: { kind: TimelineKind; T: T }) {
  const on = T.text, off = T.sliderBg;
  const p = 0.4;
  let inner: ReactNode;
  if (kind === "line") inner = <div style={{ position: "relative", height: 3, borderRadius: 2, background: off }}><i style={{ position: "absolute", left: `${p * 100}%`, top: -4, width: 11, height: 11, marginLeft: -5, borderRadius: rad(6), background: on }} /></div>;
  else if (kind === "thick") inner = <div style={{ height: 8, borderRadius: 4, background: off, overflow: "hidden" }}><div style={{ width: `${p * 100}%`, height: "100%", background: on }} /></div>;
  else if (kind === "wave") inner = <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: 20 }}>{[6, 12, 8, 16, 10, 18, 7, 14, 9, 12, 6].map((h, i) => <i key={i} style={{ width: 2, height: h, borderRadius: 1, background: i < 5 ? on : off }} />)}</div>;
  else if (kind === "dots") inner = <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ width: i === 3 ? 8 : 4, height: i === 3 ? 8 : 4, borderRadius: 4, background: i <= 3 ? on : off }} />)}</div>;
  else if (kind === "ruler") inner = <div style={{ position: "relative", display: "flex", alignItems: "flex-end", justifyContent: "space-between", height: 16 }}>{Array.from({ length: 13 }, (_, i) => <i key={i} style={{ width: 1.5, height: i % 4 === 0 ? 10 : 5, background: i < 5 ? T.textSub : off }} />)}<i style={{ position: "absolute", left: `${p * 100}%`, bottom: 0, width: 2, height: 18, background: on }} /></div>;
  else if (kind === "thumb") inner = <div style={{ position: "relative", height: 3, borderRadius: 2, background: off }}><span style={{ position: "absolute", left: `${p * 100}%`, top: -7, width: 24, height: 16, marginLeft: -12, borderRadius: 8, background: on, color: T.bg, fontSize: fs(8), fontWeight: fw(800), display: "grid", placeItems: "center" }}>0:49</span></div>;
  else inner = <div style={{ display: "grid", placeItems: "center" }}><svg width="40" height="40" viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="none" stroke={off} strokeWidth="3" /><circle cx="20" cy="20" r="16" fill="none" stroke={on} strokeWidth="3" strokeDasharray="40 101" transform="rotate(-90 20 20)" strokeLinecap="round" /></svg></div>;
  return <div style={{ width: 64, height: 64, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 6px", boxSizing: "border-box" }}>{inner}</div>;
}

const Lock = ({ T }: { T: T }) => (
  <span style={{ width: 20, height: 20, borderRadius: 10, background: T.sheetBg, border: `1px solid ${T.border}`, display: "grid", placeItems: "center", color: LOCK_RED, flexShrink: 0 }}>
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
  </span>
);

/** A group of choices on a style's page: a panel with its name on top and
 *  its choices in a row that scrolls sideways. */
function Group({ title, children, T }: { title: string; children: ReactNode; T: T }) {
  if (isWide()) return <Row T={T} title={title}>{children}</Row>;
  return (
    <div style={{ margin: "12px 12px 0", border: `1px solid ${T.border}`, borderRadius: rad(18), paddingBottom: 12 }}>
      <Row T={T} framed title={title}>{children}</Row>
    </div>
  );
}

/** The launcher icons, drawn the way Branding/build-alt-icons.mjs draws them
 *  for Android. Change one, change the other. */
function IconArt({ icon, size }: { icon: AppIcon; size: number }) {
  const markAt = (w: number, color: string) => {
    const off = (108 - w) / 2;
    return (
      <g transform={`translate(${off} ${off}) scale(${w / 1000})`}>
        <path d={MARK_PATH} fill={color} fillRule="evenodd" />
      </g>
    );
  };
  const rings = [];
  for (let r = 20; r <= 60; r += 2.5) rings.push(<circle key={r} cx="54" cy="54" r={r} fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth="0.5" />);
  const petals = [];
  for (let i = 0; i < 6; i++) petals.push(<path key={i} d="M0,0C4.2,-3 4.2,-9 0,-10C-4.2,-9 -4.2,-3 0,0Z" transform={`rotate(${i * 60})`} fill="#ee8fb4" />);
  return (
    // The ring keeps a white icon visible on a white page.
    <svg width={size} height={size} viewBox="0 0 108 108" style={{ display: "block", borderRadius: "26%", boxShadow: "0 0 0 1px rgba(128,128,128,0.35)" }}>
      {icon === "classic" && <><rect width="108" height="108" fill="#000" />{markAt(52, "#fff")}</>}
      {icon === "light"   && <><rect width="108" height="108" fill="#fff" />{markAt(52, "#000")}</>}
      {icon === "vinyl"   && <>
        <rect width="108" height="108" fill="#0b0b0b" />{rings}
        <circle cx="54" cy="54" r="34" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="0.8" />
        <circle cx="54" cy="54" r="17" fill="#fff" />{markAt(20, "#000")}
      </>}
      {icon === "stamp"   && <>
        <rect width="108" height="108" fill="#fff" />
        <circle cx="54" cy="54" r="29" fill="#000" />{markAt(30, "#fff")}
      </>}
      {icon === "aviela"  && <>
        <rect width="108" height="108" fill="#ffd5e6" />{markAt(43.2, "#20181b")}
        <g transform="translate(74 33) scale(1.3)">{petals}<circle r="2" fill="#f3c14b" /></g>
      </>}
      {icon === "lantern" && <>
        <rect width="108" height="108" fill="#050906" />
        <circle cx="54" cy="54" r="40" fill="rgba(53,224,138,0.06)" />
        <circle cx="54" cy="54" r="31" fill="rgba(53,224,138,0.10)" />
        <circle cx="54" cy="54" r="23" fill="rgba(53,224,138,0.14)" />
        {markAt(43.2, "#35e08a")}
      </>}
    </svg>
  );
}

// ─── the icon on a home screen ───────────────────────────────────────────────
// Design 17A (Caelan, 21 Nov): the icon among others on a home screen in the
// colours of the person's own wallpaper. Android hands any app those colours
// (System.wallpaperColors); the wallpaper itself only with an all-files
// permission a music player cannot have on Play, so this is drawn, not shot.
// The other apps are blank tiles: no one else's logos.
const NO_COLOURS = ["#24395a", "#4f6f8f", "#d9b48f"];
function luminance(hex: string): number {
  const n = parseInt(hex.replace("#", ""), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
function HomePreview({ icon, width, height }: { icon: AppIcon; width: number; height: number }) {
  const [colours, setColours] = useState<string[]>(NO_COLOURS);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    System.wallpaperColors().then(r => { if (r.colors?.length) setColours(r.colors); }).catch(() => {});
    const tick = window.setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(tick);
  }, []);
  const c = [colours[0], colours[1] ?? colours[0], colours[2] ?? colours[1] ?? colours[0]];
  const light = (luminance(c[0]) + luminance(c[1]) + luminance(c[2])) / 3 > 0.45;
  const ink = light ? "#111111" : "#ffffff";
  const blank = light ? "rgba(0,0,0,0.10)" : "rgba(255,255,255,0.26)";
  const size = Math.round(Math.max(28, Math.min(50, height * 0.155)));
  const rows = height >= 250 ? 2 : 1;
  const gap = Math.round(size * 0.3);
  const app = (mine: boolean, key: number) => (
    <div key={key} style={{ width: size + 8, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
      {mine
        ? <div style={{ borderRadius: "26%", boxShadow: "0 4px 14px rgba(0,0,0,0.3)" }}><IconArt icon={icon} size={size} /></div>
        : <div style={{ width: size, height: size, borderRadius: "30%", background: blank }} />}
      <span style={{ fontSize: fs(10.5), fontWeight: fw(600), color: ink, height: 13, lineHeight: "13px" }}>{mine ? "MPTree" : ""}</span>
    </div>
  );
  return (
    <div style={{ position: "absolute", inset: 0, width, height, background: `linear-gradient(160deg, ${c[0]} 0%, ${c[1]} 50%, ${c[2]} 100%)`, color: ink, overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 20, top: Math.round(height * 0.06), fontSize: Math.round(Math.max(22, Math.min(54, height * 0.15))), fontWeight: fw(300), letterSpacing: "-0.02em", lineHeight: 1 }}>
        {now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
      </div>
      {rows > 1 && (
        <div style={{ position: "absolute", left: 22, top: Math.round(height * 0.06 + height * 0.17), fontSize: fs(13), fontWeight: fw(600) }}>
          {now.toLocaleDateString([], { weekday: "short", day: "numeric", month: "long" })}
        </div>
      )}
      <div style={{ position: "absolute", left: 16, right: 16, bottom: size + 34, display: "grid", gridTemplateColumns: "repeat(4, 1fr)", rowGap: gap, justifyItems: "center" }}>
        {Array.from({ length: rows * 4 }, (_, i) => app(i === (rows - 1) * 4 + 1, i))}
      </div>
      <div style={{ position: "absolute", left: 12, right: 12, bottom: 10, height: size + 18, borderRadius: rad(22), background: light ? "rgba(255,255,255,0.45)" : "rgba(255,255,255,0.16)", display: "grid", gridTemplateColumns: "repeat(4, 1fr)", alignItems: "center", justifyItems: "center" }}>
        {[0, 1, 2, 3].map(i => <div key={i} style={{ width: size - 6, height: size - 6, borderRadius: "30%", background: blank }} />)}
      </div>
    </div>
  );
}

type Point = { x: number; y: number };
/** The pages under the small screens: the list of choices, a style's own
 *  page, or one kind of choice on its own. */
type Page = "main" | "aviela" | "lantern" | "background" | "colours" | "card" | "icons" | "records" | "stickers";

export function LookSheet({ theme, onSetTheme, player, onNeedPro, onToast, onClose, warm, onSticking, T }: LookSheetProps) {
  const onTop = usePageOnTop(420, !warm);
  const sh = makeSH(T);
  const wide = isWide();
  const pro = usePro();
  const look = useLook();
  const bg = useBackground();
  const dark = theme === "dark";
  // Which page is open. The phone's back button goes back a page first.
  const [page, setPage] = useState<Page>("main");
  // Lantern's question, while it is being asked, and how many days Lantern is
  // still shut for after a yes.
  const [asking, setAsking] = useState(false);
  // Keeping something locked: the small "part of Pro" sheet over the preview.
  const [quick, setQuick] = useState(false);
  const [shutDays, setShutDays] = useState(0);
  useEffect(() => { loadLanternLock().then(setShutDays).catch(() => {}); }, []);
  // A named style opening out of where it was tapped.
  const [reveal, setReveal] = useState<{ kind: "aviela" | "lantern"; at: Point } | null>(null);
  // "Discard changes?", while it is asked.
  const [confirming, setConfirming] = useState(false);
  // Stickers: the setup being put together by hand (StickerEditor), and the
  // rename and delete questions on the Stickers page.
  const [editing, setEditing] = useState<{ env: StickerEnv; id: string | null; items: readonly Sticker[]; name: string } | null>(null);
  // The Stickers page: Aviela's row opened before anything in it is picked.
  const [avielaRow, setAvielaRow] = useState(false);
  const sticks = !!editing;
  useEffect(() => { onSticking?.(sticks); return () => onSticking?.(false); }, [sticks, onSticking]);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  // A photo picked for the background, being placed.
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  // The icon the launcher shows now. It only changes on Apply: switching it
  // can move it on the home screen, which is not for every tap.
  const [appIcon, setAppIcon] = useState<AppIcon>(look.icon);
  useEffect(() => { System.getAppIcon().then(r => setAppIcon(r.icon as AppIcon)).catch(() => {}); }, []);
  // In a wide window the header card is not shown; the sidebar wears it.
  const cardWord = isWide() ? t("Sidebar") : t("Header card");
  // A background tried and not kept goes when the page does, however it goes.
  useEffect(() => () => endBackgroundPreview(), []);

  // The window's size, which the small copies are a fraction of.
  const [win, setWin] = useState({ w: viewW(), h: window.innerHeight });
  useEffect(() => {
    const measure = () => setWin({ w: viewW(), h: window.innerHeight });
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  // ── The two small screens ──
  // Large at the top of the page, and smaller as it is scrolled, as Android's
  // own "Wallpaper & style" does. They sit in a block of their full height
  // that scrolls with the page and then sticks with only its bottom showing,
  // so nothing below them moves when they change size: the page's own height
  // never changes, which is what kept the list from jumping on the way up.
  // Two screens, the songs and the player; the Stickers page only needs the
  // songs, and so does Background, where that one screen is larger (Caelan,
  // 21 Nov: the player told nothing there, and there was room to spare).
  const withPlayer = !!player && page !== "stickers" && page !== "background";
  const panes = withPlayer ? 2 : 1;
  const room = (isWide() ? 520 : win.w - 32) - (panes - 1) * 12;
  const big = Math.min(page === "background" ? 0.56 : 0.42, room / panes / win.w);
  const small = Math.min(big, 0.2);
  const PAD = 16;
  const bigH = Math.round(win.h * big) + PAD;
  const range = Math.round(win.h * (big - small));
  const [scrolled, setScrolled] = useState(0);
  const frame = useRef(0);
  const body = useRef<HTMLDivElement>(null);
  const onScroll = () => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => setScrolled(Math.min(range, Math.max(0, body.current?.scrollTop ?? 0))));
  };
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const shrink = range > 0 ? scrolled / range : 0;
  const scale = big + (small - big) * shrink;
  const pane: React.CSSProperties = {
    width: Math.round(win.w * scale), height: Math.round(win.h * scale), flexShrink: 0,
    position: "relative", overflow: "hidden", borderRadius: rad(16) + 6 * (1 - shrink), background: T.bg,
    border: `1px solid ${T.border}`, boxShadow: "0 8px 24px rgba(0,0,0,0.22)",
  };
  // Every page starts at its top, with the screens large again.
  const go = (next: Page) => {
    setPage(next);
    if (body.current) body.current.scrollTop = 0;
    setScrolled(0);
  };

  // A colour brings its mode with it, so a pick can change the mode too, and
  // that has to go back with it when the pick is thrown away. `kept` is the
  // mode that was applied: the one the page opened in, or the last Apply.
  const [keptTheme, setKeptTheme] = useState<Theme>(theme);
  const kept = useRef<Theme>(theme);
  const now = useRef(theme);
  useEffect(() => { now.current = theme; kept.current = keptTheme; }, [theme, keptTheme]);
  // However the page goes, an unapplied mode does not stay behind.
  useEffect(() => () => {
    if (now.current !== kept.current) onSetTheme(kept.current);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** A new icon was applied. Nothing is asked and nothing closes: it is kept
   *  as pending, and Android switches to it once MPTree is left
   *  (SystemPlugin.handleOnStop). */
  const applyIcon = () => {
    const want = getLook().icon;
    if (want === appIcon) return;
    System.setAppIcon({ icon: want, restart: false })
      .then(() => setAppIcon(want))
      .catch(() => onToast(t("This phone did not let MPTree change its icon")));
  };

  // Bought Pro while trying something: keep what is showing.
  const wasPro = useRef(pro);
  useEffect(() => {
    if (pro && !wasPro.current) { setKeptTheme(theme); keepPreview(); void keepBackground(); applyIcon(); }
    wasPro.current = pro;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pro, theme]);

  // What has been changed and not applied, and whether it needs Pro to keep.
  const changed = hasLookChanges() || theme !== keptTheme || hasBackgroundChanges();
  const needsPro = !pro && (!isFreeLook(look) || hasBackground(bg));
  const apply = () => {
    keepPreview();
    void keepBackground();
    setKeptTheme(theme);
    // A new icon brings its own question, which says enough on its own.
    if (getLook().icon !== appIcon) applyIcon();
    else onToast(t("Applied"));
  };
  // Wide window: another page was asked for from the menu while something here
  // is not applied yet. Thrown away, that page opens after all.
  const goingTo = useRef<(() => void) | null>(null);
  useEffect(() => {
    setLookLeave(then => {
      if (!changed) return false;
      goingTo.current = then; setConfirming(true);
      return true;
    });
    return () => setLookLeave(null);
  }, [changed]);
  const leave = () => {
    goingTo.current = null;
    if (changed) { setConfirming(true); return; }
    endPreview();
    endBackgroundPreview();
    onClose();
  };
  const discard = () => {
    endPreview();
    endBackgroundPreview();
    if (theme !== keptTheme) onSetTheme(keptTheme);
    setConfirming(false);
    onClose();
    goingTo.current?.();
    goingTo.current = null;
  };
  // The phone's back button takes one step at a time, and asks before it
  // throws anything away.
  useEffect(() => {
    setLookBack(() => {
      if (cropSrc) { setCropSrc(null); return true; }
      if (editing) { setEditing(null); return true; }
      if (renaming || deleting) { setRenaming(null); setDeleting(null); return true; }
      if (reveal) return true;
      if (confirming) { setConfirming(false); return true; }
      if (asking) { setAsking(false); return true; }
      if (page !== "main") { go("main"); return true; }
      if (changed) { setConfirming(true); return true; }
      return false;
    });
    return () => setLookBack(null);
  }, [cropSrc, editing, renaming, deleting, reveal, confirming, asking, page, changed]);

  /** Every pick is shown at once, and kept only by Apply. */
  const pick = (patch: Partial<Look>) => previewLook(patch);
  /** A pick that decides the mode as well: a colour, or a whole style. */
  const pickIn = (mode: Theme, patch: Partial<Look>) => {
    if (mode !== theme) onSetTheme(mode);
    pick(patch);
  };

  const DARKS: { id: DarkShade; label: string }[] = [
    { id: "classic", label: t("Black") }, { id: "graphite", label: t("Graphite") },
  ];
  const LIGHTS: { id: LightShade; label: string }[] = [
    { id: "classic", label: t("White") }, { id: "paper", label: t("Paper") }, { id: "stone", label: t("Stone") },
    { id: "pink", label: t("Pink") }, { id: "sage", label: t("Sage") },
  ];
  const CARDS: { id: CardShade; label: string }[] = [
    ...DARKS.map(d => ({ id: `dark:${d.id}` as CardShade, label: d.label })),
    ...LIGHTS.map(l => ({ id: `light:${l.id}` as CardShade, label: l.label })),
  ];
  const VINYLS: { id: VinylSkin; label: string }[] = [
    { id: "classic", label: t("Black") }, { id: "white", label: t("White") },
    { id: "smoke", label: t("Smoke") }, { id: "marble", label: t("Marble") },
  ];
  const ICONS: { id: AppIcon; label: string }[] = [
    { id: "classic", label: t("Classic") }, { id: "light", label: t("Light") },
    { id: "vinyl", label: t("Record") }, { id: "stamp", label: t("Stamp") },
    { id: "aviela", label: "Aviela" }, { id: "lantern", label: "Lantern" },
  ];
  const RECORD_NAMES: Record<FlowerRecord, string> = {
    daisy: t("Daisy ring"), bloom: t("One bloom"), blossom: t("Blossom"), lines: t("Line drawing"), wreath: t("Wreath"),
    petals: t("Loose petals"), ditsy: t("Small flowers"), bouquet: t("Bouquet"), dahlia: t("Dahlia"), oxeye: t("One daisy"),
    night: t("Night garden"), branch: t("Blossom branch"), posy: t("Posy"), lily: t("Lily"),
  };
  const FLOWER_NAMES: Record<AvielaFlowers, string> = {
    sprig: t("Sprig"), garland: t("Garland"), mark: t("One flower"), bloom: t("Big bloom"), vine: t("Vine"),
    corners: t("Both corners"), confetti: t("Scattered"), lines: t("Drawn"), daisies: t("Daisy chain"), meadow: t("Meadow"),
  };
  const AVIELA_CARD_NAMES = [t("White"), t("Pink"), t("Black")];
  const LANTERN_RECORD_NAMES: Record<LanternRecord, string> = {
    "lantern": t("Beams"), "lantern-rings": t("Rings"), "lantern-core": t("Glow"),
    "lantern-dash": t("Charge"), "lantern-solid": t("Green"), "lantern-burst": t("Burst"),
  };
  const LANTERN_CARD_NAMES = ["Lantern", t("Green"), t("Black"), t("White")];

  // The header card and the record are one choice, written for both modes, so
  // they stay when a colour of the other mode is picked.
  const card = dark ? look.cardDark : look.cardLight;
  const vinyl = dark ? look.vinylDark : look.vinylLight;

  // The three worlds (look.ts): Aviela, Lantern, and everything under the
  // Custom heading as one. Only one is on. Leaving Custom keeps what it was,
  // its mode too, and coming back brings it all back.
  const avielaOn = look.env === "aviela";
  const lanternOn = look.env === "lantern";
  const customOn = look.env === "custom";
  const leaveCustom = (): Partial<Look> => (customOn ? { custom: customOf(look, theme) } : {});
  /** Back to Custom as it was left. While a style is on, the first tap on
   *  anything under Custom does only this; the next one opens it. */
  const enterCustom = () => {
    if (customOn) return;
    const c = look.custom;
    if (c.mode !== theme) onSetTheme(c.mode);
    pick({
      env: "custom", dark: c.dark, light: c.light, cardDark: c.cardDark, cardLight: c.cardLight,
      vinylDark: c.vinylDark, vinylLight: c.vinylLight, icon: c.icon, playerStyle: c.playerStyle, timeline: c.timeline,
      flowers: c.flowers, moreFlowers: c.moreFlowers, stickers: c.stickers,
    });
  };
  const setCard = (c: CardShade) => pick({ cardDark: c, cardLight: c });
  const setVinyl = (v: VinylSkin) => pick({ vinylDark: v, vinylLight: v });

  // Aviela: pink, with the record, the flowers and the header card last
  // picked for it.
  const wearAviela = (a: Look["aviela"], extra: Partial<Look> = {}) => pick({
    ...leaveCustom(), env: "aviela",
    light: "pink", cardDark: a.card, cardLight: a.card, vinylDark: a.record, vinylLight: a.record,
    // The ready-made ways and Aviela's own setup stack, as in Custom.
    ...flowersOf(a.worn), stickers: a.own ? a.stickers : null,
    playerStyle: "record", timeline: "line", aviela: a, ...extra,
  });
  /** One of Aviela's ready-made ways: on along with the others, or off again. */
  const toggleAvielaWay = (id: AvielaFlowers) => {
    const a = look.aviela, on = avielaOn && a.worn.includes(id);
    wearAviela(avielaWith(a, { worn: on ? a.worn.filter(k => k !== id) : [...a.worn.filter(k => k !== id), id] }));
  };
  /** Aviela's own stickers: off again, or on along with the ready-made ways. */
  const toggleAvielaOwn = () => {
    if (avielaOn && look.aviela.own) wearAviela(avielaWith(look.aviela, { own: false }));
    else chooseOwn("aviela");
  };
  const avielaApp = SHADE_PREVIEW.light("pink");
  const avielaCard = cardPalette(look.aviela.card, avielaApp);
  const avielaTone = toneOf(look.aviela.card, false, "pink");
  /** Opens Aviela's page. Put on fresh, it brings its own icon. */
  const enterAviela = (fresh: boolean) => {
    if (dark) onSetTheme("light");
    wearAviela(look.aviela, fresh ? { icon: "aviela" } : {});
    go("aviela");
  };
  const openAviela = (at: Point) => {
    if (avielaOn) { enterAviela(false); return; }
    setReveal({ kind: "aviela", at });
  };

  // Lantern: the record, the header card and the colour last picked for it.
  const shadeOf = (c: AppColour) => c.split(":") as [Theme, string];
  const paletteOf = (c: AppColour) => {
    const [mode, shade] = shadeOf(c);
    return mode === "dark" ? SHADE_PREVIEW.dark(shade as DarkShade) : SHADE_PREVIEW.light(shade as LightShade);
  };
  const colourNames: Record<string, string> = Object.fromEntries([
    ...DARKS.map(d => [`dark:${d.id}`, d.label]), ...LIGHTS.map(l => [`light:${l.id}`, l.label]),
  ]);
  const colourNow = `${theme}:${dark ? look.dark : look.light}`;
  const wearLantern = (l: Look["lantern"], extra: Partial<Look> = {}) => {
    const [mode, shade] = shadeOf(l.colour);
    if (mode !== theme) onSetTheme(mode);
    pick({
      ...leaveCustom(), env: "lantern",
      ...(mode === "dark" ? { dark: shade as DarkShade } : { light: shade as LightShade }),
      cardDark: l.card, cardLight: l.card, vinylDark: l.record, vinylLight: l.record, flowers: "none", moreFlowers: [], stickers: null,
      playerStyle: "record", timeline: "line", lantern: l, ...extra,
    });
  };
  const lanternApp = paletteOf(look.lantern.colour);
  const lanternCard = cardPalette(look.lantern.card, lanternApp);
  const enterLantern = (fresh: boolean) => {
    wearLantern(look.lantern, fresh ? { icon: "lantern" } : {});
    go("lantern");
  };
  const openLantern = (at: Point) => {
    // Already on: straight to its page.
    if (lanternOn) { enterLantern(false); return; }
    if (pro) {
      const days = lanternLockDays();
      setShutDays(days);
      if (days > 0) {
        // A test build is for trying this more than once a week.
        if (__PRO_TEST__) { unlockLantern(); setShutDays(0); onToast("Test build: Lantern is open again, and will ask again."); return; }
        onToast(tn(days, "Lantern is locked for {n} more day.", "Lantern is locked for {n} more days."));
        return;
      }
      // The first time, the ring asks.
      // In the tap itself: sound may only start from one.
      // A test build asks every time, so the question can be tried again.
      if (__PRO_TEST__ || !lanternAsked()) { primeLanternVoice(); setAsking(true); return; }
    }
    setReveal({ kind: "lantern", at });
  };
  // A record from the Player page. An Aviela record with Aviela on stays
  // Aviela; Lantern's records bring Lantern itself (its record is what makes
  // it), so they go the way Lantern's own tile goes, question and all.
  const pendingLantern = useRef<LanternRecord | null>(null);
  const pickRecord = (v: VinylSkin) => setVinyl(v);
  const pickLanternRecord = (v: LanternRecord) => {
    if (pro) {
      const days = lanternLockDays();
      setShutDays(days);
      if (days > 0) {
        if (__PRO_TEST__) { unlockLantern(); setShutDays(0); onToast("Test build: Lantern is open again, and will ask again."); return; }
        onToast(tn(days, "Lantern is locked for {n} more day.", "Lantern is locked for {n} more days."));
        return;
      }
      if (__PRO_TEST__ || !lanternAsked()) { pendingLantern.current = v; primeLanternVoice(); setAsking(true); return; }
    }
    setVinyl(v);
  };
  const sayAfraid = (): number => {
    pendingLantern.current = null;
    markLanternAsked();
    const days = lockLantern();
    setShutDays(days);
    return days;
  };
  const sayNotAfraid = (at: Point) => {
    markLanternAsked();
    // Asked for one of its records on the Player page: the record, in Custom.
    if (pendingLantern.current) { setVinyl(pendingLantern.current); pendingLantern.current = null; return; }
    // The dark stays until the green has covered it, or the page would show
    // through for a moment between the two.
    setReveal({ kind: "lantern", at });
  };

  /** Where a tap was; the middle of what was tapped when it came from a key. */
  const tappedAt = (e: React.MouseEvent<HTMLElement>): Point => {
    if (e.clientX || e.clientY) return { x: e.clientX - viewLeft(), y: e.clientY };
    const r = e.currentTarget.getBoundingClientRect();
    return { x: r.left - viewLeft() + r.width / 2, y: r.top + r.height / 2 };
  };

  // ── The background photo ──
  const choosePhoto = () => picker.current?.click();
  const onPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result === "string") setCropSrc(reader.result); };
    reader.onerror = () => onToast(t("Could not open that photo"));
    reader.readAsDataURL(file);
  };

  const stamp = `${theme}|${JSON.stringify(look)}|${bg.photo?.length ?? 0}|${bg.strength}|${bg.preset}`;

  // ── The list of choices, as Android lays out its own ──
  // What Custom is set to: as worn while it is on, as kept while a style is.
  const cv = customOn ? customOf(look, theme) : look.custom;
  const cDark = cv.mode === "dark";
  const colourName = cDark ? DARKS.find(d => d.id === cv.dark)?.label : LIGHTS.find(l => l.id === cv.light)?.label;
  const cCard = cDark ? cv.cardDark : cv.cardLight;
  const cVinyl = cDark ? cv.vinylDark : cv.vinylLight;
  const cardName = cCard === "default" ? t("Default") : CARDS.find(c => c.id === cCard)?.label ?? AVIELA_CARD_NAMES[AVIELA_CARDS.indexOf(cCard)] ?? "Lantern";
  const recordName = VINYLS.find(v => v.id === cVinyl)?.label
    ?? (isFlowerRecord(cVinyl) ? RECORD_NAMES[cVinyl] : isLanternRecord(cVinyl) ? LANTERN_RECORD_NAMES[cVinyl] : "") ?? "";
  // Stickers: what is on, and the paint for the card and for the page. The own
  // setup and any of the ready-made ways can be on together (Caelan, 29 Dec).
  const setup = setupById(look.stickers, look.stickerSetups);
  const ready = wornFlowers(look);
  const stickersOn = !!setup || ready.length > 0;
  const cardTone = toneOf(card, dark, look.light);
  const pageTone: Tone = dark ? "black" : look.light === "pink" ? "pink" : "white";
  const setupsOf = (env: StickerEnv) => look.stickerSetups.filter(x => (x.env ?? "custom") === env);
  /** Wears one of the setups: on Custom's Stickers page, or as Aviela's own Custom. */
  const wearSetup = (env: StickerEnv, id: string) => {
    if (env === "aviela") wearAviela(avielaWith(look.aviela, { own: true, stickers: id }));
    // Custom: the ready-made ways stay as they are.
    else pick({ stickers: id });
  };
  /** One of the ready-made ways: on along with the others, or off again. The
   *  row stays open when the last one goes off. */
  const toggleReady = (id: AvielaFlowers) => {
    setAvielaRow(true);
    pick(flowersOf(ready.includes(id) ? ready.filter(k => k !== id) : [...ready, id]));
  };
  /** Custom's own stickers: off again, or on along with the ready-made ways. */
  const toggleOwn = () => {
    setAvielaRow(true);
    if (setup) pick({ stickers: null });
    else chooseOwn("custom");
  };
  const saveSetup = (items: Sticker[], name: string, asNew: boolean) => {
    if (!editing) return;
    const env = editing.env;
    const id = !asNew && editing.id ? editing.id : newSetupId();
    const next = asNew || !editing.id
      ? [...look.stickerSetups, { id, name, items, env }].slice(-MAX_SETUPS)
      : look.stickerSetups.map(x => (x.id === id ? { ...x, name, items } : x));
    // The setup itself is kept at once; wearing it goes through Apply, and
    // Pro, like every other pick.
    saveLook({ stickerSetups: next });
    wearSetup(env, id);
    setEditing(null);
    onToast(t("Saved"));
  };
  /** "Custom" in a row of flowers: the setup worn last, or the first one made. */
  const chooseOwn = (env: StickerEnv) => {
    const mine = setupsOf(env);
    const last = env === "aviela" ? look.aviela.stickers : look.custom.stickers ?? look.stickers;
    const keep = mine.find(x => x.id === last) ?? mine[mine.length - 1];
    if (keep) wearSetup(env, keep.id);
    else setEditing({ env, id: null, items: [], name: env === "aviela" ? "Aviela" : freeName(mine, t("My stickers")) });
  };
  /** The setups of one world, with what can be done to the one that is on. */
  const ownStickers = (env: StickerEnv) => {
    const mine = setupsOf(env);
    const on = env === "aviela" ? (avielaOn && look.aviela.own ? look.aviela.stickers : null) : (customOn ? look.stickers : null);
    const current = mine.find(x => x.id === on) ?? null;
    const btn = { padding: "10px 16px", borderRadius: rad(20), border: `1px solid ${T.border}`, background: "transparent", color: T.text, fontSize: fs(14), fontWeight: fw(600), fontFamily: "inherit", cursor: "pointer" } as const;
    // Custom stickers are one setup, in both worlds: changed and saved, nothing more.
    {
      const one = (current ?? mine[mine.length - 1]) ?? null;
      return (
        <div style={{ display: "flex", padding: wide ? "4px 0 18px" : "14px 16px 0" }}>
          <button onClick={() => setEditing({ env, id: one?.id ?? null, items: one?.items ?? [], name: one?.name ?? (env === "aviela" ? "Aviela" : "Stickers") })}
            style={{ ...btn, border: "none", background: T.accent, color: T.playBtnFg, fontWeight: fw(700) }}>
            {t("Change")}
          </button>
        </div>
      );
    }
  };
  /** The tile that stands for stickers put down by hand. */
  const ownArt = (app: T, tone: Tone) => (
    <div style={{ width: wide ? "100%" : 92, height: wide ? 84 : 64, borderRadius: rad(12), background: app.bg, border: `1px dashed ${app.muted}`, boxSizing: "border-box", display: "grid", placeItems: "center", position: "relative", overflow: "hidden" }}>
      <img src={stickerArt("flower", tone).src} alt="" style={{ position: "absolute", left: 14, top: 10, width: 22, transform: "rotate(-12deg)" }} />
      <img src={stickerArt("daisy", tone).src} alt="" style={{ position: "absolute", right: 16, bottom: 8, width: 18 }} />
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={app.text} strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
    </div>
  );
  const TIMELINE_NAMES: Record<TimelineKind, string> = {
    line: t("Line"), thick: t("Thick"), wave: t("Wave"), dots: t("Dots"), ruler: t("Ruler"), thumb: t("Time in the knob"), ring: t("Ring"),
  };
  const iconName = ICONS.find(i => i.id === cv.icon)?.label ?? "";
  const cSetup = setupById(cv.stickers, look.stickerSetups);
  const cReady = wornFlowers(cv);
  const stickerName = [cSetup?.name, cReady.length ? `Aviela, ${cReady.map(k => FLOWER_NAMES[k]).join(", ")}` : null].filter(Boolean).join(" + ") || t("None");
  const dot = (s: React.CSSProperties) => <span style={{ width: 34, height: 34, borderRadius: "50%", display: "block", ...s }} />;
  // A tile on the Background page: the shape of a screen.
  const bgTile: React.CSSProperties = { width: wide ? "100%" : 64, height: wide ? 84 : 112, borderRadius: rad(12), overflow: "hidden", boxSizing: "border-box" };
  const choices: { id: Page; title: string; sub: string; art: ReactNode }[] = [
    {
      id: "background", title: t("Background"),
      sub: bg.preset ? `Lantern, ${Math.round(bg.strength / STRENGTH_MAX * 100)}%`
        : bg.photo ? t("Your photo, {n}%", { n: Math.round(bg.strength * 100) }) : t("None"),
      art: bg.preset
        ? <span style={{ display: "block", width: "100%", height: "100%", background: T.bg, ...lanternBackdrop(theme === "dark"), backgroundSize: "170% auto" }} />
        : bg.photo
        ? <img src={bg.photo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        : <span style={{ color: T.text, display: "flex", transform: "scale(1.3)" }}><IC.Photo /></span>,
    },
    {
      id: "colours", title: t("Colours"), sub: colourName ?? "",
      art: dot({ width: 30, height: 30, border: `1px solid ${T.border}`, boxSizing: "border-box", background: `linear-gradient(90deg, ${T.bg} 50%, ${T.accent} 50%)` }),
    },
    // The wide window has no header card to give a colour.
    ...(wide ? [] : [{
      id: "card" as Page, title: cardWord, sub: cardName,
      // The card drawn at its own size and shrunk; the box around it is the
      // shrunk size, or the layout would still take the full one.
      art: (
        <span style={{ display: "block", position: "relative", width: 39, height: 27 }}>
          <span style={{ position: "absolute", left: 0, top: 0, transform: "scale(0.42)", transformOrigin: "top left" }}><Card p={cardPalette(card, T)} /></span>
        </span>
      ),
    }]),
    {
      id: "stickers", title: t("Stickers"), sub: stickerName,
      art: <img src={stickerArt("sprig", pageTone).src} alt="" style={{ width: 46, height: "auto", display: "block" }} />,
    },
    { id: "records", title: t("Player"), sub: recordName, art: <SpinningDisc size={36} skin={cVinyl} /> },
    ...(isDesktop ? [] : [{ id: "icons" as Page, title: t("Icons"), sub: iconName, art: <IconArt icon={cv.icon} size={34} /> }]),
  ];
  const choiceRow = (c: typeof choices[number], i: number) => {
    const first = i === 0, last = i === choices.length - 1;
    if (wide) return (
      <button key={c.id} type="button" className="sset" onClick={() => { if (!customOn) enterCustom(); go(c.id); }} style={{ borderTop: first ? 0 : `1px solid ${T.border}`, color: T.text }}>
        <span style={{ minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 19, lineHeight: "26px", fontWeight: 500 }}>{c.title}</span>
          <span style={{ display: "block", fontSize: 15.5, lineHeight: "21px", color: T.textSub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.sub}</span>
        </span>
        <span className="sgo-on" style={{ display: "flex", alignItems: "center", gap: 14, color: T.textSub }}>
          <span style={{ width: 44, height: 44, borderRadius: 4, overflow: "hidden", display: "grid", placeItems: "center" }}>{c.art}</span>
          <IC.ChevronR />
        </span>
      </button>
    );
    return (
      <button key={c.id} onClick={() => (customOn ? go(c.id) : enterCustom())} style={{
        display: "flex", alignItems: "center", gap: 14, width: "100%", textAlign: "left", cursor: "pointer",
        // On the dark sheet the usual surface is darker than the sheet itself
        // and the rows would sink into it; there they are lifted instead.
        background: isDarkPalette(T) ? T.dim : T.surface, border: "none", fontFamily: "inherit", color: T.text, padding: "14px 16px",
        borderRadius: `${first ? 22 : 6}px ${first ? 22 : 6}px ${last ? 22 : 6}px ${last ? 22 : 6}px`,
      }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: fs(16), fontWeight: fw(600) }}>{c.title}</span>
          <span style={{ display: "block", fontSize: fs(13), color: T.textSub, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.sub}</span>
        </span>
        <span style={{ width: 52, height: 52, borderRadius: rad(16), background: T.sheetBg, display: "grid", placeItems: "center", overflow: "hidden", flexShrink: 0 }}>{c.art}</span>
      </button>
    );
  };

  const styleTile = (key: "aviela" | "lantern") => {
    const on = key === "aviela" ? avielaOn : lanternOn;
    const shut = key === "lantern" && pro && shutDays > 0 && !lanternOn;
    if (wide) return (
      <button key={key} type="button" className="stile" aria-pressed={on} onClick={e => (key === "aviela" ? openAviela(tappedAt(e)) : openLantern(tappedAt(e)))} style={{ width: "100%", color: T.text }}>
        <span style={{ display: "block", padding: 4, borderRadius: 7, boxShadow: `inset 0 0 0 2px ${on ? T.accent : "transparent"}` }}>
          {key === "aviela"
            ? <MiniDeck p={avielaApp} vinyl={look.aviela.record} flowers={look.aviela.worn} tone="pink" height={148} />
            : <MiniDeck p={lanternApp} vinyl={look.lantern.record} lantern={isDarkPalette(lanternApp) ? "dark" : "light"} height={148} />}
        </span>
        <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "6px 6px 0 5px", fontSize: 19, lineHeight: "26px", fontWeight: 500 }}>
          {key === "aviela" ? "Aviela" : "Lantern"}
          <span style={{ display: "flex", alignItems: "center", gap: 6, color: T.textSub }}>{(!pro || shut) && <Lock T={T} />}<IC.ChevronR /></span>
        </span>
      </button>
    );
    return (
      <button key={key}
        onClick={e => (key === "aviela" ? openAviela(tappedAt(e)) : openLantern(tappedAt(e)))}
        aria-pressed={on}
        style={{
          padding: 4, borderRadius: rad(19), cursor: "pointer", fontFamily: "inherit", textAlign: "left", 
          background: "transparent", border: `2px solid ${on ? T.accent : "transparent"}`, transition: "border-color 0.15s ease",
        }}>
        {key === "aviela"
          ? <Swatch app={avielaApp} card={avielaCard} vinyl={look.aviela.record} flowers={look.aviela.worn[0] ?? "none"} tone={avielaTone} height={104} />
          : <Swatch app={lanternApp} card={lanternCard} vinyl={look.lantern.record} height={104} />}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, padding: "8px 4px 2px" }}>
          <span style={{ fontSize: fs(15), fontWeight: fw(700), color: on ? T.text : T.textSub }}>{key === "aviela" ? "Aviela" : "Lantern"}</span>
          <span style={{ display: "flex", alignItems: "center", gap: 4, color: T.muted }}>
            {(!pro || shut) && <Lock T={T} />}
            <IC.ChevronR />
          </span>
        </div>
      </button>
    );
  };

  const TITLES: Record<Page, string> = {
    main: t("Personalise"), aviela: "Aviela", lantern: "Lantern", background: t("Background"),
    colours: t("Colours"), card: cardWord, icons: t("Icons"), records: t("Player"), stickers: t("Stickers"),
  };
  const keepLabel = needsPro ? (ADS_ON ? t("Keep it, free with an ad") : t("Keep it with Pro")) : t("Apply");
  const note = wide ? { fontSize: 16.5, color: T.textSub, lineHeight: "24px", padding: "16px 0 0", maxWidth: 580 } as const : { fontSize: fs(13), color: T.muted, lineHeight: 1.5, padding: "12px 20px 0" } as const;

  const recordArt = (id: VinylSkin) => wide
    ? <SpinningDisc size={76} skin={id} />
    : <div style={{ width: 64, height: 64, display: "grid", placeItems: "center" }}><SpinningDisc size={60} skin={id} /></div>;
  /** The app in a palette, small: a phone, or the wide window. */
  const screenArt = (q: T, flowers: Flowers = "none", tone: Tone = "white") => wide
    ? <MiniDeck p={q} vinyl={vinyl} flowers={[flowers]} tone={tone} height={84} />
    : null;
  const DECK_W = 142;
  const pages = (
    page === "main" ? wide ? (
              <>
                <section className="sgroup" aria-label={t("Styles")}>
                  <h2 style={{ color: T.textSub }}>{t("Styles")}</h2>
                  <div style={{ padding: "8px 0 14px" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, margin: "0 -4px" }}>{styleTile("aviela")}{styleTile("lantern")}</div>
                    {(avielaOn || lanternOn) && (
                      <button type="button" className="slink" onClick={enterCustom} style={{ marginTop: 12, padding: 0, color: T.text, fontSize: 17, textDecoration: "underline", textDecorationThickness: 1, textUnderlineOffset: 5 }}>{t("Take the style off")}</button>
                    )}
                  </div>
                </section>
                <section className="sgroup" aria-label={t("Custom")} style={{ borderTop: `1px solid ${T.border}` }}>
                  <h2 style={{ color: T.textSub }}>{t("Custom")}</h2>
                  <div style={{ minWidth: 0, opacity: customOn ? 1 : 0.62 }}>{choices.map(choiceRow)}</div>
                </section>
              </>
            ) : (
              <div style={{ padding: "0 16px" }}>
                <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", margin: "4px 4px 8px" }}>
                  <span style={{ ...sh.lbl, margin: 0 }}>{t("Styles")}</span>
                  {/* Only while one is on: the way back to Custom. */}
                  {(avielaOn || lanternOn) && (
                    <button onClick={enterCustom} style={{ background: "transparent", border: "none", padding: "2px 0", color: T.muted, fontSize: fs(13), fontWeight: fw(600), fontFamily: "inherit", cursor: "pointer", textDecoration: "underline" }}>
                      {t("Take the style off")}
                    </button>
                  )}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  {styleTile("aviela")}
                  {styleTile("lantern")}
                </div>
                <div style={{ ...sh.lbl, margin: "18px 4px 8px" }}>{t("Custom")}</div>
                {/* All of Custom is one world, lit as one while it is on. */}
                <div aria-pressed={customOn} style={{
                  display: "flex", flexDirection: "column", gap: 3, padding: 3, borderRadius: rad(25),
                  border: `2px solid ${customOn ? T.accent : "transparent"}`, transition: "border-color 0.15s ease",
                }}>
                  {choices.map(choiceRow)}
                </div>
              </div>
            ) : page === "aviela" ? (
              <>
                <Group T={T} title={t("Record")}>
                  {FLOWER_RECORDS.map(id => (
                    <Tile key={id} T={T} round label={RECORD_NAMES[id]} selected={avielaOn && vinyl === id} locked={!pro}
                      onClick={() => wearAviela({ ...look.aviela, record: id })}>
                      {recordArt(id)}
                    </Tile>
                  ))}
                </Group>
                <Group T={T} title={t("Flowers in the app")}>
                  <Tile T={T} w={DECK_W} label={t("Custom")} selected={avielaOn && look.aviela.own} locked={!pro} onClick={toggleAvielaOwn}>
                    {ownArt(avielaApp, "pink")}
                  </Tile>
                  {FLOWER_KINDS.map(id => (
                    <Tile key={id} T={T} w={DECK_W} label={FLOWER_NAMES[id]} selected={avielaOn && look.aviela.worn.includes(id)} locked={!pro}
                      onClick={() => toggleAvielaWay(id)}>
                      {wide ? <MiniDeck p={avielaApp} vinyl={look.aviela.record} flowers={[id]} tone="pink" height={84} /> : <FlowerScreen kind={id} app={avielaApp} card={avielaCard} tone={avielaTone} />}
                    </Tile>
                  ))}
                </Group>
                {avielaOn && look.aviela.own && ownStickers("aviela")}
                {!wide && <Group T={T} title={cardWord}>
                  {AVIELA_CARDS.map((c, i) => (
                    <Tile key={c} T={T} label={AVIELA_CARD_NAMES[i]} selected={avielaOn && card === c} locked={!pro}
                      onClick={() => wearAviela({ ...look.aviela, card: c })}>
                      <Card p={cardPalette(c, avielaApp)} />
                    </Tile>
                  ))}
                </Group>}
              </>
            ) : page === "lantern" ? (
              <>
                <Group T={T} title={t("Record")}>
                  {LANTERN_RECORDS.map(id => (
                    <Tile key={id} T={T} round label={LANTERN_RECORD_NAMES[id]} selected={lanternOn && vinyl === id} locked={!pro}
                      onClick={() => wearLantern({ ...look.lantern, record: id })}>
                      {recordArt(id)}
                    </Tile>
                  ))}
                </Group>
                {!wide && <Group T={T} title={cardWord}>
                  {LANTERN_CARDS.map((c, i) => (
                    <Tile key={c} T={T} label={LANTERN_CARD_NAMES[i]} selected={lanternOn && card === c} locked={!pro}
                      onClick={() => wearLantern({ ...look.lantern, card: c })}>
                      <Card p={cardPalette(c, lanternApp)} />
                    </Tile>
                  ))}
                </Group>}
                <Group T={T} title={t("Colour")}>
                  {LANTERN_COLOURS.map(c => (
                    <Tile key={c} T={T} w={DECK_W} label={colourNames[c]} selected={lanternOn && colourNow === c} locked={!pro}
                      onClick={() => wearLantern({ ...look.lantern, colour: c })}>
                      {wide ? <MiniDeck p={paletteOf(c)} vinyl={look.lantern.record} lantern={c.startsWith("dark:") ? "dark" : "light"} height={84} /> : <Screen p={paletteOf(c)} />}
                    </Tile>
                  ))}
                </Group>
              </>
            ) : page === "stickers" ? (
              <>
                <Group T={T} title={t("Stickers")}>
                  <Tile T={T} w={DECK_W} label={t("None")} selected={!stickersOn} onClick={() => { setAvielaRow(false); pick({ flowers: "none", moreFlowers: [], stickers: null }); }}>
                    {screenArt(T) ?? <FlowerScreen kind="none" app={T} card={cardPalette(card, T)} tone={cardTone} />}
                  </Tile>
                  <Tile T={T} w={DECK_W} label="Aviela" selected={stickersOn} locked={!pro} onClick={() => setAvielaRow(true)}>
                    {screenArt(T, "sprig", pageTone) ?? <FlowerScreen kind="sprig" app={T} card={cardPalette(card, T)} tone={cardTone} />}
                  </Tile>
                </Group>
                {(stickersOn || avielaRow) && (
                  <Group T={T} title={t("Flowers in the app")}>
                    <Tile T={T} w={DECK_W} label={t("Custom")} selected={!!setup} locked={!pro} onClick={toggleOwn}>
                      {ownArt(T, pageTone)}
                    </Tile>
                    {FLOWER_KINDS.map(id => (
                      <Tile key={id} T={T} w={DECK_W} label={FLOWER_NAMES[id]} selected={ready.includes(id)} locked={!pro}
                        onClick={() => toggleReady(id)}>
                        {screenArt(T, id, pageTone) ?? <FlowerScreen kind={id} app={T} card={cardPalette(card, T)} tone={cardTone} />}
                      </Tile>
                    ))}
                  </Group>
                )}
                {setup && ownStickers("custom")}
                <div style={note}>{wide ? t("Aviela's flowers on your own colours, or your own stickers put down by hand. They lie behind your songs and buttons.")
                  : t("Aviela's flowers on your own colours, or your own stickers put down by hand. They sit behind your songs and buttons, so they never cover anything you tap.")}</div>
              </>
            ) : page === "background" ? (
              // Design 16B (Caelan, 21 Nov): everything as tiles. Their own
              // photo is the first (a tap on it when it is on picks another),
              // then none, then MPTree's own. The long note about the photo
              // under the tiles went; how strong it is sits under them.
              <div style={{ padding: wide ? 0 : "0 4px" }}>
                <input ref={picker} type="file" accept="image/*" style={{ display: "none" }} onChange={onPhoto} />
                <Grid>
                  <Tile T={T} w={DECK_W} label={t("Your photo")} selected={!!bg.photo && !bg.preset} locked={!pro}
                    onClick={() => { if (bg.photo && bg.preset) previewBackground({ preset: null }); else choosePhoto(); }}>
                    <div style={{ ...bgTile, background: T.accent, color: T.playBtnFg, display: "grid", placeItems: "center" }}>
                      {bg.photo
                        ? <img src={bg.photo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                        : <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>}
                    </div>
                  </Tile>
                  <Tile T={T} w={DECK_W} label={t("None")} selected={!hasBackground(bg)} onClick={() => previewBackground({ photo: null, preset: null })}>
                    <div style={{ ...bgTile, background: T.bg, border: `1px solid ${T.border}`, display: "grid", placeItems: "center", color: T.muted }}>
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="8" /><path d="M6.5 17.5l11-11" /></svg>
                    </div>
                  </Tile>
                  <Tile T={T} w={DECK_W} label="Lantern" selected={bg.preset === "lantern"} locked={!pro} onClick={() => previewBackground({ preset: "lantern" })}>
                    <div style={{ ...bgTile, background: T.bg, ...lanternBackdrop(theme === "dark"), backgroundSize: "190% auto" }} />
                  </Tile>
                </Grid>
                {hasBackground(bg) && (
                  <div style={{ display: "flex", alignItems: "center", gap: wide ? 20 : 14, padding: wide ? "26px 0 0" : "18px 16px 0", maxWidth: 520 }}>
                    <span style={{ fontSize: fs(15), fontWeight: fw(600), color: T.text, flexShrink: 0 }}>{t("Strength")}</span>
                    <input className="slider" type="range" min={STRENGTH_MIN} max={STRENGTH_MAX} step={0.01} value={bg.strength}
                      aria-label={t("Strength")}
                      onChange={e => previewBackground({ strength: Number(e.target.value) })}
                      style={{ flex: 1, minWidth: 0, accentColor: T.accent }} />
                    <span style={{ fontSize: fs(13), color: T.muted, width: 38, textAlign: "right", flexShrink: 0 }}>
                      {Math.round((bg.preset ? bg.strength / STRENGTH_MAX : bg.strength) * 100)}%
                    </span>
                  </div>
                )}
                {!pro && <div style={wide ? note : { ...note, padding: "14px 16px 0" }}>{t("Try it as much as you like. Keeping it needs Pro.")}</div>}
              </div>
            ) : page === "colours" ? (
              <>
                <Grid>
                  {/* The free ones first: black and white, then the rest. */}
                  {[...DARKS.filter(d => d.id === FREE.dark), ...LIGHTS.filter(l => l.id === FREE.light),
                    ...DARKS.filter(d => d.id !== FREE.dark), ...LIGHTS.filter(l => l.id !== FREE.light)].map(c => {
                    const isDark = DARKS.includes(c as typeof DARKS[number]);
                    return isDark ? (
                      <Tile key={`d-${c.id}`} T={T} w={DECK_W} label={c.label} selected={dark && look.dark === c.id} locked={!pro && c.id !== FREE.dark}
                        onClick={() => pickIn("dark", { dark: c.id as DarkShade })}>
                        {screenArt(SHADE_PREVIEW.dark(c.id as DarkShade)) ?? <Screen p={SHADE_PREVIEW.dark(c.id as DarkShade)} />}
                      </Tile>
                    ) : (
                      <Tile key={`l-${c.id}`} T={T} w={DECK_W} label={c.label} selected={!dark && look.light === c.id} locked={!pro && c.id !== FREE.light}
                        onClick={() => pickIn("light", { light: c.id as LightShade })}>
                        {screenArt(SHADE_PREVIEW.light(c.id as LightShade)) ?? <Screen p={SHADE_PREVIEW.light(c.id as LightShade)} />}
                      </Tile>
                    );
                  })}
                </Grid>
                <div style={note}>{t("Each colour is dark or light, and the app follows it.")}</div>
              </>
            ) : page === "card" ? (
              <>
                <Grid>
                  {/* Default follows the app's colour; every other card is its own. */}
                  <Tile T={T} label={t("Default")} selected={card === "default"} onClick={() => setCard("default")}>
                    <Card p={T} />
                  </Tile>
                  {CARDS.map(c => (
                    <Tile key={c.id} T={T} label={c.label} selected={card === c.id} locked={!pro} onClick={() => setCard(c.id)}>
                      <Card p={cardPalette(c.id, T)} />
                    </Tile>
                  ))}
                </Grid>
                <div style={note}>{t("The card at the top of the app, with the search and the buttons. Default takes the app's own colour.")}</div>
              </>
            ) : page === "icons" ? (
              <>
                <Grid>
                  {ICONS.map(i => (
                    <Tile key={i.id} T={T} label={i.label} selected={look.icon === i.id} locked={!pro && i.id !== FREE.icon}
                      onClick={() => pick({ icon: i.id })}>
                      <div style={{ width: 64, height: 64, display: "grid", placeItems: "center" }}><IconArt icon={i.id} size={58} /></div>
                    </Tile>
                  ))}
                </Grid>
                <div style={note}>{t("The new icon comes when you leave MPTree. On some phones it then leaves the home screen: add it again from your app list.")}</div>
              </>
            ) : (
              <>
                {/* Every record under one heading: MPTree's own first, then
                    those that came with the styles. */}
                <div style={wide ? undefined : { margin: "12px 12px 0", border: `1px solid ${T.border}`, borderRadius: rad(18), paddingBottom: 12 }}>
                  <Row T={T} framed title={t("Records")}>
                    {VINYLS.map(v => (
                      <Tile key={v.id} T={T} round label={v.label} selected={vinyl === v.id} locked={!pro && !isFreeVinyl(v.id)}
                        onClick={() => pickRecord(v.id)}>
                        {recordArt(v.id)}
                      </Tile>
                    ))}
                  </Row>
                  <Row T={T} framed title={t("From styles")}>
                    {FLOWER_RECORDS.map(id => (
                      <Tile key={id} T={T} round label={RECORD_NAMES[id]} selected={vinyl === id} locked={!pro}
                        onClick={() => pickRecord(id)}>
                        {recordArt(id)}
                      </Tile>
                    ))}
                    {LANTERN_RECORDS.map(id => (
                      <Tile key={id} T={T} round label={LANTERN_RECORD_NAMES[id]} selected={vinyl === id} locked={!pro || shutDays > 0}
                        onClick={() => pickLanternRecord(id)}>
                        {recordArt(id)}
                      </Tile>
                    ))}
                  </Row>
                </div>
                <Group T={T} title={t("Timeline")}>
                  {wide && look.timeline !== "ring" && <TimelineTry kind={look.timeline} T={T} />}
                  {TIMELINES.map(k => (
                    <Tile key={k} T={T} label={TIMELINE_NAMES[k]} selected={look.timeline === k} locked={!pro && k !== "line"} onClick={() => pick({ timeline: k })}>
                      <TimelineArt kind={k} T={T} />
                    </Tile>
                  ))}
                </Group>
                <div style={note}>{t("Any record goes with any colour.")}</div>
              </>
            )
  );
  const over = (
    <>
        {quick && (
          <ProQuickSheet T={T} onToast={onToast}
            name={lanternOn ? "Lantern" : avielaOn ? "Aviela" : null}
            onGot={() => setQuick(false)}
            onAll={() => { setQuick(false); onNeedPro(); }}
            onClose={() => setQuick(false)} />
        )}

        {asking && <LanternGate onYes={sayAfraid} onNo={sayNotAfraid} onDone={() => setAsking(false)} />}
        {editing && (
          <StickerEditor T={T} initial={editing.items} name={editing.name} own={!!editing.id} quick
            cardTone={editing.env === "aviela" ? avielaTone : cardTone} pageTone={editing.env === "aviela" ? "pink" : pageTone}
            onSave={saveSetup} onCancel={() => setEditing(null)} />
        )}
        {renaming && (() => {
          const x = look.stickerSetups.find(v => v.id === renaming);
          if (!x) return null;
          return (
            <NameDialog T={T} title={t("Rename")} initial={x.name} onCancel={() => setRenaming(null)}
              actions={[{ label: t("Save"), primary: true, run: n => { saveLook({ stickerSetups: look.stickerSetups.map(v => (v.id === x.id ? { ...v, name: n } : v)) }); setRenaming(null); } }]} />
          );
        })()}
        {deleting && (() => {
          const x = look.stickerSetups.find(v => v.id === deleting);
          if (!x) return null;
          const off = () => {
            const off2: Partial<Look> = { stickerSetups: look.stickerSetups.filter(v => v.id !== x.id) };
            if (getLook().stickers === x.id) off2.stickers = null;
            if (getLook().aviela.stickers === x.id) off2.aviela = avielaWith(getLook().aviela, { stickers: null, own: false });
            if (getLook().custom.stickers === x.id) off2.custom = { ...getLook().custom, stickers: null };
            saveLook(off2);
            setDeleting(null);
          };
          return (
            <div style={{ position: "fixed", inset: 0, zIndex: 480, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }} onClick={() => setDeleting(null)}>
              <div onClick={e => e.stopPropagation()} style={{ width: "100%", maxWidth: 340, background: T.sheetBg, borderRadius: rad(20), border: `1px solid ${T.border}`, padding: 18, boxSizing: "border-box" }}>
                <div style={{ fontSize: fs(17), fontWeight: fw(700), color: T.text }}>{t("Delete {name}?", { name: x.name })}</div>
                <div style={{ fontSize: fs(14), color: T.textSub, marginTop: 8, lineHeight: 1.45 }}>{t("Its stickers go with it. This cannot be undone.")}</div>
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
                  <button onClick={() => setDeleting(null)} style={{ padding: "10px 16px", borderRadius: rad(20), border: `1px solid ${T.border}`, background: "transparent", color: T.text, fontSize: fs(14), fontWeight: fw(600), fontFamily: "inherit", cursor: "pointer" }}>{t("Cancel")}</button>
                  <button onClick={off} style={{ padding: "10px 16px", borderRadius: rad(20), border: "none", background: T.accent, color: T.playBtnFg, fontSize: fs(14), fontWeight: fw(700), fontFamily: "inherit", cursor: "pointer" }}>{t("Delete")}</button>
                </div>
              </div>
            </div>
          );
        })()}

        {reveal && (
          <StyleReveal kind={reveal.kind} at={reveal.at}
            onCovered={() => { setAsking(false); if (reveal.kind === "aviela") enterAviela(true); else enterLantern(true); }}
            onDone={() => setReveal(null)} />
        )}

        {cropSrc && (
          <CropSheet src={cropSrc} shape="background" T={T} onCancel={() => setCropSrc(null)}
            onUse={d => { previewBackground({ photo: d, preset: null }); setCropSrc(null); }} />
        )}

        {confirming && wide && (
          <AskBox title={t("Discard changes?")} z={495} T={T} onClose={() => setConfirming(false)}
            go={{ label: t("Keep editing"), onClick: () => setConfirming(false) }} back={{ label: t("Discard"), onClick: discard }}>
            <p style={{ color: T.textSub, fontSize: 17, lineHeight: 1.5, margin: "10px 0 0" }}>{t("What you changed here has not been applied yet.")}</p>
          </AskBox>
        )}
        {confirming && !wide && (
          <div role="dialog" aria-modal="true" onClick={() => setConfirming(false)} style={{
            position: "fixed", inset: 0, zIndex: 495, background: T.overlayBg, display: "flex", alignItems: "center", justifyContent: "center", padding: 24,
          }}>
            <div onClick={e => e.stopPropagation()} style={{ width: "100%", maxWidth: 340, background: T.sheetBg, border: `1px solid ${T.border}`, borderRadius: rad(20), padding: "20px 20px 16px", boxShadow: "0 16px 48px rgba(0,0,0,0.4)" }}>
              <div style={{ fontSize: fs(17), fontWeight: fw(700), color: T.text }}>{t("Discard changes?")}</div>
              <div style={{ fontSize: fs(14), color: T.muted, lineHeight: 1.45, margin: "6px 0 18px" }}>{t("What you changed here has not been applied yet.")}</div>
              <div style={{ display: "flex", gap: 10 }}>
                <button onClick={discard} style={{ flex: 1, height: 46, borderRadius: rad(12), fontSize: fs(15), fontWeight: fw(700), fontFamily: "inherit", cursor: "pointer", background: T.surface, color: T.text, border: `1px solid ${T.border}` }}>{t("Discard")}</button>
                <button onClick={() => setConfirming(false)} style={{ flex: 1, height: 46, borderRadius: rad(12), fontSize: fs(15), fontWeight: fw(700), fontFamily: "inherit", cursor: "pointer", background: T.accent, color: T.playBtnFg, border: "none" }}>{t("Keep editing")}</button>
              </div>
            </div>
          </div>
        )}
    </>
  );

  // The wide window: beside the record, which wears every pick at once.
  if (wide) return (
    <>
      <div className={PAGE_IN} style={{ position: "fixed", inset: 0, zIndex: 420, background: T.bg, display: "flex", flexDirection: "column", ...pageFrame(T, onTop) }}>
        <PageInStyle />
        <WideTop title={TITLES[page]} onLeave={leave} onBack={page === "main" ? undefined : () => go("main")} T={T}
          right={changed && (
            <button type="button" className="slink" onClick={needsPro ? () => setQuick(true) : apply}
              style={{ height: 42, padding: "0 20px", background: T.accent, color: T.playBtnFg, fontSize: 17, fontWeight: 500, flexShrink: 0 }}>{keepLabel}</button>
          )} />
        <div ref={body} className="spage-scroll">
          <div className="spcol" style={{ ...pageColumn(), padding: pagePad(0, 0, 28) }}>{pages}</div>
        </div>
      </div>
      {over}
    </>
  );

  return (
    // Under the window's own title bar.
    <div style={{ position: "fixed", inset: 0, top: TITLE_H, zIndex: 420, display: "flex", alignItems: isWide() ? "center" : "flex-end", justifyContent: "center" }} onClick={leave}>
      <div
        className={PAGE_IN}
        style={{
          ...sh.sheet, paddingBottom: 0, height: isWide() ? "90vh" : "100%",
          ...(isWide() ? null : { borderRadius: 0, minHeight: 0, paddingTop: "env(safe-area-inset-top, 0px)" }),
          display: "flex", flexDirection: "column", boxShadow: "0 -10px 40px rgba(0,0,0,0.35)",
        }}
        onClick={e => e.stopPropagation()}
      >
        <PageInStyle />
        <div style={{ ...sh.hdr, padding: "8px 16px 6px 10px", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 4, minWidth: 0, flex: 1 }}>
            {/* Back on every page: to the list from a page, out from the list. */}
            <BackButton onClick={page === "main" ? leave : () => go("main")} T={T} />
            <span style={{ fontSize: fs(20), fontWeight: fw(800), letterSpacing: "-0.01em", color: T.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{TITLES[page]}</span>
          </div>
          {/* On a page of its own the way out is the back arrow, and the
              corner is where a change is kept. */}
          {page !== "main" && changed && (
            // Short, in two lines: in one, "Keep it, free with an ad" was
            // wider than a small phone and lay over the back arrow.
            <button onClick={needsPro ? () => setQuick(true) : apply} style={{
              flexShrink: 0, maxWidth: "70%", padding: needsPro ? "5px 12px" : "8px 16px", background: T.accent, color: T.playBtnFg, border: "none",
              borderRadius: rad(18), fontFamily: "inherit", cursor: "pointer", lineHeight: 1.2, textAlign: "center",
            }}>
              {needsPro ? (
                <>
                  <span style={{ display: "block", fontSize: fs(14), fontWeight: fw(700) }}>{t("Keep it")}</span>
                  <span style={{ display: "block", fontSize: fs(11), fontWeight: fw(600), opacity: 0.85 }}>{ADS_ON ? t("Free with an ad") : t("With Pro")}</span>
                </>
              ) : (
                <span style={{ fontSize: fs(14), fontWeight: fw(700), whiteSpace: "nowrap" }}>{keepLabel}</span>
              )}
            </button>
          )}
        </div>

        <div ref={body} onScroll={onScroll} style={{ flex: 1, overflowY: "auto" }}>
          {/* The block the screens sit in: their full height, sticking once
              all but the small size has scrolled away. */}
          <div aria-hidden="true" style={{ position: "sticky", top: -range, height: bigH, zIndex: 2, background: T.sheetBg }}>
            <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, display: "flex", justifyContent: "center", gap: 12, padding: `2px 16px ${PAD - 2}px` }}>
              {page === "icons" ? (
                // Icons: the icon on a home screen, as wide as both screens.
                <div style={{ ...pane, width: win.w - 32 }}>
                  <HomePreview icon={look.icon} width={win.w - 32} height={Math.round(win.h * scale)} />
                </div>
              ) : <>
                <div style={pane}>
                  <AppCopy stamp={stamp} width={win.w} height={win.h} scale={scale} />
                </div>
                {withPlayer && (
                  <div style={pane}>
                    <div style={{ position: "absolute", top: 0, left: 0, width: win.w, height: win.h, transform: `scale(${scale})`, transformOrigin: "top left", pointerEvents: "none" }}>
                      {player}
                    </div>
                  </div>
                )}
              </>}
            </div>
          </div>

          <div style={{ paddingBottom: 24 }}>
            {pages}
          </div>
        </div>

        {/* Only while something is changed: the way to keep it. With a locked
            option on show and no Pro, that way is Pro (whose page has the ad
            for a day too). */}
        {changed && page === "main" && (
          <div style={{ flexShrink: 0, padding: "12px 20px 22px", borderTop: `1px solid ${T.border}` }}>
            <button onClick={needsPro ? () => setQuick(true) : apply} style={sh.saveBtn}>{keepLabel}</button>
          </div>
        )}

        {over}
      </div>
    </div>
  );
}
