import test from "node:test";
import assert from "node:assert/strict";
import { scoreReadiness } from "../src/readiness.js";

const NOW = new Date("2026-12-05T12:00:00Z");
const daysAgo = (n) => new Date(NOW.getTime() - n * 24 * 60 * 60 * 1000).toISOString();
const mk = (over) => ({
  key: "PROJ-1",
  statusCategory: "todo",
  isBlocker: false,
  assignee: "Ana",
  updated: daysAgo(1),
  duedate: null,
  ...over,
});

test("all done scores 100 and Ready to ship", () => {
  const r = scoreReadiness([mk({ statusCategory: "done" }), mk({ statusCategory: "done", key: "PROJ-2" })], NOW);
  assert.equal(r.score, 100);
  assert.equal(r.verdict, "Ready to ship");
  assert.deepEqual(r.risks, []);
});

test("empty version scores 0 with an explicit verdict", () => {
  const r = scoreReadiness([], NOW);
  assert.equal(r.score, 0);
  assert.equal(r.verdict, "No issues in this version");
});

test("half done, one blocker: 68 Almost", () => {
  const issues = [
    ...Array.from({ length: 5 }, (_, i) => mk({ key: `PROJ-${i + 1}`, statusCategory: "done" })),
    mk({ key: "PROJ-6", isBlocker: true }),
    mk({ key: "PROJ-7" }),
    mk({ key: "PROJ-8" }),
    mk({ key: "PROJ-9" }),
    mk({ key: "PROJ-10" }),
  ];
  const r = scoreReadiness(issues, NOW);
  assert.equal(r.score, 68);
  assert.equal(r.verdict, "Almost — fix the risks below");
  assert.match(r.risks[0], /1 open blocker/);
});

test("everything open with blockers, unassigned, overdue, stale: Blocked", () => {
  const issues = [
    mk({ key: "PROJ-1", isBlocker: true }),
    mk({ key: "PROJ-2", isBlocker: true }),
    mk({ key: "PROJ-3", isBlocker: true }),
    mk({ key: "PROJ-4", assignee: null }),
    mk({ key: "PROJ-5", assignee: null }),
    mk({ key: "PROJ-6", duedate: daysAgo(2) }),
    mk({ key: "PROJ-7", updated: daysAgo(30) }),
    mk({ key: "PROJ-8", updated: daysAgo(30) }),
  ];
  const r = scoreReadiness(issues, NOW);
  assert.equal(r.score, 21);
  assert.equal(r.verdict, "Blocked");
  assert.equal(r.blockers, 3);
  assert.equal(r.unassigned, 2);
  assert.equal(r.overdue, 1);
  assert.equal(r.stale, 2);
});

test("done issues never count as stale or overdue", () => {
  const r = scoreReadiness([mk({ statusCategory: "done", updated: daysAgo(60), duedate: daysAgo(5) })], NOW);
  assert.equal(r.score, 100);
  assert.equal(r.stale, 0);
  assert.equal(r.overdue, 0);
});
