// Turns a generated pose sheet (figures in a row on one flat key colour) into
// pixel-art frames: reads the PNG, removes the key, finds each figure, shrinks
// them all by one factor onto the art grid and locks the colours to a small palette.
// Node only, like the rest of tools/art.
import fs from "node:fs";
import zlib from "node:zlib";
import { Img } from "./px.mjs";

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const MAX_PIXELS = 1 << 26;   // far above any sheet the generator writes; a wrong header must not ask for gigabytes

/** The chunks of a PNG file up to IEND, each checked against its declared length and its checksum. */
function chunks(b, file) {
  if (b.length < 8 || !b.subarray(0, 8).equals(SIGNATURE)) throw new Error(`${file}: not a PNG`);
  const out = [];
  let p = 8, kind = "";
  while (kind !== "IEND") {
    if (p + 12 > b.length) throw new Error(`${file}: truncated PNG`);
    const end = p + 8 + b.readUInt32BE(p);
    if (end + 4 > b.length) throw new Error(`${file}: truncated PNG`);
    if (zlib.crc32(b.subarray(p + 4, end)) >>> 0 !== b.readUInt32BE(end)) throw new Error(`${file}: corrupt PNG (bad checksum)`);
    kind = b.toString("latin1", p + 4, p + 8);
    out.push({ kind, data: b.subarray(p + 8, end) });
    p = end + 4;
  }
  return out;
}

/** Width, height and bytes per pixel from the header chunk. */
function header(data, file) {
  if (data.length !== 13) throw new Error(`${file}: corrupt PNG (bad header)`);
  const w = data.readUInt32BE(0), h = data.readUInt32BE(4), type = data[9];
  if (data[8] !== 8 || (type !== 2 && type !== 6) || data[12] !== 0) throw new Error(`${file}: unsupported PNG`);
  if (w === 0 || h === 0 || w * h > MAX_PIXELS) throw new Error(`${file}: unsupported PNG (${w}x${h})`);
  return { w, h, n: type === 6 ? 4 : 3 };
}

/** The Paeth predictor: whichever of left, up and up-left is nearest to left + up - upLeft. */
function paeth(a, up, c) {
  const q = a + up - c, pa = Math.abs(q - a), pb = Math.abs(q - up), pc = Math.abs(q - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? up : c;
}

/** Undoes the row filters: `raw` is h rows of one filter byte and `row` bytes, `n` bytes per pixel. */
function unfilter(raw, row, h, n, file) {
  const px = Buffer.alloc(row * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)], s = y * (row + 1) + 1, o = y * row;
    if (f > 4) throw new Error(`${file}: corrupt PNG (row filter ${f})`);
    for (let i = 0; i < row; i++) {
      const a = i >= n ? px[o + i - n] : 0, up = y ? px[o + i - row] : 0, c = i >= n && y ? px[o + i - row - n] : 0;
      const predicted = [0, a, up, (a + up) >> 1, paeth(a, up, c)][f];
      px[o + i] = (raw[s + i] + predicted) & 255;
    }
  }
  return px;
}

/** PNG file -> Img. 8-bit RGB or RGBA, not interlaced: what the generator writes. */
export function readPng(file) {
  const parts = chunks(fs.readFileSync(file), file);
  if (parts[0].kind !== "IHDR") throw new Error(`${file}: corrupt PNG (no header)`);
  const { w, h, n } = header(parts[0].data, file), row = w * n, size = (row + 1) * h;
  let raw;
  try {
    raw = zlib.inflateSync(Buffer.concat(parts.filter((c) => c.kind === "IDAT").map((c) => c.data)), { maxOutputLength: size });
  } catch (e) {
    throw new Error(`${file}: corrupt PNG (${e.message})`);
  }
  if (raw.length !== size) throw new Error(`${file}: corrupt PNG (${raw.length} bytes of pixels, header says ${size})`);
  const px = unfilter(raw, row, h, n, file), img = new Img(w, h);
  for (let i = 0; i < w * h; i++) {
    img.d[i * 4] = px[i * n]; img.d[i * 4 + 1] = px[i * n + 1]; img.d[i * 4 + 2] = px[i * n + 2];
    img.d[i * 4 + 3] = n === 4 ? px[i * n + 3] : 255;
  }
  return img;
}

function rowHas(img, y) {
  for (let x = 0; x < img.w; x++) if (img.d[(y * img.w + x) * 4 + 3]) return true;
  return false;
}

/** The background colour: the mean of samples along the top and bottom borders. */
function borderColour({ w, h, d }) {
  const s = [0, 0, 0];
  let n = 0;
  for (let x = 0; x < w; x += 7) for (const y of [2, h - 3]) { const i = (y * w + x) * 4; s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++; }
  return s.map((v) => v / n);
}

/**
 * A ground line the generator likes to add: one unbroken opaque run across most of the row.
 * Counting the row's opaque pixels instead would also cut through a row of wide torsos.
 */
function dropGroundLines({ w, h, d }) {
  for (let y = 0; y < h; y++) {
    let run = 0, longest = 0;
    for (let x = 0; x < w; x++) { run = d[(y * w + x) * 4 + 3] ? run + 1 : 0; if (run > longest) longest = run; }
    if (longest > w * 0.6) for (let x = 0; x < w; x++) d[(y * w + x) * 4 + 3] = 0;
  }
}

/**
 * The shadows the generator puts under the feet: darker shades of the key `k` itself. Only in the
 * lowest rows (`band`, a share of the height), because a wine-red robe in shade is a darker magenta too.
 */
function dropShadows(img, k, band, shade) {
  const { w, h, d } = img;
  let bottom = h - 1;
  while (bottom > 0 && !rowHas(img, bottom)) bottom--;
  const kk = k[0] * k[0] + k[1] * k[1] + k[2] * k[2];
  for (let y = Math.max(0, bottom - Math.round(h * band)); y <= bottom; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (!d[i + 3]) continue;
    const t = (d[i] * k[0] + d[i + 1] * k[1] + d[i + 2] * k[2]) / kk;
    if (t > 0.35 && t < 1.15 && Math.hypot(d[i] - k[0] * t, d[i + 1] - k[1] * t, d[i + 2] - k[2] * t) < shade) d[i + 3] = 0;
  }
}

/** Makes the background transparent: everything close to the colour found along the border. */
export function key(img, tol = 60, { band = 0.05, shade = 28 } = {}) {
  const { w, h, d } = img, k = borderColour(img);
  for (let i = 0; i < w * h * 4; i += 4) if (Math.hypot(d[i] - k[0], d[i + 1] - k[1], d[i + 2] - k[2]) < tol) d[i + 3] = 0;
  dropGroundLines(img);
  dropShadows(img, k, band, shade);
  return img;
}

const wide = ([a, b]) => b - a;

/** Runs of columns that hold something, as [first, past the last]; up to `gap` empty columns do not end one. */
function columnRuns(col, gap) {
  const w = col.length, runs = [];
  let start = -1, empty = 0;
  for (let x = 0; x <= w; x++) {
    const on = x < w && col[x] > 2;
    if (on) { if (start < 0) start = x; empty = 0; }
    else if (start >= 0 && (++empty > gap || x === w)) { runs.push([start, x - empty + 1]); start = -1; }
  }
  return runs;
}

/**
 * Two figures that touch (a wide robe, a long stride) come out as one run: cuts the widest
 * run at its thinnest column, away from its ends, until there are `count` figure-wide runs.
 */
function splitTouching(runs, col, count) {
  while (runs.filter((r) => wide(r) > 24).length < count) {
    const r = runs.reduce((p, q) => (wide(q) > wide(p) ? q : p), runs[0]);
    if (!r || wide(r) < 48) break;
    const margin = Math.round(wide(r) * 0.25);
    let at = -1;
    for (let x = r[0] + margin; x < r[1] - margin; x++) if (at < 0 || col[x] < col[at]) at = x;
    runs.splice(runs.indexOf(r), 1, [r[0], at], [at + 1, r[1]]);
  }
}

/** The box around everything opaque between columns x0 and x1. */
function boxOf({ w, h, d }, [x0, x1]) {
  let y0 = h, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = x0; x < x1; x++) if (d[(y * w + x) * 4 + 3]) { if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0, x1, y0, y1: y1 + 1 };
}

/** Column runs of opaque pixels, widest `count` kept, left to right: one box per figure. */
export function figures(img, count, gap = 6) {
  const { w, h, d } = img, col = new Uint32Array(w);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]) col[x]++;
  const runs = columnRuns(col, gap);
  splitTouching(runs, col, count);
  const boxes = runs.sort((a, b) => wide(b) - wide(a)).slice(0, count).sort((a, b) => a[0] - b[0]).map((run) => boxOf(img, run));
  if (boxes.length !== count) throw new Error(`found ${boxes.length} figures, wanted ${count}`);
  return boxes;
}

/** Where the body stands: the middle of the legs' span in the lowest fifth is unstable in a stride, so take the hips. */
function bodyX(img, b) {
  const { w, d } = img, hh = b.y1 - b.y0, ya = Math.round(b.y1 - hh * 0.5), yb = Math.round(b.y1 - hh * 0.38);
  let sum = 0, n = 0;
  for (let y = ya; y < yb; y++) {
    let a = -1, z = -1;
    for (let x = b.x0; x < b.x1; x++) if (d[(y * w + x) * 4 + 3]) { if (a < 0) a = x; z = x; }
    if (a >= 0) { sum += (a + z) / 2; n++; }
  }
  return n ? sum / n : (b.x0 + b.x1) / 2;
}

/**
 * One figure -> a frame of fw x fh art pixels, feet on row `foot`, body centred.
 * Each art pixel is the mean of the opaque source pixels under it; it is kept when at least `fill` of them are opaque.
 */
export function shrink(img, b, f, fw, fh, foot, { fill = 0.5, cx = null } = {}) {
  const out = new Img(fw, fh), { w, h, d } = img, mid = cx ?? bodyX(img, b);
  for (let ty = 0; ty < fh; ty++) for (let tx = 0; tx < fw; tx++) {
    const sx0 = mid + (tx - fw / 2) * f, sy0 = b.y1 + (ty - foot) * f;
    let r = 0, g = 0, bl = 0, n = 0, all = 0;
    for (let y = Math.floor(sy0); y < sy0 + f; y++) for (let x = Math.floor(sx0); x < sx0 + f; x++) {
      all++;
      if (x < b.x0 || x >= b.x1 || y < 0 || y >= h) continue;
      const i = (y * w + x) * 4;
      if (!d[i + 3]) continue;
      r += d[i]; g += d[i + 1]; bl += d[i + 2]; n++;
    }
    if (n >= all * fill) { const o = (ty * fw + tx) * 4; out.d[o] = r / n; out.d[o + 1] = g / n; out.d[o + 2] = bl / n; out.d[o + 3] = 255; }
  }
  return out;
}

/** Median cut over the opaque pixels of every frame: `size` colours. */
export function palette(frames, size = 28) {
  const pts = [];
  for (const f of frames) for (let i = 0; i < f.d.length; i += 4) if (f.d[i + 3]) pts.push([f.d[i], f.d[i + 1], f.d[i + 2]]);
  let boxes = [pts];
  while (boxes.length < size) {
    let bi = -1, best = 0, axis = 0;
    boxes.forEach((bx, i) => {
      if (bx.length < 2) return;
      for (let a = 0; a < 3; a++) {
        let lo = 255, hi = 0;
        for (const p of bx) { if (p[a] < lo) lo = p[a]; if (p[a] > hi) hi = p[a]; }
        const score = (hi - lo) * Math.sqrt(bx.length);
        if (score > best) { best = score; bi = i; axis = a; }
      }
    });
    if (bi < 0) break;
    const bx = boxes[bi].sort((p, q) => p[axis] - q[axis]), m = bx.length >> 1;
    boxes.splice(bi, 1, bx.slice(0, m), bx.slice(m));
  }
  return boxes.map((bx) => [0, 1, 2].map((a) => Math.round(bx.reduce((s, p) => s + p[a], 0) / bx.length)));
}

/** Snaps every opaque pixel to its nearest palette colour. */
export function lock(frame, pal) {
  const d = frame.d;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    let best = 0, bd = Infinity;
    for (let k = 0; k < pal.length; k++) { const p = pal[k], e = (d[i] - p[0]) ** 2 * 0.9 + (d[i + 1] - p[1]) ** 2 * 1.2 + (d[i + 2] - p[2]) ** 2 * 0.8; if (e < bd) { bd = e; best = k; } }
    d[i] = pal[best][0]; d[i + 1] = pal[best][1]; d[i + 2] = pal[best][2];
  }
  return frame;
}

/** Drops specks: opaque pixels in groups smaller than `min` (leftovers of the key). */
export function despeckle(frame, min = 6) {
  const { w, h, d } = frame, seen = new Uint8Array(w * h);
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || !d[s * 4 + 3]) continue;
    const group = [s]; seen[s] = 1;
    for (let q = 0; q < group.length; q++) {
      const p = group[q], x = p % w, y = (p / w) | 0;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const t = ny * w + nx;
        if (!seen[t] && d[t * 4 + 3]) { seen[t] = 1; group.push(t); }
      }
    }
    if (group.length < min) for (const p of group) d[p * 4 + 3] = 0;
  }
  return frame;
}

/** Edge pixels (opaque, touching nothing on a side) pulled toward ink: the outline the shrink washed out. */
export function edge(frame, ink = [26, 17, 12], t = 0.6) {
  const { w, h, d } = frame, src = d.slice();
  const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && src[(y * w + x) * 4 + 3] > 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!op(x, y) || (op(x - 1, y) && op(x + 1, y) && op(x, y - 1) && op(x, y + 1))) continue;
    const i = (y * w + x) * 4;
    for (let k = 0; k < 3; k++) d[i + k] = Math.round(src[i + k] + (ink[k] - src[i + k]) * t);
  }
  return frame;
}

/**
 * The whole route for one sheet. `stand` is the art-pixel height the first figure should get.
 * `centre: "box"` centres each figure on its own box (objects) instead of on its hips (people);
 * `ink: false` leaves the edge pixels as they came; `band` and `shade` widen the hunt for cast shadows (see `key`).
 */
export function cutSheet(file, { count, fw, fh, foot, stand, colours = 28, tol = 60, centre = "hips", ink = true, band, shade }) {
  const img = key(readPng(file), tol, { ...(band && { band }), ...(shade && { shade }) }), boxes = figures(img, count);
  const f = (boxes[0].y1 - boxes[0].y0) / stand, base = Math.max(...boxes.map((b) => b.y1));
  // one baseline for the row: a lifted foot in a stride must not drop the figure
  const frames = boxes.map((b) => despeckle(shrink(img, { ...b, y1: base }, f, fw, fh, foot, { cx: centre === "box" ? (b.x0 + b.x1) / 2 : null })));
  const pal = palette(frames, colours);
  return { frames: frames.map((fr) => (ink ? edge(lock(fr, pal)) : lock(fr, pal))), pal, factor: f, boxes };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [, , file, count = "8", out = "cut-preview.png"] = process.argv;
  const { frames, factor, boxes } = cutSheet(file, { count: +count, fw: 96, fh: 88, foot: 82, stand: 60 });
  const sheet = new Img(96 * frames.length, 88);
  for (let i = 0; i < sheet.d.length; i += 4) sheet.d.set([200, 176, 132, 255], i);
  frames.forEach((fr, i) => sheet.blit(fr, i * 96, 0));
  fs.writeFileSync(out, sheet.scaled(2).png());
  console.log(`${frames.length} frames, 1 art px = ${factor.toFixed(2)} source px, boxes ${boxes.map((b) => `${b.x1 - b.x0}x${b.y1 - b.y0}`).join(" ")} -> ${out}`);
}
