import { describe, it, expect, vi } from "vitest";

// The details entry cannot be read: the bridge fails every time.
const store = new Map<string, string>([["mptree_meta", JSON.stringify({ "/a.mp3": { customName: "Mine" } })]]);
const failing = true;
vi.mock("@capacitor/preferences", () => ({
  Preferences: {
    get: async ({ key }: { key: string }) => { if (failing && key === "mptree_meta") throw new Error("bridge"); return { value: store.get(key) ?? null }; },
    set: async ({ key, value }: { key: string; value: string }) => { store.set(key, value); },
  },
}));
vi.mock("@capacitor/filesystem", () => ({ Filesystem: {}, Directory: {}, Encoding: {} }));
vi.mock("@capgo/capacitor-zip", () => ({ CapacitorZip: {} }));
vi.mock("./plugins", () => ({ MusicScanner: {} }));

import { loadMeta, saveMetaNow, metaHeld } from "./storage";

describe("details that could not be read", () => {
  it("are not written over with an empty list", async () => {
    expect(await loadMeta()).toEqual({});
    expect(metaHeld()).toBe(true);
    expect(await saveMetaNow({})).toBe(false);
    expect(JSON.parse(store.get("mptree_meta")!)).toEqual({ "/a.mp3": { customName: "Mine" } });
  }, 10_000);
});
