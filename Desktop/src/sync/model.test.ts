import { describe, it, expect } from "vitest";
import type { Song, Playlist, SongMeta } from "../types";
import { buildLocal, merge, apply, missingFrom, toKey, songSig, markDeleted, markRestored, deletedBy, PENDING, noteOrphaned, emptyDoc, type LibDoc } from "./model";

// Two phones with the same two songs at different paths, and a third song
// only phone A has.
const FP: Record<string, string> = {
  "/a/one.mp3": "fp1", "/a/two.mp3": "fp2", "/a/three.mp3": "fp3",
  "/b/Music/one.mp3": "fp1", "/b/Music/two.mp3": "fp2",
};
const fpOf = (p: string) => FP[p];
const pathOn = (prefix: string) => (fp: string) => Object.keys(FP).find(p => p.startsWith(prefix) && FP[p] === fp);

const song = (uri: string, extra: Partial<Song> = {}): Song => ({ id: uri, uri, title: uri.split("/").pop()!, artist: "", dateAdded: 1, ...extra });

type Phone = { songs: Song[]; removed: Song[]; meta: Record<string, SongMeta>; playlists: Playlist[]; settings: Record<string, string> };
const phoneA = (): Phone => ({
  songs: [song("/a/one.mp3"), song("/a/two.mp3"), song("/a/three.mp3")],
  removed: [], meta: {}, playlists: [], settings: {},
});
const phoneB = (): Phone => ({
  songs: [song("/b/Music/one.mp3"), song("/b/Music/two.mp3")],
  removed: [], meta: {}, playlists: [], settings: {},
});

/** One full round the way the engine does it: build, merge, apply. */
function round(p: Phone, prefix: string, base: LibDoc | null, remote: LibDoc | null) {
  const local = buildLocal({ ...p, fpOf });
  const merged = merge(base, local, remote);
  const out = apply(merged, { ...p, fpOf, pathOf: pathOn(prefix), coverOf: () => undefined });
  const next: Phone = { songs: out.songs, removed: out.removed, meta: out.meta, playlists: out.playlists, settings: { ...p.settings, ...(out.settings ?? {}) } };
  return { merged, next, out };
}

describe("keys", () => {
  it("names songs and cut tracks by fingerprint", () => {
    expect(toKey("/a/one.mp3", fpOf)).toBe("fp1");
    expect(toKey("/a/one.mp3__cut__1000__5000__77", fpOf)).toBe("fp1__cut__1000__5000__77");
    expect(toKey(PENDING + "fp9", fpOf)).toBe("fp9");
    expect(toKey("/gone.mp3", fpOf)).toBeUndefined();
  });
});

describe("merge", () => {
  it("carries a like from one phone to the other", () => {
    const a = phoneA();
    a.meta["/a/one.mp3"] = { liked: true, customName: "First" };
    const r1 = round(a, "/a/", null, null);
    const b = round(phoneB(), "/b/", null, r1.merged);
    expect(b.next.meta["/b/Music/one.mp3"]).toEqual({ liked: true, customName: "First" });
  });

  it("keeps changes made on both phones, and adds up plays", () => {
    const a = phoneA(); a.meta["/a/one.mp3"] = { playCount: 2 };
    const acc = round(a, "/a/", null, null).merged;
    const base = acc;
    // A renames and plays once more; B likes it and plays three times.
    const a2 = phoneA(); a2.meta["/a/one.mp3"] = { playCount: 3, customName: "Renamed" };
    const afterA = merge(base, buildLocal({ ...a2, fpOf }), acc);
    const b = phoneB(); b.meta["/b/Music/one.mp3"] = { playCount: 2 };
    const bBase = round(b, "/b/", null, acc).merged;
    const b2 = phoneB(); b2.meta["/b/Music/one.mp3"] = { playCount: 5, liked: true };
    const afterB = merge(bBase, buildLocal({ ...b2, fpOf }), afterA);
    expect(afterB.songs.fp1).toEqual({ playCount: 6, customName: "Renamed", liked: true });
  });

  it("puts a song in the bin on every phone, and brings it back", () => {
    const acc = round(phoneA(), "/a/", null, null).merged;
    const bJoin = round(phoneB(), "/b/", null, acc);
    // A bins song two.
    const a = phoneA(); a.removed = [a.songs[1]]; a.songs = [a.songs[0], a.songs[2]];
    const afterA = merge(acc, buildLocal({ ...a, fpOf }), acc);
    expect(afterA.songs.fp2?.bin).toBe(true);
    const b = round(bJoin.next, "/b/", bJoin.merged, afterA);
    expect(b.next.removed.map(s => s.id)).toEqual(["/b/Music/two.mp3"]);
    expect(b.next.songs.map(s => s.id)).toEqual(["/b/Music/one.mp3"]);
    // B restores it.
    const b2: Phone = { ...b.next, songs: [...b.next.songs, ...b.next.removed], removed: [] };
    const afterB = merge(b.merged, buildLocal({ ...b2, fpOf }), b.merged);
    expect(afterB.songs.fp2?.bin).toBeUndefined();
  });

  it("does not let a phone wipe what it does not have", () => {
    const a = phoneA(); a.meta["/a/three.mp3"] = { liked: true };
    const acc = round(a, "/a/", null, null).merged;
    const b = round(phoneB(), "/b/", null, acc);
    const again = merge(b.merged, buildLocal({ ...b.next, fpOf }), acc);
    expect(again.songs.fp3).toEqual({ liked: true });
  });

  it("takes the account's word for a song that just arrived", () => {
    const a = phoneA(); a.meta["/a/three.mp3"] = { customName: "Three" };
    const acc = round(a, "/a/", null, null).merged;
    const b = round(phoneB(), "/b/", null, acc);
    // three.mp3 lands on B with nothing set on it yet. B has no say about it
    // until the next round, or its empty name would win over "Three".
    const b2: Phone = { ...b.next, songs: [...b.next.songs, song("/b/Music/three.mp3")] };
    const local = buildLocal({ ...b2, fpOf: p => p === "/b/Music/three.mp3" ? "fp3" : fpOf(p) });
    expect(merge(b.merged, local, acc, { fresh: new Set(["fp3"]) }).songs.fp3).toEqual({ customName: "Three" });
  });

  it("keeps a playlist's song that is not on this phone yet", () => {
    const a = phoneA();
    a.playlists = [{ id: "p1", name: "Mix", createdAt: 5, songIds: ["/a/three.mp3", "/a/one.mp3"] }];
    const acc = round(a, "/a/", null, null).merged;
    const b = round(phoneB(), "/b/", null, acc);
    expect(b.next.playlists[0].songIds).toEqual([PENDING + "fp3", "/b/Music/one.mp3"]);
    // And B adding a song leaves the pending one where it was.
    const b2 = { ...b.next, playlists: [{ ...b.next.playlists[0], songIds: [...b.next.playlists[0].songIds, "/b/Music/two.mp3"] }] };
    const after = merge(b.merged, buildLocal({ ...b2, fpOf }), acc);
    expect(after.playlists.p1.songs).toEqual(["fp3", "fp1", "fp2"]);
  });

  it("joins playlists edited on both phones", () => {
    const a = phoneA();
    a.playlists = [{ id: "p1", name: "Mix", createdAt: 5, songIds: ["/a/one.mp3"] }];
    const acc = round(a, "/a/", null, null).merged;
    const b = round(phoneB(), "/b/", null, acc);
    const a2 = { ...a, playlists: [{ ...a.playlists[0], songIds: ["/a/one.mp3", "/a/three.mp3"] }] };
    const afterA = merge(acc, buildLocal({ ...a2, fpOf }), acc);
    const b2 = { ...b.next, playlists: [{ ...b.next.playlists[0], name: "Road", songIds: ["/b/Music/two.mp3"] }] };
    const afterB = merge(b.merged, buildLocal({ ...b2, fpOf }), afterA);
    expect(afterB.playlists.p1).toEqual({ name: "Road", createdAt: 5, songs: ["fp2", "fp3"] });
  });

  it("takes the account's settings when a phone joins", () => {
    const a = phoneA(); a.settings = { mptree_lang: "\"nl\"" };
    const acc = round(a, "/a/", null, null).merged;
    const b = phoneB(); b.settings = { mptree_lang: "\"en\"", mptree_ui_size: "\"large\"" };
    const r = round(b, "/b/", null, acc);
    expect(r.out.settings).toEqual({ mptree_lang: "\"nl\"" });
    expect(r.merged.settings).toEqual({ mptree_lang: "\"nl\"", mptree_ui_size: "\"large\"" });
  });

  it("brings a cut track to a phone that has its song", () => {
    const a = phoneA();
    const cut = song("/a/one.mp3__cut__1000__5000__77", { uri: "/a/one.mp3", isCut: true, cutFrom: 1000, cutTo: 5000, title: "Intro" });
    a.songs = [cut, ...a.songs];
    const acc = round(a, "/a/", null, null).merged;
    const b = round(phoneB(), "/b/", null, acc);
    const got = b.next.songs.find(s => s.isCut);
    expect(got).toMatchObject({ id: "/b/Music/one.mp3__cut__1000__5000__77", uri: "/b/Music/one.mp3", cutFrom: 1000, cutTo: 5000, title: "Intro" });
  });

  it("lists what a phone is missing, without the bin", () => {
    const doc = round(phoneA(), "/a/", null, null).merged;
    doc.songs.fp4 = { bin: true };
    expect(missingFrom({ fp1: [1, "one.mp3"] }, [{ fp1: [1, "one.mp3"], fp3: [3, "three.mp3"], fp4: [4, "four.mp3"] }], doc))
      .toEqual({ fp3: [3, "three.mp3"] });
  });

  it("gives a change made on two phones to the one made later", () => {
    const acc = round(phoneA(), "/a/", null, null).merged;
    // A renamed it long ago while offline; B renamed it just now.
    const b = phoneB(); b.meta["/b/Music/one.mp3"] = { customName: "From B" };
    const afterB = merge(acc, buildLocal({ ...b, fpOf }), acc, { stamp: 2000 });
    const a = phoneA(); a.meta["/a/one.mp3"] = { customName: "From A, old" };
    expect(merge(acc, buildLocal({ ...a, fpOf }), afterB, { stamp: 1000 }).songs.fp1?.customName).toBe("From B");
    expect(merge(acc, buildLocal({ ...a, fpOf }), afterB, { stamp: 3000 }).songs.fp1?.customName).toBe("From A, old");
  });

  it("makes one playlist of two with the same name when a phone joins", () => {
    const a = phoneA(); a.playlists = [{ id: "p1", name: "Favourites", createdAt: 1, songIds: ["/a/one.mp3"] }];
    const acc = round(a, "/a/", null, null).merged;
    const b = phoneB(); b.playlists = [{ id: "p9", name: "favourites ", createdAt: 9, songIds: ["/b/Music/two.mp3"] }];
    const r = round(b, "/b/", null, acc);
    expect(Object.keys(r.merged.playlists)).toEqual(["p1"]);
    expect(r.merged.playlists.p1.songs).toEqual(["fp1", "fp2"]);
    expect(r.next.playlists.map(p => p.id)).toEqual(["p1"]);
  });

  it("keeps this phone's look when that is the choice", () => {
    const a = phoneA(); a.settings = { mptree_lang: "\"nl\"" };
    const acc = round(a, "/a/", null, null).merged;
    const b = phoneB(); b.settings = { mptree_lang: "\"en\"" };
    const merged = merge(null, buildLocal({ ...b, fpOf }), acc, { join: { settings: "phone", library: "merge" } });
    expect(merged.settings.mptree_lang).toBe("\"en\"");
  });

  it("can start a phone from the account alone", () => {
    const a = phoneA(); a.playlists = [{ id: "p1", name: "Mix", createdAt: 1, songIds: ["/a/one.mp3"] }];
    const acc = round(a, "/a/", null, null).merged;
    const b = phoneB();
    b.playlists = [{ id: "p2", name: "Gym", createdAt: 2, songIds: ["/b/Music/two.mp3"] }];
    b.meta["/b/Music/two.mp3"] = { liked: true };
    const merged = merge(null, buildLocal({ ...b, fpOf }), acc, { join: { settings: "account", library: "account" } });
    expect(Object.keys(merged.playlists)).toEqual(["p1"]);
    expect(merged.songs.fp2).toBeUndefined();
  });

  it("keeps the account's bin when a phone joins or signs in again", () => {
    const a = phoneA(); a.removed = [a.songs[0]]; a.songs = a.songs.slice(1);
    const acc = round(a, "/a/", null, null).merged;
    expect(acc.songs.fp1?.bin).toBe(true);
    // B still has the song in its list, from before: it does not come back.
    const r = round(phoneB(), "/b/", null, acc);
    expect(r.merged.songs.fp1?.bin).toBe(true);
    expect(r.next.removed.map(s => s.id)).toContain("/b/Music/one.mp3");
  });

  it("keeps a song deleted on another phone deleted when a phone signs in again", () => {
    const acc = round(phoneA(), "/a/", null, null).merged;
    const deleted = { ...acc, songs: { ...acc.songs, fp1: { bin: true, del: { A: 100 } } } };
    const r = round(phoneB(), "/b/", null, deleted);
    expect(r.merged.songs.fp1).toEqual({ bin: true, del: { A: 100 } });
  });

  it("knows a copy by file name and size, or by title and artist when a length is missing", () => {
    const doc = round(phoneA(), "/a/", null, null).merged;
    const mine = { fp1: [100, "Song.mp3", songSig("Song", "X"), undefined] as [number, string, string?, number?] };
    const theirs = {
      fp2: [100, "song.mp3"] as [number, string, string?, number?],
      fp3: [200, "other.mp3", songSig("song", "x"), 180_000] as [number, string, string?, number?],
      fp4: [300, "new.mp3", songSig("New", "X"), 180_000] as [number, string, string?, number?],
    };
    expect(Object.keys(missingFrom(mine, [theirs], doc))).toEqual(["fp4"]);
  });

  it("does not fetch what this phone threw out, or another version of what it has", () => {
    const doc = round(phoneA(), "/a/", null, null).merged;
    const sig = songSig("Blue Hour", "The Halogens");
    const mine = { fp1: [1, "a.mp3", sig, 200_000] as [number, string, string?, number?] };
    const theirs = {
      fp2: [2, "b.mp3", songSig("Blue  hour!", "the halogens"), 201_500] as [number, string, string?, number?],
      fp3: [3, "c.mp3", songSig("Other", "X"), 100_000] as [number, string, string?, number?],
      fp4: [4, "d.mp3"] as [number, string, string?, number?],
    };
    expect(Object.keys(missingFrom(mine, [theirs], doc, { skip: new Set(["fp4"]) }))).toEqual(["fp3"]);
  });
});

describe("deleting for good", () => {
  const joined = () => {
    const acc = round(phoneA(), "/a/", null, null).merged;
    const b = round(phoneB(), "/b/", null, acc);
    return { acc, b };
  };

  it("puts a song deleted on one phone in the bin of the others", () => {
    const { acc, b } = joined();
    // A deletes one.mp3 for good: the file is gone from A.
    const a = phoneA(); a.songs = a.songs.slice(1);
    const local = buildLocal({ ...a, fpOf });
    markDeleted(local, acc, ["fp1"], "A", 100);
    const afterA = merge(acc, local, acc);
    expect(afterA.songs.fp1).toEqual({ bin: true, del: { A: 100 } });
    // B still has it: in its bin.
    const rb = round(b.next, "/b/", b.merged, afterA);
    expect(rb.next.removed.map(s => s.id)).toEqual(["/b/Music/one.mp3"]);
    // A round later A no longer has the file, and nothing changes.
    const again = merge(afterA, buildLocal({ ...a, fpOf }), afterA);
    expect(again.songs.fp1).toEqual({ bin: true, del: { A: 100 } });
    expect([...deletedBy(again, "A")]).toEqual([["fp1", 100]]);
  });

  it("keeps two phones deleting a song at the same time", () => {
    const { acc } = joined();
    const la = buildLocal({ ...phoneA(), fpOf }); markDeleted(la, acc, ["fp1"], "A", 100);
    const afterA = merge(acc, la, acc);
    const lb = buildLocal({ ...phoneB(), fpOf }); markDeleted(lb, acc, ["fp1"], "B", 200);
    expect(merge(acc, lb, afterA).songs.fp1).toEqual({ bin: true, del: { A: 100, B: 200 } });
  });

  it("does not forget a deletion because a phone's own list says nothing about it", () => {
    const { acc, b } = joined();
    const la = buildLocal({ ...phoneA(), fpOf }); markDeleted(la, acc, ["fp2"], "A", 100);
    const afterA = merge(acc, la, acc);
    // B still has two.mp3 and changes something else.
    const b2: Phone = { ...b.next, meta: { "/b/Music/one.mp3": { liked: true } } };
    const afterB = merge(b.merged, buildLocal({ ...b2, fpOf }), afterA);
    expect(afterB.songs.fp2?.del).toEqual({ A: 100 });
  });

  it("brings a song back everywhere when any phone restores it", () => {
    const { acc } = joined();
    const la = buildLocal({ ...phoneA(), fpOf }); markDeleted(la, acc, ["fp1"], "A", 100);
    const afterA = merge(acc, la, acc);
    const lb = buildLocal({ ...phoneB(), fpOf }); markRestored(lb, afterA, ["fp1"]);
    const back = merge(afterA, lb, afterA);
    expect(back.songs.fp1).toBeUndefined();
    // And A fetches it again.
    expect(Object.keys(missingFrom({}, [{ fp1: [1, "one.mp3"] }], back, { me: "A" }))).toEqual(["fp1"]);
  });

  it("does not fetch back what this phone deleted", () => {
    const doc: LibDoc = { v: 1, songs: { fp1: { del: { A: 1 } } }, playlists: {}, cuts: {}, settings: {} };
    expect(Object.keys(missingFrom({}, [{ fp1: [1, "one.mp3"] }], doc, { me: "A" }))).toEqual([]);
    expect(Object.keys(missingFrom({}, [{ fp1: [1, "one.mp3"] }], { ...doc, songs: { fp1: { del: { B: 1 } } } }, { me: "A" }))).toEqual(["fp1"]);
  });
});

describe("Pro in the account after a refund", () => {
  it("keeps the note while the phone that bought Pro is on the account", () => {
    expect(noteOrphaned("A", ["A", "B", "C"])).toBe(false);
  });
  it("drops the note of a phone that left the account (signed out or taken off)", () => {
    expect(noteOrphaned("A", ["B", "C"])).toBe(true);
  });
  it("says nothing when there is no note, or the list could not be read", () => {
    expect(noteOrphaned(undefined, ["B", "C"])).toBe(false);
    expect(noteOrphaned("A", [])).toBe(false);
  });
});

describe("a computer that keeps its settings to itself", () => {
  // Leaving out the settings is all it does (engine.ts); the phones give theirs.
  const pc = () => { const { settings: _, ...rest } = phoneB(); void _; return rest; };
  const pcRound = (p: ReturnType<typeof pc>, base: LibDoc | null, remote: LibDoc | null, stamp?: number) => {
    const merged = merge(base, buildLocal({ ...p, fpOf }), remote, { stamp });
    return { merged, out: apply(merged, { ...p, fpOf, pathOf: pathOn("/b/"), coverOf: () => undefined }) };
  };
  const LOOK = "{\"dark\":\"graphite\"}";

  it("takes none of the phone's settings, on joining and later", () => {
    const a = phoneA(); a.settings = { mptree_look: LOOK, mptree_session: "{\"theme\":\"light\"}" };
    const acc = round(a, "/a/", null, null).merged;
    const first = pcRound(pc(), null, acc);
    expect(first.out.settings).toBeNull();
    const a2 = { ...a, settings: { ...a.settings, mptree_look: "{\"dark\":\"classic\"}" } };
    const acc2 = merge(acc, buildLocal({ ...a2, fpOf }), first.merged);
    expect(pcRound(pc(), first.merged, acc2).out.settings).toBeNull();
  });

  it("hands on what the phones keep there exactly, with the times", () => {
    const a = phoneA(); a.settings = { mptree_look: LOOK, mptree_new_thing: "1" };
    const acc = merge(null, buildLocal({ ...a, fpOf }), null, { stamp: 1000 });
    const { merged } = pcRound(pc(), null, acc, 5000);
    expect(merged.settings).toEqual(acc.settings);
    expect(merged.at?.["set:mptree_look"]).toBe(1000);
    // So the phone finds nothing changed in its next round.
    expect(round(a, "/a/", acc, merged).out.settings).toBeNull();
  });

  it("does not wipe what this computer put there before the update, nor bring it back over the phone's", () => {
    // The base is from the version that still shared: it holds the settings.
    const acc: LibDoc = { ...emptyDoc(), settings: { mptree_look: LOOK }, at: { "set:mptree_look": 2000 } };
    const first = pcRound(pc(), acc, acc, 9000);
    expect(first.merged.settings).toEqual({ mptree_look: LOOK });
    const newer: LibDoc = { ...acc, settings: { mptree_look: "{\"dark\":\"classic\"}" }, at: { "set:mptree_look": 3000 } };
    expect(pcRound(pc(), acc, newer, 9000).merged.settings).toEqual(newer.settings);
    // The library gone from Drive: nothing old is put back for the phones.
    expect(pcRound(pc(), acc, null, 9000).merged.settings).toEqual({});
  });

  it("starts an account without settings, and the phone that joins keeps its own", () => {
    const acc = pcRound(pc(), null, null).merged;
    expect(acc.settings).toEqual({});
    const a = phoneA(); a.settings = { mptree_look: LOOK };
    const r = round(a, "/a/", null, acc);
    expect(r.out.settings).toBeNull();
    expect(r.merged.settings).toEqual({ mptree_look: LOOK });
  });

  it("still shares likes, names, playlists and the bin, both ways", () => {
    const a = phoneA(); a.settings = { mptree_look: LOOK };
    a.meta["/a/one.mp3"] = { liked: true, customName: "First" };
    a.playlists = [{ id: "p1", name: "Run", createdAt: 1, songIds: ["/a/one.mp3", "/a/two.mp3"] }];
    const acc = round(a, "/a/", null, null).merged;
    const r = pcRound(pc(), null, acc);
    expect(r.out.meta["/b/Music/one.mp3"]).toEqual({ liked: true, customName: "First" });
    expect(r.out.playlists[0].songIds).toEqual(["/b/Music/one.mp3", "/b/Music/two.mp3"]);
    // And back: a name typed here, and a song put in the bin.
    const next = { ...pc(), songs: r.out.songs.slice(0, 1), removed: r.out.songs.slice(1), playlists: r.out.playlists,
      meta: { "/b/Music/one.mp3": { liked: true, customName: "Typed here" } } };
    const back = round(a, "/a/", acc, pcRound(next, r.merged, r.merged).merged);
    expect(back.out.meta["/a/one.mp3"].customName).toBe("Typed here");
    expect(back.out.removed.map(x => x.id)).toEqual(["/a/two.mp3"]);
    expect(back.out.settings).toBeNull();
  });
});
