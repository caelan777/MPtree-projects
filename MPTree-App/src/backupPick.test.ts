import { describe, it, expect } from "vitest";
import { songIdsFor, restoreOf, nothingPicked, bytesOf, sizeText, entryNames, nameInBackup, remapKey, songKey, restoreCopies, foldCopies, backupBytes, backOf } from "./backupPick";
import type { BackupData } from "./storage";
import type { Playlist } from "./types";

const pl = (id: string, songIds: string[]): Playlist => ({ id, name: id, songIds, createdAt: 0 }) as Playlist;
const song = (path: string) => ({ id: path, title: path, artist: "", path });

const backup: BackupData = {
  version: 2, exportedAt: 1,
  playlists: [
    { id: "gym", name: "Gym", createdAt: 0, songs: [song("/m/a.mp3"), song("/m/b.mp3")] },
    { id: "rain", name: "Rain", createdAt: 0, songs: [song("/m/c.mp3")] },
  ],
  meta: { "/m/a.mp3": { liked: true }, "/m/c.mp3": { customName: "C" }, "/m/d.mp3": { customPhoto: "data:image/webp;base64,x" }, "/m/a.mp3__cut__1__2__3": { customName: "A cut" } },
  removedSongs: [{ id: "/m/z.mp3", title: "z", artist: "", path: "/m/z.mp3" }],
  cutTracks: [{ id: "/m/a.mp3__cut__1__2__3", title: "A cut", artist: "", path: "/m/a.mp3" }],
  liked: ["/m/a.mp3", "/m/d.mp3"],
  includeMusic: true,
  musicFiles: ["/m/a.mp3", "/m/b.mp3", "/m/c.mp3", "/m/d.mp3"],
  parts: { playlists: true, covers: true, details: true, bin: true, settings: true },
};

describe("what a backup holds", () => {
  it("takes every song for All songs, and the playlists' songs otherwise", () => {
    const lists = [pl("gym", ["/m/a.mp3", "/m/b.mp3"]), pl("rain", ["/m/c.mp3"])];
    expect([...songIdsFor({ all: true, playlists: [] }, ["/m/a.mp3", "/m/x.mp3"], lists)]).toEqual(["/m/a.mp3", "/m/x.mp3"]);
    expect([...songIdsFor({ all: false, playlists: ["rain"] }, ["/m/a.mp3"], lists)]).toEqual(["/m/c.mp3"]);
    expect(nothingPicked({ all: false, playlists: [] })).toBe(true);
  });

  it("brings back one playlist with only its songs and what belongs to them", () => {
    const { data, files } = restoreOf(backup, { all: false, playlists: ["gym"] });
    expect(files).toEqual(["/m/a.mp3", "/m/b.mp3"]);
    expect(data.playlists.map(p => p.id)).toEqual(["gym"]);
    expect(Object.keys(data.meta).sort()).toEqual(["/m/a.mp3", "/m/a.mp3__cut__1__2__3"]);
    expect(data.liked).toEqual(["/m/a.mp3"]);
    expect(data.cutTracks).toHaveLength(1);
    expect(data.removedSongs).toEqual([]);
    expect(data.parts?.bin).toBe(false);
  });

  it("brings back every song for All songs, and leaves the playlists here alone without any picked", () => {
    const { data, files } = restoreOf(backup, { all: true, playlists: [] });
    expect(files).toHaveLength(4);
    expect(data.liked).toEqual(["/m/a.mp3", "/m/d.mp3"]);
    expect(data.parts?.playlists).toBe(false);
    expect(data.parts?.settings).toBe(true);
  });

  it("says how big, roughly", () => {
    expect(bytesOf([60_000, undefined])).toBe(60 * 32_000 + 4_000_000);
    expect(sizeText(1.94e9)).toBe("1.9 GB");
    expect(sizeText(140e6)).toBe("140 MB");
  });
});

describe("names in the zip", () => {
  it("gives a second song of the same file name a name of its own", () => {
    const n = entryNames(["/a/01 Intro.mp3", "/b/01 Intro.mp3", "/c/01 intro.MP3", "/d/Song", "/a/01 Intro.mp3"]);
    expect(n).toEqual({ "/a/01 Intro.mp3": "01 Intro.mp3", "/b/01 Intro.mp3": "01 Intro (2).mp3", "/c/01 intro.MP3": "01 intro (3).MP3", "/d/Song": "Song" });
  });

  it("reads a song's name from the backup, or its file name in an older one", () => {
    expect(nameInBackup({ ...backup, musicNames: { "/b/01 Intro.mp3": "01 Intro (2).mp3" } }, "/b/01 Intro.mp3")).toBe("01 Intro (2).mp3");
    expect(nameInBackup(backup, "/m/a.mp3")).toBe("a.mp3");
  });
});

describe("keys on the new phone", () => {
  const remap = (p: string) => p.replace("/m/", "/new/");
  it("moves a cut with its file and keeps what makes it a cut", () => {
    expect(remapKey("/m/a.mp3__cut__1__2__3", remap)).toBe("/new/a.mp3__cut__1__2__3");
    expect(remapKey("/m/a.mp3", remap)).toBe("/new/a.mp3");
  });
  it("takes a cut's own id, and a song's path", () => {
    expect(songKey({ id: "/m/a.mp3__cut__1__2__3", path: "/m/a.mp3" })).toBe("/m/a.mp3__cut__1__2__3");
    expect(songKey({ id: "something else", path: "/m/a.mp3" })).toBe("/m/a.mp3");
  });
});

describe("settings on restore", () => {
  it("come back with All songs only", () => {
    const withSettings = { ...backup, settings: { mptree_lang: "nl" } };
    expect(restoreOf(withSettings, { all: true, playlists: [] }).data.settings).toEqual({ mptree_lang: "nl" });
    const one = restoreOf(withSettings, { all: false, playlists: ["rain"] }).data;
    expect(one.settings).toBeUndefined();
    expect(one.parts?.settings).toBe(false);
  });
});

describe("copies an earlier restore made", () => {
  const S = (uri: string, extra: Record<string, unknown> = {}) => ({ id: uri, uri, title: "", artist: "", dateAdded: 1, ...extra });
  const COPY = "/s/Music/MPTree/MPTree_Backup_2026/a.mp3";
  const COPY2 = "/s/Music/MPTree/MPTree_Backup_2027/a.mp3";
  const sizes = new Map([["/s/Music/a.mp3", 100], [COPY, 100], [COPY2, 100], ["/s/Music/b.mp3", 100], ["/s/Other/b.mp3", 100], ["/s/Music/MPTree/MPTree_Backup_2026/c.mp3", 7]]);

  it("finds a file in a restore folder with the name and size of a song here", () => {
    const songs = [S(COPY), S(COPY2), S("/s/Music/a.mp3"), S("/s/Music/b.mp3"), S("/s/Other/b.mp3"), S("/s/Music/MPTree/MPTree_Backup_2026/c.mp3")];
    expect(restoreCopies(songs, sizes)).toEqual([{ copy: COPY, keep: "/s/Music/a.mp3" }, { copy: COPY2, keep: "/s/Music/a.mp3" }]);
  });

  it("keeps the oldest copy when the song itself is gone", () => {
    const songs = [S(COPY2, { dateAdded: 9 }), S(COPY, { dateAdded: 3 })];
    expect(restoreCopies(songs, sizes)).toEqual([{ copy: COPY2, keep: COPY }]);
  });

  it("moves names, playlists and cuts to the song, and takes the copy out", () => {
    const keep = "/s/Music/a.mp3";
    const cutId = `${COPY}__cut__1__2__3`;
    const out = foldCopies([{ copy: COPY, keep }], {
      meta: { [COPY]: { customName: "Edited", liked: true, playCount: 2 }, [keep]: { customName: "Old", customArtist: "X", playCount: 5 }, [cutId]: { customName: "Cut" } },
      playlists: [{ id: "p", name: "P", createdAt: 0, songIds: [COPY, keep, cutId] }],
      songs: [S(COPY), S(keep), { ...S(cutId), uri: COPY, isCut: true }],
      removed: [],
    });
    expect(out.meta[keep]).toEqual({ customName: "Edited", customArtist: "X", liked: true, playCount: 5 });
    expect(out.meta[COPY]).toBeUndefined();
    expect(out.meta[`${keep}__cut__1__2__3`]).toEqual({ customName: "Cut" });
    expect(out.playlists[0].songIds).toEqual([keep, `${keep}__cut__1__2__3`]);
    expect(out.songs.map(s => s.id)).toEqual([keep, `${keep}__cut__1__2__3`]);
    expect(out.songs[1].uri).toBe(keep);
  });
});

describe("how big a backup is", () => {
  it("counts each file once at its real size, and guesses only what is not known", () => {
    const songs = [{ uri: "/a.flac", duration: 60_000 }, { uri: "/a.flac", isCut: true }, { uri: "/b.mp3", duration: 10_000 }];
    expect(backupBytes(songs, new Map([["/a.flac", 30_000_000]]))).toBe(30_000_000 + 320_000);
    expect(backupBytes(songs, null)).toBe(60 * 32_000 + 10 * 32_000);
  });
});

describe("a restore that went wrong", () => {
  it("tries again from the same backup, without reading it in again", () => {
    const data = { version: 2, exportedAt: 1, playlists: [], meta: {}, removedSongs: [], cutTracks: [], liked: [] } as BackupData;
    expect(backOf({ kind: "error", message: "x", back: "from", retry: data })).toEqual({ kind: "restorePick", data });
    expect(backOf({ kind: "error", message: "x", back: "from" })).toEqual({ kind: "from" });
  });
});
