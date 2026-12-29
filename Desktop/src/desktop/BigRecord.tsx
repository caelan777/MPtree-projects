import { memo, useRef } from "react";
import { Logo } from "../components/Logo";
import { isFlowerRecord, isLanternRecord, type VinylSkin } from "../look";
import { recordArt, RECORD_LABEL, DARK_RECORDS } from "../flowers";
import { lanternRecord, LANTERN_LABEL } from "../lantern";
import { useSpin } from "./spin";

// ─── THE RECORD, LARGE ───────────────────────────────────────────────────────
// The record on the turntable. The same records as SpinningDisc draws for the
// phone, but at up to 1600 pixels across, where the phone's picture of 536
// falls apart: so the drawn ones have a large picture of their own here
// (public/*-big.webp), and Aviela's and Lantern's are drawings, which are sharp
// at any size.
//
// Only the record turns. The light on it stays where the light is, and the
// label stays upright: the mark is never turned (Branding/README.md).

const PICTURE: Partial<Record<VinylSkin, string>> = {
  classic: "/vinyl-big.webp", white: "/vinyl-white-big.webp", smoke: "/vinyl-smoke-big.webp", marble: "/marble-big.webp",
};

const sheen = (a: number, b: number) =>
  `conic-gradient(from 25deg, rgba(255,255,255,0) 0deg, rgba(255,255,255,${a}) 22deg, rgba(255,255,255,0) 52deg, ` +
  `rgba(255,255,255,0) 180deg, rgba(255,255,255,${b}) 205deg, rgba(255,255,255,0) 235deg, rgba(255,255,255,0) 360deg)`;
const GROOVES = "repeating-radial-gradient(circle at 50% 50%, rgba(0,0,0,.075) 0 1px, rgba(255,255,255,0) 1px 4px)";

/** What a record looks like: its picture, its label, and how much light it takes. */
export function recordLook(skin: VinylSkin): { src: string; label: string; ink: string; light: string; dark: boolean } {
  if (isFlowerRecord(skin)) return { src: recordArt(skin), label: RECORD_LABEL[skin].bg, ink: RECORD_LABEL[skin].ink, light: sheen(.16, .11), dark: DARK_RECORDS.includes(skin) };
  if (isLanternRecord(skin)) return { src: lanternRecord(skin), label: LANTERN_LABEL[skin].bg, ink: LANTERN_LABEL[skin].ink, light: sheen(.12, .08), dark: true };
  const pale = skin === "white" || skin === "marble";
  return {
    src: PICTURE[skin] ?? PICTURE.classic!, label: pale ? "#000" : "#fff", ink: pale ? "#fff" : "#000",
    light: skin === "marble" ? `${GROOVES}, ${sheen(.5, .4)}` : skin === "white" ? sheen(.7, .55) : sheen(.17, .12),
    dark: skin === "classic",
  };
}

export const BigRecord = memo(function BigRecord({ R, skin, photo, disc = false, on, speed = 1, ground, label = 0.24 }: {
  /** Half its width, in pixels. */
  R: number;
  skin: VinylSkin;
  /** The song's cover: on the label, or over the whole record with `disc`. */
  photo?: string; disc?: boolean;
  /** Turning, and how fast (1 is normal). */
  on: boolean; speed?: number;
  /** The colour it lies on, dark or light. */
  ground: "dark" | "light";
  /** The label's share of the record. */
  label?: number;
}) {
  const turning = useRef<HTMLImageElement | null>(null);
  useSpin(turning, on, speed);
  const picture = disc && !!photo;
  const look = recordLook(skin);
  const lr = Math.round(R * label);
  const full: React.CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", borderRadius: "50%", pointerEvents: "none" };
  // A black record on black, or a white one on white, is told from the ground
  // by its edge alone.
  const lost = !picture && (look.dark === (ground === "dark") || skin === "white");
  return (
    <div style={{ position: "relative", width: 2 * R, height: 2 * R, borderRadius: "50%", contain: "layout paint style", opacity: 1 }}>
      <img ref={turning} src={picture ? photo : look.src} alt="" draggable={false} decoding="async"
        style={{ ...full, objectFit: "cover", opacity: skin === "smoke" && !picture ? 0.66 : 1, willChange: "transform", backfaceVisibility: "hidden" }} />
      <div aria-hidden="true" style={{ ...full, background: picture ? `${GROOVES}, ${sheen(.16, .11)}` : look.light }} />
      <div aria-hidden="true" style={{
        ...full,
        boxShadow: lost ? `inset 0 0 0 1px ${ground === "dark" ? "rgba(255,255,255,.2)" : "rgba(0,0,0,.2)"}` : `inset 0 0 0 ${Math.max(1, R * 0.004).toFixed(1)}px rgba(0,0,0,.28)`,
      }} />
      <div style={{
        position: "absolute", left: R - lr, top: R - lr, width: 2 * lr, height: 2 * lr, borderRadius: "50%", overflow: "hidden",
        background: look.label, display: "grid", placeItems: "center", boxShadow: "0 1px 8px rgba(0,0,0,.45)",
      }}>
        {photo && !picture
          ? <img src={photo} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          : <Logo size={Math.round(lr * 1.02)} color={look.ink} />}
      </div>
    </div>
  );
});
