#!/usr/bin/env node
// The hook for L'Officina (a Herdr layout). One file for three agents:
// Claude Code, Codex (OpenAI) and Cursor all call it on session, tool and
// sub-agent events, each in its own dialect, and it writes what is happening
// into small files the officina mod reads:
//
//   <herdr home>/data/officina/sessions/<terminal id>/main.json     the session that owns the terminal
//   .../tool.json                                                    the tool in its hand
//   .../sub-<id>.json                                                one per live sub-agent
//   .../pending-<tool use id>.json                                   an errand given, not yet taken up
//
// A sub-agent is either one the agent runs inside its own session, or a whole second
// session started from inside the first, in the same terminal (`claude --agent scultore -p ...`
// or `codex exec ...` from a shell call): the orchestrated kind. Both get a sub-<id>.json;
// the second kind is told apart by its process, not by anything it says.
//
// It opens no connection and reads nothing but its own files and the names of the
// processes above it. Outside a Herdr terminal (no HC_TERMINAL_ID) it writes nothing.
// What it keeps of a tool call: the tool's name and one short word of its target
// (a file's name, a command's first line, a search pattern, a URL's host).
// It prints nothing, except to Cursor, which waits for an answer: there it prints `{}`,
// which decides nothing.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ID = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
// Control and text-direction characters, built from code points so no editor can mangle them.
const BAD = new RegExp(`[${[[0, 0x1f], [0x7f, 0x9f], [0x2028, 0x2029], [0x202a, 0x202e], [0x2066, 0x2069]].map((r) => r.map((n) => "\\u" + n.toString(16).padStart(4, "0")).join("-")).join("")}]`, "g");
// Claude Code and Codex name their events alike; Cursor has its own names for the same moments.
const EVENTS = {
  sessionstart: "SessionStart", sessionend: "SessionEnd", userpromptsubmit: "UserPromptSubmit", beforesubmitprompt: "UserPromptSubmit",
  pretooluse: "PreToolUse", posttooluse: "PostToolUse", posttoolusefailure: "PostToolUse",
  subagentstart: "SubagentStart", subagentstop: "SubagentStop", stop: "Stop", stopfailure: "Stop",
};
// The tools that send a sub-agent out, in each dialect.
const ERRAND = /^(agent|task|spawn_agent)$/i;

/** One clean line: no control or bidi characters, capped. */
function text(value, max) {
  if (typeof value !== "string") return null;
  const s = value.replace(BAD, " ").replace(/\s+/g, " ").trim();
  return s === "" ? null : [...s].slice(0, max).join("");
}
const safe = (value) => (typeof value === "string" && value !== "" ? value.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 64) : null);

/** The one word worth showing for a tool call. */
function target(input) {
  if (input === null || typeof input !== "object") return null;
  const file = input.file_path ?? input.notebook_path ?? input.path ?? input.target_file;
  if (typeof file === "string" && file !== "") return text(path.basename(file), 40);
  // Codex sends a command as words, often wrapped: ["bash", "-lc", "rg foo"].
  let command = input.command ?? input.cmd;
  if (Array.isArray(command)) command = /(^|\/)(ba|z|da|fi)?sh$/.test(String(command[0])) && String(command[1] ?? "").startsWith("-") ? command[2] : command.join(" ");
  if (typeof command === "string") return text(command.split("\n")[0], 40);
  // a patch names the file it touches
  const patch = input.patch ?? input.input;
  if (typeof patch === "string") {
    const m = /\*\*\* (?:Update|Add|Delete) File: (.+)/.exec(patch);
    if (m) return text(path.basename(m[1].trim()), 40);
  }
  if (typeof input.pattern === "string") return text(input.pattern, 40);
  if (typeof input.url === "string") {
    try {
      return text(new URL(input.url).hostname, 40);
    } catch {
      return null;
    }
  }
  return text(input.query ?? input.description ?? input.task_name ?? input.skill ?? input.subject, 40);
}

/** Which agent a command line is, if any. `wrapper`: a script that only launches the real one. */
function agentKind(args) {
  const first = path.basename(args[0] ?? "");
  if (/^claude(\.exe)?$/.test(first)) return { kind: "claude", wrapper: false };
  if (/^codex(\.exe)?$/.test(first)) return { kind: "codex", wrapper: false };
  if (/^cursor-agent(\.exe)?$/.test(first)) return { kind: "cursor", wrapper: false };
  if (!/^(node|bun)(\.exe)?$/.test(first)) return null;
  const script = args.slice(1, 5).join(" ");
  if (/claude-code|[\\/]claude(\.js)?(\s|$)/.test(script)) return { kind: "claude", wrapper: true };
  if (/@openai[\\/]codex|[\\/]codex(\.js)?(\s|$)/.test(script)) return { kind: "codex", wrapper: true };
  if (/cursor-agent/.test(script)) return { kind: "cursor", wrapper: true };
  return null;
}

/** The agent sessions above this hook, nearest first, each by its process id. */
function sessionsAbove() {
  // For tests: the pids to assume, nearest first.
  if (process.env.OFFICINA_CLAUDE_CHAIN !== undefined) return process.env.OFFICINA_CLAUDE_CHAIN.split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0);
  let table = null;
  const info = (pid) => {
    try {
      const stat = fs.readFileSync(`/proc/${pid}/stat`, "utf8");
      const ppid = Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[1]);
      return { ppid, args: fs.readFileSync(`/proc/${pid}/cmdline`, "utf8").split("\0").filter(Boolean) };
    } catch {
      // no /proc here (macOS): ask ps once for the whole table
    }
    if (table === null) {
      table = new Map();
      try {
        for (const line of execFileSync("ps", ["-A", "-o", "pid=,ppid=,args="], { encoding: "utf8", timeout: 3000 }).split("\n")) {
          const m = /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(line);
          if (m) table.set(Number(m[1]), { ppid: Number(m[2]), args: m[3].split(" ") });
        }
      } catch {
        // no ps either: nobody above us can be named
      }
    }
    return table.get(pid) ?? null;
  };
  const out = [];
  let last = null;   // the session counted last: its kind, and the parent of its process
  for (let pid = process.ppid, n = 0; pid > 1 && n < 32; n++) {
    const p = info(pid);
    if (!p) break;
    const found = agentKind(p.args);
    // `node codex.js` and the `codex` it starts are one session, not two.
    const sameSession = found && found.wrapper && last && last.kind === found.kind && last.ppid === pid;
    if (found && !sameSession) out.push(pid);
    if (found) last = { kind: found.kind, ppid: p.ppid };
    pid = p.ppid;
  }
  return out;
}

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}

function main() {
  let e;
  try {
    e = JSON.parse(fs.readFileSync(0, "utf8"));
  } catch {
    return;
  }
  if (e === null || typeof e !== "object") return;
  const cursor = e.cursor_version !== undefined;
  // Cursor waits for its hooks and reads their answer: an empty object decides nothing.
  if (cursor) process.stdout.write("{}");
  // Debugging aid: OFFICINA_TAP=<file> keeps a copy of every raw event, to see what an agent really sends.
  if (process.env.OFFICINA_TAP) fs.appendFileSync(process.env.OFFICINA_TAP, `${JSON.stringify({ argv: process.argv.slice(2), e })}\n`);
  const id = process.env.HC_TERMINAL_ID ?? "";
  if (!ID.test(id)) return;
  const event = EVENTS[String(e.hook_event_name ?? "").toLowerCase()];
  if (!event) return;

  const home = process.env.HERDR_APP_HOME || path.join(os.homedir(), ".config/herdr-app");
  const dir = path.join(process.env.OFFICINA_SESSIONS || path.join(home, "data/officina/sessions"), id);
  const at = Date.now();
  const file = (name) => path.join(dir, name);
  const read = (name) => {
    try {
      const data = JSON.parse(fs.readFileSync(file(name), "utf8"));
      return data !== null && typeof data === "object" ? data : null;
    } catch {
      return null;
    }
  };
  const write = (name, data) => {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    const tmp = file(`.${name}.${process.pid}.tmp`);
    fs.writeFileSync(tmp, JSON.stringify(data), { mode: 0o600 });
    fs.renameSync(tmp, file(name));
  };
  const drop = (name) => {
    try {
      fs.unlinkSync(file(name));
    } catch {
      // already gone
    }
  };
  const list = () => {
    try {
      return fs.readdirSync(dir).filter((n) => n.endsWith(".json"));
    } catch {
      return [];
    }
  };
  /** A sub-agent's file goes, and with it the files of those it had sent out itself. */
  const dismiss = (sub) => {
    drop(`sub-${sub}.json`);
    for (const name of list()) if (name.startsWith("sub-") && read(name)?.of === sub) drop(name);
  };

  // ---- whose event is this
  const above = sessionsAbove();
  const me = above[0] ?? null;                 // the agent process the event came from
  let owner = read("main.json");
  // A session inside another one's shell call, or beside one that still holds the terminal: orchestrated.
  const nested = above.length >= 2 || (me !== null && Number.isInteger(owner?.pid) && owner.pid !== me && alive(owner.pid));
  const session = nested ? `n${me}` : null;    // its sub id
  // Inside a sub-agent the event says so; Cursor says it by the sub-agent's own conversation.
  let agent = safe(e.agent_id ?? e.subagent_id);
  const talk = cursor && !agent ? safe(e.conversation_id) : null;
  if (talk && fs.existsSync(file(`sub-${talk}.json`))) agent = talk;
  const who = agent ?? session;                // the sub this event is about; null: the owner itself
  const of = agent && nested ? session : null; // a sub-agent of an orchestrated session belongs to it
  const type = text(e.agent_type ?? e.subagent_type, 40);
  const use = safe(e.tool_use_id ?? e.tool_call_id);

  // Orchestrated sessions whose process is gone never said goodbye: clear them out.
  for (const name of list()) {
    if (!name.startsWith("sub-n")) continue;
    const gone = read(name);
    if (Number.isInteger(gone?.pid) && !alive(gone.pid)) dismiss(name.slice(4, -5));
  }

  /** The owner's card: which process holds the terminal, and the agent it runs as (`--agent`). */
  const sign = (fresh = false) => {
    if (nested || agent) return;
    const role = type ?? (fresh ? null : owner?.role ?? null);
    if (!fresh && owner && owner.pid === me && owner.role === role) return;
    owner = { v: 1, session: text(e.session_id ?? e.conversation_id, 80), pid: me, role, at };
    write("main.json", owner);
  };
  /** A sub's card, made if this is the first we hear of it. */
  const card = () => read(`sub-${who}.json`) ?? { type, label: null, ...(agent ? {} : { nested: true, pid: me }), ...(of ? { of } : {}), startedAt: at, at };
  const forget = (prefix, mine) => {
    for (const name of list()) if (name.startsWith(prefix) && (read(name)?.of ?? null) === mine) drop(name);
  };

  switch (event) {
    case "SessionStart":
      if (nested) {
        write(`sub-${session}.json`, { type, label: null, nested: true, pid: me, startedAt: at, at });
      } else {
        for (const name of list()) drop(name);
        sign(true);
      }
      break;
    case "SessionEnd":
      if (nested) {
        dismiss(session);
        forget("pending-", session);
      } else {
        for (const name of list()) drop(name);
        try {
          fs.rmdirSync(dir);
        } catch {
          // not empty, or never made
        }
      }
      break;
    case "UserPromptSubmit":
    case "Stop":
      if (agent) break;   // a sub-agent's own stop is its SubagentStop
      if (nested) {
        const mine = card();
        write(`sub-${session}.json`, { ...mine, type: mine.type ?? type, tool: null, at });
      } else {
        if (event === "UserPromptSubmit") sign();
        drop("tool.json");
      }
      forget("pending-", session);
      break;
    case "PreToolUse": {
      const name = text(e.tool_name, 80);
      if (!name) break;
      const tool = { name, target: target(e.tool_input), id: use, running: true, at };
      if (who) {
        const mine = card();
        write(`sub-${who}.json`, { ...mine, type: mine.type ?? type, tool, at });
      } else {
        sign();
        write("tool.json", tool);
      }
      // An errand: remember what was asked, for whoever takes it up.
      if (!agent && ERRAND.test(name) && use) {
        const input = e.tool_input ?? {};
        write(`pending-${use}.json`, {
          type: text(input.subagent_type ?? input.agent_type ?? input.role, 40),
          label: text(input.name, 60) ?? text(input.description, 60) ?? text(input.task_name, 60),
          of: session, at,
        });
      }
      break;
    }
    case "PostToolUse": {
      if (who) {
        const mine = read(`sub-${who}.json`);
        if (mine?.tool && mine.tool.id === use) write(`sub-${who}.json`, { ...mine, tool: { ...mine.tool, running: false, endedAt: at }, at });
      } else {
        const tool = read("tool.json");
        if (tool && tool.id === use) write("tool.json", { ...tool, running: false, endedAt: at });
      }
      break;
    }
    case "SubagentStart": {
      if (!agent) break;
      const waiting = list().filter((n) => n.startsWith("pending-")).map((n) => ({ n, d: read(n) })).filter((p) => p.d && (p.d.of ?? null) === session).sort((a, b) => (a.d.at ?? 0) - (b.d.at ?? 0));
      const mine = waiting.find((p) => !p.d.type || !type || p.d.type === type) ?? null;
      if (mine) drop(mine.n);
      // told twice (two hook files naming this script), the second telling must not undo the first
      const known = read(`sub-${agent}.json`);
      write(`sub-${agent}.json`, {
        type: type ?? known?.type ?? null,
        label: mine?.d.label ?? text(e.task, 60) ?? text(e.description, 60) ?? known?.label ?? null,
        ...(of ? { of } : {}), startedAt: known?.startedAt ?? at, at,
      });
      break;
    }
    case "SubagentStop":
      if (agent) dismiss(agent);
      break;
    default:
      break;
  }
}

try {
  main();
} catch {
  // A hook must never disturb the session.
}
