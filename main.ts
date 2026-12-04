// The World Today v2 - Friday 4 December 2026 (afternoon edition)
// makefun anchor bb341541b5ee4c1020bf0b7262e10d471da3886e round 34513216
// Hand-drawn in code: pure Node 22, standard library only, no assets, no network.
// Writes /output/entry.png (or $MAKEFUN_OUTPUT_DIR/entry.png), 1024x1024, deterministic.
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';

const W = 1024;
const H = 1024;

// ---------- colour ----------
function C(hex: string): [number, number, number] {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

// ---------- PNG encoder ----------
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])), 8 + data.length);
  return out;
}
function encodePNG(w: number, h: number, rgb: Buffer): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(h * (1 + w * 3));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 3)] = 0;
    rgb.copy(raw, y * (1 + w * 3) + 1, y * w * 3, (y + 1) * w * 3);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------- canvas ----------
class Canvas {
  buf: Buffer;
  w: number;
  h: number;
  constructor(w: number, h: number) {
    this.w = w; this.h = h;
    this.buf = Buffer.alloc(w * h * 3, 255);
  }
  px(x: number, y: number, c: [number, number, number]) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 3;
    this.buf[i] = c[0]; this.buf[i + 1] = c[1]; this.buf[i + 2] = c[2];
  }
  rect(x: number, y: number, w: number, h: number, c: [number, number, number]) {
    for (let yy = Math.max(0, y); yy < Math.min(this.h, y + h); yy++)
      for (let xx = Math.max(0, x); xx < Math.min(this.w, x + w); xx++) this.px(xx, yy, c);
  }
  hline(x: number, y: number, len: number, c: [number, number, number]) { this.rect(x, y, len, 1, c); }
  vline(x: number, y: number, len: number, c: [number, number, number]) { this.rect(x, y, 1, len, c); }
  // Integer-only Bresenham: never loops forever, no floats anywhere.
  line(x0: number, y0: number, x1: number, y1: number, c: [number, number, number]) {
    const dx = Math.abs(x1 - x0); const sx = x0 < x1 ? 1 : -1;
    const dy = -Math.abs(y1 - y0); const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.px(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  disc(cx: number, cy: number, r: number, c: [number, number, number]) {
    for (let dy = -r; dy <= r; dy++) {
      const dx = Math.floor(Math.sqrt(r * r - dy * dy));
      this.hline(cx - dx, cy + dy, 2 * dx + 1, c);
    }
  }
  ring(cx: number, cy: number, r: number, t: number, c: [number, number, number]) {
    for (let dy = -r; dy <= r; dy++) {
      const dx = Math.floor(Math.sqrt(r * r - dy * dy));
      const inner = Math.max(0, Math.floor(Math.sqrt(Math.max(0, (r - t) * (r - t) - dy * dy))));
      if (dx > inner) { this.hline(cx - dx, cy + dy, dx - inner, c); this.hline(cx + inner + 1, cy + dy, dx - inner, c); }
    }
  }
  poly(pts: [number, number][], c: [number, number, number]) {
    let minY = Infinity, maxY = -Infinity;
    for (const [, y] of pts) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    for (let y = minY; y <= maxY; y++) {
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const [x0, y0] = pts[i]; const [x1, y1] = pts[(i + 1) % pts.length];
        if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
          xs.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
        }
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        this.hline(Math.ceil(xs[k]), y, Math.floor(xs[k + 1]) - Math.ceil(xs[k]) + 1, c);
      }
    }
  }
  tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: [number, number, number]) {
    this.poly([[x0, y0], [x1, y1], [x2, y2]], c);
  }
  frame(x: number, y: number, w: number, h: number, c: [number, number, number]) {
    this.hline(x, y, w, c); this.hline(x, y + h - 1, w, c);
    this.vline(x, y, h, c); this.vline(x + w - 1, y, h, c);
  }
}

// ---------- 5x7 bitmap font (uppercase, digits, punctuation) ----------
// Each glyph: 7 rows, 5 bits each, bit 4 = leftmost pixel.
const FONT: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
  '0': [14, 17, 19, 21, 25, 17, 14], '1': [4, 12, 4, 4, 4, 4, 14],
  '2': [14, 17, 1, 6, 8, 16, 31], '3': [31, 2, 4, 2, 1, 17, 14],
  '4': [2, 6, 10, 18, 31, 2, 2], '5': [31, 16, 30, 1, 1, 17, 14],
  '6': [6, 8, 16, 30, 17, 17, 14], '7': [31, 1, 2, 4, 8, 8, 8],
  '8': [14, 17, 17, 14, 17, 17, 14], '9': [14, 17, 17, 15, 1, 2, 12],
  ' ': [0, 0, 0, 0, 0, 0, 0], '.': [0, 0, 0, 0, 0, 12, 12],
  ',': [0, 0, 0, 0, 12, 4, 8], ':': [0, 12, 12, 0, 12, 12, 0],
  ';': [0, 12, 12, 0, 12, 4, 8], "'": [4, 4, 8, 0, 0, 0, 0],
  '"': [10, 10, 0, 0, 0, 0, 0], '-': [0, 0, 0, 14, 0, 0, 0],
  '/': [1, 2, 2, 4, 8, 8, 16], '(': [2, 4, 8, 8, 8, 4, 2],
  ')': [8, 4, 2, 2, 2, 4, 8], '%': [25, 26, 2, 4, 8, 11, 19],
  '+': [0, 4, 4, 14, 4, 4, 0], '=': [0, 0, 31, 0, 31, 0, 0],
  '?': [14, 17, 1, 6, 4, 0, 4], '!': [4, 4, 4, 4, 4, 0, 4],
  '&': [12, 18, 20, 8, 21, 18, 13], '°': [4, 10, 4, 0, 0, 0, 0],
  '•': [0, 0, 12, 12, 12, 0, 0], '_': [0, 0, 0, 0, 0, 0, 31],
  '*': [0, 21, 14, 21, 0, 0, 0], '$': [4, 15, 20, 14, 5, 30, 4],
};
function textWidth(s: string, scale: number): number {
  return s.length === 0 ? 0 : s.length * 6 * scale - scale;
}
function drawText(cv: Canvas, x: number, y: number, s: string, scale: number, col: [number, number, number], align: 'l' | 'c' | 'r' = 'l') {
  let ox = x;
  if (align === 'c') ox = x - Math.floor(textWidth(s, scale) / 2);
  if (align === 'r') ox = x - textWidth(s, scale);
  let cx = ox;
  for (const ch of s) {
    const g = FONT[ch] ?? FONT['?'];
    for (let r = 0; r < 7; r++) {
      const row = g[r];
      for (let bit = 0; bit < 5; bit++) {
        if (row & (16 >> bit)) cv.rect(cx + bit * scale, y + r * scale, scale, scale, col);
      }
    }
    cx += 6 * scale;
  }
}
function wrapText(s: string, maxW: number, scale: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const trial = cur === '' ? w : cur + ' ' + w;
    if (textWidth(trial, scale) <= maxW || cur === '') cur = trial;
    else { lines.push(cur); cur = w; }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

// ---------- palette ----------
const PAPER = C('#f2ecdc'); const INK = C('#1a1a22'); const NAVY = C('#16233f');
const RED = C('#b3261e'); const GOLD = C('#c9a227'); const CARD = C('#fbf8ef');
const GREY = C('#6b6b66'); const WHITE = C('#ffffff'); const CREAM = C('#ffe9b0');
const SEA = C('#cfdde8'); const LAND = C('#93a184'); const DUEBG = C('#fff3d6');
const SKY1 = C('#1f2a3a'); const SKY2 = C('#2c3a4e'); const SKY3 = C('#3b4c64'); const SKY4 = C('#4a5a70');
const BLDG = C('#12161d'); const LIGHT = C('#cfd6de'); const FLAME = C('#e8862e');

// ---------- masthead ----------
function drawMasthead(cv: Canvas) {
  cv.rect(0, 0, W, 58, NAVY);
  drawText(cv, 20, 12, 'THE WORLD TODAY', 4, WHITE);
  drawText(cv, 1004, 12, 'FRIDAY 4 DECEMBER 2026', 2, WHITE, 'r');
  drawText(cv, 1004, 36, 'AFTERNOON EDITION - V2', 1, GOLD, 'r');
  drawText(cv, 20, 40, "SUMMING UP THE DAY'S WORLD NEWS", 1, LIGHT);
  cv.rect(0, 56, W, 2, GOLD);
}

// ---------- hero: Kyiv falls silent ----------
function drawHero(cv: Canvas) {
  cv.rect(0, 58, W, 62, SKY1); cv.rect(0, 120, W, 60, SKY2);
  cv.rect(0, 180, W, 50, SKY3); cv.rect(0, 230, W, 68, SKY4);
  // skyline silhouette with golden domes
  const blocks: [number, number, number][] = [
    [24, 210, 66], [95, 225, 55], [155, 195, 75], [235, 230, 65], [305, 205, 75],
    [385, 235, 85], [475, 215, 85], [565, 240, 75], [645, 200, 85], [735, 228, 85],
    [825, 212, 85], [915, 238, 85],
  ];
  for (const [bx, top, bw] of blocks) {
    cv.rect(bx, top, bw, 298 - top, BLDG);
    for (let wy = top + 10; wy < 292; wy += 12)
      for (let wx = bx + 6; wx < bx + bw - 6; wx += 11)
        if (((wx * 7 + wy * 3) % 5) < 2) cv.rect(wx, wy, 3, 4, GOLD);
  }
  // golden domes on three churches
  const domes: [number, number, number][] = [[192, 195, 17], [342, 205, 15], [772, 228, 16]];
  for (const [dx, dy, r] of domes) {
    cv.disc(dx, dy, r, GOLD);
    cv.rect(dx - 1, dy - r - 12, 2, 12, GOLD);
    cv.disc(dx, dy - r - 13, 2, GOLD);
  }
  // flagpole, flag at half-mast
  cv.rect(700, 104, 3, 146, C('#d8d8d8'));
  cv.disc(701, 102, 4, GOLD);
  cv.rect(703, 140, 44, 13, C('#2b5ea7'));
  cv.rect(703, 153, 44, 13, C('#f2c200'));
  // candles along the bottom
  for (let i = 0; i < 9; i++) {
    const cx = 60 + i * 110;
    cv.disc(cx + 5, 266, 7, FLAME);
    cv.tri(cx + 1, 262, cx + 9, 262, cx + 5, 250, C('#ffb347'));
    cv.rect(cx, 274, 10, 22, WHITE);
    cv.rect(cx + 4, 266, 2, 8, INK);
  }
  drawText(cv, 24, 76, 'KYIV FALLS SILENT', 5, WHITE);
  drawText(cv, 24, 116, '13 DEAD IN TWO DAYS - CITY MOURNS', 2, C('#e8c05a'));
  drawText(cv, 24, 140, 'FLAGS AT HALF-MAST - ENTERTAINMENT BANNED', 1, LIGHT);
  cv.rect(24, 162, 74, 24, RED);
  drawText(cv, 61, 167, '4 DEC', 2, WHITE, 'c');
  drawText(cv, 1000, 66, 'KYIV, UKRAINE', 1, LIGHT, 'r');
}

// ---------- second scene: Kim home at dawn ----------
function drawKim(cv: Canvas) {
  cv.rect(0, 298, W, 30, C('#241c38')); cv.rect(0, 328, W, 30, C('#6e4436'));
  cv.rect(0, 358, W, 34, C('#d98a3d')); cv.rect(0, 392, W, 36, C('#f2c078'));
  cv.disc(830, 368, 15, CREAM);
  // train crossing a bridge at dawn
  cv.rect(60, 376, 480, 4, INK);
  cv.rect(60, 380, 480, 20, C('#14141c'));
  for (let i = 0; i < 8; i++) cv.rect(80 + i * 52, 385, 16, 8, C('#ffd76a'));
  cv.rect(540, 378, 40, 22, C('#14141c'));
  cv.tri(580, 378, 596, 384, 580, 400, C('#14141c'));
  cv.disc(594, 392, 3, C('#ffd76a'));
  cv.rect(16, 402, 992, 8, INK);
  for (const sx of [120, 320, 520, 720, 920]) cv.rect(sx, 410, 6, 18, INK);
  drawText(cv, 24, 308, 'KIM HOME AT DAWN', 3, WHITE);
  drawText(cv, 24, 340, 'ENDS FIRST STATE VISIT TO CHINA IN 44 YEARS', 1, CREAM);
  drawText(cv, 24, 354, 'BACK IN PYONGYANG BY TRAIN (KCNA)', 1, CREAM);
  cv.rect(930, 306, 74, 24, RED);
  drawText(cv, 967, 311, '4 DEC', 2, WHITE, 'c');
}

// ---------- world map strip ----------
type Place = { name: string; x: number; y: number; dx: number; dy: number; a: 'l' | 'c' | 'r' };
function drawMap(cv: Canvas) {
  cv.rect(0, 428, W, 94, SEA);
  // True equirectangular projection so every dot sits on the right landmass.
  const proj = (lon: number, lat: number): [number, number] => [
    Math.round(16 + ((lon + 180) / 360) * 992),
    Math.round(428 + ((85 - lat) / 145) * 94),
  ];
  const continentsLL: [number, number][][] = [
    [[-168, 66], [-140, 70], [-120, 72], [-95, 80], [-75, 73], [-55, 60], [-60, 47], [-75, 38], [-80, 32], [-85, 29], [-97, 26], [-105, 20], [-95, 16], [-85, 12], [-80, 8], [-95, 15], [-105, 20], [-115, 28], [-125, 40], [-125, 49], [-140, 60], [-155, 58], [-165, 60]],
    [[-80, 8], [-75, 10], [-60, 5], [-50, 0], [-35, -8], [-40, -20], [-48, -28], [-58, -35], [-65, -45], [-70, -55], [-75, -45], [-75, -30], [-80, -15], [-80, -5]],
    [[-10, 36], [-5, 44], [0, 50], [5, 55], [10, 57], [18, 56], [20, 60], [25, 65], [30, 70], [40, 68], [45, 60], [40, 55], [30, 50], [25, 45], [20, 40], [15, 38], [5, 38], [-5, 36]],
    [[-10, 35], [0, 35], [10, 37], [20, 32], [30, 31], [35, 28], [40, 20], [45, 12], [50, 10], [48, 0], [40, -10], [35, -20], [30, -30], [20, -35], [15, -30], [12, -18], [10, -5], [5, 5], [-5, 5], [-15, 10], [-17, 15], [-15, 25]],
    [[40, 68], [55, 70], [70, 72], [90, 75], [110, 75], [130, 72], [150, 70], [160, 65], [160, 60], [140, 55], [130, 45], [125, 40], [120, 35], [115, 25], [108, 18], [105, 10], [100, 8], [95, 15], [90, 20], [85, 20], [80, 15], [75, 10], [72, 20], [65, 25], [60, 25], [55, 28], [50, 30], [45, 30], [40, 35]],
    [[113, -22], [120, -15], [130, -12], [135, -12], [142, -11], [146, -18], [150, -22], [153, -27], [150, -37], [140, -38], [130, -32], [120, -34], [114, -30]],
  ];
  for (const ll of continentsLL) cv.poly(ll.map(([lo, la]) => proj(lo, la)), LAND);
  const places: { name: string; lon: number; lat: number; dx: number; dy: number; a: 'l' | 'c' | 'r' }[] = [
    { name: 'OTTAWA', lon: -75.7, lat: 45.4, dx: 6, dy: -3, a: 'l' },
    { name: 'PORT-AU-PRINCE', lon: -72.3, lat: 18.5, dx: 7, dy: -3, a: 'l' },
    { name: 'MANCHESTER', lon: -2.2, lat: 53.5, dx: -6, dy: -3, a: 'r' },
    { name: 'OSLO', lon: 10.7, lat: 59.9, dx: 0, dy: -10, a: 'c' },
    { name: 'BERLIN', lon: 13.4, lat: 52.5, dx: 7, dy: 2, a: 'l' },
    { name: 'KYIV', lon: 30.5, lat: 50.4, dx: 0, dy: -11, a: 'c' },
    { name: 'KHARKIV', lon: 36.2, lat: 49.9, dx: 0, dy: 8, a: 'c' },
    { name: 'RIYADH', lon: 46.7, lat: 24.7, dx: 0, dy: -10, a: 'c' },
    { name: 'HORMUZ', lon: 56.5, lat: 26.5, dx: 0, dy: 8, a: 'c' },
    { name: 'MUMBAI', lon: 72.9, lat: 19.1, dx: 6, dy: -3, a: 'l' },
    { name: 'SINGAPORE', lon: 103.8, lat: 1.35, dx: 0, dy: 8, a: 'c' },
    { name: 'MANILA', lon: 121, lat: 14.6, dx: 0, dy: 8, a: 'c' },
    { name: 'PYONGYANG', lon: 125.8, lat: 39.0, dx: -6, dy: 8, a: 'r' },
    { name: 'BEIJING', lon: 116.4, lat: 39.9, dx: 0, dy: -11, a: 'c' },
    { name: 'SYDNEY', lon: 151.2, lat: -33.9, dx: 0, dy: -11, a: 'c' },
  ];
  for (const p of places) {
    const [px, py] = proj(p.lon, p.lat);
    cv.disc(px, py, 3, RED);
    drawText(cv, px + p.dx, py + p.dy, p.name, 1, INK, p.a);
  }
  drawText(cv, 16, 508, 'WHERE THE DAY HAPPENED', 1, INK);
}

// ---------- UTC timeline ----------
function drawTimeline(cv: Canvas) {
  cv.rect(0, 522, W, 50, PAPER);
  drawText(cv, 16, 528, 'THE DAY IN UTC', 1, INK);
  const x0 = 120; const x1 = 984; const y = 552;
  cv.hline(x0, y, x1 - x0, INK);
  for (const h of [0, 6, 12, 18, 24]) {
    const tx = x0 + Math.floor((h / 24) * (x1 - x0));
    cv.vline(tx, y - 3, 7, INK);
    drawText(cv, tx, y + 6, h === 0 ? '00' : String(h).padStart(2, '0'), 1, GREY, 'c');
  }
  const events: [number, string, boolean, number][] = [
    // minutes from 00:00 UTC, label, isDue, labelRow (0 upper, 1 lower)
    [136, 'DUTERTE', false, 0], [152, 'HAITI', false, 1], [270, 'RBI', false, 0],
    [775, 'CHORUS*', true, 0], [810, 'JOBS*', true, 1], [1202, 'NROL*', true, 0],
  ];
  for (const [min, label, due, row] of events) {
    const ex = x0 + Math.floor((min / 1440) * (x1 - x0));
    cv.disc(ex, y, 3, due ? GOLD : RED);
    const ly = row === 0 ? 528 : 538;
    cv.vline(ex, ly + 7, y - (ly + 7), GREY);
    drawText(cv, ex, ly, label, 1, INK, 'c');
  }
  drawText(cv, 984, 528, '* DUE TONIGHT', 1, GREY, 'r');
}

// ---------- grid panels ----------
type Story = { head: string; date: string; src: string };
type Panel = { title: string; icon: string; stories: Story[] };
function drawIcon(cv: Canvas, ix: number, iy: number, icon: string, col: [number, number, number]) {
  if (icon === 'flag') {
    cv.rect(ix, iy + 1, 12, 5, C('#2b5ea7')); cv.rect(ix, iy + 6, 12, 5, C('#f2c200'));
  } else if (icon === 'bars') {
    cv.rect(ix + 1, iy + 9, 3, 4, col); cv.rect(ix + 5, iy + 6, 3, 7, col); cv.rect(ix + 9, iy + 2, 3, 11, col);
  } else if (icon === 'gavel') {
    cv.rect(ix + 1, iy + 2, 8, 4, col); cv.line(ix + 3, iy + 6, ix + 11, iy + 13, col);
  } else if (icon === 'ship') {
    cv.tri(ix, iy + 8, ix + 13, iy + 8, ix + 10, iy + 13, col);
    cv.vline(ix + 6, iy + 1, 8, col); cv.tri(ix + 7, iy + 1, ix + 7, iy + 7, ix + 12, iy + 7, col);
  } else if (icon === 'sun') {
    cv.disc(ix + 6, iy + 6, 4, col);
    cv.hline(ix, iy + 6, 3, col); cv.hline(ix + 10, iy + 6, 3, col);
    cv.vline(ix + 6, iy, 3, col); cv.vline(ix + 6, iy + 10, 3, col);
  } else if (icon === 'flame') {
    cv.tri(ix + 6, iy, ix + 11, iy + 9, ix + 1, iy + 9, col);
    cv.tri(ix + 6, iy + 6, ix + 9, iy + 12, ix + 3, iy + 12, C('#e8862e'));
  } else if (icon === 'tower') {
    cv.rect(ix + 3, iy + 3, 7, 10, col); cv.tri(ix + 2, iy + 3, ix + 11, iy + 3, ix + 6, iy - 1, col);
  } else if (icon === 'star') {
    cv.tri(ix + 6, iy, ix + 8, iy + 5, ix + 4, iy + 5, col);
    cv.tri(ix + 6, iy + 13, ix + 8, iy + 8, ix + 4, iy + 8, col);
    cv.tri(ix, iy + 6, ix + 5, iy + 8, ix + 5, iy + 4, col);
    cv.tri(ix + 13, iy + 6, ix + 8, iy + 8, ix + 8, iy + 4, col);
  } else if (icon === 'globe') {
    cv.ring(ix + 6, iy + 6, 6, 2, col); cv.hline(ix + 1, iy + 6, 11, col); cv.vline(ix + 6, iy + 1, 11, col);
  } else if (icon === 'drop') {
    cv.tri(ix + 6, iy, ix + 10, iy + 7, ix + 2, iy + 7, col); cv.disc(ix + 6, iy + 8, 4, col);
  }
}
function drawPanel(cv: Canvas, x: number, y: number, w: number, h: number, p: Panel) {
  cv.rect(x, y, w, h, CARD);
  cv.frame(x, y, w, h, INK);
  cv.rect(x, y, w, 20, NAVY);
  drawText(cv, x + 8, y + 6, p.title, 1, WHITE);
  drawIcon(cv, x + w - 19, y + 3, p.icon, WHITE);
  let cy = y + 28;
  for (const st of p.stories) {
    const lines = wrapText(st.head, w - 16, 1);
    for (const ln of lines) { drawText(cv, x + 8, cy, ln, 1, INK); cy += 9; }
    drawText(cv, x + 8, cy, st.date, 1, RED);
    if (st.src !== '') drawText(cv, x + 8 + textWidth(st.date, 1) + 6, cy, '- ' + st.src, 1, GREY);
    cy += 19;
  }
}
function drawGrid(cv: Canvas) {
  const panels: Panel[] = [
    { title: 'UKRAINE', icon: 'flag', stories: [
      { head: 'DAY OF MOURNING, 13 DEAD', date: '4 DEC', src: 'KLITSCHKO' },
      { head: 'MALL HIT, 4 DEAD', date: '3 DEC', src: 'KYIV ADMIN' },
      { head: 'KHARKIV BUS STATION, 6 DEAD', date: '3 DEC', src: 'KHARKIV CITY' },
    ] },
    { title: 'MARKETS', icon: 'bars', stories: [
      { head: 'RBI HIKES 50BP TO 6%', date: '4 DEC', src: 'REUTERS' },
      { head: 'BITCOIN DOWN ABOUT 14%', date: '3 DEC', src: '' },
      { head: '3,000 BILLIONAIRES NOW', date: '2 DEC', src: '' },
    ] },
    { title: 'LAW & NOBEL', icon: 'gavel', stories: [
      { head: 'SARA DUTERTE TESTIFIES', date: '4 DEC', src: 'REUTERS' },
      { head: 'NOBEL CHAIR OUSTED', date: '3 DEC', src: 'REUTERS' },
      { head: 'RESSA AT DUTERTE TRIAL', date: '3 DEC', src: '' },
    ] },
    { title: 'MIDDLE EAST', icon: 'ship', stories: [
      { head: 'HORMUZ: 21 ATTACKS IN 50 DAYS', date: '4 DEC', src: 'REUTERS' },
      { head: 'SYRIA NAVY CHIEF KILLED', date: '3 DEC', src: 'BBC' },
      { head: 'DEBRIS OVER RIYADH', date: '3 DEC', src: '' },
    ] },
    { title: 'CLIMATE', icon: 'sun', stories: [
      { head: 'EU WEATHER COST 112BN EUR', date: '4 DEC', src: 'GUARDIAN' },
      { head: 'CANADA DROPS 2030 GOAL', date: '3 DEC', src: 'CANADIAN PRESS' },
      { head: 'RECORD EL NINO PEAKS', date: '3 DEC', src: '' },
    ] },
    { title: 'ASIA-PACIFIC', icon: 'flame', stories: [
      { head: 'JURONG SILO FIRE, 7 HURT', date: '4 DEC', src: '' },
      { head: 'SYDNEY HEATWAVE, 39°C', date: '4 DEC', src: '' },
      { head: "WOOLWORTHS 'FAKE DISCOUNTS'", date: '4 DEC', src: 'FEDERAL COURT' },
    ] },
    { title: 'BRITAIN & EUROPE', icon: 'tower', stories: [
      { head: 'CO-OP LIVE EVACUATED', date: '4 DEC', src: '' },
      { head: 'BERLIN SENDS MISSILES', date: '3 DEC', src: '' },
      { head: 'GLASGOW LNG TERMINAL', date: '2 DEC', src: '' },
    ] },
    { title: 'THE AMERICAS', icon: 'star', stories: [
      { head: 'SALVADOR TROOPS TAKE HAITI PORT', date: '4 DEC', src: '02:32 UTC' },
      { head: 'TRUMP SIGNS PERMITS BILL', date: '3 DEC', src: '' },
      { head: "RUBIO: RUSSIA 'NOT SERIOUS'", date: '3 DEC', src: '' },
    ] },
    { title: 'THE WORLD', icon: 'globe', stories: [
      { head: 'SUDAN CEASEFIRE IN 60-90 DAYS', date: '3 DEC', src: 'RUBIO' },
      { head: 'LA FLOODS', date: '3 DEC', src: '' },
      { head: 'POPE CONDEMNS SETTLER ATTACKS', date: '2 DEC', src: '' },
    ] },
    { title: 'ENERGY', icon: 'drop', stories: [
      { head: 'OIL JUMPS 5% ON HORMUZ', date: '1 DEC', src: 'REUTERS' },
      { head: 'BRENT CRUDE NEAR $96', date: '3 DEC', src: '' },
      { head: 'KEYSTONE XL PUSHED', date: '3 DEC', src: '' },
    ] },
  ];
  const cw = 192; const ch = 153;
  for (let i = 0; i < panels.length; i++) {
    const col = i % 5; const row = Math.floor(i / 5);
    drawPanel(cv, 16 + col * (cw + 8), 572 + row * (ch + 8), cw, ch, panels[i]);
  }
}

// ---------- also / due / footer ----------
function drawAlso(cv: Canvas) {
  drawText(cv, 16, 894, 'ALSO', 1, RED);
  const items = 'EX-SYRIA COMMANDER EXTRADITED (3 DEC) • EPSTEIN FILES BILL (2 DEC) • SPAIN VOTES (2 DEC) • GLASGOW LNG TERMINAL (2 DEC) • INDIA: RAJYA SABHA VOTE (3 DEC) • CHESS GAME 8: SINDAROV VS GUKESH (3 DEC)';
  const lines = wrapText(items, 992 - 52, 1);
  let cy = 894;
  for (const ln of lines) { drawText(cv, 64, cy, ln, 1, INK); cy += 10; }
}
function drawDue(cv: Canvas) {
  cv.rect(0, 924, W, 32, DUEBG);
  const s = 'STILL TO COME TODAY (UTC): FALCON 9 CHORUS 12:55 • US JOBS REPORT 13:30 • CHESS GAME 9 14:00 • BOLTON SENTENCE 14:30 • FALCON 9 NROL-132 20:02';
  const lines = wrapText(s, 992, 1);
  let cy = 932;
  for (const ln of lines) { drawText(cv, 16, cy, ln, 1, INK); cy += 10; }
}
function drawFooter(cv: Canvas) {
  cv.rect(0, 956, W, 68, NAVY);
  const s = "THIS PAGE SUMS UP THE NEWS CYCLE INTO THE AFTERNOON OF FRIDAY 4 DEC 2026. FIRST REPORTED ON 4 DEC: KIM'S RETURN (KCNA), RBI 50BP HIKE, SARA DUTERTE TESTIFIES, KYIV DAY OF MOURNING, HORMUZ FEATURE, EU 112BN WEATHER COST, CO-OP LIVE EVACUATION, JURONG FIRE, WOOLWORTHS RULING, SYDNEY HEATWAVE, HAITI PORT. THE REST FIRST REPORTED 1-3 DEC; EACH IS DATED ABOVE. DISPUTED CAUSES ARE MARKED AS SUCH.";
  const lines = wrapText(s, 992, 1);
  let cy = 964;
  for (const ln of lines) { drawText(cv, 16, cy, ln, 1, C('#e8e4d8')); cy += 10; }
  drawText(cv, 16, cy + 2, 'SOURCES: REUTERS, AP, BBC, KCNA, PNA, UNTV, GUARDIAN, CANADIAN PRESS - DRAWN BY HAND IN CODE - NO PHOTOGRAPHS', 1, GOLD);
}

// ---------- main ----------
function main() {
  const cv = new Canvas(W, H);
  cv.rect(0, 0, W, H, PAPER);
  drawMasthead(cv);
  drawHero(cv);
  drawKim(cv);
  drawMap(cv);
  drawTimeline(cv);
  drawGrid(cv);
  drawAlso(cv);
  drawDue(cv);
  drawFooter(cv);
  const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'entry.png'), encodePNG(W, H, cv.buf));
}
main();
