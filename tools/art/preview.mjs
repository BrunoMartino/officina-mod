// Dev aid: a contact sheet of the Magnani Officina cast on a wall-coloured ground, to judge the cut at a glance.
//   masters   one row per look: every pose its animations use
//   garzoni   two rows per trade: each prop's two steps, then its two frames of work
//   stations  each trade's five stages; after the last, the twelve signs and the lily
// Drawn on the fine grid like the sheets in mods/officina/art, and saved at the same scale as they are.
// Run: node tools/art/preview.mjs [out] [scale]
import fs from "node:fs";
import path from "node:path";
import { Img } from "./px.mjs";
import { P } from "./palette.mjs";
import { TRADES, FW, FH, GW, GH, MASTER_FOOT, GARZONE_FOOT } from "./rig.mjs";
import { FINE, LOOKS, PROPS, masterSet, garzoneSet, garzoneTable, GARZONE_COLS, stationSet } from "./magna.mjs";
import { SW, SH2, signs, giglio } from "./props.mjs";

const out = process.argv[2] ?? "preview/design-sheet.png", K = Number(process.argv[3] ?? 2);
const GAP = 4, MARGIN = 6;
// frame sizes and foot lines as build.mjs gives them, in fine pixels
const MASTER = { fw: FW * FINE, fh: FH * FINE, foot: MASTER_FOOT * FINE };
const GARZONE = { gw: GW * FINE, gh: GH * FINE, foot: GARZONE_FOOT * FINE };
const STATION = { sw: SW * FINE, sh: SH2 * FINE };

const same = (a, b) => Buffer.compare(a.d, b.d) === 0;

/** The frames that are poses of their own: not an earlier one raised a row, mirrored, or both. */
function poses(frames) {
  const copies = (f) => [f.raised(), f.flipped(), f.raised().flipped()];
  return frames.filter((frame, i) => !frames.slice(0, i).some((earlier) => copies(earlier).some((copy) => same(frame, copy))));
}

/** Pictures side by side, standing on one line. */
function strip(imgs, gap = 0) {
  const w = imgs.reduce((sum, img) => sum + img.w, 0) + gap * (imgs.length - 1);
  const row = new Img(w, Math.max(...imgs.map((img) => img.h)));
  let x = 0;
  for (const img of imgs) {
    row.blit(img, x, row.h - img.h);
    x += img.w + gap;
  }
  return row;
}

/** Rows one under the other on the wall's colour. */
function stack(rows) {
  const w = Math.max(...rows.map((row) => row.w)) + 2 * MARGIN;
  const h = rows.reduce((sum, row) => sum + row.h + GAP, 2 * MARGIN - GAP);
  const page = new Img(w, h);
  page.rect(0, 0, w, h, P.wall3);
  let y = MARGIN;
  for (const row of rows) {
    page.blit(row, MARGIN, y);
    y += row.h + GAP;
  }
  return page;
}

/** One trade's garzoni in one animation: every prop's own poses, in the order of the props. */
function garzoneRow(frames, anim) {
  return strip(PROPS.flatMap((prop) => {
    const { row, [anim]: steps } = garzoneTable[prop];
    return poses(steps.map(([col]) => frames[row * GARZONE_COLS + col]));
  }));
}

const masters = LOOKS.map((look) => strip(poses(masterSet(look, MASTER).frames)));
const garzoni = TRADES.flatMap((trade) => {
  const frames = garzoneSet(trade, GARZONE);
  return [garzoneRow(frames, "walk"), garzoneRow(frames, "work")];
});
const stations = TRADES.map((trade) => strip(stationSet(trade, STATION)));
// signs and lily are drawn on the logical grid: enlarged to sit at their true size beside the rest
const marks = strip([...signs(), giglio()].map((img) => img.scaled(FINE)), GAP);

const page = stack([...masters, ...garzoni, strip(stations.slice(0, 3), GAP), strip([...stations.slice(3), marks], GAP)]);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, page.scaled(K).png());
console.log(out, page.w * K, page.h * K);
