import type { T } from "../themes";
import { FILTER_OPTIONS } from "../themes";
import type { FilterId } from "../types";
import { t } from "../i18n";
import { D } from "./DeckIcons";

/** The order of the songs, and one artist out of all of them. Opens upwards
 *  from the line at the bottom. */
export function SortMenu({ T, x, bottom, maxH, filter, onFilter, artists, artist, onArtist, onClose }: {
  T: T; x: number; bottom: number; maxH: number;
  filter: FilterId; onFilter: (f: FilterId) => void;
  artists: { name: string; count: number }[]; artist: string | null; onArtist: (a: string | null) => void;
  onClose: () => void;
}) {
  const row: React.CSSProperties = { display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 40, padding: "0 14px", fontSize: 17, color: T.text, borderRadius: 2 };
  const head: React.CSSProperties = { padding: "10px 14px 6px", fontSize: 14, color: T.textSub };
  return (
    <>
      <div style={{ position: "fixed", inset: 0, zIndex: 199 }} onClick={onClose} onContextMenu={e => { e.preventDefault(); onClose(); }} />
      <div className="spop" role="dialog" aria-label={t("Order")} style={{
        position: "absolute", left: x, bottom, zIndex: 200, display: "flex", background: T.sheetBg, border: `1px solid ${T.border}`, borderRadius: 4,
        boxShadow: "0 18px 50px rgba(0,0,0,.45)", maxHeight: maxH, color: T.text, ["--hover" as string]: T.dim,
      }}>
        <div style={{ width: 210, padding: 6, borderRight: artists.length ? `1px solid ${T.border}` : "none", overflowY: "auto" }}>
          <div style={head}>{t("Order")}</div>
          {FILTER_OPTIONS.map(o => (
            <button key={o.id} type="button" className="splain sitem" aria-pressed={filter === o.id} onClick={() => { onFilter(o.id); onClose(); }} style={{ ...row, fontWeight: filter === o.id ? 500 : 400 }}>
              <span style={{ flex: 1 }}>{t(o.label)}</span>{filter === o.id && <D.Check size={17} />}
            </button>
          ))}
        </div>
        {artists.length > 0 && (
          <div className="dscroll" style={{ width: 260, padding: 6, overflowY: "auto" }}>
            <div style={head}>{t("Artists")}</div>
            <button type="button" className="splain sitem" aria-pressed={!artist} onClick={() => { onArtist(null); onClose(); }} style={{ ...row, fontWeight: artist ? 400 : 500 }}>
              <span style={{ flex: 1 }}>{t("All artists")}</span>{!artist && <D.Check size={17} />}
            </button>
            {artists.map(a => (
              <button key={a.name} type="button" className="splain sitem" aria-pressed={a.name === artist} onClick={() => { onArtist(a.name === artist ? null : a.name); onClose(); }} style={{ ...row, fontWeight: a.name === artist ? 500 : 400 }}>
                <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.name}</span>
                {a.name === artist ? <D.Check size={17} /> : <span style={{ fontSize: 14, color: T.textSub, fontVariantNumeric: "tabular-nums" }}>{a.count}</span>}
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
