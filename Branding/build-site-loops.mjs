/**
 * The silent loops in "How it looks", from the frames capture.mjs filmed.
 *
 *   node Branding/tiktok/capture.mjs --takes site --view 360x640 --dsf 2
 *   node Branding/build-site-loops.mjs
 *
 * Draws the finger as a soft dot, melts the last frames into the first so the
 * loop has no jump, and writes Website/assets/video/look-<take>.mp4 with a
 * still beside it. Needs ffmpeg on the PATH and sharp from MPTree-App (or from
 * the folder in SHARP_FROM). Bump the ?v= on the links afterwards.
 */
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "Website", "assets", "video");
const sharp = createRequire(join(process.env.SHARP_FROM || join(ROOT, "MPTree-App"), "package.json"))("sharp");
const MELT = 10, FADE = 6;
// The frame each loop starts on. They all begin and end on the song list, so
// without this the three phones would open on the same picture.
const START = { swipe: 0, player: 62, discover: 62 };
mkdirSync(OUT, { recursive: true });

for (const name of ["swipe", "player", "discover"]) {
  const dir = join(ROOT, "Branding/tiktok/.cache/takes", `${name}.en`);
  const take = JSON.parse(readFileSync(join(dir, "take.json"), "utf8"));
  const W = take.view.w * take.dsf, H = take.view.h * take.dsf, N = take.frames;

  // A dot that stays a moment after the finger is gone, so a tap can be seen.
  const dot = i => {
    for (let back = 0; back <= FADE; back++) {
      const p = take.fingers[i - back];
      if (p) return { x: p[0], y: p[1], a: 1 - back / (FADE + 1) };
    }
    return null;
  };
  const frame = async i => {
    const img = sharp(join(dir, String(i).padStart(4, "0") + ".jpg"));
    const d = dot(i);
    if (d) {
      const r = 16 * take.dsf;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><circle cx="${d.x * take.dsf}" cy="${d.y * take.dsf}" r="${r}" fill="#808080" fill-opacity="${0.42 * d.a}" stroke="#fff" stroke-width="${1.5 * take.dsf}" stroke-opacity="${0.85 * d.a}"/></svg>`;
      img.composite([{ input: Buffer.from(svg) }]);
    }
    return img.removeAlpha().raw().toBuffer();
  };

  const file = join(OUT, `look-${name}.mp4`);
  const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${W}x${H}`, "-r", String(take.fps), "-i", "-",
    "-an", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
    "-c:v", "libx264", "-preset", "veryslow", "-crf", "25", "-tune", "animation", "-g", "90", "-movflags", "+faststart", file],
    { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((ok, no) => ff.on("close", c => c ? no(new Error("ffmpeg " + c)) : ok()));
  const order = Array.from({ length: N - MELT }, (_, i) => MELT + i);
  const turned = [...order.slice(START[name]), ...order.slice(0, START[name])];
  for (const i of turned) {
    let buf = await frame(i);
    const k = i - (N - MELT);
    if (k >= 0) {
      const first = await frame(k), p = (k + 1) / (MELT + 1);
      for (let b = 0; b < buf.length; b++) buf[b] = buf[b] + (first[b] - buf[b]) * p;
    }
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once("drain", r));
  }
  ff.stdin.end();
  await done;
  const still = join(OUT, `look-${name}.webp`);
  await sharp(await frame(turned[0]), { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 80, effort: 6 }).toFile(still);
  const kb = f => Math.round(statSync(f).size / 1024) + " KB";
  console.log(`look-${name}.mp4  ${((N - MELT) / take.fps).toFixed(1)}s  ${kb(file)}, still ${kb(still)}`);
}
