import { memo, useRef, type PointerEvent as RPointerEvent, type MouseEvent as RMouseEvent } from "react";
import { Logo } from "./Logo";
import { t } from "../i18n";
import { useLook, useVinyl, saveLook, isFlowerRecord, isLanternRecord, swipeRecords, type VinylSkin } from "../look";
import { usePro } from "../pro";
import { LANTERN_LABEL } from "../lantern";
import { RECORD_LABEL, DARK_RECORDS } from "../flowers";
import { isXmasRecord, XMAS_LABEL, SNOWY_RECORDS } from "../xmas";
import { SnowFall } from "./XmasArt";
import { isDrawnRecord, recordFile, smallEnough } from "../drawnRecords";

// ─── SPINNING DISC ───────────────────────────────────────────────────────────
// The record for the expanded player: the real vinyl.webp turning on its
// spindle, with a fixed centre label (the track's photo when it has one, else
// the black MPTree mark). Only the record turns (the brand forbids rotating the
// mark), and only while audio is playing. Honours prefers-reduced-motion.
//
// Four things kept this stuttering:
//
//   The player's position ticker updates twice a second, re-rendering the whole
//   sheet and this subtree with it. The rotation is a CSS animation so it never
//   restarted, but React still rebuilt the elements underneath a compositor
//   animation 120 times a minute. memo() below cuts that: the disc only
//   re-renders when its own props change, which is on a track change.
//
//   The record had no layer of its own, so every frame of the rotation repainted
//   it, box-shadow and all, instead of the compositor simply turning a texture
//   it already had. will-change fixes that.
//
//   The texture was 1000x1000 for something drawn at 268. That is four megabytes
//   of GPU memory resampled every frame, for detail no screen could show. The
//   asset is now 536 square: twice the display size, so it still looks right on
//   a 2x screen, at a quarter of the sampling cost.
//
//   The drop shadow lived on the rotating image, so it was part of the spinning
//   layer: it turned with the record (wrong, a shadow does not orbit its light)
//   and enlarged the layer the compositor had to carry. It sits on a static
//   wrapper now.

const DISC_STYLE = `
  @keyframes mpDiscSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { .mp-vinyl { animation: none !important; } }
`;

type SpinningDiscProps = {
  size: number;
  /** True while audio is playing; the record turns only then. Left out, the
   *  record is a still picture that never turns (the choices in Personalise):
   *  it then gets no layer of its own, so a page of them stays light. */
  spinning?: boolean;
  title?: string;
  /** When set, the centre label shows this photo instead of the MPTree mark. */
  customPhoto?: string;
  /** Overrides the saved record, for the previews in the Personalise sheet. */
  skin?: VinylSkin;
  /** In the player: a tap turns the record into a picture disc of the cover
   *  and back, and a swipe left or right goes to the next or previous
   *  record (the cover is one of them when the song has one). onNoCover is
   *  called instead when a tap finds no cover to use. */
  tappable?: boolean;
  onNoCover?: () => void;
  /** In the player: holding the record opens the song's photo to change it. */
  onPhoto?: () => void;
};

// ─── Record skins (Pro) ──────────────────────────────────────────────────────
// Only the record itself turns. The sheen on the drawn skins (and the green
// Christmas record's grooves) sits on a
// layer above it that stays still: grooves are circles, so turning them shows
// nothing, and a highlight is where the light is, which does not orbit.

// The marble, Aviela's, Lantern's and Christmas's records are pictures made
// from their drawings ahead of time (drawnRecords.ts), turned as a texture
// exactly like vinyl.webp.

const GROOVES =
  "repeating-radial-gradient(circle at center, rgba(0,0,0,0) 0px, rgba(0,0,0,0) 2px, rgba(0,0,0,0.22) 2.6px, rgba(0,0,0,0) 3.3px)";
const SHEEN =
  "conic-gradient(from 25deg, rgba(255,255,255,0) 0deg, rgba(255,255,255,0.16) 22deg, rgba(255,255,255,0) 52deg, " +
  "rgba(255,255,255,0) 180deg, rgba(255,255,255,0.11) 205deg, rgba(255,255,255,0) 235deg, rgba(255,255,255,0) 360deg)";

/** A record's own picture and label, as the player draws them: also used to
 *  hand the record to the home screen widgets (widget.ts). `small`: the small
 *  picture of a drawn record, for a choice rather than the player. */
export function recordPicture(skin: VinylSkin, small = false): { src: string; filter?: string; opacity: number; labelBg: string; labelInk: string } {
  const flower = isFlowerRecord(skin) ? skin : null;
  const lantern = isLanternRecord(skin) ? skin : null;
  const pale = skin === "white" || skin === "marble";
  if (isXmasRecord(skin)) return { src: recordFile(skin, small), opacity: 1, labelBg: XMAS_LABEL[skin].bg, labelInk: XMAS_LABEL[skin].ink };
  return {
    src: isDrawnRecord(skin) ? recordFile(skin, small) : "/vinyl.webp",
    filter: skin === "white" ? "invert(1) grayscale(1) brightness(1.08)" : skin === "smoke" ? "grayscale(1) brightness(1.9) contrast(0.75)" : undefined,
    opacity: skin === "smoke" ? 0.62 : 1,
    labelBg: flower ? RECORD_LABEL[flower].bg : lantern ? LANTERN_LABEL[lantern].bg : pale ? "#000000" : "#ffffff",
    labelInk: flower ? RECORD_LABEL[flower].ink : lantern ? LANTERN_LABEL[lantern].ink : pale ? "#ffffff" : "#000000",
  };
}

export const SpinningDisc = memo(function SpinningDisc({
  size, spinning, title = "", customPhoto, skin: forced, tappable = false, onNoCover, onPhoto,
}: SpinningDiscProps) {
  const look = useLook();
  const vinyl = useVinyl();
  // Only a record that can turn gets the turning and a layer of its own.
  const turns = spinning !== undefined;
  // The picture disc is not a record you pick but a tap on the record, so it
  // is only ever shown for real, never in a preview, and only with a cover.
  const picture = !forced && look.photoDisc && !!customPhoto;
  const skin: VinylSkin | "picture" = picture ? "picture" : (forced ?? vinyl);

  const flipPicture = () => {
    if (!customPhoto) { onNoCover?.(); return; }
    saveLook({ photoDisc: !look.photoDisc });
  };
  // A swipe goes through the records: the cover first when there is one,
  // then the free ones, and with Pro all the others.
  const pro = usePro();
  const nextRecord = (dir: 1 | -1) => {
    const options: (VinylSkin | "picture")[] = [...(customPhoto ? ["picture" as const] : []), ...swipeRecords(pro)];
    const i = options.indexOf(skin);
    const next = options[i < 0 ? (dir > 0 ? 0 : options.length - 1) : (i + dir + options.length) % options.length];
    navigator.vibrate?.(10);
    if (next === "picture") saveLook({ photoDisc: true });
    else saveLook({ vinylDark: next, vinylLight: next, ...(customPhoto ? { photoDisc: false } : {}) });
  };

  // A tap swaps the record and the cover. With onPhoto, holding the record
  // opens the song's photo to change it; moving the finger cancels the hold.
  // A sideways swipe changes the record, and is then not also a tap.
  const held = useRef(false);
  const swiped = useRef(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdFrom = useRef({ x: 0, y: 0 });
  const stopHold = () => { if (holdTimer.current) { clearTimeout(holdTimer.current); holdTimer.current = null; } };
  const pointerProps = tappable ? {
    onPointerDown: (e: RPointerEvent) => {
      held.current = false; swiped.current = false; stopHold(); holdFrom.current = { x: e.clientX, y: e.clientY };
      if (onPhoto) holdTimer.current = setTimeout(() => { held.current = true; navigator.vibrate?.(15); onPhoto(); }, 500);
    },
    onPointerMove: (e: RPointerEvent) => {
      if (Math.abs(e.clientX - holdFrom.current.x) > 10 || Math.abs(e.clientY - holdFrom.current.y) > 10) stopHold();
    },
    onPointerUp: (e: RPointerEvent) => {
      stopHold();
      const dx = e.clientX - holdFrom.current.x, dy = e.clientY - holdFrom.current.y;
      if (!held.current && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        swiped.current = true;
        nextRecord(dx < 0 ? 1 : -1);
      }
    },
    onPointerLeave: stopHold, onPointerCancel: stopHold,
    onContextMenu: (e: RMouseEvent) => e.preventDefault(),
  } : null;
  const onTap = tappable ? () => {
    if (held.current) { held.current = false; return; }
    if (swiped.current) { swiped.current = false; return; }
    flipPicture();
  } : undefined;

  const label = Math.round(size * 0.24);
  const mark = Math.round(label * 0.5);

  // Aviela's records are drawn, grooves and all, so they only get the sheen.
  const flower = skin !== "picture" && isFlowerRecord(skin) ? skin : null;
  // So are Lantern's.
  const lantern = skin !== "picture" && isLanternRecord(skin) ? skin : null;
  // And the two of Christmas (xmas.ts); snow falls over the green one.
  const xmas = skin !== "picture" && isXmasRecord(skin) ? skin : null;
  const recordSrc = skin === "picture" ? customPhoto! : isDrawnRecord(skin) ? recordFile(skin, smallEnough(size)) : "/vinyl.webp";
  const recordFilter =
    skin === "white" ? "invert(1) grayscale(1) brightness(1.08)"
    : skin === "smoke" ? "grayscale(1) brightness(1.9) contrast(0.75)"
    : undefined;
  const drawn = skin === "marble" || skin === "picture";
  // The pale records get a black label, the rest a white one.
  const pale = skin === "white" || skin === "marble";
  const labelBg = xmas ? XMAS_LABEL[xmas].bg : flower ? RECORD_LABEL[flower].bg : lantern ? LANTERN_LABEL[lantern].bg : pale ? "#000" : "#fff";
  const labelInk = xmas ? XMAS_LABEL[xmas].ink : flower ? RECORD_LABEL[flower].ink : lantern ? LANTERN_LABEL[lantern].ink : pale ? "#fff" : "#000";
  // On a picture disc the picture is the record, so the label goes back to
  // the mark rather than showing the same picture twice.
  const labelPhoto = skin === "picture" ? undefined : customPhoto;

  return (
    <div
      onClick={onTap}
      {...pointerProps}
      role={tappable ? "button" : undefined}
      aria-label={tappable ? t("Switch between the record and the cover") : undefined}
      style={{
      width: size, height: size, flexShrink: 0, display: "grid", placeItems: "center",
      position: "relative", borderRadius: "50%", cursor: tappable ? "pointer" : undefined,
      // Sideways is the record's own swipe; up and down still move the player.
      touchAction: tappable ? "pan-y" : undefined,
      WebkitTapHighlightColor: "transparent",
      // Static: the shadow stays put while the record turns.
      boxShadow: lantern ? "0 6px 24px rgba(0,0,0,0.4), 0 0 26px rgba(53,224,138,0.22)"
        : skin === "smoke" || (flower && !DARK_RECORDS.includes(flower)) ? "0 6px 24px rgba(0,0,0,0.22)" : "0 6px 24px rgba(0,0,0,0.4)",
      // Nothing inside affects layout outside, so a spinning frame cannot make
      // the parent reflow.
      contain: "layout paint", transform: "translateZ(0)", isolation: "isolate",
    }}>
      {/* Once in the page's head, however many records are on screen: a
          style element of its own per record made the browser look over
          every style in the app again for each one. */}
      <style href="mp-disc" precedence="mp">{DISC_STYLE}</style>
      <img
        className="mp-vinyl"
        src={recordSrc}
        alt=""
        draggable={false}
        // The big one, in the player, is drawn with its picture in the very
        // frame it appears in: decoded on the side, a growing player showed
        // a frame or two without its record (Caelan, 4 Dec).
        decoding={size >= 120 ? "sync" : "async"}
        style={{
          gridArea: "1 / 1", width: "100%", height: "100%", borderRadius: "50%",
          objectFit: "cover", display: "block", userSelect: "none",
          // The small picture behind the big one, so a growing player never
          // shows an empty frame while the large one decodes (1.7.19).
          ...(isDrawnRecord(skin) ? { backgroundImage: `url(${recordFile(skin, true)})`, backgroundSize: "cover" } : null),
          filter: recordFilter,
          opacity: skin === "smoke" ? 0.62 : 1,
          ...(turns ? {
            animation: "mpDiscSpin 7s linear infinite",
            animationPlayState: spinning ? "running" : "paused",
            // Its own compositor layer, so turning it is a transform the GPU
            // applies to an existing texture rather than a repaint every frame.
            willChange: "transform",
            backfaceVisibility: "hidden",
          } : null),
        }}
      />
      {(drawn || flower || lantern || xmas) && (
        <div aria-hidden="true" style={{
          gridArea: "1 / 1", width: "100%", height: "100%", borderRadius: "50%",
          // No ring along the edge: laid over the picture it let a hairline
          // of it show outside the black. And no lines over the marble or a
          // cover, which have none of their own (Caelan, 23 Dec).
          background: xmas === "xmas-green" ? `${SHEEN}, ${GROOVES}` : SHEEN,
          pointerEvents: "none",
          // In the player the sheen is its own layer, painted once, not again
          // on every frame of the player growing.
          willChange: turns && size >= 120 ? "transform" : undefined,
        }} />
      )}
      {/* Snow falling over the green Christmas record, still while it turns,
          as on the winter skin canvas. */}
      {xmas && SNOWY_RECORDS.includes(xmas) && (
        <div aria-hidden="true" style={{ gridArea: "1 / 1", width: "100%", height: "100%", borderRadius: "50%", overflow: "hidden", position: "relative", zIndex: 2, pointerEvents: "none" }}>
          <SnowFall amount={size < 120 ? 5 : 11} size={size < 120 ? 1.6 : Math.max(2, size / 110)} speed={8} />
        </div>
      )}
      <div style={{
        gridArea: "1 / 1", width: label, height: label, borderRadius: "50%", overflow: "hidden",
        background: labelBg, display: "grid", placeItems: "center", zIndex: 1,
        boxShadow: "0 1px 6px rgba(0,0,0,0.45)",
      }}>
        {labelPhoto ? (
          <img src={labelPhoto} alt={title} draggable={false} decoding={size >= 120 ? "sync" : "async"} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <Logo size={mark} color={labelInk} />
        )}
      </div>
    </div>
  );
});
