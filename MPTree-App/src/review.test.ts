import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// When Google Play's review card is asked for: see review.ts.

const store = new Map<string, string>();
const askReview = vi.fn<() => Promise<{ asked: boolean }>>();
vi.mock("@capacitor/preferences", () => ({ Preferences: {
  get: async ({ key }: { key: string }) => ({ value: store.get(key) ?? null }),
  set: async ({ key, value }: { key: string; value: string }) => { store.set(key, value); },
} }));
vi.mock("./plugins", () => ({ System: { askReview: () => askReview() } }));

let online = true;
/** The app opened afresh: the module forgets, what is stored stays. */
const open = async () => { vi.resetModules(); const m = await import("./review"); m.startReview(); return m; };
const play = async (songs: number) => {
  const m = await open();
  for (let i = 0; i < songs; i++) { await m.reviewSongPlayed(); await vi.advanceTimersByTimeAsync(3000); }
};
const day = (n: number) => vi.setSystemTime(new Date(2027, 0, 1 + n, 12));

beforeEach(() => {
  store.clear(); online = true;
  askReview.mockReset().mockResolvedValue({ asked: true });
  vi.useFakeTimers(); day(0);
  vi.stubGlobal("__DISTRIBUTION__", "play");
  vi.stubGlobal("document", { visibilityState: "visible" });
  vi.stubGlobal("navigator", { get onLine() { return online; } });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("the review ask", () => {
  it("waits for the second day and the tenth song", async () => {
    await play(15);
    expect(askReview).toHaveBeenCalledTimes(0);
    day(1); await play(1);
    expect(askReview).toHaveBeenCalledTimes(1);
  });
  it("asks once more after sixty days, and then never again", async () => {
    await play(10);
    day(1); await play(5);
    day(60); await play(5);
    expect(askReview).toHaveBeenCalledTimes(1);
    day(61); await play(5);
    expect(askReview).toHaveBeenCalledTimes(2);
    day(400); await play(5);
    expect(askReview).toHaveBeenCalledTimes(2);
  });
  it("tries again another day when the try failed", async () => {
    await play(10);
    askReview.mockResolvedValue({ asked: false });
    day(1); await play(5);
    expect(askReview).toHaveBeenCalledTimes(1);
    askReview.mockRejectedValue(new Error("no Play"));
    day(2); await play(5);
    expect(askReview).toHaveBeenCalledTimes(2);
    askReview.mockResolvedValue({ asked: true });
    day(3); await play(5); day(4); await play(5);
    expect(askReview).toHaveBeenCalledTimes(3);
  });
  it("does not use up a try without internet", async () => {
    await play(10);
    online = false; day(1); await play(5);
    expect(askReview).toHaveBeenCalledTimes(0);
    online = true; await play(1);
    expect(askReview).toHaveBeenCalledTimes(1);
  });
  it("asks those an older build asked once more, sixty days on", async () => {
    store.set("mptree_review", JSON.stringify({ firstDay: "2026-11-01", songs: 10, asked: true }));
    await play(3);
    expect(askReview).toHaveBeenCalledTimes(0);
    day(60); await play(3); day(200); await play(3);
    expect(askReview).toHaveBeenCalledTimes(1);
  });
});
