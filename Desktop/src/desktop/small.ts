import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { VinylSkin } from "../look";
import { t } from "../i18n";
import { isDesktop } from "../plugins";
import { recordLook } from "./BigRecord";

// ─── THE SMALL PLAYER ────────────────────────────────────────────────────────
// A record sleeve that floats above other windows (public/sleeve.html), there
// instead of this window, which is minimised meanwhile and keeps playing. It
// comes when this window is minimised in any way (lib.rs says so: "wanted") and
// from its own button. This tells it what is on, and does what is pressed there.

export type SmallNow = {
  title: string; artist: string; playing: boolean; at: number; length: number; speed: number; volume: number;
  /** There is no song before or after it (Discover). */
  alone?: boolean;
  photo?: string; skin: VinylSkin; dark: boolean; bg: string; fg: string; sub: string;
  /** Asks the player where it is: `at` can be half a second old. */
  where?: () => Promise<number>;
};

const SIZE = 424; // twice the record, for a screen at 200%
/** The small player does not wait longer than this for a cover. */
const COVER_MS = 250;

/** A cover small enough to hand over. */
async function shrink(url: string): Promise<string | undefined> {
  try {
    // One from Discover has to be fetched anew: what the page has of it was not
    // asked for to be read.
    const img = await createImageBitmap(await (await fetch(url, /^https?:/.test(url) ? { cache: "reload" } : undefined)).blob());
    const c = document.createElement("canvas"), side = Math.min(img.width, img.height), to = Math.min(SIZE, side);
    c.width = c.height = to;
    c.getContext("2d")!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, to, to);
    img.close();
    return c.toDataURL("image/jpeg", 0.86);
  } catch { return undefined; }
}

/** Gives back what brings the small player up. `act` does what is pressed. */
export function useSmall(now: SmallNow | null, act: (what: string) => void): () => void {
  const [up, setUp] = useState(false);
  const latest = useRef({ now, act });
  useLayoutEffect(() => { latest.current = { now, act }; });
  const cover = useRef<{ of?: string; small?: string }>({});

  const send = useCallback(async (again?: boolean): Promise<void> => {
    const photo = latest.current.now?.photo;
    if (cover.current.of !== photo) {
      const mine: { of?: string; small?: string } = cover.current = { of: photo };
      if (photo) {
        const made = shrink(photo).then(small => { mine.small = small; return true; });
        const inTime = await Promise.race([made, new Promise<boolean>(ok => setTimeout(() => ok(false), COVER_MS))]);
        // Later than that, all of it is told once more.
        if (!inTime && !again) void made.then(() => { if (cover.current === mine) void send(true); });
      }
    }
    const n = latest.current.now;
    if (!n) return;
    const { src, label, ink, light } = recordLook(n.skin);
    const at = await n.where?.().catch(() => n.at) ?? n.at;
    let whole = false;
    try { whole = localStorage.getItem("mptree_desktop_disc") === "1"; } catch { /* private mode */ }
    await invoke("sleeve_now", { now: JSON.stringify({
      title: n.title, artist: n.artist, playing: n.playing, at, stamp: Date.now(), length: n.length, speed: n.speed, volume: n.volume, alone: !!n.alone,
      photo: cover.current.small, whole, record: { src, label, ink, light },
      bg: n.bg, fg: n.fg, sub: n.sub, edge: n.dark ? "rgba(255,255,255,.22)" : "rgba(0,0,0,.2)",
      words: { prev: t("Previous"), next: t("Next"), play: t("Play"), pause: t("Pause"), open: t("Open MPTree"), close: t("Close") },
    }) }).catch(() => {});
  }, []);

  // Everything but the time, which the sleeve counts by itself. Now and then
  // it is told again, so a jump in the song shows there too.
  const key = now ? [now.title, now.artist, now.playing, now.length, now.speed, now.volume, now.alone, now.photo, now.skin, now.bg].join("|") : "";
  useEffect(() => { if (up) void send(); }, [up, key, send]);
  useEffect(() => {
    if (!up) return;
    const id = setInterval(() => { void send(); }, 4000);
    return () => clearInterval(id);
  }, [up, send]);

  /** With `minimise` this window goes away for it; it can also be gone already. */
  const show = useCallback((minimise: boolean) => {
    if (!latest.current.now) return;
    void send().then(() => invoke<boolean>("sleeve_show", { minimise })).then(there => { if (there) setUp(true); }).catch(() => {});
  }, [send]);

  useEffect(() => {
    if (!isDesktop) return;
    let off = () => {}, gone = false;
    listen<string>("sleeve", e => {
      if (e.payload === "wanted") show(false);
      else if (e.payload === "gone") setUp(false);
      else { latest.current.act(e.payload); setTimeout(() => { void send(); }, 120); }
    }).then(u => { if (gone) u(); else off = u; }).catch(() => {});
    return () => { gone = true; off(); };
  }, [send, show]);

  return useCallback(() => show(true), [show]);
}
