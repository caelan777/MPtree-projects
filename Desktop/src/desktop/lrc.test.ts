import { describe, it, expect } from "vitest";
import { timedLines, plainWords, lineAt, withRests } from "./lrc";

const LRC = `[ar:The Halogens]
[ti:Paper Boats]
[offset:0]
[00:12.50]We folded the evening paper
[00:16.00]into boats the size of a hand
[00:20]
[01:02.250][00:24.1]and gave them to the canal`;

describe("the words of a song", () => {
  it("reads the moments of an .lrc, in the order they are sung", () => {
    const l = timedLines(LRC)!;
    expect(l.map(x => x.at)).toEqual([12500, 16000, 20000, 24100, 62250]);
    expect(l[3].text).toBe("and gave them to the canal");
    expect(l[4].text).toBe("and gave them to the canal");
  });
  it("moves everything by the file's own offset", () => {
    expect(timedLines("[offset:+500]\n[00:10.00]one\n[00:20.00]two")!.map(l => l.at)).toEqual([9500, 19500]);
  });
  it("leaves out the moments inside a line", () => {
    expect(timedLines("[00:10.00]<00:10.00>one <00:11.00>two\n[00:12.00]three")![0].text).toBe("one two");
  });
  it("says when there are none", () => {
    expect(timedLines("Just words\nand more words")).toBeNull();
    expect(timedLines("[00:01.00]only one line")).toBeNull();
    expect(timedLines("")).toBeNull();
  });
  it("gives plain words without moments or notes", () => {
    expect(plainWords(LRC)).toBe("We folded the evening paper\ninto boats the size of a hand\n\nand gave them to the canal");
    expect(plainWords("  Verse [x2]\nline  ")).toBe("Verse [x2]\nline");
  });
  it("shows where only the music goes on", () => {
    const l = withRests(timedLines("[00:10.00]one\n[00:12.00]\n[00:30.00]two\n[00:32.00]\n[00:33.00]three\n[00:35.00]")!);
    expect(l.map(x => [x.at, x.text, !!x.rest])).toEqual([
      [0, "", true], [10000, "one", false], [12000, "", true], [30000, "two", false], [32000, "", false], [33000, "three", false], [35000, "", false],
    ]);
    // Sung from the start: nothing before it.
    expect(withRests(timedLines("[00:01.00]one\n[00:02.00]two")!)).toHaveLength(2);
    // An empty line at the start is that rest already.
    expect(withRests(timedLines("[00:00.00]\n[00:09.00]one\n[00:12.00]two")!).map(x => !!x.rest)).toEqual([true, false, false]);
  });
  it("finds the line that is sung", () => {
    const l = timedLines(LRC)!;
    expect(lineAt(l, 0)).toBe(-1);
    expect(lineAt(l, 12500)).toBe(0);
    expect(lineAt(l, 19999)).toBe(1);
    expect(lineAt(l, 999999)).toBe(4);
  });
});
