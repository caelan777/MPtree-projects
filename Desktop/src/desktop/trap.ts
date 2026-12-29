import { useEffect, useRef, useState, type RefObject } from "react";

// The boxes that are open, the last one on top. Only that one has the keyboard.
const open: symbol[] = [];

/** Keeps Tab inside a box while it is open, and gives the keyboard back to
 *  what had it once the box is gone. */
export function useTrap(box: RefObject<HTMLElement | null>, on = true) {
  const [before] = useState(() => document.activeElement as HTMLElement | null);
  const kept = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!on) return;
    const me = Symbol(), el = box.current;
    open.push(me);
    if (el && !el.contains(document.activeElement)) (kept.current ?? el).focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      const at = box.current;
      if (e.key !== "Tab" || !at || open[open.length - 1] !== me) return;
      const all = [...at.querySelectorAll<HTMLElement>("button, input, textarea, select, a[href], [tabindex]")]
        .filter(x => x.tabIndex >= 0 && !x.hasAttribute("disabled") && x.offsetParent !== null);
      const now = document.activeElement as HTMLElement;
      if (!all.length) e.preventDefault();
      else if (!at.contains(now) || (!e.shiftKey && now === all[all.length - 1])) { e.preventDefault(); all[0].focus(); }
      else if (e.shiftKey && (now === all[0] || now === at)) { e.preventDefault(); all[all.length - 1].focus(); }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      const now = document.activeElement as HTMLElement | null;
      kept.current = now && el?.contains(now) ? now : null;
      open.splice(open.indexOf(me), 1);
      window.removeEventListener("keydown", onKey, true);
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, [box, before, on]);
}

let said = "", when = 0;
/** Typing the start of a name goes to it, as in Windows' own menus and lists.
 *  True when the key was a letter for it. */
export function typeTo(rows: HTMLElement[], key: string): boolean {
  if (key.length !== 1 || !rows.length) return false;
  const now = performance.now();
  if (now - when > 900) said = "";
  if (key === " " && !said) return false;
  said += key.toLocaleLowerCase(); when = now;
  // The same letter again: the next one that starts with it.
  const same = said.length > 1 && [...said].every(c => c === said[0]);
  const want = same ? said[0] : said;
  const from = Math.max(0, rows.indexOf(document.activeElement as HTMLElement)) + (same || said.length === 1 ? 1 : 0);
  for (let i = 0; i < rows.length; i++) {
    const r = rows[(from + i) % rows.length];
    if ((r.dataset.say ?? r.textContent ?? "").trim().toLocaleLowerCase().startsWith(want)) { r.focus(); break; }
  }
  return true;
}
