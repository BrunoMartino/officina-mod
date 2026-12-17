// Magnani Officina: the cast cut from generated pose sheets (tools/art/generated/raw)
// instead of drawn by the rig. Everything here works on the fine grid: FINE art
// pixels for each pixel of the room's logical grid, so a sheet written at
// EXPORT / FINE has the same size on disk and on screen as the one it replaces.
import { Img } from "./px.mjs";
import { cutSheet, readPng, key, figures, shrink, despeckle, edge, palette, lock } from "./cut.mjs";

export const FINE = 2;
const RAW = "tools/art/generated/raw";

// The poses of each sheet, left to right. Not every generation gave the same number.
const BASE = ["rest", "stepA", "stepB", "craft", "read", "wave", "proud"];
const MASTERS = {
  pittore: { file: "master-pittore", poses: BASE, extra: { file: "master-pittore-extra2", stand: 72, poses: [null, null, "glass", "glassLow", "horn", "think", "dip", null] } },
  scultore: { file: "master-scultore", poses: BASE, extra: { file: "master-scultore-extra", poses: [null, null, "glass", "glassLow", "horn", "think", "strike", null] } },
  ingegnere: { file: "master-ingegnere", poses: ["rest", "stepA", "stepB", "craft", "craft2", "read", "wave", "proud"], extra: { file: "master-ingegnere-extra2", poses: [null, null, "glass", "horn", "think", null, null] } },
  inventore: { file: "master-inventore", poses: ["rest", "stepA", "stepB", "craft", "think", "read", "wave", "proud"], extra: { file: "master-inventore-extra2", poses: [null, null, "glass", "horn", null, null] } },
  artigiano: { file: "master-artigiano", poses: BASE, extra: { file: "master-artigiano-extra", poses: [null, null, "glass", "horn", "think", null] } },
};
// `extra` is a second sheet of the same man, generated later for the poses the first lacks
// (hourglass, horn, hand on chin...). `null` is a figure of it that is not used; `stand` evens
// out the height when the two sheets drew him at different sizes (a taller feather, say).

// ---- colour ---------------------------------------------------------------

function hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function rgb(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r, g, b].map((v) => Math.round((v + m) * 255));
}

/**
 * A copy with one cloth dyed another colour: pixels whose hue lies in `from` (degrees, [lo, hi])
 * and that are at least `minSat` saturated and no lighter than `maxL` (parchment and skin are) take hue `h`, saturation scaled by `s` and lightness by `l`.
 */
function dye(img, from, { h, s = 1, l = 1 }, minSat = 0.3, maxL = 0.6) {
  const out = img.copy();
  for (let i = 0; i < out.d.length; i += 4) {
    if (!out.d[i + 3]) continue;
    const [hh, ss, ll] = hsl(out.d[i], out.d[i + 1], out.d[i + 2]);
    if (hh < from[0] || hh > from[1] || ss < minSat || ll > maxL) continue;
    out.d.set(rgb(h, Math.min(1, ss * s), Math.min(1, ll * l)), i);
  }
  return out;
}

// ---- masters --------------------------------------------------------------

// The artigiano's three coats: the generated ochre, then iron grey and olive.
const OCHRE = [33, 58];
const COATS = {
  artigiano2: (f) => dye(f, OCHRE, { h: 218, s: 0.3, l: 0.85 }, 0.4),
  artigiano3: (f) => dye(f, OCHRE, { h: 78, s: 0.75, l: 0.85 }, 0.4),
};
export const LOOKS = ["pittore", "scultore", "ingegnere", "inventore", "artigiano", "artigiano2", "artigiano3"];

/**
 * Every animation as [[frame key, ms], ...]. A key is a pose name, then `^` for
 * the raised copy and `<` for the mirrored one. Seven or eight poses carry eleven
 * animations: what the sheet has no pose for borrows the nearest one and breathes.
 */
function masterAnims(poses) {
  const has = (p) => poses.includes(p), think = has("think") ? "think" : "rest", glass = has("glass") ? "glass" : "rest", horn = has("horn") ? "horn" : "wave";
  const walk = (m) => [[`stepA${m}`, 150], [`rest^${m}`, 110], [`stepB${m}`, 150], [`rest^${m}`, 110]];
  const craft = has("strike") ? [["craft", 320], ["strike", 150], ["strike^", 110]]
    : has("dip") ? [["craft", 380], ["craft^", 220], ["craft", 380], ["dip", 520]]
    : has("craft2") ? [["craft", 420], ["craft2", 420]]
    : poses.indexOf("think") === 4 ? [["craft", 520], ["craft^", 260], ["craft", 520], ["think", 700]]
    : [["craft", 380], ["craft^", 220]];
  return {
    idle: [["rest", 2600], ["rest^", 1100]],
    walk: walk(""),
    walkL: walk("<"),
    craft,
    study: [["read", 760], ["read^", 380]],
    run: has("glassLow") ? [[glass, 420], [`${glass}^`, 420], ["glassLow", 420], ["glassLow^", 420]] : [[glass, 420], [`${glass}^`, 420]],
    call: [[`${horn}<`, 320], [`${horn}^<`, 320]],
    think: [[think, 1100], [`${think}^`, 700]],
    blocked: [["wave<", 330], ["wave^<", 330]],
    done: [["proud", 1700], ["proud^", 600]],
    wave: [["wave<", 260], ["wave^<", 260]],
  };
}

/**
 * One look -> its frames (fine grid, fw x fh, feet on row `foot`) and its trade's table
 * of [frame index, ms]. `fw`, `fh`, `foot` are fine pixels; `stand` is how tall he stands at rest.
 */
export function masterSet(look, { fw, fh, foot, stand = 68 }) {
  const trade = look.replace(/\d+$/, ""), base = masterPoses(look, MASTERS[trade], { fw, fh, foot, stand });
  const frames = [], seen = new Map();
  const index = (key) => {
    if (!seen.has(key)) {
      const [, pose, up, left] = /^(\w+?)(\^?)(<?)$/.exec(key);
      let img = base[pose];
      if (!img) throw new Error(`${look}: no pose ${pose}`);
      if (up) img = img.raised();
      if (left) img = img.flipped();
      seen.set(key, frames.length);
      frames.push(img);
    }
    return seen.get(key);
  };
  const table = Object.fromEntries(Object.entries(masterAnims(Object.keys(base))).map(([name, steps]) => [name, steps.map(([key, ms]) => [index(key), ms])]));
  return { trade, frames, table };
}

/** One look's poses by name, in its coat: the sheet's own, then the ones its `extra` sheet adds. */
function masterPoses(look, { file, poses, extra }, { fw, fh, foot, stand }) {
  const cut = cutSheet(`${RAW}/${file}.png`, { count: poses.length, fw, fh, foot, stand });
  const coat = COATS[look] ?? ((f) => f);
  const base = Object.fromEntries(poses.map((p, i) => [p, coat(cut.frames[i])]));
  if (extra) {
    // the second sheet takes the first one's colours, so the same cloth is the same paint
    const more = cutSheet(`${RAW}/${extra.file}.png`, { count: extra.poses.length, fw, fh, foot, stand: extra.stand ?? stand });
    extra.poses.forEach((p, i) => { if (p) base[p] = coat(lock(more.frames[i], cut.pal)); });
  }
  return base;
}

// ---- garzoni --------------------------------------------------------------

// Each prop's sheet: how many figures it came with, and which four serve as
// step, step, work, work.
const PROP_SHEETS = {
  bucket: { count: 4, pick: [0, 1, 2, 3] },
  canvas: { count: 4, pick: [0, 1, 2, 3] },
  scroll: { count: 4, pick: [0, 1, 2, 3] },
  chisel: { count: 4, pick: [0, 1, 2, 3] },
  square: { count: 4, pick: [0, 1, 2, 3] },
  astrolabe: { count: 4, pick: [0, 1, 2, 3] },
  sword: { file: "garzone-broadsword", count: 4, pick: [0, 1, 2, 3] },
  lantern: { count: 6, pick: [0, 1, 2, 4] },
  crate: { count: 4, pick: [0, 1, 2, 3] },
};
export const PROPS = Object.keys(PROP_SHEETS);

// The boy is generated in a green tunic, a colour nothing else on him has; each
// master's garzoni wear it dyed in their master's colour.
const GREEN = [80, 150];
const TUNICS = {
  pittore: { h: 222, s: 0.85, l: 1 },
  scultore: { h: 38, s: 0.4, l: 1.55 },
  ingegnere: { h: 156, s: 0.8, l: 0.8 },
  inventore: { h: 336, s: 0.8, l: 0.85 },
  artigiano: { h: 30, s: 0.75, l: 0.9 },
};

export const GARZONE_COLS = 12;
/** The same for every trade: where a prop's walk, walk left and work sit in its row of twelve. */
export const garzoneTable = Object.fromEntries(PROPS.map((prop, row) => [prop, {
  row,
  walk: [[0, 170], [1, 170]],
  walkL: [[4, 170], [5, 170]],
  work: [[8, 380], [9, 240], [10, 380], [11, 240]],
}]));

const cuts = new Map();
/** One trade's garzoni: nine rows of twelve frames (fine grid), blank where the table points at nothing. */
export function garzoneSet(trade, { gw, gh, foot, stand = 42 }) {
  const frames = [];
  for (const prop of PROPS) {
    const { file = `garzone-${prop}`, count, pick } = PROP_SHEETS[prop], id = `${prop}/${gw}/${gh}/${foot}/${stand}`;
    if (!cuts.has(id)) cuts.set(id, cutSheet(`${RAW}/${file}.png`, { count, fw: gw, fh: gh, foot, stand }).frames);
    const [a, b, w1, w2] = pick.map((i) => dye(cuts.get(id)[i], GREEN, TUNICS[trade], 0.3, 0.75));
    const blank = () => new Img(gw, gh);
    frames.push(a, b, blank(), blank(), a.flipped(), b.flipped(), blank(), blank(), w1, w1.raised(), w2, w2.raised());
  }
  return frames;
}

// ---- stations ---------------------------------------------------------------

// How tall (fine pixels) each station's first stage stands in its frame.
const STATION_STAND = { pittore: 78, scultore: 58, ingegnere: 70, inventore: 40, artigiano: 58 };

// A station generated again under another name (the pittore's portrait was repainted).
const STATION_FILES = { pittore: "station-pittore-finita" };

/** One trade's station in its five stages (fine grid, sw x sh, standing on the last row). */
export function stationSet(trade, { sw, sh }) {
  return cutSheet(`${RAW}/${STATION_FILES[trade] ?? `station-${trade}`}.png`, { count: 5, fw: sw, fh: sh, foot: sh, stand: STATION_STAND[trade], colours: 40, centre: "box", band: 0.14, shade: 40 }).frames;
}

// ---- the room ---------------------------------------------------------------

// Each generated wall: its file, where its floor begins (share of the height) and, for the hearth,
// the stretch of the picture's width that is used (`x`) and its own points of bare plaster (`bare`, see BARE).
// The generator puts the floor line where it likes; every wall is laid so that it falls on the same row.
const WALLS = {
  door: { file: "scene-door", floor: 0.9 },
  windowed: { file: "scene-windowed", floor: 0.815 },
  shelves: { file: "scene-shelves", floor: 0.9 },
  niche: { file: "scene-niche2", floor: 0.9 },
  hearth: { file: "scene-hearth2", floor: 0.875, x: [0.041, 0.707], bare: [[0.04, 0.3], [0.04, 0.7], [0.1, 0.12], [0.2, 0.5], [0.97, 0.09]] },
};
export const TILE_NAMES = ["door", "windowed", "shelves", "niche"];

/** Area-averages the source rectangle onto the target one; the two axes may shrink differently. */
function resample(src, [sx0, sy0, sx1, sy1], dst, [dx0, dy0, dx1, dy1]) {
  const fx = (sx1 - sx0) / (dx1 - dx0), fy = (sy1 - sy0) / (dy1 - dy0);
  for (let ty = dy0; ty < dy1; ty++) for (let tx = dx0; tx < dx1; tx++) {
    const ax = sx0 + (tx - dx0) * fx, ay = sy0 + (ty - dy0) * fy;
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = Math.floor(ay); y < Math.min(sy1, ay + fy); y++) for (let x = Math.floor(ax); x < Math.min(sx1, ax + fx); x++) {
      const i = (y * src.w + x) * 4;
      r += src.d[i]; g += src.d[i + 1]; b += src.d[i + 2]; n++;
    }
    if (n) dst.d.set([r / n, g / n, b / n, 255], (ty * dst.w + tx) * 4);
  }
}

function wall(name, w, th, floorTop) {
  const { file, floor, x = [0, 1], bare = BARE } = WALLS[name], src = readPng(`${RAW}/${file}.png`), out = new Img(w, th);
  const fy = Math.round(src.h * floor), x0 = Math.round(src.w * x[0]), x1 = Math.round(src.w * x[1]);
  resample(src, [x0, 0, x1, fy], out, [0, 0, w, floorTop]);
  resample(src, [x0, fy, x1, src.h], out, [0, floorTop, w, th]);
  return plaster(out, floorTop, bare);
}

// The generator paints the plaster a sunny ochre; the officina's walls are walnut brown
// (palette.mjs, wall3..wall5). Only the plaster is repainted: it is found by spreading from a few
// points of bare wall through everything ochre that touches it, so a gilt frame, the sky in a
// window or the brass on a shelf, each fenced by its own outline, keep their colour.
const BARE = [[0.12, 0.3], [0.88, 0.3], [0.3, 0.12], [0.7, 0.12], [0.25, 0.5], [0.75, 0.5], [0.5, 0.1], [0.015, 0.3], [0.985, 0.3], [0.015, 0.7], [0.985, 0.7], [0.06, 0.9], [0.94, 0.9]];
/** Every pixel of the mask `is` (rows of `w`) reached from the `seeds` through its four neighbours, in the order found. */
function spread(is, w, seeds) {
  const n = is.length, seen = new Uint8Array(n), found = [];
  const visit = (p) => { if (p >= 0 && p < n && is[p] && !seen[p]) { seen[p] = 1; found.push(p); } };
  seeds.forEach(visit);
  for (let q = 0; q < found.length; q++) {
    const p = found[q], x = p % w;
    for (const t of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) visit(t);
  }
  return found;
}

function plaster(img, floorTop, bare) {
  const { w, d } = img, is = new Uint8Array(w * floorTop);
  for (let p = 0; p < is.length; p++) {
    const [h, sat, l] = hsl(d[p * 4], d[p * 4 + 1], d[p * 4 + 2]);
    is[p] = h > 22 && h < 60 && sat > 0.25 && l > 0.24 && l < 0.7 ? 1 : 0;
  }
  for (const p of spread(is, w, bare.map(([fx, fy]) => Math.round(fy * floorTop) * w + Math.round(fx * w)))) {
    const [h, sat, l] = hsl(d[p * 4], d[p * 4 + 1], d[p * 4 + 2]);
    // lit plaster comes down to the walnut tones; plaster already in shade is darkened less, so it does not go black
    const k = 0.6 + 0.4 * Math.max(0, Math.min(1, (0.45 - l) / 0.3));
    d.set(rgb(29 + (h - 42) * 0.3, Math.min(0.42, sat * 0.5), l * k), p * 4);
  }
  return img;
}

/** Pulls column `x` of a wall toward the `shared` edge column: at `weight` 1 it is the shared one, at 0 its own. */
function fade(img, x, shared, weight) {
  for (let y = 0; y < img.h; y++) for (let k = 0; k < 3; k++) {
    const i = (y * img.w + x) * 4 + k;
    img.d[i] = img.d[i] * (1 - weight) + shared[y * 3 + k] * weight;
  }
}

/**
 * Tiles repeat side by side and the generator's edges never match, so the outer `seam` columns of
 * each are faded into one shared column (the mean of every edge): any tile then meets any other on
 * the same pixels.
 */
function fuseSeams(tiles, seam) {
  const { w: tw, h: th } = tiles[0], shared = new Float64Array(th * 3);
  for (const t of tiles) for (let y = 0; y < th; y++) for (const x of [0, tw - 1]) for (let k = 0; k < 3; k++) shared[y * 3 + k] += t.d[(y * tw + x) * 4 + k] / (tiles.length * 2);
  for (let k = 0; k < seam; k++) {
    const weight = 1 - k / seam;
    for (const t of tiles) { fade(t, k, shared, weight); fade(t, tw - 1 - k, shared, weight); }
  }
}

// The tiles' palette as first counted (median cut over the tiles and the first hearth together), in that order.
// It is kept as it was, so that repainting the hearth leaves every tile pixel alone.
const TILE_COLOURS = `
  0d0600 110a05 210d00 241407 341601 441803 272310 39250e 472609 43331c 423b20 4d361f 552403 542d10 513922 543b22
  583e1a 49372a 513b2a 543c29 563d2a 563f2b 573f2b 59402b 4c3b2d 55402d 59402c 59412d 5a422d 4e3d2f 58422f 594330
  5a432f 4e3e32 594431 413938 54493a 2f324d 4b5e55 4b65bf 548fe5 602509 61340e 5d4228 5f452f 604732 624b37 6c290c
  6f350c 69472c 694d34 7e310f 873c12 963e15 9b4518 aa4518 ae4c1c 735032 775330 a75121 9d5c24 be5520 c35b23 c56426
  d76123 d76728 de6e2a e6792c f2892e f69a2e 725235 7b5635 805835 835b36 865c37 b47136 f99d35 6e533a 875e39 8c643a
  cd7f3b f9ac3b feb13e 685749 785f4b 856f54 ae7e57 e3aa50 8f7f6c c4866d 8577aa 9ba899 7c9dcd dcb478 dbcfa4`;
const TILE_PALETTE = TILE_COLOURS.trim().split(/\s+/).map((hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)));

// ---- the hearth -------------------------------------------------------------

// The hearth is laid over the tiles wherever the room ends, at any offset, so it cannot meet them
// pixel by pixel. It brings no beam and no floor of its own: those rows are left clear and the tile
// behind shows through. And it begins with a timber post, behind which the tile's wall simply ends.
const BEAM = 8;    // rows the beam takes at the top of every tile
const POST = 8;    // how wide the post is
const SKIRT = 4;   // floor rows kept at the foot of the wall: the tiles' furniture reaches that far down

/** Makes pixel `p` of an image see-through. */
const clear = (img, p) => { img.d[p * 4 + 3] = 0; };

/** Clears the beam rows, and the floor wherever the terracotta reaches up from the bottom edge: what stands on it stays. */
function openToRoom(fire, floorTop) {
  const { w, h, d } = fire, is = new Uint8Array(w * h);
  for (let p = 0; p < BEAM * w; p++) clear(fire, p);
  for (let p = (floorTop + SKIRT) * w; p < is.length; p++) {
    const [hue, sat] = hsl(d[p * 4], d[p * 4 + 1], d[p * 4 + 2]);
    is[p] = hue > 4 && hue < 30 && sat > 0.4 ? 1 : 0;
  }
  const bottom = Array.from({ length: w }, (_, x) => (h - 1) * w + x);
  for (const p of spread(is, w, bottom)) clear(fire, p);
}

/** A timber post down the hearth's left edge: the beam of the tile `plain`, turned on end. */
function post(fire, plain, floorTop) {
  const along = Math.round(plain.w * 0.15);
  for (let y = BEAM; y < floorTop + SKIRT; y++) for (let x = 0; x < POST; x++) {
    const from = (x * plain.w + along + (y % 48)) * 4;
    fire.d.set(plain.d.subarray(from, from + 4), (y * fire.w + x) * 4);
  }
}

// What is where in the hearth's picture, in fine pixels: the box the cauldron and its chain hang in,
// the row its handle begins on, how far it is hoisted to leave the fire room, and where the logs stand.
const FIREBOX = { pot: [93, 61, 118, 98], handle: 79, up: 13, logs: [104, 110] };
// The flame sheet: six fires on the same logs. `burn` picks the low one that burns alone and the high one it leaps to.
const FLAMES = { file: "fire-flames", count: 6, burn: [0, 3], size: 48, stand: 29 };
const EMBER = [255, 150, 40];
// Sparks over each of the two fires, as [right of the logs' middle, above their foot].
const SPARKS = [[[-6, 21], [5, 26]], [[-15, 27], [-10, 34], [13, 31], [17, 22]]];

/** A copy with what hangs in the box painted out: each row runs evenly from the pixel at its left to the one at its right. */
function emptied(img, [x0, y0, x1, y1]) {
  const out = img.copy(), { w, d } = out;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const t = (x - x0 + 1) / (x1 - x0 + 1), left = (y * w + x0 - 1) * 4, right = (y * w + x1) * 4;
    for (let k = 0; k < 3; k++) d[(y * w + x) * 4 + k] = d[left + k] * (1 - t) + d[right + k] * t;
  }
  return out;
}

/** What hangs in the box, on a clear frame: its pixels wherever the emptied picture `bare` is not the same. */
function hanging(img, bare, [x0, y0, x1, y1], tol = 36) {
  const out = new Img(img.w, img.h);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * img.w + x) * 4;
    if (Math.hypot(img.d[i] - bare.d[i], img.d[i + 1] - bare.d[i + 1], img.d[i + 2] - bare.d[i + 2]) > tol) out.d.set(img.d.subarray(i, i + 4), i);
  }
  return out;
}

/** A copy with everything from row `y` down moved `up` rows, over what was there: a chain made shorter. */
function hoisted(img, y, up) {
  const out = new Img(img.w, img.h), row = img.w * 4;
  out.d.set(img.d.subarray(0, (y - up) * row));
  out.d.set(img.d.subarray(y * row), (y - up) * row);
  return out;
}

/** Firelight: every painted pixel within `reach` of the fire is pulled toward ember orange, less the farther it is. */
function glow(img, [cx, cy], reach, strength) {
  const { w, h, d } = img;
  for (let y = Math.max(0, cy - reach); y < Math.min(h, cy + reach); y++) for (let x = Math.max(0, cx - reach); x < Math.min(w, cx + reach); x++) {
    const i = (y * w + x) * 4, near = 1 - Math.hypot(x - cx, y - cy) / reach;
    if (!d[i + 3] || near <= 0) continue;
    for (let k = 0; k < 3; k++) d[i + k] += (EMBER[k] - d[i + k]) * strength * near * near;
  }
}

/** The light the fire throws into the room: the clear floor before the hearth takes a veil of ember orange, widening and thinning toward the front. */
function floorLight(img, cx, floorTop, half, strength) {
  const { w, h, d } = img;
  for (let y = floorTop + SKIRT; y < h; y++) {
    const k = y - floorTop, veil = Math.round(255 * strength * (1 - k / (h - floorTop)));
    for (let x = Math.max(0, cx - half - k); x < Math.min(w, cx + half + k); x++) {
      const i = (y * w + x) * 4;
      if (!d[i + 3]) d.set([...EMBER, veil], i);
    }
  }
}

/**
 * The hearth's two frames from its one picture: the cauldron is hung higher, and under it burns a fire cut
 * from the flame sheet, the low one in the first frame and the high one in the second, each with its own
 * sparks and its own light on the firebox and on the floor. The mod fades the second over the first and back.
 */
function hearthFrames(fire, floorTop) {
  const { pot, handle, up, logs } = FIREBOX, { file, count, burn, size, stand } = FLAMES;
  const bare = emptied(fire, pot), hung = hoisted(hanging(fire, bare, pot), handle, up);
  const flames = cutSheet(`${RAW}/${file}.png`, { count, fw: size, fh: size, foot: size, stand, centre: "box", ink: false }).frames;
  return burn.map((flame, lit) => {
    const frame = bare.copy();
    glow(frame, logs, 38, 0.22 + 0.2 * lit);
    frame.blit(flames[flame], logs[0] - size / 2, logs[1] - size).blit(hung);
    for (const [x, y] of SPARKS[lit]) frame.set(logs[0] + x, logs[1] - y, [...EMBER, 255]);
    floorLight(frame, logs[0], floorTop, 22, 0.16 + 0.12 * lit);
    return frame;
  });
}

/** The four wall tiles and the two hearth frames, fine grid: the tiles' seams fused, tiles and hearth each on their own palette. */
export function room({ tw, th, floorTop, hearthW, seam = 10, colours = 64 }) {
  const tiles = Object.fromEntries(TILE_NAMES.map((n) => [n, wall(n, tw, th, floorTop)])), all = Object.values(tiles);
  fuseSeams(all, seam);
  for (const t of all) lock(t, TILE_PALETTE);
  const fire = wall("hearth", hearthW, th, floorTop);
  openToRoom(fire, floorTop);
  post(fire, tiles.niche, floorTop);
  const hearth = hearthFrames(fire, floorTop), pal = palette(hearth, colours);
  for (const f of hearth) lock(f, pal);
  return { tiles, hearth };
}

// ---- what hangs on the walls ------------------------------------------------

// Banners, studies and household things hung on the bare plaster, cut from sheets of five objects in a row.
// Each sheet lists its figures left to right as [name, rows]: how tall the piece hangs, in logical pixels.
// A figure listed as `null` is not used.
const DECOR_SHEETS = {
  "decor-cloth": [["banner", 21], ["shield", 12], ["tapestry", 19], ["pennant", 20], ["wreath", 12]],
  "decor-studies": [["machine", 13], ["study", 12], ["tondo", 13], null, ["mirror", 8]],
  "decor-craft": [null, ["garlic", 17], ["lute", 19], ["pans", 12], ["basil", 12]],
  "decor-extra": [["plate", 12], ["hat", 16], ["posy", 17], null, null],
};
const DECOR_COLOURS = 48;
// The shadow a piece throws on the plaster behind it, down and to the right like the tiles' own: [dx, dy, alpha] in fine pixels, the nearer the darker.
const DECOR_SHADOW = [[1, 1, 110], [2, 2, 60]];
const SHADE = [22, 10, 2];
// The generator lights every object in plain daylight; the room is lit by a low sun: [red, green, blue] kept of each.
const DUSK = [0.96, 0.9, 0.82];

/** Brings a piece into the room's light. */
function atDusk(piece) {
  for (let i = 0; i < piece.d.length; i += 4) for (let k = 0; k < 3; k++) piece.d[i + k] *= DUSK[k];
  return piece;
}

/** The part of an image that holds something, cut out to whole logical pixels. */
function cropped(img) {
  let x0 = img.w, y0 = img.h, x1 = 0, y1 = 0;
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    if (!img.get(x, y)[3]) continue;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1);
  }
  const w = Math.ceil((x1 - x0) / FINE) * FINE, h = Math.ceil((y1 - y0) / FINE) * FINE;
  return new Img(w, h).blit(img, -x0, -y0);
}

/** One figure of a decoration sheet on the fine grid, its box `rows` logical pixels tall, in a frame that just holds what is left of it. */
function decorPiece(img, box, rows) {
  const fh = rows * FINE, f = (box.y1 - box.y0) / fh, fw = Math.ceil((box.x1 - box.x0) / f) + FINE;
  return atDusk(cropped(despeckle(shrink(img, box, f, fw, fh, fh, { cx: (box.x0 + box.x1) / 2 }))));
}

/** The piece in a frame one logical pixel larger each way, over the shadow it throws on the wall. */
function onWall(piece) {
  const out = new Img(piece.w + FINE, piece.h + FINE);
  for (const [dx, dy, alpha] of DECOR_SHADOW) {
    for (let y = 0; y < piece.h; y++) for (let x = 0; x < piece.w; x++) {
      if (piece.get(x, y)[3] && !out.get(x + dx, y + dy)[3]) out.set(x + dx, y + dy, [...SHADE, alpha]);
    }
  }
  return out.blit(piece);
}

/**
 * Every wall decoration as { name, w, h, frame }: `frame` on the fine grid with its shadow, `w` and `h` its size
 * in logical pixels. All of them share one palette.
 */
export function decorSet() {
  const cut = [];
  for (const [file, figs] of Object.entries(DECOR_SHEETS)) {
    const img = key(readPng(`${RAW}/${file}.png`), 60, { band: 1, shade: 40 }), boxes = figures(img, figs.length);
    figs.forEach((fig, i) => { if (fig) cut.push({ name: fig[0], piece: decorPiece(img, boxes[i], fig[1]) }); });
  }
  const pal = palette(cut.map((c) => c.piece), DECOR_COLOURS);
  return cut.map(({ name, piece }) => {
    const frame = onWall(edge(lock(piece, pal)));
    return { name, w: frame.w / FINE, h: frame.h / FINE, frame };
  });
}

// Where each tile's plaster is bare, as [x, y, width, height] in logical pixels: clear of the tile's own things and of
// the pilaster at its edges, and high on the wall (rows 5 to 24), over the heads of the cast, the highest a raised arm or hammer
// reaches (row 25) and the tops of the stations.
const DECOR_SLOTS = {
  door: { a: [9, 5, 14, 20], b: [24, 5, 15, 20], c: [96, 5, 16, 20] },
  windowed: { a: [9, 5, 15, 20], b: [27, 5, 16, 20], c: [77, 5, 36, 14], d: [104, 5, 8, 20] },
  shelves: { a: [9, 5, 14, 20], b: [24, 5, 15, 20], c: [97, 5, 15, 20] },
  niche: { a: [9, 5, 15, 20], b: [22, 5, 16, 20], c: [93, 5, 15, 20] },
};
// What hangs in which slot. A tile that comes again along the wall takes its next line, so a long room does not
// repeat itself before the third time round; no piece hangs twice on one tile or on two tiles side by side.
const HANGS = {
  door: [{ a: "banner", c: "shield" }],
  windowed: [{ b: "machine", d: "lute" }, { a: "pennant", c: "mirror" }, { b: "plate", d: "tapestry" }],
  shelves: [{ a: "garlic", c: "pans" }, { b: "basil", c: "posy" }, { a: "hat", c: "machine" }],
  niche: [{ b: "tondo", c: "tapestry" }, { a: "wreath", b: "study" }, { b: "pennant", c: "shield" }],
};

/** The tile at `index` along the wall, as the mod lays them: the door once, then the others in turn. */
export function tileAt(index) {
  const others = TILE_NAMES.length - 1;
  return index === 0 ? TILE_NAMES[0] : TILE_NAMES[1 + ((index - 1) % others)];
}

/** How many times the tile at `index` has already come along the wall. */
function turnOf(index) {
  return index === 0 ? 0 : Math.floor((index - 1) / (TILE_NAMES.length - 1));
}

/**
 * Every tile's decorations as plain data, for the mod to read: { tile: [turn, ...] }, a turn being a list of
 * [piece, x, y] with x and y in logical pixels inside the tile. Each piece hangs in the middle of its slot.
 * `pieces` is what `decorSet` returns; a piece larger than its slot is an error.
 */
export function decorPlans(pieces) {
  const size = Object.fromEntries(pieces.map(({ name, w, h }) => [name, { w, h }]));
  const hang = (tile, slot, piece) => {
    const [x, y, w, h] = DECOR_SLOTS[tile][slot], p = size[piece];
    if (!p || p.w > w || p.h > h) throw new Error(`${tile}/${slot}: ${piece} does not fit`);
    return [piece, x + Math.floor((w - p.w) / 2), y + Math.floor((h - p.h) / 2)];
  };
  const turn = (tile, hangs) => Object.entries(hangs).map(([slot, piece]) => hang(tile, slot, piece));
  return Object.fromEntries(Object.entries(HANGS).map(([tile, turns]) => [tile, turns.map((hangs) => turn(tile, hangs))]));
}

/** What hangs on the tile `name` standing at `index` along the wall: its turn of `plans` (see `decorPlans`). */
export function decorPlan(plans, name, index) {
  const turns = plans[name];
  return turns[turnOf(index) % turns.length];
}
