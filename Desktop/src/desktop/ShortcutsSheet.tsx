import type { T } from "../themes";
import { InfoSheet } from "../components/InfoSheet";
import { t } from "../i18n";

// What App.tsx, CratePage.tsx and UpNext.tsx answer to in the wide window. Kept
// next to nothing else on purpose: change a key there, change its line here.
const GROUPS: { name: string; keys: [string, string][] }[] = [
  { name: "Playing", keys: [
    ["Space", "Play or pause"],
    ["Ctrl + ←  →", "Previous or next song"],
    ["←  →", "Back or forward 5 seconds"],
    ["Ctrl + ↓  ↑", "Volume down or up"],
    ["Ctrl + M", "Sound off and on"],
    ["Ctrl + L", "Lyrics"],
  ] },
  { name: "Finding", keys: [
    ["A to Z", "Just start typing to search"],
    ["Ctrl + F", "Search"],
    ["↑  ↓", "Move up or down the list"],
    ["Home  End", "First or last song"],
    ["Enter", "Play the chosen song"],
    ["Esc", "Close what is open"],
  ] },
  { name: "Tidying", keys: [
    ["Ctrl + A", "Select all songs"],
    ["Delete", "Remove the chosen song"],
    ["Page Up  Page Down", "The playlist above or below"],
    ["F2", "Rename the playlist"],
    ["Alt + ↑  ↓", "Move a song or playlist up or down"],
  ] },
  { name: "With the mouse", keys: [
    ["Double click", "Play a song"],
    ["Right click", "The song's menu"],
    ["Ctrl + click", "Select several songs"],
    ["Shift + click", "Select all songs in between"],
  ] },
];
/** Keys that have a name in every language; the rest says what is on the key. */
const NAMED = /^(Space|A to Z|.* click)$/;

export function ShortcutsSheet({ onClose, T }: { onClose: () => void; T: T }) {
  return (
    <InfoSheet page title={t("Keyboard shortcuts")} onClose={onClose} T={T}>
      {GROUPS.map(g => (
        <section key={g.name} className="sgroup" aria-label={t(g.name)} style={{ borderTop: `1px solid ${T.border}` }}>
          <h2 style={{ color: T.textSub }}>{t(g.name)}</h2>
          <dl style={{ margin: 0, padding: "8px 0 10px", minWidth: 0 }}>
            {g.keys.map(([key, what]) => (
              <div key={key} style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 20, padding: "6px 0" }}>
                <dt style={{ order: 2, fontSize: 16, lineHeight: "24px", color: T.textSub, whiteSpace: "nowrap" }}>{NAMED.test(key) ? t(key) : key}</dt>
                <dd style={{ margin: 0, fontSize: 18, lineHeight: "24px", color: T.text, minWidth: 0 }}>{t(what)}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </InfoSheet>
  );
}
