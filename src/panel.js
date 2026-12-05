// Resolver for the Jira issue panel ("ShipScope context").
// The frontend calls invoke("getPanelContext") with no arguments; the issue
// key comes from the extension context of the panel itself.
import Resolver from "@forge/resolver";
import { twgAll, Q, workItemAri } from "./twg.js";
import { scoreReadiness } from "./readiness.js";
import { fetchIssue, fetchVersionIssues } from "./jira.js";

const panelResolver = new Resolver();

panelResolver.define("getPanelContext", async ({ context }) => {
  const issueKey = context?.extension?.issue?.key;
  if (!issueKey) return { error: "Open this panel on a work item." };

  const fetched = await fetchIssue(issueKey);
  if (fetched.error) return { error: fetched.error };
  const issue = fetched.issue;
  const raw = fetched.raw;
  const notes = [];

  const cloudId = context?.cloudId;
  let goals = [];
  let commenters = [];
  if (cloudId && raw?.id) {
    const ari = workItemAri(cloudId, raw.id);
    const [comments, goalsRes] = await Promise.all([
      twgAll("workItemComments", Q.workItemComments, { id: ari, since: "P90D" }, "jiraWorkItemComments"),
      twgAll("workItemGoals", Q.workItemGoals, { id: ari }, "jiraWorkItemGoals"),
    ]);
    if (!comments.ok) notes.push(`comments could not be read: ${comments.error}`);
    if (!goalsRes.ok) notes.push(`goals could not be read: ${goalsRes.error}`);
    const byAuthor = new Map();
    for (const c of comments.nodes) {
      const name = c.author?.name || "unknown";
      const row = byAuthor.get(name) || { name, comments: 0 };
      row.comments += 1;
      byAuthor.set(name, row);
    }
    commenters = [...byAuthor.values()].sort((a, b) => b.comments - a.comments).slice(0, 3);
    goals = goalsRes.nodes.map((g) => ({ name: g.name, url: g.url }));
  }

  // Mini readiness for the issue's first fix version, if it has one.
  let fixVersion = null;
  const versions = Array.isArray(raw.fields?.fixVersions) ? raw.fields.fixVersions : [];
  if (versions.length > 0) {
    const projectKey = issueKey.split("-")[0];
    const { issues, error } = await fetchVersionIssues(projectKey, versions[0]);
    if (error) notes.push(error);
    else {
      const r = scoreReadiness(issues || []);
      fixVersion = { name: versions[0].name, score: r.score, verdict: r.verdict, open: r.open, total: r.total };
    }
  }

  return {
    key: issueKey,
    summary: issue.summary,
    status: issue.status,
    assignee: issue.assignee,
    isBlocker: issue.isBlocker,
    goals,
    commenters,
    fixVersion,
    notes,
  };
});

export const resolver = panelResolver.getDefinitions();
