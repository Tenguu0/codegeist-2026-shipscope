// Pure release-readiness scoring. No Forge imports: unit-testable with node.
//
// Input: array of normalised issues:
//   { key, statusCategory: 'done' | 'todo' | 'indeterminate',
//     isBlocker: bool, assignee: string|null, updated: ISO date|null,
//     duedate: ISO date|null }
// `now` is injectable for tests. Stale = open and not updated for 14 days.
// Overdue = open and duedate in the past.
//
// Score out of 100:
//   done share ......... up to 55 points
//   no open blockers ... up to 15 points (0 blockers = 15, -5 each)
//   fully assigned ..... up to 10 points (0 unassigned open = 10, -2 each)
//   fresh .............. up to 10 points (0 stale open = 10, -1 each)
//   on time ............ up to 10 points (0 overdue open = 10, -3 each)
export const STALE_DAYS = 14;

export function isDone(issue) {
  return issue.statusCategory === "done";
}

export function isOpen(issue) {
  return !isDone(issue);
}

export function scoreReadiness(issues, now = new Date()) {
  const total = issues.length;
  if (total === 0) {
    return {
      score: 0,
      verdict: "No issues in this version",
      total: 0, done: 0, open: 0, blockers: 0, unassigned: 0, stale: 0, overdue: 0,
      breakdown: { donePoints: 0, blockerPoints: 15, assignedPoints: 10, freshPoints: 10, timePoints: 10 },
      risks: ["this version has no issues"],
    };
  }
  const open = issues.filter(isOpen);
  const done = total - open.length;

  const blockers = open.filter((i) => i.isBlocker);
  const unassigned = open.filter((i) => !i.assignee);
  const staleCutoff = now.getTime() - STALE_DAYS * 24 * 60 * 60 * 1000;
  const stale = open.filter((i) => i.updated && new Date(i.updated).getTime() < staleCutoff);
  const overdue = open.filter((i) => i.duedate && new Date(i.duedate).getTime() < now.getTime());

  const donePoints = total === 0 ? 0 : Math.round((done / total) * 55);
  const blockerPoints = Math.max(0, 15 - 5 * blockers.length);
  const assignedPoints = Math.max(0, 10 - 2 * unassigned.length);
  const freshPoints = Math.max(0, 10 - 1 * stale.length);
  const timePoints = Math.max(0, 10 - 3 * overdue.length);

  const score = Math.max(0, Math.min(100, donePoints + blockerPoints + assignedPoints + freshPoints + timePoints));

  const risks = [];
  if (blockers.length > 0) risks.push(`${blockers.length} open blocker${blockers.length > 1 ? "s" : ""} (${blockers.slice(0, 5).map((b) => b.key).join(", ")}${blockers.length > 5 ? ", …" : ""})`);
  if (overdue.length > 0) risks.push(`${overdue.length} overdue open issue${overdue.length > 1 ? "s" : ""}`);
  if (unassigned.length > 0) risks.push(`${unassigned.length} open issue${unassigned.length > 1 ? "s" : ""} with no assignee`);
  if (stale.length > 0) risks.push(`${stale.length} open issue${stale.length > 1 ? "s" : ""} untouched for ${STALE_DAYS}+ days`);
  if (total > 0 && done === 0) risks.push("nothing in this version is done yet");

  const verdict = score >= 80 ? "Ready to ship"
    : score >= 60 ? "Almost — fix the risks below"
    : score >= 40 ? "Not yet"
    : "Blocked";

  return {
    score,
    verdict,
    total,
    done,
    open: open.length,
    blockers: blockers.length,
    unassigned: unassigned.length,
    stale: stale.length,
    overdue: overdue.length,
    breakdown: { donePoints, blockerPoints, assignedPoints, freshPoints, timePoints },
    risks,
  };
}
