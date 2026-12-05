# Demo video script — ShipScope (< 5 min, public YouTube)

Target: under 4 minutes. Show the app working in the first 30 seconds.
No copyrighted music. English narration (submission materials must be in
English). Record at 1080p, Jira in light mode.

## Shot list
0. **(0:00–0:20) Hook, on camera or voiceover + title card.**
   "Every release that slips was '90% done' for three weeks. ShipScope
   tells you, from live context, whether you are actually ready to ship."
1. **(0:20–1:20) Rovo Chat — version readiness.**
   Open Rovo Chat in Jira, select "ShipScope Readiness Agent", ask:
   "Are we ready to ship 2.4?" Show the answer: score, verdict, top
   risks. Point at the blocker line — "one open blocker costs the most".
2. **(1:20–2:00) Rovo Chat — people questions.**
   Ask "Who is involved in PROJ-123?" then "What is my team working on?"
   Show the agent naming assignee, teams, commenters, goals.
3. **(2:00–2:40) Issue panel.**
   Open an issue. The "ShipScope context" panel shows linked goals,
   recent commenters, and the fix-version score. "Context where the work
   already lives."
4. **(2:40–3:20) MCP.**
   Admin screen: enable "Expose tools to MCP-compatible apps". In an MCP
   client (Claude), connect to the Forge MCP endpoint, run `tools/list`,
   call `version-readiness` and show the same score coming back.
5. **(3:20–3:50) Close.**
   "Four read-only tools. One score. Zero writes." Category + bonus
   tracks on screen. Repo link + "Built on Forge for Codegeist 2026".

## Recording prerequisites
- Jira Cloud site with Rovo (Standard/Premium trial), demo project with a
  version + ~10 issues (mixed states, 1 blocker, 1 unassigned, 1 overdue),
  one Atlassian team with 2–3 members, one goal linked to an issue.
- ShipScope installed from the production installation link.
- Screen recorder (OBS / browser recorder). Export 1080p, upload to
  YouTube as Public, paste the link into SUBMISSION.md + the Devpost form.
