/**
 * Generate placeholder PNGs so the extension builds and loads before the user
 * drops in real art. Writes solid-color mood images and extension icons, and
 * ONLY if a file doesn't already exist (so real art is never overwritten).
 *
 * Run: npm run assets
 *
 * Pure Node, zero dependencies — a tiny PNG encoder (single-color, RGBA).
 */

import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const body = Buffer.concat([typeBuf, data]);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

/** Build a solid-color RGBA PNG of the given size. */
function solidPng(size, [r, g, b, a = 255]) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  // compression, filter, interlace = 0

  const rowLen = size * 4;
  const raw = Buffer.alloc((rowLen + 1) * size);
  for (let y = 0; y < size; y++) {
    const off = y * (rowLen + 1);
    raw[off] = 0; // filter: none
    for (let x = 0; x < size; x++) {
      const p = off + 1 + x * 4;
      raw[p] = r;
      raw[p + 1] = g;
      raw[p + 2] = b;
      raw[p + 3] = a;
    }
  }

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function writeIfMissing(relPath, buf) {
  const abs = resolve(root, relPath);
  if (existsSync(abs)) {
    console.log(`skip  ${relPath} (exists)`);
    return;
  }
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, buf);
  console.log(`write ${relPath}`);
}

// Mood colors: happy green, worried amber, sad red.
const moods = {
  happy: [34, 197, 94],
  worried: [245, 158, 11],
  sad: [239, 68, 68],
};
for (const [mood, rgb] of Object.entries(moods)) {
  writeIfMissing(`public/characters/penguin/${mood}.png`, solidPng(128, rgb));
}

// Extension icons: ice blue.
for (const s of [16, 48, 128]) {
  writeIfMissing(`public/icons/icon-${s}.png`, solidPng(s, [14, 165, 233]));
}

console.log('Placeholder assets ready.');
