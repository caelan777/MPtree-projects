// ─── NOT A BROWSER ───────────────────────────────────────────────────────────
// Inside, the window is a web page, and without this it shows. A right click
// gives "Refresh, Save as, Print", Ctrl+R starts the app over and stops the
// music, and a file dropped on the window opens in place of MPTree.

const inField = (e: Event) => !!(e.target as Element | null)?.closest?.("input, textarea, [contenteditable]");

export function noBrowser(): void {
  // Where you type, copy and paste are welcome.
  addEventListener("contextmenu", e => { if (!inField(e)) e.preventDefault(); });
  // Reload, print, find again, downloads, source, open, save. Not with Alt:
  // that is how some keyboards type a sign.
  addEventListener("keydown", e => {
    const k = e.key.toLowerCase();
    if (k === "f3" || k === "f7" || ((e.ctrlKey || e.metaKey) && !e.altKey && k.length === 1 && "rpgjuos".includes(k))) e.preventDefault();
  });
  for (const what of ["dragover", "drop"] as const) {
    addEventListener(what, e => {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "none";
    });
  }
  // The button on the side of the mouse goes back, as Escape does.
  addEventListener("mouseup", e => {
    if (e.button !== 3) return;
    e.preventDefault();
    (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  });
}
