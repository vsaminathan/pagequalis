// Draws the extension icons (16, 48, 128 px) into public/icons with no dependencies.
// Design: a teal rounded square, a white shield (a sentry) and a magnifying lens inside it (inspection).
// Run `node scripts/make-icons.mjs` after changing the shapes below; the PNGs are committed.
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const TEAL = [11, 90, 115]; // matches --accent in public/sidepanel.css
const WHITE = [255, 255, 255];

// Everything is described on a unit square, so every size is the same drawing.
const SHIELD = [[0.22, 0.2], [0.5, 0.11], [0.78, 0.2], [0.78, 0.55], [0.5, 0.88], [0.22, 0.55]];
const LENS = { x: 0.5, y: 0.41, outer: 0.15, inner: 0.085 };
const HANDLE = { from: [0.6, 0.52], to: [0.68, 0.6], half: 0.035 };
const CORNER = 0.2;

function inRoundedSquare(x, y) {
  const dx = Math.max(CORNER - x, x - (1 - CORNER), 0);
  const dy = Math.max(CORNER - y, y - (1 - CORNER), 0);
  return dx * dx + dy * dy <= CORNER * CORNER;
}

function inPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function distToSegment(x, y, [ax, ay], [bx, by]) {
  const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
  return Math.hypot(x - (ax + t * (bx - ax)), y - (ay + t * (by - ay)));
}

/** Colour at one point of the unit square, or null where the icon is transparent. */
function sample(x, y) {
  if (!inRoundedSquare(x, y)) return null;
  const d = Math.hypot(x - LENS.x, y - LENS.y);
  const onLens = d <= LENS.outer && d >= LENS.inner;
  const onHandle = distToSegment(x, y, HANDLE.from, HANDLE.to) <= HANDLE.half;
  if (inPolygon(x, y, SHIELD)) return onLens || onHandle ? TEAL : WHITE;
  return TEAL;
}

function render(size) {
  const sub = 8; // 8x8 samples per pixel: smooth edges at every size
  const pixels = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      let r = 0, g = 0, b = 0, covered = 0;
      for (let sy = 0; sy < sub; sy += 1) {
        for (let sx = 0; sx < sub; sx += 1) {
          const c = sample((px + (sx + 0.5) / sub) / size, (py + (sy + 0.5) / sub) / size);
          if (c) { r += c[0]; g += c[1]; b += c[2]; covered += 1; }
        }
      }
      const o = (py * size + px) * 4;
      if (covered > 0) {
        pixels[o] = Math.round(r / covered);
        pixels[o + 1] = Math.round(g / covered);
        pixels[o + 2] = Math.round(b / covered);
        pixels[o + 3] = Math.round((covered / (sub * sub)) * 255);
      }
    }
  }
  return pixels;
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function png(size) {
  const rgba = render(size);
  const rows = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    rows[y * (size * 4 + 1)] = 0; // filter: none
    rgba.copy(rows, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('public/icons', { recursive: true });
for (const size of [16, 48, 128]) {
  writeFileSync(`public/icons/icon-${size}.png`, png(size));
  console.log(`public/icons/icon-${size}.png`);
}
