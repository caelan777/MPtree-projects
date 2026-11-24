/* Collects every MPTree number that an API will give up, into one file.
 *
 *   node Dashboard/collect.mjs
 *
 * Writes Dashboard/data.json, and builds Dashboard/dashboard.build.html with
 * those numbers baked in. That file is what gets published. data.json also
 * carries `snapshot`, one row of headline numbers that Claude writes into the
 * page's database as history/<date> (see README), so the page can draw how
 * they change over time.
 *
 * Why both: a published artifact cannot fetch anything. Its content security
 * policy blocks every outbound request, so the page has to be handed its data
 * rather than going to get it. Which is just as well, since it means no
 * credential ever leaves this machine.
 *
 * Every source runs on its own and is wrapped. A missing key or a dead API
 * marks that one section unavailable, with the reason, and the rest still run.
 * The dashboard then shows an honest gap instead of a stale number pretending
 * to be current.
 *
 * Options:
 *   --out <path>   write the JSON somewhere else
 *   --quiet        no per source progress
 */
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { github }     from "./sources/github.mjs";
import { site }       from "./sources/site.mjs";
import { cloudflare } from "./sources/cloudflare.mjs";
import { play }       from "./sources/play.mjs";
import { counter }    from "./sources/counter.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");

const arg = (name, fallback) => {
  const i = process.argv.indexOf("--" + name);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const QUIET = process.argv.includes("--quiet");
const OUT   = resolve(arg("out", join(HERE, "data.json")));

/* secrets.env is a plain KEY=value file, gitignored. Deliberately not JSON:
 * it gets pasted into by hand, and a stray comma in JSON is a silent break. */
function loadEnv() {
  const path = join(HERE, "secrets.env");
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    out[trimmed.slice(0, eq).trim()] =
      trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
  }
  return out;
}

const env = loadEnv();

const SOURCES = [
  ["github",     "GitHub releases", () => github()],
  ["site",       "Site health",     () => site(ROOT)],
  ["cloudflare", "Cloudflare",      () => cloudflare(env)],
  ["play",       "Google Play",     () => play(env, HERE)],
  ["counter",    "App counter",     () => counter(env)],
];

const say = (...a) => { if (!QUIET) console.log(...a); };

const data = { collectedAt: new Date().toISOString(), sources: {} };

for (const [key, label, run] of SOURCES) {
  const started = Date.now();
  try {
    data.sources[key] = await run();
  } catch (err) {
    // A source that throws outright is still just one unavailable panel.
    data.sources[key] = { ok: false, reason: String(err?.message ?? err) };
  }
  const result = data.sources[key];
  say(`  ${result.ok ? "ok  " : "skip"} ${label.padEnd(16)} ${Date.now() - started}ms` +
      (result.ok ? "" : `  ${result.reason}`));
}

/* One row of headline numbers for the history in the page's database, keyed by
 * day (a later run on the same day replaces it). These are the numbers no API
 * keeps a history of for us, plus a few Play ones for comparison. A source
 * that failed gives null, never a zero that would draw a fake dip. */
{
  const s = data.sources, ok = k => s[k]?.ok ? s[k] : null;
  const gh = ok("github"), pl = ok("play"), cf = ok("cloudflare"), ct = ok("counter");
  const today = data.collectedAt.slice(0, 10);
  const opens = (ct?.days ?? []).filter(d => d.date < today).slice(-7).map(d => d.android?.open ?? 0);
  const site = gh?.publicDownloads ?? null, playAll = pl?.installs?.allTime ?? null;
  data.snapshot = {
    date: today,
    at: data.collectedAt,
    playActive: pl?.installs?.activeDevices ?? null,
    playAllTime: playAll,
    playThrough: pl?.installs?.through ?? null,
    siteDownloads: site,
    totalDownloads: site != null && playAll != null ? site + playAll : null,
    testDownloads: gh?.total ?? null,
    reviews: pl?.reviews?.count ?? null,
    rating: pl?.reviews?.average ?? null,
    opensPerDay: opens.length ? Math.round(opens.reduce((a, b) => a + b, 0) / opens.length) : null,
    siteVisitors7: cf?.traffic?.last7?.uniques ?? null,
  };
}

writeFileSync(OUT, JSON.stringify(data, null, 2));

/* The page is published with the latest numbers already in it, so it is never
 * blank on the first frame and still reads correctly if the database cannot
 * be reached. Only the history comes from the database.
 *
 * A review or a commit message containing a closing script tag would end the
 * script early and spill the rest of the page out as text, so `<` is escaped.
 * The two line separators are legal inside JSON and illegal inside a
 * JavaScript string literal, which is the other way this breaks. */
const LINE_SEP  = String.fromCharCode(0x2028);
const PARA_SEP  = String.fromCharCode(0x2029);

const inline = JSON.stringify(data)
  .split("<").join("\\u003c")
  .split(LINE_SEP).join("\\u2028")
  .split(PARA_SEP).join("\\u2029");

const PAGE = join(HERE, "dashboard.build.html");
const template = readFileSync(join(HERE, "dashboard.html"), "utf8");
if (!template.includes("__SNAPSHOT__")) {
  throw new Error("dashboard.html has no __SNAPSHOT__ placeholder to fill in");
}
// The brand mark, straight from the master SVG, so the page never carries a stale copy.
const mark = readFileSync(join(ROOT, "Branding", "source", "mptree-mark.svg"), "utf8")
  .replace(/<title>[^<]*<\/title>/, "").replace(/role="img"[^>]*?aria-label="[^"]*"/, 'aria-hidden="true"');
writeFileSync(PAGE, template.replace("__SNAPSHOT__", () => inline).replace("__MARK__", () => mark));

const ready = Object.values(data.sources).filter(s => s.ok).length;
say(`\n${OUT}\n${PAGE}\n${ready} of ${SOURCES.length} sources answered.`);
