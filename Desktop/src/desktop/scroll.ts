import { still } from "./spin";

const BY: Record<string, number> = { PageDown: 0.86, PageUp: -0.86, ArrowDown: 0.12, ArrowUp: -0.12, Home: -Infinity, End: Infinity };

/** Page Up and Down, Home, End and the arrows for the page that is open,
 *  wherever the focus is. False when the key is not one of those, or when
 *  there is nothing to scroll. */
export function scrollPage(key: string): boolean {
  const by = BY[key];
  if (by === undefined) return false;
  // The one on top: a page under another page is hidden.
  const page = [...document.querySelectorAll<HTMLElement>(".spage-scroll")]
    .filter(e => e.clientHeight > 0 && e.scrollHeight > e.clientHeight + 1 && getComputedStyle(e).visibility === "visible").pop();
  if (!page) return false;
  const top = by === Infinity ? page.scrollHeight : by === -Infinity ? 0 : page.scrollTop + by * page.clientHeight;
  page.scrollTo({ top, behavior: still() ? "auto" : "smooth" });
  return true;
}
