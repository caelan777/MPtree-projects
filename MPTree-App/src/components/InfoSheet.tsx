import { useState, type ReactNode } from "react";
import { FullPage } from "./FullPage";
import { makeSH, type T } from "../themes";
import { IC } from "./Icons";
import { t } from "../i18n";

const SHEET_CSS = `
.is-in{animation:is-veil .22s ease both}
.is-in .is-sheet{animation:is-up .34s cubic-bezier(.2,.85,.25,1) both}
.is-out{animation:is-veil .2s ease reverse both}
.is-out .is-sheet{animation:is-down .2s cubic-bezier(.4,0,1,1) both}
@keyframes is-veil{from{background-color:transparent}}
@keyframes is-up{from{transform:translateY(100%)}to{transform:translateY(0)}}
@keyframes is-down{from{transform:translateY(0)}to{transform:translateY(100%)}}
@media (prefers-reduced-motion: reduce){.is-in,.is-in .is-sheet,.is-out,.is-out .is-sheet{animation:none}}
`;

/**
 * A plain bottom sheet: a title, a close button and a scrolling body. The
 * shell for the handful of sheets that only show something (FAQ, licences,
 * what's new, the language picker, the Bluetooth sheet), so each of them is
 * only its content.
 */
export function InfoSheet({ title, onClose, children, footer, page, T }: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Pinned under the scrolling part, for a single closing button. */
  footer?: ReactNode;
  /** A page of its own, as every page Settings opens (FullPage). */
  page?: boolean;
  T: T;
}) {
  const sh = makeSH(T);
  // It comes up from the bottom over a fading veil, and goes down the same
  // way, instead of being there in one frame (Caelan, 16 Dec: the language
  // list on the welcome page opened abruptly).
  const [closing, setClosing] = useState(false);
  const close = () => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(onClose, 200);
  };
  if (page) {
    return (
      <FullPage title={title} onBack={onClose} T={T} z={460} scroll={false}>
        <div style={{ overflowY: "auto", flex: 1, padding: "4px 20px 24px", WebkitOverflowScrolling: "touch" }}>
          {children}
        </div>
        {footer && <div style={{ flexShrink: 0, padding: "0 20px calc(env(safe-area-inset-bottom, 0px) + 28px)" }}>{footer}</div>}
      </FullPage>
    );
  }
  return (
    <div className={closing ? "is-out" : "is-in"} style={{ ...sh.overlay, zIndex: 420 }} onClick={close}>
      <style>{SHEET_CSS}</style>
      <div
        role="dialog"
        aria-label={title}
        className="is-sheet"
        style={{ ...sh.sheet, paddingBottom: 0, maxHeight: "82vh", display: "flex", flexDirection: "column" }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ flexShrink: 0 }}>
          <div style={sh.handle} />
          <div style={sh.hdr}>
            <span style={{ fontSize: 16, fontWeight: "700", color: T.text }}>{title}</span>
            <button onClick={close} style={sh.xBtn} aria-label={t("Close")}><IC.Close /></button>
          </div>
        </div>
        <div style={{ overflowY: "auto", flex: 1, padding: "0 20px 24px", WebkitOverflowScrolling: "touch" }}>
          {children}
        </div>
        {footer && <div style={{ flexShrink: 0, padding: "0 20px 28px" }}>{footer}</div>}
      </div>
    </div>
  );
}
