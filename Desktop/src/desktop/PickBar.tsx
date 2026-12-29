import { useLayoutEffect, type ReactNode } from "react";
import type { MultiSelectBarProps } from "../components/MultiSelectBar";
import { t, tn } from "../i18n";
import { Key } from "./BigSong";
import { D } from "./DeckIcons";
import { RED } from "./PopMenu";
import { FOOT_H, TOP_H, sidePad, sideAt, songsDeck } from "./deck";
import { widthPerPx } from "./fit";
import { useWindowSize } from "./size";

/** Several songs at once, in the wide window. How many there are takes the
 *  place of the menu, and what can be done with them that of the line at the
 *  bottom. The phone layout has the card in MultiSelectBar for it. */
export function PickBar({ count, totalCount, allLiked, onLikeAll, onUnlikeAll, onShuffleSelection, onAddToPlaylist, onPlayNext, onShare, onBulkEdit, onRemoveFromPlaylist, onDelete, single, onSelectAll, onClearAll, onClose, across, T }: MultiSelectBarProps) {
  const { W, H } = useWindowSize();
  const x = Math.round(sideAt(songsDeck(W, H), 40)), pad = sidePad(W);
  const none = count === 0, every = count === totalCount && totalCount > 0;
  const one = count === 1 ? single : null;
  const acts: { id: string; label: string; icon: ReactNode; run: () => void; red?: boolean }[] = [
    { id: "shuffle", label: one ? t("Play") : t("Shuffle"), icon: one ? <D.Play size={20} /> : <D.Shuffle size={22} />, run: one ? one.onPlay : onShuffleSelection },
    { id: "next", label: t("Play next"), icon: <D.After size={22} />, run: onPlayNext },
    { id: "add", label: t("Add to"), icon: <D.Plus size={22} />, run: onAddToPlaylist },
    { id: "like", label: allLiked ? t("Unlike") : t("Like"), icon: <D.Heart size={21} on={allLiked} />, run: allLiked ? onUnlikeAll : onLikeAll },
    { id: "edit", label: t("Edit"), icon: <D.Edit size={21} />, run: one ? one.onEdit : onBulkEdit },
    { id: "share", label: t("Share"), icon: <D.Share size={21} />, run: onShare },
    ...(onRemoveFromPlaylist ? [{ id: "out", label: t("Out of playlist"), icon: <D.Out size={21} />, run: onRemoveFromPlaylist }] : []),
    { id: "bin", label: t("Bin"), icon: <D.Bin size={21} />, run: onDelete, red: true },
  ];
  const wide = (label: string) => Math.max(62, widthPerPx(label, 400) * 14 + 22);
  const left = across ? pad : x - 12;
  const words = acts.reduce((w, a) => w + wide(a.label), 0) <= W - left - pad;
  // The menu and the line at the bottom are out of sight in the meantime.
  useLayoutEffect(() => {
    document.documentElement.dataset.pick = "1";
    return () => { delete document.documentElement.dataset.pick; };
  }, []);
  return (
    <>
      <div role="toolbar" aria-label={tn(count, "{n} selected", "{n} selected")} data-tauri-drag-region style={{
        position: "fixed", left: 0, right: 140, top: 0, height: TOP_H, zIndex: 110, textShadow: "var(--halo)", color: T.text, display: "flex", alignItems: "center", gap: 6, paddingLeft: x - 12, boxSizing: "border-box",
      }}>
        <Key label={t("Close")} size={40} onClick={onClose}><D.Close size={21} /></Key>
        <span aria-live="polite" style={{ fontSize: 21, fontWeight: 500, whiteSpace: "nowrap", color: none ? T.textSub : T.text, marginRight: 14 }}>{tn(count, "{n} selected", "{n} selected")}</span>
        <button type="button" className="slink" aria-pressed={every} onClick={every ? onClearAll : onSelectAll} style={{ height: 40, display: "flex", alignItems: "center", gap: 9, padding: "0 8px", fontSize: 17, color: every ? T.violet : T.text }}>
          <span style={{ width: 19, height: 19, borderRadius: "50%", display: "grid", placeItems: "center", color: "#fff", background: every ? T.violet : "transparent", boxShadow: every ? "none" : `inset 0 0 0 1.5px ${T.textSub}` }}>{every && <D.Check size={13} />}</span>
          {every ? t("Deselect all") : t("Select all")}
        </button>
      </div>
      <div className="spage" style={{ position: "fixed", left: across ? 0 : left, right: 0, bottom: 0, height: FOOT_H + 6, zIndex: 110, background: across ? T.bg : "transparent", textShadow: across ? undefined : "var(--halo)", color: T.text, display: "flex", alignItems: "center", paddingLeft: across ? pad - 12 : 0, paddingRight: pad - 10, boxSizing: "border-box" }}>
        {acts.map(a => (
          <button key={a.id} type="button" className="skey" disabled={none} title={a.label} aria-label={a.label} onClick={a.run} style={{
            width: words ? wide(a.label) : 48, height: 56, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3, color: a.red ? RED : T.text, marginLeft: a.red ? "auto" : 0,
          }}>
            <span style={{ height: 24, display: "grid", placeItems: "center" }}>{a.icon}</span>
            {words && <span style={{ fontSize: 14, lineHeight: "18px", whiteSpace: "nowrap", color: a.red ? RED : T.textSub }}>{a.label}</span>}
          </button>
        ))}
      </div>
    </>
  );
}
