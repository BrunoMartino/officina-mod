// Draws everything and writes it where the mod reads it:
//   mods/officina/art/*.png   sheets, at EXPORT pixels per art pixel
//   mods/officina/sprites.js  where each frame is and how long it shows
// Run: node tools/art/build.mjs [--mock]
import fs from "node:fs";
import path from "node:path";
import { Img, sheet } from "./px.mjs";
import { P } from "./palette.mjs";
import { master, garzone, ROLES, FW, FH, GW, GH } from "./rig.mjs";
import { masterAnims, garzoneAnims, PROPS } from "./anim.mjs";
import { STATIONS, SW, SH2, signs, SIGNS, BW, BH, giglio } from "./props.mjs";
import { TILES, hearthFrames, TW, TH, FLOOR_TOP, HEARTH_W } from "./bg.mjs";

const EXPORT = 4, OUT = "mods/officina/art", COLS = 8;
fs.mkdirSync(OUT, { recursive: true });
const save = (name, img, k = EXPORT) => fs.writeFileSync(path.join(OUT, name), img.scaled(k).png());

// An artigiano is anyone without a named trade; three coats, so a room of them isn't a row of twins.
const LOOKS = {
  pittore: ROLES.pittore, scultore: ROLES.scultore, ingegnere: ROLES.ingegnere, inventore: ROLES.inventore, artigiano: ROLES.artigiano,
  artigiano2: { ...ROLES.artigiano, tunic: [P.iron2, P.iron3, P.iron4], capColor: [P.wine1, P.wine2, P.wine3], belt: P.gold2 },
  artigiano3: { ...ROLES.artigiano, tunic: ["#46522a", "#66763a", "#8c9c55"], capColor: [P.gold1, P.gold2, P.gold3], belt: P.wood2 },
};

const built = {};
const masterTable = {};
for (const [name, look] of Object.entries(LOOKS)) {
  const trade = name.replace(/\d+$/, ""), anims = masterAnims(trade), frames = [], seen = new Map(), table = {};
  for (const [anim, steps] of Object.entries(anims)) {
    table[anim] = steps.map(([pose, ms]) => {
      const key = JSON.stringify(pose);
      if (!seen.has(key)) { seen.set(key, frames.length); frames.push(master(look, pose)); }
      return [seen.get(key), ms];
    });
  }
  if (frames.length > COLS * 5) throw new Error(`${name}: ${frames.length} frames`);
  while (frames.length < COLS * 5) frames.push(new Img(FW, FH));
  built[name] = frames;
  masterTable[trade] = table;
  save(`master-${name}.png`, sheet(frames, COLS, FW, FH));
}

const garzoneTable = {};
const garzoni = {};
for (const role of Object.keys(ROLES)) {
  const frames = [];
  PROPS.forEach((prop, row) => {
    const a = garzoneAnims(prop), list = [...a.walk, ...a.walkL, ...a.work];
    garzoneTable[prop] = { row, walk: a.walk.map(([, ms], i) => [i, ms]), walkL: a.walkL.map(([, ms], i) => [4 + i, ms]), work: a.work.map(([, ms], i) => [8 + i, ms]) };
    for (const [pose] of list) frames.push(garzone(role, pose, Object.keys(ROLES).indexOf(role) + row));
  });
  garzoni[role] = frames;
  save(`garzone-${role}.png`, sheet(frames, 12, GW, GH));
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
for (const [role, fn] of Object.entries(STATIONS)) {
  stations[role] = [0, 1, 2, 3, 4].map(fn);
  // second row: the same five in shadow, for a station whose master has gone home
  save(`station-${role}.png`, sheet([...stations[role], ...stations[role].map(shade)], 5, SW, SH2));
}
const signFrames = signs();
save("signs.png", sheet(signFrames, SIGNS.length, BW, BH));
const tiles = Object.fromEntries(Object.entries(TILES).map(([k, fn]) => [k, fn()]));
for (const [k, img] of Object.entries(tiles)) save(`tile-${k}.png`, img);
const hearth = hearthFrames();
hearth.forEach((img, i) => save(`hearth-${i}.png`, img));
save("giglio.png", giglio());

const manifest = `// Written by tools/art/build.mjs: where each frame is and how long it shows. Do not edit.
export const EXPORT = ${EXPORT};
export const MASTER = ${JSON.stringify({ fw: FW, fh: FH, cols: COLS, rows: 5, foot: 41, looks: Object.keys(LOOKS), anims: masterTable })};
export const GARZONE = ${JSON.stringify({ gw: GW, gh: GH, cols: 12, rows: PROPS.length, foot: 27, props: garzoneTable })};
export const STATION = ${JSON.stringify({ sw: SW, sh: SH2, stages: 5, rows: 2 })};
export const SIGN = ${JSON.stringify({ bw: BW, bh: BH, kinds: SIGNS })};
export const ROOM = ${JSON.stringify({ tw: TW, th: TH, floorTop: FLOOR_TOP, hearthW: HEARTH_W, tiles: Object.keys(TILES) })};
`;
fs.writeFileSync("mods/officina/sprites.js", manifest);
const bytes = fs.readdirSync(OUT).reduce((n, f) => n + fs.statSync(path.join(OUT, f)).size, 0);
console.log(`${fs.readdirSync(OUT).length} files, ${(bytes / 1024).toFixed(0)} KB in ${OUT}`);

// ---- a mock of the room, to judge the whole picture before the app draws it
if (process.argv.includes("--mock")) {
  const W = 400, scene = new Img(W, TH), order = ["door", "windowed", "shelves", "niche"];
  for (let x = 0, i = 0; x < W; x += TW, i++) scene.blit(tiles[order[i % order.length]], x, 0);
  scene.blit(hearth[1], W - HEARTH_W, 0);
  const FLOOR = 61, STAND = { pittore: -2, scultore: 0, ingegnere: -4, inventore: 1, artigiano: 5 };
  const frame = (role, anim, i) => built[role][masterTable[role.replace(/\d+$/, "")][anim][i][0]];
  const put = (role, x, stage, anim, i, signKind, kids = []) => {
    scene.blit(stations[role.replace(/\d+$/, "")][stage], x, FLOOR + 1 - SH2);
    kids.forEach(([prop, dx, front, f], n) => scene.blit(garzoni[role.replace(/\d+$/, "")][garzoneTable[prop].row * 12 + f], x + dx - GW / 2, (front ? 65 : 59) - 27));
    const cx = x + STAND[role.replace(/\d+$/, "")];
    scene.blit(frame(role, anim, i), cx - FW / 2, FLOOR - 41);
    if (signKind) scene.blit(signFrames[SIGNS.indexOf(signKind)], cx - 8, FLOOR - 41 - 11);
  };
  put("pittore", 86, 2, "craft", 1, "edit", [["bucket", -20, false, 8], ["canvas", -32, true, 9], ["scroll", -44, false, 10]]);
  put("scultore", 172, 3, "craft", 4, "run", [["chisel", -22, true, 10]]);
  put("ingegnere", 246, 4, "done", 0, "done", []);
  put("inventore", 318, 1, "think", 0, "think", [["astrolabe", -20, false, 8], ["sword", -34, true, 10]]);
  scene.blit(frame("artigiano2", "walk", 0), 30, FLOOR - 41);
  fs.mkdirSync("preview", { recursive: true });
  fs.writeFileSync("preview/mock-scene.png", scene.scaled(4).png());
  console.log("preview/mock-scene.png", W * 4, TH * 4);
}
