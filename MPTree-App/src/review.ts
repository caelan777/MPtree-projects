import { Preferences } from "@capacitor/preferences";
import { System } from "./plugins";

// ─── THE REVIEW ASK ──────────────────────────────────────────────────────────
// Google Play's own review card comes up inside MPTree: from the second day
// MPTree is opened on, after ten songs, as a new song starts and with the app
// on screen. Nothing is offered for it (Play does not allow that), and there is
// no "do you like us?" first.
//
// Google decides whether the card is actually shown and never says so. So it is
// asked twice at most, sixty days apart. A try that failed (no internet, Play
// not answering) does not count, and is made again on another day. Until
// 1.7.33 it was asked once and a failed try counted too, so a person who was
// offline at the tenth song was never asked at all.

const KEY = "mptree_review";
const SONGS = 10;
const TIMES = 2;
const DAYS_BETWEEN = 60;

/** `asked` is from builds up to 1.7.33, which did not keep the day. */
type Review = { firstDay: string; songs: number; asked?: boolean; times?: number; lastAsked?: string; lastTry?: string };

let state: Review | null = null;
let asking = false;

const today = () => new Date().toLocaleDateString("en-CA");

async function load(): Promise<Review> {
  if (state) return state;
  try {
    const v = (await Preferences.get({ key: KEY })).value;
    if (v) state = JSON.parse(v) as Review;
  } catch { /* nothing stored */ }
  if (!state) { state = { firstDay: today(), songs: 0 }; await save(); }
  // Asked by an older build, on a day nobody wrote down: the sixty days start now.
  if (state.asked && state.times === undefined) { state.times = 1; state.lastAsked = today(); await save(); }
  return state;
}

async function save() {
  if (state) await Preferences.set({ key: KEY, value: JSON.stringify(state) }).catch(() => {});
}

/** Called when the app opens, so the first day is the day it was first used
 *  and not the day of the tenth song. */
export function startReview(): void {
  if (__DISTRIBUTION__ !== "play") return;
  void load();
}

const daysSince = (day: string) => Math.round((Date.parse(today()) - Date.parse(day)) / 86_400_000);

/** A song started. Counts it, and asks when the time has come. */
export async function reviewSongPlayed(): Promise<void> {
  if (__DISTRIBUTION__ !== "play" || asking) return;
  const s = await load();
  const times = s.times ?? 0;
  if (times >= TIMES || asking) return;
  s.songs++;
  const due = s.songs >= SONGS && s.firstDay !== today() && s.lastTry !== today()
    && (!s.lastAsked || daysSince(s.lastAsked) >= DAYS_BETWEEN);
  if (!due || document.visibilityState !== "visible" || !navigator.onLine) { await save(); return; }
  asking = true;
  s.lastTry = today();
  await save();
  // A moment after the song has started, so the card does not cover the tap.
  setTimeout(() => {
    System.askReview()
      .then(async r => {
        if (!r.asked) return;
        s.times = times + 1; s.lastAsked = today(); s.asked = true;
        await save();
      })
      .catch(() => { /* tried again another day */ })
      .finally(() => { asking = false; });
  }, 2500);
}
