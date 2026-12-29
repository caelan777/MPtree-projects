import { useState, type ReactNode, type RefObject } from "react";
import type { T } from "../themes";
import { Logo } from "../components/Logo";
import { t } from "../i18n";
import { D } from "./DeckIcons";
import { TOP_H, sidePad } from "./deck";
import { widthPerPx } from "./fit";

export type Place = "songs" | "playlists" | "discover" | "bin" | "settings" | "playing";

/** Four ways to fit the menu in, from roomy to tight: the size of the words,
 *  the room beside each, whether the last two are signs instead of words, and
 *  whether the search is only a sign until it is used. */
const FITS = [
  { font: 17, pad: 13, signs: false, field: true },
  { font: 17, pad: 11, signs: false, field: false },
  { font: 16, pad: 10, signs: true, field: false },
  { font: 15, pad: 7, signs: true, field: false },
] as const;
const FIELD = 196;

/**
 * The strip along the top: where you are, where you can go, and the search.
 * It stands in the same place on every page, beside the arm. The rest of it is
 * what the window is dragged by.
 */
export function TopMenu({ T, W, x, windowed, place, onPlace, hasDiscover, binCount, songsRef, fresh = 0, flower, search, onSearch, searchRef, hint, account, onAccount, hidden }: {
  T: T; W: number;
  /** Where it begins. */
  x: number;
  /** In the window of its own, with the three buttons at the top right. */
  windowed: boolean;
  place: Place | "other"; onPlace: (p: Place) => void; hasDiscover: boolean; binCount: number;
  /** The word Songs, where a download flies to, and how many came in since
   *  Songs was last looked at. */
  songsRef?: RefObject<HTMLButtonElement | null>; fresh?: number;
  /** Aviela's flower on the mark. */
  flower?: ReactNode;
  search: string; onSearch: (v: string) => void; searchRef: RefObject<HTMLInputElement | null>; hint: string;
  account?: { name: string; email: string; photo?: string } | null; onAccount: () => void;
  /** Songs are being picked: the bar for that is here instead. */
  hidden?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const items: { id: Place; label: string; tour?: string; sign?: ReactNode }[] = [
    { id: "songs", label: t("Songs") },
    { id: "playlists", label: t("Playlists"), tour: "playlists" },
    ...(hasDiscover ? [{ id: "discover" as const, label: t("Discover"), tour: "discover" }] : []),
    { id: "bin", label: t("Bin"), sign: <D.Bin size={20} /> },
    { id: "settings", label: t("Settings"), tour: "settings", sign: <D.Gear size={20} /> },
  ];
  const right = windowed ? 138 + 14 : sidePad(W);
  const wide = (f: typeof FITS[number]) => 38 + items.reduce((w, i) => w + (f.signs && i.sign ? 42 : widthPerPx(i.label, 500) * f.font + f.pad * 2), 0);
  const room = W - x - right - 40 - 20;
  const fit = FITS.find(f => wide(f) + (f.field ? FIELD : 44) <= room) ?? FITS[FITS.length - 1];
  // Without room for the field, it takes the menu's place while it is used.
  const open = fit.field || focused || search !== "";
  const over = open && !fit.field;

  return (
    <header className="smenu" data-tauri-drag-region style={{
      position: "absolute", left: 0, top: 0, right: 0, height: TOP_H, zIndex: 60, display: "flex", alignItems: "center", color: T.text,
      opacity: hidden ? 0 : 1, visibility: hidden ? "hidden" : "inherit",
      paddingLeft: x, paddingRight: right,
      // Clicks beside the words go to what is under it, but the strip is still
      // what the window is moved by.
    }}>
      <nav data-tour="d-sidebar" aria-label="MPTree" style={{ display: "flex", alignItems: "center", flexShrink: 0, visibility: over ? "hidden" : "inherit", marginLeft: 0 }}>
        <span style={{ position: "relative", display: "flex", marginRight: 14 - (17 - fit.font) }}><Logo size={24} color={T.text} />{flower}</span>
        {items.map(i => {
          const on = i.id === place;
          const sign = fit.signs && i.sign;
          return (
            <button key={i.id} ref={i.id === "songs" ? songsRef : undefined} type="button" className="slink" data-tour={i.tour} aria-current={on ? "page" : undefined} aria-label={i.id === "bin" && binCount ? `${i.label} (${binCount})` : i.label}
              title={sign ? i.label : undefined} onClick={() => onPlace(i.id)}
              style={{ height: 40, width: sign ? 42 : undefined, padding: sign ? 0 : `0 ${fit.pad}px`, fontSize: fit.font, color: on ? T.text : T.textSub, fontWeight: on ? 500 : 400, display: "grid", placeItems: "center", position: "relative" }}>
              {i.id === "songs" && fresh > 0 && <span aria-label={t("{n} new", { n: fresh })} className="spop" style={{ position: "absolute", right: 0, top: 1, fontSize: 13, lineHeight: "16px", fontWeight: 500, color: T.text }}>+{fresh}</span>}
              {sign ? i.sign : (
                // The width of the heavier word, so the row does not shift.
                <span style={{ display: "grid" }}><span style={{ gridArea: "1/1" }}>{i.label}</span><span aria-hidden="true" style={{ gridArea: "1/1", fontWeight: 500, visibility: "hidden" }}>{i.label}</span></span>
              )}
            </button>
          );
        })}
      </nav>
      <div data-tauri-drag-region style={{ flex: 1, alignSelf: "stretch", minWidth: 20 }} />
      <label data-tour="d-search" className="sfield" style={{
        display: "flex", alignItems: "center", gap: 10, height: 40, color: T.textSub, cursor: "text", borderRadius: 4, flexShrink: 0,
        ...(over ? { position: "absolute", left: x, right: right + 40 + 6 } : { width: open ? FIELD : 40, justifyContent: open ? "flex-start" : "center" }),
      }}>
        <span style={{ display: "flex", cursor: open ? "text" : "pointer" }} title={open ? undefined : t("Search")}><D.Search size={18} /></span>
        <input
          ref={searchRef} value={search} onChange={e => onSearch(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          placeholder={focused ? t("Song or artist") : hint} aria-label={t("Search songs or artists…")} spellCheck={false} autoComplete="off"
          style={{ flex: 1, minWidth: 0, width: open ? undefined : 1, position: open ? undefined : "absolute", opacity: open ? 1 : 0, height: 40, border: 0, outline: "none", background: "transparent", color: T.text, fontFamily: "inherit", fontSize: 17, padding: 0 }} />
        {search !== "" && (
          <button type="button" className="skey" aria-label={t("Clear search")} title={t("Clear search")} onClick={() => { onSearch(""); searchRef.current?.focus(); }} style={{ width: 28, height: 28 }}><D.Close size={16} /></button>
        )}
      </label>
      <button type="button" className="skey" onClick={onAccount} aria-label={account ? `${t("Account & sync")}: ${account.name || account.email}` : t("Sign in")} title={account ? account.name || account.email : t("Sign in")}
        style={{ width: 40, height: 40, marginLeft: 6, color: account ? T.text : T.textSub }}>
        {account ? (
          <span style={{ width: 28, height: 28, borderRadius: "50%", overflow: "hidden", background: T.dim, display: "grid", placeItems: "center", fontSize: 14, fontWeight: 500 }}>
            {account.photo ? <img src={account.photo} alt="" referrerPolicy="no-referrer" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (account.name || account.email).slice(0, 1).toUpperCase()}
          </span>
        ) : <D.Person size={21} />}
      </button>
    </header>
  );
}
