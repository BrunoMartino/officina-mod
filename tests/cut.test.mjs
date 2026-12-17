// tools/art/cut.mjs on small images built in memory: never the generated sheets.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Img } from "../tools/art/px.mjs";
import { key, figures, shrink, palette, lock, despeckle, edge, cutSheet } from "../tools/art/cut.mjs";

const KEY = [255, 0, 255, 255], BLUE = [40, 60, 200, 255], INK = [30, 30, 30, 255], SHADE = [128, 0, 128, 255];
const canvas = (w, h, c = KEY) => new Img(w, h).rect(0, 0, w, h, c);
const alpha = (img, x, y) => img.d[(y * img.w + x) * 4 + 3];
const rgb = (img, x, y) => [...img.d.subarray((y * img.w + x) * 4, (y * img.w + x) * 4 + 3)];
const opaque = (img) => { let n = 0; for (let i = 3; i < img.d.length; i += 4) if (img.d[i]) n++; return n; };
/** The box of everything opaque: [x0, y0, x1, y1], ends included. */
function bounds(img) {
  let x0 = img.w, y0 = img.h, x1 = -1, y1 = -1;
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) if (alpha(img, x, y)) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return [x0, y0, x1, y1];
}
const colours = (img) => { const s = new Set(); for (let i = 0; i < img.d.length; i += 4) if (img.d[i + 3]) s.add(`${img.d[i]},${img.d[i + 1]},${img.d[i + 2]}`); return s; };

// ---- key --------------------------------------------------------------------

test("key: the key colour goes, the figure stays", () => {
  const img = key(canvas(100, 60).rect(40, 20, 10, 20, BLUE));
  assert.equal(opaque(img), 10 * 20);
  assert.equal(alpha(img, 0, 0), 0);
  assert.equal(alpha(img, 99, 59), 0);
  assert.deepEqual(rgb(img, 45, 30), [40, 60, 200]);
});

test("key: a colour within the tolerance of the key goes too, one beyond it stays", () => {
  const img = key(canvas(100, 60).rect(10, 20, 5, 5, [230, 20, 240, 255]).rect(60, 20, 5, 5, [180, 60, 180, 255]));
  assert.equal(alpha(img, 12, 22), 0);     // 35 away from the key
  assert.equal(alpha(img, 62, 22), 255);   // 120 away
});

test("key: an unbroken ground line across most of the row is removed", () => {
  const img = key(canvas(100, 60).rect(40, 20, 10, 20, BLUE).rect(5, 45, 90, 1, INK));
  for (let x = 0; x < 100; x++) assert.equal(alpha(img, x, 45), 0, `x ${x}`);
  assert.equal(opaque(img), 10 * 20);
});

test("key: a row of wide figures, opaque for most of its width but broken, is not removed", () => {
  // three torsos of 25 in a row of 100: 75% opaque, longest run 25%
  const img = canvas(100, 60);
  for (const x of [5, 37, 70]) img.rect(x, 15, 25, 20, BLUE);
  key(img);
  assert.equal(opaque(img), 3 * 25 * 20);
  for (const x of [5, 37, 70]) assert.equal(alpha(img, x + 12, 25), 255);
});

test("key: a line shorter than the threshold is left alone", () => {
  const img = key(canvas(100, 60).rect(20, 30, 55, 1, INK));
  assert.equal(opaque(img), 55);
});

test("key: a darker shade of the key is a shadow only in the lowest band", () => {
  const img = canvas(100, 60).rect(40, 20, 10, 31, BLUE);   // feet on row 50
  img.rect(50, 49, 10, 2, SHADE);                            // a cast shadow by the feet
  img.rect(42, 25, 4, 3, SHADE);                             // the same paint high on the robe
  key(img);
  for (let x = 50; x < 60; x++) for (const y of [49, 50]) assert.equal(alpha(img, x, y), 0, `shadow ${x},${y}`);
  for (let x = 42; x < 46; x++) for (const y of [25, 26, 27]) assert.equal(alpha(img, x, y), 255, `robe ${x},${y}`);
  assert.equal(alpha(img, 45, 50), 255);                     // the feet themselves stay
});

test("key: `band` widens the hunt for shadows", () => {
  const draw = () => canvas(100, 60).rect(40, 20, 10, 31, BLUE).rect(50, 40, 10, 2, SHADE);
  assert.equal(alpha(key(draw()), 55, 40), 255);                        // 10 rows above the feet: outside 5%
  assert.equal(alpha(key(draw(), 60, { band: 0.25 }), 55, 40), 0);      // inside 25%
});

// ---- figures ----------------------------------------------------------------

test("figures: N separate figures give N boxes, left to right, tight", () => {
  const img = new Img(160, 80).rect(10, 10, 30, 40, BLUE).rect(60, 20, 30, 50, BLUE).rect(110, 5, 30, 60, BLUE);
  assert.deepEqual(figures(img, 3), [
    { x0: 10, x1: 40, y0: 10, y1: 50 },
    { x0: 60, x1: 90, y0: 20, y1: 70 },
    { x0: 110, x1: 140, y0: 5, y1: 65 },
  ]);
});

test("figures: a figure against the right edge is still closed", () => {
  const img = new Img(100, 60).rect(10, 10, 30, 40, BLUE).rect(70, 10, 30, 40, BLUE);
  assert.deepEqual(figures(img, 2).map((b) => [b.x0, b.x1]), [[10, 40], [70, 100]]);
});

test("figures: the widest `count` runs are kept, a speck beside them is not a figure", () => {
  const img = new Img(160, 80).rect(10, 10, 30, 40, BLUE).rect(60, 30, 4, 6, BLUE).rect(100, 10, 30, 40, BLUE);
  assert.deepEqual(figures(img, 2).map((b) => [b.x0, b.x1]), [[10, 40], [100, 130]]);
});

test("figures: two figures that touch are cut at the thinnest column", () => {
  const img = new Img(100, 60).rect(10, 10, 30, 40, BLUE).rect(44, 10, 30, 40, BLUE);
  img.rect(40, 28, 4, 6, BLUE);                              // a sleeve joining them...
  for (const y of [28, 29, 30]) img.clear(42, y);            // ...thinnest at column 42
  assert.deepEqual(figures(img, 2).map((b) => [b.x0, b.x1]), [[10, 42], [43, 74]]);
});

test("figures: says so when it cannot find the count asked for", () => {
  const img = new Img(100, 60).rect(10, 10, 30, 40, BLUE);
  assert.throws(() => figures(img, 3), /found 1 figures, wanted 3/);
  assert.throws(() => figures(new Img(50, 50), 1), /found 0 figures, wanted 1/);
});

// ---- shrink -----------------------------------------------------------------

const BLOCK = { x0: 30, x1: 70, y0: 10, y1: 90 };              // 40 x 80 source pixels
const block = () => new Img(100, 100).rect(30, 10, 40, 80, BLUE);

test("shrink: the frame has the size asked for, whatever the figure's", () => {
  for (const [fw, fh] of [[24, 30], [48, 44], [7, 9]]) {
    const out = shrink(block(), BLOCK, 4, fw, fh, fh - 2, { cx: 50 });
    assert.deepEqual([out.w, out.h, out.d.length], [fw, fh, fw * fh * 4]);
  }
});

test("shrink: the figure is `factor` times smaller, with its feet on the row asked for", () => {
  const out = shrink(block(), BLOCK, 4, 24, 30, 26, { cx: 50 });
  // 40 x 80 at 1:4 is 10 x 20; the last opaque row is the one above `foot`, centred on column fw / 2
  assert.deepEqual(bounds(out), [7, 6, 16, 25]);
  assert.equal(opaque(out), 10 * 20);
  assert.deepEqual(rgb(out, 12, 15), [40, 60, 200]);
});

test("shrink: moving `foot` moves the figure and nothing else", () => {
  const a = bounds(shrink(block(), BLOCK, 4, 24, 30, 26, { cx: 50 })), b = bounds(shrink(block(), BLOCK, 4, 24, 30, 22, { cx: 50 }));
  assert.deepEqual(b, [a[0], a[1] - 4, a[2], a[3] - 4]);
});

test("shrink: without `cx` the figure is centred on its hips", () => {
  const [x0, , x1] = bounds(shrink(block(), BLOCK, 4, 24, 30, 26));
  assert.ok(Math.abs((x0 + x1 + 1) / 2 - 12) <= 1, `centre ${(x0 + x1 + 1) / 2}`);
});

test("shrink: pixels of the neighbouring figure, outside the box, are left out", () => {
  const img = block().rect(70, 10, 20, 80, INK);              // a neighbour touching the box's right side
  const out = shrink(img, BLOCK, 4, 24, 30, 26, { cx: 50 });
  assert.deepEqual(bounds(out), [7, 6, 16, 25]);
  assert.deepEqual([...colours(out)], ["40,60,200"]);
});

test("shrink: an art pixel is kept only when at least `fill` of its source pixels are opaque", () => {
  // the right column of art pixels is covered 1 in 4 (one source column of four)
  const img = new Img(100, 100).rect(30, 10, 37, 80, BLUE), b = { ...BLOCK, x1: 67 };
  assert.equal(bounds(shrink(img, b, 4, 24, 30, 26, { cx: 50 }))[2], 15);
  assert.equal(bounds(shrink(img, b, 4, 24, 30, 26, { cx: 50, fill: 0.25 }))[2], 16);
});

// ---- palette, lock ----------------------------------------------------------

test("palette: never more colours than asked for; two flat colours come back as themselves", () => {
  const img = new Img(8, 4).rect(0, 0, 4, 4, BLUE).rect(4, 0, 4, 4, [200, 150, 40, 255]);
  assert.deepEqual(palette([img], 2).sort((a, b) => a[0] - b[0]), [[40, 60, 200], [200, 150, 40]]);
  const pal = palette([img], 28);
  assert.ok(pal.length <= 28);
  for (const c of pal) assert.ok(c.length === 3 && c.every((v) => Number.isInteger(v) && v >= 0 && v <= 255));
});

test("palette: transparent pixels do not count", () => {
  const img = new Img(4, 4).rect(0, 0, 2, 4, BLUE);
  img.d.set([9, 9, 9, 0], 3 * 4);                              // paint under zero alpha
  assert.deepEqual(palette([img], 1), [[40, 60, 200]]);
});

function noise(w, h) {
  const img = new Img(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((x + y) % 5) img.rect(x, y, 1, 1, [(x * 37) % 256, (y * 53) % 256, (x * y * 7) % 256, 255]);
  return img;
}

test("lock: every colour that comes out belongs to the palette", () => {
  const pal = [[200, 30, 30], [30, 200, 30], [30, 30, 200], [240, 240, 240]], img = noise(16, 12), before = opaque(img);
  lock(img, pal);
  const allowed = new Set(pal.map((c) => c.join(",")));
  for (const c of colours(img)) assert.ok(allowed.has(c), c);
  assert.equal(opaque(img), before);                           // nothing appears, nothing disappears
});

test("lock: a pixel takes the nearest colour", () => {
  const img = new Img(2, 1).rect(0, 0, 1, 1, [250, 20, 10, 255]).rect(1, 0, 1, 1, [10, 30, 180, 255]);
  lock(img, [[255, 0, 0], [0, 0, 255]]);
  assert.deepEqual([rgb(img, 0, 0), rgb(img, 1, 0)], [[255, 0, 0], [0, 0, 255]]);
});

test("lock: with the palette cut from the same frames, the frame keeps to `size` colours", () => {
  const img = noise(20, 20), pal = palette([img], 6);
  lock(img, pal);
  assert.ok(colours(img).size <= 6);
});

// ---- despeckle --------------------------------------------------------------

test("despeckle: a group smaller than the minimum goes, one of the minimum stays", () => {
  const img = new Img(20, 10).rect(1, 1, 5, 1, BLUE).rect(10, 1, 6, 1, BLUE);
  despeckle(img, 6);
  assert.deepEqual(bounds(img), [10, 1, 15, 1]);
  assert.equal(opaque(img), 6);
});

test("despeckle: pixels that only touch by a corner are separate groups", () => {
  const img = new Img(10, 10).rect(1, 1, 3, 1, BLUE).rect(4, 2, 3, 1, BLUE);   // 3 + 3, corner to corner
  assert.equal(opaque(despeckle(img, 6)), 0);
  const bent = new Img(10, 10).rect(1, 1, 3, 1, BLUE).rect(3, 2, 3, 1, BLUE);   // 3 + 3, side to side
  assert.equal(opaque(despeckle(bent, 6)), 6);
});

test("despeckle: the default minimum is 6, and the figure is untouched", () => {
  const img = new Img(30, 30).rect(5, 5, 10, 20, BLUE).rect(20, 3, 1, 5, BLUE);
  despeckle(img);
  assert.deepEqual(bounds(img), [5, 5, 14, 24]);
  assert.equal(opaque(img), 200);
});

// ---- edge -------------------------------------------------------------------

test("edge: border pixels are pulled toward ink, inner ones keep their colour", () => {
  const img = edge(new Img(10, 10).rect(2, 2, 5, 5, [200, 200, 200, 255]), [0, 0, 0], 0.5);
  assert.deepEqual(rgb(img, 4, 4), [200, 200, 200]);
  assert.deepEqual(rgb(img, 2, 4), [100, 100, 100]);
  assert.deepEqual(rgb(img, 6, 6), [100, 100, 100]);
  assert.equal(opaque(img), 25);
});

// ---- the whole route, through a PNG on disk ---------------------------------

test("cutSheet: a sheet of three figures on the key gives three frames on one baseline, in palette colours", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "officina-cut-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const sheet = canvas(300, 120);
  // heads of one colour, robes of another; the middle one lifts his feet eight rows (a stride)
  [[30, 100], [130, 92], [230, 100]].forEach(([x, feet]) => sheet.rect(x, 20, 40, 30, [220, 180, 140, 255]).rect(x, 50, 40, feet - 50, BLUE));
  const file = path.join(dir, "sheet.png");
  fs.writeFileSync(file, sheet.png());
  const { frames, pal, factor, boxes } = cutSheet(file, { count: 3, fw: 24, fh: 30, foot: 26, stand: 20, colours: 4, ink: false });
  assert.equal(frames.length, 3);
  assert.equal(boxes.length, 3);
  assert.equal(factor, 4);                                     // 80 source rows stand 20 art pixels tall
  assert.ok(pal.length <= 4);
  const allowed = new Set(pal.map((c) => c.join(",")));
  for (const f of frames) {
    assert.deepEqual([f.w, f.h], [24, 30]);
    for (const c of colours(f)) assert.ok(allowed.has(c), c);
    for (let x = 0; x < f.w; x++) assert.equal(alpha(f, x, 26), 0);   // nothing below the feet
  }
  assert.equal(bounds(frames[0])[3], 25);                      // feet on the row above `foot`
  assert.equal(bounds(frames[2])[3], 25);
  assert.equal(bounds(frames[0])[1], 6);                       // and 20 tall
  assert.equal(bounds(frames[1])[3], 23);                         // the lifted feet stay lifted: one baseline for the row
});

test("cutSheet: fails with the count it found when the sheet has fewer figures", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "officina-cut-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "one.png");
  fs.writeFileSync(file, canvas(200, 100).rect(30, 20, 40, 60, BLUE).png());
  assert.throws(() => cutSheet(file, { count: 4, fw: 24, fh: 30, foot: 26, stand: 20 }), /found 1 figures, wanted 4/);
});
