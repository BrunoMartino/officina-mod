// readPng (tools/art/cut.mjs) and the two frame helpers of px.mjs, on files built here byte by
// byte: never the generated sheets.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { Img } from "../tools/art/px.mjs";
import { readPng } from "../tools/art/cut.mjs";

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
function chunk(kind, data, { crc } = {}) {
  const out = Buffer.alloc(12 + data.length), body = Buffer.concat([Buffer.from(kind, "latin1"), Buffer.from(data)]);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc ?? zlib.crc32(body) >>> 0, 8 + data.length);
  return out;
}
/** A PNG from its parts. `rows` are the filtered rows as stored: [filter byte, ...bytes]. */
function png({ w, h, type = 2, depth = 8, interlace = 0, rows, raw = Buffer.from(rows.flat()), after = [] }) {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4);
  head.set([depth, type, 0, 0, interlace], 8);
  return Buffer.concat([SIGNATURE, chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0)), ...after]);
}
let dir;
test.before(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), "officina-png-")); });
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
let serial = 0;
const read = (bytes) => { const file = path.join(dir, `${serial++}.png`); fs.writeFileSync(file, bytes); return readPng(file); };
/** The pixels as [[r, g, b, a], ...]. */
const pixels = (img) => Array.from({ length: img.w * img.h }, (_, i) => [...img.d.subarray(i * 4, i * 4 + 4)]);
const grey = (...vs) => vs.map((v) => [v, v, v, 255]);

function noise(w, h) {
  const img = new Img(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((x + y) % 5) img.rect(x, y, 1, 1, [(x * 37) % 256, (y * 53) % 256, (x * y * 7) % 256, 255]);
  return img;
}

// ---- what it reads --------------------------------------------------------------

test("readPng reads back what Img.png wrote", () => {
  const img = noise(23, 17), back = read(img.png());
  assert.deepEqual([back.w, back.h], [23, 17]);
  assert.deepEqual(Buffer.from(back.d), Buffer.from(img.d));
});

test("readPng: an RGB image comes out opaque", () => {
  const img = read(png({ w: 2, h: 2, rows: [[0, 10, 20, 30, 40, 50, 60], [0, 70, 80, 90, 100, 110, 120]] }));
  assert.deepEqual([img.w, img.h], [2, 2]);
  assert.deepEqual(pixels(img), [[10, 20, 30, 255], [40, 50, 60, 255], [70, 80, 90, 255], [100, 110, 120, 255]]);
});

test("readPng: an RGBA image keeps its alpha", () => {
  const img = read(png({ w: 2, h: 1, type: 6, rows: [[0, 10, 20, 30, 0, 40, 50, 60, 128]] }));
  assert.deepEqual(pixels(img), [[10, 20, 30, 0], [40, 50, 60, 128]]);
});

test("readPng: filter 1 (sub) adds the pixel to the left", () => {
  const img = read(png({ w: 3, h: 1, rows: [[1, 10, 20, 30, 5, 5, 5, 250, 0, 1]] }));
  assert.deepEqual(pixels(img), [[10, 20, 30, 255], [15, 25, 35, 255], [9, 25, 36, 255]]);   // 15 + 250 wraps to 9
});

test("readPng: filter 2 (up) adds the pixel above; the first row has nothing above", () => {
  const img = read(png({ w: 2, h: 2, rows: [[2, 10, 20, 30, 40, 50, 60], [2, 1, 2, 3, 4, 5, 6]] }));
  assert.deepEqual(pixels(img), [[10, 20, 30, 255], [40, 50, 60, 255], [11, 22, 33, 255], [44, 55, 66, 255]]);
});

test("readPng: filter 3 (average) adds the floor of the mean of left and above", () => {
  const img = read(png({ w: 2, h: 2, rows: [[0, 10, 20, 30, 40, 50, 61], [3, 0, 0, 0, 0, 0, 1]] }));
  // first pixel: (0 + up) >> 1; second: (left + up) >> 1
  assert.deepEqual(pixels(img).slice(2), [[5, 10, 15, 255], [22, 30, 39, 255]]);
});

test("readPng: filter 4 (Paeth) takes left, above or above-left, whichever is nearest", () => {
  // above-left 15, above 20, left 10: 10 + 20 - 15 = 15 is nearest to above-left
  const corner = read(png({ w: 2, h: 2, rows: [[0, 15, 15, 15, 20, 20, 20], [4, 251, 251, 251, 3, 3, 3]] }));
  assert.deepEqual(pixels(corner), grey(15, 20, 10, 18));
  // above-left 10, above 40, left 10: 40 is nearest to above
  const above = read(png({ w: 2, h: 2, rows: [[0, 10, 10, 10, 40, 40, 40], [4, 0, 0, 0, 1, 1, 1]] }));
  assert.deepEqual(pixels(above), grey(10, 40, 10, 41));
  // above-left 40, above 40, left 90: 90 is nearest to left
  const left = read(png({ w: 2, h: 2, rows: [[0, 40, 40, 40, 40, 40, 40], [4, 50, 50, 50, 2, 2, 2]] }));
  assert.deepEqual(pixels(left), grey(40, 40, 90, 92));
  // on the first row there is only the left
  const first = read(png({ w: 2, h: 1, rows: [[4, 7, 7, 7, 1, 1, 1]] }));
  assert.deepEqual(pixels(first), grey(7, 8));
});

test("readPng: each row may use a filter of its own", () => {
  const img = read(png({ w: 2, h: 3, rows: [[1, 10, 10, 10, 5, 5, 5], [2, 1, 1, 1, 1, 1, 1], [0, 9, 9, 9, 8, 8, 8]] }));
  assert.deepEqual(pixels(img), grey(10, 15, 11, 16, 9, 8));
});

test("readPng: pixel data split over several IDAT chunks is one stream", () => {
  const whole = png({ w: 2, h: 1, rows: [[0, 1, 2, 3, 4, 5, 6]] });
  const idat = zlib.deflateSync(Buffer.from([0, 1, 2, 3, 4, 5, 6]));
  const split = Buffer.concat([whole.subarray(0, 33), chunk("IDAT", idat.subarray(0, 3)), chunk("IDAT", idat.subarray(3)), chunk("IEND", Buffer.alloc(0))]);
  assert.deepEqual(pixels(read(split)), [[1, 2, 3, 255], [4, 5, 6, 255]]);
});

test("readPng: whatever follows IEND is ignored", () => {
  const img = read(png({ w: 1, h: 1, rows: [[0, 1, 2, 3]], after: [Buffer.from("anything at all, not even a chunk")] }));
  assert.deepEqual(pixels(img), [[1, 2, 3, 255]]);
});

// ---- what it refuses --------------------------------------------------------------

test("readPng: a file that is not a PNG", () => {
  assert.throws(() => read(Buffer.from("GIF89a, or so it says")), /not a PNG/);
  assert.throws(() => read(Buffer.alloc(0)), /not a PNG/);
  assert.throws(() => read(SIGNATURE.subarray(0, 7)), /not a PNG/);
});

test("readPng: a file cut short", () => {
  const whole = png({ w: 2, h: 2, rows: [[0, 1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5, 6]] });
  assert.throws(() => read(SIGNATURE), /truncated PNG/);                               // nothing after the signature
  assert.throws(() => read(whole.subarray(0, 20)), /truncated PNG/);                   // inside the header chunk
  assert.throws(() => read(whole.subarray(0, whole.length - 12)), /truncated PNG/);    // no IEND
  assert.throws(() => read(whole.subarray(0, whole.length - 1)), /truncated PNG/);     // IEND without its last byte
});

test("readPng: a chunk whose checksum does not match", () => {
  const bad = png({ w: 2, h: 1, rows: [[0, 1, 2, 3, 4, 5, 6]] });
  bad[bad.length - 12 - 5] ^= 1;                                                       // a byte of the pixel data's checksum
  assert.throws(() => read(bad), /corrupt PNG \(bad checksum\)/);
  const patched = new Img(2, 2).png();
  patched[8 + 8 + 9] = 2;                                                              // the header edited, its checksum not
  assert.throws(() => read(patched), /corrupt PNG \(bad checksum\)/);
});

test("readPng: kinds of PNG it does not read (with a sound checksum)", () => {
  const rows = [[0, 1, 2, 3, 4, 5, 6]];
  for (const [what, opts] of [["greyscale", { type: 0 }], ["palette", { type: 3 }], ["grey + alpha", { type: 4 }], ["16 bit", { depth: 16 }], ["interlaced", { interlace: 1 }]]) {
    assert.throws(() => read(png({ w: 2, h: 1, rows, ...opts })), /unsupported PNG$/, what);
  }
});

test("readPng: sizes it does not read", () => {
  assert.throws(() => read(png({ w: 0, h: 1, rows: [[0]] })), /unsupported PNG \(0x1\)/);
  assert.throws(() => read(png({ w: 1, h: 0, rows: [[0]] })), /unsupported PNG \(1x0\)/);
  assert.throws(() => read(png({ w: 100000, h: 100000, rows: [[0]] })), /unsupported PNG \(100000x100000\)/);
});

test("readPng: a header of the wrong length, or no header first", () => {
  const end = chunk("IEND", Buffer.alloc(0));
  assert.throws(() => read(Buffer.concat([SIGNATURE, chunk("IHDR", Buffer.alloc(12)), end])), /corrupt PNG \(bad header\)/);
  assert.throws(() => read(Buffer.concat([SIGNATURE, chunk("IDAT", zlib.deflateSync(Buffer.from([0, 1, 2, 3]))), end])), /corrupt PNG \(no header\)/);
  assert.throws(() => read(Buffer.concat([SIGNATURE, end])), /corrupt PNG \(no header\)/);
});

test("readPng: a row filter that does not exist", () => {
  assert.throws(() => read(png({ w: 1, h: 2, rows: [[0, 1, 2, 3], [5, 1, 2, 3]] })), /corrupt PNG \(row filter 5\)/);
});

test("readPng: fewer pixels than the header says", () => {
  assert.throws(() => read(png({ w: 2, h: 2, rows: [[0, 1, 2, 3, 4, 5, 6]] })), /corrupt PNG \(7 bytes of pixels, header says 14\)/);
  assert.throws(() => read(png({ w: 2, h: 2, raw: Buffer.alloc(0) })), /corrupt PNG \(0 bytes of pixels, header says 14\)/);
});

test("readPng: more pixels than the header says, pixel data that is not a zlib stream, or none", () => {
  assert.throws(() => read(png({ w: 1, h: 1, rows: [[0, 1, 2, 3], [0, 1, 2, 3]] })), /corrupt PNG/);
  const head = png({ w: 1, h: 1, rows: [[0, 1, 2, 3]] }).subarray(0, 33), end = chunk("IEND", Buffer.alloc(0));
  assert.throws(() => read(Buffer.concat([head, chunk("IDAT", Buffer.from("not deflated")), end])), /corrupt PNG/);
  assert.throws(() => read(Buffer.concat([head, end])), /corrupt PNG/);
});

test("readPng: every error names the file", () => {
  const file = path.join(dir, "named.png");
  fs.writeFileSync(file, "nope");
  assert.throws(() => readPng(file), (e) => e.message.startsWith(`${file}: `));
});

// ---- px.mjs: Img.copy and Img.raised -------------------------------------------------

test("Img.copy: the same pixels, and no longer the same image", () => {
  const img = noise(9, 7), twin = img.copy();
  assert.deepEqual([twin.w, twin.h], [9, 7]);
  assert.deepEqual(Buffer.from(twin.d), Buffer.from(img.d));
  twin.rect(0, 0, 9, 7, [1, 2, 3, 255]);
  assert.deepEqual(Buffer.from(img.d), Buffer.from(noise(9, 7).d));
});

test("Img.raised: the frame n rows higher, what leaves the top is lost, the original untouched", () => {
  const img = new Img(4, 6).rect(1, 0, 2, 1, [9, 9, 9, 255]).rect(1, 2, 2, 3, [40, 60, 200, 255]);
  const up = img.raised(), up2 = img.raised(2);
  const rowsOf = (i) => [...new Set(pixels(i).map((p, k) => (p[3] ? Math.floor(k / i.w) : -1)).filter((y) => y >= 0))];
  assert.deepEqual([up.w, up.h], [4, 6]);
  assert.deepEqual(rowsOf(img), [0, 2, 3, 4]);
  assert.deepEqual(rowsOf(up), [1, 2, 3]);       // the top row fell off
  assert.deepEqual(rowsOf(up2), [0, 1, 2]);
  assert.deepEqual([...up.d.subarray((1 * 4 + 1) * 4, (1 * 4 + 1) * 4 + 4)], [40, 60, 200, 255]);
  assert.deepEqual(Buffer.from(img.raised(0).d), Buffer.from(img.d));
});
