/**
 * The website's small images, made from the ones kept beside them.
 *
 *   screens/*.png, windows.jpg  ->  .webp in two widths (index.html picks one with srcset)
 *   vinyl.webp                  ->  vinyl-800.webp, the record on a phone
 *   icon/favicon.svg            ->  favicon.ico (16, 32 and 48 pixels)
 *
 * Run it after a source changes, then bump the ?v= on the links in the pages:
 *
 *   node Branding/build-site-images.mjs
 *
 *   pro/*.jpg                   ->  .webp, the player styles in the Pro part
 *
 * sharp comes from MPTree-App (npm install there first). In a worktree
 * without node_modules, point SHARP_FROM at another MPTree-App/package.json. The record is only
 * made smaller, never cropped: its centre has to stay the centre of the image.
 */
import { createRequire } from "node:module";
import { statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = join(ROOT, "Website");
const IMG = join(SITE, "assets", "img");
const sharp = createRequire(process.env.SHARP_FROM || join(ROOT, "MPTree-App", "package.json"))("sharp");

const kb = file => (statSync(file).size / 1024).toFixed(0) + " KB";

async function webp(from, to, width, quality) {
  const out = join(IMG, to);
  await sharp(join(IMG, from)).resize({ width }).webp({ quality, effort: 6, smartSubsample: true }).toFile(out);
  console.log(`${to.padEnd(28)} ${kb(out).padStart(7)}   from ${from}, ${kb(join(IMG, from))}`);
}

for (const name of ["songs", "playlists", "discover"]) {
  await webp(`screens/${name}.png`, `screens/${name}-720.webp`, 720, 82);
  await webp(`screens/${name}.png`, `screens/${name}-1080.webp`, 1080, 82);
}
await webp("screens/windows.jpg", "screens/windows-960.webp", 960, 82);
await webp("screens/windows.jpg", "screens/windows-1920.webp", 1920, 82);
await webp("vinyl.webp", "vinyl-800.webp", 800, 70);
for (const name of ["marble", "lantern", "aviela"]) await webp(`pro/${name}.jpg`, `pro/${name}.webp`, 440, 84);

/* An .ico is a small table of contents followed by PNGs. */
const sizes = [16, 32, 48];
const svg = join(SITE, "assets", "icon", "favicon.svg");
const pngs = await Promise.all(sizes.map(s => sharp(svg, { density: 600 }).resize(s, s).png().toBuffer()));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let offset = head.length;
sizes.forEach((s, i) => {
  const at = 6 + 16 * i;
  head.writeUInt8(s, at);
  head.writeUInt8(s, at + 1);
  head.writeUInt16LE(1, at + 4);
  head.writeUInt16LE(32, at + 6);
  head.writeUInt32LE(pngs[i].length, at + 8);
  head.writeUInt32LE(offset, at + 12);
  offset += pngs[i].length;
});
writeFileSync(join(SITE, "favicon.ico"), Buffer.concat([head, ...pngs]));
console.log(`favicon.ico                  ${kb(join(SITE, "favicon.ico")).padStart(7)}`);
