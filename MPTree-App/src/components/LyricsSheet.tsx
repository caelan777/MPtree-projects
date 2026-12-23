import { useRef } from "react";
import { makeSH, type T } from "../themes";
import { LyricsPage } from "./LyricsPage";

// The lyrics page opened from a song's menu: a sheet the size of the open
// player, with the same page in it (LyricsPage).

export function LyricsSheet({ lyrics, onSave, onSearch, onClose, backRef, T }: {
  lyrics?: string;
  onSave: (lyrics: string | null) => void;
  onSearch: () => void;
  onClose: () => void;
  /** The phone's back button asks here first. */
  backRef?: { current: ((then?: () => void) => boolean) | null };
  T: T;
}) {
  const sh = makeSH(T);
  const own = useRef<((then?: () => void) => boolean) | null>(null);
  const leaveRef = backRef ?? own;
  // A tap beside it closes it, after asking when something was typed.
  const beside = () => { if (!leaveRef.current?.(onClose)) onClose(); };
  return (
    <div style={{ ...sh.overlay, zIndex: 420 }} onClick={beside}>
      <div onClick={e => e.stopPropagation()} style={{
        ...sh.sheet, paddingBottom: 0, position: "relative", overflow: "hidden",
        height: "min(740px, calc(100% - env(safe-area-inset-top, 0px) - 8px))",
        animation: "mpCardUp 0.3s cubic-bezier(0.22, 1, 0.36, 1) both",
      }}>
        <LyricsPage lyrics={lyrics} onSave={onSave} onSearch={onSearch} onBack={onClose} onClose={onClose} leaveRef={leaveRef} T={T} />
      </div>
    </div>
  );
}
