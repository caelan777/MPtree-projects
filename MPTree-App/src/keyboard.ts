// ─── THE KEYBOARD ────────────────────────────────────────────────────────────
//
// On Android 11 and up the page no longer gets shorter when the keyboard comes
// (MainActivity.watchKeyboard). Instead MainActivity calls mpKeyboard frame by
// frame while the keyboard moves, with how much of the screen it covers, in
// CSS pixels, and once more when it stops (`settled`).
//
// While it moves, only what stands against the bottom of the screen (the
// small player, a sheet, a bar) rides along with it, by a transform: nothing
// is laid out or painted anew, so nothing flashes. The first try made the
// whole body shorter every frame, and every page was drawn again each frame;
// on Playlists and in the song sheets that showed as white flicker (Caelan,
// 17 Dec). Once the keyboard stands still the body is made shorter, once, in
// the same frame as the riders let go, so lists end above the keyboard and
// can be scrolled to their end. Going down it is the other way round.
//
// Going down, the page has to let go of the shorter body before the keyboard
// moves: Android moves the keyboard at once, and word of it reaches the page a
// frame or two later. Below the shorter body is only the page's ground, so in
// those frames a white strip showed between the page and the falling keys
// (Caelan, 17 Dec: tapping beside "Add more music", closing New playlist).
// So the page lets go as soon as it knows the keyboard will go: when the field
// loses focus, or when Android says the keyboard is about to move.

declare global {
  interface Window {
    mpKeyboard?: (px: number, settled: boolean) => void;
    /** Android: the keyboard is about to move (MainActivity onPrepare). */
    mpKeyboardStart?: () => void;
  }
}

const RIDE = "data-kb-ride";

/** What stands against the bottom edge (`edge`, from the top of the screen):
 *  fixed things, things placed on the app itself, and the panel of a sheet
 *  that covers the screen. Not what fills the page from the top down. */
function riders(edge: number): HTMLElement[] {
  const out: HTMLElement[] = [];
  const low = (r: DOMRect) => r.height > 0 && r.width > 0 && r.bottom >= edge - 140 && r.bottom <= edge + 4;
  const take = (el: HTMLElement) => { if (!out.some(o => o.contains(el))) out.push(el); };
  for (const node of document.body.querySelectorAll<HTMLElement>("[style*='position']")) {
    const pos = node.style.position;
    if (pos !== "fixed" && pos !== "absolute") continue;
    if (out.some(o => o.contains(node))) continue;
    if (pos === "absolute") {
      const op = node.offsetParent;
      if (op && op !== document.body && !op.hasAttribute("data-app-shell")) continue;
    }
    const r = node.getBoundingClientRect();
    if (!low(r)) continue;
    if (r.top >= edge * 0.3) { take(node); continue; }
    // A layer over the whole screen: its panel at the bottom rides, the rest stays.
    if (pos !== "fixed") continue;
    const panel = [...node.querySelectorAll<HTMLElement>(":scope > *, :scope > * > *")]
      .find(c => { const b = c.getBoundingClientRect(); return low(b) && b.top >= edge * 0.25; });
    if (panel) take(panel);
  }
  return out;
}

export function watchKeyboard() {
  const root = document.documentElement;
  let mode: "none" | "ride" | "room" = "none";
  let shown = 0;
  let back: number | undefined;
  const letGo = () => {
    for (const el of document.querySelectorAll(`[${RIDE}]`)) el.removeAttribute(RIDE);
    root.classList.remove("mp-kb-ride");
  };
  const ride = (edge: number) => {
    for (const el of riders(edge)) el.setAttribute(RIDE, "");
    root.classList.add("mp-kb-ride");
  };

  /** Standing to moving: the riders are found where they stand now, above the
   *  keyboard, and take over from the shorter body in one frame. */
  const unroom = () => {
    const edge = document.body.getBoundingClientRect().bottom;
    for (const el of riders(edge)) el.setAttribute(RIDE, "");
    root.classList.remove("mp-kb");
    root.classList.add("mp-kb-ride");
    mode = "ride";
  };
  const goingDown = () => {
    if (mode !== "room") return;
    unroom();
    // Should the keyboard stay after all (no word within a while), the body
    // makes room again.
    window.clearTimeout(back);
    back = window.setTimeout(() => { if (mode === "ride" && shown > 0) window.mpKeyboard?.(shown, true); }, 700);
  };
  window.mpKeyboardStart = goingDown;
  document.addEventListener("focusout", e => {
    const next = (e as FocusEvent).relatedTarget as HTMLElement | null;
    if (next && (next.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(next.tagName))) return;
    goingDown();
  }, true);

  window.mpKeyboard = (px, settled) => {
    window.clearTimeout(back);
    shown = px;
    if (px <= 0) {
      letGo();
      root.classList.remove("mp-kb");
      root.style.setProperty("--mp-kb", "0px");
      mode = "none";
      return;
    }
    if (settled) {
      // Standing still: the body makes room, in the same frame as the riders let go.
      letGo();
      root.style.setProperty("--mp-kb", `${px}px`);
      root.classList.add("mp-kb");
      mode = "room";
      const el = document.activeElement as HTMLElement | null;
      if (el && el !== document.body) el.scrollIntoView({ block: "nearest" });
      return;
    }
    if (mode === "none") ride(window.innerHeight);
    else if (mode === "room") unroom();
    mode = "ride";
    root.style.setProperty("--mp-kb", `${px}px`);
  };
}
