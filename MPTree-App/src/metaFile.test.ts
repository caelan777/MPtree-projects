import { describe, it, expect, vi, beforeEach } from "vitest";

// The details entry comes back gone or unreadable at a start; the copy in the
// app's own folder gives them back (L, 3 Dec). Since 1.7.9 covers are files of
// their own and the entry only points at them.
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
    readdir: async ({ path }: { path: string }) => ({ files: [...files.keys()].filter(k => k.startsWith(path + "/")).map(k => ({ name: k.slice(path.length + 1) })) }),
  },
}));
vi.mock("@capgo/capacitor-zip", () => ({ CapacitorZip: {} }));
vi.mock("./plugins", () => ({ MusicScanner: {} }));

type Storage = typeof import("./storage");
let st: Storage;

const photo = "data:image/webp;base64,AAAA";
const mine = { "/a.mp3": { customName: "Mine", customArtist: "Me", customPhoto: photo } };
const covers = () => [...files.keys()].filter(k => k.startsWith("covers/"));

describe("names and covers on disk", () => {
  beforeEach(async () => {
    prefs.clear(); files.clear();
    vi.resetModules();
    st = await import("./storage");
  });

  it("keeps covers out of the entry, in files of their own", async () => {
    expect(await st.saveMetaNow(mine)).toBe(true);
    const entry = prefs.get("mptree_meta")!;
    expect(entry).not.toContain("base64");
    expect(covers()).toHaveLength(1);
    expect(files.get(covers()[0])).toBe(photo);
    expect(JSON.parse(files.get("mptree-meta.json")!)).toEqual(JSON.parse(entry));
    expect(files.has("mptree-meta.tmp.json")).toBe(false);
  });

  it("gives the pictures back when read", async () => {
    await st.saveMetaNow(mine);
    vi.resetModules();
    st = await import("./storage");
    expect(await st.loadMeta()).toEqual(mine);
  });

  it("reads an entry from before, with the covers in it, and moves them out on the next save", async () => {
    prefs.set("mptree_meta", JSON.stringify(mine));
    const meta = await st.loadMeta();
    expect(meta).toEqual(mine);
    await st.saveMetaNow(meta);
    expect(prefs.get("mptree_meta")!).not.toContain("base64");
    expect(covers()).toHaveLength(1);
  });

  it("one picture on two songs is one file", async () => {
    await st.saveMetaNow({ ...mine, "/b.mp3": { customPhoto: photo } });
    expect(covers()).toHaveLength(1);
  });

  it("brings the details back when the entry is unreadable, and writes them back", async () => {
    await st.saveMetaNow(mine);
    const good = prefs.get("mptree_meta")!;
    prefs.set("mptree_meta", "{\"/a.mp3\":{\"customNa");
    expect(await st.loadMeta()).toEqual(mine);
    expect(prefs.get("mptree_meta")).toBe(good);
    expect(prefs.get("mptree_meta_unreadable")).toBe("{\"/a.mp3\":{\"customNa");
  });

  it("brings the details back when the entry is gone", async () => {
    await st.saveMetaNow(mine);
    prefs.delete("mptree_meta");
    expect(await st.loadMeta()).toEqual(mine);
  });

  it("keeps the name when a cover's file is gone", async () => {
    await st.saveMetaNow(mine);
    for (const c of covers()) files.delete(c);
    expect(await st.loadMeta()).toEqual({ "/a.mp3": { customName: "Mine", customArtist: "Me" } });
  });

  it("does not bring back details that were taken off on purpose", async () => {
    await st.saveMetaNow(mine);
    await st.saveMetaNow({});
    prefs.delete("mptree_meta");
    expect(await st.loadMeta()).toEqual({});
  });

  it("starts empty on a new install", async () => {
    expect(await st.loadMeta()).toEqual({});
  });

  it("puts names and covers back from a kept day after an empty save (16 Dec)", async () => {
    const three = { ...mine, "/b.mp3": { customName: "B" }, "/c.mp3": { customArtist: "C" } };
    await st.saveMetaNow(three);
    // Something saves the list empty: the entry and the file copy both go.
    await st.saveMetaNow({ "/a.mp3": { liked: true } });
    expect(st.customCount(JSON.parse(prefs.get("mptree_meta")!))).toBe(0);
    vi.resetModules();
    st = await import("./storage");
    const back = await st.loadMeta();
    expect(back["/a.mp3"]).toEqual({ ...mine["/a.mp3"], liked: true });
    expect(back["/b.mp3"]?.customName).toBe("B");
    expect(st.metaRestored()).toBe(3);
  });

  it("does not put back one or two, nor over names that are there", async () => {
    expect(st.withDayCopy({}, { "/a.mp3": { customName: "A" } })).toBeNull();
    const day = { "/a.mp3": { customName: "A" }, "/b.mp3": { customName: "B" }, "/c.mp3": { customName: "C" } };
    expect(st.withDayCopy({ "/x.mp3": { customName: "X" } }, day)).toBeNull();
    expect(st.withDayCopy({}, day)?.songs).toBe(3);
  });
});
