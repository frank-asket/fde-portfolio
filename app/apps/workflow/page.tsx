"use client";

import { useEffect, useState } from "react";
import { api } from "../../lib/client";
import { ErrorBox, Page } from "../../components/AppUI";

type Step = { title: string; result: string; attempts: number; verified: boolean; feedback?: string };
type Run = { id?: string; updatedAt?: string; goal: string; context: string; state: string; cursor: number; calls: number; steps: Step[]; log: string[] };
const LIMITS = { calls: 12 };
const DONE = ["awaiting_approval", "approved", "rejected", "failed"];

const SCENARIOS = [
  {
    name: "Incident update (grounded)",
    goal: "Write a short customer-facing incident update",
    context: "Checkout was slow from 09:10 to 09:45 UTC. Cause: a database index was missing after a migration. Fix: index added at 09:42. No data was lost. Follow-up: add a migration check to CI.",
  },
  {
    name: "Release summary (multi-step)",
    goal: "Summarize the v2.4 release for engineering stakeholders and list rollout checks",
    context: "v2.4 shipped hybrid retrieval embeddings, pre-retrieval tenant ACL checks, and p95 latency metrics. Rollout plan: canary at 10% traffic for 30 minutes, verify zero 5xx errors, then promote to 100%.",
  },
  {
    name: "Missing data test (verifier guard)",
    goal: "Report exact Q4 revenue impact in USD and customer churn percentage",
    context: "Support ticket volume dropped by 12% in Q4 after launching automated order lookups. No financial or churn figures are included in this brief.",
  },
];

export default function WorkflowApp() {
  const [goal, setGoal] = useState(SCENARIOS[0].goal);
  const [context, setContext] = useState(SCENARIOS[0].context);
  const [run, setRun] = useState<Run | null>(null);
  const [history, setHistory] = useState<Run[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ error?: string; code?: string }>({});

  async function refreshHistory() {
    const r = await api<{ runs: Run[] }>("/api/workflow");
    if (r.data?.runs) setHistory(r.data.runs);
  }

  useEffect(() => {
    refreshHistory();
  }, []);

  async function start() {
    setBusy(true);
    setErr({});
    setRun(null);
    const s = await api<Run>("/api/workflow", { action: "start", goal, context });
    if (s.error) {
      setErr(s);
      setBusy(false);
      return;
    }
    let cur = s.data!;
    setRun(cur);
    while (!DONE.includes(cur.state)) {
      const r = await api<Run>("/api/workflow", { action: "advance", run: cur });
      if (r.error) {
        setErr(r);
        break;
      }
      cur = r.data!;
      setRun(cur);
    }
    setBusy(false);
    refreshHistory();
  }

  async function decide(approve: boolean) {
    if (!run) return;
    const r = await api<Run>("/api/workflow", { action: "decide", run, approve });
    if (r.error) setErr(r);
    else {
      setRun(r.data!);
      refreshHistory();
    }
  }

  async function clearHistory() {
    await fetch("/api/workflow", { method: "DELETE" });
    setHistory([]);
  }

  return (
    <Page
      number="05"
      title="Multi-Agent Workflow"
      intro="A planner, a worker, and an independent verifier running as an explicit finite state machine with retry budgets, a hard call ceiling, a persisted run store, and a mandatory human approval gate."
    >
      <div className="app-card">
        <label>Scenario presets</label>
        <div className="chips" style={{ marginTop: 4, marginBottom: 12 }}>
          {SCENARIOS.map((s) => (
            <button key={s.name} onClick={() => { setGoal(s.goal); setContext(s.context); }}>{s.name}</button>
          ))}
        </div>
        <label htmlFor="g">Goal</label>
        <input id="g" maxLength={400} value={goal} onChange={(e) => setGoal(e.target.value)} />
        <label htmlFor="c">Context the agents may use (they must not invent facts beyond it)</label>
        <textarea id="c" rows={4} maxLength={1500} value={context} onChange={(e) => setContext(e.target.value)} />
        <button className="run-button" onClick={start} disabled={busy || !goal.trim()}>
          {busy ? "Orchestrating…" : "Start workflow run ↗"}
        </button>
        <p className="hint">Budget: up to 4 steps, 1 retry per step with verifier feedback, {LIMITS.calls} model calls total.</p>
      </div>

      <ErrorBox {...err} />

      {run && (
        <div className="app-card" aria-live="polite">
          <div className="row-between">
            <strong>
              {run.id ? `${run.id} · ` : ""}State: {run.state.replace("_", " ")}
            </strong>
            <span className="hint">{run.calls}/{LIMITS.calls} model calls</span>
          </div>
          <ol className="case-flow">
            {run.steps.map((s, i) => (
              <li key={i}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h3>
                    {s.title}
                    {s.verified && <em className="ok">verified</em>}
                    {s.attempts > 1 && <em className="bad">retried ({s.attempts})</em>}
                  </h3>
                  <p>{s.result || (i === run.cursor && !DONE.includes(run.state) ? "Working…" : "Pending…")}</p>
                  {s.feedback && <p className="warn" style={{ marginTop: 4 }}>Verifier feedback: {s.feedback}</p>}
                </div>
              </li>
            ))}
          </ol>
          {run.state === "awaiting_approval" && (
            <div className="approve">
              <p><b>Human approval required.</b> Nothing is final until an operator decides.</p>
              <button onClick={() => decide(true)}>Approve</button>{" "}
              <button className="secondary" onClick={() => decide(false)}>Reject</button>
            </div>
          )}
          {run.state === "approved" && <p className="ok"><b>Approved.</b> Output is finalized.</p>}
          {run.state === "rejected" && <p className="bad"><b>Rejected.</b> Nothing was published.</p>}
          {run.state === "failed" && <p className="bad"><b>Run failed safely.</b> Budget or verification limit reached.</p>}
          <h3>Transition timeline</h3>
          <ul className="evidence">{run.log.map((l, i) => <li key={i}>{l}</li>)}</ul>
        </div>
      )}

      {history.length > 0 && (
        <div className="app-card">
          <div className="row-between">
            <strong>Persisted run history ({history.length})</strong>
            <button type="button" className="link-btn" onClick={clearHistory}>Clear history</button>
          </div>
          <ul className="evidence">
            {history.map((r) => (
              <li key={r.id} className="row-between">
                <span>
                  <b className={r.state === "approved" ? "ok" : r.state === "failed" || r.state === "rejected" ? "bad" : ""}>
                    {r.state.toUpperCase()}
                  </b>{" "}
                  <b>{r.id}</b> — {r.goal}
                  <span>{r.steps.length} steps · {r.calls} calls</span>
                </span>
                <button type="button" className="link-btn" onClick={() => setRun(r)}>Inspect / Replay</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Page>
  );
}
