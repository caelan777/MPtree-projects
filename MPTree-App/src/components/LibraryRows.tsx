import type { CSSProperties, ReactNode } from "react";
import { useAlbumArt } from "../hooks/useAlbumArt";
import type { T } from "../themes";
import { floatCard, roundBtn } from "./cardStyles";
import { ActionTile, SelectCheck, SELECT_TOP_H } from "./MultiSelectBar";
import { PlayingBars } from "./AlbumArt";
import { IC } from "./Icons";
import { t, tn } from "../i18n";

// ─── ONE ROW SIZE ────────────────────────────────────────────────────────────
// Playlists, folders and albums are the same card (Caelan, 17 Dec): the art
// on the left, the name, how many songs on the right, and the two newest
// songs under the name. One component, so the three can never drift apart.

export const BIG_ART = 76;

export type Press = {
  onTouchStart?: (e: React.TouchEvent) => void;
  onTouchMove?: (e: React.TouchEvent) => void;
  onTouchEnd?: () => void;
  onMouseDown?: (e: React.MouseEvent) => void;
  onMouseMove?: (e: React.MouseEvent) => void;
  onMouseUp?: () => void;
  onMouseLeave?: () => void;
};

export function BigRow({ art, title, count, lines, playing, picked, onClick, press, rowRef, lead, trail, dim, over, T: th }: {
  art: ReactNode; title: string; count: number; lines: string[];
  /** The music plays from here: "on", or "paused" with the bars still. */
  playing?: "on" | "paused";
  /** Picking: undefined when not picking, else whether this one is picked. */
  picked?: boolean;
  onClick: (e: React.MouseEvent<HTMLDivElement>) => void;
  press?: Press;
  rowRef?: (el: HTMLDivElement | null) => void;
  /** Before the art (a drag handle) and after the text (a delete button). */
  lead?: ReactNode;
  trail?: ReactNode;
  /** Faded: the row being dragged. */
  dim?: boolean;
  /** A dragged row would land here: a line above or below this one. */
  over?: "above" | "below";
  T: T;
}) {
  const on = picked === true;
  return (
    <div
      ref={rowRef}
      onClick={onClick}
      {...press}
      // Android's Back swipe starts as a touch on the row and ends in a
      // cancel, not an end: without this the hold ran on and picking started
      // on Songs a moment later (Caelan, 18 Dec).
      onTouchCancel={press?.onTouchEnd}
      style={{
        display: "flex", alignItems: "center", gap: 14, margin: "0 12px 10px", padding: 10,
        minHeight: BIG_ART + 20, boxSizing: "border-box", borderRadius: 20,
        background: on ? th.violet + "18" : th.card,
        border: `1px solid ${on ? th.violet : playing ? th.accent : th.border}`,
        cursor: "pointer", userSelect: "none", WebkitUserSelect: "none",
        opacity: dim ? 0.4 : 1,
        boxShadow: over ? `0 ${over === "above" ? -7 : 7}px 0 -4px ${th.accent}` : "none",
        transition: "background 0.15s, border-color 0.15s",
      }}
    >
      {lead}
      <div style={{ position: "relative", width: BIG_ART, height: BIG_ART, flexShrink: 0, borderRadius: 14, overflow: "hidden" }}>
        {art}
        {playing && (
          <div aria-label={t("Playing from here")} style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <PlayingBars size={BIG_ART} color="#ffffff" still={playing === "paused"} />
          </div>
        )}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
          <span style={{ flex: 1, minWidth: 0, fontSize: 17, fontWeight: 700, letterSpacing: "-0.01em", color: th.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{title}</span>
          {picked === undefined && <span style={{ fontSize: 13, fontWeight: 600, color: th.muted, flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>{count}</span>}
        </div>
        {lines.length === 0
          ? <div style={{ fontSize: 13.5, color: th.muted, marginTop: 6 }}>{tn(count, "{n} song", "{n} songs")}</div>
          : lines.slice(0, 2).map((l, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 7, marginTop: i === 0 ? 6 : 3, color: th.textSub }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={th.muted} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }} aria-hidden="true">
                <path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>
              </svg>
              <span style={{ flex: 1, minWidth: 0, fontSize: 13.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{l}</span>
            </div>
          ))}
      </div>
      {picked !== undefined && <span style={{ display: "flex", paddingRight: 4 }}><SelectCheck on={on} T={th} /></span>}
      {trail}
    </div>
  );
}

/** A folder: the same soft tile and faint mark as an album without a cover
 *  (Caelan, 17 Dec: not black or white, like the albums). */
export function FolderArt({ T: th, mark = 54 }: { T: T; mark?: number }) {
  return (
    <div style={{ width: "100%", height: "100%", background: th.dim, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <svg width={mark} height={mark} viewBox="0 0 64 64" aria-hidden="true">
        <path d="M6 18a6 6 0 0 1 6-6h11.5a5 5 0 0 1 3.6 1.5l3.4 3.5H52a6 6 0 0 1 6 6v20H6z" fill={th.text} opacity="0.1" />
        <rect x="6" y="23" width="52" height="29" rx="6" fill={th.text} opacity="0.14" />
      </svg>
    </div>
  );
}

/** An album, as in Caelan's photos: its cover as a round disc on a soft tile,
 *  or without a cover a faint record with its hole. */
export function AlbumDisc({ path, albumId, photo, T: th, mark = 62, big = false }: { path?: string; albumId?: number; photo?: string; T: T; mark?: number; big?: boolean }) {
  const found = useAlbumArt(path, albumId, !photo, big);
  const cover = photo || found || undefined;
  const d = mark;
  return (
    <div style={{ width: "100%", height: "100%", background: th.dim, display: "flex", alignItems: "center", justifyContent: "center" }}>
      {cover ? (
        <div style={{ width: d, height: d, borderRadius: "50%", background: `center/cover no-repeat url(${cover})`, boxShadow: "0 2px 8px rgba(0,0,0,0.25)" }} />
      ) : (
        <svg width={d} height={d} viewBox="0 0 62 62" aria-hidden="true">
          <circle cx="31" cy="31" r="30" fill={th.text} opacity="0.07" />
          <circle cx="31" cy="31" r="3.4" fill={th.text} opacity="0.14" />
        </svg>
      )}
    </div>
  );
}

function ExcludeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  );
}

/** Picking folders: a way out, how many, Select all along the top; the three
 *  things to do with them in a card along the bottom, as when picking songs. */
export function GroupSelectBar({ count, total, onAdd, onPlayNext, onHide, onAll, onNone, onClose, T: th }: {
  count: number; total: number;
  onAdd: () => void; onPlayNext: () => void; onHide: () => void;
  onAll: () => void; onNone: () => void; onClose: () => void;
  T: T;
}) {
  const all = count === total && total > 0;
  const none = count === 0;
  return (
    <>
      <div style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 110, background: th.bg, paddingTop: "env(safe-area-inset-top, 0px)" }}>
        <div style={{ height: SELECT_TOP_H, display: "flex", alignItems: "center", gap: 12, padding: "0 14px 0 12px" }}>
          <button onClick={onClose} aria-label={t("Close")} style={roundBtn(th)}><IC.Close /></button>
          <span style={{ flex: 1, minWidth: 0, fontSize: 20, fontWeight: 800, color: none ? th.muted : th.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", letterSpacing: "-0.01em" }}>
            {tn(count, "{n} selected", "{n} selected")}
          </span>
          <button onClick={all ? onNone : onAll} style={{
            display: "flex", alignItems: "center", gap: 7, flexShrink: 0,
            background: all ? th.violet + "1f" : "transparent", border: `1.5px solid ${all ? th.violet : th.border}`,
            borderRadius: 18, padding: "6px 12px 6px 8px", cursor: "pointer", fontFamily: "inherit",
            color: all ? th.violet : th.text, fontSize: 13.5, fontWeight: 700,
          }}>
            <SelectCheck on={all} size={18} T={th} />
            {all ? t("Deselect all") : t("Select all")}
          </button>
        </div>
      </div>
      <div style={{ ...floatCard(th), position: "fixed", left: 12, right: 12, bottom: "calc(env(safe-area-inset-bottom, 0px) + 12px)", zIndex: 110, padding: 12 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", columnGap: 4 }}>
          <ActionTile icon={<IC.Plus />} label={t("Add to playlist")} onClick={onAdd} disabled={none} T={th} />
          <ActionTile icon={<IC.PlayNext />} label={t("Play next")} onClick={onPlayNext} disabled={none} T={th} />
          <ActionTile icon={<ExcludeIcon />} label={t("Exclude folder")} onClick={onHide} disabled={none} T={th} />
        </div>
      </div>
    </>
  );
}

// ─── THE MENU LOOK ───────────────────────────────────────────────────────────
// The tab's menu and the sort menu on Songs are one look and one way in
// (Caelan, 17 Dec): a floating card that grows down out of its button, every
// choice a rounded row, the one that is on bold on a soft ground with a tick.

export const MENU_KEYFRAMES = "@keyframes mp-menu-in { from { opacity: 0; transform: translateY(-6px) scale(0.96); } to { opacity: 1; transform: none; } }";

export function menuCard(th: T, origin = "top center"): CSSProperties {
  return {
    ...floatCard(th), padding: 6, borderRadius: 20,
    animation: "mp-menu-in 0.18s cubic-bezier(0.22, 1, 0.36, 1)", transformOrigin: origin,
  };
}

export function menuRow(th: T, on: boolean): CSSProperties {
  return {
    width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", borderRadius: 14,
    background: on ? th.dim : "transparent", border: "none", color: th.text, fontFamily: "inherit",
    fontSize: 15, fontWeight: on ? 800 : 600, textAlign: "left", cursor: "pointer",
  };
}

export function MenuTick() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}><polyline points="20 6 9 17 4 12" /></svg>
  );
}

/** The tab's three faces, under the tab. A tap outside closes it. */
export function LibMenu<M extends string>({ anchor, modes, labels, mode, onPick, onClose, T: th }: {
  anchor: HTMLElement | null; modes: M[]; labels: Record<M, string>; mode: M;
  onPick: (m: M) => void; onClose: () => void; T: T;
}) {
  const r = anchor?.getBoundingClientRect();
  // Fixed places are measured from the body: in landscape the body is the
  // app's column, moved in from the left edge and the frame of everything
  // fixed (index.css), so a place measured from the screen put the menu
  // outside it, out of sight (Caelan, 17 Dec).
  const frame = document.body.getBoundingClientRect();
  const width = 196;
  const left = r ? Math.max(12, Math.min(r.left - frame.left + r.width / 2 - width / 2, frame.width - width - 12)) : 12;
  const top = r ? r.bottom - frame.top + 10 : 80;
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 600 }}>
      <div
        role="menu"
        onClick={e => e.stopPropagation()}
        style={{ ...menuCard(th), position: "fixed", top, left, width }}
      >
        <style>{MENU_KEYFRAMES}</style>
        {modes.map(m => {
          const on = m === mode;
          return (
            <button
              key={m}
              role="menuitemradio"
              aria-checked={on}
              onClick={() => onPick(m)}
              style={menuRow(th, on)}
            >
              <span style={{ flex: 1 }}>{t(labels[m])}</span>
              {on && <MenuTick />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
