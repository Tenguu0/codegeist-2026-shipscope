// Offline manifest + code validator for ShipScope.
// `forge lint` needs login, which is unavailable in this environment, so this
// script checks everything that can be checked without Atlassian:
// YAML parses; module keys resolve; handlers exist as exports; resources
// exist on disk; name-length limits; scope names; app.rovo metadata limits.
import { readFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { load as yamlLoad } from "js-yaml";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const fail = (msg) => errors.push(msg);

const manifest = yamlLoad(readFileSync(join(root, "manifest.yml"), "utf8"));
const mods = manifest.modules || {};

// --- top level ---
for (const k of ["modules", "permissions", "app"]) if (!manifest[k]) fail(`missing top-level ${k}`);
if (!manifest.app?.runtime?.name?.startsWith("nodejs")) fail("app.runtime must be a nodejs runtime");
if (!manifest.app?.id?.startsWith("ari:cloud:ecosystem::app/")) fail("app.id must be an app ARI");

// --- app.rovo (required from 5 Jan 2027 for rovo:mcp apps) ---
const rovo = manifest.app?.rovo;
if (!rovo) fail("missing app.rovo metadata (required for rovo:mcp)");
else {
  if (!rovo.tag || rovo.tag.length > 8) fail("app.rovo.tag must be 1-8 chars");
  if (!rovo.description || rovo.description.length > 100) fail("app.rovo.description must be 1-100 chars");
  const kwLen = (rovo.keywords || []).reduce((n, k) => n + String(k).length, 0);
  if (kwLen > 50) fail(`app.rovo.keywords combined length ${kwLen} > 50`);
}

// --- function handlers exist ---
const functions = new Map((mods.function || []).map((f) => [f.key, f.handler]));
const handlerFile = (handler) => {
  const [file, exp] = handler.split(".");
  const path = join(root, "src", `${file}.js`);
  if (!existsSync(path)) return `handler file missing: src/${file}.js`;
  const src = readFileSync(path, "utf8");
  if (!new RegExp(`export\\s+(async\\s+)?function\\s+${exp}\\b|export\\s+const\\s+${exp}\\b`).test(src)) {
    return `handler ${handler} not exported from src/${file}.js`;
  }
  return null;
};
for (const [key, handler] of functions) {
  const err = handlerFile(handler);
  if (err) fail(`function ${key}: ${err}`);
}

// --- actions resolve to functions ---
const actionKeys = new Set();
for (const a of mods.action || []) {
  actionKeys.add(a.key);
  if (a.key.length >= 64) fail(`action key too long: ${a.key}`);
  if (!functions.has(a.function)) fail(`action ${a.key} references unknown function ${a.function}`);
  if (!["GET", "CREATE", "UPDATE", "DELETE", "TRIGGER"].includes(a.actionVerb)) fail(`action ${a.key}: bad actionVerb ${a.actionVerb}`);
  if (a.actionVerb !== "GET") fail(`action ${a.key}: expected GET (read-only design), found ${a.actionVerb}`);
}

// --- rovo:agent ---
for (const agent of mods["rovo:agent"] || []) {
  if (agent.name.length > 30) fail(`rovo:agent name > 30 chars: ${agent.name}`);
  for (const a of agent.actions || []) if (!actionKeys.has(a)) fail(`rovo:agent references unknown action ${a}`);
  for (const s of agent.skills || []) {
    if (!(mods["rovo:skill"] || []).some((sk) => sk.key === s)) fail(`rovo:agent references unknown skill ${s}`);
  }
  if (agent.prompt?.startsWith("resource:")) {
    const [, resKey, file] = agent.prompt.match(/^resource:([^;]+);(.+)$/) || [];
    if (!resKey || !existsSync(join(root, resourcePath(resKey), file))) fail(`rovo:agent prompt resource missing: ${agent.prompt}`);
  }
  if (agent.icon?.startsWith("resource:")) {
    const [, resKey, file] = agent.icon.match(/^resource:([^;]+);(.+)$/) || [];
    if (!resKey || !existsSync(join(root, resourcePath(resKey), file))) fail(`rovo:agent icon resource missing: ${agent.icon}`);
  }
}

// --- rovo:mcp (at most one module) ---
const mcps = mods["rovo:mcp"] || [];
if (mcps.length > 1) fail("at most one rovo:mcp module allowed");
for (const m of mcps) {
  if (m.name.length > 30) fail(`rovo:mcp name > 30 chars: ${m.name}`);
  for (const t of m.tools || []) if (!actionKeys.has(t)) fail(`rovo:mcp references unknown tool ${t}`);
}

// --- rovo:skill ---
for (const sk of mods["rovo:skill"] || []) {
  if (sk.name.length > 55) fail(`rovo:skill name > 55 chars: ${sk.name}`);
  const m = String(sk.path || "").match(/^resource:([^;]+);(.+)$/);
  if (!m || !existsSync(join(root, resourcePath(m[1]), m[2], "SKILL.md"))) {
    fail(`rovo:skill ${sk.key}: SKILL.md missing at ${sk.path}`);
  }
  for (const t of sk.dependencies?.tools || []) if (!actionKeys.has(t)) fail(`rovo:skill ${sk.key} references unknown tool ${t}`);
}

// --- resources exist ---
function resourcePath(key) {
  const r = (manifest.resources || []).find((x) => x.key === key);
  if (!r) fail(`resource key not declared: ${key}`);
  return r?.path || "";
}
for (const r of manifest.resources || []) {
  if (!existsSync(join(root, r.path))) fail(`resource path missing on disk: ${r.path} (key ${r.key})`);
}

// --- jira:issuePanel ---
for (const p of mods["jira:issuePanel"] || []) {
  if (!resourcePath(p.resource)) fail(`issuePanel references unknown resource ${p.resource}`);
  if (!functions.has(p.resolver?.function)) fail(`issuePanel resolver references unknown function ${p.resolver?.function}`);
}

// --- scopes ---
const KNOWN_SCOPES = new Set([
  "read:jira-work", "read:jira-user",
  "read:graph:issue:jira", "read:graph:issue-status:jira", "read:graph:issue-comment:jira",
  "read:graph:user:atlassian", "read:graph:team:atlassian", "read:graph:goal:atlassian",
  "read:confluence-content.all",
]);
for (const s of manifest.permissions?.scopes || []) {
  if (!KNOWN_SCOPES.has(s)) fail(`unknown scope (check spelling): ${s}`);
}

if (errors.length > 0) {
  console.error(`VALIDATION FAILED (${errors.length}):\n- ${errors.join("\n- ")}`);
  process.exit(1);
}
console.log("manifest + code validation: OK");
