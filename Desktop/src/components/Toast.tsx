import { useEffect, useRef } from "react";
import { isWide, fs, fw, rad, type T } from "../themes";

// ─── TOAST ───────────────────────────────────────────────────────────────────
// Supports an optional action button (e.g. "Undo"). When an action is present
// the toast stays visible a little longer so the user has time to tap it.
//
// The dismiss timer is armed once per toast (keyed on the message + whether it
// has an action) and is NOT re-armed on every parent re-render. This matters:
// while a song plays the app re-renders every second, and if the timer reset
// on each render the toast would never auto-dismiss. `onDone` is read through a
// ref so those re-renders can't restart the countdown.

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export function Toast({
  msg,
  onDone,
  action,
  T,
}: {
  msg: string;
  onDone: () => void;
  action?: ToastAction;
  T: T;
}) {
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const hasAction = !!action;
  useEffect(() => {
    const t = setTimeout(() => onDoneRef.current(), hasAction ? 4200 : 2600);
    return () => clearTimeout(t);
    // Deliberately keyed only on the toast's identity, not on `onDone`.
  }, [msg, hasAction]);

  // In the wide window: a line of its own above the bottom one, square like
  // the rest and in the colours the other way round, so it is seen at once.
  if (isWide()) return (
    <div role="status" className="spop" style={{
      position: "fixed", bottom: "calc(var(--page-b, 68px) + 14px)", left: 0, right: 0, margin: "0 auto", zIndex: 500, width: "max-content", maxWidth: "min(640px, 90vw)", boxSizing: "border-box",
      display: "flex", alignItems: "center", gap: 18, padding: action ? "7px 7px 7px 20px" : "11px 20px", borderRadius: 4, background: T.playBtnBg, color: T.playBtnFg, fontSize: 17, lineHeight: "23px", boxShadow: "0 14px 40px rgba(0,0,0,.35)",
    }}>
      <span style={{ overflowWrap: "anywhere" }}>{msg}</span>
      {action && (
        <button type="button" className="slink" onClick={() => { action.onClick(); onDoneRef.current(); }}
          style={{ height: 36, padding: "0 16px", background: T.playBtnFg, color: T.playBtnBg, fontSize: 16, fontWeight: 500, flexShrink: 0 }}>{action.label}</button>
      )}
    </div>
  );
  return (
    <div style={{
      position: "fixed", bottom: "calc(170px + env(safe-area-inset-bottom, 0px))", left: "50%", transform: "translateX(-50%)",
      background: T.sheetBg, border: `1px solid ${T.border}`, borderRadius: rad(20),
      padding: action ? "8px 8px 8px 22px" : "10px 22px", color: T.text, fontSize: fs(13), fontWeight: fw(600),
      zIndex: 500, boxShadow: "0 6px 28px rgba(0,0,0,0.3)",
      display: "flex", alignItems: "center", gap: 14, maxWidth: "90vw", width: "max-content",
    }}>
      {/* A long message wraps to a second line rather than being cut off. */}
      <span style={{ lineHeight: 1.4, textAlign: action ? "left" : "center" }}>{msg}</span>
      {action && (
        <button
          onClick={() => { action.onClick(); onDoneRef.current(); }}
          style={{
            background: T.accent, border: "none", color: T.playBtnFg, borderRadius: rad(16),
            padding: "6px 16px", fontSize: fs(13), fontWeight: fw(700), cursor: "pointer",
            fontFamily: "inherit", flexShrink: 0,
          }}>
          {action.label}
        </button>
      )}
    </div>
  );
}