import type { T } from "../themes";
import { FOOT_H, TOP_H, clamp } from "./deck";
import { fitTitle } from "./fit";

export type Empty = { title: string; text?: string; acts: { label: string; run: () => void }[] };

/** What stands beside the record when there is no song to show: what is going
 *  on, and the way on from there. */
export function EmptySongs({ T, x, w, H, what }: { T: T; x: number; w: number; H: number; what: Empty }) {
  const title = fitTitle(what.title, w, clamp(H * 0.082, 34, 80), 26, 3);
  return (
    <div className="spage" role="status" style={{ position: "absolute", left: x, top: TOP_H, width: w, bottom: FOOT_H, zIndex: 3, display: "flex", flexDirection: "column", justifyContent: "center", pointerEvents: "none", color: T.text }}>
      <h1 style={{ margin: 0, marginLeft: -title.size * 0.035, fontSize: title.size, lineHeight: `${title.line}px`, fontWeight: 500, letterSpacing: "-.025em", overflow: "hidden", overflowWrap: "anywhere", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: title.lines, paddingBottom: ".06em" }}>{what.title}</h1>
      {what.text && <p style={{ margin: "10px 0 0", fontSize: 19, lineHeight: "28px", color: T.textSub, maxWidth: 480, overflowWrap: "anywhere" }}>{what.text}</p>}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px 26px", marginTop: 24, pointerEvents: "auto" }}>
        {what.acts.map((a, i) => (
          <button key={a.label} type="button" className="slink" onClick={a.run} style={i === 0
            ? { height: 46, padding: "0 22px", background: T.playBtnBg, color: T.playBtnFg, fontSize: 18, fontWeight: 500 }
            : { height: 46, padding: 0, color: T.text, fontSize: 18, textDecoration: "underline", textDecorationThickness: 1, textUnderlineOffset: 6 }}>{a.label}</button>
        ))}
      </div>
    </div>
  );
}
