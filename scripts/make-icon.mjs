import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

/**
 * Generates a crisp minimal app icon (tomato-accent circle with clock hands)
 * into build/icon.png (256x256) and build/icon.ico (multi-size PNG-in-ICO)
 * with zero external dependencies.
 */

const OUT_DIR = path.resolve('build');
fs.mkdirSync(OUT_DIR, { recursive: true });

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function renderIconPng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const cx = size / 2;
  const cy = size / 2;
  const outer = size * 0.44;
  const inner = size * 0.34;
  const stroke = Math.max(1.5, size * 0.045);

  for (let y = 0; y < size; y++) {
    const row = y * (size * 4 + 1);
    raw[row] = 0; // filter none
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);

      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      // Soft rounded background badge
      if (d <= outer + 0.8) {
        const cov = Math.min(1, Math.max(0, outer + 0.8 - d));
        // Subtle vertical gradient: #2b1d3a -> #18121f
        const t = y / size;
        r = 43 * (1 - t) + 24 * t;
        g = 29 * (1 - t) + 18 * t;
        b = 58 * (1 - t) + 31 * t;
        a = cov * 255;

        // Accent progress ring (#ff7a59)
        const ringDist = Math.abs(d - inner);
        if (ringDist <= stroke / 2 + 0.6) {
          const rc = Math.min(1, Math.max(0, stroke / 2 + 0.6 - ringDist));
          const angle = Math.atan2(dy, dx);
          const isTrack = angle > Math.PI * 0.55 && angle < Math.PI * 0.95;
          const ar = isTrack ? 255 : 255;
          const ag = isTrack ? 255 : 122;
          const ab = isTrack ? 255 : 89;
          const alpha = isTrack ? rc * 0.25 : rc;
          r = r * (1 - alpha) + ar * alpha;
          g = g * (1 - alpha) + ag * alpha;
          b = b * (1 - alpha) + ab * alpha;
        }

        // Minimal clock hands (center dot + vertical & angled hand)
        const handDist1 =
          dy <= 0 && dy >= -size * 0.2 ? Math.abs(dx) : Math.hypot(dx, dy + Math.min(0, Math.max(-size * 0.2, dy)));
        const px = 0.7071 * dx + 0.7071 * dy;
        const py = -0.7071 * dx + 0.7071 * dy;
        const handDist2 =
          px >= 0 && px <= size * 0.14 ? Math.abs(py) : Math.hypot(px - Math.min(size * 0.14, Math.max(0, px)), py);
        const hDist = Math.min(handDist1, handDist2, d * 0.75);
        const hs = Math.max(1.2, size * 0.032);
        if (hDist <= hs + 0.5) {
          const hc = Math.min(1, Math.max(0, hs + 0.5 - hDist));
          r = r * (1 - hc) + 255 * hc;
          g = g * (1 - hc) + 245 * hc;
          b = b * (1 - hc) + 240 * hc;
        }
      }

      const idx = row + 1 + x * 4;
      raw[idx] = Math.round(r);
      raw[idx + 1] = Math.round(g);
      raw[idx + 2] = Math.round(b);
      raw[idx + 3] = Math.round(a);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', zlib.deflateSync(raw)), pngChunk('IEND', Buffer.alloc(0))]);
}

function buildIco(sizes) {
  const images = sizes.map((s) => ({ size: s, data: renderIconPng(s) }));
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = icon
  header.writeUInt16LE(images.length, 4);

  let offset = 6 + images.length * 16;
  const entries = images.map(({ size, data }) => {
    const e = Buffer.alloc(16);
    e[0] = size >= 256 ? 0 : size;
    e[1] = size >= 256 ? 0 : size;
    e[2] = 0; // palette
    e[3] = 0; // reserved
    e.writeUInt16LE(1, 4); // planes
    e.writeUInt16LE(32, 6); // bpp
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += data.length;
    return e;
  });
  return Buffer.concat([header, ...entries, ...images.map((i) => i.data)]);
}

const PUBLIC_ICONS = path.resolve('public/icons');
fs.mkdirSync(PUBLIC_ICONS, { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, 'icon.png'), renderIconPng(256));
fs.writeFileSync(path.join(OUT_DIR, 'icon.ico'), buildIco([16, 32, 48, 64, 128, 256]));
fs.writeFileSync(path.join(PUBLIC_ICONS, 'icon-192.png'), renderIconPng(192));
fs.writeFileSync(path.join(PUBLIC_ICONS, 'icon-512.png'), renderIconPng(512));
fs.writeFileSync(path.join(PUBLIC_ICONS, 'apple-touch-icon.png'), renderIconPng(180));
console.log('Generated build/icon.png, build/icon.ico, and public/icons/*.png');
