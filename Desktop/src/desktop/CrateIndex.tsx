import { useRef, useState } from "react";
import type { T } from "../themes";
import { t } from "../i18n";
import type { CrateItem } from "./CratePage";
import { D } from "./DeckIcons";
import { clamp } from "./deck";
import { TinySleeve } from "./Sleeve";

/** Every playlist in one list: to go to one far back in the crate, to put them
 *  in another order, and to throw one out. */
export function CrateIndex({ T, x, top, w, maxH, items, current, countOf, onOpen, onOrder, onRemove, onNew, onClose }: {
  T: T; x: number; top: number; w: number; maxH: number; items: CrateItem[]; current: string; countOf: (i: CrateItem) => number;
  onOpen: (key: string) => void; onOrder: (ids: string[]) => void; onRemove: (id: string) => void; onNew: () => void; onClose: () => void;
}) {
  const ROW = 44;
  const own = items.filter(i => i.own), rest = items.filter(i => !i.own);
  const [drag, setDrag] = useState<{ from: number; to: number; dy: number } | null>(null);
  const start = useRef({ y: 0, top: 0 });
  const box = useRef<HTMLDivElement | null>(null);
  const move = (from: number, to: number) => {
    const ids = own.map(i => i.id), [id] = ids.splice(from, 1);
    ids.splice(to, 0, id);
    onOrder(ids);
  };
  const row = (i: CrateItem, n: number) => {
    const held = drag?.from === n && i.own;
    const shift = !drag || held || !i.own ? 0 : n > drag.from && n <= drag.to ? -ROW : n < drag.from && n >= drag.to ? ROW : 0;
    return (
      <div key={i.key} className="srow sitem" style={{ position: "relative", height: ROW, display: "flex", alignItems: "center", borderRadius: 2, transform: held ? `translateY(${drag.dy}px)` : shift ? `translateY(${shift}px)` : undefined, transition: drag && !held ? "transform .16s ease" : undefined, zIndex: held ? 2 : undefined, background: held ? T.dim : undefined }}>
        <button type="button" className="splain" aria-current={i.key === current || undefined} onClick={() => onOpen(i.key)}
          onKeyDown={e => {
            if (!i.own) return;
            const to = e.altKey && e.key === "ArrowUp" ? n - 1 : e.altKey && e.key === "ArrowDown" ? n + 1 : -1;
            if (to >= 0 && to < own.length) { e.preventDefault(); e.stopPropagation(); move(n, to); }
            else if (e.key === "Delete") { e.preventDefault(); e.stopPropagation(); onRemove(i.id); }
          }}
          style={{ flex: 1, minWidth: 0, height: "100%", display: "flex", alignItems: "center", gap: 12, padding: "0 12px", fontSize: 19, fontWeight: i.key === current ? 500 : 400, color: T.text }}>
          <TinySleeve cloth={i.cloth} photo={i.photo} edge={T.border} />
          <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{i.name}</span>
          <span style={{ fontSize: 16, color: T.textSub, fontVariantNumeric: "tabular-nums" }}>{countOf(i)}</span>
        </button>
        {i.own && (
          <span className="sover" style={{ position: "absolute", right: 0, top: 0, height: "100%", display: "flex", alignItems: "center", background: T.dim, paddingRight: 4 }}>
            <button type="button" className="splain" tabIndex={-1} title={t("Drag to another place")} aria-label={t("Drag to another place")}
              onPointerDown={e => { if (e.button !== 0) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); start.current = { y: e.clientY, top: box.current?.scrollTop ?? 0 }; setDrag({ from: n, to: n, dy: 0 }); }}
              onPointerMove={e => {
                const el = box.current;
                if (!drag || !el) return;
                const r = el.getBoundingClientRect();
                if (e.clientY < r.top + 30) el.scrollTop -= 10; else if (e.clientY > r.bottom - 30) el.scrollTop += 10;
                const dy = e.clientY - start.current.y + el.scrollTop - start.current.top;
                setDrag({ from: drag.from, dy, to: clamp(drag.from + Math.round(dy / ROW), 0, own.length - 1) });
              }}
              onPointerUp={() => { if (drag) { setDrag(null); if (drag.from !== drag.to) move(drag.from, drag.to); } }} onPointerCancel={() => setDrag(null)}
              style={{ width: 32, height: 36, display: "grid", placeItems: "center", color: T.textSub, cursor: drag ? "grabbing" : "grab", touchAction: "none" }}><D.Grip size={18} /></button>
            <button type="button" className="splain" tabIndex={-1} title={t("Delete playlist")} aria-label={`${t("Delete playlist")}: ${i.name}`} onClick={() => onRemove(i.id)} style={{ width: 32, height: 36, display: "grid", placeItems: "center", color: T.textSub }}><D.Close size={17} /></button>
          </span>
        )}
      </div>
    );
  };
  return (
    <>
      <div style={{ position: "absolute", inset: 0, zIndex: 80 }} onClick={onClose} />
      <div className="spop" role="dialog" aria-label={t("All playlists")} style={{
        position: "absolute", left: x, top, width: w, maxHeight: maxH, zIndex: 81, display: "flex", flexDirection: "column", background: T.sheetBg, border: `1px solid ${T.border}`, borderRadius: 4, boxShadow: "0 18px 50px rgba(0,0,0,.45)", color: T.text, ["--hover" as string]: T.dim,
      }}>
        <div style={{ display: "flex", alignItems: "center", height: 52, padding: "0 6px 0 18px", flexShrink: 0, fontSize: 17, color: T.textSub }}>
          {t("All playlists")}
          <button type="button" className="slink" onClick={onNew} style={{ marginLeft: "auto", height: 40, padding: "0 12px", display: "flex", alignItems: "center", gap: 8, color: T.text, fontSize: 17 }}><D.Plus size={18} />{t("New playlist")}</button>
          <button type="button" className="skey" aria-label={t("Close")} title={t("Close")} onClick={onClose} style={{ width: 40, height: 40 }}><D.Close size={18} /></button>
        </div>
        <div ref={box} className="dscroll" style={{ overflowY: "auto", padding: "0 6px 6px", minHeight: 0 }}>
          {own.map(row)}
          {own.length > 0 && <div style={{ height: 1, margin: "6px 12px", background: T.border }} />}
          {rest.map(row)}
        </div>
      </div>
    </>
  );
}
