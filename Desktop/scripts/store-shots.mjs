/**
 * The screenshots for the Microsoft Store listing: the wide window, one view or
 * look per picture, with an invented library (shot-props/tauri-stub.js).
 *
 *   npm run dev -- --port 5180     (in Desktop/, in another terminal)
 *   node Desktop/scripts/store-shots.mjs [name]
 *
 * Writes Desktop/store/screenshots/1-songs.png and so on, at 2160 by 1215 (the
 * Store wants at least 1366 by 768). With a name, only the pictures whose file
 * name has it. Every picture is a fresh Chrome with its own storage.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { launchChrome, sleep } from "../../Branding/tiktok/lib.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "..", "store", "screenshots");
const URL = process.env.MPTREE_UI || "http://localhost:5180/";
const W = 1440, H = 810;
const only = process.argv[2] ?? "";
const STUB = readFileSync(join(HERE, "shot-props", "tauri-stub.js"), "utf8");

// The library, by the ids the stand-in gives its songs.
const ARTISTS = ["Kite Season", "The Halogens", "Moss & Copper", "Night Ferry", "Glass Orchard", "Low Tide Club"];
const TITLES = ["Midnight Drive", "Amber Light", "Iron Lullaby", "Distant Engine", "Paper Weather", "Six Hours North",
  "Lantern", "Winter Arcade", "Paper Boats", "Dust and Wire", "Blue Hour", "Slow Signal", "Cold Open", "Tinder",
  "Halcyon", "The Quiet Part", "Second Sun", "Harbour Lights", "Velvet Static", "Northbound", "Glasshouse", "Ember"];
const IDS = TITLES.map((t, i) => `C:\\Users\\Test\\Music\\${ARTISTS[i % ARTISTS.length]} - ${t}.mp3`);
const cover = n => "data:image/jpeg;base64," + readFileSync(join(HERE, "shot-props", `demo-cover-${n}.jpg`)).toString("base64");

// Words written for these pictures.
const LINES = ["We folded the evening paper", "into boats the size of a hand", "and gave them to the canal",
  "the way you give away a plan", "One leaned over, one went under,", "one is still going, I think,",
  "past the lock and the last lantern,", "carrying Tuesday, in ink", "Nobody waved from the towpath",
  "nobody asked where they went"];
const LYRICS = LINES.map((l, i) => `[00:${String(1 + i * 5).padStart(2, "0")}.00]${l}`).join("\n");

const META = Object.fromEntries(IDS.map((id, i) => [id, {
  liked: i % 4 === 1,
  ...(i < 14 ? { playCount: 40 - i, lastPlayedAt: Date.UTC(2026, 11, 20, 19, 40) - i * 3600000 } : {}),
  ...(TITLES[i] === "Paper Boats" ? { customLyrics: LYRICS } : {}),
}]));
const LISTS = [["Late train home", 14, 3, 0], ["Rain on the skylight", 11, 9], ["Kitchen, loud", 18, 14, 1], ["Ferry songs", 12, 20, 2], ["Nothing with words", 9, 5]]
  .map(([name, n, from, c], i) => ({
    id: String(1000 + i), name, createdAt: Date.UTC(2026, 6 + i, 12),
    songIds: Array.from({ length: n }, (_, k) => IDS[(from + k) % IDS.length]),
    ...(c === undefined ? {} : { coverPhoto: cover(c) }),
  }));

const custom = { dark: "classic", light: "classic", mode: "dark", cardDark: "default", cardLight: "default", vinylDark: "marble", vinylLight: "marble", icon: "classic", playerStyle: "record", timeline: "line", flowers: "none", stickers: null };
const LOOK = { vinylDark: "marble", vinylLight: "marble", dark: "classic", light: "classic", cardDark: "default", cardLight: "default", icon: "classic", photoDisc: false, flowers: "none", playerStyle: "record", timeline: "line", stickers: null, stickerSetups: [], env: "custom", custom,
  // Lantern has no picture: the man in it is made from Caelan's own photo.
  aviela: { record: "lily", flowers: "sprig", card: "light:classic", stickers: null }, lantern: { record: "lantern", card: "dark:lantern", colour: "dark:classic" } };
const AVIELA = { vinylDark: "lily", vinylLight: "lily", light: "pink", env: "aviela", flowers: "sprig", moreFlowers: ["garland"] };

const later = async (a, n) => { for (let i = 0; i < n; i++) await a.key("ArrowRight", 39); };
const SHOTS = [
  { file: "1-songs", theme: "dark", go: async a => { await a.play("Paper Boats"); await later(a, 8); } },
  { file: "2-lyrics", theme: "dark", go: async a => { await a.play("Paper Boats"); await a.press("[data-big] h1"); await sleep(1500); await a.press(".sread"); await sleep(600); await later(a, 4); await sleep(1500); } },
  { file: "3-playlists", theme: "dark", raw: { mptree_desktop_crate: "pl:1002" }, go: a => a.press("nav [data-tour=playlists]") },
  { file: "4-white", theme: "light", go: async a => { await a.play("Blue Hour"); await later(a, 8); } },
  { file: "5-aviela", theme: "light", look: AVIELA, go: async a => { await a.play("Halcyon"); await later(a, 8); } },
];

async function take(s) {
  const { cdp, close } = await launchChrome({ gpu: true });
  try {
    const ev = async expression => {
      const r = await cdp.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    const mouse = (type, x, y, o = {}) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "none", ...o });
    const press = async (target, count = 1) => {
      const p = Array.isArray(target) ? target : await ev(`(()=>{const r=document.querySelector(${JSON.stringify(target)})?.getBoundingClientRect();return r?[r.left+r.width/2,r.top+r.height/2]:null})()`);
      if (!p) throw new Error("not found: " + target);
      await mouse("mouseMoved", ...p);
      for (let i = 1; i <= count; i++) { await mouse("mousePressed", ...p, { button: "left", clickCount: i }); await mouse("mouseReleased", ...p, { button: "left", clickCount: i }); }
    };
    const store = {
      mptree_onboarded_v2: "1", mptree_update_notices: "0", mptree_marble_first: "1",
      mptree_pro: JSON.stringify({ owned: true, via: "play", since: 1 }),
      mptree_look: JSON.stringify({ ...LOOK, ...s.look }),
      mptree_session: JSON.stringify({ filter: "newest", theme: s.theme }),
      mptree_meta: JSON.stringify(META), mptree_playlists: JSON.stringify(LISTS),
    };
    await cdp.send("Page.enable"); await cdp.send("Runtime.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1.5, mobile: false });
    await cdp.send("Page.addScriptToEvaluateOnNewDocument", { source: STUB + ";" +
      Object.entries(store).map(([k, v]) => `localStorage.setItem(${JSON.stringify("CapacitorStorage." + k)},${JSON.stringify(v)});`).join("") +
      Object.entries(s.raw ?? {}).map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)},${JSON.stringify(v)});`).join("") });
    await cdp.send("Page.navigate", { url: URL });
    for (let i = 0; ; i++) {
      if (await ev(`document.querySelectorAll("[data-song-row]").length`).catch(() => 0)) break;
      if (i > 80) throw new Error("The songs never showed. Is the dev server running on " + URL + "?");
      await sleep(250);
    }
    await sleep(2500);
    const key = async (k, code) => { const o = { key: k, code: k, windowsVirtualKeyCode: code }; await cdp.send("Input.dispatchKeyEvent", { type: "rawKeyDown", ...o, ...(k === "Enter" ? { type: "keyDown", text: "\r" } : {}) }); await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", ...o }); await sleep(90); };
    const on = () => ev(`document.querySelector("[data-big] h1")?.textContent ?? ""`);
    const play = async title => {
      for (let i = 0; i <= TITLES.indexOf(title); i++) await key("ArrowDown", 40);
      await sleep(500); await key("Enter", 13);
      for (let i = 0; i < 20 && !(await on()).includes(title); i++) await sleep(250);
      await sleep(1000);
      if (!(await on()).includes(title)) throw new Error(title + " is not the song on, but " + await on());
    };
    await s.go?.({ play, press, key, ev });
    // The pointer where nothing lights up under it.
    await mouse("mouseMoved", W - 4, 70);
    await sleep(2500);
    const shot = await cdp.send("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(OUT, s.file + ".png"), Buffer.from(shot.data, "base64"));
    console.log("wrote", s.file);
  } finally { await close(); }
}

mkdirSync(OUT, { recursive: true });
for (const s of SHOTS) if (s.file.includes(only)) await take(s);
process.exit(0);
