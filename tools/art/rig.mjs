// The cast, drawn from a small jointed rig: legs, torso, head, two arms and
// whatever the hands hold. A pose is a handful of angles; a frame is one pose.
// Everyone is drawn facing right; a pose with `flip` is mirrored afterwards.
import { Img, mix } from "./px.mjs";
import { P } from "./palette.mjs";

export const FW = 48, FH = 44;   // master frame; the body's centre is the frame's centre
export const GW = 40, GH = 30;   // garzone (apprentice) frame: wide, for a lunge with a foil

const SHADOW = [10, 6, 4, 95];
const rad = (d) => (d * Math.PI) / 180;
/** A point `len` away from (x, y): 0 = straight down, 90 = forward, 180 = up, -90 = back. */
const reach = (x, y, len, deg) => [x + len * Math.sin(rad(deg)), y + len * Math.cos(rad(deg))];
const ray = (img, x, y, deg, len, c, t = 1) => {
  const [ex, ey] = reach(x, y, len, deg);
  img.line(x, y, ex, ey, c, t);
  return [Math.round(ex), Math.round(ey)];
};

// ---- what the hands hold -------------------------------------------------

const TOOLS = {
  brush(img, x, y, deg, o) {
    ray(img, x, y, deg + 180, 2, P.wood4);
    const [mx, my] = ray(img, x, y, deg, 4, P.wood5);
    const [fx, fy] = ray(img, mx, my, deg, 1, P.gold3);
    ray(img, fx, fy, deg, 2, o.color ?? P.verm3);
  },
  mallet(img, x, y, deg, o) {
    const [ex, ey] = ray(img, x, y, deg, 6, P.wood4);
    const head = o.iron ? [P.iron3, P.iron4, P.iron2] : [P.wood3, P.wood5, P.wood2];
    const [ax, ay] = reach(ex, ey, 2.4, deg - 90), [bx, by] = reach(ex, ey, 2.4, deg + 90);
    img.line(ax - 1, ay - 1, bx - 1, by - 1, head[0], 3);
    img.line(ax - 1, ay - 1, bx - 1, by - 1, head[1], 1);
    img.set(Math.round(bx) + 1, Math.round(by) + 1, head[2]);
  },
  chisel(img, x, y, deg) {
    ray(img, x, y, deg + 180, 1, P.wood4);
    const [mx, my] = ray(img, x, y, deg, 2, P.wood5);
    ray(img, mx, my, deg, 4, P.iron4);
  },
  compass(img, x, y, deg, o) {
    const open = o.open ?? 17;
    ray(img, x, y, deg - open, 8, P.iron4);
    ray(img, x, y, deg + open, 8, P.iron3);
    img.set(x, y, P.gold4);
  },
  quill(img, x, y, deg) {
    ray(img, x, y, deg, 2, P.eye);
    const [mx, my] = ray(img, x, y, deg + 180, 3, P.white);
    const [ex, ey] = ray(img, mx, my, deg + 160, 4, P.white);
    ray(img, mx + 1, my, deg + 160, 3, P.grey4);
    img.set(ex, ey, P.grey3);
  },
  square(img, x, y, deg) {
    ray(img, x, y, deg, 8, P.wood5);
    ray(img, x, y, deg + 90, 5, P.wood4);
    img.set(x, y, P.gold3);
  },
  magnifier(img, x, y, deg) {
    const [ex, ey] = ray(img, x, y, deg, 4, P.wood4);
    const [cx, cy] = reach(ex, ey, 2.6, deg);
    img.ellipse(Math.round(cx), Math.round(cy), 2.6, 2.6, [222, 240, 247, 150]);
    img.ellipse(Math.round(cx), Math.round(cy), 2.6, 2.6, P.gold3, false);
  },
  hourglass(img, x, y, _deg, o) {
    const s = o.sand ?? 0, bx = x - 2, by = y - 8;
    img.rect(bx, by, 5, 1, P.gold3).rect(bx, by + 8, 5, 1, P.gold3);
    const glass = [5, 5, 3, 1, 3, 5, 5];
    glass.forEach((w, i) => img.rect(bx + (5 - w) / 2, by + 1 + i, w, 1, [222, 240, 247, 170]));
    // sand: runs from the top bulb to the bottom one as s goes 0 -> 3
    const top = [[1, 3], [2, 3]].slice(0, Math.max(0, 2 - s)), bottom = [[6, 3], [5, 3], [5, 1]].slice(0, s + 1);
    for (const [row, w] of top) img.rect(bx + (5 - w) / 2, by + row + (s > 0 ? 1 : 0), w, 1, P.gold4);
    for (const [row, w] of bottom) img.rect(bx + (5 - w) / 2, by + 1 + row, w, 1, P.gold4);
    if (s < 3) img.set(bx + 2, by + 4, P.gold4);
  },
  lantern(img, x, y) {
    img.rect(x, y + 1, 1, 2, P.iron3);
    img.rect(x - 2, y + 3, 5, 1, P.iron2).rect(x - 2, y + 8, 5, 1, P.iron2);
    img.rect(x - 2, y + 4, 5, 4, P.fire3).rect(x - 1, y + 5, 3, 2, P.fire4);
    img.rect(x - 2, y + 4, 1, 4, P.iron3).rect(x + 2, y + 4, 1, 4, P.iron3);
  },
  astrolabe(img, x, y, deg) {
    const [cx, cy] = reach(x, y, 4, deg);
    const X = Math.round(cx), Y = Math.round(cy);
    img.ellipse(X, Y, 3.4, 3.4, P.gold2).ellipse(X, Y, 3.4, 3.4, P.gold4, false);
    img.line(X - 2, Y + 2, X + 2, Y - 2, P.gold5).set(X, Y, P.verm3);
    img.set(x, y, P.gold3);
  },
  sword(img, x, y, deg) {
    ray(img, x, y, deg + 180, 2, P.wood3);
    const [gx, gy] = reach(x, y, 1.5, deg);
    const [ax, ay] = reach(gx, gy, 2, deg - 90), [bx, by] = reach(gx, gy, 2, deg + 90);
    ray(img, x, y, deg, 11, P.iron4);
    img.line(ax, ay, bx, by, P.gold3);
  },
  bucket(img, x, y, _deg, o) {
    img.set(x - 2, y + 2, P.iron3).set(x + 3, y + 2, P.iron3).set(x - 1, y + 1, P.iron3).set(x + 2, y + 1, P.iron3);
    img.rect(x - 2, y + 3, 6, 5, P.wood4).rect(x - 2, y + 3, 6, 1, o.color ?? P.ultra3);
    img.rect(x - 2, y + 5, 6, 1, P.iron3).rect(x - 2, y + 4, 1, 4, P.wood3);
  },
  palette(img, x, y) {
    img.ellipse(x + 1, y + 1, 4, 2.6, P.wood5).ellipse(x + 1, y + 1, 4, 2.6, P.wood3, false);
    img.set(x - 1, y, P.verm3).set(x + 1, y, P.ultra3).set(x + 3, y + 1, P.gold4).set(x, y + 2, P.white).set(x + 2, y + 2, P.verd3);
  },
  canvas(img, x, y) {
    img.rect(x - 2, y - 9, 10, 12, P.wood4).rect(x - 1, y - 8, 8, 10, P.parch4);
    img.rect(x, y - 6, 5, 3, P.sky2).rect(x, y - 3, 6, 3, P.hill2).rect(x + 2, y - 5, 2, 4, P.verm3);
  },
  crate(img, x, y) {
    img.rect(x - 3, y - 4, 9, 7, P.wood4).rect(x - 3, y - 4, 9, 1, P.wood5).rect(x - 3, y + 2, 9, 1, P.wood2);
    img.rect(x - 3, y - 4, 1, 7, P.wood3).rect(x + 5, y - 4, 1, 7, P.wood3).line(x - 2, y - 3, x + 4, y + 1, P.wood3);
  },
  scroll(img, x, y, _deg, o) {
    const s = o.shift ?? 0;
    img.rect(x - 1, y - 6, 7, 10, P.parch3).rect(x - 2, y - 7, 9, 2, P.parch4).rect(x - 2, y + 3, 9, 2, P.parch2);
    img.set(x - 2, y - 7, P.parch1).set(x + 6, y - 7, P.parch1).set(x - 2, y + 4, P.parch1).set(x + 6, y + 4, P.parch1);
    for (let i = 0; i < 3; i++) img.rect(x, y - 4 + i * 2 + (s % 2), 4 + ((i + s) % 2), 1, P.parch1);
  },
  book(img, x, y) {
    img.rect(x - 2, y - 3, 8, 6, P.wine2).rect(x - 1, y - 2, 6, 4, P.parch4).rect(x + 2, y - 3, 1, 6, P.wine1);
    img.rect(x, y - 1, 1, 1, P.parch1).rect(x + 4, y, 1, 1, P.parch1);
  },
  horn(img, x, y, deg) {
    const [ex, ey] = ray(img, x, y, deg, 4, P.gold3, 2);
    ray(img, ex, ey, deg, 2, P.gold4, 3);
  },
};

function hold(img, tool, x, y) {
  if (!tool) return;
  const fn = TOOLS[tool.kind];
  if (!fn) throw new Error(`no tool "${tool.kind}"`);
  fn(img, x + (tool.dx ?? 0), y + (tool.dy ?? 0), tool.deg ?? 90, tool);
}

// ---- the masters ---------------------------------------------------------

export const ROLES = {
  pittore: {
    tunic: [P.ultra2, P.ultra3, P.ultra4], sleeve: [P.creamS, P.cream], hose: [P.verm1, P.verm2], shoe: P.wood1,
    hair: [P.wood2, P.wood3], hairLen: "bob", belt: P.gold3, hat: "beret", sign: { kind: "brush", color: P.verm3 },
  },
  scultore: {
    tunic: [P.creamD, P.creamS, P.cream], sleeve: null, hose: [P.stone1, P.stone2], shoe: P.wood1,
    hair: [P.black, P.wood1], hairLen: "short", belt: P.wood2, hat: "band", apron: true, sign: { kind: "mallet" },
  },
  ingegnere: {
    tunic: [P.verd1, P.verd2, P.verd3], sleeve: [P.verd1, P.verd2], hose: [P.iron1, P.iron2], shoe: P.black,
    hair: [P.grey1, P.grey2], hairLen: "bob", belt: P.wood2, hat: "cap", buttons: true, sign: { kind: "compass" },
  },
  inventore: {
    tunic: [P.wine2, P.wine3, P.wine4], sleeve: [P.wine1, P.wine2], hose: [P.wine1, P.wine2], shoe: P.wood1,
    hair: [P.grey3, P.grey4], hairLen: "long", belt: P.gold2, hat: "soft", beard: true, robe: true, sign: { kind: "quill" },
  },
  artigiano: {
    tunic: [P.wood3, P.wood4, P.wood5], sleeve: [P.creamS, P.cream], hose: [P.wall1, P.wall3], shoe: P.wood1,
    hair: [P.wood1, P.wood2], hairLen: "short", belt: P.verm2, hat: "hood", sign: { kind: "quill" },
  },
};

const HX = 20, HY = 12; // head's top-left corner at rest

function head(img, r, dx, dy, pose) {
  const x = HX + dx, y = HY + dy, [hs, h] = r.hair;
  const face = [
    "..hhhh...",
    ".hhhhhh..",
    "Hhhhssss.",
    "Hhssssss.",
    "Hhsssssss",
    ".Hssssss.",
    "..ssssss.",
    "...ssss..",
  ];
  if (r.hairLen === "short") { face[3] = "HSssssss."; face[4] = ".Ssssssss"; face[5] = "..ssssss."; }
  if (r.hairLen === "bob") { face[5] = "Hhssssss."; face[6] = "Hhssssss."; face[7] = ".H.ssss.."; }
  if (r.hairLen === "long") { face[5] = "Hhssssss."; face[6] = "Hhssssss."; face[7] = "Hh.ssss.."; }
  img.blit(Img.from(face, { h, H: hs, s: P.skin, S: P.skinS }), x, y);
  img.set(x + 4, y + 7, P.skinS).set(x + 5, y + 7, P.skinS).set(x + 3, y + 6, P.skinS);
  img.rect(x + 3, y + 8, 3, 1, P.skinS); // neck
  if (r.hairLen === "long") img.rect(x - 1, y + 4, 2, 7, h).rect(x - 1, y + 6, 1, 6, hs);
  // eye, mouth
  const eye = pose.eye ?? "open";
  if (eye === "open") img.set(x + 6, y + 3, P.eye);
  else if (eye === "up") img.set(x + 6, y + 2, P.eye).set(x + 6, y + 3, P.skin);
  else if (eye === "down") img.set(x + 6, y + 4, P.eye);
  else img.set(x + 6, y + 3, P.skinD).set(x + 5, y + 3, P.skinD);
  const mouth = pose.mouth ?? "flat";
  if (mouth === "open") img.set(x + 6, y + 6, P.eye).set(x + 7, y + 6, P.eye);
  else if (mouth === "smile") img.set(x + 6, y + 6, P.verm2).set(x + 7, y + 5, P.skinS);
  else if (mouth === "frown") img.set(x + 6, y + 6, P.skinD).set(x + 7, y + 6, P.skinD);
  else img.set(x + 6, y + 6, P.skinD);
  if (r.beard) {
    const [bs, b] = r.hair;
    img.rect(x + 3, y + 5, 5, 2, b).rect(x + 3, y + 7, 5, 3, b).rect(x + 4, y + 10, 4, 2, b).rect(x + 5, y + 12, 2, 1, b);
    img.rect(x + 3, y + 7, 1, 3, bs).set(x + 4, y + 10, bs).set(x + 5, y + 12, bs).set(x + 7, y + 5, P.skin);
    if (mouth === "open") img.set(x + 6, y + 6, P.eye);
  }
  if (r.hairLen === "short" && r.apron) img.set(x + 5, y + 6, P.skinD).set(x + 4, y + 7, P.skinD); // stubble
  // hats
  if (r.hat === "beret") {
    img.rect(x + 2, y - 3, 5, 1, P.verm3).rect(x, y - 2, 8, 1, P.verm3).rect(x - 1, y - 1, 10, 1, P.verm3).rect(x - 1, y, 10, 1, P.verm2);
    img.rect(x + 3, y - 3, 3, 1, P.verm4).set(x + 6, y - 2, P.verm4).rect(x - 2, y, 2, 2, P.verm2).set(x - 2, y + 2, P.verm1);
    img.set(x + 1, y - 3, P.gold4).set(x, y - 4, P.gold4).set(x - 1, y - 5, P.gold5);
  } else if (r.hat === "cap") {
    img.rect(x + 1, y - 2, 7, 1, P.iron1).rect(x, y - 1, 9, 2, P.iron1).rect(x - 1, y + 1, 11, 1, P.black);
    img.rect(x + 2, y - 2, 4, 1, P.iron2).set(x + 4, y - 3, P.gold3);
  } else if (r.hat === "soft") {
    img.rect(x + 2, y - 2, 5, 1, P.wine2).rect(x + 1, y - 1, 7, 2, P.wine2).rect(x, y + 1, 4, 1, P.wine1);
    img.rect(x + 3, y - 2, 3, 1, P.wine3).set(x + 8, y, P.wine1);
  } else if (r.hat === "band") {
    img.rect(x + 1, y + 1, 7, 1, P.cream).set(x, y + 2, P.creamS).set(x - 1, y + 3, P.creamS);
  } else if (r.hat === "hood") {
    const [cs, c, cl] = r.capColor ?? [P.verd1, P.verd2, P.verd3];
    img.rect(x + 2, y - 2, 4, 1, c).rect(x, y - 1, 8, 2, c).rect(x, y + 1, 10, 1, cs);
    img.rect(x + 3, y - 2, 2, 1, cl).set(x - 1, y, c).set(x - 2, y + 1, cs).set(x - 3, y + 2, cs).set(x + 7, y - 2, P.verm3).set(x + 8, y - 3, P.verm3);
  }
}

function arm(img, sx, sy, [a1, a2], colors, skin, bare) {
  const [ex, ey] = reach(sx, sy, 5, a1), [hx, hy] = reach(ex, ey, 4.2, a2);
  const [shade, base] = colors;
  if (bare) {
    img.line(sx, sy, ex, ey, skin, 2).line(ex, ey, hx, hy, skin, 2);
    img.rect(Math.round(sx), Math.round(sy), 2, 2, base);
  } else {
    img.line(sx, sy, ex, ey, base, 2).line(ex, ey, hx, hy, base, 2);
    img.set(Math.round(ex), Math.round(ey) + 1, shade);
  }
  const X = Math.round(hx), Y = Math.round(hy);
  img.rect(X, Y, 2, 2, skin);
  return [X, Y];
}

function legs(img, r, pose) {
  const [bs, b] = r.hose, [bdx, fdx] = pose.legs ?? [0, 0], [bl, fl] = pose.lift ?? [0, 0];
  const leg = (hipX, footX, lift, c, cs) => {
    img.line(hipX, 32, footX, 39 - lift, c, 3);
    img.line(hipX, 33, footX, 39 - lift, cs, 1);
    img.rect(footX, 40 - lift, 4, 2, r.shoe).set(footX + 4, 41 - lift, r.shoe);
  };
  if (r.robe) {
    img.rect(21 + bdx * 0.6, 40 - bl, 4, 2, r.shoe).rect(25 + fdx * 0.6, 40 - fl, 4, 2, r.shoe);
    return;
  }
  leg(20, 20 + bdx, bl, bs, mix(bs, P.ink, 0.3));
  leg(24, 24 + fdx, fl, b, bs);
}

function torso(img, r, dx, dy) {
  const [s, c, l] = r.tunic, x = 19 + dx, y = 21 + dy;
  img.rect(x + 1, y, 8, 1, c).rect(x, y + 1, 10, 9, c);
  img.rect(x, y + 1, 2, 9, s).rect(x + 9, y + 2, 1, 6, l).set(x + 8, y, l);
  if (r.robe) {
    // a long gown: widens down to the ankles
    img.rect(x, y + 10, 10, 3, c).rect(x - 1, y + 13, 12, 6, c);
    img.rect(x, y + 10, 2, 3, s).rect(x - 1, y + 13, 3, 6, s).rect(x + 10, y + 13, 1, 5, l);
    img.rect(x - 1, y + 18, 12, 1, s).rect(x + 4, y + 8, 2, 11, s).rect(x, y + 8, 10, 1, r.belt).set(x + 6, y + 9, P.gold4);
  } else {
    img.rect(x, y + 10, 10, 2, c).rect(x - 1, y + 11, 12, 1, c).rect(x, y + 10, 2, 2, s).set(x - 1, y + 11, s);
    img.rect(x, y + 8, 10, 1, r.belt);
  }
  if (r.buttons) img.set(x + 7, y + 2, P.gold4).set(x + 7, y + 4, P.gold4).set(x + 7, y + 6, P.gold4);
  if (r.apron) {
    img.rect(x + 3, y + 2, 7, 10, P.wood4).rect(x + 3, y + 2, 1, 10, P.wood3).rect(x + 4, y + 1, 5, 1, P.wood3);
    img.set(x + 6, y + 5, P.marble3).set(x + 8, y + 8, P.marble3).set(x + 5, y + 9, P.marble4);
  }
  if (r.hat === "beret") img.set(x + 4, y + 4, P.gold4).set(x + 6, y + 6, P.verm3).set(x + 7, y + 3, P.white).set(x + 3, y + 7, P.verd3);
  if (r.hat === "hood") img.rect(x + 5, y + 1, 1, 7, s).set(x + 5, y + 2, P.gold3).set(x + 5, y + 5, P.gold3);
}

/** One frame of a master. */
export function master(role, pose = {}) {
  const r = typeof role === "string" ? ROLES[role] : role;
  const img = new Img(FW, FH);
  const dx = pose.lean ?? 0, dy = pose.bob ?? 0;
  img.rect(17, 41, 14, 1, SHADOW).rect(18, 42, 12, 1, SHADOW);
  const skinB = [P.skinD, P.skinS], sleeveB = r.sleeve ? [mix(r.sleeve[0], P.ink, 0.25), r.sleeve[0]] : null;
  const front = pose.front ?? [8, 16], back = pose.back ?? [-8, 4];
  // back arm and what it holds
  const bh = arm(img, 22 + dx, 22 + dy, back, sleeveB ?? skinB, P.skinS, !r.sleeve);
  hold(img, pose.btool, bh[0], bh[1]);
  legs(img, r, pose);
  torso(img, r, dx, dy);
  head(img, r, dx + (pose.head?.[0] ?? 0), dy + (pose.head?.[1] ?? 0), pose);
  // front arm; a two-handed thing sits between the hands, under the front one
  const fh = reach(...reach(24 + dx, 22 + dy, 5, front[0]), 4.2, front[1]).map(Math.round);
  hold(img, pose.both, fh[0], fh[1]);
  arm(img, 24 + dx, 22 + dy, front, r.sleeve ?? [P.skinS, P.skin], P.skin, !r.sleeve);
  hold(img, pose.ftool, fh[0], fh[1]);
  img.outline(P.ink);
  for (const [x, y, c] of pose.fx ?? []) img.set(x, y, c);
  return pose.flip ? img.flipped() : img;
}

// ---- the garzoni (apprentices) -------------------------------------------

export const GARZONI = {
  pittore: [P.ultra2, P.ultra3, P.ultra4],
  scultore: [P.creamD, P.creamS, P.cream],
  ingegnere: [P.verd1, P.verd2, P.verd3],
  inventore: [P.wine2, P.wine3, P.wine4],
  artigiano: [P.wood3, P.wood4, P.wood5],
};
const HAIRS = [[P.wood2, P.wood4], [P.black, P.wood1], [P.gold1, P.gold3], [P.verm1, P.verm2]];

/** One frame of an apprentice: smaller, bare-headed, in the master's colour. */
export function garzone(role, pose = {}, hairIndex = 0) {
  const [s, c, l] = GARZONI[role], [hs, h] = HAIRS[hairIndex % HAIRS.length];
  const img = new Img(GW, GH), dy = pose.bob ?? 0, dx = pose.lean ?? 0;
  img.ox = (GW - 28) / 2;
  const limb = (sx, sy, [a1, a2], col, hand) => {
    const [ex, ey] = reach(sx, sy, 3, a1), [hx, hy] = reach(ex, ey, 3, a2);
    img.line(sx, sy, ex, ey, col, 2).line(ex, ey, hx, hy, col, 2);
    const X = Math.round(hx), Y = Math.round(hy);
    img.rect(X, Y, 2, 2, hand);
    return [X, Y];
  };
  const front = pose.front ?? [6, 12], back = pose.back ?? [-6, 2];
  img.rect(9, 27, 10, 1, SHADOW).rect(10, 28, 8, 1, SHADOW);
  const bh = limb(12 + dx, 16 + dy, back, s, P.skinS);
  hold(img, pose.btool, bh[0], bh[1]);
  // legs
  const [bdx, fdx] = pose.legs ?? [0, 0], [bl, fl] = pose.lift ?? [0, 0];
  img.line(11, 22, 11 + bdx, 25 - bl, P.wall2, 2).rect(11 + bdx, 26 - bl, 3, 2, P.wood1);
  img.line(14, 22, 14 + fdx, 25 - fl, P.wall4, 2).rect(14 + fdx, 26 - fl, 3, 2, P.wood1);
  // tunic
  const x = 10 + dx, y = 15 + dy;
  img.rect(x + 1, y, 6, 1, c).rect(x, y + 1, 8, 7, c).rect(x, y + 1, 2, 7, s).rect(x + 7, y + 2, 1, 4, l);
  img.rect(x, y + 5, 8, 1, P.wood2).rect(x - 1, y + 8, 10, 1, c).set(x - 1, y + 8, s);
  // head: a bowl cut
  const hx = 10 + dx + (pose.head?.[0] ?? 0), hy = 7 + dy + (pose.head?.[1] ?? 0);
  img.blit(Img.from([
    "..hhhh..",
    ".hhhhhh.",
    "Hhhhhhhh",
    "Hhhsssss",
    "Hhssssss",
    ".Hsssssss",
    "..sssss.",
    "...sss..",
  ], { h, H: hs, s: P.skin }), hx, hy);
  const eye = pose.eye ?? "open";
  if (eye === "open") img.set(hx + 6, hy + 4, P.eye); else if (eye === "up") img.set(hx + 6, hy + 3, P.eye); else img.set(hx + 6, hy + 4, P.skinD);
  img.set(hx + 6, hy + 6, pose.mouth === "open" ? P.eye : P.skinD);
  const fh = reach(...reach(14 + dx, 16 + dy, 3, front[0]), 3, front[1]).map(Math.round);
  hold(img, pose.both, fh[0], fh[1]);
  limb(14 + dx, 16 + dy, front, c, P.skin);
  hold(img, pose.ftool, fh[0], fh[1]);
  img.ox = 0;
  img.outline(P.ink);
  img.ox = (GW - 28) / 2;
  for (const [px, py, pc] of pose.fx ?? []) img.set(px, py, pc);
  img.ox = 0;
  return pose.flip ? img.flipped() : img;
}
