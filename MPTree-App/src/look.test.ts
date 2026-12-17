import { describe, it, expect, vi, beforeEach } from "vitest";

// Preferences as a plain map, so loadLook reads what each test puts there.
const store = new Map<string, string>();
vi.mock("@capacitor/preferences", () => ({
  Preferences: {
    get: async ({ key }: { key: string }) => ({ value: store.get(key) ?? null }),
    set: async ({ key, value }: { key: string; value: string }) => { store.set(key, value); },
    remove: async ({ key }: { key: string }) => { store.delete(key); },
  },
}));

const base = { vinylDark: "classic", vinylLight: "classic", dark: "classic", light: "classic", cardDark: "default", cardLight: "default", icon: "classic", photoDisc: true, flowers: "none" };

async function load(stored: object) {
  store.clear();
  store.set("mptree_cover_disc", "1");
  store.set("mptree_look", JSON.stringify(stored));
  vi.resetModules();
  const m = await import("./look");
  return m.loadLook();
}

describe("the three worlds", () => {
  beforeEach(() => { store.clear(); });

  it("reads a look from before test build 128 as Aviela when it was pink with flowers", async () => {
    const l = await load({ ...base, light: "pink", flowers: "sprig", vinylLight: "lily" });
    expect(l.env).toBe("aviela");
  });

  it("reads a Lantern record without flowers as Lantern", async () => {
    const l = await load({ ...base, vinylDark: "lantern", vinylLight: "lantern" });
    expect(l.env).toBe("lantern");
  });

  it("reads anything else as Custom, and keeps what it was as Custom's own", async () => {
    const l = await load({ ...base, dark: "graphite", cardDark: "light:paper", vinylDark: "marble" });
    expect(l.env).toBe("custom");
    expect(l.custom.dark).toBe("graphite");
    expect(l.custom.vinylDark).toBe("marble");
  });

  it("keeps the world saved since, even when it looks like another one", async () => {
    // A Lantern record picked in Custom stays Custom.
    const l = await load({ ...base, env: "custom", vinylDark: "lantern", vinylLight: "lantern" });
    expect(l.env).toBe("custom");
  });

  it("brings a turntable back as the record, which is all there is now", async () => {
    const l = await load({ ...base, playerStyle: "turntable", custom: { playerStyle: "turntable" } });
    expect(l.playerStyle).toBe("record");
    expect(l.custom.playerStyle).toBe("record");
  });

  it("drops a ready-made sticker setup that is gone", async () => {
    const l = await load({ ...base, stickers: "made:meadow" });
    expect(l.stickers).toBeNull();
  });
});

describe("ready-made ways worn together", () => {
  beforeEach(() => { store.clear(); });

  it("keeps several on at once, the first in flowers for builds from before", async () => {
    const l = await load({ ...base, env: "custom", flowers: "sprig", moreFlowers: ["meadow", "garland", "sprig", "gone"] });
    expect(l.flowers).toBe("sprig");
    expect(l.moreFlowers).toEqual(["meadow", "garland"]);
    expect(l.custom.moreFlowers).toEqual(["meadow", "garland"]);
    const m = await import("./look");
    expect(m.wornFlowers(l)).toEqual(["sprig", "meadow", "garland"]);
    expect(m.isFreeLook(l)).toBe(false);
  });

  it("takes everything off when a build from before took the first one off", async () => {
    const l = await load({ ...base, env: "custom", flowers: "none", moreFlowers: ["meadow"] });
    expect(l.moreFlowers).toEqual([]);
  });

  it("reads a look from before with one, as that one", async () => {
    const l = await load({ ...base, env: "custom", flowers: "vine" });
    expect(l.moreFlowers).toEqual([]);
    const m = await import("./look");
    expect(m.wornFlowers(l)).toEqual(["vine"]);
    expect(m.flowersOf(["vine", "mark", "vine"])).toEqual({ flowers: "vine", moreFlowers: ["mark"] });
  });

  it("does not put the hat on the mark when the flower sits there", async () => {
    const l = await load({ ...base, env: "custom", hat: true, flowers: "sprig", moreFlowers: ["mark"] });
    const m = await import("./look");
    expect(m.hatOnMark(l)).toBe(false);
  });
});

describe("Aviela's flowers stack (16 Dec)", () => {
  it("reads one way from before as the one worn", async () => {
    const l = await load({ ...base, env: "aviela", aviela: { record: "lily", flowers: "garland", card: "light:classic", stickers: null } });
    expect(l.aviela.worn).toEqual(["garland"]);
    expect(l.aviela.own).toBe(false);
  });
  it("keeps several ways and writes the first for older builds", async () => {
    const l = await load({ ...base, env: "aviela", aviela: { record: "lily", flowers: "sprig", card: "light:classic", stickers: null, worn: ["meadow", "vine"], own: false } });
    expect(l.aviela.worn).toEqual(["meadow", "vine"]);
    expect(l.aviela.flowers).toBe("meadow");
  });
});

