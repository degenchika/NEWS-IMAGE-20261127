// main.ts — THE WORLD TODAY, Friday 27 November 2026.
// A one-image summary of the day's world news, drawn by a hand-rolled
// rasterizer and written out as a deterministic PNG. No network, no
// randomness, no clock: two runs write byte-identical files.
// Lead: drones hit Kuwait (2 Italians killed, Iran blamed, Tehran denies).
// Layout: dark poster — giant date masthead, one illustrated hero, a 3x3
// grid of icon tiles (one picture per story), and a 27-item brief list
// (37 stories across 7 regions in total).
// Built from a behavior spec only; no earlier entry was read as a template.
import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;

// Palette.
const NAVY: number[] = [10, 26, 46];
const NAVY2: number[] = [18, 41, 74];
const NAVY3: number[] = [27, 58, 95];
const DARK: number[] = [6, 16, 31];
const GOLD: number[] = [245, 197, 24];
const CREAM: number[] = [251, 247, 236];
const PAPER: number[] = [244, 238, 226];
const INK: number[] = [16, 28, 44];
const GRAY: number[] = [74, 85, 104];
const WHITE: number[] = [255, 255, 255];
const RED: number[] = [255, 90, 78];
const ORANGE: number[] = [255, 107, 26];
const AMBER: number[] = [255, 158, 44];
const PALE: number[] = [255, 210, 63];
const LIGHT: number[] = [255, 243, 196];
const SKYLINE: number[] = [58, 90, 122];

// 5x7 bitmap font. Each glyph is 7 rows of 5 cells, "1" = ink.
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00010", "00100", "00000", "00100"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "+": ["00000", "00100", "00100", "01110", "00100", "00100", "00000"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "=": ["00000", "00000", "01110", "00000", "01110", "00000", "00000"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "#": ["01010", "01010", "11111", "01010", "11111", "01010", "01010"],
  "*": ["00000", "00100", "10101", "01110", "10101", "00100", "00000"],
  "•": ["00000", "00000", "01100", "01100", "01100", "00000", "00000"],
};

// RGB canvas.
const px = new Uint8Array(W * H * 3);

function set(x: number, y: number, c: number[]): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}

function rect(x: number, y: number, w: number, h: number, c: number[]): void {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(W, Math.ceil(x + w));
  const y1 = Math.min(H, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) set(xx, yy, c);
  }
}

function hline(x0: number, x1: number, y: number, c: number[]): void {
  if (y < 0 || y >= H) return;
  const a = Math.max(0, Math.min(x0, x1));
  const b = Math.min(W - 1, Math.max(x0, x1));
  for (let x = a; x <= b; x++) set(x, y, c);
}

function circle(cx: number, cy: number, r: number, c: number[]): void {
  const rr = Math.floor(r);
  for (let dy = -rr; dy <= rr; dy++) {
    const dx = Math.floor(Math.sqrt(Math.max(0, rr * rr - dy * dy)));
    hline(cx - dx, cx + dx, cy + dy, c);
  }
}

function ring(cx: number, cy: number, r: number, t: number, c: number[]): void {
  const rr = Math.floor(r);
  for (let dy = -rr; dy <= rr; dy++) {
    const outer = Math.floor(Math.sqrt(Math.max(0, rr * rr - dy * dy)));
    const inner = Math.floor(Math.sqrt(Math.max(0, (rr - t) * (rr - t) - dy * dy)));
    hline(cx - outer, cx - inner, cy + dy, c);
    hline(cx + inner, cx + outer, cy + dy, c);
  }
}

function ellipse(cx: number, cy: number, rx: number, ry: number, c: number[]): void {
  for (let dy = -Math.floor(ry); dy <= Math.floor(ry); dy++) {
    const f = 1 - (dy * dy) / (ry * ry);
    if (f < 0) continue;
    const dx = Math.floor(rx * Math.sqrt(f));
    hline(cx - dx, cx + dx, cy + dy, c);
  }
}

function line(x0: number, y0: number, x1: number, y1: number, c: number[], thick: number): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy), 1);
  const r = Math.max(1, Math.floor(thick / 2));
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + (dx * i) / steps);
    const y = Math.round(y0 + (dy * i) / steps);
    circle(x, y, r, c);
  }
}

function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: number[]): void {
  const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
  const maxY = Math.min(H - 1, Math.ceil(Math.max(y0, y1, y2)));
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    const edges: number[][] = [
      [x0, y0, x1, y1],
      [x1, y1, x2, y2],
      [x2, y2, x0, y0],
    ];
    for (const e of edges) {
      const xa = e[0];
      const ya = e[1];
      const xb = e[2];
      const yb = e[3];
      if ((ya <= y && yb > y) || (yb <= y && ya > y)) {
        xs.push(xa + ((y - ya) * (xb - xa)) / (yb - ya));
      }
    }
    if (xs.length >= 2) {
      xs.sort((a, b) => a - b);
      hline(Math.floor(xs[0]), Math.ceil(xs[xs.length - 1]), y, c);
    }
  }
}

function poly(pts: number[][], c: number[]): void {
  if (pts.length < 3) return;
  const minY = Math.max(0, Math.floor(Math.min(...pts.map((p) => p[1]))));
  const maxY = Math.min(H - 1, Math.ceil(Math.max(...pts.map((p) => p[1]))));
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      hline(Math.floor(xs[k]), Math.ceil(xs[k + 1]), y, c);
    }
  }
}

function vgrad(x: number, y: number, w: number, h: number, top: number[], bot: number[]): void {
  for (let yy = 0; yy < h; yy++) {
    const f = h <= 1 ? 0 : yy / (h - 1);
    const c = [
      Math.round(top[0] + (bot[0] - top[0]) * f),
      Math.round(top[1] + (bot[1] - top[1]) * f),
      Math.round(top[2] + (bot[2] - top[2]) * f),
    ];
    hline(Math.floor(x), Math.floor(x + w) - 1, Math.floor(y) + yy, c);
  }
}

function rrect(x: number, y: number, w: number, h: number, r: number, c: number[]): void {
  rect(x + r, y, w - 2 * r, h, c);
  rect(x, y + r, w, h - 2 * r, c);
  circle(x + r, y + r, r, c);
  circle(x + w - r - 1, y + r, r, c);
  circle(x + r, y + h - r - 1, r, c);
  circle(x + w - r - 1, y + h - r - 1, r, c);
}

// ---- Text (5x7 font, scale = pixel size of one font cell) ----
function drawChar(ch: string, x: number, y: number, s: number, c: number[]): void {
  const g = FONT[ch] || FONT["?"];
  for (let r = 0; r < 7; r++) {
    const row = g[r];
    for (let col = 0; col < 5; col++) {
      if (row[col] === "1") rect(x + col * s, y + r * s, s, s, c);
    }
  }
}

function textW(s: string, sc: number): number {
  if (s.length === 0) return 0;
  return s.length * 6 * sc - sc;
}

function drawText(s: string, x: number, y: number, sc: number, c: number[]): void {
  s = s.toUpperCase();
  for (let i = 0; i < s.length; i++) drawChar(s[i], x + i * 6 * sc, y, sc, c);
}

function drawTextCentered(s: string, cx: number, y: number, sc: number, c: number[]): void {
  drawText(s, Math.round(cx - textW(s, sc) / 2), y, sc, c);
}

function wrap(s: string, sc: number, maxW: number): string[] {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const word of words) {
    const next = cur === "" ? word : cur + " " + word;
    if (textW(next, sc) <= maxW || cur === "") {
      cur = next;
    } else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

function drawBlock(s: string, x: number, y: number, sc: number, c: number[], maxW: number, lh: number): number {
  const lines = wrap(s, sc, maxW);
  for (let i = 0; i < lines.length; i++) drawText(lines[i], x, y + i * lh, sc, c);
  return lines.length;
}

// ---- PNG encoder (RGB, 8-bit, filter 0, zlib level 9; deterministic) ----
let CRC_TABLE: number[] | null = null;

function crc32(buf: Buffer): number {
  if (CRC_TABLE === null) {
    CRC_TABLE = [];
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      CRC_TABLE[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = (CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8)) >>> 0;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}

function encodePNG(): Buffer {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function main(): void {
  drawScene();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "out";
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "entry.png"), encodePNG());
}

// ---- Icons (drawn with primitives; each takes a box) ----
function iconBolt(x: number, y: number, w: number, h: number, c: number[]): void {
  poly(
    [
      [x + w * 0.55, y],
      [x + w * 0.15, y + h * 0.55],
      [x + w * 0.45, y + h * 0.55],
      [x + w * 0.35, y + h],
      [x + w * 0.85, y + h * 0.45],
      [x + w + w * 0.0, y + h * 0.45],
    ],
    c
  );
}

function iconBurst(cx: number, cy: number, r: number): void {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.4;
    line(
      cx + Math.cos(a) * r * 0.7,
      cy + Math.sin(a) * r * 0.7,
      cx + Math.cos(a) * r * 1.3,
      cy + Math.sin(a) * r * 1.3,
      ORANGE,
      9
    );
  }
  circle(cx, cy, r, ORANGE);
  circle(cx, cy, r * 0.72, AMBER);
  circle(cx, cy, r * 0.45, PALE);
  circle(cx, cy, r * 0.22, LIGHT);
}

function iconDrone(cx: number, cy: number, s: number): void {
  line(cx - s, cy - s * 0.5, cx + s, cy + s * 0.5, WHITE, 4);
  line(cx - s, cy + s * 0.5, cx + s, cy - s * 0.5, WHITE, 4);
  ellipse(cx - s, cy - s * 0.5, s * 0.5, s * 0.16, GOLD);
  ellipse(cx + s, cy + s * 0.5, s * 0.5, s * 0.16, GOLD);
  ellipse(cx - s, cy + s * 0.5, s * 0.5, s * 0.16, GOLD);
  ellipse(cx + s, cy - s * 0.5, s * 0.5, s * 0.16, GOLD);
  rrect(cx - s * 0.45, cy - s * 0.26, s * 0.9, s * 0.52, 6, WHITE);
  circle(cx, cy, s * 0.13, RED);
}

function iconRadarDish(x: number, y: number, w: number, h: number): void {
  // Wide flat bowl (satellite dish seen from the side) on a stand.
  ellipse(x + w * 0.5, y + h * 0.18, w * 0.48, h * 0.16, WHITE);
  circle(x + w * 0.5, y + h * 0.18, Math.max(2, w * 0.06), GOLD);
  line(x + w * 0.5, y + h * 0.3, x + w * 0.5, y + h, WHITE, 4);
  line(x + w * 0.18, y + h, x + w * 0.82, y + h, WHITE, 4);
}

function iconGlobe(cx: number, cy: number, r: number): void {
  ring(cx, cy, r, 3, GOLD);
  line(cx, cy - r, cx, cy + r, GOLD, 2);
  line(cx - r, cy, cx + r, cy, GOLD, 2);
  ellipse(cx, cy, r * 0.45, r, GOLD);
}

function iconStorm(x: number, y: number, w: number, h: number): void {
  circle(x + w * 0.32, y + h * 0.34, h * 0.26, WHITE);
  circle(x + w * 0.58, y + h * 0.28, h * 0.32, WHITE);
  circle(x + w * 0.8, y + h * 0.4, h * 0.2, WHITE);
  rect(x + w * 0.1, y + h * 0.36, w * 0.82, h * 0.26, WHITE);
  iconBolt(x + w * 0.52, y + h * 0.52, w * 0.34, h * 0.44, GOLD);
}

function iconPylon(x: number, y: number, w: number, h: number): void {
  line(x + w * 0.5, y, x + w * 0.28, y + h, WHITE, 3);
  line(x + w * 0.5, y, x + w * 0.72, y + h, WHITE, 3);
  line(x + w * 0.2, y + h * 0.22, x + w * 0.8, y + h * 0.22, WHITE, 3);
  line(x + w * 0.3, y + h * 0.45, x + w * 0.7, y + h * 0.45, WHITE, 3);
  line(x + w * 0.36, y + h * 0.68, x + w * 0.64, y + h * 0.68, WHITE, 3);
  iconBolt(x + w * 0.62, y + h * 0.42, w * 0.34, h * 0.5, GOLD);
}

function iconFlags(x: number, y: number, w: number, h: number): void {
  // US flag (left), Russian flag (right), two poles.
  line(x + w * 0.1, y, x + w * 0.1, y + h, WHITE, 3);
  line(x + w * 0.58, y, x + w * 0.58, y + h, WHITE, 3);
  const fw = w * 0.42;
  const fh = h * 0.52;
  const fx = x + w * 0.12;
  const fy = y + h * 0.06;
  for (let i = 0; i < 5; i++) {
    rect(fx, fy + (fh / 5) * i, fw, fh / 5 + 1, i % 2 === 0 ? RED : WHITE);
  }
  rect(fx, fy, fw * 0.45, fh * 0.55, NAVY3);
  const gx = x + w * 0.6;
  const gy = y + h * 0.06;
  rect(gx, gy, fw, fh / 3 + 1, WHITE);
  rect(gx, gy + fh / 3, fw, fh / 3 + 1, [30, 90, 180]);
  rect(gx, gy + (2 * fh) / 3, fw, fh / 3 + 1, RED);
}

function iconDerrick(x: number, y: number, w: number, h: number): void {
  line(x + w * 0.5, y + h * 0.3, x + w * 0.15, y + h, WHITE, 3);
  line(x + w * 0.5, y + h * 0.3, x + w * 0.85, y + h, WHITE, 3);
  line(x + w * 0.28, y + h * 0.55, x + w * 0.72, y + h * 0.55, WHITE, 3);
  line(x + w * 0.38, y + h * 0.78, x + w * 0.62, y + h * 0.78, WHITE, 3);
  line(x + w * 0.5, y + h * 0.3, x + w * 0.5, y, WHITE, 3);
  circle(x + w * 0.5, y + h * 0.12, h * 0.1, AMBER);
  tri(x + w * 0.38, y + h * 0.22, x + w * 0.62, y + h * 0.22, x + w * 0.5, y - h * 0.06, ORANGE);
}

function iconBallot(x: number, y: number, w: number, h: number): void {
  rrect(x + w * 0.08, y + h * 0.28, w * 0.84, h * 0.66, 3, WHITE);
  rect(x + w * 0.3, y + h * 0.28, w * 0.4, h * 0.08, NAVY);
  rect(x + w * 0.2, y + h * 0.05, w * 0.6, h * 0.2, WHITE);
  line(x + w * 0.22, y + h * 0.62, x + w * 0.42, y + h * 0.82, GOLD, 5);
  line(x + w * 0.42, y + h * 0.82, x + w * 0.82, y + h * 0.34, GOLD, 5);
}

function iconVirus(x: number, y: number, w: number, h: number): void {
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  const r = h * 0.3;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    line(cx + Math.cos(a) * r, cy + Math.sin(a) * r, cx + Math.cos(a) * (r + h * 0.16), cy + Math.sin(a) * (r + h * 0.16), WHITE, 3);
  }
  circle(cx, cy, r, WHITE);
  circle(cx - r * 0.35, cy - r * 0.3, r * 0.22, RED);
  circle(cx + r * 0.4, cy + r * 0.25, r * 0.18, RED);
}

function iconTanker(x: number, y: number, w: number, h: number): void {
  // Capsized hull: keel up.
  poly(
    [
      [x + w * 0.06, y + h * 0.55],
      [x + w * 0.94, y + h * 0.55],
      [x + w * 0.82, y + h * 0.22],
      [x + w * 0.18, y + h * 0.22],
    ],
    WHITE
  );
  rect(x + w * 0.42, y + h * 0.08, w * 0.16, h * 0.16, RED);
  line(x + w * 0.06, y + h * 0.72, x + w * 0.94, y + h * 0.72, [120, 180, 255], 3);
  line(x + w * 0.16, y + h * 0.86, x + w * 0.84, y + h * 0.86, [120, 180, 255], 3);
}

function iconShield(x: number, y: number, w: number, h: number): void {
  poly(
    [
      [x + w * 0.5, y],
      [x + w * 0.92, y + h * 0.18],
      [x + w * 0.92, y + h * 0.55],
      [x + w * 0.5, y + h * 0.95],
      [x + w * 0.08, y + h * 0.55],
      [x + w * 0.08, y + h * 0.18],
    ],
    WHITE
  );
  line(x + w * 0.3, y + h * 0.52, x + w * 0.46, y + h * 0.68, GOLD, 5);
  line(x + w * 0.46, y + h * 0.68, x + w * 0.76, y + h * 0.3, GOLD, 5);
}

function iconBuilding(x: number, y: number, w: number, h: number): void {
  tri(x + w * 0.05, y + h * 0.3, x + w * 0.95, y + h * 0.3, x + w * 0.5, y, WHITE);
  rect(x + w * 0.16, y + h * 0.36, w * 0.12, h * 0.48, WHITE);
  rect(x + w * 0.44, y + h * 0.36, w * 0.12, h * 0.48, WHITE);
  rect(x + w * 0.72, y + h * 0.36, w * 0.12, h * 0.48, WHITE);
  rect(x + w * 0.08, y + h * 0.86, w * 0.84, h * 0.08, WHITE);
}

// ---- Scene ----
const STARS: number[][] = [
  [60, 140, 2], [120, 170, 1], [180, 130, 2], [260, 160, 1], [330, 130, 2],
  [420, 150, 1], [520, 130, 2], [580, 170, 1], [90, 220, 1], [300, 210, 2],
  [480, 260, 1], [560, 240, 2], [150, 260, 1], [380, 300, 1], [240, 190, 1],
  [540, 300, 1],
];

type IconFn = (x: number, y: number, w: number, h: number) => void;

const TILES: { band: number[]; region: string; icon: IconFn; head: string; sub: string }[] = [
  { band: [192, 57, 43], region: "USA", icon: iconStorm, head: "900,000 IN THE DARK", sub: "Thanksgiving storm; Macy's parade postponed" },
  { band: [46, 95, 163], region: "UKRAINE", icon: iconPylon, head: "RUSSIA READIES GRID STRIKE", sub: "Zelensky warns of major air attack within days" },
  { band: [122, 92, 0], region: "DIPLOMACY", icon: iconFlags, head: "PUTIN 'WANTS A DEAL'", sub: "Trump urges pullback from Europe" },
  { band: [150, 70, 30], region: "GULF", icon: iconDerrick, head: "REFINERY HIT, 1 KILLED", sub: "Houthi strike on Jazan; Nepali worker dead" },
  { band: [30, 122, 70], region: "PACIFIC", icon: iconBallot, head: "ONE SEAT SHORT", sub: "NZ coalition 65 of 130; Balance with Opportunity" },
  { band: [108, 58, 160], region: "AFRICA", icon: iconVirus, head: "EBOLA PASSES 12,000", sub: "DRC cases 12,021; deaths 5,904, deadliest yet" },
  { band: [14, 124, 123], region: "EUROPE", icon: iconTanker, head: "TANKER FLIPS OFF IBIZA", sub: "Med Emre capsizes; 1 dead, 8.2m litres diesel" },
  { band: [176, 58, 91], region: "SECURITY", icon: iconShield, head: "AUSTRALIA SANCTIONS IRAN", sub: "2 men sanctioned; antisemitic arson" },
  { band: [61, 72, 82], region: "EUROPE", icon: iconBuilding, head: "SERBIA VOTES 27 DEC", sub: "Presidential election called for 27 December" },
];

function tile(x: number, y: number, w: number, h: number, t: { band: number[]; region: string; icon: IconFn; head: string; sub: string }): void {
  rect(x, y, w, h, CREAM);
  rect(x, y, w, 36, t.band);
  t.icon(x + 8, y + 2, 34, 34);
  drawText(t.region, x + w - textW(t.region, 2) - 10, y + 12, 2, WHITE);
  drawBlock(t.head, x + 12, y + 42, 3, INK, w - 24, 23);
  drawBlock(t.sub, x + 12, y + 88, 2, GRAY, w - 24, 16);
}

function drawMap(x0: number, y0: number): void {
  const continents: number[][][] = [
    [[10, 8], [70, 2], [95, 18], [80, 42], [45, 48], [15, 30]],
    [[78, 52], [100, 48], [108, 72], [88, 76], [76, 62]],
    [[150, 6], [172, 2], [178, 18], [160, 24]],
    [[155, 30], [185, 28], [192, 62], [172, 74], [158, 52]],
    [[190, 4], [265, 0], [285, 20], [255, 40], [210, 30]],
    [[268, 58], [296, 56], [300, 68], [272, 72]],
  ];
  for (const c of continents) {
    poly(c.map((p) => [x0 + p[0], y0 + p[1]]), SKYLINE);
  }
  const dots: number[][] = [
    [222, 26], [82, 16], [168, 12], [172, 58], [158, 20], [330, 72],
  ];
  for (const d of dots) {
    circle(x0 + d[0], y0 + d[1], 5, RED);
    circle(x0 + d[0], y0 + d[1], 2, WHITE);
  }
}

function drawScene(): void {
  rect(0, 0, W, H, NAVY);

  // Masthead.
  rect(0, 0, W, 108, NAVY);
  drawText("THE WORLD TODAY", 24, 18, 4, WHITE);
  drawText("FRIDAY 27 NOVEMBER 2026", 24, 58, 6, GOLD);
  iconGlobe(948, 54, 34);
  rect(0, 108, W, 4, GOLD);

  // Hero: Kuwait drone strike.
  vgrad(24, 116, 976, 324, NAVY3, NAVY);
  for (const s of STARS) circle(s[0], s[1], s[2], s[2] === 2 ? GOLD : WHITE);
  // Missile streaks arcing toward the blast.
  line(580, 132, 300, 250, GOLD, 5);
  line(580, 132, 300, 250, WHITE, 2);
  line(596, 186, 330, 264, GOLD, 5);
  line(596, 186, 330, 264, WHITE, 2);
  // Explosion over the air-defence site.
  iconBurst(210, 292, 70);
  // Drone watching from above.
  iconDrone(455, 192, 42);
  // Radar dish and skyline on the ground.
  rect(40, 372, 40, 36, DARK);
  rect(90, 360, 30, 48, DARK);
  rect(130, 380, 50, 28, DARK);
  rect(190, 368, 36, 40, DARK);
  rect(480, 376, 44, 32, DARK);
  iconRadarDish(500, 372, 90, 36);
  rect(24, 408, 576, 32, DARK);
  // Divider between picture and words.
  rect(606, 132, 3, 288, GOLD);
  // Hero words.
  drawText("GULF ON EDGE", 620, 132, 3, RED);
  drawText("DRONES HIT", 620, 162, 6, WHITE);
  drawText("KUWAIT", 620, 210, 10, GOLD);
  drawText("2 ITALIANS KILLED", 620, 290, 3, GOLD);
  drawBlock(
    "IRAN BLAMED FOR STRIKE ON AIR-DEFENCE SITE. TEHRAN DENIES IT, CALLS IT A 'PRECOOKED RECIPE FOR WAR'.",
    620,
    322,
    2,
    WHITE,
    360,
    17
  );

  // 3x3 grid of icon tiles.
  const xs = [24, 353, 682];
  const ws = [317, 317, 318];
  const ys = [452, 576, 700];
  for (let i = 0; i < 9; i++) {
    tile(xs[i % 3], ys[Math.floor(i / 3)], ws[i % 3], 120, TILES[i]);
  }

  // Bottom strip: 27 one-line briefs in 3 columns (breadth: 37 stories total).
  const BRIEFS: string[] = [
    "CAIRO FIRE SUSPECT HELD", "LONDON TUBE STRIKE BEGINS", "HAREDI BLOCK BEN GURION",
    "EU BUDGET: NO DEAL", "800 FREED IN CEASEFIRE", "ARGENTINA BANS CB FUNDING",
    "S. KOREA BIRTHS UP 14.3%", "US OKS $622M F-16 DEAL", "DE COS TO LEAD ECB",
    "DART CRATER PHOTOS OUT", "UK HIDES JETS AT NIGHT", "DUTCH RESIST ASML CURBS",
    "AFP HIT BY CYBERATTACK", "GREENLAND DEAL DONE", "4,200 AI ATTACK TOOLS LEAK",
    "2 ARRESTED IN GERMANY", "CHINA CLOSES GOLF COURSES", "DETROIT TO BUILD DRONES",
    "SPACEX: 1M SATELLITES OK", "ZELENSKY: TRUMP 'STRANGE'", "CHINA, RUSSIA AIDED IRAN",
    "ANDY TAYLOR DIES AT 65", "BANGLADESH: HASINA RETURN", "RUSSIA CUTS GOLD 10 MONTHS",
    "N. KOREA EXPELS ENVOY", "EAST JERUSALEM SCHOOL SHUT", "6 HACKER GROUPS USE ARTEX",
  ];
  rect(0, 832, W, 168, NAVY);
  drawText("ALSO ON FRIDAY 27 NOVEMBER", 24, 840, 3, GOLD);
  for (let i = 0; i < BRIEFS.length; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    drawText(BRIEFS[i], xs[col], 866 + row * 15, 2, WHITE);
  }

  // Footer.
  rect(0, 1000, W, 24, DARK);
  drawTextCentered(
    "THE WORLD TODAY • FRIDAY 27 NOVEMBER 2026 • 37 STORIES ACROSS 7 REGIONS",
    512,
    1005,
    2,
    WHITE
  );
}

main();
