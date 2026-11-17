// The room itself: a dim Florentine workshop, drawn as tiles that repeat
// along the wall. The door is where everyone comes in; the hearth closes
// the far end.
import { Img, mix, rng } from "./px.mjs";
import { P } from "./palette.mjs";

export const TW = 120, TH = 72;   // one wall tile
export const WALL_TOP = 6, FLOOR_TOP = 52;
export const HEARTH_W = 76;

const A = (c, a) => { const h = c.replace("#", ""); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), Math.round(a * 255)]; };

/** Plaster, beam, skirting and tiled floor: what every tile starts from. */
function room(seed, w = TW) {
  const img = new Img(w, TH), r = rng(seed);
  img.rect(0, WALL_TOP, w, FLOOR_TOP - WALL_TOP, P.wall3);
  // mottled plaster
  for (let i = 0; i < w * 0.9; i++) {
    const x = Math.floor(r() * w), y = WALL_TOP + Math.floor(r() * 44), c = r() < 0.5 ? P.wall2 : P.wall4;
    img.rect(x, y, 1 + Math.floor(r() * 5), 1 + Math.floor(r() * 2), A(c, 0.5));
  }
  // where the plaster has fallen, brick shows
  for (let k = 0; k < 2; k++) {
    const bx = 8 + Math.floor(r() * (w - 30)), by = 12 + Math.floor(r() * 26);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
      if (r() < 0.25) continue;
      img.rect(bx + i * 6 + (j % 2) * 3, by + j * 3, 5, 2, r() < 0.5 ? P.terra2 : P.terra1);
    }
  }
  for (let k = 0; k < 2; k++) {       // cracks
    let x = Math.floor(r() * w), y = 8 + Math.floor(r() * 10);
    for (let i = 0; i < 9; i++) { img.set(x, y, P.wall1); y += 1; x += r() < 0.4 ? (r() < 0.5 ? 1 : -1) : 0; }
  }
  for (let y = 0; y < 7; y++) img.rect(0, WALL_TOP + y, w, 1, A(P.ink, 0.42 - y * 0.06));   // shadow under the beam
  for (let y = 0; y < 6; y++) img.rect(0, FLOOR_TOP - 8 + y, w, 1, A(P.ink, y * 0.035));
  // the beam
  img.rect(0, 0, w, WALL_TOP, P.wood2).rect(0, 0, w, 1, P.wood1).rect(0, 4, w, 1, P.wood3).rect(0, 5, w, 1, P.wood1);
  for (let i = 0; i < w / 5; i++) img.rect(Math.floor(r() * w), 1 + Math.floor(r() * 3), 3 + Math.floor(r() * 8), 1, P.wood1);
  for (let x = 15; x < w; x += 30) img.rect(x, 1, 5, 4, P.wood3).rect(x, 1, 5, 1, P.wood4).rect(x, 4, 5, 1, P.wood1).rect(x + 4, 1, 1, 4, P.wood1);
  // skirting stones
  img.rect(0, FLOOR_TOP - 2, w, 2, P.stone2).rect(0, FLOOR_TOP - 2, w, 1, P.stone3);
  for (let x = 7; x < w; x += 15) img.rect(x, FLOOR_TOP - 2, 1, 2, P.stone1);
  // the floor: terracotta, laid like brick, darker where it is far
  const heights = [4, 5, 5, 6];
  let y = FLOOR_TOP;
  heights.forEach((h, row) => {
    for (let col = -1; col <= w / 15; col++) {
      const x = col * 15 + (row % 2) * 7, k = ((col % 8) + 8) % 8, t = ((k * 7 + row * 13 + seed) % 5) / 5;
      const base = mix(mix(P.terra2, P.terra3, t), P.ink, 0.22 - row * 0.06);
      img.rect(x, y, 15, h, base).rect(x, y, 15, 1, mix(base, P.terra4, 0.25)).rect(x, y + h - 1, 15, 1, mix(base, P.ink, 0.35)).rect(x + 14, y, 1, h, mix(base, P.ink, 0.35));
      if ((k + row) % 3 === 0) img.set(x + 4 + k, y + 2, mix(base, P.ink, 0.25));
    }
    y += h;
  });
  return img;
}

const shelf = (img, x, y, w) => {
  img.rect(x, y, w, 2, P.wood4).rect(x, y, w, 1, P.wood5).rect(x, y + 2, w, 1, A(P.ink, 0.4));
  img.line(x + 1, y + 2, x + 1, y + 4, P.wood3).line(x + w - 2, y + 2, x + w - 2, y + 4, P.wood3);
};
const jar = (img, x, y, c, h = 5) => img.rect(x, y - h, 4, h, P.terra3).rect(x, y - h, 1, h, P.terra4).rect(x + 3, y - h, 1, h, P.terra1).rect(x, y - h, 4, 1, c);
const bottle = (img, x, y, c) => img.rect(x, y - 4, 3, 4, c).rect(x + 1, y - 6, 1, 2, c).set(x, y - 4, mix(c, P.white, 0.5));
const books = (img, x, y, list) => list.forEach((c, i) => { const h = 5 + ((i * 3) % 3); img.rect(x + i * 2, y - h, 2, h, c).set(x + i * 2, y - h + 1, P.gold3); });
const candle = (img, x, y) => {
  img.ellipse(x, y - 6, 7, 6, A(P.fire3, 0.06)).ellipse(x, y - 6, 4, 4, A(P.fire3, 0.1));
  img.rect(x, y - 4, 2, 4, P.cream).set(x, y - 5, P.fire2).set(x + 1, y - 6, P.fire3).set(x + 1, y - 5, P.fire4);
};

/** The way in: an arch onto the street, the dome beyond it. */
function door() {
  const img = room(11);
  const cx = 24, top = 10, half = 15;
  const inside = (x, y) => y >= top + half ? Math.abs(x - cx) <= half : (x - cx) ** 2 + (y - (top + half)) ** 2 <= half * half;
  for (let y = top - 3; y < FLOOR_TOP; y++) for (let x = cx - half - 3; x <= cx + half + 3; x++) {
    const d = y >= top + half ? Math.abs(x - cx) : Math.hypot(x - cx, y - (top + half));
    if (d > half + 3 || (y >= top + half && Math.abs(x - cx) > half + 3)) continue;
    if (!inside(x, y)) { img.set(x, y, (x + y * 2) % 7 === 0 ? P.stone2 : d > half + 2 ? P.stone3 : P.stone4); continue; }
    // the street outside, in full daylight
    const sky = mix(P.sky1, P.sky3, Math.min(1, (y - top) / 26));
    img.set(x, y, y < 40 ? sky : y < 46 ? P.parch3 : P.parch2);
  }
  // Brunelleschi's dome over the roofs
  for (let i = 0; i < 9; i++) { const w = Math.round(Math.sqrt(81 - (8 - i) ** 2) * 1.05); img.rect(27 - w, 25 + i, w * 2, 1, i % 3 === 0 ? P.terra4 : P.terra3); }
  for (const x of [21, 27, 33]) img.line(x, 34, 27 + (x - 27) * 0.2, 25, P.cream);
  img.rect(26, 21, 3, 4, P.cream).rect(27, 19, 1, 2, P.gold3).rect(18, 34, 19, 2, P.cream).rect(18, 36, 19, 4, P.parch2);
  img.rect(11, 33, 7, 7, P.parch3).rect(10, 32, 9, 1, P.terra3).rect(13, 35, 2, 3, P.wall3).rect(34, 36, 5, 4, P.parch3).rect(33, 35, 6, 1, P.terra3);
  for (let x = 10; x < 39; x += 4) img.set(x, 43 + (x % 3), P.parch1);
  img.rect(cx - half - 3, FLOOR_TOP - 2, (half + 3) * 2 + 1, 2, P.stone4).rect(cx - half - 3, FLOOR_TOP - 1, (half + 3) * 2 + 1, 1, P.stone2);
  // the door, swung in against the wall
  const dx = cx + half + 4;
  img.rect(dx, 14, 11, 36, P.wood3).rect(dx, 14, 11, 1, P.wood4).rect(dx, 14, 1, 36, P.wood4).rect(dx + 10, 14, 1, 36, P.wood1);
  for (const x of [3, 6, 9]) img.rect(dx + x, 15, 1, 35, P.wood2);
  for (const y of [19, 44]) { img.rect(dx, y, 11, 2, P.iron2); img.rect(dx, y, 11, 1, P.iron3); for (const x of [2, 5, 8]) img.set(dx + x, y, P.iron4); }
  img.ellipse(dx + 7, 32, 1.6, 1.6, P.iron3, false);
  // daylight spilling over the floor
  for (let y = FLOOR_TOP; y < TH; y++) { const k = y - FLOOR_TOP; img.rect(cx - half + k, y, half * 2 + k * 2, 1, A(P.parch4, 0.2 - k * 0.006)); }
  return img;
}

/** A window on the hills; shelves of pigment; a study pinned to the wall. */
function windowed() {
  const img = room(23);
  const x0 = 46, y0 = 12, w = 30, h = 28;
  img.rect(x0 - 3, y0 - 3, w + 6, h + 5, P.stone3).rect(x0 - 3, y0 - 3, w + 6, 1, P.stone4).rect(x0 - 3, y0 - 3, 1, h + 5, P.stone4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const half = w / 2, lx = x % half, arch = y < 7 ? Math.hypot(lx - half / 2 + 0.5, y - 7) <= 7.5 : true;
    if (!arch) { img.set(x0 + x, y0 + y, P.stone3); continue; }
    let c = mix(P.sky1, P.sky3, Math.min(1, y / 16));
    const hill = 17 + Math.round(Math.sin((x + 3) / 5) * 2), near = 21 + Math.round(Math.sin(x / 3.5 + 2) * 1.5);
    if (y >= hill) c = P.hill2;
    if (y >= near) c = P.hill1;
    if (y >= 25) c = mix(P.hill1, P.ink, 0.25);
    img.set(x0 + x, y0 + y, c);
  }
  for (const [x, y, hh] of [[5, 13, 7], [9, 15, 5], [22, 12, 8], [26, 16, 4]]) { img.rect(x0 + x, y0 + y, 2, hh, P.cyp); img.set(x0 + x, y0 + y - 1, P.cyp); }
  img.rect(x0 + 14, y0 + 17, 5, 3, P.parch3).rect(x0 + 13, y0 + 16, 7, 1, P.terra3);
  img.set(x0 + 4, y0 + 4, P.white).rect(x0 + 18, y0 + 6, 4, 1, P.white).rect(x0 + 19, y0 + 5, 2, 1, P.white);
  img.rect(x0 + w / 2 - 1, y0, 2, h, P.stone4).rect(x0 + w / 2 - 2, y0 + h - 3, 4, 3, P.stone4).rect(x0 + w / 2 - 2, y0 + 6, 4, 2, P.stone4);
  img.rect(x0 - 5, y0 + h + 1, w + 10, 2, P.stone4).rect(x0 - 5, y0 + h + 3, w + 10, 1, P.stone2);
  // a shaft of light, falling across the room
  for (let y = y0 + h; y < TH; y++) { const k = y - (y0 + h); img.rect(x0 + 6 + k * 0.9, y, 26 + k * 0.4, 1, A(P.parch4, 0.085)); }
  shelf(img, 6, 24, 30);
  jar(img, 8, 24, P.ultra3); jar(img, 13, 24, P.verm3, 6); jar(img, 18, 24, P.gold3); bottle(img, 24, 24, P.verd3); jar(img, 29, 24, P.verd2, 4);
  shelf(img, 6, 38, 30);
  books(img, 8, 38, [P.wine2, P.verd2, P.ultra2, P.wine3, P.wood3]);
  img.rect(21, 34, 9, 2, P.parch3).rect(22, 36, 9, 2, P.parch4).set(21, 34, P.parch1).set(30, 36, P.parch1);
  img.ellipse(32, 36, 2, 1.6, P.stone4).line(32, 31, 34, 35, P.wood4);
  // the measure of a man, pinned up
  const vx = 90, vy = 14;
  img.rect(vx, vy, 19, 21, P.parch3).rect(vx, vy, 19, 1, P.parch4).rect(vx, vy + 20, 19, 1, P.parch1).set(vx + 9, vy, P.iron4);
  img.ellipse(vx + 9, vy + 10, 8, 8, P.parch1, false).rect(vx + 2, vy + 3, 15, 1, P.parch1).rect(vx + 2, vy + 17, 15, 1, P.parch1).rect(vx + 2, vy + 3, 1, 15, P.parch1).rect(vx + 16, vy + 3, 1, 15, P.parch1);
  img.rect(vx + 9, vy + 5, 1, 7, P.wood2).ellipse(vx + 9, vy + 4, 1, 1, P.wood2).line(vx + 3, vy + 7, vx + 15, vy + 7, P.wood2).line(vx + 4, vy + 5, vx + 14, vy + 5, P.wood3);
  img.line(vx + 9, vy + 12, vx + 6, vy + 17, P.wood2).line(vx + 9, vy + 12, vx + 12, vy + 17, P.wood2).line(vx + 9, vy + 12, vx + 4, vy + 15, P.wood3).line(vx + 9, vy + 12, vx + 14, vy + 15, P.wood3);
  return img;
}

/** A case of books and curiosities; tools on their pegs; stores on the floor. */
function shelves() {
  const img = room(37);
  const x = 10, y = 12, w = 38, h = 38;
  img.rect(x, y, w, h, P.wood1).rect(x, y, w, 2, P.wood4).rect(x, y, 2, h, P.wood4).rect(x + w - 2, y, 2, h, P.wood2).rect(x - 1, y - 1, w + 2, 1, P.wood5);
  for (const sy of [22, 32, 42]) img.rect(x, y + sy - 12 + 1, w, 2, P.wood3).rect(x + 2, y + sy - 12 + 1, w - 4, 1, P.wood4);
  books(img, x + 3, y + 11, [P.wine2, P.wine3, P.verd2, P.gold2, P.ultra2, P.wood3, P.verm2, P.ultra3]);
  img.ellipse(x + 27, y + 7, 3, 3, P.gold2, false).ellipse(x + 27, y + 7, 3, 1.2, P.gold4, false).line(x + 27, y + 3, x + 27, y + 11, P.gold3).set(x + 27, y + 7, P.gold5);
  img.rect(x + 3, y + 18, 9, 2, P.parch3).rect(x + 4, y + 16, 9, 2, P.parch4).rect(x + 3, y + 14, 8, 2, P.parch2).set(x + 3, y + 18, P.parch1).set(x + 12, y + 16, P.parch1);
  img.ellipse(x + 20, y + 17, 3, 3, P.marble3).rect(x + 18, y + 19, 5, 2, P.marble2).set(x + 19, y + 17, P.ink).set(x + 21, y + 17, P.ink).set(x + 20, y + 19, P.ink);
  jar(img, x + 27, y + 21, P.verd3, 6); bottle(img, x + 32, y + 21, P.wine3);
  books(img, x + 3, y + 31, [P.ultra2, P.verd2, P.wine2, P.wood4]);
  jar(img, x + 14, y + 31, P.gold3); jar(img, x + 19, y + 31, P.verm3, 6); img.ellipse(x + 30, y + 28, 3.4, 3, P.terra3).rect(x + 28, y + 24, 5, 2, P.terra2);
  img.rect(x + 3, y + 33, w - 6, 5, P.wood2).rect(x + 18, y + 33, 1, 5, P.wood1).set(x + 15, y + 35, P.gold3).set(x + 21, y + 35, P.gold3);
  // pegs: a saw, a hammer, tongs, a square, a coil of rope
  img.rect(58, 14, 54, 2, P.wood3).rect(58, 14, 54, 1, P.wood4);
  img.rect(62, 16, 2, 4, P.wood4).line(62, 20, 70, 30, P.iron4).line(63, 20, 71, 30, P.iron3).line(64, 20, 71, 29, P.iron4);
  for (let i = 0; i < 5; i++) img.set(64 + i * 1.6, 22 + i * 2, P.iron2);
  img.rect(77, 16, 2, 10, P.wood4).rect(74, 26, 8, 3, P.iron3).rect(74, 26, 8, 1, P.iron4);
  img.line(87, 16, 85, 30, P.iron3).line(89, 16, 91, 30, P.iron3).line(85, 30, 88, 33, P.iron2).line(91, 30, 88, 33, P.iron2);
  img.rect(96, 16, 2, 13, P.wood5).rect(96, 27, 9, 2, P.wood5).set(96, 16, P.gold3);
  img.ellipse(108, 22, 3.6, 5, P.parch2, false).ellipse(108, 22, 2.4, 3.8, P.parch1, false);
  // a barrel, a sack, an amphora
  img.rect(64, 37, 13, 16, P.wood3).rect(64, 37, 13, 1, P.wood5).rect(64, 37, 2, 16, P.wood4).rect(75, 37, 2, 16, P.wood1);
  for (const yy of [40, 49]) img.rect(64, yy, 13, 1, P.iron3);
  img.ellipse(86, 48, 6, 5, P.parch2).ellipse(84, 47, 3, 3, P.parch3).rect(84, 41, 4, 2, P.parch1).set(86, 40, P.wood3);
  img.ellipse(102, 45, 4.4, 6, P.terra3).ellipse(100, 44, 1.6, 4, P.terra4).rect(100, 36, 5, 3, P.terra3).rect(99, 35, 7, 1, P.terra4).rect(101, 51, 3, 2, P.terra2);
  img.line(98, 38, 97, 42, P.terra2).line(106, 38, 107, 42, P.terra2);
  return img;
}

/** A painting in its frame, a candle on the wall, a niche of old stones. */
function niche() {
  const img = room(53);
  const fx = 16, fy = 13;
  img.rect(fx, fy, 30, 22, P.gold3).rect(fx, fy, 30, 1, P.gold5).rect(fx, fy, 1, 22, P.gold4).rect(fx, fy + 21, 30, 1, P.gold1).rect(fx + 29, fy, 1, 22, P.gold1);
  img.rect(fx + 2, fy + 2, 26, 18, P.gold1);
  for (let y = 0; y < 16; y++) img.rect(fx + 3, fy + 3 + y, 24, 1, y < 8 ? mix(P.verm4, P.gold4, y / 8) : y < 11 ? P.hill1 : mix(P.hill1, P.ink, 0.3));
  img.ellipse(fx + 19, fy + 9, 2.6, 2.6, P.gold5).line(fx + 3, fy + 11, fx + 12, fy + 9, P.cyp).rect(fx + 7, fy + 6, 2, 6, P.cyp).rect(fx + 11, fy + 8, 2, 4, P.cyp);
  img.rect(fx + 14, fy + 12, 6, 2, P.sky1).rect(fx + 21, fy + 14, 5, 1, P.sky1);
  for (const [a, b] of [[0, 0], [28, 0], [0, 20], [28, 20]]) img.rect(fx + a, fy + b, 2, 2, P.gold5);
  img.rect(57, 28, 6, 2, P.iron3).rect(59, 30, 2, 3, P.iron2);
  candle(img, 59, 28);
  for (const [x, c] of [[66, P.verd2], [69, P.hill1], [72, P.verd1]]) { img.line(x, 6, x, 9, P.parch1); img.rect(x - 1, 9, 3, 6, c).set(x, 15, c); }
  // the niche: brick arch, a broken torso, a capital
  const cx = 95, half = 14, top = 14;
  for (let y = top - 2; y < FLOOR_TOP - 2; y++) for (let x = cx - half - 2; x <= cx + half + 2; x++) {
    const d = y >= top + half ? Math.abs(x - cx) : Math.hypot(x - cx, y - (top + half));
    if (d > half + 2) continue;
    if (d > half) img.set(x, y, (x + y) % 3 === 0 ? P.terra1 : P.terra2);
    else img.set(x, y, mix(P.wall1, P.ink, 0.35 + (x - cx) / 90));
  }
  img.rect(cx - 5, 28, 10, 13, P.marble2).rect(cx - 5, 28, 3, 13, P.marble3).rect(cx + 3, 28, 2, 13, P.marble1).rect(cx - 7, 27, 4, 4, P.marble2).rect(cx + 3, 27, 4, 3, P.marble1);
  img.rect(cx - 2, 24, 4, 4, P.marble2).line(cx - 2, 33, cx + 2, 36, P.marble1).line(cx, 30, cx, 32, P.marble1);
  img.rect(cx - 8, 41, 16, 3, P.marble2).rect(cx - 6, 44, 12, 6, P.marble1).rect(cx - 8, 41, 16, 1, P.marble3);
  return img;
}

/** The hearth at the far end. `lit` gives the second shape of the flames. */
function hearth(lit) {
  const w = HEARTH_W, img = room(71, w);
  // hood and mantle
  for (let y = WALL_TOP; y < 24; y++) { const k = (y - WALL_TOP) * 0.55; img.rect(18 - k, y, 40 + k * 2, 1, (y % 6 === 0) ? P.stone2 : P.stone3); img.set(18 - k, y, P.stone4); img.set(57 + k, y, P.stone1); }
  img.rect(4, 24, 68, 4, P.stone4).rect(4, 24, 68, 1, P.marble2).rect(4, 27, 68, 1, P.stone2);
  img.rect(7, 28, 9, 24, P.stone3).rect(60, 28, 9, 24, P.stone3).rect(7, 28, 2, 24, P.stone4).rect(67, 28, 2, 24, P.stone1);
  for (const y of [34, 41, 47]) img.rect(7, y, 9, 1, P.stone2).rect(60, y, 9, 1, P.stone2);
  img.rect(16, 28, 44, 24, P.ink).rect(16, 28, 44, 3, mix(P.ink, P.wall1, 0.5));
  // on the mantle
  jar(img, 10, 24, P.gold3); bottle(img, 17, 24, P.verd3); candle(img, 62, 24); img.rect(40, 20, 9, 4, P.wine2).rect(40, 21, 9, 1, P.parch3);
  // glow, logs, fire
  img.ellipse(38, 46, 20, 9, A(P.fire2, lit ? 0.3 : 0.2)).ellipse(38, 47, 13, 6, A(P.fire3, lit ? 0.3 : 0.18));
  img.line(26, 49, 48, 47, P.wood2, 2).line(29, 47, 50, 50, P.wood3, 2).rect(24, 50, 28, 2, P.wood1);
  const flames = lit
    ? [[30, 7], [33, 11], [36, 15], [39, 12], [42, 16], [45, 9], [48, 6]]
    : [[30, 5], [33, 9], [36, 12], [39, 15], [42, 11], [45, 12], [48, 4]];
  for (const [x, h] of flames) {
    img.rect(x, 49 - h, 3, h, P.fire2).rect(x + 1, 49 - h - 1, 1, 1, P.fire1);
    img.rect(x, 49 - Math.round(h * 0.62), 3, Math.round(h * 0.62), P.fire3).rect(x + 1, 49 - Math.round(h * 0.3), 1, Math.round(h * 0.3), P.fire4);
  }
  for (const [x, y] of lit ? [[34, 30], [44, 33], [39, 27]] : [[36, 32], [42, 29], [31, 34]]) img.set(x, y, P.fire3);
  // a pot on its chain
  img.line(38, 28, 38, 33, P.iron3).rect(32, 33, 13, 2, P.iron2).rect(33, 35, 11, 6, P.iron1).rect(33, 35, 2, 6, P.iron2).rect(34, 41, 9, 1, P.iron1);
  // firewood, and the light the fire throws on the floor
  for (let i = 0; i < 4; i++) img.rect(2 + (i % 2), 44 + i * 2, 6, 2, i % 2 ? P.wood3 : P.wood4).set(2 + (i % 2), 44 + i * 2, P.wood5);
  for (let y = FLOOR_TOP; y < TH; y++) { const k = y - FLOOR_TOP; img.rect(14 - k, y, 48 + k * 2, 1, A(P.fire2, (lit ? 0.17 : 0.11) - k * 0.004)); }
  return img;
}

export const TILES = { door, windowed, shelves, niche };
export const hearthFrames = () => [hearth(false), hearth(true)];
