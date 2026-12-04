// The World Today — Friday 4 December 2026
// makefun anchor bb341541b5ee4c1020bf0b7262e10d471da3886e round 34513216
// Hand-drawn newspaper page. Pure Node 22, no dependencies, no network.
// Writes a deterministic 1024x1024 PNG to $MAKEFUN_OUTPUT_DIR/entry.png.
import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;
const px3 = new Uint8Array(W * H * 3);

// ---------- palette ----------
const PAPER: number[] = [247, 242, 231];
const INK: number[] = [26, 26, 26];
const WHITE: number[] = [255, 253, 246];
const RED: number[] = [179, 32, 44];
const NAVY: number[] = [11, 30, 51];
const GOLD: number[] = [201, 150, 46];
const LINE: number[] = [201, 191, 168];

// ---------- deterministic pseudo-random (fixed seed) ----------
let seed = 123456789;
function rnd(): number {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
}

// ---------- pixel primitives ----------
function fill(x: number, y: number, w: number, h: number, c: number[]): void {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(W, Math.ceil(x + w));
  const y1 = Math.min(H, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) {
    let o = (yy * W + x0) * 3;
    for (let xx = x0; xx < x1; xx++) {
      px3[o] = c[0];
      px3[o + 1] = c[1];
      px3[o + 2] = c[2];
      o += 3;
    }
  }
}

function px(x: number, y: number, c: number[]): void {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  if (xi < 0 || xi >= W || yi < 0 || yi >= H) return;
  const o = (yi * W + xi) * 3;
  px3[o] = c[0];
  px3[o + 1] = c[1];
  px3[o + 2] = c[2];
}

function vgrad(x: number, y: number, w: number, h: number, c1: number[], c2: number[]): void {
  for (let i = 0; i < h; i++) {
    const t = h <= 1 ? 0 : i / (h - 1);
    const c = [
      Math.round(c1[0] + (c2[0] - c1[0]) * t),
      Math.round(c1[1] + (c2[1] - c1[1]) * t),
      Math.round(c1[2] + (c2[2] - c1[2]) * t),
    ];
    fill(x, y + i, w, 1, c);
  }
}

function line(x0: number, y0: number, x1: number, y1: number, c: number[]): void {
  // Integer Bresenham on ROUNDED endpoints: float dx/dy with rounded targets
  // can overshoot one axis and never terminate (found in worldMap testing).
  let x = Math.round(x0);
  let y = Math.round(y0);
  const tx = Math.round(x1);
  const ty = Math.round(y1);
  const dx = Math.abs(tx - x);
  const dy = -Math.abs(ty - y);
  const sx = x < tx ? 1 : -1;
  const sy = y < ty ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    px(x, y, c);
    if (x === tx && y === ty) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

function circle(cx: number, cy: number, r: number, c: number[], filled = true): void {
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      const d = x * x + y * y;
      if (filled ? d <= r * r : d <= r * r && d >= (r - 1) * (r - 1)) px(cx + x, cy + y, c);
    }
  }
}

function fillPoly(pts: number[][], c: number[]): void {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minY = Math.min(minY, p[1]);
    maxY = Math.max(maxY, p[1]);
  }
  for (let y = Math.ceil(minY); y <= maxY; y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        const t = (y - a[1]) / (b[1] - a[1]);
        xs.push(a[0] + t * (b[0] - a[0]));
      }
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const x0 = Math.ceil(xs[k]);
      const x1 = Math.floor(xs[k + 1]);
      if (x1 >= x0) fill(x0, y, x1 - x0 + 1, 1, c);
    }
  }
}

// ---------- 5x7 bitmap font (uppercase + digits + punctuation) ----------
const FONT: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 27, 17],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  "0": [14, 17, 19, 21, 25, 17, 14],
  "1": [4, 12, 4, 4, 4, 4, 14],
  "2": [14, 17, 1, 6, 8, 16, 31],
  "3": [31, 2, 4, 2, 1, 17, 14],
  "4": [2, 6, 10, 18, 31, 2, 2],
  "5": [31, 16, 30, 1, 1, 17, 14],
  "6": [6, 8, 16, 30, 17, 17, 14],
  "7": [31, 1, 2, 4, 8, 8, 8],
  "8": [14, 17, 17, 14, 17, 17, 14],
  "9": [14, 17, 17, 15, 1, 2, 12],
  " ": [0, 0, 0, 0, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 12, 12],
  ",": [0, 0, 0, 0, 12, 4, 8],
  ":": [0, 12, 12, 0, 12, 12, 0],
  ";": [0, 12, 12, 0, 12, 4, 8],
  "!": [4, 4, 4, 4, 4, 0, 4],
  "?": [14, 17, 1, 6, 4, 0, 4],
  "'": [4, 4, 8, 0, 0, 0, 0],
  '"': [10, 10, 0, 0, 0, 0, 0],
  "-": [0, 0, 0, 14, 0, 0, 0],
  "(": [2, 4, 8, 8, 8, 4, 2],
  ")": [8, 4, 2, 2, 2, 4, 8],
  "/": [1, 2, 2, 4, 8, 8, 16],
  "%": [25, 26, 2, 4, 8, 11, 19],
  $: [4, 15, 20, 14, 5, 30, 4],
  "&": [12, 18, 20, 8, 21, 18, 13],
  "+": [0, 4, 4, 31, 4, 4, 0],
  "=": [0, 0, 31, 0, 31, 0, 0],
  "*": [0, 21, 14, 31, 14, 21, 0],
  "#": [10, 10, 31, 10, 31, 10, 10],
  "@": [14, 17, 23, 21, 22, 16, 14],
  _: [0, 0, 0, 0, 0, 0, 31],
  "[": [14, 8, 8, 8, 8, 8, 14],
  "]": [14, 2, 2, 2, 2, 2, 14],
  "<": [2, 4, 8, 16, 8, 4, 2],
  ">": [8, 4, 2, 1, 2, 4, 8],
  "·": [0, 0, 0, 12, 12, 0, 0],
};

function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}

function drawText(s: string, x: number, y: number, scale: number, c: number[], bold = false): void {
  const up = s.toUpperCase();
  let cx = x;
  for (const ch of up) {
    const g = FONT[ch] || FONT[" "];
    for (let r = 0; r < 7; r++) {
      const row = g[r];
      for (let col = 0; col < 5; col++) {
        if ((row >> (4 - col)) & 1) {
          fill(cx + col * scale, y + r * scale, scale, scale, c);
          if (bold) fill(cx + col * scale + 1, y + r * scale, scale, scale, c);
        }
      }
    }
    cx += 6 * scale;
  }
}

function drawCentered(s: string, cx: number, y: number, scale: number, c: number[], bold = false): void {
  drawText(s, cx - Math.floor(textWidth(s, scale) / 2), y, scale, c, bold);
}

// Brief line: main text in ink, date in bold red right after it.
function drawDated(main: string, date: string, x: number, y: number): void {
  drawText(main, x, y, 1, INK);
  drawText(date, x + textWidth(main, 1) + 6, y, 1, RED, true);
}

// ---------- masthead ----------
function masthead(): void {
  fill(0, 0, W, 76, PAPER);
  drawCentered("THE WORLD TODAY", 512, 6, 5, INK, true);
  fill(8, 48, 1008, 2, INK);
  drawCentered("FRIDAY 4 DECEMBER 2026 · THE DAY IN ONE PICTURE", 512, 55, 2, INK);
  fill(8, 73, 1008, 2, INK);
}

// ---------- hero: Tianjin night cruise, Kim–Xi farewell ----------
function hero(): void {
  const x0 = 8;
  const y0 = 76;
  const w = 1008;
  // night sky
  vgrad(x0, y0, w, 224, [10, 28, 51], [22, 69, 110]);
  // stars (deterministic)
  for (let i = 0; i < 90; i++) {
    const sx = x0 + 6 + rnd() * (w - 12);
    const sy = y0 + 6 + rnd() * 165;
    px(sx, sy, rnd() > 0.75 ? [242, 233, 201] : [220, 232, 244]);
    if (rnd() > 0.8) px(sx + 1, sy, [220, 232, 244]);
  }
  // moon
  circle(918, 122, 30, [29, 74, 112]);
  circle(918, 122, 24, [242, 233, 201]);
  circle(910, 116, 4, [216, 203, 160]);
  circle(926, 130, 3, [216, 203, 160]);
  // Tianjin Eye ferris wheel
  const wx = 178;
  const wy = 208;
  const wr = 55;
  circle(wx, wy, wr, [143, 180, 214], false);
  circle(wx, wy, wr - 6, [143, 180, 214], false);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    line(wx, wy, wx + Math.cos(a) * wr, wy + Math.sin(a) * wr, [143, 180, 214]);
  }
  circle(wx, wy, 5, [242, 233, 201]);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4 + Math.PI / 8;
    circle(wx + Math.cos(a) * wr, wy + Math.sin(a) * wr, 3, GOLD);
  }
  line(wx - 4, wy + wr, wx - 14, 300, [13, 21, 38]);
  line(wx + 4, wy + wr, wx + 14, 300, [13, 21, 38]);
  // skyline silhouettes
  const towers: number[][] = [
    [30, 40, 42], [80, 28, 60], [250, 30, 58], [290, 38, 40], [340, 26, 48],
    [380, 34, 46], [430, 28, 60], [470, 40, 38], [520, 30, 52], [570, 36, 44],
    [620, 28, 58], [660, 34, 40], [700, 36, 55], [745, 30, 38], [785, 44, 62],
    [840, 28, 44], [880, 36, 30], [925, 40, 50], [975, 30, 36],
  ];
  for (const t of towers) {
    fill(t[0], 300 - t[2], t[1], t[2], [13, 21, 38]);
    const nw = Math.floor(t[1] / 10);
    const nh = Math.floor(t[2] / 12);
    for (let wi = 0; wi < nw; wi++) {
      for (let hi = 0; hi < nh; hi++) {
        if (rnd() > 0.45) fill(t[0] + 4 + wi * 10, 300 - t[2] + 5 + hi * 12, 3, 4, [242, 201, 110]);
      }
    }
  }
  // Haihe river
  vgrad(x0, 300, w, 36, [14, 58, 82], [10, 36, 56]);
  for (let i = 0; i < 26; i++) {
    const ry = 302 + Math.floor(rnd() * 32);
    const rx = x0 + 10 + rnd() * (w - 120);
    const rl = 20 + rnd() * 90;
    fill(rx, ry, rl, 1, rnd() > 0.5 ? [201, 150, 46] : [180, 205, 225]);
  }
  // cruise boat with red lanterns
  fillPoly([[430, 302], [620, 302], [600, 328], [450, 328]], [16, 20, 24]);
  fill(455, 282, 140, 20, [245, 233, 200]);
  for (let i = 0; i < 7; i++) fill(462 + i * 19, 288, 10, 8, [30, 40, 55]);
  fill(450, 300, 150, 3, RED);
  line(525, 282, 525, 256, [16, 20, 24]);
  fillPoly([[525, 256], [545, 262], [525, 268]], RED);
  for (const lx of [470, 520, 570]) {
    circle(lx, 276, 8, [232, 145, 58]);
    circle(lx, 276, 5, RED);
  }
  // boat reflections
  fill(470, 330, 120, 2, [201, 150, 46]);
  fill(500, 333, 70, 1, [242, 201, 110]);
  // caption band
  fill(x0, 336, w, 56, NAVY);
  fill(x0, 336, w, 2, GOLD);
  drawText("KIM HEADS HOME", 20, 344, 3, GOLD, true);
  drawText("NORTH KOREA'S LEADER ENDS FIRST STATE VISIT TO CHINA IN 44 YEARS - BEIJING AND TIANJIN, 1-3 DEC", 20, 370, 1, WHITE);
  drawText("KCNA: BACK IN PYONGYANG BY TRAIN EARLY 4 DEC · NO DENUCLEARISATION IN EITHER STATEMENT", 20, 382, 1, [200, 214, 226]);
  drawText("TIANJIN · HAIHE RIVER · NIGHT CRUISE, 2 DEC", 1016 - textWidth("TIANJIN · HAIHE RIVER · NIGHT CRUISE, 2 DEC", 1) - 12, 82, 1, [157, 184, 204]);
}

// ---------- world map ----------
function ll(lon: number, lat: number): [number, number] {
  return [8 + ((lon + 180) / 360) * 1008, 396 + ((80 - lat) / 140) * 120];
}

const CONTINENTS: number[][][] = [
  [[-168, 66], [-145, 70], [-125, 71], [-110, 73], [-95, 80], [-85, 76], [-75, 72], [-65, 62], [-55, 52], [-60, 47], [-70, 42], [-75, 35], [-80, 26], [-85, 20], [-95, 16], [-105, 20], [-115, 28], [-125, 40], [-125, 49], [-135, 58], [-155, 58], [-168, 66]],
  [[-79, 9], [-72, 11], [-62, 9], [-52, 5], [-44, -3], [-35, -8], [-40, -20], [-48, -27], [-58, -35], [-65, -45], [-70, -52], [-73, -40], [-72, -25], [-77, -12], [-80, -3], [-79, 9]],
  [[-17, 15], [-16, 25], [-10, 31], [-5, 35], [3, 37], [10, 37], [20, 32], [30, 31], [35, 28], [40, 20], [43, 12], [48, 11], [51, 10], [44, 0], [40, -10], [35, -20], [30, -28], [20, -35], [15, -30], [12, -18], [10, -5], [9, 4], [0, 6], [-8, 5], [-17, 15]],
  [[-10, 36], [-9, 38], [-9, 43], [-2, 44], [0, 46], [3, 43], [7, 44], [10, 44], [12, 45], [14, 45], [18, 40], [19, 42], [23, 40], [26, 38], [28, 41], [30, 36], [28, 41], [24, 45], [20, 44], [16, 44], [12, 44], [8, 44], [5, 43], [0, 43], [-2, 37], [-6, 36], [-10, 36]],
  [[40, 68], [60, 70], [80, 72], [100, 75], [120, 73], [140, 72], [160, 69], [175, 66], [170, 60], [160, 55], [150, 60], [140, 45], [135, 35], [130, 33], [126, 38], [122, 38], [120, 30], [118, 24], [112, 20], [108, 10], [104, 2], [100, 8], [96, 15], [92, 20], [88, 22], [84, 18], [80, 8], [76, 10], [72, 20], [68, 24], [62, 25], [56, 26], [50, 29], [48, 30], [44, 28], [42, 20], [40, 15], [38, 25], [36, 33], [34, 36], [30, 36], [40, 68]],
  [[113, -22], [114, -28], [115, -33], [118, -35], [124, -33], [129, -32], [132, -32], [135, -35], [138, -35], [140, -38], [142, -39], [145, -38], [147, -39], [150, -37], [150, -30], [153, -27], [153, -24], [150, -22], [146, -19], [142, -15], [142, -11], [140, -17], [136, -15], [135, -12], [132, -12], [130, -13], [126, -14], [122, -14], [118, -20], [113, -22]],
];

function mapDot(lon: number, lat: number, label: string, anchor: string): void {
  const [x, y] = ll(lon, lat);
  circle(x, y, 5, WHITE);
  circle(x, y, 4, RED);
  const w = textWidth(label, 1);
  let lx = x + 8;
  let ly = y - 3;
  if (anchor === "l") lx = x - 8 - w;
  if (anchor === "rd") {
    lx = x + 8;
    ly = y + 5;
  }
  if (anchor === "ld") {
    lx = x - 8 - w;
    ly = y + 5;
  }
  drawText(label, lx, ly, 1, INK, true);
}

function worldMap(): void {
  fill(8, 392, 1008, 128, [221, 231, 236]);
  for (const cont of CONTINENTS) {
    const xy = cont.map((p) => ll(p[0], p[1]));
    fillPoly(xy, [169, 191, 160]);
    for (let i = 0; i < xy.length; i++) {
      const a = xy[i];
      const b = xy[(i + 1) % xy.length];
      line(a[0], a[1], b[0], b[1], [125, 154, 120]);
    }
  }
  // unlabeled dots
  const extra: number[][] = [
    [-0.1, 51.5], [2.3, 49], [37, 56], [39, 9], [32, 15], [85, 28], [96, 17],
    [-16, 18], [90, 24], [21, 52], [18, 59], [-78, 0], [-79, 44], [149, -35],
  ];
  for (const e of extra) {
    const [x, y] = ll(e[0], e[1]);
    circle(x, y, 3, WHITE);
    circle(x, y, 2, [120, 60, 60]);
  }
  mapDot(116, 40, "BEIJING", "l");
  mapDot(127, 37, "SEOUL", "r");
  mapDot(30, 50, "KYIV", "r");
  mapDot(34, 31, "GAZA", "rd");
  mapDot(47, 25, "RIYADH", "r");
  mapDot(77, 29, "DELHI", "r");
  mapDot(6, 46, "GENEVA", "l");
  mapDot(11, 60, "OSLO", "l");
  mapDot(-99, 19, "MEXICO CITY", "r");
  mapDot(33, 40, "ANKARA", "rd");
  mapDot(37, -1, "NAIROBI", "r");
  mapDot(107, -6, "JAKARTA", "r");
  drawText("WHERE THE DAY HAPPENED", 16, 502, 1, INK, true);
}

// ---------- UTC day-part timeline ----------
function timeline(): void {
  const y0 = 520;
  const blocks = [
    { label: "00-06 · ASIA NIGHT", event: "KIM TRAIN HOME (4 DEC)", tint: [247, 242, 231] },
    { label: "06-12 · EUROPE MORNING", event: "KYIV MALL LEADS PAPERS (3 DEC)", tint: [238, 232, 218] },
    { label: "12-18 · WASHINGTON", event: "SENATE GRILLS HUANG (3 DEC)", tint: [247, 242, 231] },
    { label: "18-24 · AMERICAS EVENING", event: "CHESS DRAW IN GENEVA (3 DEC)", tint: [238, 232, 218] },
  ];
  for (let i = 0; i < 4; i++) {
    const bx = 8 + i * 252;
    fill(bx, y0, 252, 46, blocks[i].tint);
    if (i > 0) fill(bx, y0, 1, 46, LINE);
    drawText(blocks[i].label, bx + 10, y0 + 8, 1, INK, true);
    drawText(blocks[i].event, bx + 10, y0 + 26, 1, INK);
  }
  fill(8, y0, 1008, 1, LINE);
  fill(8, y0 + 45, 1008, 1, LINE);
}

// ---------- 12 scene painters (56x56 boxes) ----------
function sceneUkraine(x: number, y: number): void {
  fill(x, y, 56, 56, [207, 216, 227]);
  fillPoly([[x + 8, y + 52], [x + 8, y + 22], [x + 20, y + 14], [x + 28, y + 20], [x + 36, y + 12], [x + 48, y + 22], [x + 48, y + 52]], [120, 118, 112]);
  fillPoly([[x + 28, y + 20], [x + 36, y + 12], [x + 40, y + 18]], [232, 120, 40]);
  circle(x + 18, y + 10, 4, [150, 150, 145]);
  circle(x + 24, y + 6, 3, [170, 170, 165]);
  fill(x + 14, y + 30, 6, 6, [40, 40, 40]);
  fill(x + 34, y + 30, 6, 6, [40, 40, 40]);
  fill(x + 14, y + 42, 6, 6, [40, 40, 40]);
  fill(x + 34, y + 42, 6, 6, [40, 40, 40]);
  fill(x + 40, y + 46, 12, 8, WHITE);
  fill(x + 44, y + 47, 2, 6, RED);
  fill(x + 42, y + 49, 6, 2, RED);
}

function sceneGaza(x: number, y: number): void {
  fill(x, y, 56, 56, [242, 227, 194]);
  circle(x + 44, y + 10, 6, [232, 180, 60]);
  fill(x, y + 36, 56, 20, [58, 124, 168]);
  fillPoly([[x + 6, y + 40], [x + 16, y + 24], [x + 26, y + 40]], [232, 224, 200]);
  fillPoly([[x + 24, y + 40], [x + 34, y + 24], [x + 44, y + 40]], [222, 212, 184]);
  line(x + 6, y + 40, x + 26, y + 40, [120, 100, 70]);
  line(x + 24, y + 40, x + 44, y + 40, [120, 100, 70]);
  fill(x, y + 44, 56, 2, [240, 244, 248]);
  fill(x, y + 50, 56, 2, [240, 244, 248]);
}

function sceneMideast(x: number, y: number): void {
  fill(x, y, 56, 56, [230, 211, 163]);
  fill(x + 6, y + 26, 10, 26, [60, 55, 48]);
  fill(x + 20, y + 18, 12, 34, [60, 55, 48]);
  fill(x + 36, y + 30, 10, 22, [60, 55, 48]);
  fill(x + 8, y + 30, 3, 3, [242, 201, 110]);
  fill(x + 23, y + 24, 3, 3, [242, 201, 110]);
  line(x + 8, y + 12, x + 44, y + 30, WHITE);
  circle(x + 46, y + 31, 4, [232, 120, 40]);
  circle(x + 46, y + 31, 2, [242, 201, 110]);
  fill(x, y + 52, 56, 4, [200, 175, 120]);
}

function sceneIndia(x: number, y: number): void {
  fill(x, y, 56, 56, [220, 233, 245]);
  fill(x + 10, y + 40, 36, 12, [201, 106, 30]);
  circle(x + 28, y + 40, 13, [201, 106, 30]);
  fill(x + 22, y + 26, 12, 4, [201, 106, 30]);
  fill(x + 14, y + 44, 3, 8, WHITE);
  fill(x + 26, y + 44, 3, 8, WHITE);
  fill(x + 38, y + 44, 3, 8, WHITE);
  fill(x + 44, y + 8, 10, 4, [255, 153, 51]);
  fill(x + 44, y + 12, 10, 4, WHITE);
  fill(x + 44, y + 16, 10, 4, [19, 136, 8]);
  circle(x + 49, y + 14, 2, [6, 60, 120]);
  line(x + 44, y + 8, x + 44, y + 22, [60, 60, 60]);
}

function sceneNvidia(x: number, y: number): void {
  fill(x, y, 56, 56, [20, 32, 26]);
  fill(x + 12, y + 12, 32, 32, [46, 163, 107]);
  fill(x + 20, y + 20, 16, 16, [20, 90, 60]);
  for (let i = 0; i < 4; i++) {
    fill(x + 16 + i * 8, y + 8, 3, 4, [200, 220, 205]);
    fill(x + 16 + i * 8, y + 44, 3, 4, [200, 220, 205]);
    fill(x + 8, y + 16 + i * 8, 4, 3, [200, 220, 205]);
    fill(x + 44, y + 16 + i * 8, 4, 3, [200, 220, 205]);
  }
  drawText("NV", x + 23, y + 25, 1, WHITE, true);
}

function sceneMarkets(x: number, y: number): void {
  fill(x, y, 56, 56, WHITE);
  line(x + 8, y + 48, x + 8, y + 8, INK);
  line(x + 8, y + 48, x + 50, y + 48, INK);
  line(x + 12, y + 16, x + 22, y + 22, RED);
  line(x + 22, y + 22, x + 32, y + 30, RED);
  line(x + 32, y + 30, x + 44, y + 44, RED);
  circle(x + 42, y + 14, 10, GOLD);
  circle(x + 42, y + 14, 7, [242, 201, 110]);
  drawText("B", x + 39, y + 11, 1, [120, 80, 10], true);
}

function sceneChess(x: number, y: number): void {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      fill(x + 4 + c * 12, y + 4 + r * 12, 12, 12, (r + c) % 2 === 0 ? [232, 224, 200] : [58, 58, 58]);
    }
  }
  circle(x + 22, y + 22, 7, WHITE);
  fill(x + 19, y + 12, 6, 3, WHITE);
  circle(x + 34, y + 34, 7, [30, 30, 30]);
  fill(x + 31, y + 24, 6, 3, [30, 30, 30]);
}

function sceneClimate(x: number, y: number): void {
  fill(x, y, 56, 56, [253, 238, 201]);
  circle(x + 18, y + 18, 10, [232, 180, 60]);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    line(x + 18 + Math.cos(a) * 13, y + 18 + Math.sin(a) * 13, x + 18 + Math.cos(a) * 18, y + 18 + Math.sin(a) * 18, [232, 180, 60]);
  }
  fill(x + 38, y + 12, 6, 28, WHITE);
  fill(x + 37, y + 11, 8, 2, [120, 120, 120]);
  circle(x + 41, y + 44, 7, RED);
  fill(x + 39, y + 24, 4, 18, RED);
  fill(x, y + 52, 56, 4, [200, 120, 60]);
}

function sceneQuakes(x: number, y: number): void {
  fill(x, y, 56, 56, [216, 203, 178]);
  line(x + 4, y + 10, x + 14, y + 14, RED);
  line(x + 14, y + 14, x + 20, y + 8, RED);
  line(x + 20, y + 8, x + 30, y + 14, RED);
  line(x + 30, y + 14, x + 40, y + 10, RED);
  line(x + 40, y + 10, x + 50, y + 14, RED);
  fillPoly([[x + 8, y + 52], [x + 12, y + 26], [x + 22, y + 30], [x + 20, y + 52]], [138, 122, 102]);
  fillPoly([[x + 30, y + 52], [x + 34, y + 30], [x + 44, y + 26], [x + 46, y + 52]], [120, 106, 88]);
  line(x + 4, y + 52, x + 14, y + 48, [60, 50, 40]);
  line(x + 14, y + 48, x + 24, y + 52, [60, 50, 40]);
  line(x + 24, y + 52, x + 36, y + 47, [60, 50, 40]);
  line(x + 36, y + 47, x + 52, y + 52, [60, 50, 40]);
}

function sceneNobel(x: number, y: number): void {
  fill(x, y, 56, 56, [245, 236, 215]);
  fillPoly([[x + 20, y + 4], [x + 26, y + 4], [x + 30, y + 16], [x + 24, y + 16]], RED);
  fillPoly([[x + 30, y + 4], [x + 36, y + 4], [x + 32, y + 16], [x + 26, y + 16]], [47, 93, 138]);
  circle(x + 28, y + 34, 14, GOLD);
  circle(x + 28, y + 34, 10, [242, 201, 110]);
  drawText("N", x + 25, y + 31, 1, [120, 80, 10], true);
  for (let k = 0; k < 5; k++) {
    circle(x + 10 + k * 2, y + 50 - Math.abs(k - 2) * 2, 1, [60, 120, 60]);
    circle(x + 46 - k * 2, y + 50 - Math.abs(k - 2) * 2, 1, [60, 120, 60]);
  }
}

function sceneScience(x: number, y: number): void {
  fill(x, y, 56, 56, [30, 58, 47]);
  drawText("Z(S)=0", x + 8, y + 12, 1, WHITE);
  drawText("$1M", x + 12, y + 30, 2, GOLD, true);
  line(x + 8, y + 48, x + 48, y + 48, WHITE);
}

function sceneWorld(x: number, y: number): void {
  fill(x, y, 56, 56, [220, 233, 245]);
  circle(x + 28, y + 28, 20, [58, 124, 168]);
  circle(x + 22, y + 22, 6, [110, 170, 110]);
  circle(x + 34, y + 34, 5, [110, 170, 110]);
  circle(x + 36, y + 20, 4, [110, 170, 110]);
  fill(x + 6, y + 50, 4, 6, [90, 70, 50]);
  fill(x + 46, y + 50, 4, 6, [90, 70, 50]);
  fill(x + 6, y + 48, 44, 3, [90, 70, 50]);
  fillPoly([[x + 10, y + 48], [x + 22, y + 42], [x + 10, y + 42]], RED);
}

// ---------- story grid ----------
function panel(
  x: number,
  y: number,
  title: string,
  band: number[],
  icon: (x: number, y: number) => void,
  a: string, ad: string,
  b: string, bd: string,
  c: string, cd: string,
): void {
  fill(x, y, 244, 118, WHITE);
  fill(x, y, 244, 1, LINE);
  fill(x, y + 117, 244, 1, LINE);
  fill(x, y, 1, 118, LINE);
  fill(x + 243, y, 1, 118, LINE);
  fill(x, y, 244, 20, band);
  drawText(title, x + 8, y + 4, 2, WHITE, true);
  icon(x + 6, y + 26);
  drawDated(a, ad, x + 70, y + 32);
  drawDated(b, bd, x + 70, y + 46);
  drawDated(c, cd, x + 6, y + 92);
  fill(x + 6, y + 108, 232, 2, band);
}

function grid(): void {
  const rows = [
    [
      { t: "UKRAINE", band: [47, 93, 138], icon: sceneUkraine, a: "KYIV MALL HIT, 4 DEAD", ad: "3 DEC", b: "BERLIN SENDS MISSILES", bd: "3 DEC", c: "RUBIO: RUSSIA 'NOT SERIOUS'", cd: "3 DEC" },
      { t: "GAZA", band: [138, 109, 47], icon: sceneGaza, a: "US TO SEND 500 TROOPS", ad: "3 DEC", b: "ISF PLAN APPROVED", bd: "3 DEC", c: "UN: POSSIBLE CRIMES IN LEBANON", cd: "3 DEC" },
      { t: "MIDDLE EAST", band: [160, 58, 42], icon: sceneMideast, a: "NAVAL CHIEF KILLED", ad: "4 DEC", b: "DEBRIS OVER RIYADH", bd: "3 DEC", c: "EX-SYRIA COMMANDER EXTRADITED", cd: "3 DEC" },
      { t: "INDIA", band: [201, 106, 30], icon: sceneIndia, a: "WOMEN'S BILLS PASS", ad: "3 DEC", b: "DELIMITATION BILL OK", bd: "3 DEC", c: "CAT 2026 ANSWER KEY OUT", cd: "4 DEC" },
    ],
    [
      { t: "TECH · NVIDIA", band: [31, 122, 92], icon: sceneNvidia, a: "HUANG: CHIPS SMUGGLED", ad: "3 DEC", b: "SENATE GRILLS HUANG", bd: "3 DEC", c: "CHINA TO ENGAGE BOTH PARTIES", cd: "4 DEC" },
      { t: "MARKETS", band: [122, 31, 61], icon: sceneMarkets, a: "BITCOIN DOWN ABOUT 14%", ad: "3 DEC", b: "3,000 BILLIONAIRES NOW", bd: "2 DEC", c: "RBI POLICY DECISION DUE TODAY", cd: "4 DEC" },
      { t: "CHESS", band: [51, 51, 51], icon: sceneChess, a: "GUKESH DRAWS GAME 7", ad: "3 DEC", b: "SINDAROV HOLDS ON", bd: "3 DEC", c: "WORLD TITLE RACE AT HALFWAY", cd: "3 DEC" },
      { t: "CLIMATE", band: [166, 124, 0], icon: sceneClimate, a: "RECORD EL NINO PEAKS", ad: "3 DEC", b: "CARNEY DROPS 2030 GOAL", bd: "4 DEC", c: "GERMAN EV SALES TOP HYBRIDS", cd: "NOV" },
    ],
    [
      { t: "QUAKES", band: [90, 74, 58], icon: sceneQuakes, a: "TURKEY: M5.5 HITS CORUM", ad: "3 DEC", b: "MEXICO M6.8, CAPITAL", bd: "30 NOV", c: "ALEUTIAN M7.5, TSUNAMI ALERT", cd: "30 NOV" },
      { t: "NOBEL & LAW", band: [138, 109, 31], icon: sceneNobel, a: "NOBEL CHAIR OUSTED", ad: "4 DEC", b: "RESSA AT DUTERTE TRIAL", bd: "3 DEC", c: "POPE CONDEMNS SETTLER ATTACKS", cd: "2 DEC" },
      { t: "SCIENCE", band: [58, 58, 110], icon: sceneScience, a: "AI PROOF OF RIEMANN", ad: "3 DEC", b: "CLAY $1M PRIZE WEIGHED", bd: "3 DEC", c: "CHINA TO RULE HUMAN-ROBOT TIES", cd: "4 DEC" },
      { t: "THE WORLD", band: [15, 91, 110], icon: sceneWorld, a: "ESTONIA SHUTS BORDER", ad: "3 DEC", b: "ENVOYS CALLED TO MOSCOW", bd: "3 DEC", c: "ETHIOPIA: ABIY FOR PRESIDENT", cd: "4 DEC" },
    ],
  ];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      const p = rows[r][c];
      panel(8 + c * 252, 572 + r * 126, p.t, p.band, p.icon, p.a, p.ad, p.b, p.bd, p.c, p.cd);
    }
  }
}

// ---------- footer: honest dates ----------
function footer(): void {
  fill(8, 946, 1008, 2, INK);
  drawText("EDITOR'S NOTE - HONEST DATES", 8, 952, 2, RED, true);
  drawText("THIS PAGE SUMS UP THE NEWS CYCLE INTO THE MORNING OF FRIDAY 4 DEC 2026. MOST STORIES WERE FIRST REPORTED ON 3 DEC,", 8, 970, 1, INK);
  drawText("SOME ON 1-2 DEC; EACH IS DATED ABOVE. ONLY KIM'S RETURN HOME WAS FIRST REPORTED ON 4 DEC (KCNA). CLAIMS ARE ATTRIBUTED.", 8, 982, 1, INK);
  drawText("ALSO: SUDAN - UAE QUITS QUAD (2 DEC) · NEPAL FLOOD TOLL 5,366 (3 DEC) · EPSTEIN BILL PASSES SENATE (2 DEC) · ADB $350M BANGLADESH (3 DEC)", 8, 994, 1, INK);
  drawText("POLAND TEEN BOMB PLOT (3 DEC) · MYANMAR BUS CRASH, 24 DEAD (2 DEC) · 43 STORIES · 12+ REGIONS · 13 SCENES · DRAWN BY HAND IN CODE", 8, 1006, 1, INK);
}

// ---------- PNG encode ----------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (const byte of b) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function main(): void {
  fill(0, 0, W, H, PAPER);
  masthead();
  hero();
  worldMap();
  timeline();
  grid();
  footer();

  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    Buffer.from(px3.subarray(y * W * 3, (y + 1) * W * 3)).copy(raw, y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const idat = zlib.deflateSync(raw, { level: 9 });
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "out";
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "entry.png"), png);
  console.log(`wrote ${path.join(outDir, "entry.png")} (${png.length} bytes)`);
}

main();
