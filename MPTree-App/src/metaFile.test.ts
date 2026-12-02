import { describe, it, expect, vi, beforeEach } from "vitest";

// The details entry comes back gone or unreadable at a start; the copy in the
// app's own folder gives them back (L, 3 Dec).
const prefs = new Map<string, string>();
const files = new Map<string, string>();
vi.mock("@capacitor/preferences", () => ({
  Preferences: {
    get: async ({ key }: { key: string }) => ({ value: prefs.get(key) ?? null }),
    set: async ({ key, value }: { key: string; value: string }) => { prefs.set(key, value); },
  },
}));
vi.mock("@capacitor/filesystem", () => ({
  Directory: { Data: "DATA" },
  Encoding: { UTF8: "utf8" },
  Filesystem: {
    writeFile: async ({ path, data }: { path: string; data: string }) => { files.set(path, data); },
    readFile: async ({ path }: { path: string }) => {
      if (!files.has(path)) throw new Error("not there");
      return { data: files.get(path)! };
    },
    deleteFile: async ({ path }: { path: string }) => { files.delete(path); },
    rename: async ({ from, to }: { from: string; to: string }) => { files.set(to, files.get(from)!); files.delete(from); },
  },
}));
vi.mock("@capgo/capacitor-zip", () => ({ CapacitorZip: {} }));
vi.mock("./plugins", () => ({ MusicScanner: {} }));

import { loadMeta, saveMetaNow } from "./storage";

const mine = { "/a.mp3": { customName: "Mine", customArtist: "Me", customPhoto: "data:image/webp;base64,AAAA" } };

describe("the copy of the details in a file", () => {
  beforeEach(() => { prefs.clear(); files.clear(); });

  it("is written with every save", async () => {
    expect(await saveMetaNow(mine)).toBe(true);
    expect(JSON.parse(files.get("mptree-meta.json")!)).toEqual(mine);
    expect(files.has("mptree-meta.tmp.json")).toBe(false);
  });

  it("brings the details back when the entry is unreadable, and writes them back", async () => {
    await saveMetaNow(mine);
    prefs.set("mptree_meta", "{\"/a.mp3\":{\"customNa");
    expect(await loadMeta()).toEqual(mine);
    expect(JSON.parse(prefs.get("mptree_meta")!)).toEqual(mine);
    expect(prefs.get("mptree_meta_unreadable")).toBe("{\"/a.mp3\":{\"customNa");
  });

  it("brings the details back when the entry is gone", async () => {
    await saveMetaNow(mine);
    prefs.delete("mptree_meta");
    expect(await loadMeta()).toEqual(mine);
  });

  it("does not bring back details that were taken off on purpose", async () => {
    await saveMetaNow(mine);
    await saveMetaNow({});
    prefs.delete("mptree_meta");
    expect(await loadMeta()).toEqual({});
  });

  it("starts empty on a new install", async () => {
    expect(await loadMeta()).toEqual({});
  });
});
