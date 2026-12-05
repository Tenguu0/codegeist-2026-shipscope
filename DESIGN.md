# ShipScope — Codegeist 2026 design notes

## Entry
- **App:** ShipScope — "Are we ready to ship?" answered from live team context.
- **Category:** Apps for Software Teams.
- **Bonus targets (one entry can win 1 grand + 1 bonus):** Best Agents
  (rovo:agent), Best app with Atlassian MCP (rovo:mcp), Best Teamwork Graph
  integration. Marketplace bonus deliberately skipped (listing review is too
  slow/risky for this window, and a Marketplace-submitted app cannot be
  shared via installation link).
- **Repo:** https://github.com/Tenguu0/codegeist-2026-shipscope (to be created)
- **Deadline:** 22 Dec 2026 12:00 PT = 23 Dec 2026 03:00 WIB.
- **Submit needs:** Devpost form + public YouTube demo video < 5 min +
  production installation link. Submit ONLY on Zulfan's tap.

## Why this concept (evidence, verified 5 Dec 2026)
- Codegeist 2025: 3,504 registrants, 308 projects, 21 winners. ~1 in 10
  registrants submitted; ~1 in 15 submissions won something.
- 17 of 21 winners mention Rovo; 19 of 21 mention Jira.
- Solo builders win: 8 of 21 winners solo; **7 of the 8 solo winners took a
  bonus prize** — bonuses are the solo lane.
- Only 6 of 308 write-ups mention Teamwork Graph; 2 of them won. TWG is a
  differentiator and has its own 2026 bonus track (6 x $1,500).
- MCP (rovo:mcp) is new for 2026, in Preview since Oct 2026 — also 6 x
  $1,500, likely low competition.
- Judging: pass/fail fit check, then 5 criteria x 20% (Technological
  Implementation, Design, Potential Impact, Innovation, Presentation).
  Design explicitly wants "a complete product, not just a technical proof of
  concept" — hence the Jira issue panel UI, not just the agent.
- A competitor entry already exists in the same space (HG ContextOps: Rovo
  agent + MCP for evidence-to-Jira triage). ShipScope differs: release
  readiness scoring for a version + team workload from the graph, not
  evidence triage.

## What the app does
One Rovo agent ("ShipScope Readiness Agent") + one Jira issue panel +
one MCP server, all backed by the same 4 read-only (GET) actions:
1. `version-readiness` — readiness score 0-100 for a Jira version:
   done share, open blockers, unassigned, overdue, stale issues. Verdict +
   ranked risks. Pure, explainable scoring (see src/readiness.js).
2. `issue-context` — for one issue: assignee + their teams, reporter,
   recent commenters (90d), linked goals (Teamwork Graph), linked issues
   (Jira issuelinks).
3. `team-workload` — members of an Atlassian team + each member's open
   work, overloaded members flagged.
4. `person-work` — what one person is working on + their teams.

No writes anywhere: judges can install and test with zero risk to their
data, and no Forge LLM calls (Forge LLM is paid, no credits provided).
The agent's reasoning is Atlassian Intelligence via Rovo.

## Tech
- Forge, Node.js 22 runtime, @forge/api 8.4.0 (version from the verified
  TWG tutorial), @forge/react for the UI Kit issue panel.
- Teamwork Graph via `api.asUser().requestTeamworkGraph` (asUser only;
  asApp is undocumented) with curated GraphQL queries, operation names
  `shipscope_<op>` (company >= 3 chars, operation >= 4), paging at 25,
  retries with backoff. Errors arrive as HTTP 200 + errors array.
- Scopes (8): read:jira-work, read:jira-user, read:graph:issue:jira,
  read:graph:issue-status:jira, read:graph:issue-comment:jira,
  read:graph:user:atlassian, read:graph:team:atlassian,
  read:graph:goal:atlassian.
- `app.rovo` metadata included (required from 5 Jan 2027 for rovo:mcp
  apps): tag `shpscope`, description, keywords.

## Verification status (5 Dec 2026, this VM) — BUILD COMPLETE, NOT YET DEPLOYED
- Official Devpost page + rules re-read live: prizes, deadline, categories,
  judging criteria, Indonesia eligibility (NOT in the excluded list:
  Brazil, Quebec, Russia, Belarus, Crimea, Cuba, Iran, North Korea, Syria,
  Sudan, Myanmar + OFAC) — all confirmed.
- Forge CLI 16.0.0 installed. `forge create` / `forge lint` BLOCKED on
  this VM: the CLI chowns its config file (EPERM in this user namespace)
  and `forge lint` requires login. Workarounds found: XDG_CONFIG_HOME to a
  tmpfs dir fixes chown; `forge settings set usage-analytics false`
  fixes the analytics prompt.
- Checks run GREEN 5 Dec ~22:50 WIB: `npm test` 5/5 pass (readiness
  scoring), `npm run lint` (offline validator) OK, `node --check` on all
  8 source files OK. @forge/api 8.4.0 `requestTeamworkGraph` signature,
  @forge/react components (Text/SectionMessage/Spinner/Stack/Box/Lozenge),
  ForgeReconciler, @forge/resolver, @forge/bridge `invoke`, @forge/api
  `route` — all verified present in the installed packages.
- Repo pushed: https://github.com/Tenguu0/codegeist-2026-shipscope @
  commit 57227d383abb1f4f4aae6a3657e169cded72784e (branch main, clean).
- NOT YET DONE (needs parent / browser / Zulfan):
  1. Atlassian account + developer site with Rovo (Rovo is paid-only;
     Standard/Premium trial includes it; org admin needed to install an
     app with graph scopes). Free dev site may NOT have Rovo.
  2. `forge login` (or FORGE_EMAIL + FORGE_API_TOKEN), `forge register`
     (writes the real app.id into manifest.yml — currently a placeholder),
     `forge deploy`, `forge install`, `forge lint` for real.
  3. Production deploy + Distribution -> Sharing -> installation link
     (pick Jira; NOT "Sharing within organization").
  4. Demo video (< 5 min, public YouTube) + Devpost submit (Zulfan taps).
