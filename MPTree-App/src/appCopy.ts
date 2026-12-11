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
  // Only what is on the screen goes into the copy. The songs below the
  // screen, a page that is not shown and a second copy of every style in the
  // app made it as heavy as the rest of Personalise together (Caelan, 4 Dec).
  // Until 9 Dec the whole app was copied first and those were taken out after;
  // with a long library that copy was the slowest part of the tap. Now what is
  // left out is never copied: the shell is copied one level at a time, and a
  // song row on the screen, or anything with no song rows in it, in one go.
  const H = window.innerHeight;
  const leftOut = (n: HTMLElement): boolean => {
    if (n.tagName === "STYLE" || n.style?.display === "none") return true;
    if (n.style?.position === "fixed" && Number(n.style.zIndex) >= 400) return true;
    if (n.hasAttribute("data-song-row")) {
      const r = n.getBoundingClientRect();
      return r.bottom < -40 || r.top > H + 40;
    }
    return false;
  };
  // Whether a whole part can be copied at once: nothing in it is left out.
  const whole = (n: HTMLElement): boolean =>
    !n.querySelector("style, [data-song-row], [style*='display: none'], [style*='position: fixed']");
  const copyOf = (n: HTMLElement): HTMLElement => {
    if (n.hasAttribute("data-song-row") || whole(n)) return n.cloneNode(true) as HTMLElement;
    const out = n.cloneNode(false) as HTMLElement;
    for (let c = n.firstChild; c; c = c.nextSibling) {
      if (c.nodeType !== Node.ELEMENT_NODE) { out.appendChild(c.cloneNode(false)); continue; }
      const el = c as HTMLElement;
      if (!leftOut(el)) out.appendChild(copyOf(el));
    }
    return out;
  };
  const copy = copyOf(app);
  copy.removeAttribute("data-app-shell");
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

/**
 * Puts a new copy in place of the old one once its pictures are decoded.
 * Swapped in at once, the copy's covers and records were blank for a frame
 * or two after every choice, a flicker on each tap in Personalise
 * (Caelan, 11 Dec). The old copy stays on show until then. Returns a cancel.
 */
export function swapWhenDecoded(host: HTMLElement, copy: HTMLElement, done?: () => void): () => void {
  let off = false;
  const imgs = Array.from(copy.querySelectorAll("img")).filter(i => i.src);
  const go = () => { if (!off) { host.replaceChildren(copy); done?.(); } };
  if (!imgs.length) { go(); return () => { off = true; }; }
  const wait = Promise.all(imgs.map(i => i.decode().catch(() => {})));
  // Never longer than this: a picture that will not decode does not hold the rest.
  const late = new Promise(r => setTimeout(r, 250));
  void Promise.race([wait, late]).then(go);
  return () => { off = true; };
}
