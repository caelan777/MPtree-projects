import { t } from "./i18n";
import { saveLook } from "./look";
import { giftProDays } from "./pro";
import { markOpened, getXmas, setDeco, setAppSnow, owns, type XmasRecord } from "./xmas";

// What the Christmas presents (xmas.ts) are called, and what opening one puts
// on. Apart from xmas.ts because it reaches into the look and Pro, which
// xmas.ts must not (look.ts asks xmas.ts what is owned).

/** What each present holds, by name, for once it is open. */
export const presentName = (n: number): string => [t("Christmas"), t("Christmas Red"), t("Christmas Night")][n - 1];
export const XMAS_RECORD_NAMES = (): Record<XmasRecord, string> => ({
  "xmas-snow": t("Snowfall"), "xmas-red": t("Christmas Red"), "xmas-frost": t("Frost"), "xmas-night": t("Christmas Night"),
});

/** What opening a present puts on: its record, and the hat, the snow or the
 *  Pro week it comes with. Returns what to tell them. */
export function wearPresent(n: number): string {
  markOpened(n);
  const s = getXmas();
  if (n === 1) {
    if (s.deco === "none") setDeco("hat");
    saveLook({ vinylDark: "xmas-snow", vinylLight: "xmas-snow" });
    return t("Christmas is on");
  }
  if (n === 2) {
    saveLook({ vinylDark: "xmas-red", vinylLight: "xmas-red" });
    setAppSnow(true);
    return t("Christmas Red is on, and it snows in the app");
  }
  setDeco(owns(1) ? "both" : "snow");
  saveLook({ vinylDark: "xmas-night", vinylLight: "xmas-night" });
  return giftProDays(7) ? t("Merry Christmas. Pro is yours for 7 days.") : t("Christmas Night is on");
}

