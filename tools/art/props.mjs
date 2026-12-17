// The stations' measures, the little signs that float over heads and the officina's
// mark. The stations themselves are cut from the generated sheets by magna.mjs.
import { Img } from "./px.mjs";
import { P } from "./palette.mjs";

// station frame: SH rows of piece standing on the floor, under RISE rows of headroom
const SH = 52, RISE = 5;
export const SW = 46, SH2 = SH + RISE;

// ---- signs over heads ----------------------------------------------------

export const BW = 17, BH = 18;
export const SIGNS = ["read", "edit", "run", "search", "web", "agent", "key", "list", "think", "blocked", "done", "idle"];

function sign(kind) {
  const img = new Img(BW, BH);
  const tone = { blocked: [P.verm3, P.verm1, P.verm4], done: [P.verd3, P.verd1, P.verd4], idle: [P.wall5, P.wall2, P.parch1] }[kind] ?? [P.parch4, P.parch1, P.white];
  const [fill, edge, hi] = tone;
  img.rect(2, 1, 13, 12, fill).rect(1, 2, 15, 10, fill);
  img.rect(2, 0, 13, 1, edge).rect(2, 13, 13, 1, edge).rect(0, 2, 1, 10, edge).rect(16, 2, 1, 10, edge);
  img.set(1, 1, edge).set(15, 1, edge).set(1, 12, edge).set(15, 12, edge);
  img.rect(2, 1, 12, 1, hi);
  img.rect(7, 13, 3, 1, fill).rect(7, 14, 3, 1, edge).set(8, 14, fill).set(8, 15, edge).set(7, 13, edge).set(9, 13, edge);
  img.set(7, 13, fill).set(9, 13, fill).set(6, 13, edge).set(10, 13, edge).set(7, 14, edge).set(9, 14, edge).set(8, 14, fill).set(8, 15, edge);
  const I = P.wood1;
  if (kind === "read") {
    img.rect(3, 4, 5, 6, P.white).rect(9, 4, 5, 6, P.white).rect(8, 4, 1, 7, P.wine2).rect(3, 10, 11, 1, P.wine2);
    for (const y of [5, 7]) img.rect(4, y, 3, 1, P.parch1).rect(10, y, 3, 1, P.parch1);
    img.set(3, 3, P.wine2).set(13, 3, P.wine2);
  } else if (kind === "edit") {
    img.line(4, 10, 11, 3, P.white, 2).line(5, 10, 12, 3, P.grey3).line(3, 11, 5, 9, I).set(12, 2, P.grey4).set(13, 2, P.white);
    img.rect(8, 11, 5, 1, I);
  } else if (kind === "run") {
    img.line(3, 4, 6, 7, I).line(6, 7, 3, 10, I).line(4, 4, 7, 7, I).line(7, 7, 4, 10, I).rect(9, 10, 5, 1, I).rect(9, 11, 5, 1, I);
  } else if (kind === "search") {
    img.ellipse(7, 6, 3.4, 3.4, P.sky2).ellipse(7, 6, 3.4, 3.4, I, false).line(10, 9, 13, 12, P.wood3, 2).set(6, 5, P.white);
  } else if (kind === "web") {
    img.ellipse(8, 7, 5, 5, P.sky1).ellipse(8, 7, 5, 5, P.ultra1, false);
    img.rect(5, 4, 3, 2, P.hill2).rect(9, 6, 4, 3, P.hill2).rect(6, 9, 2, 2, P.hill1).set(11, 4, P.hill2).line(3, 7, 13, 7, P.ultra2);
  } else if (kind === "agent") {
    img.rect(3, 6, 2, 3, P.gold2).rect(5, 5, 3, 5, P.gold3).rect(8, 4, 2, 7, P.gold3).rect(10, 3, 2, 9, P.gold4).rect(12, 2, 1, 11, P.gold2);
    img.set(14, 4, I).set(15, 7, I).set(14, 10, I);
  } else if (kind === "key") {
    img.ellipse(5, 7, 2.6, 2.6, P.gold3).ellipse(5, 7, 1, 1, fill).rect(7, 7, 7, 1, P.gold3).rect(11, 8, 1, 2, P.gold3).rect(13, 8, 1, 3, P.gold3).set(4, 5, P.gold5);
  } else if (kind === "list") {
    for (const y of [3, 6, 9]) img.rect(4, y, 2, 2, y === 9 ? P.parch1 : P.verd2).rect(7, y, 6, 1, I).rect(7, y + 1, 4, 1, P.parch1);
  } else if (kind === "think") {
    img.rect(4, 6, 2, 2, I).rect(8, 6, 2, 2, I).rect(12, 6, 2, 2, I);
  } else if (kind === "blocked") {
    img.rect(7, 2, 3, 6, P.white).rect(7, 10, 3, 2, P.white).set(7, 7, fill).set(9, 7, fill);
  } else if (kind === "done") {
    img.line(4, 7, 6, 9, P.white, 2).line(7, 9, 12, 4, P.white, 2);
  } else if (kind === "idle") {
    const z = (x, y, s) => { img.rect(x, y, s, 1, hi).rect(x, y + s - 1, s, 1, hi); for (let i = 0; i < s; i++) img.set(x + s - 1 - i, y + i, hi); };
    z(3, 6, 5); z(10, 3, 4);
  }
  return img;
}

export const signs = () => SIGNS.map(sign);

/** A lily for the caption bar: the officina's mark. */
export function giglio() {
  return Img.from([
    ".....g.....",
    "....ggg....",
    "....gGg....",
    ".g..gGg..g.",
    "ggg.gGg.ggg",
    "gGg.gGg.gGg",
    "gGgggGgggGg",
    ".gGggGggGg.",
    "..ggDDDgg..",
    "...gGgGg...",
    "..gg.g.gg..",
    ".g...g...g.",
  ], { g: P.gold3, G: P.gold5, D: P.gold1 });
}
