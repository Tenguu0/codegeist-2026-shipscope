// ShipScope: four read-only Rovo actions (and MCP tools) backed by Jira REST
// and the Teamwork Graph. Every action returns JSON; Rovo writes the prose.
// Anything partial goes into `notes` so the agent says "may be incomplete"
// instead of "there is nothing".
import api from "@forge/api";
import { twgAll, Q, userAri, workItemAri } from "./twg.js";
import { scoreReadiness } from "./readiness.js";
import { resolveVersion, fetchVersionIssues, fetchIssue, findPerson, personName } from "./jira.js";

const log = (event, data) => console.log(JSON.stringify({ shipscope: event, ...data }));
const askerOf = (payload) => payload?.context?.accountId || null;
const OPEN_RE = /^(done|closed|resolved)$/i;
const workItemRow = (n) => ({ key: n.key, summary: n.summary, status: n.status?.name || null, webUrl: n.webUrl });

async function teamsOf(accountId, notes) {
  const r = await twgAll("userTeams", Q.userTeams, { userId: userAri(accountId) }, "atlassianUserInTeams");
  if (!r.ok) notes.push(`teams could not be read: ${r.error}`);
  else if (!r.complete) notes.push("team list may be incomplete");
  return r.nodes.map((t) => ({ id: t.id, name: t.displayName }));
}

async function assignedTo(accountId, notes, maxPages = 4) {
  const r = await twgAll("assignedWork", Q.assignedWork, { userId: userAri(accountId) }, "atlassianUserAssignedJiraWorkItems", maxPages);
  if (!r.ok) notes.push(`assigned work could not be read: ${r.error}`);
  else if (!r.complete) notes.push(`showing the first ${r.nodes.length} assigned work items; there are more`);
  return r.nodes.map(workItemRow);
}

// Action 1: readiness score for a Jira version.
export async function versionReadiness(payload) {
  const t0 = Date.now();
  const notes = [];
  const projectKey = String(payload?.projectKey || "").trim().toUpperCase();
  if (!projectKey) return { error: "Which project? Give me a project key such as PROJ." };

  const resolved = await resolveVersion(projectKey, String(payload?.versionName || "").trim());
  if (resolved.error) return { error: resolved.error };
  const version = resolved.version;

  const { issues, error } = await fetchVersionIssues(projectKey, version);
  if (error) notes.push(error);

  const result = scoreReadiness(issues || []);
  log("version-readiness", { ms: Date.now() - t0, project: projectKey, version: version.name, ...result });
  return {
    project: projectKey,
    version: { name: version.name, released: !!version.released, releaseDate: version.releaseDate || null },
    ...result,
    notes,
  };
}

// Action 2: who/what is around one work item.
export async function issueContext(payload) {
  const t0 = Date.now();
  const notes = [];
  const key = String(payload?.issueKey || payload?.context?.jira?.issueKey || "").trim().toUpperCase();
  if (!key) return { error: "Which work item? Give me a key such as PROJ-123." };

  const fetched = await fetchIssue(key);
  if (fetched.error) return { error: fetched.error };
  const issue = fetched.issue;
  const raw = fetched.raw;

  const cloudId = payload?.context?.cloudId;
  const ari = cloudId && raw?.id ? workItemAri(cloudId, raw.id) : null;

  let goals = [];
  let commenters = [];
  if (ari) {
    const [comments, goalsRes] = await Promise.all([
      twgAll("workItemComments", Q.workItemComments, { id: ari, since: "P90D" }, "jiraWorkItemComments"),
      twgAll("workItemGoals", Q.workItemGoals, { id: ari }, "jiraWorkItemGoals"),
    ]);
    if (!comments.ok) notes.push(`comments could not be read: ${comments.error}`);
    if (!goalsRes.ok) notes.push(`goals could not be read: ${goalsRes.error}`);
    const byAuthor = new Map();
    for (const c of comments.nodes) {
      const name = c.author?.name || "unknown";
      const row = byAuthor.get(name) || { name, comments: 0, lastAt: null };
      row.comments += 1;
      if (!row.lastAt || c.createdAt > row.lastAt) row.lastAt = c.createdAt;
      byAuthor.set(name, row);
    }
    commenters = [...byAuthor.values()].sort((a, b) => b.comments - a.comments);
    goals = goalsRes.nodes.map((g) => ({ name: g.name, url: g.url }));
  } else {
    notes.push("Teamwork Graph context needs the site id; open this chat from the work item to include goals and commenters.");
  }

  const assigneeTeams = issue.assigneeAccountId ? (await teamsOf(issue.assigneeAccountId, notes)).map((t) => t.name) : [];
  const linked = (raw.fields?.issuelinks || []).map((l) => ({
    type: l.type?.name || null,
    key: l.inwardIssue?.key || l.outwardIssue?.key || null,
    summary: l.inwardIssue?.fields?.summary || l.outwardIssue?.fields?.summary || null,
  })).filter((l) => l.key);

  log("issue-context", { ms: Date.now() - t0, key, comments: commenters.length, goals: goals.length });
  return {
    workItem: { key, summary: issue.summary, status: issue.status },
    assignee: issue.assignee ? { name: issue.assignee, teams: assigneeTeams } : null,
    reporter: issue.reporter,
    commentersLast90Days: commenters,
    goals,
    linkedIssues: linked,
    notes,
  };
}

// Action 3: what is a team working on?
export async function teamWorkload(payload) {
  const t0 = Date.now();
  const notes = [];
  const asker = askerOf(payload);
  if (!asker) return { error: "I could not tell who is asking." };

  const wanted = String(payload?.team || "").trim().toLowerCase();
  const myTeams = await teamsOf(asker, notes);
  const team = wanted ? myTeams.find((t) => t.name.toLowerCase().includes(wanted)) : myTeams[0];
  if (!team && wanted) return { error: `You are not in a team called "${payload.team}". Your teams: ${myTeams.map((t) => t.name).join(", ") || "none"}.` };
  if (!team) return { error: "You are not in any Atlassian team yet.", notes };

  const members = await twgAll("teamMembers", Q.teamMembers, { teamAri: team.id }, "atlassianTeamMembers");
  if (!members.ok) return { error: `Members of ${team.name} could not be read: ${members.error}` };

  // One page of assigned work per member keeps the call well inside Rovo's ~20 s per action.
  const rows = [];
  for (const m of members.nodes.slice(0, 12)) {
    const work = await assignedTo(m.accountId, notes, 1);
    const open = work.filter((w) => w.status && !OPEN_RE.test(w.status));
    rows.push({ name: m.name, openCount: open.length, overloaded: open.length > 8, open: open.slice(0, 5) });
  }
  if (members.nodes.length > 12) notes.push(`showing 12 of ${members.nodes.length} members`);

  log("team-workload", { ms: Date.now() - t0, team: team.name, members: members.nodes.length });
  return { team: team.name, members: rows, notes: [...new Set(notes)] };
}

// Action 4: what is a person (or the asker) working on?
export async function personWork(payload) {
  const t0 = Date.now();
  const notes = [];
  let person;
  const asked = String(payload?.person || "").trim();
  if (asked) {
    person = await findPerson(asked);
    if (person.error) return { error: person.error };
  } else {
    const id = askerOf(payload);
    if (!id) return { error: "I could not tell who is asking. Give me a name." };
    person = { accountId: id, name: await personName(id) };
  }

  const [teams, workItems] = await Promise.all([teamsOf(person.accountId, notes), assignedTo(person.accountId, notes)]);
  const open = workItems.filter((w) => w.status && !OPEN_RE.test(w.status));
  log("person-work", { ms: Date.now() - t0, teams: teams.length, items: workItems.length, notes: notes.length });
  return { person: person.name, teams: teams.map((t) => t.name), assignedOpen: open, assignedDoneCount: workItems.length - open.length, notes };
}
