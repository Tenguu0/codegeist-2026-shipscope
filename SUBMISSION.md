# Devpost submission draft — ShipScope (DO NOT SUBMIT yet; Zulfan taps first)

## Title
ShipScope — Are we ready to ship?

## Tagline
Release readiness from live team context: a Rovo agent, a Jira panel, and an
MCP server over Jira + Teamwork Graph.

## Category
Apps for Software Teams

## Bonus prizes entered
- Best Agents — Rovo/Assignable agents (rovo:agent + reusable rovo:skill and
  rovo:action modules)
- Best app with Atlassian MCP (rovo:mcp module exposing the same 4 tools)
- Best apps with Teamwork Graph integration (consumes the Teamwork Graph API)

## Description (draft, ~740 words target)
Shipping is a context problem, not a status problem. A version can look
"almost done" while a forgotten blocker, an overloaded owner, or a goal
nobody linked quietly kills the release date. ShipScope answers one question
with live context instead of a gut feeling: are we ready to ship?

ShipScope is a Forge app with three faces on the same four read-only tools:

**1. A Rovo agent.** Ask in Rovo Chat — "Are we ready to ship 2.4?",
"Who is involved in PROJ-123?", "What is my team working on?" — and the
agent reads Jira and the Teamwork Graph, then writes the answer. The
readiness score is deterministic and explainable: done share, open
blockers, unassigned, overdue and stale work, each with its own points, so
a team can see exactly what is holding the release back.

**2. A Jira issue panel.** Open any issue and the ShipScope panel shows
its linked goals, the people talking about it, and the readiness score of
its fix version — context where the work already lives, without opening
another tab.

**3. An MCP server.** The same four tools are exposed through `rovo:mcp`,
so external AI clients (for example Claude) can ask the same questions
about the same workspace, under the same user permissions.

Everything is read-only: all four actions are GET, there are no writes,
and the app never calls the paid Forge LLM APIs — the agent's reasoning is
Atlassian Intelligence via Rovo. That also means a judge can install and
test it with zero risk to their data.

**How it meets the technology requirement:** the app is built on Forge and
integrates with Jira (REST + issue panel), Rovo (rovo:agent, rovo:skill,
rovo:mcp) and the Teamwork Graph (curated GraphQL queries for users,
teams, work items, comments and goals). It uses the connected context —
goals, work, people, decisions — that the Teamwork Graph exists to model,
and turns it into a shipping decision.

**Who it is for:** software teams shipping on a cadence — release
managers, tech leads, and anyone who has ever been surprised by a release
that was "90% done" for three weeks.

## How it meets the main technology requirement
Built on Atlassian Forge; integrates with Jira (issues, versions, panels),
Rovo (agent, skill, MCP server) and the Teamwork Graph API (curated
GraphQL queries with per-object scopes).

## Testing instructions (for judges)
1. Install via the installation link on a Jira Cloud site with Rovo
   enabled (Standard/Premium trial or paid plan; org admin approves the
   Teamwork Graph scopes on install).
2. Create a project with a version and a few issues in different states
   (or use the demo project shown in the video).
3. Open Rovo Chat, switch to the "ShipScope Readiness Agent", and ask:
   "Are we ready to ship <version>?" — you should get a score, a verdict
   and ranked risks.
4. Open any issue: the "ShipScope context" panel shows linked goals,
   recent commenters and the fix-version score.
5. Ask "What is my team working on?" and "What am I working on right now?"
6. (MCP) In Atlassian Admin, enable "Expose tools to MCP-compatible
   apps" for ShipScope, then connect any MCP client to
   https://mcp.atlassian.com/forge/<appId> and call `tools/list` — the
   four read-only tools appear.

## Demo video
TODO: record (< 5 min, public YouTube). See DEMO-SCRIPT.md.

## Installation link
TODO: production deploy + Distribution -> Sharing (Jira). Paste link here.

## Repository
https://github.com/Tenguu0/codegeist-2026-shipscope
