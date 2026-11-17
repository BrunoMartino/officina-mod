// Tiny pixel canvas + PNG writer. No dependencies: Node's zlib only.
import zlib from "node:zlib";

const cache = new Map();
/** "#rrggbb" | "#rrggbbaa" | [r,g,b,a] -> [r,g,b,a] */
export function rgba(c) {
  if (c == null) return null;
  if (Array.isArray(c)) return c;
  let v = cache.get(c);
  if (!v) {
    const h = c.replace("#", "");
    v = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length >= 8 ? parseInt(h.slice(6, 8), 16) : 255];
    cache.set(c, v);
  }
  return v;
}

/** Linear mix of two colors, t in 0..1. */
export function mix(a, b, t) {
  const x = rgba(a), y = rgba(b);
  return [0, 1, 2, 3].map((i) => Math.round(x[i] + (y[i] - x[i]) * t));
}
export const alpha = (c, a) => { const v = rgba(c); return [v[0], v[1], v[2], Math.round(a * 255)]; };

/** Deterministic random numbers (textures must not change between builds). */
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Img {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.d = new Uint8Array(w * h * 4);
    this.ox = 0; // drawing origin: lets a figure be drawn into a wider frame unchanged
    this.oy = 0;
  }

  /** ASCII art: rows of characters, each looked up in `pal`; "." and " " are transparent. */
  static from(rows, pal) {
    const w = Math.max(...rows.map((r) => r.length));
    const img = new Img(w, rows.length);
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === "." || ch === " ") return;
      if (!(ch in pal)) throw new Error(`no color for "${ch}"`);
      img.set(x, y, pal[ch]);
    }));
    return img;
  }

  set(x, y, c) {
    x = Math.round(x) + this.ox; y = Math.round(y) + this.oy;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this;
    const v = rgba(c);
    if (!v || v[3] === 0) return this;
    const i = (y * this.w + x) * 4, d = this.d;
    if (v[3] === 255 || d[i + 3] === 0) {
      d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2]; d[i + 3] = v[3];
    } else {
      const a = v[3] / 255, b = d[i + 3] / 255, o = a + b * (1 - a);
      for (let k = 0; k < 3; k++) d[i + k] = Math.round((v[k] * a + d[i + k] * b * (1 - a)) / o);
      d[i + 3] = Math.round(o * 255);
    }
    return this;
  }

  get(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return [0, 0, 0, 0];
    const i = (y * this.w + x) * 4;
    return [this.d[i], this.d[i + 1], this.d[i + 2], this.d[i + 3]];
  }

  clear(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this;
    this.d.fill(0, (y * this.w + x) * 4, (y * this.w + x) * 4 + 4);
    return this;
  }

  rect(x, y, w, h, c) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
    return this;
  }

  /** Bresenham line with a square brush of `t` pixels. */
  line(x0, y0, x1, y1, c, t = 1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) {
      if (t === 1) this.set(x0, y0, c); else this.rect(x0, y0, t, t, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
    return this;
  }

  ellipse(cx, cy, rx, ry, c, fill = true) {
    for (let y = -Math.ceil(ry); y <= Math.ceil(ry); y++) for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
      const v = (x * x) / (rx * rx) + (y * y) / (ry * ry);
      const inner = ((Math.abs(x) + 1) ** 2) / (rx * rx) + (y * y) / (ry * ry) > 1 || (x * x) / (rx * rx) + ((Math.abs(y) + 1) ** 2) / (ry * ry) > 1;
      if (v <= 1 && (fill || inner)) this.set(cx + x, cy + y, c);
    }
    return this;
  }

  /** Paints `src` over this one. `flip` mirrors it left to right. */
  blit(src, dx = 0, dy = 0, { flip = false, opacity = 1 } = {}) {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
      const v = src.get(flip ? src.w - 1 - x : x, y);
      if (v[3] === 0) continue;
      this.set(dx + x, dy + y, opacity === 1 ? v : [v[0], v[1], v[2], Math.round(v[3] * opacity)]);
    }
    return this;
  }

  /** A dark edge around everything opaque (4 neighbours), so sprites read on any wall. */
  outline(c) {
    const src = this.d.slice(), w = this.w, h = this.h;
    const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && src[(y * w + x) * 4 + 3] > 200;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (src[(y * w + x) * 4 + 3] > 0) continue;
      if (op(x - 1, y) || op(x + 1, y) || op(x, y - 1) || op(x, y + 1)) this.set(x, y, c);
    }
    return this;
  }

  flipped() {
    return new Img(this.w, this.h).blit(this, 0, 0, { flip: true });
  }

  scaled(k) {
    const out = new Img(this.w * k, this.h * k);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const i = (y * this.w + x) * 4;
      if (this.d[i + 3] === 0) continue;
      for (let j = 0; j < k; j++) for (let l = 0; l < k; l++) out.d.set(this.d.subarray(i, i + 4), ((y * k + j) * out.w + x * k + l) * 4);
    }
    return out;
  }

  png() {
    const raw = Buffer.alloc((this.w * 4 + 1) * this.h);
    for (let y = 0; y < this.h; y++) Buffer.from(this.d.buffer, y * this.w * 4, this.w * 4).copy(raw, y * (this.w * 4 + 1) + 1);
    const chunk = (type, data) => {
      const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
      const body = Buffer.concat([Buffer.from(type), data]);
      const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(body) >>> 0);
      return Buffer.concat([len, body, crc]);
    };
    const head = Buffer.alloc(13);
    head.writeUInt32BE(this.w, 0); head.writeUInt32BE(this.h, 4);
    head.set([8, 6, 0, 0, 0], 8);
    return Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk("IHDR", head),
      chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
      chunk("IEND", Buffer.alloc(0)),
    ]);
  }
}

/** Lays frames out on a grid; returns the sheet and where each frame went. */
export function sheet(frames, cols, fw, fh) {
  const rows = Math.ceil(frames.length / cols);
  const out = new Img(cols * fw, rows * fh);
  frames.forEach((f, i) => out.blit(f, (i % cols) * fw, Math.floor(i / cols) * fh));
  return out;
}
