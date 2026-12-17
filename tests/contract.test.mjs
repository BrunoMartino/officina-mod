// The contract between the art build (tools/art/magna.mjs -> mods/officina/sprites.js and
// art/*.png) and the mod that reads them (main.js, lib.js). main.js imports herdr and gpui-kit,
// which node does not have, so what it asks for is read from its source.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EXPORT, MASTER, GARZONE, STATION, SIGN, ROOM } from "../mods/officina/sprites.js";
import { TRADES, STAND, TITLE, propFor, toolShow } from "../mods/officina/lib.js";
import { FINE, LOOKS, PROPS, TILE_NAMES, GARZONE_COLS, garzoneTable, masterSet, garzoneSet, stationSet } from "../tools/art/magna.mjs";
import { readPng } from "../tools/art/cut.mjs";
import { FW, FH, GW, GH } from "../tools/art/rig.mjs";
import { SW, SH2, SIGNS, BW, BH } from "../tools/art/props.mjs";
import { TW, TH, HEARTH_W } from "../tools/art/bg.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(ROOT);   // magna.mjs reads tools/art/generated/raw relative to the repository
const ART = path.join(ROOT, "mods/officina/art"), RAW = path.join(ROOT, "tools/art/generated/raw");
const MAIN = fs.readFileSync(path.join(ROOT, "mods/officina/main.js"), "utf8");
const noRaw = fs.existsSync(RAW) && fs.readdirSync(RAW).some((f) => f.endsWith(".png")) ? false : "tools/art/generated/raw is absent";

const ANIMS = ["idle", "walk", "walkL", "craft", "study", "run", "call", "think", "blocked", "done", "wave"];
const PROP_NAMES = ["bucket", "canvas", "scroll", "chisel", "square", "astrolabe", "sword", "lantern", "crate"];
const ALL_TRADES = ["pittore", "scultore", "ingegnere", "inventore", "artigiano"];
const SHEETS = [
  ...["pittore", "scultore", "ingegnere", "inventore", "artigiano", "artigiano2", "artigiano3"].map((l) => `master-${l}.png`),
  ...ALL_TRADES.map((t) => `garzone-${t}.png`),
  ...ALL_TRADES.map((t) => `station-${t}.png`),
  ...["door", "windowed", "shelves", "niche"].map((n) => `tile-${n}.png`),
  "hearth-0.png", "hearth-1.png", "signs.png", "giglio.png", "decor.png",
];

const step = (s, what) => {
  assert.ok(Array.isArray(s) && s.length === 2, `${what}: not [frame, ms]`);
  assert.ok(Number.isInteger(s[0]) && s[0] >= 0, `${what}: frame ${s[0]}`);
  assert.ok(Number.isFinite(s[1]) && s[1] > 0, `${what}: ms ${s[1]}`);
};
/** A PNG's width and height, from its header. */
const sizeOf = (file) => { const b = fs.readFileSync(file); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
/** Whether frame `i` of a sheet laid out `cols` across has anything painted in it. */
function painted(sheet, cols, fw, fh, i) {
  const x0 = (i % cols) * fw, y0 = Math.floor(i / cols) * fh;
  for (let y = y0; y < y0 + fh; y++) for (let x = x0; x < x0 + fw; x++) if (sheet.d[(y * sheet.w + x) * 4 + 3]) return true;
  return false;
}
/** The string literals of an array a source file declares: `const NAME = ["a", "b"]`. */
function listIn(source, name) {
  const m = new RegExp(`const ${name} = \\[([^\\]]*)\\]`).exec(source);
  assert.ok(m, `main.js no longer declares ${name}`);
  return [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
}
const numberIn = (source, name) => {
  const m = new RegExp(`const ${name} = (\\d+)`).exec(source);
  assert.ok(m, `main.js no longer declares ${name}`);
  return Number(m[1]);
};

// ---- sprites.js: the tables ---------------------------------------------------

test("seven looks, the names the sheets are saved under", () => {
  assert.deepEqual(MASTER.looks, ["pittore", "scultore", "ingegnere", "inventore", "artigiano", "artigiano2", "artigiano3"]);
});

test("every trade has the eleven animations, and nothing else", () => {
  assert.deepEqual(Object.keys(MASTER.anims).sort(), [...ALL_TRADES].sort());
  for (const trade of ALL_TRADES) assert.deepEqual(Object.keys(MASTER.anims[trade]).sort(), [...ANIMS].sort(), trade);
});

test("every look has a table: its trade's", () => {
  for (const look of MASTER.looks) assert.ok(MASTER.anims[look.replace(/\d+$/, "")], look);
});

test("master steps are [frame, ms], the frame on the sheet and the time positive", () => {
  assert.equal(MASTER.cols * MASTER.rows, 40);
  for (const [trade, anims] of Object.entries(MASTER.anims)) for (const [name, seq] of Object.entries(anims)) {
    assert.ok(Array.isArray(seq) && seq.length > 0, `${trade}.${name} is empty`);
    seq.forEach((s, i) => {
      step(s, `${trade}.${name}[${i}]`);
      assert.ok(s[0] < MASTER.cols * MASTER.rows, `${trade}.${name}[${i}]: frame ${s[0]} is off the sheet`);
    });
  }
});

test("the nine props, each on a row of its own, with walk, walkL and work", () => {
  assert.deepEqual(Object.keys(GARZONE.props).sort(), [...PROP_NAMES].sort());
  assert.equal(GARZONE.rows, 9);
  assert.equal(GARZONE.cols, 12);
  const rows = PROP_NAMES.map((p) => GARZONE.props[p].row);
  assert.deepEqual([...new Set(rows)].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  for (const prop of PROP_NAMES) {
    assert.deepEqual(Object.keys(GARZONE.props[prop]).sort(), ["row", "walk", "walkL", "work"], prop);
    for (const name of ["walk", "walkL", "work"]) {
      const seq = GARZONE.props[prop][name];
      assert.ok(Array.isArray(seq) && seq.length > 0, `${prop}.${name} is empty`);
      seq.forEach((s, i) => {
        step(s, `${prop}.${name}[${i}]`);
        assert.ok(s[0] < GARZONE.cols, `${prop}.${name}[${i}]: frame ${s[0]} is past the row's twelve`);
      });
    }
  }
});

test("logical sizes are the ones the mod was laid out for", () => {
  assert.deepEqual(
    { fw: MASTER.fw, fh: MASTER.fh, gw: GARZONE.gw, gh: GARZONE.gh, sw: STATION.sw, sh: STATION.sh, tw: ROOM.tw, th: ROOM.th, hearthW: ROOM.hearthW },
    { fw: 48, fh: 44, gw: 40, gh: 30, sw: 46, sh: 57, tw: 120, th: 72, hearthW: 76 },
  );
  assert.deepEqual({ stages: STATION.stages, rows: STATION.rows }, { stages: 5, rows: 2 });
  assert.ok(MASTER.foot > 0 && MASTER.foot <= MASTER.fh);
  assert.ok(GARZONE.foot > 0 && GARZONE.foot <= GARZONE.gh);
  assert.ok(ROOM.floorTop > 0 && ROOM.floorTop < ROOM.th);
});

test("sprites.js says what the build's own tables and measures say", () => {
  assert.deepEqual(MASTER.looks, LOOKS);
  assert.deepEqual(ROOM.tiles, TILE_NAMES);
  assert.deepEqual(Object.keys(GARZONE.props), PROPS);
  assert.deepEqual(GARZONE.props, garzoneTable);
  assert.equal(GARZONE.cols, GARZONE_COLS);
  assert.deepEqual(SIGN, { bw: BW, bh: BH, kinds: SIGNS });
  assert.deepEqual(
    [MASTER.fw, MASTER.fh, GARZONE.gw, GARZONE.gh, STATION.sw, STATION.sh, ROOM.tw, ROOM.th, ROOM.hearthW],
    [FW, FH, GW, GH, SW, SH2, TW, TH, HEARTH_W],
  );
  assert.equal(EXPORT % FINE, 0);   // a fine frame is written at EXPORT / FINE: it must be whole
});

// ---- what the mod asks for ----------------------------------------------------

test("lib.js: every trade it can name has a look, a table, a station place and a title", () => {
  for (const trade of [...TRADES, "artigiano"]) {
    assert.ok(MASTER.looks.includes(trade), `no look ${trade}`);
    assert.ok(MASTER.anims[trade], `no animations for ${trade}`);
    assert.ok(trade in STAND, `no STAND for ${trade}`);
    assert.ok(trade in TITLE, `no TITLE for ${trade}`);
  }
  assert.deepEqual(Object.keys(STAND).sort(), Object.keys(MASTER.anims).sort());
});

test("lib.js: whatever propFor hands a garzone is a prop of the sheet", () => {
  const sent = ["avversario", "research", "brush", "canva", "scribe", "cinzel", "squadra", "explore", "general-purpose", "", null, "nothing known"];
  const got = new Set();
  for (const trade of [...TRADES, "artigiano"]) for (const text of sent) got.add(propFor(trade, text));
  for (const prop of got) assert.ok(GARZONE.props[prop], `propFor gives "${prop}", which has no row`);
  assert.deepEqual([...got].sort(), [...PROP_NAMES].sort());   // and all nine are within reach
});

test("lib.js: whatever toolShow asks for is an animation and a sign that exist", () => {
  const tools = [["mcp__x__y"], ["MCP:do"], ["Bash", "cat a"], ["Bash", "rg x"], ["Bash", "curl x"], ["Bash", "make"], ["TodoWrite"], ["update_plan"], ["Agent"], ["spawn_agent"],
    ["WebFetch"], ["Edit"], ["apply_patch"], ["Delete"], ["Grep"], ["Glob"], ["Read"], ["Skill"], ["SomethingElse"], [null]];
  for (const [name, target] of tools) {
    const { anim, sign } = toolShow(name, target);
    assert.ok(ANIMS.includes(anim), `${name}: animation ${anim}`);
    assert.ok(SIGN.kinds.includes(sign), `${name}: sign ${sign}`);
  }
});

test("main.js: the coats it dresses an artigiano in are looks", () => {
  const coats = listIn(MAIN, "COATS");
  assert.ok(coats.length > 0);
  for (const c of coats) assert.ok(MASTER.looks.includes(c), `no look ${c}`);
  assert.deepEqual(coats.sort(), MASTER.looks.filter((l) => l.startsWith("artigiano")).sort());
});

test("main.js: the wall tiles it lays are tiles the build writes", () => {
  const asked = [...listIn(MAIN, "order"), ...[...MAIN.matchAll(/i === 0 \? "(\w+)"/g)].map((m) => m[1])];
  assert.ok(asked.includes("door"), "the first tile is no longer read from the source as expected");
  for (const name of asked) assert.ok(ROOM.tiles.includes(name), `no tile ${name}`);
  assert.deepEqual(asked.sort(), [...ROOM.tiles].sort());   // and none is built for nothing
});

test("main.js: the animations and signs it names itself exist", () => {
  const pairs = [...MAIN.matchAll(/\[name, sign\] = \["(\w+)", "(\w+)"\]/g)];
  assert.ok(pairs.length >= 3);
  for (const [, anim, sign] of pairs) {
    assert.ok(ANIMS.includes(anim), anim);
    assert.ok(SIGN.kinds.includes(sign), sign);
  }
  for (const [, anim] of MAIN.matchAll(/\bname = (?:w\.left \? )?"(\w+)"(?: : "(\w+)")?/g)) assert.ok(ANIMS.includes(anim), anim);
  for (const [, anim] of MAIN.matchAll(/anims\.(\w+)\[/g)) assert.ok(ANIMS.includes(anim), anim);
});

test("main.js: no step is shorter than the beat frames change on, so none is skipped", () => {
  const beat = numberIn(MAIN, "BEAT");
  for (const [trade, anims] of Object.entries(MASTER.anims)) for (const [name, seq] of Object.entries(anims)) for (const [, ms] of seq) assert.ok(ms >= beat, `${trade}.${name}: ${ms} ms`);
  for (const [prop, t] of Object.entries(GARZONE.props)) for (const name of ["walk", "walkL", "work"]) for (const [, ms] of t[name]) assert.ok(ms >= beat, `${prop}.${name}: ${ms} ms`);
});

// ---- where everyone stands, against the floor the build painted -------------------

const FLOOR = numberIn(MAIN, "FLOOR"), ROWS = listInNumbers(MAIN, "ROWS");
function listInNumbers(source, name) {
  const m = new RegExp(`const ${name} = \\[([\\d, ]+)\\]`).exec(source);
  assert.ok(m, `main.js no longer declares ${name}`);
  return m[1].split(",").map(Number);
}

test("main.js: masters and garzoni stand on the floor, as far from the wall as they always did", () => {
  // tuned when the floor began on row 52: back row 6 below it, masters 9, front row 11
  assert.deepEqual([ROWS[0] - ROOM.floorTop, FLOOR - ROOM.floorTop, ROWS[1] - ROOM.floorTop], [6, 9, 11]);
  assert.ok(ROWS[1] <= ROOM.th, "the front row is below the room");
});

test("main.js: nobody's feet are behind the plaques along the bottom of the room", () => {
  const plaque = numberIn(MAIN, "PLAQUE"), tall = numberIn(MAIN, "PLAQUE_H");
  assert.ok(FLOOR + 1 <= plaque, `a station ends on row ${FLOOR}, the plaques begin on ${plaque}`);
  assert.ok(ROWS[1] <= plaque, `front garzoni stand down to row ${ROWS[1] - 1}, the plaques begin on ${plaque}`);
  assert.ok(tall > 0 && plaque + tall <= ROOM.th, `the plaques end on row ${plaque + tall}, the room on ${ROOM.th}`);
  // every plaque is placed by the two constants, none by a row of its own
  assert.equal([...MAIN.matchAll(/U\(PLAQUE\)\)/g)].length, 3);
  assert.equal([...MAIN.matchAll(/\.h\(S\(PLAQUE_H\)\)/g)].length, 3);
});

// ---- art/*.png: the sheets --------------------------------------------------------

test("the 26 sheets exist, and nothing else is in art/", () => {
  assert.equal(SHEETS.length, 26);
  assert.deepEqual(fs.readdirSync(ART).sort(), [...SHEETS].sort());
});

test("every sheet has the size the mod cuts it by", () => {
  const E = EXPORT;
  for (const look of MASTER.looks) assert.deepEqual(sizeOf(path.join(ART, `master-${look}.png`)), [MASTER.cols * MASTER.fw * E, MASTER.rows * MASTER.fh * E], look);
  for (const trade of ALL_TRADES) {
    assert.deepEqual(sizeOf(path.join(ART, `garzone-${trade}.png`)), [GARZONE.cols * GARZONE.gw * E, GARZONE.rows * GARZONE.gh * E], trade);
    assert.deepEqual(sizeOf(path.join(ART, `station-${trade}.png`)), [STATION.stages * STATION.sw * E, STATION.rows * STATION.sh * E], trade);
  }
  for (const name of ROOM.tiles) assert.deepEqual(sizeOf(path.join(ART, `tile-${name}.png`)), [ROOM.tw * E, ROOM.th * E], name);
  for (const i of [0, 1]) assert.deepEqual(sizeOf(path.join(ART, `hearth-${i}.png`)), [ROOM.hearthW * E, ROOM.th * E]);
  assert.deepEqual(sizeOf(path.join(ART, "signs.png")), [SIGN.kinds.length * SIGN.bw * E, SIGN.bh * E]);
});

test("every frame a master's table points at is painted on his sheet", () => {
  for (const look of MASTER.looks) {
    const sheet = readPng(path.join(ART, `master-${look}.png`)), anims = MASTER.anims[look.replace(/\d+$/, "")];
    for (const [name, seq] of Object.entries(anims)) for (const [frame] of seq) {
      assert.ok(painted(sheet, MASTER.cols, MASTER.fw * EXPORT, MASTER.fh * EXPORT, frame), `${look}.${name}: frame ${frame} is blank`);
    }
  }
});

test("every frame a prop's table points at is painted on each trade's garzoni sheet", () => {
  for (const trade of ALL_TRADES) {
    const sheet = readPng(path.join(ART, `garzone-${trade}.png`));
    for (const [prop, t] of Object.entries(GARZONE.props)) for (const name of ["walk", "walkL", "work"]) for (const [frame] of t[name]) {
      assert.ok(painted(sheet, GARZONE.cols, GARZONE.gw * EXPORT, GARZONE.gh * EXPORT, t.row * GARZONE.cols + frame), `${trade} ${prop}.${name}: frame ${frame} is blank`);
    }
  }
});

test("every station has its five stages, lit and in shadow", () => {
  for (const trade of ALL_TRADES) {
    const sheet = readPng(path.join(ART, `station-${trade}.png`));
    for (let i = 0; i < STATION.stages * STATION.rows; i++) assert.ok(painted(sheet, STATION.stages, STATION.sw * EXPORT, STATION.sh * EXPORT, i), `${trade}: stage ${i} is blank`);
  }
});

test("nobody on a sheet stands below his foot row", () => {
  const below = (sheet, cols, rows, fw, fh, foot) => {
    for (let i = 0; i < cols * rows; i++) {
      const x0 = (i % cols) * fw, y0 = Math.floor(i / cols) * fh;
      for (let y = y0 + foot; y < y0 + fh; y++) for (let x = x0; x < x0 + fw; x++) if (sheet.d[(y * sheet.w + x) * 4 + 3]) return i;
    }
    return -1;
  };
  for (const look of MASTER.looks) assert.equal(below(readPng(path.join(ART, `master-${look}.png`)), MASTER.cols, MASTER.rows, MASTER.fw * EXPORT, MASTER.fh * EXPORT, MASTER.foot * EXPORT), -1, `master-${look}`);
  for (const trade of ALL_TRADES) assert.equal(below(readPng(path.join(ART, `garzone-${trade}.png`)), GARZONE.cols, GARZONE.rows, GARZONE.gw * EXPORT, GARZONE.gh * EXPORT, GARZONE.foot * EXPORT), -1, `garzone-${trade}`);
});

// ---- the build itself, from the generated sheets (skipped without them) -----------

test("magna.mjs: each look's table is the one in sprites.js, and its frames fit the sheet", { skip: noRaw }, () => {
  const fw = MASTER.fw * FINE, fh = MASTER.fh * FINE;
  for (const look of LOOKS) {
    const { trade, frames, table } = masterSet(look, { fw, fh, foot: MASTER.foot * FINE });
    assert.equal(trade, look.replace(/\d+$/, ""));
    assert.deepEqual(table, MASTER.anims[trade], `${look}: sprites.js is not what the build writes now`);
    assert.ok(frames.length <= MASTER.cols * MASTER.rows, `${look}: ${frames.length} frames`);
    for (const f of frames) assert.deepEqual([f.w, f.h], [fw, fh]);
  }
});

test("magna.mjs: a trade's garzoni are nine rows of twelve frames", { skip: noRaw }, () => {
  const gw = GARZONE.gw * FINE, gh = GARZONE.gh * FINE;
  const frames = garzoneSet("pittore", { gw, gh, foot: GARZONE.foot * FINE });
  assert.equal(frames.length, GARZONE.rows * GARZONE.cols);
  for (const f of frames) assert.deepEqual([f.w, f.h], [gw, gh]);
});

test("magna.mjs: a station comes in five stages of the station's size", { skip: noRaw }, () => {
  const frames = stationSet("scultore", { sw: STATION.sw * FINE, sh: STATION.sh * FINE });
  assert.equal(frames.length, STATION.stages);
  for (const f of frames) assert.deepEqual([f.w, f.h], [STATION.sw * FINE, STATION.sh * FINE]);
});
