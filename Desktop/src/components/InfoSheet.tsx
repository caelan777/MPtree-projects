import type { ReactNode } from "react";
import { FullPage } from "./FullPage";
import { isWide, makeSH, pageColumn, pagePad, type T } from "../themes";
import { IC } from "./Icons";
import { t } from "../i18n";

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
  if (page) {
    return (
      <FullPage title={title} onBack={onClose} T={T} z={460} scroll={false}>
        {isWide()
          ? <div className="spage-scroll"><div style={{ ...pageColumn(), padding: pagePad(8, 0, 28) }}>{children}</div></div>
          : <div style={{ overflowY: "auto", flex: 1, padding: "4px 20px 24px", WebkitOverflowScrolling: "touch" }}>
            {children}
          </div>}
        {footer && <div style={{ flexShrink: 0, padding: pagePad(isWide() ? 10 : 0, "20px", isWide() ? 12 : "calc(env(safe-area-inset-bottom, 0px) + 28px)") }}>{footer}</div>}
      </FullPage>
    );
  }
  return (
    <div style={{ ...sh.overlay, zIndex: 420 }} onClick={onClose}>
      <div
        role="dialog"
        aria-label={title}
        style={{ ...sh.sheet, paddingBottom: 0, maxHeight: "82vh", display: "flex", flexDirection: "column" }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ flexShrink: 0 }}>
          <div style={sh.handle} />
          <div style={sh.hdr}>
            <span style={sh.title}>{title}</span>
            <button onClick={onClose} style={sh.xBtn} aria-label={t("Close")}><IC.Close /></button>
          </div>
        </div>
        <div style={{ overflowY: "auto", flex: 1, padding: isWide() ? "0 26px 24px" : "0 20px 24px", WebkitOverflowScrolling: "touch" }}>
          {children}
        </div>
        {footer && <div style={{ flexShrink: 0, padding: "0 20px 28px" }}>{footer}</div>}
      </div>
    </div>
  );
}
