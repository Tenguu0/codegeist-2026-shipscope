// Jira REST helpers (as the user, so results respect their permissions).
//
// CAUTION — @forge/api `route` tag (node_modules/@forge/api/out/safeUrl.js):
// an interpolated value in path mode that contains `/`, `\`, `?`, `#` or
// `..` throws "Disallowing path manipulation attempt". The whole path must
// NEVER be passed as one interpolation (route`${path}`) — that was the bug
// that made the issue panel fail on 5 Dec 2026. Build each route with the
// literal path in the template, interpolate only single segments, and pass
// query strings via URLSearchParams.
import api, { route } from "@forge/api";

async function jiraGet(routeObj) {
  const res = await api.asUser().requestJira(routeObj);
  if (!res.ok) return { ok: false, status: res.status, data: null };
  return { ok: true, status: res.status, data: await res.json().catch(() => null) };
}

async function jiraPost(routeObj, body) {
  const res = await api.asUser().requestJira(routeObj, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) return { ok: false, status: res.status, data: null };
  return { ok: true, status: res.status, data: await res.json().catch(() => null) };
}

// Resolve a version by name, or the latest unreleased version when no name given.
export async function resolveVersion(projectKey, versionName) {
  const r = await jiraGet(route`/rest/api/3/project/${projectKey}/versions`);
  if (!r.ok) return { error: `Could not list versions for ${projectKey} (${r.status}).` };
  const versions = Array.isArray(r.data) ? r.data : [];
  if (versions.length === 0) return { error: `Project ${projectKey} has no versions.` };

  if (versionName) {
    const found = versions.find((v) => v.name.toLowerCase() === versionName.toLowerCase());
    if (!found) return { error: `Version "${versionName}" not found in ${projectKey}.` };
    return { version: found };
  }

  const unreleased = versions.filter((v) => !v.released);
  const pick = unreleased.sort((a, b) => String(b.releaseDate || "").localeCompare(String(a.releaseDate || "")))[0]
    || versions[0];
  return { version: pick };
}

const ISSUE_FIELDS = ["summary", "status", "assignee", "updated", "duedate", "issuelinks", "reporter", "fixVersions"];

// Fetch issues of a version via JQL, paged. Normalises to readiness.js shape.
export async function fetchVersionIssues(projectKey, version) {
  const jql = `project = ${projectKey} AND fixVersion = "${version.name.replace(/"/g, "")}" ORDER BY updated DESC`;
  const issues = [];
  let startAt = 0;
  const pageSize = 100;
  for (let page = 0; page < 10; page++) {
    const r = await jiraPost(route`/rest/api/3/search/jql`, {
      jql,
      fields: ISSUE_FIELDS,
      startAt,
      maxResults: pageSize,
    });
    if (!r.ok) return { error: `Issue search failed (${r.status}).`, issues };
    const found = Array.isArray(r.data?.issues) ? r.data.issues : [];
    for (const raw of found) issues.push(normaliseIssue(raw));
    startAt += found.length;
    if (startAt >= (r.data?.total || 0) || found.length < pageSize) break;
  }
  return { issues };
}

export function normaliseIssue(raw) {
  const f = raw.fields || {};
  const links = Array.isArray(f.issuelinks) ? f.issuelinks : [];
  const isBlocker = links.some((l) => {
    const type = (l.type?.name || "").toLowerCase();
    const inward = (l.inwardIssue?.key && type.includes("block")) || false;
    const outward = (l.outwardIssue?.key && type.includes("block")) || false;
    return inward || outward;
  });
  return {
    key: raw.key,
    summary: f.summary || "",
    status: f.status?.name || null,
    statusCategory: f.status?.statusCategory?.key || "indeterminate",
    assignee: f.assignee?.displayName || null,
    assigneeAccountId: f.assignee?.accountId || null,
    reporter: f.reporter?.displayName || null,
    updated: f.updated || null,
    duedate: f.duedate || null,
    isBlocker,
    // Browse URL is not in the Jira REST response; TWG nodes carry webUrl.
    webUrl: null,
  };
}

export async function fetchIssue(key) {
  const r = await jiraGet(route`/rest/api/3/issue/${key}?${new URLSearchParams({ fields: ISSUE_FIELDS.join(",") })}`);
  if (r.status === 404) return { error: `${key} does not exist or you cannot see it.` };
  if (!r.ok) return { error: `Could not read ${key} (${r.status}).` };
  return { issue: normaliseIssue(r.data), raw: r.data };
}

export async function findPerson(text) {
  const r = await jiraGet(route`/rest/api/3/user/search?${new URLSearchParams({ query: text, maxResults: "5" })}`);
  if (!r.ok) return { error: `User search failed (${r.status})` };
  const users = (Array.isArray(r.data) ? r.data : []).filter((u) => u.accountType === "atlassian" && u.active);
  if (users.length === 0) return { error: `No active person matches "${text}"` };
  if (users.length > 1) {
    return { error: `"${text}" matches ${users.length} people: ${users.map((u) => u.displayName).join(", ")}. Ask which one.` };
  }
  return { accountId: users[0].accountId, name: users[0].displayName };
}

export async function personName(accountId) {
  const r = await jiraGet(route`/rest/api/3/user?${new URLSearchParams({ accountId })}`);
  return r.ok ? r.data.displayName : accountId;
}
