import { describe, it, expect } from "vitest";
import { folderOf, folderName, groupFolders, groupAlbums, withoutHidden, parseHidden, orderGroups, parseKeys } from "./library";
import type { Song } from "./types";

const song = (id: string, uri: string, extra: Partial<Song> = {}): Song =>
  ({ id, title: id, artist: "", uri, dateAdded: Number(id.replace(/\D/g, "")) || 0, ...extra });

describe("library", () => {
  it("finds a song's folder and its name", () => {
    expect(folderOf("/storage/emulated/0/Download/a.mp3")).toBe("/storage/emulated/0/Download");
    expect(folderOf("file:///storage/emulated/0/Music/x.mp3")).toBe("/storage/emulated/0/Music");
    expect(folderName("/storage/emulated/0/Download")).toBe("Download");
  });

  it("groups folders, most songs first, newest song first inside", () => {
    const g = groupFolders([
      song("s1", "/s/Music/a.mp3"), song("s2", "/s/Download/b.mp3"),
      song("s3", "/s/Download/c.mp3"), song("s4", "/s/Alpha/d.mp3"),
    ]);
    expect(g.map(x => x.name)).toEqual(["Download", "Alpha", "Music"]);
    expect(g[0].songs.map(s => s.id)).toEqual(["s3", "s2"]);
  });

  it("groups albums A to Z, in track order, songs without one last", () => {
    const g = groupAlbums([
      song("s1", "/a", { album: "Zed", track: 2 }), song("s2", "/b", { album: "Zed", track: 1 }),
      song("s3", "/c", { album: "" }), song("s4", "/d", { album: "Abba" }),
    ], "Unknown album");
    expect(g.map(x => x.name)).toEqual(["Abba", "Zed", "Unknown album"]);
    expect(g[1].songs.map(s => s.id)).toEqual(["s2", "s1"]);
  });

  it("leaves out hidden folders, and reads what was kept", () => {
    const all = [song("s1", "/s/Music/a.mp3"), song("s2", "/s/Hide/b.mp3")];
    expect(withoutHidden(all, new Set(["/s/Hide"])).map(s => s.id)).toEqual(["s1"]);
    expect(withoutHidden(all, new Set())).toBe(all);
    expect(parseHidden('["/s/Hide", 3]')).toEqual(["/s/Hide"]);
    expect(parseHidden("not json")).toEqual([]);
  });
});

describe("orderGroups", () => {
  const g = (key: string) => ({ key, name: key, songs: [] });
  it("puts moved albums first and new ones after", () => {
    const out = orderGroups([g("a"), g("b"), g("c"), g("d")], ["c", "a", "gone"]);
    expect(out.map(x => x.key)).toEqual(["c", "a", "b", "d"]);
  });
  it("leaves the order alone with nothing moved", () => {
    expect(orderGroups([g("b"), g("a")], []).map(x => x.key)).toEqual(["b", "a"]);
  });
  it("reads bad JSON as empty", () => {
    expect(parseKeys("{")).toEqual([]);
    expect(parseKeys('["x",1]')).toEqual(["x"]);
  });
});
