# ShipScope — Codegeist 2026

**Are we ready to ship?** ShipScope answers from live team context: a Rovo
agent, a Jira issue panel, and an MCP server, all backed by the same four
read-only actions over Jira REST and the Teamwork Graph.

- **Category:** Apps for Software Teams
- **Bonus targets:** Best Agents (rovo:agent) · Best app with Atlassian MCP
  (rovo:mcp) · Best Teamwork Graph integration
- **Hackathon:** [Codegeist 2026](https://codegeist2026.devpost.com/)
  ($120,000 · deadline 22 Dec 2026 12:00 PT = 23 Dec 03:00 WIB)
- **Status:** code complete, offline-validated. Needs Atlassian deploy +
  install link + demo video before submit (see below).

## What it does

Ask in Rovo Chat — "Are we ready to ship 2.4?", "Who is involved in
PROJ-123?", "What is my team working on?" — and ShipScope reads the live
context instead of guessing:

1. **Version readiness** — a 0–100 score for a Jira version: done share,
   open blockers, unassigned, overdue and stale work, with a verdict and
   ranked risks. Scoring is deterministic and explainable
   (`src/readiness.js`).
2. **Issue context** — assignee + their teams, reporter, recent commenters
   (90 days), linked goals, linked issues.
3. **Team workload** — members of an Atlassian team and each member's open
   work; members with 8+ open items are flagged overloaded.
4. **Person work** — what one person is assigned to, and their teams.

The same four tools are exposed to external AI clients through the
`rovo:mcp` MCP server, and the Jira issue panel shows goals, commenters
and the fix-version readiness score right on the issue.

Everything is read-only (all actions are `GET`). No writes, no Forge LLM
calls — the agent's reasoning is Atlassian Intelligence via Rovo.

## Run the checks (no Atlassian login needed)

```bash
npm install
npm test            # unit tests for the readiness scoring
npm run lint        # offline manifest + code validation (forge lint needs login)
for f in src/*.js src/frontend/index.jsx; do node --check "$f"; done
```

## Deploy (needs an Atlassian account — see DESIGN.md)

```bash
export XDG_CONFIG_HOME=/tmp/forge-xdg   # works around a chown EPERM on this VM
forge settings set usage-analytics false
forge login                             # browser OAuth, or FORGE_EMAIL + FORGE_API_TOKEN
forge register                          # writes the real app.id into manifest.yml
forge lint
forge deploy -e development
forge install -e development --site <your-site>.atlassian.net --product jira
# ... test in Rovo Chat (needs a Standard/Premium trial site; Rovo is paid-only)
forge deploy -e production
# Developer console -> Distribution -> Sharing -> copy the installation link (Jira)
```

## Files

- `manifest.yml` — rovo:agent, rovo:mcp, rovo:skill, 4 actions, jira:issuePanel
- `src/twg.js` — Teamwork Graph client (curated queries, paging, retries)
- `src/readiness.js` — pure readiness scoring (unit-tested)
- `src/jira.js` — Jira REST helpers
- `src/index.js` — the four Rovo actions
- `src/panel.js` — issue panel resolver
- `src/frontend/index.jsx` — issue panel UI (UI Kit, @forge/react)
- `prompts/prompt.md` — agent prompt
- `agent/skills/ship-readiness-analyst/SKILL.md` — reusable skill
- `scripts/validate.mjs` — offline validator
- `test/readiness.test.js` — unit tests

## License

MIT
