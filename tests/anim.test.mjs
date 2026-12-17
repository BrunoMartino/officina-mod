// lib.js steps the animations (frameAt; main.js's `step` is a thin wrapper that adds the
// wake-up). Here it runs over the tables the build writes now: a garzone's walk is two
// frames of 170 ms, a master's idle two frames.
import test from "node:test";
import assert from "node:assert/strict";
import { MASTER, GARZONE } from "../mods/officina/sprites.js";
import { frameAt, along } from "../mods/officina/lib.js";

const total = (seq) => seq.reduce((n, s) => n + s[1], 0);
const every = () => [
  ...Object.entries(MASTER.anims).flatMap(([trade, anims]) => Object.entries(anims).map(([name, seq]) => [`${trade}.${name}`, seq])),
  ...Object.entries(GARZONE.props).flatMap(([prop, t]) => ["walk", "walkL", "work"].map((name) => [`${prop}.${name}`, t[name]])),
];

test("a garzone's walk is two frames of 170 ms, either way, for every prop", () => {
  for (const [prop, t] of Object.entries(GARZONE.props)) for (const name of ["walk", "walkL"]) {
    assert.equal(t[name].length, 2, `${prop}.${name}`);
    assert.deepEqual(t[name].map((s) => s[1]), [170, 170], `${prop}.${name}`);
    assert.notEqual(t[name][0][0], t[name][1][0], `${prop}.${name}: the two steps are one frame`);
  }
});

test("frameAt over a garzone's walk: each step for its 170 ms, then round again", () => {
  const seq = GARZONE.props.bucket.walk, [a, b] = seq.map((s) => s[0]);
  assert.deepEqual(frameAt(seq, 0), { frame: a, wait: 170 });
  assert.deepEqual(frameAt(seq, 169), { frame: a, wait: 1 });
  assert.deepEqual(frameAt(seq, 170), { frame: b, wait: 170 });
  assert.deepEqual(frameAt(seq, 339), { frame: b, wait: 1 });
  assert.deepEqual(frameAt(seq, 340), { frame: a, wait: 170 });
  assert.deepEqual(frameAt(seq, 340 * 1000 + 200), { frame: b, wait: 140 });
});

test("frameAt before the animation began (a clock that stepped back) still lands on a step", () => {
  const seq = GARZONE.props.bucket.walk, [a, b] = seq.map((s) => s[0]);
  assert.deepEqual(frameAt(seq, -1), { frame: b, wait: 1 });
  assert.deepEqual(frameAt(seq, -171), { frame: a, wait: 1 });
});

test("a master's idle is two frames, for every trade", () => {
  for (const [trade, anims] of Object.entries(MASTER.anims)) {
    assert.equal(anims.idle.length, 2, trade);
    assert.notEqual(anims.idle[0][0], anims.idle[1][0], trade);
  }
});

test("frameAt over a master's idle: the long rest, the breath, the rest again", () => {
  for (const [trade, anims] of Object.entries(MASTER.anims)) {
    const [[rest, long], [breath, short]] = anims.idle;
    assert.deepEqual(frameAt(anims.idle, 0), { frame: rest, wait: long }, trade);
    assert.deepEqual(frameAt(anims.idle, long - 1), { frame: rest, wait: 1 }, trade);
    assert.deepEqual(frameAt(anims.idle, long), { frame: breath, wait: short }, trade);
    assert.deepEqual(frameAt(anims.idle, long + short), { frame: rest, wait: long }, trade);
  }
});

test("following `wait` from step to step shows every step of every table, in order, then the first again", () => {
  for (const [what, seq] of every()) {
    let t = 0;
    const shown = [];
    for (let i = 0; i < seq.length; i++) {
      const f = frameAt(seq, t);
      assert.equal(f.wait, seq[i][1], `${what}[${i}]: wait`);
      shown.push(f.frame);
      t += f.wait;
    }
    assert.deepEqual(shown, seq.map((s) => s[0]), what);
    assert.equal(t, total(seq), what);
    assert.deepEqual(frameAt(seq, t), { frame: seq[0][0], wait: seq[0][1] }, `${what}: wrap`);
  }
});

test("`wait` is never zero or negative, whenever it is asked", () => {
  for (const [what, seq] of every()) for (let t = 0; t <= total(seq); t += 37) {
    const f = frameAt(seq, t);
    assert.ok(f.wait > 0 && f.wait <= total(seq), `${what} at ${t}: wait ${f.wait}`);
    assert.ok(seq.some((s) => s[0] === f.frame), `${what} at ${t}: frame ${f.frame}`);
  }
});

test("a garzone's frame on the sheet is his prop's row times twelve plus the step, and stays on the sheet", () => {
  for (const [prop, t] of Object.entries(GARZONE.props)) for (const name of ["walk", "walkL", "work"]) for (let ms = 0; ms < total(t[name]); ms += 85) {
    const frame = t.row * GARZONE.cols + frameAt(t[name], ms).frame;
    assert.ok(frame >= t.row * GARZONE.cols && frame < (t.row + 1) * GARZONE.cols, `${prop}.${name}`);
    assert.ok(frame < GARZONE.cols * GARZONE.rows, `${prop}.${name}`);
  }
});

test("walking left picks other frames than walking right, for masters and garzoni", () => {
  const frames = (seq) => new Set(seq.map((s) => s[0]));
  for (const [trade, anims] of Object.entries(MASTER.anims)) assert.equal([...frames(anims.walk)].filter((f) => frames(anims.walkL).has(f)).length, 0, trade);
  for (const [prop, t] of Object.entries(GARZONE.props)) assert.equal([...frames(t.walk)].filter((f) => frames(t.walkL).has(f)).length, 0, prop);
});

test("along: which of the two walks a move asks for", () => {
  assert.equal(along({ from: 10, to: 50, t0: 0, dur: 100 }, 50).left, false);
  assert.equal(along({ from: 50, to: 10, t0: 0, dur: 100 }, 50).left, true);
  assert.deepEqual(along({ from: 10, to: 50, t0: 0, dur: 100 }, 50), { x: 30, moving: true, left: false, waiting: false });
  assert.equal(along({ from: 10, to: 50, t0: 0, dur: 100 }, 100).moving, false);
});
