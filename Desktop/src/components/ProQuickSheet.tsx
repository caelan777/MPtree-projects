import { useEffect, useRef, useState } from "react";
import { isWide, makeSH, fs, fw, rad, type T } from "../themes";
import { t } from "../i18n";
import { count } from "../counter";
import { buyPro, watchAdForPro, adOkText, adFailText, useProPrice, useTrial, startTrial, ADS_ON, PRO_MODE } from "../pro";
import { isDesktop } from "../plugins";
import { useSync } from "../sync/engine";
import { floatCard } from "./cardStyles";
import { boxLink } from "../desktop/FormBox";
import { useTrap } from "../desktop/trap";

// ─── PART OF PRO ─────────────────────────────────────────────────────────────
// Keeping something locked in Personalise. The preview stays on show above
// this small sheet: the price and one button, right where the choice was
// made, instead of a jump to the whole Pro page. "See all of Pro" is there
// for whoever wants the page.

export function ProQuickSheet({ name, onGot, onAll, onClose, onToast, T }: {
  /** What is on show: "Lantern", "Aviela", or null for anything else. */
  name: string | null;
  /** Pro is on now (bought, or a day for an ad): keep what was picked. */
  onGot: () => void;
  onAll: () => void;
  onClose: () => void;
  onToast: (msg: string) => void;
  T: T;
}) {
  const price = useProPrice();
  const sync = useSync();
  const [busy, setBusy] = useState<null | "buy" | "ad">(null);
  useEffect(() => { count("pro-look-sheet"); }, []);
  const trial = useTrial();
  // Windows buys for the MPTree account, so without a sign-in the way to buy
  // is the Pro page, which signs in first.
  const canBuy = PRO_MODE !== "none" && (!isDesktop || sync.phase === "on");
  // Where the phone offers a day for an ad, Windows has its free week.
  const showWeek = isDesktop && PRO_MODE !== "none" && trial.state === "unused";
  const tryWeek = () => { if (startTrial()) { onToast(t("Pro is on for 7 days")); onGot(); } };

  const buy = async () => {
    count("pro-tap-buy");
    setBusy("buy");
    const r = await buyPro(sync.phase === "on" ? sync.account?.email : undefined);
    setBusy(null);
    if (r === "owned") { onToast(t("Pro unlocked. Thank you!")); onGot(); }
    else if (r === "pending") onToast(t("Payment pending. Pro unlocks as soon as it goes through."));
    else if (r === "failed") onToast(isDesktop ? t("The checkout could not be opened. Try again in a moment.") : t("Google Play could not be reached. Try again in a moment."));
    else if (r === "cancelled" && isDesktop) onToast(t("No payment came in. Nothing was charged."));
  };
  const ad = async () => {
    setBusy("ad");
    const r = await watchAdForPro();
    setBusy(null);
    if (r === "pro" || r === "pro-free") { onToast(adOkText(r)); onGot(); }
    else onToast(adFailText(r));
  };
  const link = { background: "transparent", border: "none", padding: "10px 4px", color: T.muted, fontSize: fs(13.5), fontWeight: fw(600), fontFamily: "inherit", cursor: "pointer" } as const;

  const box = useRef<HTMLDivElement | null>(null);

  // In the wide window it stands over the page beside the record, so what it
  // is about, on the record, stays in full view.
  if (isWide()) return (
    <div onClick={busy ? undefined : onClose} style={{ position: "fixed", inset: 0, zIndex: 490 }}>
      <QuickBox box={box} />
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={name ? t("{name} is part of Pro.", { name }) : t("This is part of Pro.")} className="spop sform" onClick={e => e.stopPropagation()} style={{
        ...floatCard(T), outline: "none", position: "absolute", left: "calc(var(--page-x) - 2px)", bottom: "calc(var(--page-b) - 8px)", width: "min(500px, calc(100vw - var(--page-x) - 24px))", padding: "22px 26px 22px", color: T.text,
      }}>
        <div style={{ ...makeSH(T).title }}>{name ? t("{name} is part of Pro.", { name }) : t("This is part of Pro.")}</div>
        <div style={{ fontSize: 17, lineHeight: "25px", color: T.textSub, marginTop: 6 }}>{t("This is how it looks. {price}, once.", { price })}</div>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 24px", marginTop: 18 }}>
          <button type="button" autoFocus onClick={canBuy ? buy : onAll} disabled={busy !== null} style={{ ...makeSH(T).saveBtn, opacity: busy === "buy" ? 0.6 : 1 }}>
            {!canBuy ? t("See all of Pro") : busy === "buy" ? (isDesktop ? t("Waiting for the payment…") : t("Opening Google Play…")) : t("Get Pro")}
          </button>
          {showWeek && <button type="button" className="slink" onClick={tryWeek} disabled={busy !== null} style={{ ...boxLink(T), height: 46 }}>{t("Or try it free for a week")}</button>}
          {canBuy && <button type="button" className="slink" onClick={onAll} disabled={busy !== null} style={{ ...boxLink(T), height: 46 }}>{t("See all of Pro")}</button>}
          <button type="button" className="slink" onClick={onClose} disabled={busy !== null} style={{ ...boxLink(T), height: 46 }}>{t("Back")}</button>
        </div>
      </div>
    </div>
  );

  return (
    <div onClick={busy ? undefined : onClose} style={{ position: "fixed", inset: 0, zIndex: 490, display: "flex", alignItems: "flex-end" }}>
      <div onClick={e => e.stopPropagation()} style={{
        width: "100%", maxWidth: 560, margin: "0 auto", background: T.sheetBg, borderRadius: "22px 22px 0 0",
        boxShadow: "0 -10px 40px rgba(0,0,0,0.28)", padding: "10px 20px calc(env(safe-area-inset-bottom, 0px) + 12px)",
      }}>
        <div style={{ width: 36, height: 4, borderRadius: 2, background: T.dim, margin: "0 auto 14px" }} />
        <div style={{ fontSize: fs(12), color: T.muted, fontWeight: fw(600) }}>{t("Preview")}</div>
        <div style={{ fontSize: fs(21), fontWeight: fw(800), color: T.text, marginTop: 2, lineHeight: 1.25 }}>
          {name ? t("{name} is part of Pro.", { name }) : t("This is part of Pro.")}
        </div>
        <div style={{ fontSize: fs(14), color: T.textSub, marginTop: 6 }}>{t("This is how it looks. {price}, once.", { price })}</div>
        {canBuy ? (
          <button onClick={buy} disabled={busy !== null} style={{
            width: "100%", marginTop: 16, padding: 15, borderRadius: rad(14), border: "none", cursor: "pointer",
            background: T.accent, color: T.playBtnFg, fontSize: fs(15.5), fontWeight: fw(700), fontFamily: "inherit", opacity: busy === "buy" ? 0.6 : 1,
          }}>{busy === "buy" ? (isDesktop ? t("Waiting for the payment…") : t("Opening Google Play…")) : t("Get Pro")}</button>
        ) : (
          <button onClick={onAll} style={{
            width: "100%", marginTop: 16, padding: 15, borderRadius: rad(14), border: "none", cursor: "pointer",
            background: T.accent, color: T.playBtnFg, fontSize: fs(15.5), fontWeight: fw(700), fontFamily: "inherit",
          }}>{t("See all of Pro")}</button>
        )}
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
          {ADS_ON ? (
            <button onClick={ad} disabled={busy !== null} style={{ ...link, color: T.text }}>
              {busy === "ad" ? t("Loading the ad…") : t("Try free for a day")}
            </button>
          ) : showWeek ? (
            <button onClick={tryWeek} disabled={busy !== null} style={{ ...link, color: T.text }}>{t("Or try it free for a week")}</button>
          ) : canBuy ? (
            <button onClick={onAll} style={link}>{t("See all of Pro")}</button>
          ) : <span />}
          <button onClick={onClose} disabled={busy !== null} style={link}>{t("Back")}</button>
        </div>
      </div>
    </div>
  );
}

/** Only there to keep the keyboard in the box while the box is. */
function QuickBox({ box }: { box: React.RefObject<HTMLElement | null> }) { useTrap(box); return null; }
