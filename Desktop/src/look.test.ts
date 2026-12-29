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

  it("lays the marble record on once, and leaves a record that was picked", async () => {
    const old = await load({ ...base });
    expect(old.vinylDark).toBe("marble");
    expect(old.vinylLight).toBe("classic");
    const picked = await load({ ...base, vinylDark: "smoke" });
    expect(picked.vinylDark).toBe("smoke");
    store.set("mptree_look", JSON.stringify({ ...base, env: "custom" }));
    vi.resetModules();
    // The second time, black is what someone went back to.
    expect((await (await import("./look")).loadLook()).vinylDark).toBe("classic");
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

describe("several stickers at once", () => {
  const mine = { id: "s1", name: "Mine", env: "custom", items: [{ k: "daisy", on: "page", x: 0.5, y: 0.5, w: 0.1, r: 0 }] };

  it("reads a look from before with one ready-made way as that one", async () => {
    const l = await load({ ...base, env: "custom", flowers: "vine" });
    const m = await import("./look");
    expect(m.wornFlowers(l)).toEqual(["vine"]);
    expect(l.moreFlowers).toEqual([]);
    expect(l.custom.flowers).toBe("vine");
    expect(l.stickers).toBeNull();
  });

  it("reads a look from before with only their own stickers as those", async () => {
    const l = await load({ ...base, env: "custom", stickers: "s1", stickerSetups: [mine] });
    const m = await import("./look");
    expect(l.stickers).toBe("s1");
    expect(m.wornFlowers(l)).toEqual([]);
    expect(m.isFreeLook(l)).toBe(false);
  });

  it("keeps ready-made ones and their own on together, after a restart too", async () => {
    await load({ ...base, env: "custom", stickerSetups: [mine] });
    const m = await import("./look");
    m.saveLook({ ...m.flowersOf(["sprig", "meadow", "garland", "sprig"]), stickers: "s1" });
    vi.resetModules();
    const again = await import("./look");
    const l = await again.loadLook();
    expect(l.flowers).toBe("sprig"); // what a build from before shows
    expect(again.wornFlowers(l)).toEqual(["sprig", "meadow", "garland"]);
    expect(again.customOf(l, "dark").moreFlowers).toEqual(["meadow", "garland"]);
    expect(l.stickers).toBe("s1");
  });

  it("leaves out what it does not know, and is empty when the first one is off", async () => {
    const l = await load({ ...base, env: "custom", flowers: "sprig", moreFlowers: ["meadow", "gone", 3, "sprig"] });
    expect(l.moreFlowers).toEqual(["meadow"]);
    const off = await load({ ...base, env: "custom", flowers: "none", moreFlowers: ["meadow"] });
    expect(off.moreFlowers).toEqual([]);
  });

  it("takes them all off when Pro is lost, and keeps the saved setup", async () => {
    await load({ ...base, env: "custom", flowers: "sprig", moreFlowers: ["meadow"], stickers: "s1", stickerSetups: [mine] });
    const m = await import("./look");
    m.resetLook();
    expect(m.wornFlowers(m.getLook())).toEqual([]);
    expect(m.isFreeLook(m.getLook())).toBe(true);
    expect(m.getLook().stickerSetups).toHaveLength(1);
  });

  it("reads Aviela's one way from before as the one worn", async () => {
    const l = await load({ ...base, env: "aviela", aviela: { record: "lily", flowers: "garland", card: "light:classic", stickers: null } });
    expect(l.aviela.worn).toEqual(["garland"]);
    expect(l.aviela.own).toBe(false);
  });

  it("reads Aviela's own setup from before as that alone", async () => {
    const l = await load({ ...base, env: "aviela", stickers: "s1", stickerSetups: [{ ...mine, env: "aviela" }], aviela: { record: "lily", flowers: "custom", card: "light:classic", stickers: "s1" } });
    expect(l.aviela.worn).toEqual([]);
    expect(l.aviela.own).toBe(true);
    expect(l.aviela.flowers).toBe("custom");
  });

  it("keeps several on Aviela's page, the first in flowers for builds from before", async () => {
    const l = await load({ ...base, env: "aviela", aviela: { record: "lily", flowers: "sprig", card: "light:classic", stickers: "s1", worn: ["meadow", "vine"], own: true } });
    expect(l.aviela).toMatchObject({ flowers: "meadow", worn: ["meadow", "vine"], own: true });
  });
});
