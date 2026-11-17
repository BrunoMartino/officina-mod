// Dev aid: a contact sheet of poses on a wall-coloured ground, to look at while drawing.
import fs from "node:fs";
import { Img } from "./px.mjs";
import { P } from "./palette.mjs";
import { master, garzone, ROLES, FW, FH, GW, GH } from "./rig.mjs";
import { STATIONS, SW, SH, signs, BW, BH, giglio } from "./props.mjs";

const out = process.argv[2] ?? "preview/design-sheet.png", K = Number(process.argv[3] ?? 4);
const roles = Object.keys(ROLES);
const poses = [
  {},
  { eye: "closed" },
  { legs: [-3, 3], front: [-30, -10], back: [30, 50] },
  { legs: [3, -3], lift: [0, 1], bob: -1, front: [35, 60], back: [-25, -5] },
  { front: [70, 95], back: [35, 75], ftool: { kind: "brush" }, btool: { kind: "palette" } },
  { front: [150, 200], back: [50, 90], ftool: { kind: "mallet", deg: 200 }, btool: { kind: "chisel", deg: 90 } },
  { front: [60, 90], ftool: { kind: "compass", deg: 60 }, back: [40, 80], btool: { kind: "square", deg: 100 } },
  { front: [50, 100], back: [45, 95], both: { kind: "scroll" }, eye: "down" },
  { front: [40, 150], ftool: { kind: "hourglass", sand: 1 }, back: [-30, 40] },
  { front: [170, 185], mouth: "open", eye: "up" },
  { front: [-25, 35], back: [-35, 25], mouth: "smile" },
];
const gp = [{}, { legs: [-2, 2], front: [-25, -5], back: [25, 40] }, { front: [60, 90], ftool: { kind: "sword", deg: 90 } }, { front: [50, 150], ftool: { kind: "lantern" } },
  { front: [40, 90], back: [35, 85], both: { kind: "crate" } }, { front: [70, 150], ftool: { kind: "astrolabe", deg: 150 }, eye: "up" }, { front: [30, 20], ftool: { kind: "bucket" } }, { front: [50, 90], both: { kind: "canvas" } },
  { front: [50, 100], back: [40, 90], both: { kind: "scroll" } }, { front: [120, 170], ftool: { kind: "mallet", deg: 170 }, back: [40, 80], btool: { kind: "chisel", deg: 100 } }, { front: [60, 90], ftool: { kind: "square", deg: 80 } }];
const W = Math.max(poses.length * FW, 5 * SW * 2 + 20);
const y1 = roles.length * FH, y2 = y1 + 3 * GH + 6, y3 = y2 + 3 * SH + 8;
const sheet = new Img(W, y3 + BH + 8);
sheet.rect(0, 0, sheet.w, sheet.h, P.wall3);
roles.forEach((r, j) => poses.forEach((p, i) => sheet.blit(master(r, p), i * FW, j * FH)));
roles.forEach((r, j) => gp.forEach((p, i) => sheet.blit(garzone(r, p, i + j), 4 + (j % 2) * (W / 2) + i * (GW - 6), y1 + 2 + Math.floor(j / 2) * GH)));
roles.forEach((r, j) => [0, 1, 2, 3, 4].forEach((s) => sheet.blit(STATIONS[r](s), (j % 2) * (W / 2) + 4 + s * (SW + 2), y2 + Math.floor(j / 2) * (SH + 2))));
signs().forEach((s, i) => sheet.blit(s, 6 + i * (BW + 4), y3 + 2));
sheet.blit(giglio(), 6 + 12 * (BW + 4) + 6, y3 + 4);
fs.writeFileSync(out, sheet.scaled(K).png());
console.log(out, sheet.w * K, sheet.h * K);
