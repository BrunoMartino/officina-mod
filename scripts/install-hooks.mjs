#!/usr/bin/env node
// Connects the officina's hook to the agents on this machine: Claude Code, Codex and Cursor.
//
//   node scripts/install-hooks.mjs                 connect every agent whose config folder exists
//   node scripts/install-hooks.mjs claude codex    only the ones named (claude, codex, cursor)
//   node scripts/install-hooks.mjs --remove        disconnect (all, or the ones named)
//   node scripts/install-hooks.mjs --print         only show what would be added
//
// It edits one file per agent, keeps a dated copy beside it first, and touches nothing
// but its own entries:
//
//   Claude Code   ~/.claude/settings.json   (or $CLAUDE_CONFIG_DIR)
//   Codex         ~/.codex/hooks.json       (or $CODEX_HOME)   then trust them once with /hooks in Codex
//   Cursor        ~/.cursor/hooks.json
//
// The hook itself is mods/officina/hook/officina-hook.mjs in the Herdr app's home:
// run scripts/install.sh before this. Sessions already open keep their old hooks;
// the ones you start afterwards report to the officina.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const MARK = "officina-hook.mjs";

/** The app's home. Under WSL the app is a Windows program, and its home is in the Windows profile. */
function appHome() {
  if (process.env.HERDR_APP_HOME) return process.env.HERDR_APP_HOME;
  const own = path.join(os.homedir(), ".config/herdr-app");
  // the app writes AGENTS.md into its home on every start; the hook's data/ folder alone is not one
  if (fs.existsSync(path.join(own, "AGENTS.md")) || process.platform !== "linux") return own;
  try {
    const quiet = { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 5000 };
    const profile = execFileSync("cmd.exe", ["/c", "echo %USERPROFILE%"], { ...quiet, cwd: "/mnt/c" }).trim();
    const there = path.join(execFileSync("wslpath", [profile], quiet).trim(), ".config/herdr-app");
    if (fs.existsSync(path.join(there, "AGENTS.md"))) return there;
  } catch {
    // not WSL
  }
  return own;
}
const home = appHome();
const script = path.join(home, "mods/officina/hook", MARK);
const command = `node "${script}"`;
const mine = (text) => typeof text === "string" && text.includes(MARK);
const TOOL_EVENTS = new Set(["PreToolUse", "PostToolUse", "PostToolUseFailure"]);

// Claude Code and Codex share one shape: event -> groups -> handlers. `async`: the agent does
// not wait for the hook, so it can never slow a tool call down.
const grouped = (events, timeout) => ({
  events,
  entry: (event) => ({ ...(TOOL_EVENTS.has(event) ? { matcher: "*" } : {}), hooks: [{ type: "command", command, async: true, ...timeout(event) }] }),
  ours: (group) => (group?.hooks ?? []).some((h) => mine(h?.command)),
});

const AGENTS = {
  claude: {
    name: "Claude Code",
    dir: process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), ".claude"),
    file: "settings.json",
    ...grouped(["SessionStart", "SessionEnd", "UserPromptSubmit", "PreToolUse", "PostToolUse", "PostToolUseFailure", "SubagentStart", "SubagentStop", "Stop"], () => ({ timeout: 10 })),
  },
  codex: {
    name: "Codex",
    dir: process.env.CODEX_HOME || path.join(os.homedir(), ".codex"),
    file: "hooks.json",
    // Codex gives SessionEnd three seconds at most; leave its timeout to Codex.
    ...grouped(["SessionStart", "SessionEnd", "UserPromptSubmit", "PreToolUse", "PostToolUse", "SubagentStart", "SubagentStop", "Stop"], (event) => (event === "SessionEnd" ? {} : { timeout: 10 })),
    after: "Codex runs a new hook only after you have looked at it: open Codex, type /hooks, and trust these entries.",
  },
  cursor: {
    name: "Cursor",
    dir: path.join(os.homedir(), ".cursor"),
    file: "hooks.json",
    // Cursor's own shape and names: event -> commands. It waits for each one; the hook answers `{}`.
    events: ["sessionStart", "sessionEnd", "beforeSubmitPrompt", "preToolUse", "postToolUse", "postToolUseFailure", "subagentStart", "subagentStop", "stop"],
    entry: () => ({ command, timeout: 5 }),
    ours: (hook) => mine(hook?.command),
    blank: { version: 1 },
  },
};

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith("--")));
const named = args.filter((a) => !a.startsWith("--"));
const unknown = [...named.filter((a) => !(a in AGENTS)), ...[...flags].filter((f) => !["--remove", "--print"].includes(f))];
if (unknown.length > 0) {
  console.error(`Not understood: ${unknown.join(", ")}. Agents: ${Object.keys(AGENTS).join(", ")}. Flags: --remove, --print.`);
  process.exit(1);
}
const remove = flags.has("--remove");
const chosen = named.length > 0 ? named : Object.keys(AGENTS).filter((key) => fs.existsSync(AGENTS[key].dir));

if (flags.has("--print")) {
  for (const key of chosen) {
    const agent = AGENTS[key];
    console.log(`# ${agent.name}: ${path.join(agent.dir, agent.file)}`);
    console.log(JSON.stringify({ ...(agent.blank ?? {}), hooks: Object.fromEntries(agent.events.map((e) => [e, [agent.entry(e)]])) }, null, 2));
  }
  process.exit(0);
}
if (!remove && !fs.existsSync(script)) {
  console.error(`The hook is not at ${script}. Run scripts/install.sh first.`);
  process.exit(1);
}
if (chosen.length === 0) console.log("No agent's config folder found (~/.claude, ~/.codex, ~/.cursor). Name one to connect it anyway.");

let failed = false;
for (const key of chosen) {
  const agent = AGENTS[key], file = path.join(agent.dir, agent.file);
  let doc = { ...(agent.blank ?? {}) };
  if (fs.existsSync(file)) {
    try {
      doc = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch (error) {
      console.error(`${agent.name}: ${file} is not valid JSON (${error.message}). Left as it is.`);
      failed = true;
      continue;
    }
    if (doc === null || typeof doc !== "object" || Array.isArray(doc)) {
      console.error(`${agent.name}: ${file} does not hold an object. Left as it is.`);
      failed = true;
      continue;
    }
  } else if (remove) {
    console.log(`${agent.name}: not connected.`);
    continue;
  }
  const before = JSON.stringify(doc);
  const hooks = doc.hooks !== null && typeof doc.hooks === "object" && !Array.isArray(doc.hooks) ? { ...doc.hooks } : {};
  for (const event of Object.keys(hooks)) {
    if (!Array.isArray(hooks[event])) continue;
    hooks[event] = hooks[event].filter((item) => !agent.ours(item));
    if (hooks[event].length === 0) delete hooks[event];
  }
  if (!remove) for (const event of agent.events) hooks[event] = [...(hooks[event] ?? []), agent.entry(event)];
  if (Object.keys(hooks).length > 0) doc.hooks = hooks;
  else delete doc.hooks;
  if (JSON.stringify(doc) === before) {
    console.log(`${agent.name}: ${remove ? "not connected." : "already connected."}`);
    continue;
  }
  fs.mkdirSync(agent.dir, { recursive: true });
  let kept = "";
  if (fs.existsSync(file)) {
    const copy = `${file}.before-officina-${new Date().toISOString().replace(/[:.]/g, "-")}`;
    fs.copyFileSync(file, copy);
    kept = ` (copy kept: ${path.basename(copy)})`;
  }
  fs.writeFileSync(file, `${JSON.stringify(doc, null, 2)}\n`);
  console.log(`${agent.name}: ${remove ? "disconnected" : "connected"} in ${file}${kept}.`);
  if (!remove && agent.after) console.log(`  ${agent.after}`);
}
if (!remove && !failed && chosen.length > 0) console.log("Sessions you start from now on report to the officina. Open ones keep their old hooks.");
process.exit(failed ? 1 : 0);
