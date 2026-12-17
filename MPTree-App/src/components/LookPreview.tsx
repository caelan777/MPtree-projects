import { memo, type CSSProperties } from "react";
import type { Theme } from "../types";
import { isDarkPalette } from "../themes";
import { useLook, wornFlowers, hatOnMark } from "../look";
import { useBackground, STRENGTH_MAX } from "../background";
import { lookColours } from "../lookPalette";
import { cardFlowers, cornerFlowers, logoFlower } from "../flowers";
import { lanternBackdrop } from "../lanternFigure";
import { setupById } from "../stickers";
import { t } from "../i18n";
import { Logo } from "./Logo";
import { AlbumArt } from "./AlbumArt";
import { IC } from "./Icons";
import { LayoutIcon } from "./LayoutIcon";
import { StickerLayer } from "./Stickers";
import { ChristmasHat, SnowFall } from "./XmasArt";

// ─── PERSONALISE'S PREVIEW ───────────────────────────────────────────────────
// The songs page drawn small in the look being tried, and only here: the app
// itself keeps the applied look until Apply (Caelan, 11 Dec). Until then the
// preview was a copy of the real app, which meant the whole app took every
// pick, and that made Settings flicker, the music stutter and the preview lag.
//
// Drawn at the phone's full size and shrunk by the pane, like the player next
// to it. Nothing in it moves: the record stands still, the snow is frozen.
// Its colours come from lookPalette.ts, the same lines App.tsx uses.

export type PreviewRow = { title: string; artist: string; time?: string; photo?: string; uri?: string; albumId?: number; active?: boolean };

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif";

export const AppPreview = memo(function AppPreview({ theme, width, height, rows, now, count }: { theme: Theme; width: number; height: number; rows: readonly PreviewRow[]; now?: PreviewRow; count?: number }) {
  const look = useLook();
  const bg = useBackground();
  const { TH, CT, flowerTone, pageTone, ground, cardSkin } = lookColours(look, theme);
  const stickers = setupById(look.stickers, look.stickerSetups);
  const preset = look.env === "custom" ? bg.preset : null;
  const photo = look.env === "custom" && !preset ? bg.photo : undefined;
  const hatRoom = hatOnMark(look) ? 18 : 0;
  const snow = preset === "snow" || (look.env === "xmas" && look.xmas.snow);
  const fill: CSSProperties = { position: "absolute", inset: 0, pointerEvents: "none" };
  const cardTop = 2 + hatRoom;
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width, height, overflow: "hidden", isolation: "isolate", backgroundColor: TH.bg, ...(photo || preset ? {} : ground), color: TH.text, fontFamily: FONT }}>
      {photo && <>
        <div style={{ ...fill, zIndex: -1, backgroundImage: `url("${photo}")`, backgroundSize: "cover", backgroundPosition: "center" }} />
        <div style={{ ...fill, zIndex: -1, backgroundColor: TH.bg, opacity: 1 - bg.strength }} />
        <div style={{ ...fill, zIndex: -1, ...ground }} />
      </>}
      {preset === "lantern" && <>
        <div style={{ ...fill, zIndex: -1, ...lanternBackdrop(theme === "dark"), opacity: bg.strength / STRENGTH_MAX }} />
        <div style={{ ...fill, zIndex: -1, ...ground }} />
      </>}
      {snow && (
        <SnowFall amount={28} size={2.4} speed={16} dark={!isDarkPalette(TH)} freeze background
          fade={(isDarkPalette(TH) ? 0.9 : 0.5) * (preset === "snow" ? Math.min(1, 0.35 + bg.strength / STRENGTH_MAX * 0.65) : 1)}
          style={{ ...fill, zIndex: -1 }} />
      )}
      {stickers && <StickerLayer items={stickers.items} place="page" tone={pageTone} />}

      {/* The header card. Its own layer, as the real one is (zIndex 60 in
          App.tsx): the flowers and stickers lie at -1 inside it, which without
          one fell behind the card's own colour and were not seen. */}
      <div style={{ position: "absolute", top: cardTop, left: 12, right: 12, borderRadius: 22, overflow: "hidden", boxSizing: "border-box", isolation: "isolate", ...cardSkin }}>
        {wornFlowers(look).flatMap(k => [[k, cardFlowers(k, flowerTone)], [`${k}-corner`, cornerFlowers(k, flowerTone)]] as const).map(([key, layer]) => layer && (
          <div key={key} style={layer} />
        ))}
        {stickers && <StickerLayer items={stickers.items} place="card" tone={flowerTone} />}
        {/* Measured on the real header (11 Dec): the preview is the songs page
            as it is, not a sketch of it. */}
        <div style={{ position: "relative", padding: "8px 14px 12px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 48 }}>
            <span style={{ position: "relative", display: "flex", color: CT.text }}>
              <Logo size={48} color={CT.text} />
              {wornFlowers(look).includes("mark") && (
                <span style={{ position: "absolute", right: -7, top: 1, width: 19, height: 19, backgroundImage: logoFlower(), backgroundSize: "contain" }} />
              )}
            </span>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ display: "flex", background: CT.surface, borderRadius: 20, padding: 3, border: `1px solid ${CT.border}` }}>
                <span style={{ padding: "6px 14px", borderRadius: 17, fontSize: 13, fontWeight: 700, background: CT.accent, color: CT.playBtnFg }}>{t("Songs")}</span>
                <span style={{ padding: "6px 14px", borderRadius: 17, fontSize: 13, fontWeight: 700, color: CT.muted }}>{t("Playlists")}</span>
              </div>
              <span style={{ width: 36, height: 36, borderRadius: 18, background: CT.surface, border: `1px solid ${CT.border}`, boxSizing: "border-box", display: "grid", placeItems: "center", color: CT.text }}>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v11"/><polyline points="7 10 12 15 17 10"/><line x1="5" y1="20" x2="19" y2="20"/></svg>
              </span>
            </div>
            <span style={{ width: 36, height: 36, display: "grid", placeItems: "center", color: CT.muted }}><IC.Settings /></span>
          </div>
          <div style={{ marginTop: 6, height: 40, borderRadius: 10, background: CT.surface, border: `1px solid ${CT.border}`, boxSizing: "border-box", display: "flex", alignItems: "center", gap: 8, padding: "0 12px", color: CT.muted, fontSize: 15 }}>
            {IC.Search(CT.muted)}
            <span style={{ opacity: 0.6 }}>{t("Search songs or artists…")}</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: 38, paddingTop: 8, boxSizing: "border-box" }}>
            <span style={{ fontSize: 12, color: CT.muted }}>{t("{n} songs", { n: count ?? rows.length })}</span>
            <span style={{ display: "flex", gap: 8 }}>
              <span style={{ width: 38, height: 30, borderRadius: 16, background: CT.surface, border: `1px solid ${CT.border}`, boxSizing: "border-box", display: "grid", placeItems: "center", color: CT.textSub }}><LayoutIcon kind="list" /></span>
              <span style={{ height: 30, padding: "0 14px", borderRadius: 16, background: CT.surface, border: `1px solid ${CT.border}`, boxSizing: "border-box", display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 600, color: CT.textSub }}>{t("Newest First")} <IC.Chevron /></span>
            </span>
          </div>
        </div>
      </div>
      {hatOnMark(look) && (
        <span style={{ position: "absolute", left: 12 + 1 + 14, top: cardTop + 1 + 8, width: 48, height: 48, zIndex: 2 }}>
          <ChristmasHat size={1.2} />
        </span>
      )}

      {/* The songs, row for row as App.tsx draws them. */}
      <div style={{ position: "absolute", left: 0, right: 0, top: cardTop + 168 }}>
        {rows.slice(0, 9).map((r, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, height: 78, padding: "0 8px", margin: "0 8px", boxSizing: "border-box", borderRadius: 14,
            background: r.active ? TH.card : "transparent", boxShadow: r.active ? `inset 0 0 0 1px ${TH.border}` : "none" }}>
            <AlbumArt title={r.title} size={58} active={r.active} playing={r.active} customPhoto={r.photo} songPath={r.uri} albumId={r.albumId} T={TH} />
            <div style={{ minWidth: 0, flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>
              <div style={{ fontSize: 16.5, fontWeight: r.active ? 700 : 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: r.active ? TH.accent : TH.text }}>{r.title}</div>
              <div style={{ display: "flex", alignItems: "center", marginTop: 2, gap: 6, fontSize: 13.5 }}>
                {r.time && <span style={{ color: TH.muted, flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>{r.time}</span>}
                <span style={{ flex: 1, minWidth: 0, textAlign: "right", color: TH.textSub, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.artist}</span>
              </div>
            </div>
            <span style={{ padding: "6px 4px", display: "flex", color: TH.muted }}><IC.Dots /></span>
          </div>
        ))}
      </div>

      {/* The small player, measured on the real one: a handle, the cover,
          the names, and shuffle, back, play and next. */}
      {now && (
        <div style={{ position: "absolute", left: 12, right: 12, bottom: 12, height: 96, borderRadius: 22, boxSizing: "border-box", background: TH.playerBg, border: `1px solid ${TH.border}`, boxShadow: "0 10px 36px rgba(0,0,0,0.5)" }}>
          <span style={{ position: "absolute", left: "50%", top: 8, width: 36, height: 4, marginLeft: -18, borderRadius: 2, background: TH.dim }} />
          <div style={{ position: "absolute", left: 16, right: 16, top: 32, height: 42, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0, flex: 1 }}>
              <AlbumArt title={now.title} size={40} active playing customPhoto={now.photo} songPath={now.uri} albumId={now.albumId} T={TH} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{now.title}</div>
                <div style={{ fontSize: 12, color: TH.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", marginTop: 1 }}>{now.artist}</div>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 2, flexShrink: 0 }}>
              <span style={{ width: 31, height: 31, display: "grid", placeItems: "center", color: TH.muted }}><IC.Shuffle /></span>
              <span style={{ width: 34, height: 34, display: "grid", placeItems: "center", color: TH.muted }}><IC.SkipB /></span>
              <span style={{ width: 42, height: 42, borderRadius: "50%", background: TH.playBtnBg, display: "grid", placeItems: "center", color: TH.playBtnFg }}><IC.Pause /></span>
              <span style={{ width: 34, height: 34, display: "grid", placeItems: "center", color: TH.muted }}><IC.SkipF /></span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

/** The header card alone, for the Header card page, as wide as the page. */
export function CardPreview({ theme, width }: { theme: Theme; width: number }) {
  const look = useLook();
  const { CT, flowerTone, cardSkin } = lookColours(look, theme);
  const stickers = setupById(look.stickers, look.stickerSetups);
  return (
    <div style={{ position: "relative", width, borderRadius: 22, overflow: "hidden", boxSizing: "border-box", isolation: "isolate", color: CT.text, fontFamily: FONT, ...cardSkin }}>
      {wornFlowers(look).flatMap(k => [[k, cardFlowers(k, flowerTone)], [`${k}-corner`, cornerFlowers(k, flowerTone)]] as const).map(([key, layer]) => layer && (
        <div key={key} style={layer} />
      ))}
      {stickers && <StickerLayer items={stickers.items} place="card" tone={flowerTone} />}
      <div style={{ position: "relative", padding: "8px 14px 12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ position: "relative", display: "flex" }}>
          <Logo size={48} color={CT.text} />
          {hatOnMark(look) && <ChristmasHat size={1.2} />}
        </span>
        <div style={{ display: "flex", background: CT.surface, borderRadius: 20, padding: 3, border: `1px solid ${CT.border}` }}>
          <span style={{ padding: "6px 14px", borderRadius: 17, fontSize: 13, fontWeight: 700, background: CT.accent, color: CT.playBtnFg }}>{t("Songs")}</span>
          <span style={{ padding: "6px 14px", borderRadius: 17, fontSize: 13, fontWeight: 700, color: CT.muted }}>{t("Playlists")}</span>
        </div>
      </div>
    </div>
  );
}
