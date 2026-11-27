// Generates assets/map/heading-arrow.png: the user's heading arrow drawn on
// the map (carmine arrow with a white outline, pointing up = north).
// Run: node scripts/make-heading-arrow.mjs
import { writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";

const SIZE = 96;
const SS = 4; // supersamples per axis, for smooth edges
const CARMINE = [0xb7, 0x21, 0x33];
const WHITE = [0xff, 0xff, 0xff];

// Arrow: tip, right wing, inner notch, left wing.
const arrow = [
  [48, 10],
  [76, 78],
  [48, 62],
  [20, 78],
];
const cx = 48;
const cy = 57;
const grow = (pts, k) => pts.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]);
const outline = grow(arrow, 1.16);

function inside(pts, x, y) {
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1));
for (let y = 0; y < SIZE; y++) {
  raw[y * (SIZE * 4 + 1)] = 0; // filter: none
  for (let x = 0; x < SIZE; x++) {
    let inner = 0;
    let outer = 0;
    for (let sy = 0; sy < SS; sy++)
      for (let sx = 0; sx < SS; sx++) {
        const px = x + (sx + 0.5) / SS;
        const py = y + (sy + 0.5) / SS;
        if (inside(arrow, px, py)) inner++;
        else if (inside(outline, px, py)) outer++;
      }
    const n = SS * SS;
    const a = (inner + outer) / n;
    const mix = inner + outer ? inner / (inner + outer) : 0;
    const o = y * (SIZE * 4 + 1) + 1 + x * 4;
    for (let c = 0; c < 3; c++) raw[o + c] = Math.round(CARMINE[c] * mix + WHITE[c] * (1 - mix));
    raw[o + 3] = Math.round(a * 255);
  }
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td) >>> 0);
  return Buffer.concat([len, td, crc]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw)),
  chunk("IEND", Buffer.alloc(0)),
]);
writeFileSync(new URL("../assets/map/heading-arrow.png", import.meta.url), png);
console.log(`wrote assets/map/heading-arrow.png (${png.length} bytes)`);
