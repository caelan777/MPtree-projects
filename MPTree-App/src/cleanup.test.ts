import { describe, it, expect } from "vitest";
import { findSuspects } from "./cleanup";
import type { Song } from "./types";

const song = (id: string, uri: string, duration?: number, extra: Partial<Song> = {}): Song =>
  ({ id, title: id, artist: "", uri, dateAdded: 0, duration, ...extra });

describe("findSuspects", () => {
  it("finds voice notes, recordings and short clips, and leaves songs alone", () => {
    const found = findSuspects([
      song("song", "/storage/emulated/0/Music/Artist/Song.mp3", 215_000),
      song("short", "/storage/emulated/0/Music/intro.mp3", 42_000),
      song("ptt", "/storage/emulated/0/Android/media/com.whatsapp/WhatsApp/Media/WhatsApp Voice Notes/202609/PTT-20260901-WA0003.opus", 190_000),
      song("rec", "/storage/emulated/0/Recordings/Voice Recorder/Meeting.m4a", 600_000),
      song("tg", "/storage/emulated/0/Telegram/Telegram Audio/clip.ogg", 120_000),
    ]);
    expect(found.map(f => [f.song.id, f.why])).toEqual([
      ["tg", "messenger"], ["ptt", "messenger"], ["rec", "recording"], ["short", "short"],
    ]);
  });

  it("never offers a cut track or a song with no known length", () => {
    const found = findSuspects([
      song("cut", "/storage/emulated/0/Music/MPTree/chorus.mp3", 20_000, { isCut: true }),
      song("unknown", "/storage/emulated/0/Music/x.mp3", undefined),
      song("zero", "/storage/emulated/0/Music/y.mp3", 0),
    ]);
    expect(found).toEqual([]);
  });
});

import { findTwins, plainName } from "./cleanup";

describe("findTwins", () => {
  const s = (id: string, title: string, artist: string, duration: number, uri = `/storage/emulated/0/Music/${id}.mp3`, dateAdded = 0): Song =>
    ({ id: uri, title, artist, uri, duration, dateAdded });

  it("compares names without case, brackets, feat. and file endings", () => {
    expect(plainName("Blinding Lights (Official Video)")).toBe(plainName("blinding lights"));
    expect(plainName("Song feat. Someone")).toBe(plainName("SONG"));
    expect(plainName("Song.mp3")).toBe("song");
  });

  it("finds one song twice and keeps the one with the edits", () => {
    const a = s("a", "Song", "Artist", 200_000);
    const b = s("b", "Song", "Artist", 201_000, "/storage/emulated/0/Music/MPTree/MPTree_Backup_1/b.mp3");
    const { twins, sameName } = findTwins([a, b], { [b.id]: { customName: "My song" } });
    expect(twins).toHaveLength(1);
    expect(twins[0].keep.id).toBe(b.id);
    expect(twins[0].copies.map(x => x.id)).toEqual([a.id]);
    expect(sameName).toEqual([]);
  });

  it("with no edits anywhere, keeps the one outside a restore folder", () => {
    const a = s("a", "Song", "", 200_000, "/storage/emulated/0/Music/MPTree/MPTree_Backup_1/a.mp3");
    const b = s("b", "Song", "Artist", 200_500);
    expect(findTwins([a, b], {}).twins[0].keep.id).toBe(b.id);
  });

  it("calls songs with one name but another length only the same name", () => {
    const a = s("a", "Intro", "X", 60_000);
    const b = s("b", "Intro", "Y", 180_000);
    const { twins, sameName } = findTwins([a, b], {});
    expect(twins).toEqual([]);
    expect(sameName).toHaveLength(1);
    expect(sameName[0].songs.map(x => x.id)).toEqual([a.id, b.id]);
  });

  it("leaves cut tracks and what is skipped alone", () => {
    const a = s("a", "Song", "A", 200_000);
    const b = { ...s("b", "Song", "A", 200_000), isCut: true };
    const c = s("c", "Song", "A", 200_000);
    expect(findTwins([a, b, c], {}, new Set([c.id])).twins).toEqual([]);
  });
});
