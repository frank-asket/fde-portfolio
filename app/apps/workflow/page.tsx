"use client";

import { useState } from "react";
import { api } from "../../lib/client";
import { ErrorBox, Page } from "../../components/AppUI";

type Step = { title: string; result: string; attempts: number; verified: boolean };
type Run = { goal: string; context: string; state: string; cursor: number; calls: number; steps: Step[]; log: string[] };
const LIMITS = { calls: 12 };
const DONE = ["awaiting_approval", "approved", "rejected", "failed"];

export default function WorkflowApp() {
  const [goal, setGoal] = useState("Write a short customer-facing incident update");
  const [context, setContext] = useState("Checkout was slow from 09:10 to 09:45 UTC. Cause: a database index was missing after a migration. Fix: index added at 09:42. No data was lost. Follow-up: add a migration check to CI.");
  const [run, setRun] = useState<Run | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ error?: string; code?: string }>({});

  async function start() {
    setBusy(true); setErr({}); setRun(null);
    const s = await api<Run>("/api/workflow", { action: "start", goal, context });
    if (s.error) { setErr(s); setBusy(false); return; }
    let cur = s.data!;
    setRun(cur);
    while (!DONE.includes(cur.state)) {
      const r = await api<Run>("/api/workflow", { action: "advance", run: cur });
      if (r.error) { setErr(r); break; }
      cur = r.data!; setRun(cur);
    }
    setBusy(false);
  }

  async function decide(approve: boolean) {
    if (!run) return;
    const r = await api<Run>("/api/workflow", { action: "decide", run, approve });
    if (r.error) setErr(r); else setRun(r.data!);
  }

  return (
    <Page number="05" title="Multi-Agent Workflow" intro="A planner, a worker and a separate verifier, run as an explicit state machine with a retry budget, a call ceiling and a human approval gate before anything is final.">
      <div className="app-card">
        <label htmlFor="g">Goal</label>
        <input id="g" maxLength={400} value={goal} onChange={(e) => setGoal(e.target.value)} />
        <label htmlFor="c">Context the agents may use (they should not invent anything beyond it)</label>
        <textarea id="c" rows={4} maxLength={1500} value={context} onChange={(e) => setContext(e.target.value)} />
        <button className="run-button" onClick={start} disabled={busy || !goal.trim()}>{busy ? "Running…" : "Start run ↗"}</button>
        <p className="hint">Budget: up to 4 steps, 1 retry per step, {LIMITS.calls} model calls total.</p>
      </div>
      <ErrorBox {...err} />
      {run && (
        <div className="app-card" aria-live="polite">
          <strong>State: {run.state.replace("_", " ")}</strong> <span className="hint"> · {run.calls}/{LIMITS.calls} model calls</span>
          <ol className="case-flow">
            {run.steps.map((s, i) => (
              <li key={i}><span>{String(i + 1).padStart(2, "0")}</span>
                <div><h3>{s.title} {s.verified && <em className="ok">verified</em>} {s.attempts > 1 && <em className="bad">retried</em>}</h3><p>{s.result || (i === run.cursor && !DONE.includes(run.state) ? "Working…" : "")}</p></div></li>
            ))}
          </ol>
          {run.state === "awaiting_approval" && (
            <div className="approve"><p><b>Human approval required.</b> Nothing is final until you decide.</p>
              <button onClick={() => decide(true)}>Approve</button> <button className="secondary" onClick={() => decide(false)}>Reject</button></div>
          )}
          {run.state === "approved" && <p className="ok"><b>Approved.</b> The steps above are the approved output.</p>}
          {run.state === "rejected" && <p className="bad"><b>Rejected.</b> Nothing was published.</p>}
          {run.state === "failed" && <p className="bad"><b>Run failed safely.</b> See the log below.</p>}
          <h3>Transition log</h3>
          <ul className="evidence">{run.log.map((l, i) => <li key={i}>{l}</li>)}</ul>
        </div>
      )}
    </Page>
  );
}
