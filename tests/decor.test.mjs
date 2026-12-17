// The wall decorations: art/decor.png and the DECOR table of sprites.js, against what main.js
// does with them (read from its source: it imports herdr and gpui-kit) and what the build says.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EXPORT, MASTER, GARZONE, ROOM, DECOR } from "../mods/officina/sprites.js";
import { decorSet, decorPlans, decorPlan, tileAt } from "../tools/art/magna.mjs";
import { readPng } from "../tools/art/cut.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(ROOT);   // magna.mjs reads tools/art/generated/raw relative to the repository
const ART = path.join(ROOT, "mods/officina/art"), RAW = path.join(ROOT, "tools/art/generated/raw");
const MAIN = fs.readFileSync(path.join(ROOT, "mods/officina/main.js"), "utf8");
const noRaw = fs.existsSync(RAW) && fs.readdirSync(RAW).some((f) => f.endsWith(".png")) ? false : "tools/art/generated/raw is absent";
const numberIn = (name) => {
  const m = new RegExp(`const ${name} = (\\d+)`).exec(MAIN);
  assert.ok(m, `main.js no longer declares ${name}`);
  return Number(m[1]);
};
const FLOOR = numberIn("FLOOR"), BACK = Number(/const ROWS = \[(\d+)/.exec(MAIN)?.[1]);
const ORDER = [.../const order = \[([^\]]*)\]/.exec(MAIN)[1].matchAll(/"(\w+)"/g)].map((m) => m[1]);
const BEAM = 4;   // the rows the beam along the top of the wall takes

const PIECES = Object.entries(DECOR.pieces), TURNS = Object.entries(DECOR.plans).flatMap(([tile, turns]) => turns.map((turn, i) => [`${tile}[${i}]`, turn]));
const box = ([piece, x, y]) => ({ piece, x, y, x1: x + DECOR.pieces[piece].w, y1: y + DECOR.pieces[piece].h });
/** What the mod hangs on the tile standing at `i` along the wall: main.js's own arithmetic. */
const hung = (i) => {
  const name = i === 0 ? "door" : ORDER[(i - 1) % ORDER.length], plans = DECOR.plans[name], round = i === 0 ? 0 : Math.floor((i - 1) / ORDER.length);
  return { name, turn: plans[round % plans.length] };
};
/** The highest painted row (logical px, from the frame's top) in any frame of a sheet of fw x fh cells. */
function top(file, fh) {
  const sheet = readPng(path.join(ART, file));
  let best = fh;
  for (let y = 0; y < sheet.h; y++) {
    if ((y % (fh * EXPORT)) / EXPORT >= best) continue;
    for (let x = 0; x < sheet.w; x++) if (sheet.d[(y * sheet.w + x) * 4 + 3]) { best = Math.floor((y % (fh * EXPORT)) / EXPORT); break; }
  }
  return best;
}

// ---- the table ----------------------------------------------------------------------

test("DECOR: sixteen pieces, each on a frame of its own, no larger than a cell", () => {
  assert.deepEqual({ cols: DECOR.cols, rows: DECOR.rows, cw: DECOR.cw, ch: DECOR.ch }, { cols: 8, rows: 2, cw: 14, ch: 20 });
  assert.equal(PIECES.length, 16);
  for (const [name, p] of PIECES) {
    assert.deepEqual(Object.keys(p).sort(), ["frame", "h", "w"], name);
    assert.ok(Number.isInteger(p.frame) && p.frame >= 0 && p.frame < DECOR.cols * DECOR.rows, `${name}: frame ${p.frame}`);
    assert.ok(Number.isInteger(p.w) && p.w >= 1 && p.w <= DECOR.cw, `${name}: w ${p.w}`);
    assert.ok(Number.isInteger(p.h) && p.h >= 1 && p.h <= DECOR.ch, `${name}: h ${p.h}`);
  }
  assert.equal(new Set(PIECES.map(([, p]) => p.frame)).size, PIECES.length);
});

test("DECOR: a plan for every tile of the room and for no other, each with a turn at least", () => {
  assert.deepEqual(Object.keys(DECOR.plans).sort(), [...ROOM.tiles].sort());
  for (const [tile, turns] of Object.entries(DECOR.plans)) {
    assert.ok(Array.isArray(turns) && turns.length >= 1, tile);
    for (const turn of turns) assert.ok(Array.isArray(turn) && turn.length >= 1, `${tile}: an empty turn`);
  }
});

test("DECOR: every entry is [piece, x, y] naming a piece that exists; every piece hangs somewhere", () => {
  const used = new Set();
  for (const [where, turn] of TURNS) for (const entry of turn) {
    assert.ok(Array.isArray(entry) && entry.length === 3, where);
    const [piece, x, y] = entry;
    assert.ok(DECOR.pieces[piece], `${where}: no piece ${piece}`);
    assert.ok(Number.isInteger(x) && Number.isInteger(y), `${where}: ${piece} at ${x},${y}`);
    used.add(piece);
  }
  assert.deepEqual([...used].sort(), PIECES.map(([n]) => n).sort());
});

test("DECOR: in a turn no piece hangs twice, none overlaps another, and all stay inside the tile", () => {
  for (const [where, turn] of TURNS) {
    const boxes = turn.map(box);
    assert.equal(new Set(boxes.map((b) => b.piece)).size, boxes.length, `${where}: a piece twice`);
    for (const b of boxes) assert.ok(b.x >= 0 && b.x1 <= ROOM.tw, `${where}: ${b.piece} spans ${b.x}..${b.x1} of ${ROOM.tw}`);
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      assert.ok(a.x1 <= b.x || b.x1 <= a.x || a.y1 <= b.y || b.y1 <= a.y, `${where}: ${a.piece} overlaps ${b.piece}`);
    }
  }
});

// ---- the user's rule: nothing on the wall overlaps a master or a garzone ---------------

test("every decoration hangs below the beam, above the floor, above the garzoni and above a master standing at rest", () => {
  const sheets = new Map(MASTER.looks.map((look) => [look, readPng(path.join(ART, `master-${look}.png`))]));
  const fw = MASTER.fw * EXPORT, fh = MASTER.fh * EXPORT;
  let head = Infinity;   // the highest painted row of any idle frame, feet on FLOOR
  for (const [look, sheet] of sheets) for (const [frame] of MASTER.anims[look.replace(/\d+$/, "")].idle) {
    const x0 = (frame % MASTER.cols) * fw, y0 = Math.floor(frame / MASTER.cols) * fh;
    for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) if (sheet.d[((y0 + y) * sheet.w + x0 + x) * 4 + 3]) head = Math.min(head, Math.floor(y / EXPORT) + FLOOR - MASTER.foot);
  }
  const boy = Math.min(...Object.keys(MASTER.anims).map((trade) => top(`garzone-${trade}.png`, GARZONE.gh))) + BACK - GARZONE.foot;
  assert.ok(Number.isInteger(head) && Number.isInteger(boy) && head > BEAM && boy > BEAM, `heads at ${head} and ${boy}`);
  for (const [where, turn] of TURNS) for (const b of turn.map(box)) {
    assert.ok(b.y >= BEAM, `${where}: ${b.piece} begins on row ${b.y}, in the beam`);
    assert.ok(b.y1 <= head, `${where}: ${b.piece} ends on row ${b.y1 - 1}, a master at rest begins on ${head}`);
    assert.ok(b.y1 <= boy, `${where}: ${b.piece} ends on row ${b.y1 - 1}, the tallest garzone begins on ${boy}`);
    assert.ok(b.y1 <= ROOM.floorTop, `${where}: ${b.piece} hangs over the floor`);
  }
});

// The rule as the user gave it, over every frame of every master (raised arms, hammers, horns).
test("every decoration ends above the highest thing any master frame paints", () => {
  const head = Math.min(...MASTER.looks.map((look) => top(`master-${look}.png`, MASTER.fh))) + FLOOR - MASTER.foot;
  for (const [where, turn] of TURNS) for (const b of turn.map(box)) {
    assert.ok(b.y1 <= head, `${where}: ${b.piece} ends on row ${b.y1 - 1}, the tallest master begins on ${head}`);
  }
});

// ---- along the wall ----------------------------------------------------------------------

test("along the wall, neighbouring tiles never show the same piece", () => {
  for (let i = 0; i < 24; i++) {
    const a = hung(i), b = hung(i + 1), names = new Set(a.turn.map((e) => e[0]));
    for (const [piece] of b.turn) assert.ok(!names.has(piece), `tiles ${i} (${a.name}) and ${i + 1} (${b.name}) both show ${piece}`);
  }
});

test("along the wall, a tile takes its next plan each time it comes round, and all its plans get their turn", () => {
  const seen = new Map();
  for (let i = 0; i < 1 + ORDER.length * 6; i++) { const h = hung(i); seen.set(h.name, [...(seen.get(h.name) ?? []), h.turn]); }
  for (const [tile, turns] of Object.entries(DECOR.plans)) {
    assert.deepEqual(seen.get(tile).slice(0, turns.length), turns, tile);
    if (tile !== "door") assert.deepEqual(seen.get(tile).slice(turns.length, 2 * turns.length), turns, `${tile}: second round`);
  }
});

test("main.js and the build agree on which tile and which plan stand at each place", () => {
  for (let i = 0; i < 24; i++) {
    const h = hung(i);
    assert.equal(tileAt(i), h.name, `tile ${i}`);
    assert.deepEqual(decorPlan(DECOR.plans, h.name, i), h.turn, `tile ${i}`);
  }
});

// ---- main.js, by its source ----------------------------------------------------------------

test("main.js: reads DECOR from sprites.js and cuts the pieces from decor.png by the table's grid", () => {
  assert.match(MAIN, /import \{[^}]*\bDECOR\b[^}]*\} from "\.\/sprites\.js"/);
  assert.match(MAIN, /"decor\.png", DECOR\.cols, DECOR\.rows, DECOR\.cw, DECOR\.ch, frame, x, y\)/);
  assert.match(MAIN, /DECOR\.plans\[tileAt\(i\)\]/);
  assert.match(MAIN, /round = i === 0 \? 0 : Math\.floor\(\(i - 1\) \/ order\.length\)/);
  assert.match(MAIN, /plans\[round % plans\.length\]/);
});

test("main.js: decorations go on the room's layer, after the tiles and before the hearth, and not over the hearth", () => {
  const tile = MAIN.indexOf("/tile-${tileAt(i)}.png"), decor = MAIN.indexOf('"decor.png"'), fire = MAIN.indexOf("/hearth-0.png");
  assert.ok(tile >= 0 && decor >= 0 && fire >= 0, "the three are no longer read from the source as expected");
  assert.ok(tile < decor && decor < fire, `tiles ${tile}, decorations ${decor}, hearth ${fire}`);
  assert.match(MAIN, /if \(x \+ w <= hx\) room\.push\(cut\(`de-/);
  assert.match(MAIN, /\.children\(\[\.\.\.room, \.\.\.stations, \.\.\.back, \.\.\.mid, \.\.\.front, \.\.\.signs, \.\.\.plaques\]\)/);
});

// ---- the sheet -------------------------------------------------------------------------------

test("decor.png has the size the mod cuts it by", () => {
  const b = fs.readFileSync(path.join(ART, "decor.png"));
  assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20)], [DECOR.cols * DECOR.cw * EXPORT, DECOR.rows * DECOR.ch * EXPORT]);
});

test("decor.png: every piece is painted in its cell, edge to edge of its w x h and nowhere beyond", () => {
  const sheet = readPng(path.join(ART, "decor.png")), E = EXPORT, on = (x, y) => sheet.d[(y * sheet.w + x) * 4 + 3] > 0;
  const taken = new Set(PIECES.map(([, p]) => p.frame));
  for (let frame = 0; frame < DECOR.cols * DECOR.rows; frame++) {
    const x0 = (frame % DECOR.cols) * DECOR.cw * E, y0 = Math.floor(frame / DECOR.cols) * DECOR.ch * E;
    let x1 = -1, y1 = -1, xa = Infinity, ya = Infinity;
    for (let y = 0; y < DECOR.ch * E; y++) for (let x = 0; x < DECOR.cw * E; x++) if (on(x0 + x, y0 + y)) { x1 = Math.max(x1, x); y1 = Math.max(y1, y); xa = Math.min(xa, x); ya = Math.min(ya, y); }
    const entry = PIECES.find(([, p]) => p.frame === frame);
    if (!taken.has(frame)) { assert.equal(x1, -1, `frame ${frame} belongs to no piece and is painted`); continue; }
    const [name, p] = entry;
    assert.ok(x1 >= 0, `${name}: its cell is blank`);
    // the piece sits at the top left of its cell and fills the size the table gives, to the logical pixel
    assert.deepEqual([Math.floor(xa / E), Math.floor(ya / E), Math.floor(x1 / E) + 1, Math.floor(y1 / E) + 1], [0, 0, p.w, p.h], name);
  }
});

// ---- the build itself (skipped without the generated sheets) -------------------------------------

test("magna.mjs: the pieces and plans it builds now are the ones in sprites.js", { skip: noRaw }, () => {
  const pieces = decorSet();
  assert.deepEqual(pieces.map((p) => p.name), PIECES.map(([n]) => n));
  pieces.forEach((p, i) => assert.deepEqual({ frame: i, w: p.w, h: p.h }, DECOR.pieces[p.name], p.name));
  assert.deepEqual(decorPlans(pieces), DECOR.plans);
  for (const p of pieces) assert.ok(p.frame.w > 0 && p.frame.h > 0, p.name);
});
