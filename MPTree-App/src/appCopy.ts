// ─── A COPY OF THE APP, FOR PERSONALISE ──────────────────────────────────────
// Personalise shows the app small, as a copy of its elements (LookSheet's
// AppCopy). Made after the page had slid in, the preview came late and its
// making stuttered (Caelan, 6 Dec). Now the first copy is made on the tap
// itself, before anything moves: the app looks then as it will in the
// preview, since nothing has been picked yet. Here and not in LookSheet,
// which is loaded later, so the tap can make it.

let taken: { el: HTMLElement; at: number } | null = null;

/** The app's shell, copied, with only what is on the screen in it. */
export function copyApp(): HTMLElement | null {
  const app = document.querySelector<HTMLElement>("[data-app-shell]");
  if (!app) return null;
  const copy = app.cloneNode(true) as HTMLElement;
  copy.removeAttribute("data-app-shell");
  // Only what is on the screen goes into the copy. The songs below the
  // screen, a page that is not shown and a second copy of every style in the
  // app made it as heavy as the rest of Personalise together (Caelan, 4 Dec).
  // The copy and the app are the same tree, so the n-th element of one is the
  // n-th of the other.
  const from = app.querySelectorAll<HTMLElement>("*");
  const to = copy.querySelectorAll<HTMLElement>("*");
  const out: Element[] = [];
  const H = window.innerHeight;
  for (let i = 0; i < to.length; i++) {
    const n = to[i];
    if (n.tagName === "STYLE" || n.style.display === "none") { out.push(n); continue; }
    if (n.style.position === "fixed" && Number(n.style.zIndex) >= 400) { out.push(n); continue; }
    if (n.hasAttribute("data-song-row")) {
      const r = from[i].getBoundingClientRect();
      if (r.bottom < -40 || r.top > H + 40) out.push(n);
    }
  }
  out.forEach(n => n.remove());
  copy.classList.add("mp-copy");
  copy.style.minHeight = "0";
  copy.style.height = "100%";
  return copy;
}

/** On the tap that opens Personalise. */
export function takeAppCopy(): void {
  try { const el = copyApp(); taken = el ? { el, at: Date.now() } : null; } catch { taken = null; }
}

/** The copy made on the tap, once, if it is fresh. */
export function useTakenCopy(): HTMLElement | null {
  const t = taken;
  taken = null;
  return t && Date.now() - t.at < 3000 ? t.el : null;
}
