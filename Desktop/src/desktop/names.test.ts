import { describe, expect, it } from "vitest";
import type { Song } from "../types";
import { readNames } from "./names";

const song = (title: string, artist = "<unknown>"): Song => ({ id: title, uri: title, title, artist, dateAdded: 0 });
/** The songs as they are shown: "song / artist". */
const read = (...titles: (string | [string, string])[]) => readNames(titles.map(t => (typeof t === "string" ? song(t) : song(...t))))
  .map(s => `${s.shown?.title ?? s.title} / ${s.shown?.artist ?? (s.artist === "<unknown>" ? "" : s.artist)}`);

describe("names read from the file's name", () => {
  it("takes the artist from in front of the dash", () => {
    expect(read("Nine Lanterns - Low Tide")).toEqual(["Low Tide / Nine Lanterns"]);
    expect(read("The Halogens -- Paper Boats")).toEqual(["Paper Boats / The Halogens"]);
    expect(read("Marrow_ Static Bloom")).toEqual(["Static Bloom / Marrow"]);
    expect(read("07. Marrow - Static Bloom")).toEqual(["Static Bloom / Marrow"]);
    expect(read("Marrow (Night Trains) - Static Bloom")).toEqual(["Static Bloom / Marrow (Night Trains)"]);
  });

  it("leaves out what is about the video or the file", () => {
    expect(read("Marrow - Static Bloom (Official Music Video) [4K UPGRADE] (320)")).toEqual(["Static Bloom / Marrow"]);
    expect(read("Marrow - Static Bloom [Official HD Remastered Video]", "Marrow - Iron Lullaby - HQ Audio", "Marrow - 'Kite' Official MV"))
      .toEqual(["Static Bloom / Marrow", "Iron Lullaby / Marrow", "Kite / Marrow"]);
    expect(read("Marrow - Static Bloom [a1B2c3D4e5F]", "Marrow - Static Bloom (1)", "Marrow - _Iron Lullaby_ (Lyrics)"))
      .toEqual(["Static Bloom / Marrow", "Static Bloom / Marrow", "Iron Lullaby / Marrow"]);
  });

  it("keeps what is about the song", () => {
    for (const t of ["Static Bloom (Remastered 2019)", "Static Bloom (Live in Utrecht)", "Static Bloom (slowed + reverb)", "Music", "Lyrics", "Official Video", "Semi-Charmed Tide", "2+2"])
      expect(read(t)).toEqual([`${t} / `]);
    expect(read("Marrow - Static Bloom (Remastered)", "Marrow - Kite [Night Trains - Suite] Part 2"))
      .toEqual(["Static Bloom (Remastered) / Marrow", "Kite [Night Trains - Suite] Part 2 / Marrow"]);
  });

  it("sees that a name is the other way round from the rest of the songs", () => {
    expect(read("Marrow - Static Bloom", "Marrow - Kite", "Iron Lullaby - Marrow (Night Trains)", "Low Tide - Marrow & The Halogens"))
      .toEqual(["Static Bloom / Marrow", "Kite / Marrow", "Iron Lullaby (Night Trains) / Marrow", "Low Tide / Marrow & The Halogens"]);
    expect(read("Kite - Glass Orchard", "Low Tide - Glass Orchard", "Lantern - Glass Orchard"))
      .toEqual(["Kite / Glass Orchard", "Low Tide / Glass Orchard", "Lantern / Glass Orchard"]);
    // One song by several artists is not an artist.
    expect(read("Marrow - Home", "Marrow - Kite", "Ada Vane - Home", "Kite Season - Home"))
      .toEqual(["Home / Marrow", "Kite / Marrow", "Home / Ada Vane", "Home / Kite Season"]);
    expect(read("HOME - Tides", "Ada Vane - Home")).toEqual(["Tides / HOME", "Home / Ada Vane"]);
  });

  it("finds a dash that got lost by an artist it knows", () => {
    expect(read("Marrow - Kite", "Static Bloom (Official Video)  Marrow", "Marrow- Iron Lullaby", "Low Tide  something else"))
      .toEqual(["Kite / Marrow", "Static Bloom / Marrow", "Iron Lullaby / Marrow", "Low Tide something else / "]);
  });

  it("writes an artist in one way", () => {
    expect(read("Nine Lanterns - Low Tide", "Nine Lanterns - Kite", "NINE LANTERNS - Home").map(s => s.split(" / ")[1])).toEqual(Array(3).fill("Nine Lanterns"));
  });

  it("leaves a song with tags as it is, but for the artist in its name", () => {
    expect(read(["Low Tide", "Nine Lanterns"], ["Nine Lanterns - Kite (Official Audio)", "Nine Lanterns"], ["Part 1 - Home", "Nine Lanterns"]))
      .toEqual(["Low Tide / Nine Lanterns", "Kite / Nine Lanterns", "Part 1 - Home / Nine Lanterns"]);
    const tagged = song("Low Tide", "Nine Lanterns");
    expect(readNames([tagged])[0]).toBe(tagged);
  });

  it("never touches what the file says, and is quick", () => {
    const many = Array.from({ length: 12000 }, (_, i) => song(`Artist ${i % 900} - Song number ${i} (Official Video) (320)`));
    const t = performance.now(), out = readNames(many);
    expect(performance.now() - t).toBeLessThan(1500);
    expect(out[42]).toMatchObject({ title: many[42].title, artist: "<unknown>", shown: { title: "Song number 42", artist: "Artist 42" } });
  });
});
