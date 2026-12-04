// Makes the pictures of the records that are drawn in code (Aviela, Lantern,
// Christmas, marble; src/drawnRecords.ts says why the app shows pictures):
// public/records/<key>.webp for the player and <key>-s.webp for the choices,
// and src/recordPrints.ts with a fingerprint of each drawing, which
// src/drawnRecords.test.ts holds the drawings to.
//
//   node scripts/records.mjs          (in MPTree-App)
//
// The drawings are the app's own code, run as the app runs them: a Vite dev
// server serves src/drawnRecords.ts to a headless Chrome, which draws each one
// at the picture's size and encodes it.
import { createServer } from "vite";
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync, readdirSync, rmSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const APP = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(APP, "public", "records");
const QUALITY = 0.9;
const sleep = ms => new Promise(r => setTimeout(r, ms));

/** A headless Chrome and a small DevTools client for it. */
async function launchChrome() {
  const exe = [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome", "/usr/bin/chromium",
  ].find(p => existsSync(p));
  if (!exe) throw new Error("No Chrome found: add its path in scripts/records.mjs.");
  const port = 9300 + (process.pid % 400);
  const profile = join(APP, "node_modules", ".cache", `records-chrome-${process.pid}`);
  mkdirSync(profile, { recursive: true });
  const proc = spawn(exe, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
    "--disable-breakpad", `--user-data-dir=${profile}`, `--remote-debugging-port=${port}`, "about:blank"], { stdio: "ignore" });
  let url = null;
  for (let i = 0; i < 80 && !url; i++) {
    try { url = (await fetch(`http://127.0.0.1:${port}/json`).then(r => r.json())).find(t => t.type === "page")?.webSocketDebuggerUrl ?? null; } catch { /* not up yet */ }
    if (!url) await sleep(250);
  }
  if (!url) { proc.kill(); throw new Error("Chrome's debugging port never answered"); }
  const ws = new WebSocket(url);
  const pending = new Map();
  let next = 1;
  ws.addEventListener("message", e => {
    const m = JSON.parse(e.data);
    const p = m.id !== undefined && pending.get(m.id);
    if (!p) return;
    pending.delete(m.id);
    if (m.error) p.reject(new Error(m.error.message)); else p.resolve(m.result);
  });
  await new Promise((ok, fail) => { ws.addEventListener("open", ok, { once: true }); ws.addEventListener("error", fail, { once: true }); });
  const send = (method, params = {}) => new Promise((resolve, reject) => { const id = next++; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
  const close = async () => {
    ws.close(); proc.kill();
    if (process.platform === "win32" && proc.pid) spawn("taskkill", ["/pid", String(proc.pid), "/T", "/F"], { stdio: "ignore" }).unref();
    await sleep(600);
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 4, retryDelay: 250 }); } catch { /* later */ }
  };
  return { cdp: { send }, close };
}

// A blank page on the dev server's origin, to import the app's modules into.
const blank = {
  name: "records-blank",
  configureServer(server) {
    server.middlewares.use("/__records", (_req, res) => {
      res.setHeader("Content-Type", "text/html");
      res.end("<!doctype html><meta charset=utf-8><title>records</title>");
    });
  },
};
const server = await createServer({ root: APP, logLevel: "warn", server: { host: "127.0.0.1", port: 0 }, plugins: [blank] });
await server.listen();
const origin = server.resolvedUrls.local[0].replace(/\/$/, "");
const { cdp, close } = await launchChrome();
try {
  await cdp.send("Page.enable"); await cdp.send("Runtime.enable");
  await cdp.send("Page.navigate", { url: origin + "/__records" });
  await new Promise(r => setTimeout(r, 1500));
  const r = await cdp.send("Runtime.evaluate", { awaitPromise: true, returnByValue: true, expression: `(async () => {
    const m = await import("/src/drawnRecords.ts");
    const out = [];
    for (const key of m.DRAWN_RECORDS) {
      const svg = m.drawnRecordSvg(key);
      const im = new Image(); im.src = svg; await im.decode();
      const pics = {};
      for (const [tag, n] of [["", m.RECORD_PX.large], ["-s", m.RECORD_PX.small]]) {
        const c = document.createElement("canvas"); c.width = c.height = n;
        const g = c.getContext("2d"); g.imageSmoothingQuality = "high";
        g.drawImage(im, 0, 0, n, n);
        pics[tag] = c.toDataURL("image/webp", ${QUALITY});
      }
      out.push({ key, print: m.fingerprint(svg), pics });
    }
    return out;
  })()` });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 600));
  const made = r.result.value;
  mkdirSync(OUT, { recursive: true });
  for (const f of readdirSync(OUT)) if (f.endsWith(".webp")) rmSync(join(OUT, f));
  let bytes = 0;
  for (const { key, pics } of made) {
    for (const [tag, url] of Object.entries(pics)) {
      if (!url.startsWith("data:image/webp")) throw new Error(`${key}${tag}: this Chrome did not make a WebP`);
      const buf = Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
      writeFileSync(join(OUT, `${key}${tag}.webp`), buf);
      bytes += buf.length;
    }
  }
  const prints = made.map(({ key, print }) => `  ${JSON.stringify(key)}: ${JSON.stringify(print)},`).join("\n");
  writeFileSync(join(APP, "src", "recordPrints.ts"),
    "// Made by scripts/records.mjs: the fingerprint of the drawing each record's\n"
    + "// pictures in public/records/ were made from. Do not edit; run the script.\n"
    + `export const RECORD_PRINTS: Record<string, string> = {\n${prints}\n};\n`);
  console.log(`${made.length} records, ${made.length * 2} pictures, ${(bytes / 1024).toFixed(0)} KB in public/records/`);
} finally {
  await close();
  await server.close();
}
