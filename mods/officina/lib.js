// Pure helpers for the officina: no herdr, no gpui-kit, so node can load and test them.

export const TRADES = ["pittore", "scultore", "ingegnere", "inventore"];
const ALIASES = { painter: "pittore", pintor: "pittore", sculptor: "scultore", escultor: "scultore", engineer: "ingegnere", engenheiro: "ingegnere", inventor: "inventore" };

/** Where each master stands, measured from the left edge of his station (art px). */
export const STAND = { pittore: -2, scultore: 0, ingegnere: -4, inventore: 1, artigiano: 5 };
export const TITLE = { pittore: "Pittore", scultore: "Scultore", ingegnere: "Ingegnere", inventore: "Inventore", artigiano: "Artigiano" };

/** A trade named anywhere in `text` ("claude --agent pittore", a tab called "Scultore: wave 4"). */
export function tradeIn(text) {
  if (typeof text !== "string") return null;
  const s = text.toLowerCase();
  for (const t of TRADES) if (s.includes(t)) return t;
  for (const [word, t] of Object.entries(ALIASES)) if (new RegExp(`\\b${word}\\b`).test(s)) return t;
  return null;
}

/**
 * Which master an agent is. First match wins: the terminal's `officina.role` label, what the
 * hook bridge saw (`--agent <name>`), the terminal's command line, then the names people gave
 * (roles.json by tab or space name, the tab's name, the pane's title). Anyone else is an artigiano.
 */
export function tradeOf({ label, bridge, argv, names, roles }) {
  const direct = tradeIn(label) ?? tradeIn(bridge);
  if (direct) return direct;
  if (Array.isArray(argv)) {
    const i = argv.findIndex((a) => a === "--agent" || a === "-a");
    const named = tradeIn(i >= 0 ? argv[i + 1] : argv.find((a) => typeof a === "string" && a.startsWith("--agent="))) ?? tradeIn(argv.join(" "));
    if (named) return named;
  }
  if (roles && typeof roles === "object" && !Array.isArray(roles)) {
    for (const n of names ?? []) {
      if (typeof n !== "string") continue;
      const hit = Object.keys(roles).find((k) => k.trim().toLowerCase() === n.trim().toLowerCase());
      const t = hit ? tradeIn(String(roles[hit])) ?? (String(roles[hit]).toLowerCase() === "artigiano" ? "artigiano" : null) : null;
      if (t) return t;
    }
  }
  for (const n of names ?? []) { const t = tradeIn(n); if (t) return t; }
  return "artigiano";
}

/** A small stable number from a string: the same agent always gets the same coat. */
export function hash(s) {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** What an apprentice carries, from what he was sent to do. */
export function propFor(trade, text) {
  const s = String(text ?? "").toLowerCase();
  const rules = [
    [/avversar|adversar|advers|critic|red.?team|attack|devil/, "sword"],
    [/astrolab|research|pesquis|web|scholar|reddit|search the/, "astrolabe"],
    [/brush|pennell|pincel|paint|style|css|component/, "bucket"],
    [/canva|perf|compat|browser|screenshot|visual/, "canvas"],
    [/scrib|scribe|writer|doc|legacy|explain|graph|summar|plan/, "scroll"],
    [/cinzel|chisel|scalpell|lane|implement|coder|backend/, "chisel"],
    [/squadra|audit|review|quality|security|owasp|lint|coupling|test|verif/, "square"],
    [/explore|find|grep|scout|locate|claude-code-guide/, "lantern"],
    [/general|worker|fork|task|shell|default/, "crate"],
  ];
  for (const [re, prop] of rules) if (re.test(s)) return prop;
  return { pittore: "bucket", scultore: "chisel", ingegnere: "square", inventore: "astrolabe" }[trade] ?? "crate";
}

const SKIP = new Set(["cd", "export", "source", "set", "env", "time", "sudo", "nohup", "timeout"]);
const READS = new Set(["cat", "head", "tail", "sed", "nl", "less", "more", "bat", "wc", "awk", "jq", "stat", "file", "diff", "cut", "sort", "uniq"]);
const FINDS = new Set(["rg", "grep", "ag", "ack", "find", "fd", "ls", "tree", "locate", "which"]);
const FETCHES = new Set(["curl", "wget", "http", "gh"]);
const GIT_LOOKS = new Set(["status", "log", "diff", "show", "grep", "blame", "branch", "ls-files", "rev-parse"]);

/**
 * What a shell command mostly is: "read", "search", "web" or "run". Codex does all its
 * reading and searching through the shell, so this is what keeps its master from only
 * ever watching an hourglass.
 */
export function shellKind(command) {
  if (typeof command !== "string") return "run";
  const line = command.replace(/^\s*(?:\S*\/)?(?:ba|z|da|fi)?sh\s+-\w+\s+/, "").replace(/^["']/, "");
  for (const part of line.split(/&&|\|\||[;|]/)) {
    const words = part.trim().split(/\s+/).filter((w) => w !== "" && !/^\w+=/.test(w));
    const word = (words[0] ?? "").split("/").pop();
    if (word === "" || SKIP.has(word)) continue;
    if (word === "git") return GIT_LOOKS.has(words[1] ?? "") ? "search" : "run";
    return READS.has(word) ? "read" : FINDS.has(word) ? "search" : FETCHES.has(word) ? "web" : "run";
  }
  return "run";
}

/**
 * How a tool shows: which animation the master plays and which sign floats over him.
 * The same few gestures for three agents' names for things: Claude Code (Read, Edit, Bash,
 * Agent...), Codex (Bash, apply_patch, update_plan, spawn_agent...) and Cursor (Read, Write,
 * Shell, Grep, Delete, Task, MCP:...).
 */
export function toolShow(name, target) {
  const k = String(name ?? "").toLowerCase();
  if (k.startsWith("mcp__") || k.startsWith("mcp:")) return { anim: "run", sign: "key" };
  if (/^(bash|shell|bashoutput|killshell|powershell|monitor|exec_command|local_shell|shell_command|unified_exec|run_terminal_cmd|terminal)$/.test(k)) {
    const kind = shellKind(target);
    return kind === "run" ? { anim: "run", sign: "run" } : { anim: "study", sign: kind };
  }
  if (/todo|plan|^task(create|update|list|get|stop|output)$|askuser|question/.test(k)) return { anim: "think", sign: "list" };
  if (/^(agent|task|workflow|sendmessage|spawn_agent|send_input|wait_agent|close_agent|resume_agent)$/.test(k)) return { anim: "call", sign: "agent" };
  if (/web|fetch|browser|url/.test(k)) return { anim: "study", sign: "web" };
  if (/edit|write|patch|replace|delete|create/.test(k)) return { anim: "craft", sign: "edit" };
  if (/grep|glob|search|find|^ls$|list_dir|codebase/.test(k)) return { anim: "study", sign: "search" };
  if (/read|view|open|skill/.test(k)) return { anim: "study", sign: "read" };
  return { anim: "craft", sign: "key" };
}

/** A tool's name as people say it: mcp__server__do_thing and MCP:do_thing -> "do thing". */
export function toolLabel(tool) {
  if (!tool || typeof tool.name !== "string") return null;
  const mcp = tool.name.startsWith("mcp__") ? tool.name.split("__").slice(2).join(" ") || tool.name.split("__")[1] : /^mcp:/i.test(tool.name) ? tool.name.slice(4) : null;
  const name = mcp === null ? tool.name : mcp.replace(/_/g, " ");
  const target = clean(tool.target, 40);
  return target ? `${name} · ${target}` : name;
}

// Control and text-direction characters, built from code points so no editor can mangle them.
const BAD = new RegExp(`[${[[0, 0x1f], [0x7f, 0x9f], [0x2028, 0x2029], [0x202a, 0x202e], [0x2066, 0x2069]].map((r) => r.map((n) => "\\u" + n.toString(16).padStart(4, "0")).join("-")).join("")}]`, "g");
/** Text from outside (a hook wrote it): no control or bidi characters, one line, capped. */
export function clean(value, max = 80) {
  if (typeof value !== "string") return null;
  const s = value.replace(BAD, " ").replace(/\s+/g, " ").trim();
  return s === "" ? null : [...s].slice(0, max).join("");
}

/** Which step of `seq` ([[frame, ms], ...]) shows after `elapsed` ms, and how long until the next. */
export function frameAt(seq, elapsed) {
  const total = seq.reduce((n, s) => n + s[1], 0);
  let t = ((elapsed % total) + total) % total;
  for (const [frame, ms] of seq) {
    if (t < ms) return { frame, wait: ms - t };
    t -= ms;
  }
  return { frame: seq[0][0], wait: seq[0][1] };
}

/** A walk from one x to another: where it is at `now`, whether it is still under way, which way it faces. */
export function along(move, now) {
  if (!move) return { x: 0, moving: false, left: false };
  const k = move.dur <= 0 ? 1 : Math.min(1, Math.max(0, (now - move.t0) / move.dur));
  return { x: move.from + (move.to - move.from) * k, moving: k < 1 && now >= move.t0, left: move.to < move.from, waiting: now < move.t0 };
}

/** Local terminal ids only ("t7"): the bridge writes one folder per id, and ids become paths. */
export const LOCAL_ID = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

/**
 * Lays the stations along the wall. `left`..`right` is the free stretch of floor (art px).
 * Returns the x of each station and how many did not fit.
 */
export function layoutStations(count, left, right, width = 46, min = 58, max = 112) {
  const room = Math.max(0, right - left);
  const fit = Math.max(0, Math.min(count, Math.floor(room / min)));
  if (fit === 0) return { xs: [], hidden: count, slot: 0 };
  const slot = Math.min(max, room / fit);
  const start = left + (room - slot * fit) / 2;
  const xs = Array.from({ length: fit }, (_, i) => Math.round(start + (i + 1) * slot - width - 2));
  return { xs, hidden: count - fit, slot };
}

/**
 * The whole wall, for a window `view` art px wide: every station gets a place. While they
 * fit, the room is as wide as the window (the hearth goes before anyone is squeezed out);
 * past that the room grows, hearth and all, and the window scrolls along it.
 */
export function layoutWall(count, left, view, hearth, min = 58, cosy = 68) {
  const end = 4;
  if (count * min <= view - hearth - end - left) return { ...layoutStations(count, left, view - hearth - end), width: view, hearth: view > 260 };
  if (count * min <= view - end - left) return { ...layoutStations(count, left, view - end), width: view, hearth: false };
  const width = left + count * cosy + hearth + end;
  return { ...layoutStations(count, left, width - hearth - end, 46, cosy, cosy), width, hearth: true };
}

/**
 * A sub-agent that is itself one of the four masters, or null: by its type ("pittore",
 * "plugin:scultore"), or, when the type says nothing (a general-purpose agent), by the name
 * it was given, if that opens with a trade ("Scultore: wave 4").
 */
export function subTrade(type, label) {
  if (typeof type === "string") {
    const name = type.trim().toLowerCase().split(/[:/]/).pop();
    if (TRADES.includes(name)) return name;
  }
  const lead = typeof label === "string" ? /^[^A-Za-z]*([A-Za-z]+)(?![A-Za-z])/.exec(label)?.[1].toLowerCase() : null;
  return TRADES.includes(lead) ? lead : null;
}

/** "wsl/t7" is terminal t7 on the machine wsl; "t7" is on this one (machine null). */
export function addressOf(address) {
  if (typeof address !== "string") return null;
  const cut = address.lastIndexOf("/");
  const machine = cut < 0 ? null : address.slice(0, cut), id = address.slice(cut + 1);
  return machine !== "" && LOCAL_ID.test(id) ? { machine, id } : null;
}

/**
 * What the hook wrote on another machine, asked for in one go: `sh -c DUMP officina t7 t9`
 * prints that machine's clock, then every file of those terminals, each after a line naming
 * it. The hook writes one line of JSON per file, so a file is always the line after its name.
 */
export const DUMP = [
  'printf "@@ now %s\\n" "$(date +%s%N)"',
  'cd "${OFFICINA_SESSIONS:-${HERDR_APP_HOME:-$HOME/.config/herdr-app}/data/officina/sessions}" 2>/dev/null || exit 0',
  'for id in "$@"; do for f in "$id"/main.json "$id"/tool.json "$id"/sub-*.json; do',
  '  if [ -f "$f" ]; then printf "\\n@@ %s\\n" "$f"; cat "$f"; fi',
  "done; done",
].join("\n");

/**
 * DUMP's output: `sessions`, a Map from terminal id to { main, tool, subs } (null: nothing
 * written for it), and `now`, that machine's clock in ms (null if it did not say).
 */
export function parseDump(text, ids) {
  const sessions = new Map(ids.map((id) => [id, null]));
  const lines = String(text ?? "").split("\n");
  // nanoseconds where `date` knows %N, whole seconds (taken at their middle) where it does not
  const said = /^@@ now (\d{10,})/.exec(lines[0])?.[1] ?? null;
  const now = said === null ? null : said.length >= 16 ? Number(said.slice(0, -6)) : Number(said) * 1000 + 500;
  for (let i = 0; i + 1 < lines.length; i++) {
    const m = /^@@ ([A-Za-z0-9][A-Za-z0-9_-]*)\/(main|tool|sub-[A-Za-z0-9_-]+)\.json$/.exec(lines[i]);
    if (!m || !sessions.has(m[1])) continue;
    const session = sessions.get(m[1]) ?? { main: null, tool: null, subs: [] };
    sessions.set(m[1], session);
    let data;
    try {
      data = JSON.parse(lines[i + 1]);
    } catch {
      continue;
    }
    if (data === null || typeof data !== "object" || Array.isArray(data)) continue;
    if (m[2] === "main" || m[2] === "tool") session[m[2]] = data;
    else session.subs.push({ ...data, id: m[2].slice(4) });
  }
  return { sessions, now };
}

const TIMES = new Set(["at", "startedAt", "endedAt"]);
/** The same thing with every time in it moved by `ms`: another machine's clock is not this one's. */
export function shiftTimes(value, ms) {
  if (Array.isArray(value)) return value.map((v) => shiftTimes(v, ms));
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, TIMES.has(k) && typeof v === "number" ? v + ms : shiftTimes(v, ms)]));
}

/**
 * The dress rehearsal: a full cast on a 66-second loop, so the room can be seen (and its
 * picture taken) without agents at work. Returns what agents() and the hook bridge would:
 * an Ingegnere who sets Scultore and Pittore to work in the background, and an Inventore
 * on his own. Their work runs six times faster than the clock, so each piece is finished.
 */
export function rehearsal(ms, now) {
  const LOOP = 66, s = (ms / 1000) % LOOP;
  const within = (a, b) => s >= a && s < b;
  const turn = (tools, from) => tools[Math.floor((s - from) / 3) % tools.length];
  const hand = (tool) => (tool ? { name: tool[0], target: tool[1], running: true, at: now } : null);
  const heads = [
    { n: 1, role: "ingegnere", where: "quality gate", from: 0, to: 64, status: s < 50 ? "working" : s < 60 ? "done" : "idle",
      tools: [["Bash", "check.sh --stage lint"], ["Agent", "scultore: wave 12"], ["Read", "report.json"], ["Grep", "TODO|FIXME"], ["Edit", "auth.ts"], ["Bash", "gitleaks detect"]],
      subs: [
        { id: "s", type: "scultore", from: 4, to: 40, tools: [["Read", "implementation.md"], ["Write", "user_test.go"], ["Bash", "go test ./..."], ["Edit", "handler.go"]] },
        { id: "p", type: "pittore", from: 8, to: 46, tools: [["Read", "MASTER.md"], ["Edit", "Hero.vue"], ["Edit", "tokens.css"], ["Bash", "npm run build"]] },
        { id: "c1", type: "cinzel", label: "cinzel: lane A", of: "s", from: 10, to: 30 },
        { id: "b1", type: "brush", label: "brush: hero section", of: "p", from: 13, to: 34 },
        { id: "b2", type: "canva", label: "canva: Safari and Firefox", of: "p", from: 15, to: 34 },
        { id: "q", type: "squadra", label: "squadra: owasp-audit", from: 16, to: 36 },
      ] },
    { n: 2, role: "inventore", where: "scuola · schizzo", from: 10, to: 64, status: s < 30 ? "working" : s < 38 ? "blocked" : s < 54 ? "working" : "done",
      tools: [["WebSearch", "local-first sync"], ["WebFetch", "reddit.com"], null, ["Agent", "avversario: lens 3"], ["Write", "Schizzo.md"], null],
      subs: [
        { id: "a", type: "astrolabio", label: "astrolabio: community evidence", from: 16, to: 40 },
        { id: "v", type: "avversario", label: "avversario: lens 3", from: 20, to: 44 },
      ] },
  ].filter((c) => within(c.from, c.to));
  const agents = [], bridge = {};
  for (const c of heads) {
    const address = `prova-${c.n}`, working = c.status === "working";
    agents.push({ address, pane: null, space: null, tab: null, space_name: c.where, tab_name: "1", status: c.status, focused: c.n === 1, program: { name: "Claude Code" }, title: "", working_since: working ? now - (s - c.from) * 6000 : null });
    bridge[address] = {
      main: { role: c.role },
      tool: working ? hand(turn(c.tools, c.from)) : null,
      subs: c.subs.filter((x) => within(x.from, x.to)).map((x) => ({ id: x.id, type: x.type, label: x.label ?? null, of: x.of ?? null, startedAt: now - (s - x.from) * 6000, at: now, tool: x.tools ? hand(turn(x.tools, x.from)) : null })),
    };
  }
  return { agents, bridge };
}
