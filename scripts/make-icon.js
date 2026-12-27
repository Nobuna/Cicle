/* make-icon.js — 生成 Cicle 应用图标（圆角深色底板 + 薄荷绿圆润 C），输出 PNG 与多尺寸 ICO */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUT_DIR = path.join(__dirname, '..', 'build');
fs.mkdirSync(OUT_DIR, { recursive: true });

/* ---------- 形状（按 256 坐标系描述） ---------- */
const SIZE = 256;
const SS = 3; // 3x 超采样

function inRoundedRect(x, y, rx, ry, w, h, r) {
  const dx = Math.abs(x - (rx + w / 2)) - (w / 2 - r);
  const dy = Math.abs(y - (ry + h / 2)) - (h / 2 - r);
  if (dx <= 0 && dy <= 0) return true;
  const ox = Math.max(dx, 0), oy = Math.max(dy, 0);
  return ox * ox + oy * oy <= r * r;
}

function inC(x, y) {
  const cx = 128, cy = 128;
  const dx = x - cx, dy = y - cy;
  const d = Math.sqrt(dx * dx + dy * dy);
  const mid = 46, half = 14;
  const ang = 36 * Math.PI / 180;
  // 两个圆头端点
  const caps = [
    [cx + mid * Math.cos(-ang), cy + mid * Math.sin(-ang)],
    [cx + mid * Math.cos(ang), cy + mid * Math.sin(ang)]
  ];
  for (const [px, py] of caps) {
    const ex = x - px, ey = y - py;
    if (ex * ex + ey * ey <= half * half) return true;
  }
  if (d < 32 || d > 60) return false;
  const a = Math.atan2(dy, dx);
  // 右侧开口
  if (Math.abs(a) < ang) return false;
  return true;
}

/* 在 256 坐标系内采样一个像素颜色 → [r,g,b,a] */
function colorAt(x, y) {
  if (!inRoundedRect(x, y, 0, 0, SIZE, SIZE, 56)) return [0, 0, 0, 0];
  // 底部轻微深色渐变，增加质感但不抢戏
  const t = Math.min(1, Math.max(0, y / SIZE));
  const bg = [Math.round(23 - 6 * t), Math.round(24 - 6 * t), Math.round(30 - 6 * t)];
  if (inC(x, y)) return [30, 227, 176, 255];
  return [bg[0], bg[1], bg[2], 255];
}

/* 渲染 256 图像（SS 超采样） */
function render(size) {
  const W = size * SS;
  const out = new Uint8Array(size * size * 4);
  const acc = new Float32Array(size * size * 4);
  for (let py = 0; py < W; py++) {
    const y = ((py + 0.5) / W) * SIZE;
    for (let px = 0; px < W; px++) {
      const x = ((px + 0.5) / W) * SIZE;
      const c = colorAt(x, y);
      const ox = Math.floor(px / SS), oy = Math.floor(py / SS);
      const idx = (oy * size + ox) * 4;
      acc[idx] += c[0]; acc[idx + 1] += c[1]; acc[idx + 2] += c[2]; acc[idx + 3] += c[3];
    }
  }
  const n = SS * SS;
  for (let i = 0; i < size * size * 4; i++) out[i] = Math.round(acc[i] / n);
  return out;
}

/* 256 → 目标尺寸（面积平均） */
function resizeFrom256(src, size) {
  if (size === 256) return src;
  const out = new Uint8Array(size * size * 4);
  const scale = 256 / size;
  for (let y = 0; y < size; y++) {
    const y0 = Math.floor(y * scale), y1 = Math.max(y0 + 1, Math.min(256, Math.floor((y + 1) * scale)));
    for (let x = 0; x < size; x++) {
      const x0 = Math.floor(x * scale), x1 = Math.max(x0 + 1, Math.min(256, Math.floor((x + 1) * scale)));
      let r = 0, g = 0, b = 0, a = 0, cnt = 0;
      for (let yy = y0; yy < y1; yy++) {
        for (let xx = x0; xx < x1; xx++) {
          const i = (yy * 256 + xx) * 4;
          r += src[i]; g += src[i + 1]; b += src[i + 2]; a += src[i + 3]; cnt++;
        }
      }
      const o = (y * size + x) * 4;
      out[o] = Math.round(r / cnt); out[o + 1] = Math.round(g / cnt); out[o + 2] = Math.round(b / cnt); out[o + 3] = Math.round(a / cnt);
    }
  }
  return out;
}

/* ---------- PNG 编码 ---------- */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}
function encodePNG(rgba, size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * size * 4, size * 4).copy(raw, y * (size * 4 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

/* ---------- 生成 ---------- */
const base = render(256);
const png256 = encodePNG(base, 256);
fs.writeFileSync(path.join(OUT_DIR, 'icon.png'), png256);

const sizes = [16, 24, 32, 48, 64, 128, 256];
const frames = sizes.map(s => ({ size: s, png: encodePNG(resizeFrom256(base, s), s) }));

// ICO 容器（PNG 压缩条目）
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(frames.length, 4);
let offset = 6 + 16 * frames.length;
const entries = [];
for (const f of frames) {
  const e = Buffer.alloc(16);
  e[0] = f.size >= 256 ? 0 : f.size;
  e[1] = f.size >= 256 ? 0 : f.size;
  e[2] = 0; e[3] = 0;
  e.writeUInt16LE(1, 4);
  e.writeUInt16LE(32, 6);
  e.writeUInt32LE(f.png.length, 8);
  e.writeUInt32LE(offset, 12);
  entries.push(e);
  offset += f.png.length;
}
fs.writeFileSync(path.join(OUT_DIR, 'icon.ico'), Buffer.concat([header, ...entries, ...frames.map(f => f.png)]));
console.log('icon generated:', path.join(OUT_DIR, 'icon.ico'), 'sizes', sizes.join('/'));
