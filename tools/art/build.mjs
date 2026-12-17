// Builds everything and writes it where the mod reads it (cast, stations and room are cut
// from the generated sheets by magna.mjs; signs and the lily are drawn by props.mjs):
//   mods/officina/art/*.png   sheets, at EXPORT pixels per art pixel
//   mods/officina/sprites.js  where each frame is and how long it shows
// Run: node tools/art/build.mjs [--mock] [--mock-long]
import fs from "node:fs";
import path from "node:path";
import { Img, sheet } from "./px.mjs";
import { TRADES, FW, FH, GW, GH, MASTER_FOOT, GARZONE_FOOT } from "./rig.mjs";
import { FINE, LOOKS, masterSet, garzoneSet, garzoneTable, GARZONE_COLS, PROPS, stationSet, room, TILE_NAMES, tileAt, decorSet, decorPlans, decorPlan } from "./magna.mjs";
import { SW, SH2, signs, SIGNS, BW, BH, giglio } from "./props.mjs";
import { TW, TH, HEARTH_W } from "./bg.mjs";

const EXPORT = 4, OUT = "mods/officina/art", COLS = 8;
fs.mkdirSync(OUT, { recursive: true });
const save = (name, img, k = EXPORT) => fs.writeFileSync(path.join(OUT, name), img.scaled(k).png());

// The cast comes from generated pose sheets, cut onto a grid FINE times finer than the room's
// logical one (magna.mjs). A fine frame written at EXPORT / FINE is as large on disk as before,
// so the mod draws it where and as big as it always did.
const save2 = (name, img) => save(name, img, EXPORT / FINE);
const built = {};
const masterTable = {};
for (const look of LOOKS) {
  const { trade, frames, table } = masterSet(look, { fw: FW * FINE, fh: FH * FINE, foot: MASTER_FOOT * FINE });
  if (frames.length > COLS * 5) throw new Error(`${look}: ${frames.length} frames`);
  while (frames.length < COLS * 5) frames.push(new Img(FW * FINE, FH * FINE));
  built[look] = frames;
  masterTable[trade] = table;
  save2(`master-${look}.png`, sheet(frames, COLS, FW * FINE, FH * FINE));
}

const garzoni = {};
for (const role of TRADES) {
  garzoni[role] = garzoneSet(role, { gw: GW * FINE, gh: GH * FINE, foot: GARZONE_FOOT * FINE });
  save2(`garzone-${role}.png`, sheet(garzoni[role], GARZONE_COLS, GW * FINE, GH * FINE));
}

const stations = {};
const shade = (img) => {
  const out = new Img(img.w, img.h);
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    const [r, g, b, a] = img.get(x, y);
    if (a === 0) continue;
    const grey = (r + g + b) / 3, k = (v) => Math.round((v * 0.65 + grey * 0.35) * 0.6 + 14);
    out.set(x, y, [k(r), k(g), k(b), a]);
  }
  return out;
};
for (const role of TRADES) {
  stations[role] = stationSet(role, { sw: SW * FINE, sh: SH2 * FINE });
  // second row: the same five in shadow, for a station whose master has gone home
  save2(`station-${role}.png`, sheet([...stations[role], ...stations[role].map(shade)], 5, SW * FINE, SH2 * FINE));
}
const signFrames = signs();
save("signs.png", sheet(signFrames, SIGNS.length, BW, BH));
// The generated walls put the floor a little lower than the drawn ones did.
const FLOOR_ROW = 56;
const { tiles, hearth } = room({ tw: TW * FINE, th: TH * FINE, floorTop: FLOOR_ROW * FINE, hearthW: HEARTH_W * FINE });
for (const [k, img] of Object.entries(tiles)) save2(`tile-${k}.png`, img);
hearth.forEach((img, i) => save2(`hearth-${i}.png`, img));
save("giglio.png", giglio());

// What hangs on the walls: one sheet of pieces, each at the top left of a cell as large as the largest,
// and every tile's plan of them, which the mod reads as it lays the tiles.
const DECOR_COLS = 8, decorPieces = decorSet(), decorPlanOf = decorPlans(decorPieces);
const decorCell = { cw: Math.max(...decorPieces.map((p) => p.w)), ch: Math.max(...decorPieces.map((p) => p.h)) };
save2("decor.png", sheet(decorPieces.map((p) => p.frame), DECOR_COLS, decorCell.cw * FINE, decorCell.ch * FINE));
const decorTable = {
  cols: DECOR_COLS, rows: Math.ceil(decorPieces.length / DECOR_COLS), ...decorCell,
  pieces: Object.fromEntries(decorPieces.map(({ name, w, h }, frame) => [name, { frame, w, h }])),
  plans: decorPlanOf,
};

const manifest = `// Written by tools/art/build.mjs: where each frame is and how long it shows. Do not edit.
export const EXPORT = ${EXPORT};
export const MASTER = ${JSON.stringify({ fw: FW, fh: FH, cols: COLS, rows: 5, foot: MASTER_FOOT, looks: LOOKS, anims: masterTable })};
export const GARZONE = ${JSON.stringify({ gw: GW, gh: GH, cols: GARZONE_COLS, rows: PROPS.length, foot: GARZONE_FOOT, props: garzoneTable })};
export const STATION = ${JSON.stringify({ sw: SW, sh: SH2, stages: 5, rows: 2 })};
export const SIGN = ${JSON.stringify({ bw: BW, bh: BH, kinds: SIGNS })};
export const ROOM = ${JSON.stringify({ tw: TW, th: TH, floorTop: FLOOR_ROW, hearthW: HEARTH_W, tiles: TILE_NAMES })};
export const DECOR = ${JSON.stringify(decorTable)};
`;
fs.writeFileSync("mods/officina/sprites.js", manifest);
const bytes = fs.readdirSync(OUT).reduce((n, f) => n + fs.statSync(path.join(OUT, f)).size, 0);
console.log(`${fs.readdirSync(OUT).length} files, ${(bytes / 1024).toFixed(0)} KB in ${OUT}`);

// ---- mocks of the room, to judge the whole picture before the app draws it
// Laid out in logical pixels like the mod, drawn on the fine grid, in the mod's order from back to front.
//   --mock        preview/mock-scene.png: a room of ordinary length at work
//   --mock-long   preview/mock-long.png and mock-wall.png: a room long enough for every tile to come twice,
//                 at work and empty, to judge what hangs on the walls
const F = FINE;
// the rows of the logical grid where feet stand, as in the mod (main.js: FLOOR and ROWS)
const FLOOR = 65, ROW_BACK = 62, ROW_FRONT = 67;
// how far from its station's left edge each master stands
const STAND = { pittore: -2, scultore: 0, ingegnere: -4, inventore: 1, artigiano: 5 };
const tradeOf = (look) => look.replace(/\d+$/, "");
const masterFrame = (look, anim, i) => built[look][masterTable[tradeOf(look)][anim][i][0]];

const decorByName = Object.fromEntries(decorPieces.map((p) => [p.name, p]));

/** The empty room, `W` logical pixels long: the tiles, what hangs on them, and the hearth over the far end. */
function emptyRoom(W) {
  const scene = new Img(W * F, TH * F), end = W - HEARTH_W;
  for (let i = 0; i * TW < W; i++) scene.blit(tiles[tileAt(i)], i * TW * F, 0);
  for (let i = 0; i * TW < W; i++) for (const [name, x, y] of decorPlan(decorPlanOf, tileAt(i), i)) {
    // nothing hangs where the hearth's own wall will cover it
    if (i * TW + x + decorByName[name].w <= end) scene.blit(decorByName[name].frame, (i * TW + x) * F, y * F);
  }
  return scene.blit(hearth[1], end * F, 0);
}

/**
 * Puts the cast in the scene, layer by layer as the mod does: stations, garzoni behind, masters, garzoni in front, signs.
 * `cast` is a list of [look, x of the station, its stage, animation, step, sign, garzoni]; a garzone is [prop, dx, in front?, frame].
 */
function atWork(scene, cast) {
  const middle = (look, x) => x + STAND[tradeOf(look)];
  const garzoniRow = (front) => {
    for (const [look, x, , , , , kids = []] of cast) for (const [prop, dx, inFront, f] of kids) {
      if (inFront !== front) continue;
      const frame = garzoni[tradeOf(look)][garzoneTable[prop].row * GARZONE_COLS + f];
      scene.blit(frame, (x + dx - GW / 2) * F, ((front ? ROW_FRONT : ROW_BACK) - GARZONE_FOOT) * F);
    }
  };
  for (const [look, x, stage] of cast) scene.blit(stations[tradeOf(look)][stage], x * F, (FLOOR + 1 - SH2) * F);
  garzoniRow(false);
  for (const [look, x, , anim, i] of cast) scene.blit(masterFrame(look, anim, i), (middle(look, x) - FW / 2) * F, (FLOOR - MASTER_FOOT) * F);
  garzoniRow(true);
  // signs are still drawn on the logical grid
  for (const [look, x, , , , signKind] of cast) scene.blit(signFrames[SIGNS.indexOf(signKind)].scaled(F), (middle(look, x) - 8) * F, (FLOOR - MASTER_FOOT - 11) * F);
}

/** Writes one mock at the size the mod shows it. */
function saveMock(name, scene) {
  fs.mkdirSync("preview", { recursive: true });
  fs.writeFileSync(`preview/${name}.png`, scene.scaled(EXPORT / F).png());
  console.log(`preview/${name}.png`, scene.w * EXPORT / F, scene.h * EXPORT / F);
}

if (process.argv.includes("--mock")) {
  const scene = emptyRoom(400);
  atWork(scene, [
    ["pittore", 86, 2, "craft", 0, "edit", [["bucket", -20, false, 8], ["canvas", -32, true, 10], ["scroll", -44, false, 8]]],
    ["scultore", 172, 3, "craft", 0, "run", [["chisel", -22, true, 8]]],
    ["ingegnere", 246, 4, "done", 0, "done"],
    ["inventore", 318, 1, "think", 0, "think", [["astrolabe", -20, false, 10], ["sword", -34, true, 10]]],
  ]);
  // one more comes in through the door
  scene.blit(masterFrame("artigiano2", "walk", 0), 30 * F, (FLOOR - MASTER_FOOT) * F);
  saveMock("mock-scene", scene);
}

if (process.argv.includes("--mock-long")) {
  const W = 7 * TW;   // the door, the three other tiles twice over, the hearth on the last
  saveMock("mock-wall", emptyRoom(W));
  const scene = emptyRoom(W);
  atWork(scene, [
    ["pittore", 70, 2, "craft", 0, "edit", [["bucket", -20, false, 8], ["canvas", -32, true, 10]]],
    ["scultore", 150, 3, "craft", 0, "run", [["chisel", -22, true, 8]]],
    ["ingegnere", 232, 4, "done", 0, "done"],
    ["inventore", 312, 4, "think", 0, "think", [["astrolabe", -20, false, 10], ["sword", -34, true, 10]]],
    ["artigiano", 394, 1, "study", 0, "read", [["crate", -22, false, 8]]],
    ["pittore", 476, 0, "idle", 0, "idle"],
    ["artigiano3", 556, 3, "run", 0, "run", [["lantern", -20, true, 8], ["square", -34, false, 10]]],
    ["scultore", 636, 1, "call", 0, "agent", [["scroll", -22, false, 8]]],
    ["artigiano2", 712, 2, "blocked", 0, "blocked"],
  ]);
  saveMock("mock-long", scene);
}
