import { describe, it, expect, vi } from "vitest";

const store = new Map<string, string>();
vi.mock("@capacitor/preferences", () => ({
  Preferences: {
    get: async ({ key }: { key: string }) => ({ value: store.get(key) ?? null }),
    set: async ({ key, value }: { key: string; value: string }) => { store.set(key, value); },
    remove: async ({ key }: { key: string }) => { store.delete(key); },
    keys: async () => ({ keys: [...store.keys()] }),
  },
}));
vi.mock("@capacitor/filesystem", () => ({ Filesystem: {}, Directory: {}, Encoding: {} }));
vi.mock("@capgo/capacitor-zip", () => ({ CapacitorZip: {} }));
vi.mock("./plugins", () => ({ MusicScanner: {} }));

import { importBackup, loadCutTracks, type BackupData } from "./storage";
import type { Song } from "./types";

const cut = (id: string, uri: string): Song => ({ id, uri, title: id, artist: "", dateAdded: 1, isCut: true, cutFrom: 1, cutTo: 2 });

describe("restoring cut songs", () => {
  it("adds the backup's cuts to the phone's own, under their own ids", async () => {
    const data: BackupData = {
      version: 2, exportedAt: 1, meta: { "/old/a.mp3__cut__1__2__3": { customName: "A cut" } }, removedSongs: [], liked: [],
      playlists: [{ id: "p", name: "P", createdAt: 0, songs: [{ id: "/old/a.mp3__cut__1__2__3", title: "A cut", artist: "", path: "/old/a.mp3" }, { id: "/old/a.mp3", title: "A", artist: "", path: "/old/a.mp3" }] }],
      cutTracks: [{ id: "/old/a.mp3__cut__1__2__3", title: "A cut", artist: "", path: "/old/a.mp3", cutFrom: 1, cutTo: 2 }],
      parts: { playlists: true, covers: true, details: true, bin: false, settings: false },
    };
    const mine = cut("/here/b.mp3__cut__5__6__7", "/here/b.mp3");
    const out = await importBackup(data, new Map([["/old/a.mp3", "/new/a.mp3"]]),
      { playlists: [], meta: {}, removedSongs: [], cutTracks: [mine] }, { mergePlaylists: true });
    expect(out.cutTracks.map(s => s.id).sort()).toEqual(["/here/b.mp3__cut__5__6__7", "/new/a.mp3__cut__1__2__3"]);
    expect((await loadCutTracks()).length).toBe(2);
    expect(out.playlists[0].songIds).toEqual(["/new/a.mp3__cut__1__2__3", "/new/a.mp3"]);
    expect(out.meta["/new/a.mp3__cut__1__2__3"]?.customName).toBe("A cut");
  });

  it("leaves the phone's cuts alone when the backup has none", async () => {
    const data: BackupData = { version: 2, exportedAt: 1, meta: {}, removedSongs: [], liked: [], playlists: [], cutTracks: [] };
    const mine = cut("/here/b.mp3__cut__5__6__7", "/here/b.mp3");
    const out = await importBackup(data, undefined, { playlists: [], meta: {}, removedSongs: [], cutTracks: [mine] });
    expect(out.cutTracks).toEqual([mine]);
  });
});

describe("restored playlists", () => {
  it("join a playlist here of the same name instead of making a second", async () => {
    const { joinPlaylists } = await import("./storage");
    const here = [{ id: "h1", name: "Favourites", createdAt: 1, songIds: ["/a.mp3", "/b.mp3"] }];
    const back = [
      { id: "old1", name: " favourites ", createdAt: 0, songIds: ["/b.mp3", "/c.mp3"], coverPhoto: "data:image/webp;base64,x" },
      { id: "old2", name: "Gym", createdAt: 0, songIds: ["/d.mp3"] },
    ];
    const out = joinPlaylists(here, back);
    expect(out.map(p => p.id)).toEqual(["h1", "old2"]);
    expect(out[0].songIds).toEqual(["/a.mp3", "/b.mp3", "/c.mp3"]);
    expect(out[0].coverPhoto).toBe("data:image/webp;base64,x");
  });
  it("one with the same id takes its place", async () => {
    const { joinPlaylists } = await import("./storage");
    const out = joinPlaylists([{ id: "p", name: "Mix", createdAt: 1, songIds: ["/a.mp3"] }], [{ id: "p", name: "Mix", createdAt: 1, songIds: ["/z.mp3"] }]);
    expect(out).toEqual([{ id: "p", name: "Mix", createdAt: 1, songIds: ["/z.mp3"] }]);
  });
});
