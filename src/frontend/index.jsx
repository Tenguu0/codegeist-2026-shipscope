// ShipScope issue panel (UI Kit, @forge/react).
// Written with React.createElement (no JSX) so the file can be syntax-checked
// with plain `node --check`; Forge bundles it at deploy time.
import React, { useEffect, useState } from "react";
import ForgeReconciler, { Text, SectionMessage, Spinner, Stack, Box, Lozenge } from "@forge/react";
import { invoke } from "@forge/bridge";

const e = React.createElement;

function scoreTone(score) {
  if (score >= 80) return "success";
  if (score >= 60) return "inprogress";
  if (score >= 40) return "moved";
  return "removed";
}

function App() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    invoke("getPanelContext")
      .then((res) => {
        if (res?.error) setError(res.error);
        else setData(res);
      })
      .catch((err) => setError(String(err?.message || err)));
  }, []);

  if (error) return e(SectionMessage, { title: "ShipScope", appearance: "warning" }, e(Text, null, error));
  if (!data) return e(Spinner, { size: "medium", label: "Loading ShipScope context…" });

  const rows = [];

  if (data.fixVersion) {
    rows.push(
      e(Box, { key: "version", padding: "space.100", backgroundColor: "color.background.neutral" },
        e(Stack, { space: "space.050" },
          e(Text, { weight: "bold" }, `Release ${data.fixVersion.name}: ${data.fixVersion.score}/100`),
          e(Lozenge, { appearance: scoreTone(data.fixVersion.score) }, data.fixVersion.verdict),
          e(Text, null, `${data.fixVersion.open} of ${data.fixVersion.total} issues still open`)))
    );
  }

  if (data.isBlocker) {
    rows.push(e(SectionMessage, { key: "blocker", title: "Blocker", appearance: "error" },
      e(Text, null, "This issue blocks other work. It counts against release readiness.")));
  }

  rows.push(e(Text, { key: "assignee" }, `Assignee: ${data.assignee || "unassigned"} · Status: ${data.status || "—"}`));

  if (data.goals && data.goals.length > 0) {
    rows.push(e(Text, { key: "goals-title", weight: "bold" }, "Linked goals"));
    data.goals.forEach((g, i) => rows.push(e(Text, { key: `goal-${i}` }, `• ${g.name}`)));
  }

  if (data.commenters && data.commenters.length > 0) {
    rows.push(e(Text, { key: "commenters-title", weight: "bold" }, "Talking about this (90 days)"));
    data.commenters.forEach((c, i) =>
      rows.push(e(Text, { key: `commenter-${i}` }, `• ${c.name} — ${c.comments} comment${c.comments > 1 ? "s" : ""}`)));
  }

  if (data.notes && data.notes.length > 0) {
    rows.push(e(Text, { key: "notes", size: "small" }, `Note: ${data.notes.join("; ")}`));
  }

  return e(Stack, { space: "space.100" },
    e(Text, { weight: "bold", size: "large" }, `ShipScope — ${data.key}`),
    e(Text, null, data.summary || ""),
    ...rows);
}

ForgeReconciler.render(e(React.StrictMode, null, e(App, null)));
