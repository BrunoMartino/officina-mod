// Every animation, as poses and how long each is held (ms). The same list of
// names serves all five masters; only `craft` (their own trade) differs.
import { P } from "./palette.mjs";

// What each master carries, and how it hangs at rest / rides while walking.
const SIGN = {
  pittore: { rest: { kind: "brush", deg: 25 }, carry: { kind: "brush", deg: 172 } },
  scultore: { rest: { kind: "mallet", deg: 12 }, carry: { kind: "mallet", deg: 200 } },
  ingegnere: { rest: { kind: "compass", deg: 8, open: 9 }, carry: { kind: "compass", deg: 176, open: 9 } },
  inventore: { rest: { kind: "quill", deg: 5 }, carry: { kind: "quill", deg: 12 } },
  artigiano: { rest: { kind: "quill", deg: 5 }, carry: { kind: "quill", deg: 12 } },
};

const CRAFT = {
  // strokes up and down the canvas, then back to the palette
  pittore: () => {
    const pal = { back: [35, 75], btool: { kind: "palette" } };
    const stroke = (a, b, deg, color) => ({ ...pal, front: [a, b], ftool: { kind: "brush", deg, color } });
    return [
      [stroke(84, 104, 96, P.verm3), 170], [stroke(78, 96, 90, P.verm3), 170], [stroke(70, 86, 84, P.verm3), 170],
      [stroke(62, 78, 78, P.verm3), 170], [stroke(72, 92, 88, P.verm3), 170],
      [{ ...pal, front: [38, 62], ftool: { kind: "brush", deg: 62, color: P.ultra3 }, eye: "down" }, 340],
      [stroke(80, 100, 94, P.ultra3), 170], [stroke(70, 88, 86, P.ultra3), 170],
    ];
  },
  // mallet up, mallet down on the chisel, a puff of marble
  scultore: () => {
    const hold = { back: [70, 95], btool: { kind: "chisel", deg: 90 } };
    const m = (front, deg, more = {}) => ({ ...hold, front, ftool: { kind: "mallet", deg }, ...more });
    const dust = (n) => [[40, 22, P.marble4], [42, 24, P.marble3], [41, 20, P.marble4], [43, 21, P.marble3], [44, 26, P.marble4], [42, 28, P.marble3]].slice(0, n);
    return [
      [m([75, 195], 40), 220], [m([110, 200], 150), 100], [m([125, 205], 215, { bob: -1 }), 210], [m([100, 198], 110), 70],
      [m([75, 195], 15, { lean: 1, fx: dust(4), eye: "closed" }), 100], [m([80, 195], 30, { fx: dust(6).slice(3) }), 150],
    ];
  },
  // the dividers walk across the sheet; he steps back to judge it
  ingegnere: () => {
    const sq = { back: [60, 95], btool: { kind: "square", deg: 96 } };
    const c = (front, deg, open, more = {}) => ({ ...sq, front, ftool: { kind: "compass", deg, open }, ...more });
    return [
      [c([100, 110], 98, 14), 230], [c([104, 118], 106, 20), 230], [c([108, 126], 114, 14), 230], [c([104, 118], 104, 20), 230],
      [c([30, 60], 40, 9, { lean: -1, eye: "up", head: [0, -1] }), 620], [c([70, 100], 80, 12), 220],
    ];
  },
  // mirror-writing in the notebook; then the beard, and a thought
  inventore: () => {
    const w = (front, deg, more = {}) => ({ front, ftool: { kind: "quill", deg }, eye: "down", ...more });
    return [
      [w([85, 85], 10), 160], [w([88, 80], 22), 160], [w([82, 88], 8), 160], [w([86, 84], 20), 160],
      [{ front: [60, 150], ftool: { kind: "quill", deg: 190 }, back: [40, 165], eye: "up", head: [0, -1] }, 700],
      [{ front: [60, 150], ftool: { kind: "quill", deg: 190 }, back: [40, 165] }, 320],
    ];
  },
  // a line, a line, a dip in the ink
  artigiano: () => {
    const w = (front, deg, more = {}) => ({ front, ftool: { kind: "quill", deg }, back: [50, 90], ...more });
    return [
      [w([92, 96], 30), 170], [w([94, 90], 40), 170], [w([90, 100], 26), 170], [w([93, 94], 38), 170],
      [w([100, 130], 60, { eye: "up" }), 300], [w([92, 96], 30), 170],
    ];
  },
};

/** name -> [[pose, ms], ...] for one master. */
export function masterAnims(role) {
  const s = SIGN[role];
  const rest = { front: [10, 18], ftool: s.rest };
  const walkArm = { front: [28, 122], ftool: s.carry };
  const walk = [
    [{ ...walkArm, legs: [-3, 3], back: [30, 46] }, 130],
    [{ ...walkArm, legs: [-1, 1], lift: [0, 1], bob: -1, back: [6, 20] }, 130],
    [{ ...walkArm, legs: [3, -3], back: [-26, -6] }, 130],
    [{ ...walkArm, legs: [1, -1], lift: [1, 0], bob: -1, back: [6, 20] }, 130],
  ];
  const read = (shift, more = {}) => ({ front: [50, 100], back: [45, 95], both: { kind: "scroll", shift }, eye: "down", ...more });
  const glass = (sand, more = {}) => ({ front: [40, 150], ftool: { kind: "hourglass", sand }, back: [-30, 40], ...more });
  const proud = { front: [35, -30], back: [-35, 30], mouth: "smile" };
  const wave = (a, b, more) => ({ flip: true, front: [a, b], ...more });
  return {
    idle: [[rest, 2400], [{ ...rest, eye: "closed" }, 130], [rest, 1500], [{ ...rest, eye: "up", head: [0, -1] }, 900]],
    walk,
    walkL: walk.map(([p, ms]) => [{ ...p, flip: true }, ms]),
    craft: CRAFT[role](),
    study: [[read(0), 380], [read(1), 380], [read(0, { head: [0, 1] }), 380], [read(1, { eye: "closed" }), 150]],
    run: [[glass(0), 420], [glass(1, { lift: [0, 1] }), 420], [glass(2), 420], [glass(3, { lift: [0, 1], eye: "up" }), 420]],
    call: [[wave(95, 90, { mouth: "open", ftool: { kind: "horn", deg: 90 } }), 320], [wave(100, 96, { mouth: "open", bob: -1, ftool: { kind: "horn", deg: 96 } }), 320]],
    think: [[{ ...rest, back: [40, 165], eye: "up", head: [0, -1] }, 1100], [{ ...rest, back: [40, 165] }, 600], [{ ...rest, back: [40, 165], eye: "closed" }, 130]],
    blocked: [[wave(165, 185, { mouth: "open" }), 330], [wave(150, 205, { mouth: "open", bob: -1 }), 330]],
    done: [[proud, 1700], [{ ...proud, eye: "closed" }, 130], [{ ...proud, bob: -1, eye: "up" }, 600]],
    wave: [[wave(165, 185, { mouth: "smile" }), 260], [wave(150, 205, { mouth: "smile" }), 260]],
  };
}

// ---- the garzoni ---------------------------------------------------------

export const PROPS = ["bucket", "canvas", "scroll", "chisel", "square", "astrolabe", "sword", "lantern", "crate"];

const G = {
  bucket: {
    carry: { front: [8, 8], ftool: { kind: "bucket" } },
    work: [0, 1, 0, 2].map((k) => [{ back: [8, 8], btool: { kind: "bucket" }, front: [[58, 88], [72, 102], [34, 30]][k], ftool: { kind: "brush", deg: [84, 98, 24][k], color: P.ultra3 }, eye: k === 2 ? "down" : "open" }, 220]),
  },
  canvas: {
    carry: { front: [50, 92], back: [42, 86], both: { kind: "canvas" } },
    work: [[{}, 420], [{ bob: -1 }, 300], [{ eye: "up", head: [0, -1] }, 520], [{ lean: 1 }, 300]].map(([m, ms]) => [{ front: [50, 92], back: [42, 86], both: { kind: "canvas" }, ...m }, ms]),
  },
  scroll: {
    carry: { front: [50, 100], back: [45, 95], both: { kind: "scroll" } },
    work: [0, 1, 0, 1].map((shift, i) => [{ front: [50, 100], back: [45, 95], both: { kind: "scroll", shift }, eye: i === 3 ? "closed" : "down" }, i === 3 ? 160 : 340]),
  },
  chisel: {
    carry: { front: [30, 140], ftool: { kind: "mallet", deg: 175 } },
    work: [
      [{ back: [50, 88], btool: { kind: "chisel", deg: 96 }, front: [120, 190], ftool: { kind: "mallet", deg: 200 } }, 260],
      [{ back: [50, 88], btool: { kind: "chisel", deg: 96 }, front: [90, 180], ftool: { kind: "mallet", deg: 110 } }, 80],
      [{ back: [50, 88], btool: { kind: "chisel", deg: 96 }, front: [66, 178], ftool: { kind: "mallet", deg: 30 }, fx: [[25, 14, P.marble4], [26, 17, P.marble3], [24, 12, P.marble4]], eye: "closed" }, 110],
      [{ back: [50, 88], btool: { kind: "chisel", deg: 96 }, front: [70, 180], ftool: { kind: "mallet", deg: 44 } }, 200],
    ],
  },
  square: {
    carry: { front: [30, 130], ftool: { kind: "square", deg: 172 } },
    work: [[60, 90, 80], [70, 100, 92], [80, 112, 104], [70, 100, 92]].map(([a, b, deg], i) => [{ front: [a, b], ftool: { kind: "square", deg }, eye: i === 2 ? "up" : "open" }, 260]),
  },
  astrolabe: {
    carry: { front: [14, 40], ftool: { kind: "astrolabe", deg: 10 } },
    work: [[80, 160, 0], [85, 166, 0], [80, 160, -1], [76, 152, 0]].map(([a, b, h]) => [{ front: [a, b], ftool: { kind: "astrolabe", deg: b }, eye: "up", head: [0, h] }, 420]),
  },
  sword: {
    carry: { front: [30, 112], ftool: { kind: "sword", deg: 150 } },
    work: [
      [{ front: [22, 118], ftool: { kind: "sword", deg: 128 }, back: [-40, -80] }, 420],
      [{ front: [44, 84], ftool: { kind: "sword", deg: 86 }, back: [-40, -80], legs: [-1, 1] }, 110],
      [{ front: [74, 90], ftool: { kind: "sword", deg: 90 }, back: [-50, -100], legs: [-2, 3], lean: 2, mouth: "open" }, 260],
      [{ front: [50, 86], ftool: { kind: "sword", deg: 96 }, back: [-40, -80], legs: [-1, 1], lean: 1 }, 150],
    ],
  },
  lantern: {
    carry: { front: [52, 122], ftool: { kind: "lantern" } },
    work: [[60, 150, {}], [70, 156, { eye: "up" }], [60, 150, { lean: 1 }], [52, 140, { eye: "down" }]].map(([a, b, m]) => [{ front: [a, b], ftool: { kind: "lantern" }, ...m }, 460]),
  },
  crate: {
    carry: { front: [40, 90], back: [35, 85], both: { kind: "crate" } },
    work: [[{}, 420], [{ bob: -1 }, 260], [{}, 420], [{ bob: 1, eye: "down" }, 260]].map(([m, ms]) => [{ front: [40, 90], back: [35, 85], both: { kind: "crate" }, ...m }, ms]),
  },
};

/** name -> [[pose, ms], ...] for an apprentice with `prop`. */
export function garzoneAnims(prop) {
  const g = G[prop];
  const swing = g.carry.both ? [{}, {}, {}, {}] : [{ back: [28, 40] }, { back: [6, 18] }, { back: [-24, -6] }, { back: [6, 18] }];
  const walk = [
    { legs: [-2, 2] }, { legs: [-1, 1], lift: [0, 1], bob: -1 }, { legs: [2, -2] }, { legs: [1, -1], lift: [1, 0], bob: -1 },
  ].map((p, i) => [{ ...g.carry, ...swing[i], ...p }, 120]);
  return { walk, walkL: walk.map(([p, ms]) => [{ ...p, flip: true }, ms]), work: g.work };
}
