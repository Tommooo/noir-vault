// The tab and home-screen icons, from src/app/icon.svg.  node scripts/build-icons.mjs
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const svg = await readFile("src/app/icon.svg", "utf8");
const at = (size, source = svg) => sharp(Buffer.from(source), { density: 72 * (size / 32) * 2 }).resize(size, size).png().toBuffer();
await writeFile("src/app/icon.png", await at(192));
// Apple rounds the corners itself.
await writeFile("src/app/apple-icon.png", await at(180, svg.replace(' rx="7"', "")));

const sizes = [16, 32, 48];
const pictures = await Promise.all(sizes.map((size) => at(size)));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let offset = head.length;
pictures.forEach((picture, i) => {
  const row = 6 + 16 * i;
  head.writeUInt8(sizes[i], row);
  head.writeUInt8(sizes[i], row + 1);
  head.writeUInt16LE(1, row + 4);
  head.writeUInt16LE(32, row + 6);
  head.writeUInt32LE(picture.length, row + 8);
  head.writeUInt32LE(offset, row + 12);
  offset += picture.length;
});
await writeFile("src/app/favicon.ico", Buffer.concat([head, ...pictures]));
