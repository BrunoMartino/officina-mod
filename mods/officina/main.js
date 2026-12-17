// L'Officina: a Renaissance workshop where every agent is a master at his station.
// A master walks in through the door when his agent starts working, takes up the tool
// the agent is using, and goes home when the work is done. Sub-agents are garzoni,
// apprentices in their master's colour, who come and go with the errands they are given.
//
// The room is as long as it needs to be: when the stations do not fit the window, the
// wheel walks along the wall.
//
// It only reads: Herdr's own agents()/terminals(), and the small files the optional hook
// writes under data/officina/sessions, here and on each machine an agent runs on (there
// through one `sh` that prints them). No network.
import { View, div, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import { agents, terminals, spaces, theme, settings, props, run, exec, window, appHome, checking, setAgentOrder, readTextFile, watchFolder, nextCommand } from "herdr";
import * as fs from "fs/promises";
import { MASTER, GARZONE, STATION, SIGN, ROOM, DECOR } from "./sprites.js";
import { STAND, TITLE, tradeOf, subTrade, propFor, toolShow, toolLabel, clean, frameAt, along, layoutWall, rehearsal, addressOf, DUMP, parseDump, shiftTimes } from "./lib.js";

const ART = "mods/officina/art";
const DOOR = 24;             // the middle of the doorway (art px)
const LEFT = 60;             // the wall is free from here on
const FLOOR = 65;            // the row the masters stand on
const ROWS = [62, 67];       // garzoni stand a little behind or in front of them
const PLAQUE = 67;           // the name plaques begin on this row, below everyone's feet
const PLAQUE_H = 5;          // and are this many rows tall: they end on the room's last row
const WALK = 38;             // ms per art pixel walked
const GRACE = 12000;         // an idle master lingers this long before he goes home
const LINGER = 2500;         // a tool stays in hand this long after it was last used
const STAGE = 90000;         // the piece on the station moves on every so often
const STALE = 600000;        // a tool "running" for longer than this was never closed
const FRESH = 600000;        // a sub-agent silent for this long, with its master idle, is taken for gone
const LONG = 3600000;        // ...unless it is in the middle of one long tool call
const FAREWELL = 7000;       // a master whose errand ended stands by his piece this long
const STATUSES = new Set(["working", "blocked", "done", "idle"]);
const MAX_KIDS = 6;
const BEAT = 80;             // ms: every frame change lands on this grid
const NOTCH = 22;            // art px the room moves for one line of the wheel
const ASK = 1000;            // ms between looks at another machine's hook files, while someone there is busy
const INK = "#1a110c", GOLD = "#d4a24c", GILT = "#f2cf7a", PARCH = "#e4d0a3", DIM = "#a8946c", BEAM = "#33200f";
const WORD = { working: "al lavoro", blocked: "ti chiama!", done: "finito", idle: "a riposo" };
const COATS = ["artigiano", "artigiano2", "artigiano3"];

async function readSession(dir) {
  let names;
  try {
    names = await fs.readdir(dir);
  } catch {
    return null;
  }
  const json = async (name) => {
    try {
      const data = JSON.parse(await fs.readFile(`${dir}/${name}`, "utf8"));
      return data !== null && typeof data === "object" && !Array.isArray(data) ? data : null;
    } catch {
      return null;
    }
  };
  const out = { main: null, tool: null, subs: [] };
  for (const name of names) {
    if (name === "main.json") out.main = await json(name);
    else if (name === "tool.json") out.tool = await json(name);
    else if (/^sub-[A-Za-z0-9_-]+\.json$/.test(name)) {
      const sub = await json(name);
      if (sub) out.subs.push({ ...sub, id: name.slice(4, -5) });
    }
  }
  return out;
}

export default class Officina extends View {
  init(_props, cx) {
    this.size = null;
    this.actors = new Map();   // address -> a master and where he is
    this.kids = new Map();     // master/sub -> a garzone
    this.bridge = {};          // address -> what the hook last wrote
    this.near = {};            // ...on this machine
    this.far = {};             // ...on the others
    this.told = "{}";          // the bridge as text, to redraw only when it changes
    this.asking = false;
    this.ahead = new Map();    // machine -> how far its clock runs ahead of this one (ms)
    this.stirUntil = 0;        // a sub-agent on another machine was heard from this recently
    this.scroll = 0;           // how far along the wall the window looks (art px)
    this.reach = 0;            // how far it can go
    this.view = 0;             // how much of the wall it shows
    this.shown = null;         // the focused agent the room last turned to
    this.roles = {};
    this.timer = null;
    this.loading = false;
    this.again = false;
    this.watching = false;
    this.pending = null;
    this.booted = false;
    this.coats = new Map();    // address -> which of the three coats an artigiano wears
    this.prova = props()?.prova === true ? Date.now() : null;   // the dress rehearsal, since when
    this.provaDone = new Set();
    this.guests = new Map();   // head>sub -> a master working for another, and when his errand ended
    this.home = appHome();
    this.sessions = `${this.home}/data/officina/sessions`;
    try {
      this.finished = new Set(JSON.parse(localStorage.getItem("finished") ?? "[]"));
    } catch {
      this.finished = new Set();
    }
    if (checking()) return;
    // `officina.prova` (a key, or `herdr-app do officina.prova`) starts and ends the rehearsal;
    // `officina.destra` and `officina.sinistra` walk a window's width along the wall.
    cx.spawn(async (cx) => {
      for (;;) {
        const command = await nextCommand();
        if (command === "prova") this.rehearse();
        else if (command === "destra" || command === "sinistra") this.pan((command === "destra" ? 1 : -1) * this.page());
        cx.notify();
      }
    });
    cx.spawn(async (cx) => {
      await fs.mkdir(this.sessions, { recursive: true }).catch(() => null);
      const text = await readTextFile(`${this.home}/mods/officina/roles.json`).catch(() => null);
      try {
        const roles = JSON.parse(text);
        if (roles !== null && typeof roles === "object" && !Array.isArray(roles)) this.roles = roles;
      } catch {
        this.roles = {};
      }
      this.load(cx);
      this.ask(cx);
      this.watch(cx);
    });
    // The watch is what keeps it live; this catches what a watch can miss, and retries it.
    cx.timer.every(15000, (cx) => {
      this.load(cx);
      this.ask(cx);
      this.watch(cx);
    });
    // Another machine's folder cannot be watched, only asked: often while someone there is at
    // work or has people out and the window is on screen, otherwise at the slow pace above.
    cx.timer.every(ASK, (cx) => {
      if (window()?.visible === false) return;
      const busy = (a) => a.status === "working" || a.status === "blocked";
      if (Date.now() < this.stirUntil || agents().some((a) => busy(a) && addressOf(a.address)?.machine != null)) this.ask(cx);
    });
  }

  // The bridge is this machine's files and the others' together. Redraw only when it says something new.
  settle(cx) {
    const next = { ...this.near, ...this.far }, told = JSON.stringify(next);
    if (told === this.told) return;
    this.told = told;
    this.bridge = next;
    cx.notify();
  }

  load(cx) {
    if (this.loading) {
      this.again = true;
      return;
    }
    this.loading = true;
    const ids = agents().map((a) => addressOf(a.address)).filter((at) => at && at.machine === null).map((at) => at.id);
    cx.spawn(async (cx) => {
      const next = {};
      for (const id of ids) next[id] = await readSession(`${this.sessions}/${id}`);
      this.near = next;
      this.loading = false;
      this.settle(cx);
      if (this.again) {
        this.again = false;
        this.load(cx);
      }
    });
  }

  // Agents on other machines (a WSL distro, a server): the hook writes there, in that
  // machine's own Herdr folder. One `sh` per machine prints the files of all its agents.
  ask(cx) {
    if (this.asking) return;
    const by = new Map();
    for (const a of agents()) {
      const at = addressOf(a.address);
      if (at && at.machine !== null) by.set(at.machine, [...(by.get(at.machine) ?? []), at.id]);
    }
    if (by.size === 0) {
      this.far = {};
      this.settle(cx);
      return;
    }
    this.asking = true;
    cx.spawn(async (cx) => {
      const next = {};
      try {
        await Promise.all([...by].map(async ([machine, ids]) => {
          let found = null;
          try {
            const sent = Date.now();
            found = parseDump((await exec("sh", ["-c", DUMP, "officina", ...ids], { on: machine, timeout: 8000 })).stdout, ids);
            // Its clock is not ours (a WSL clock drifts by the minute), and every time the hook
            // wrote is by its clock. Hold the difference steady, or each look would read as news.
            const ahead = found.now === null ? 0 : Math.round(found.now - (sent + Date.now()) / 2);
            if (Math.abs(ahead - (this.ahead.get(machine) ?? Infinity)) > 400) this.ahead.set(machine, ahead);
          } catch {
            // out of reach, or no `sh` there: what was known stands
          }
          const ahead = this.ahead.get(machine) ?? 0;
          for (const id of ids) next[`${machine}/${id}`] = found ? shiftTimes(found.sessions.get(id), -ahead) : this.far[`${machine}/${id}`] ?? null;
        }));
        const heard = Object.values(next).flatMap((b) => b?.subs ?? []).map((x) => x.at ?? x.startedAt ?? 0);
        this.stirUntil = Math.max(0, ...heard) + FRESH;
        this.far = next;
      } finally {
        this.asking = false;
      }
      this.settle(cx);
    });
  }

  // A burst of tool calls is many small writes: read once, a moment after the first.
  soon(cx) {
    if (this.pending) return;
    this.pending = cx.timer.after(140, (cx) => {
      this.pending = null;
      this.load(cx);
    });
  }

  watch(cx) {
    if (this.watching) return;
    this.watching = true;
    cx.spawn(async (cx) => {
      let quick = 0;
      for (;;) {
        const started = Date.now();
        let changed;
        try {
          changed = await watchFolder(this.sessions);
        } catch {
          break;
        }
        // Back at once with nothing to say: the watch did not take. Leave it to the timer.
        quick = Date.now() - started < 400 && (changed ?? []).length === 0 ? quick + 1 : 0;
        if (quick >= 3) break;
        this.soon(cx);
      }
      this.watching = false;
    });
  }

  // The block is as tall as the room, in whole pixels, whatever the zoom.
  // `size` comes in real pixels (zoom included); a layout's px are before zoom.
  fit(size, want, zoom) {
    const id = props()?.block;
    if (!id || props()?.fit === false || checking()) return;
    if (Math.abs(size.height - want) < 0.75) return;
    const now = Date.now();
    if (this.asked && Math.abs(this.asked.want - want) < 0.01 && now - this.asked.at < 2000) return;
    this.asked = { want, at: now };
    run("layout.resize", { id, px: want / zoom });
  }

  // Moves the window along the wall, by art pixels. True if it moved.
  pan(by) {
    if (!Number.isFinite(by)) return false;
    const to = Math.min(this.reach, Math.max(0, this.scroll + by));
    if (Math.abs(to - this.scroll) < 0.01) return false;
    this.scroll = to;
    return true;
  }

  // A step that keeps a station's width of what was on screen.
  page() {
    return Math.max(68, this.view - 80);
  }

  rehearse() {
    this.prova = this.prova === null ? Date.now() : null;
    this.provaDone = new Set();
    this.guests = new Map();
  }

  // Artigiani share three coats: each new one takes the coat fewest are wearing.
  coat(address) {
    let coat = this.coats.get(address);
    if (!coat) {
      const worn = [...this.coats.values()];
      coat = COATS.reduce((best, c) => (worn.filter((w) => w === c).length < worn.filter((w) => w === best).length ? c : best), COATS[0]);
      this.coats.set(address, coat);
    }
    return coat;
  }

  render(cx) {
    const now = Date.now(), t = theme();
    const z = Number(settings()?.zoom) || 1, K = Number(props()?.scale) || 4;
    const U = (n) => (n * K + 0.02) / z;   // a place, in art pixels
    const S = (n) => (n * K - 0.02) / z;   // a size
    const T = (n) => n / z;                // type, the same size at any zoom
    const tall = (ROOM.th * K) / z;
    const across = this.size ? this.size.width / K : 440;   // art pixels; the size comes in real pixels
    const W = Math.floor(across), H = this.size ? this.size.height / z : tall;
    const live = window()?.active === true;
    let next = Infinity;
    const wake = (at) => {
      if (at > now && at < next) next = at;
    };

    // ---- who is here
    const demo = this.prova === null ? null : rehearsal(now - this.prova, now);
    if (demo) wake(now + 500);
    const all = demo ? [] : terminals(), term = new Map(all.map((x) => [x.address, x]));
    const list = demo ? demo.agents : agents(), listed = new Set(list.map((a) => a.address));
    const heads = list.filter((a) => !listed.has(term.get(a.address)?.parent));
    if (!demo) setAgentOrder(heads.map((a) => a.address));
    const tabs = new Map(demo ? [] : spaces().flatMap((s) => s.tabs).map((tab) => [tab.id, tab]));
    const finished = demo ? this.provaDone : this.finished;

    // The cast: every agent, and after each one the masters he has set to work. A sub-agent
    // that is one of the four trades (the Ingegnere running Pittore and Scultore in the
    // background), by its type or by the name it was given, is no errand boy: he gets a
    // station of his own. The rest are garzoni.
    const cast = [];
    for (const a of heads) {
      const info = term.get(a.address), b = (demo ? demo.bridge[a.address] : this.bridge[a.address]) ?? null;
      const trade = tradeOf({
        label: info?.labels?.["officina.role"],
        bridge: b?.main?.role,
        // the terminal's own command is the shell; what runs in it now is `foreground`
        argv: [...(info?.foreground?.argv ?? []), ...(info?.argv ?? [])],
        names: [a.tab_name, info?.name, a.space_name],
        roles: this.roles,
      });
      const busy = a.status === "working" || a.status === "blocked";
      // What the hook saw, for as long as it stirs: a sub-agent sent to the background
      // outlives the turn that sent it. And the terminals he started himself with `hc run`.
      // One not heard from in an hour never said goodbye (its session was cut short): he is gone.
      const stirs = (x) => {
        const quiet = now - (x.at ?? x.startedAt ?? 0);
        return (busy && quiet < LONG) || quiet < FRESH || (x.tool?.running === true && now - (x.tool.at ?? 0) < LONG);
      };
      const subs = [
        ...(b?.subs ?? []).filter(stirs).map((x) => ({
          id: `h-${x.id}`, raw: x.id, of: x.of ?? null, trade: subTrade(x.type, x.label), text: `${x.type ?? ""} ${x.label ?? ""}`,
          name: clean(x.label, 60) ?? clean(x.type, 60), tool: x.tool ?? null, since: x.startedAt ?? null, at: x.at ?? x.startedAt ?? 0, status: "working", terminal: null,
        })),
        ...all.filter((k) => k.parent === a.address && k.state === "live").map((k) => {
          const own = tradeOf({ label: k.labels?.["officina.role"], argv: [...(k.foreground?.argv ?? []), ...(k.argv ?? [])] });
          return {
            id: `t-${k.address}`, raw: null, of: null, trade: own === "artigiano" ? null : own, text: `${k.name ?? ""} ${k.template ?? ""} ${k.program?.name ?? ""}`,
            name: k.name || k.template || k.program?.name, tool: null, since: null, at: now, status: k.status === "error" ? "blocked" : STATUSES.has(k.status) ? k.status : "working", terminal: k.address,
          };
        }),
      ];
      if (!busy) for (const x of subs) if (x.terminal === null) wake(x.at + FRESH);
      const promoted = new Set(subs.filter((x) => x.trade !== null && x.raw !== null).map((x) => x.raw));
      const errands = (of) => subs.filter((x) => x.trade === null && (of === null ? x.of === null || !promoted.has(x.of) : x.of === of));
      const title = trade === "artigiano" ? clean(a.program?.name, 24) ?? TITLE.artigiano : TITLE[trade];
      cast.push({ a, trade, b, subs: errands(null), waits: subs.length > 0, via: null });
      const present = new Map();
      for (const x of subs) {
        if (x.trade === null) continue;
        present.set(`${a.address}>${x.id}`, {
          a: { address: `${a.address}>${x.id}`, pane: a.pane, tab: a.tab, space_name: a.space_name, tab_name: a.tab_name, status: x.status, focused: false, program: a.program, title: x.name ?? "", working_since: x.since, terminal: x.terminal },
          trade: x.trade, b: { main: null, tool: x.tool, subs: [] }, subs: x.raw === null ? [] : errands(x.raw), waits: false, via: title, head: a.address,
        });
      }
      for (const [address, guest] of present) this.guests.set(address, { guest, goneAt: null });
      // In the order they first came, so nobody changes places when one of them finishes.
      for (const [address, g] of this.guests) {
        if (g.guest.head !== a.address) continue;
        if (present.has(address)) {
          cast.push(g.guest);
          continue;
        }
        // One whose errand has just ended stands by his finished piece a moment before he goes.
        if (g.goneAt === null) g.goneAt = now;
        if (now - g.goneAt >= FAREWELL) {
          this.guests.delete(address);
          continue;
        }
        wake(g.goneAt + FAREWELL);
        cast.push({ ...g.guest, a: { ...g.guest.a, status: "done" }, b: { main: null, tool: null, subs: [] }, subs: [] });
      }
    }
    for (const [address, g] of this.guests) if (!listed.has(g.guest.head)) this.guests.delete(address);

    // ---- the wall, and the stretch of it the window shows
    const lay = layoutWall(cast.length, LEFT, W, ROOM.hearthW), hearth = lay.hearth;
    const scrolls = lay.width > W, span = scrolls ? lay.width : across;
    this.reach = scrolls ? lay.width - W : 0;
    this.view = W;
    this.scroll = Math.min(this.reach, Math.max(0, this.scroll));
    // The room turns to the agent that has just taken the focus, if he is out of sight.
    const turned = cast.findIndex((c) => c.a.focused), focusedNow = turned < 0 ? null : cast[turned].a.address;
    if (focusedNow !== this.shown) {
      this.shown = focusedNow;
      if (turned >= 0 && scrolls) {
        const from = turned === 0 ? 0 : lay.xs[turned] - 24, to = turned === cast.length - 1 ? lay.width : lay.xs[turned] + STATION.sw + 10;
        if (from < this.scroll) this.scroll = from;
        else if (to > this.scroll + W) this.scroll = Math.min(this.reach, to - W);
      }
    }
    const off = Math.round(this.scroll);
    // Out of the window's sight: such a figure holds still, and keeps no clock running.
    const seen = (x, w) => x + w > off && x < off + W;

    const walkTo = (who, to, delay = 0) => {
      const from = along(who.move, now).x;
      who.move = { from, to, t0: now + delay, dur: Math.abs(to - from) * WALK };
    };

    // ---- the masters
    const here = new Set();
    let dirty = false;
    cast.forEach((c, i) => {
      const { a, trade, b } = c, sx = lay.xs[i];
      if (sx === undefined) return;
      here.add(a.address);
      const kept = c.via === null;   // only an agent's own piece is remembered between runs
      let act = this.actors.get(a.address);
      if (!act) {
        act = { move: { from: DOOR, to: DOOR, t0: now, dur: 0 }, idleAt: null, workAt: null, piece: kept && finished.has(a.address) ? 4 : 0, anim: null, animAt: now, fresh: true, status: null };
        this.actors.set(a.address, act);
      }
      Object.assign(act, { agent: a, trade, look: trade === "artigiano" ? this.coat(a.address) : trade, sx, home: sx + STAND[trade], bridge: b, subs: c.subs, via: c.via, closing: false });
      if (a.status !== act.status) {
        // He lingers from the moment he stops; one met already idle is not in today.
        act.idleAt = a.status === "idle" ? (act.status === null ? null : now) : null;
        act.status = a.status;
      }
      // the piece on the station
      if (a.status === "working") {
        if (act.workAt === null || a.working_since) act.workAt = Math.min(now, a.working_since ?? tabs.get(a.tab)?.working_since ?? now);
        const stage = 1 + Math.min(2, Math.floor((now - act.workAt) / STAGE));
        if (stage < 3) wake(act.workAt + stage * STAGE);
        act.piece = stage;
        if (kept && finished.delete(a.address)) dirty = true;
      } else if (a.status !== "blocked" && (act.workAt !== null || a.status === "done")) {
        act.workAt = null;
        act.piece = 4;
        if (kept && !finished.has(a.address)) {
          finished.add(a.address);
          dirty = true;
        }
      }
      // in or out: he also stays while anyone he sent out is still at it
      const wantIn = a.status !== "idle" || (act.idleAt !== null && now - act.idleAt < GRACE) || c.waits;
      if (a.status === "idle" && act.idleAt !== null) wake(act.idleAt + GRACE);
      const target = wantIn ? act.home : DOOR;
      if (act.move.to !== target) {
        const leaving = target === DOOR;
        if (leaving) act.waveUntil = now + 560;
        walkTo(act, target, leaving ? 560 : act.fresh && !this.booted ? 350 + i * 520 : 0);
      }
      act.fresh = false;
    });
    this.booted = this.booted || cast.length > 0;
    if (dirty && !demo) {
      for (const k of [...this.finished]) if (!listed.has(k)) this.finished.delete(k);
      localStorage.setItem("finished", JSON.stringify([...this.finished]));
    }
    // gone (a closed terminal, an errand done): he waves, walks out, and his station goes with him
    for (const [address, act] of this.actors) {
      if (here.has(address)) continue;
      if (!act.closing) {
        act.closing = true;
        act.closedAt = now;
        if (act.move.to !== DOOR) {
          act.waveUntil = now + 560;
          walkTo(act, DOOR, 560);
        }
      }
      const w = along(act.move, now);
      if (!w.moving && !w.waiting && now - act.closedAt > 700) {
        this.actors.delete(address);
        this.coats.delete(address);
      } else wake(Math.max(act.move.t0 + act.move.dur, act.closedAt + 700) + 30);
    }

    // ---- the garzoni
    const wanted = new Set();
    for (const [address, act] of this.actors) {
      if (act.closing || act.move.to === DOOR) continue;
      (act.subs ?? []).slice(0, MAX_KIDS).forEach((x, j) => {
        const key = `${address}/${x.id}`;
        wanted.add(key);
        let kid = this.kids.get(key);
        if (!kid) {
          kid = { move: { from: DOOR, to: DOOR, t0: now, dur: 0 }, trade: act.trade, prop: propFor(act.trade, x.text) };
          this.kids.set(key, kid);
        }
        Object.assign(kid, { name: x.name, terminal: x.terminal ?? null, pane: act.agent.pane, row: j % 2, gone: false });
        const home = act.home - 16 - j * 11;
        if (kid.move.to !== home) walkTo(kid, home, kid.move.to === DOOR ? j * 260 : 0);
      });
    }
    for (const [key, kid] of this.kids) {
      if (wanted.has(key)) continue;
      if (!kid.gone) {
        kid.gone = true;
        if (kid.move.to !== DOOR) walkTo(kid, DOOR);
      }
      const w = along(kid.move, now);
      if (!w.moving && !w.waiting) this.kids.delete(key);
    }

    // ---- drawing
    const cut = (id, file, cols, rows, fw, fh, frame, x, y) =>
      div().id(id).absolute().left(U(x)).top(U(y)).w(S(fw)).h(S(fh)).overflow_hidden()
        .child(image(`${ART}/${file}`).absolute().left(U(-(frame % cols) * fw)).top(U(-Math.floor(frame / cols) * fh)).w(S(cols * fw)).h(S(rows * fh)));
    // Something that walks: it sits where the walk began until the walk begins, then glides.
    const walker = (el, move) => {
      const started = now >= move.t0, end = move.t0 + move.dur;
      if (!started) wake(move.t0);
      else if (now < end) wake(end + 20);
      const out = move.to === DOOR && now >= end, notYet = !started && move.from === DOOR;
      return el.opacity(out || notYet ? 0 : 1).transition("opacity", 260).transition("left", { duration: Math.max(1, move.dur), easing: "linear" });
    };
    // Frames change on a shared beat, so a full room redraws a dozen times a second at most,
    // however many figures are moving. A window nobody is looking at holds still.
    const beat = Math.floor(now / BEAT) * BEAT;
    const step = (seq, since) => {
      const f = frameAt(seq, live ? beat - since : 0);
      if (live) wake(Math.ceil((beat + f.wait) / BEAT) * BEAT);
      return f.frame;
    };
    const focus = (pane) => () => pane && run("pane.focus", { pane });

    const room = [], stations = [], back = [], mid = [], front = [], signs = [], plaques = [], hud = [];
    const order = ["windowed", "shelves", "niche"];
    const tileAt = (i) => (i === 0 ? "door" : order[(i - 1) % order.length]);
    for (let i = 0; i * ROOM.tw < span + 1; i++) {
      room.push(image(`${ART}/tile-${tileAt(i)}.png`).absolute().left(U(i * ROOM.tw)).top(U(0)).w(S(ROOM.tw)).h(S(ROOM.th)));
    }
    // What hangs on the walls, over the tiles and behind everyone: each tile has a few plans of it and
    // takes the next one every time it comes round again. Nothing hangs where the hearth's own wall will be.
    const hx = hearth ? (scrolls ? lay.width : W) - ROOM.hearthW : Infinity;
    for (let i = 0; i * ROOM.tw < span + 1; i++) {
      const plans = DECOR.plans[tileAt(i)], round = i === 0 ? 0 : Math.floor((i - 1) / order.length);
      for (const [piece, dx, y] of plans[round % plans.length]) {
        const { frame, w } = DECOR.pieces[piece], x = i * ROOM.tw + dx;
        if (x + w <= hx) room.push(cut(`de-${i}-${piece}`, "decor.png", DECOR.cols, DECOR.rows, DECOR.cw, DECOR.ch, frame, x, y));
      }
    }
    if (hearth) {
      room.push(image(`${ART}/hearth-0.png`).absolute().left(U(hx)).top(U(0)).w(S(ROOM.hearthW)).h(S(ROOM.th)));
      // The fire is always alive, with the room at work or at rest, as long as someone is watching.
      // (A loop redraws the window thirty times a second for as long as it is on screen.)
      if (live && seen(hx, ROOM.hearthW)) {
        room.push(image(`${ART}/hearth-1.png`).absolute().left(U(hx)).top(U(0)).w(S(ROOM.hearthW)).h(S(ROOM.th)).loop("opacity", { from: 0.1, to: 1, period: 620 }));
      }
    }

    for (const [address, act] of this.actors) {
      const a = act.agent, w = along(act.move, now), away = act.move.to === DOOR && !w.moving && !w.waiting;
      const anims = MASTER.anims[act.trade];
      // which animation, which sign
      let name = "idle", sign = null, detail = null;
      if (w.moving) name = w.left ? "walkL" : "walk";
      else if (now < (act.waveUntil ?? 0)) {
        name = "wave";
        wake(act.waveUntil);
      } else if (!act.closing && !away) {
        if (act.status === "working") {
          const tool = act.bridge?.tool;
          const lastUsed = tool ? (tool.running ? tool.at : tool.endedAt ?? tool.at) : 0;
          const inHand = tool && typeof tool.name === "string" && (tool.running ? now - tool.at < STALE : now - lastUsed < LINGER);
          if (inHand) {
            ({ anim: name, sign } = toolShow(tool.name, tool.target));
            detail = toolLabel(tool);
            if (!tool.running) wake(lastUsed + LINGER);
          } else if (act.bridge) [name, sign] = ["think", "think"];
          else name = "craft";
        } else if (act.status === "blocked") [name, sign] = ["blocked", "blocked"];
        else if (act.status === "done") [name, sign] = ["done", "done"];
      }
      if (name !== act.anim) {
        act.anim = name;
        act.animAt = now;
      }
      const x = now >= act.move.t0 ? act.move.to : act.move.from;
      const inSight = w.moving || seen(x - MASTER.fw / 2, MASTER.fw);
      // A master who is out is not drawn, so he must not keep the clock running either;
      // nor one the window has scrolled past.
      const frame = away ? anims.idle[0][0] : inSight ? step(anims[name], act.animAt) : anims[name][0][0];
      const click = a.terminal ? () => run("terminal.peek", { terminal: a.terminal }) : focus(a.pane);

      stations.push(
        // an empty station stands in shadow: the second row of its sheet
        cut(`st-${address}`, `station-${act.trade}.png`, STATION.stages, STATION.rows, STATION.sw, STATION.sh, act.piece + (away ? STATION.stages : 0), act.sx, FLOOR + 1 - STATION.sh)
          .opacity(act.closing ? 0 : 1).transition("opacity", 500).transition("left", 450)
          .cursor_pointer().on_click(click),
      );
      mid.push(
        walker(cut(`ma-${address}`, `master-${act.look}.png`, MASTER.cols, MASTER.rows, MASTER.fw, MASTER.fh, frame, x - MASTER.fw / 2, FLOOR - MASTER.foot), act.move)
          .cursor_pointer().on_click(click),
      );
      if (sign && !act.closing) {
        const sy = FLOOR - MASTER.foot + 10 - SIGN.bh, hot = sign === "blocked";
        signs.push(
          cut(`si-${address}`, "signs.png", SIGN.kinds.length, 1, SIGN.bw, SIGN.bh, SIGN.kinds.indexOf(sign), x - 8, sy)
            .when(live && inSight && sign !== "done", (el) => el.loop("top", { from: U(sy), to: U(sy - (hot ? 2.5 : 1)), period: hot ? 460 : 1100 })),
        );
      }
      if (act.closing) continue;
      // the plaque under the station
      const slot = Math.max(lay.slot, 58), wide = Math.min(slot - 3, 100), centre = act.sx + STATION.sw + 2 - slot / 2;
      // one set to work by another says by whom; an agent says where he is
      const where = act.via ? `via ${act.via}` : [a.space_name, /^\d+$/.test(a.tab_name ?? "") ? null : a.tab_name].filter(Boolean).join(" \u00b7 ");
      const color = t[act.status] ?? DIM;
      // The four trades are named; anyone else (plain Claude, Codex...) goes by his program's name.
      const title = act.trade === "artigiano" ? clean(a.program?.name, 24) ?? TITLE.artigiano : TITLE[act.trade];
      plaques.push(
        h_flex().id(`pl-${address}`).absolute().left(U(centre - wide / 2)).top(U(PLAQUE)).w(S(wide)).h(S(PLAQUE_H)).px(T(7)).gap(T(6)).items_center()
          .bg(a.focused ? "#2a1a0ff2" : "#1c120bd9").border(T(1)).border_color(act.status === "blocked" ? t.blocked : a.focused ? GILT : "#7a5a2a")
          .transition("left", 450).cursor_pointer().hover((s) => s.bg("#3a2616f2")).on_click(click)
          .tooltip([title, where, clean(a.title, 80)].filter(Boolean).join("  \u00b7  "))
          .child(div().flex_none().w(T(6)).h(T(6)).rounded(T(3)).bg(color).when(live && inSight && act.status === "working", (el) => el.loop("opacity", { from: 0.35, to: 1, period: 1300 })))
          .child(div().flex_none().font_family("Cinzel").font_weight(700).text_size(T(11.5)).text_color(a.focused ? GILT : GOLD).child(title.toUpperCase()))
          .child(div().flex_1().min_w(0).truncate().text_size(T(11)).text_color(DIM).child(where))
          .child(div().flex_none().max_w(S(wide * 0.5)).truncate().text_size(T(11)).text_color(detail ? PARCH : color).child(detail ?? WORD[act.status] ?? "")),
      );
    }

    for (const [key, kid] of this.kids) {
      const w = along(kid.move, now), table = GARZONE.props[kid.prop];
      const seq = w.moving ? (w.left ? table.walkL : table.walk) : table.work;
      const x = now >= kid.move.t0 ? kid.move.to : kid.move.from;
      const frame = table.row * GARZONE.cols + (w.moving || seen(x - GARZONE.gw / 2, GARZONE.gw) ? step(seq, 0) : seq[0][0]);
      const el = walker(cut(`ki-${key}`, `garzone-${kid.trade}.png`, GARZONE.cols, GARZONE.rows, GARZONE.gw, GARZONE.gh, frame, x - GARZONE.gw / 2, ROWS[kid.row] - GARZONE.foot), kid.move)
        .cursor_pointer().when(Boolean(kid.name), (e) => e.tooltip(kid.name))
        .on_click(kid.terminal ? () => run("terminal.peek", { terminal: kid.terminal }) : focus(kid.pane));
      (kid.row ? front : back).push(el);
    }

    // the mark by the door, and what did not fit
    const working = cast.filter((c) => c.a.status === "working").length, calling = cast.filter((c) => c.a.status === "blocked").length;
    const tally = demo ? "prova generale" : cast.length === 0 ? "vuota" : calling ? `${calling} ti chiama` : working ? `${working} al lavoro` : "a riposo";
    plaques.push(
      h_flex().id("mark").absolute().left(U(2)).top(U(PLAQUE)).h(S(PLAQUE_H)).px(T(6)).gap(T(6)).items_center().bg("#1c120bd9").border(T(1)).border_color(demo ? GILT : "#7a5a2a")
        .cursor_pointer().hover((s) => s.bg("#3a2616f2")).tooltip(demo ? "End the rehearsal" : "Prova generale: a rehearsal with the full cast")
        .on_click((_e, cx) => {
          this.rehearse();
          cx.notify();
        })
        .child(image(`${ART}/giglio.png`).w(T(11)).h(T(12)).flex_none())
        .child(div().font_family("Cinzel").font_weight(700).text_size(T(11.5)).text_color(GOLD).child("MAGNANI OFFICINA"))
        .child(div().text_size(T(11)).text_color(calling ? t.blocked : DIM).child(tally)),
    );
    // Who is further along the wall than the window shows, either way: a count at that
    // edge, a dot for each one's state. It stays put while the room moves under it.
    const edge = (side, out) => {
      if (out.length === 0) return;
      const left = side === "left", hot = out.some((c) => c.a.status === "blocked");
      const names = out.map((c) => (c.trade === "artigiano" ? clean(c.a.program?.name, 24) ?? TITLE.artigiano : TITLE[c.trade])).join(", ");
      const arrow = div().flex_none().font_weight(700).text_size(T(14)).text_color(GILT).child(left ? "\u2039" : "\u203a");
      const count = div().flex_none().font_family("Cinzel").font_weight(700).text_size(T(11.5)).text_color(hot ? t.blocked : GOLD).child(String(out.length));
      const dots = out.slice(0, 6).map((c) => div().flex_none().w(T(6)).h(T(6)).rounded(T(3)).bg(t[c.a.status] ?? DIM));
      const el = h_flex().id(`edge-${side}`).absolute().top(H - tall + U(PLAQUE)).h(S(PLAQUE_H)).px(T(7)).gap(T(5)).items_center()
        .bg("#1c120bf2").border(T(1)).border_color(hot ? t.blocked : GILT)
        .cursor_pointer().hover((s) => s.bg("#3a2616f2"))
        .tooltip(`${names}  \u00b7  roll the wheel over the room, or click`)
        .on_click((_e, cx) => {
          if (this.pan((left ? -1 : 1) * this.page())) cx.notify();
        })
        .children(left ? [arrow, count, ...dots] : [...dots, count, arrow]);
      hud.push(left ? el.left(T(6)) : el.right(T(6)));
    };
    const middle = (i) => lay.xs[i] + STATION.sw / 2;
    edge("left", cast.filter((_c, i) => middle(i) < off));
    edge("right", cast.filter((_c, i) => middle(i) > off + W));
    if (cast.length === 0) {
      plaques.push(
        div().id("empty").absolute().left(U(LEFT + 6)).top(U(30)).px(T(10)).py(T(6)).bg("#1c120bd9").border(T(1)).border_color("#7a5a2a")
          .text_size(T(12)).text_color(PARCH).child("L'officina è vuota. Start an agent and a master walks in."),
      );
    }

    this.timer?.cancel();
    this.timer = Number.isFinite(next)
      ? cx.timer.after(Math.max(16, next - now), (cx) => {
          this.timer = null;
          cx.notify();
        })
      : null;

    return div().id("officina").relative().size_full().overflow_hidden().bg(BEAM)
      .on_size_change((size, cx) => {
        this.fit(size, ROOM.th * K, z);
        if (this.size && Math.abs(this.size.width - size.width) < 0.01 && Math.abs(this.size.height - size.height) < 0.01) return;
        this.size = size;
        cx.notify();
      })
      // The wheel walks along the wall, up-and-down or sideways alike: a line of the wheel
      // is a fixed step, a trackpad's pixels move the room by as much.
      .on_scroll_wheel((e, cx) => {
        const turn = (p) => {
          const x = Number(p?.x) || 0, y = Number(p?.y) || 0;
          return Math.abs(x) > Math.abs(y) ? x : y;
        };
        if (this.pan(e.delta_lines ? -turn(e.delta_lines) * NOTCH : -turn(e.delta) / K)) cx.notify();
      })
      .child(
        div().id("room").absolute().left(off === 0 ? 0 : U(-off)).top(H - tall).w(S(span + 1)).h(S(ROOM.th)).transition("left", 160)
          .children([...room, ...stations, ...back, ...mid, ...front, ...signs, ...plaques]),
      )
      .children(hud);
  }
}
