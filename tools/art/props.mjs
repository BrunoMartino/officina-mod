// Each master's station, in five stages: 0 untouched, 1-3 work in progress,
// 4 finished. Plus the little signs that float over heads.
import { Img, mix } from "./px.mjs";
import { P } from "./palette.mjs";

export const SW = 46, SH = 52; // station frame; its last row stands on the floor
const SHADOW = [10, 6, 4, 95];
const shadow = (img, cx, rx) => img.ellipse(cx, SH - 2, rx, 1.6, SHADOW);

// ---- pittore: an easel, and a portrait that takes shape ------------------

function painting(img, x, y, stage) {
  const W = 20, H = 24;
  img.rect(x, y, W, H, P.parch4);
  img.rect(x, y + H - 3, W, 3, P.parch3).rect(x + W - 2, y, 2, H, P.parch3);
  if (stage === 0) return;
  if (stage === 1) {
    // charcoal: a horizon, an oval for the head, the slope of the shoulders
    const c = P.grey2;
    img.line(x + 1, y + 11, x + 18, y + 11, P.grey3);
    img.ellipse(x + 10, y + 8, 3, 4, c, false);
    img.line(x + 7, y + 13, x + 3, y + 22, c).line(x + 13, y + 13, x + 17, y + 22, c);
    img.line(x + 6, y + 19, x + 13, y + 19, P.grey3);
    return;
  }
  // colour: sky, far hills, a winding road, the sitter
  img.rect(x, y, W, 8, P.sky2).rect(x, y + 6, W, 3, P.sky3);
  img.rect(x, y + 9, W, 4, P.hill1).rect(x, y + 11, W, 4, P.hill2);
  img.line(x, y + 10, x + 5, y + 9, P.hill2).line(x + 14, y + 9, x + 19, y + 10, P.hill3);
  img.rect(x, y + 14, W, 10, P.wood2);
  const dress = stage >= 3 ? P.verd1 : P.wood1;
  for (let i = 0; i < 12; i++) img.rect(x + 7 - Math.min(5, Math.floor(i * 0.6)), y + 12 + i, 6 + Math.min(10, Math.floor(i * 1.2)), 1, dress);
  img.ellipse(x + 10, y + 8, 3, 3.6, P.wood1);            // hair
  img.rect(x + 7, y + 9, 7, 5, P.wood1);
  img.ellipse(x + 10, y + 8, 2, 2.8, P.skin);            // face
  img.rect(x + 9, y + 11, 3, 2, P.skinS);                 // neck
  if (stage >= 3) {
    img.set(x + 9, y + 7, P.eye).set(x + 11, y + 7, P.eye).set(x + 10, y + 9, P.verm2).set(x + 11, y + 9, P.skinS);
    img.rect(x + 8, y + 19, 5, 2, P.skin).set(x + 8, y + 20, P.skinS);   // folded hands
    img.rect(x + 9, y + 13, 3, 1, P.skin);                                 // neckline
    img.line(x + 1, y + 13, x + 4, y + 11, P.parch2).line(x + 15, y + 12, x + 18, y + 13, P.sky1); // road, river
    img.set(x + 3, y + 8, P.cyp).set(x + 3, y + 9, P.cyp).set(x + 16, y + 8, P.cyp);
    img.rect(x + 6, y + 15, 1, 6, P.verd2).rect(x + 14, y + 15, 1, 6, P.verd2);
  }
  if (stage >= 4) img.set(x + 9, y + 6, P.wood1).set(x + 12, y + 8, P.skinS).rect(x + 15, y + 22, 3, 1, P.gold3);
}

function easel(stage) {
  const img = new Img(SW, SH);
  shadow(img, 22, 16);
  img.line(23, 7, 30, 49, P.wood2, 1);                          // back leg
  img.line(21, 4, 8, 49, P.wood4, 2).line(22, 4, 34, 49, P.wood4, 2);
  img.line(21, 5, 9, 49, P.wood5, 1).line(24, 5, 35, 49, P.wood3, 1);
  img.rect(20, 2, 5, 3, P.wood5).rect(20, 4, 5, 1, P.wood3);
  const done = stage === 4, cx = 9, cy = 8;
  img.rect(cx, cy, 26, 30, done ? P.gold3 : P.wood4);
  img.rect(cx, cy, 26, 1, done ? P.gold5 : P.wood5).rect(cx, cy, 1, 30, done ? P.gold4 : P.wood5);
  img.rect(cx, cy + 29, 26, 1, done ? P.gold1 : P.wood2).rect(cx + 25, cy, 1, 30, done ? P.gold1 : P.wood2);
  if (done) for (const [a, b] of [[0, 0], [24, 0], [0, 28], [24, 28]]) img.rect(cx + a, cy + b, 2, 2, P.gold5);
  img.rect(cx + 2, cy + 2, 22, 26, done ? P.gold1 : P.wood2);
  painting(img, cx + 3, cy + 3, stage);
  img.rect(7, 38, 30, 2, P.wood5).rect(7, 40, 30, 1, P.wood2);   // the ledge it rests on
  // pots of pigment by the leg
  const pot = (x, c) => img.rect(x, 46, 4, 4, P.terra3).rect(x, 46, 4, 1, c).set(x, 47, P.terra2).set(x, 48, P.terra2).set(x, 49, P.terra1);
  pot(37, P.ultra3); pot(41, P.verm3);
  return img;
}

// ---- scultore: a block of marble with someone inside ---------------------

const BUST = [ // [left, right] for each row from y = 11
  [19, 26], [18, 27], [17, 28], [17, 28], [16, 28], [16, 28], [15, 28], [16, 28], [17, 28], [17, 27], [18, 26],
  [20, 26], [20, 26], [20, 26],
  [17, 28], [15, 30], [13, 31], [13, 32], [13, 32], [13, 32], [13, 32], [14, 31],
  [16, 29], [16, 29], [12, 33], [12, 33], [12, 33], [12, 33], [12, 33],
];

function marble(stage) {
  const img = new Img(SW, SH);
  shadow(img, 23, 17);
  // a stout turning-stand
  img.rect(9, 40, 28, 2, P.wood5).rect(9, 42, 28, 1, P.wood2);
  img.rect(11, 43, 3, 7, P.wood4).rect(32, 43, 3, 7, P.wood4).rect(11, 43, 1, 7, P.wood5).rect(34, 43, 1, 7, P.wood2);
  img.rect(14, 45, 18, 2, P.wood3).line(14, 49, 31, 44, P.wood2);
  const top = 11, rows = BUST.length;
  for (let i = 0; i < rows; i++) {
    let [l, r] = BUST[i];
    if (stage === 0) { l = 12; r = 33; }
    else if (stage === 1) { l = Math.min(l, 12 + Math.max(0, 4 - i)) - 0; r = Math.max(r, 33 - Math.max(0, 3 - i)); l = Math.min(l + 0, 14); r = Math.max(r, 31); if (i >= 11 && i <= 13) { l = 16; r = 30; } if (i > 20) { l = 12; r = 33; } }
    else if (stage === 2) { l -= 1; r += 1; }
    const y = top + i;
    img.rect(l, y, r - l + 1, 1, P.marble3);
    img.set(l, y, P.marble4).set(l + 1, y, P.marble4);
    img.set(r, y, P.marble1).set(r - 1, y, P.marble2).set(r - 2, y, stage >= 3 ? P.marble2 : P.marble3);
  }
  const base = top + 24;
  img.rect(12, base, 22, 1, P.marble4).rect(12, top + rows - 1, 22, 1, P.marble1);
  if (stage === 0) {
    img.rect(12, top, 22, 1, P.marble4);
    img.line(16, top + 4, 22, top + 12, P.marble2).line(22, top + 12, 20, top + 20, P.marble2).line(27, top + 2, 30, top + 9, P.marble2);
  }
  if (stage === 1 || stage === 2) {
    // still rough: flat facets where the chisel has been
    img.line(17, top + 3, 21, top + 1, P.marble2).line(15, top + 16, 19, top + 14, P.marble2).line(26, top + 15, 30, top + 18, P.marble2);
    img.line(18, top + 6, 18, top + 9, P.marble2).line(24, top + 4, 26, top + 8, P.marble2);
  }
  if (stage >= 3) {
    // a face in profile, looking at its maker; curls; the line of a toga
    img.set(15, top + 6, P.marble4).set(14, top + 6, P.marble3).set(14, top + 7, P.marble2); // nose
    img.set(18, top + 5, P.marble1).set(19, top + 4, P.marble2).set(18, top + 4, P.marble2);  // eye, brow
    img.set(17, top + 8, P.marble1).set(18, top + 8, P.marble2);                               // mouth
    img.set(24, top + 6, P.marble2).set(24, top + 7, P.marble1).set(25, top + 6, P.marble2);  // ear
    for (const [x, y] of [[20, 0], [22, 1], [24, 0], [26, 2], [21, 2], [25, 3], [27, 4], [23, 3], [27, 6], [26, 8], [19, 1]]) img.set(x, top + y, P.marble2);
    img.line(16, top + 15, 27, top + 20, P.marble2).line(20, top + 14, 30, top + 17, P.marble2).line(14, top + 18, 22, top + 21, P.marble2);
  }
  if (stage >= 4) {
    img.set(17, top + 2, P.white).set(18, top + 1, P.white).set(15, top + 16, P.white).set(14, top + 17, P.white).set(21, top + 12, P.white);
    for (const [x, y] of [[19, -1], [21, -2], [23, -2], [25, -1], [27, 0], [18, 0]]) img.set(x, top + y, P.verd3); // a laurel wreath
    img.set(22, top - 2, P.verd4).set(26, top, P.verd4);
  }
  // chips on the floor, more as the work goes on
  const chips = [[6, 49], [39, 50], [8, 50], [37, 48], [4, 50], [41, 49], [10, 49], [36, 50]];
  chips.slice(0, [0, 3, 5, 8, 4][stage]).forEach(([x, y], i) => img.set(x, y, i % 2 ? P.marble2 : P.marble4));
  return img;
}

// ---- ingegnere: a drawing board, and a mechanism proved on paper ---------

function board(stage) {
  const img = new Img(SW, SH);
  shadow(img, 22, 17);
  for (const x of [12, 32]) { img.line(x, 32, x - 4, 49, P.wood4, 2).line(x, 32, x + 4, 49, P.wood3, 2); }
  img.rect(10, 42, 25, 1, P.wood2);
  img.rect(6, 9, 33, 25, P.wood4).rect(6, 9, 33, 1, P.wood5).rect(6, 9, 1, 25, P.wood5).rect(6, 33, 33, 1, P.wood2).rect(38, 9, 1, 25, P.wood2);
  const x = 8, y = 11, W = 29, H = 21;
  img.rect(x, y, W, H, P.parch3).rect(x, y, W, 1, P.parch4).rect(x, y + H - 1, W, 1, P.parch2);
  for (const [a, b] of [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1]]) img.set(x + a, y + b, P.iron3); // pins
  const ink = P.ultra1, faint = P.parch1;
  const gear = (cx, cy, r, teeth, c) => {
    img.ellipse(cx, cy, r, r, c, false);
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      img.set(Math.round(cx + Math.cos(a) * (r + 1.2)), Math.round(cy + Math.sin(a) * (r + 1.2)), c);
    }
    img.set(cx, cy, c);
  };
  if (stage >= 1) {
    img.line(x + 2, y + 10, x + 26, y + 10, faint).line(x + 10, y + 2, x + 10, y + 18, faint);
    img.ellipse(x + 10, y + 10, 6, 6, stage === 1 ? faint : ink, false);
  }
  if (stage >= 2) { gear(x + 10, y + 10, 6, 10, ink); gear(x + 20, y + 6, 3, 6, ink); img.line(x + 3, y + 19, x + 17, y + 19, faint); }
  if (stage >= 3) {
    img.line(x + 10, y + 10, x + 14, y + 6, ink).line(x + 3, y + 18, x + 3, y + 20, P.verm2).line(x + 17, y + 18, x + 17, y + 20, P.verm2);
    for (let i = 0; i < 4; i++) img.rect(x + 19, y + 12 + i * 2, 5 + (i % 2) * 2, 1, faint);
    img.line(x + 20, y + 6, x + 25, y + 3, P.verm2).set(x + 26, y + 2, P.verm2);
  }
  if (stage >= 4) {
    // approved: a seal of red wax and its ribbon
    img.rect(x + 22, y + 15, 2, 6, P.gold3).rect(x + 25, y + 15, 2, 5, P.gold2);
    img.ellipse(x + 24, y + 14, 3, 3, P.verm2).ellipse(x + 24, y + 14, 3, 3, P.verm1, false);
    img.set(x + 23, y + 13, P.verm4).set(x + 24, y + 14, P.verm3).set(x + 25, y + 15, P.verm1);
  }
  // a T-square across the foot of the board; a plumb line down its side
  img.rect(5, 34, 35, 2, P.wood5).rect(5, 36, 35, 1, P.wood2);
  img.line(41, 10, 41, 30, P.grey2).rect(40, 31, 3, 3, P.gold3).set(41, 34, P.gold2).set(40, 31, P.gold5);
  // a basket of rolled plans
  img.rect(34, 44, 9, 6, P.wood3).rect(34, 44, 9, 1, P.wood5).line(35, 46, 42, 46, P.wood2).line(35, 48, 42, 48, P.wood2);
  img.rect(35, 40, 2, 4, P.parch3).rect(38, 39, 2, 5, P.parch4).rect(41, 41, 2, 3, P.parch2).set(38, 39, P.parch1).set(35, 40, P.parch1);
  return img;
}

// ---- inventore: a bench, and a machine that wants to fly -----------------

function bench(stage) {
  const img = new Img(SW, SH);
  shadow(img, 22, 18);
  img.rect(4, 35, 37, 2, P.wood5).rect(4, 37, 37, 1, P.wood2);
  img.rect(6, 38, 3, 12, P.wood4).rect(36, 38, 3, 12, P.wood4).rect(6, 38, 1, 12, P.wood5).rect(38, 38, 1, 12, P.wood2);
  img.rect(9, 44, 27, 2, P.wood3);
  // under it: books, a rolled sheet
  img.rect(12, 47, 8, 3, P.wine2).rect(12, 48, 8, 1, P.parch3).rect(13, 44 - 3, 0, 0, P.ink);
  img.rect(13, 41, 7, 3, P.verd2).rect(13, 42, 7, 1, P.parch3).rect(22, 47, 10, 3, P.parch3).set(22, 48, P.parch1).set(31, 48, P.parch1);
  // on it: a notebook written right to left, a candle
  img.rect(6, 32, 9, 3, P.parch4).rect(10, 32, 1, 3, P.parch2).rect(7, 33, 2, 1, P.wood2).rect(12, 33, 2, 1, P.wood2);
  img.rect(37, 29, 2, 6, P.cream).rect(37, 34, 2, 1, P.creamS).set(37, 28, P.fire2).set(38, 27, P.fire3).set(38, 28, P.fire4);
  const rib = (x0, y0, x1, y1) => img.line(x0, y0, x1, y1, P.wood3);
  const wing = (side) => {
    const s = side, bx = 22 + s * 2, lift = stage === 4 ? -4 : 0, y = 25 + lift;
    // membrane first, then the ribs over it
    for (let i = 0; i <= 15; i++) {
      const top = y - 1 - Math.round(i * 0.55), bot = y + 5 - Math.round(Math.abs(Math.sin(i / 2.4)) * 2) - Math.round(i * 0.2);
      for (let yy = top; yy <= bot; yy++) img.set(bx + s * i, yy, (i + yy) % 5 === 0 ? P.parch2 : P.parch3);
    }
    rib(bx, y, bx + s * 15, y - 9); rib(bx, y + 1, bx + s * 15, y - 2); rib(bx, y + 2, bx + s * 12, y + 3); rib(bx + s * 15, y - 9, bx + s * 15, y - 2);
  };
  const lift = stage === 4 ? -4 : 0;
  if (stage === 0) {
    // only timber and a ball of cord, so far
    img.line(16, 33, 30, 31, P.wood4).line(18, 34, 32, 33, P.wood3).line(20, 32, 28, 34, P.wood5).ellipse(33, 33, 1.6, 1.6, P.cream);
  }
  if (stage >= 1) {
    img.rect(20, 23 + lift, 5, 8, P.wood4).rect(20, 23 + lift, 1, 8, P.wood5).rect(24, 23 + lift, 1, 8, P.wood2);
    img.rect(19, 31 + lift, 7, 2, P.wood3).rect(21, 21 + lift, 3, 2, P.wood5);
    if (stage < 4) img.rect(21, 33, 3, 2, P.wood2);                       // its stand
  }
  if (stage >= 2) wing(-1);
  if (stage >= 3) { wing(1); img.line(22, 31 + lift, 22, 34 + lift, P.wood3).rect(20, 34 + lift, 5, 1, P.parch3); }
  if (stage === 2) img.line(26, 25, 34, 20, P.wood3).line(26, 26, 34, 24, P.wood3);   // bare ribs of the second wing
  if (stage >= 4) {
    img.line(22, 0, 22, 16, P.grey2);                                     // it hangs, and it would fly
    img.set(8, 14, P.gold5).set(36, 13, P.gold5).set(22, 15, P.gold4);
  }
  return img;
}

// ---- artigiano: a writing desk, and a page that fills --------------------

function desk(stage) {
  const img = new Img(SW, SH), D = 6;
  shadow(img, 22, 16);
  img.rect(12, 37, 21, 13, P.wood3).rect(12, 37, 1, 13, P.wood4).rect(32, 37, 1, 13, P.wood1).rect(10, 48, 25, 2, P.wood2);
  img.rect(15, 39, 15, 8, P.wood2).rect(16, 40, 13, 6, P.wood3).set(22, 43, P.gold3);
  // the slope the page lies on
  for (let i = 0; i < 14; i++) img.rect(8 - (i > 10 ? 1 : 0) + Math.round((13 - i) * 0.15), 17 + D + i, 29 + (i > 10 ? 2 : 0) - Math.round((13 - i) * 0.3), 1, i > 11 ? P.wood2 : P.wood4);
  img.rect(8, 29 + D, 29, 2, P.wood5);
  if (stage < 4) {
    const x = 13, y = 18 + D, W = 19, H = 10;
    img.rect(x, y, W, H, P.parch4).rect(x, y + H - 1, W, 1, P.parch2).rect(x + 9, y, 1, H, P.parch3);
    const lines = [0, 2, 5, 8][stage];
    if (stage >= 1) img.rect(x + 1, y + 1, 2, 2, P.verm3).set(x + 2, y + 1, P.gold4);
    for (let i = 0; i < lines; i++) {
      const col = i < 4 ? 0 : 1, row = i % 4;
      img.rect(x + 1 + col * 10 + (i === 0 ? 3 : 0), y + 1 + row * 2 + (i === 0 ? 1 : 0), 7 - (i === 0 ? 3 : 0) - (row === 3 ? 2 : 0), 1, P.wood2);
    }
  } else {
    // bound and clasped
    img.rect(13, 19 + D, 19, 9, P.wine2).rect(13, 19 + D, 19, 1, P.wine3).rect(13, 27 + D, 19, 1, P.wine1).rect(13, 19 + D, 2, 9, P.wine1);
    img.rect(30, 22 + D, 3, 3, P.gold3).set(31, 23 + D, P.gold5).rect(20, 21 + D, 5, 5, P.gold2).rect(21, 22 + D, 3, 3, P.gold4).rect(17, 28 + D, 1, 4, P.verm3);
  }
  // an inkwell, a candle
  img.rect(9, 13 + D, 4, 4, P.iron2).rect(9, 13 + D, 4, 1, P.iron3).line(11, 12 + D, 14, 6 + D, P.white).set(14, 6 + D, P.grey3);
  img.rect(34, 11 + D, 2, 6, P.cream).set(34, 10 + D, P.fire2).set(35, 9 + D, P.fire3).set(35, 10 + D, P.fire4).rect(33, 16 + D, 4, 1, P.gold2);
  return img;
}

export const RISE = 5, SH2 = SH + RISE;
const raised = (fn, hangs) => (stage) => {
  const out = new Img(SW, SH2).blit(fn(stage), 0, RISE);
  if (hangs && stage === 4) out.line(22, 0, 22, RISE, P.grey2);
  return out;
};
export const STATIONS = { pittore: raised(easel), scultore: raised(marble), ingegnere: raised(board), inventore: raised(bench, true), artigiano: raised(desk) };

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

export { mix };
