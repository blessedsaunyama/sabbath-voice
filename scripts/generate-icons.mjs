import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const svg = await readFile(path.join(process.cwd(), "public/icons/favicon.svg"));
const outDir = path.join(process.cwd(), "public/icons");
await mkdir(outDir, { recursive: true });

for (const [name, size] of [
  ["icon-192.png", 192],
  ["icon-512.png", 512],
  ["apple-touch-icon.png", 180],
]) {
  await sharp(svg).resize(size, size).png().toFile(path.join(outDir, name));
  console.log(`generated public/icons/${name} (${size}x${size})`);
}
