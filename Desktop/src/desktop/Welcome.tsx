import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { isDarkPalette, makeSH, type T } from "../themes";
import type { VinylSkin } from "../look";
import { t, tn } from "../i18n";
import { Switch } from "../components/Switch";
import { IC } from "../components/Icons";
import { isDesktop } from "../plugins";
import { D } from "./DeckIcons";
import { DeckStage } from "./DeckStage";
import { besideDeck, clamp, sideAt, sidePad, songsDeck } from "./deck";
import { fitTitle } from "./fit";
import { still } from "./spin";
import { useWindowSize } from "./size";
import { useTrap } from "./trap";

// ─── THE FIRST START, IN THE WIDE WINDOW ─────────────────────────────────────
// The record is there from the first second, beside the few things to set.
// Once they are set it rolls to where the songs are and the arm goes down on
// it: then "Enter" only has to fade the words, because the app under this page
// has the same record in the same place. WelcomeScreen keeps the steps; the
// phone has its own pages there.

export type WelcomeStage = "setup" | "permission" | "enter";

const OUT_MS = 620;

export function Welcome({ stage, next, onStage, covered, lang, onLang, music, looking, onAllow, onSettings, notices, onNotices, songCount, onEnter, onEntered, skin, T }: {
  stage: WelcomeStage; next: WelcomeStage; onStage: (s: WelcomeStage) => void;
  /** The languages are open over this page. */
  covered: boolean;
  lang: string; onLang: () => void;
  music: "unasked" | "asking" | "allowed" | "denied"; onAllow: () => void; onSettings: () => void;
  /** Windows, which asks nobody for access: the songs are still being looked for. */
  looking: boolean;
  notices: boolean | null; onNotices: (on: boolean) => void;
  songCount: number;
  onEnter: () => void; onEntered: () => void;
  skin: VinylSkin; T: T;
}) {
  const { W, H } = useWindowSize();
  const decks = useMemo(() => ({ beside: besideDeck(W, H), songs: songsDeck(W, H) }), [W, H]);
  const last = stage === "enter", d = last ? decks.songs : decks.beside;
  const sh = makeSH(T);
  const [leaving, setLeaving] = useState(false);
  const box = useRef<HTMLDivElement | null>(null), main = useRef<HTMLButtonElement | null>(null);
  useTrap(box, !covered);
  // Enter goes on, on every step.
  useEffect(() => { main.current?.focus({ preventScroll: true }); }, [stage, looking]);

  const enter = () => {
    if (leaving) return;
    setLeaving(true);
    onEnter();
    window.setTimeout(onEntered, still() ? 120 : OUT_MS);
  };

  const x = last ? Math.round(sideAt(d, d.cy)) : null;
  const room = W - (x ?? 0) - sidePad(W);
  const ready = looking ? t("Loading your music…") : music === "allowed" && songCount > 0 ? tn(songCount, "{n} song is ready.", "{n} songs are ready.") : t("You're all set.");
  const big = fitTitle(ready, room, clamp(H * 0.09, 40, 84), 30, 2);

  const line = { borderTop: `1px solid ${T.border}` } as const;
  const name = { display: "block", fontSize: 19, lineHeight: "26px", fontWeight: 500 } as const;
  const sub = { display: "block", marginTop: 2, fontSize: 16, lineHeight: "23px", color: T.textSub } as const;
  const back = (
    <button type="button" className="slink" onClick={() => onStage("setup")} style={{ height: 46, padding: 0, color: T.text, fontSize: 18, textDecoration: "underline", textDecorationThickness: 1, textUnderlineOffset: 5 }}>{t("Back")}</button>
  );
  const go = (label: ReactNode, onClick: () => void, disabled = false) => (
    <button ref={main} type="button" disabled={disabled} onClick={onClick} style={{ ...sh.saveBtn, minWidth: 148, opacity: disabled ? 0.5 : 1 }}>{label}</button>
  );
  const answers = (...what: ReactNode[]) => <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px 26px", marginTop: 30 }}>{what}</div>;
  const title = (text: string, lead: string) => <>
    <h1 style={{ margin: 0, fontSize: clamp(H * 0.075, 36, 52), lineHeight: 1.14, fontWeight: 500, letterSpacing: "-.025em" }}>{text}</h1>
    <p style={{ margin: "10px 0 0", maxWidth: 560, fontSize: 19, lineHeight: "28px", color: T.textSub }}>{lead}</p>
  </>;

  return (
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t("Welcome to MPTree")} style={{
      position: "fixed", inset: 0, zIndex: 410, outline: "none", overflow: "hidden", background: T.bg, color: T.text,
      opacity: leaving ? 0 : 1, transition: leaving ? `opacity ${OUT_MS - 200}ms ease 180ms` : "none", pointerEvents: leaving ? "none" : undefined,
    }}>
      <div data-tauri-drag-region="" style={{ position: "absolute", left: 0, right: 0, top: 0, height: 64 }} />
      <DeckStage d={d} full={false} away={false} skin={skin} disc={false} on={last} speed={1} ground={isDarkPalette(T) ? "dark" : "light"} at={last ? 0 : null} held={false} />

      <div className="spage-scroll" style={{
        position: "absolute", top: 40, bottom: 24, left: last ? x! : "var(--page-x, 40vw)", right: 0, zIndex: 2, display: "flex",
        padding: `0 ${sidePad(W)}px 0 0`, visibility: covered ? "hidden" : undefined, opacity: leaving ? 0 : 1, transition: "opacity .18s ease",
      }}>
        {/* A small window scrolls it; otherwise it hangs in the middle. */}
        <div key={stage} className="spage" style={{ margin: "auto 0", width: "100%", maxWidth: last ? undefined : 640, padding: "10px 0" }}>
          {stage === "setup" ? <>
            {title(t("Welcome to MPTree"), t("A few things to set up before you start listening."))}
            <div style={{ marginTop: 26, borderBottom: `1px solid ${T.border}` }}>
              <button type="button" className="sset" onClick={onLang} style={{ ...line, color: T.text }}>
                <span style={name}>{t("Language")}</span>
                <span className="sgo-on" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 17, color: T.textSub }}>{lang}<IC.ChevronR /></span>
              </button>
              <div className="sset" style={{ ...line, cursor: "default" }}>
                <span>
                  <span style={name}>{t("Your music")}</span>
                  <span style={sub}>{music === "denied" ? t("Not allowed yet. Open Settings, then Permissions > Music and audio > Allow.")
                    : music === "allowed" && songCount > 0 ? ready : t("MPTree reads the audio files on this computer. Nothing leaves it.")}</span>
                </span>
                {looking ? <D.Wait size={22} />
                  : isDesktop && music === "allowed" ? songCount > 0 && IC.Check(T.text)
                  : music === "allowed" ? <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 17 }}>{IC.Check(T.text)}{t("Allowed")}</span>
                  : <button type="button" className="slink" disabled={music === "asking"} onClick={music === "denied" ? onSettings : onAllow}
                      style={{ height: 40, padding: "0 20px", fontSize: 17, fontWeight: 500, color: T.text, boxShadow: `inset 0 0 0 1px ${T.muted}` }}>{music === "asking" ? "…" : music === "denied" ? t("Settings") : t("Allow")}</button>}
              </div>
              {notices !== null && (
                <button type="button" className="sset" onClick={() => onNotices(!notices)} aria-pressed={notices} style={{ ...line, color: T.text }}>
                  <span><span style={name}>{t("Update notices")}</span><span style={sub}>{t("Tell me when a new version of MPTree is out.")}</span></span>
                  <Switch on={notices} T={T} />
                </button>
              )}
            </div>
            {/* Not allowed to read the music, there is nothing to enter: Next
                goes to the page that says so, not past it. */}
            {answers(<span key="go">{go(t("Next"), () => onStage(next))}</span>)}
          </> : stage === "permission" ? <>
            {title(t("Music access needed"), t("MPTree plays the songs on this computer, so it reads your audio files. It never uploads or shares anything. Everything stays on this computer."))}
            {answers(
              <span key="go">{music === "denied" ? go(t("Open app settings"), onSettings) : go(t("Allow"), onAllow, music === "asking")}</span>,
              <span key="back">{back}</span>,
            )}
          </> : <>
            <h1 style={{ margin: 0, marginLeft: -big.size * 0.035, fontSize: big.size, lineHeight: `${big.line}px`, fontWeight: 500, letterSpacing: "-.025em" }}>{ready}</h1>
            {answers(<span key="go">{go(t("Enter MPTree"), enter, looking)}</span>, <span key="back">{back}</span>)}
          </>}
        </div>
      </div>
    </div>
  );
}
