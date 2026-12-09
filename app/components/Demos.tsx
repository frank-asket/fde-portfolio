"use client";

import { useState } from "react";
import { retrieve, type Retrieval } from "../lib/rag";
import { runGolden, GOLDEN_VERSION } from "../lib/evals";
import { requests, runSupport, type Outcome } from "../lib/support";

export function RagDemo() {
  const [query, setQuery] = useState("How do I request annual leave?");
  const [result, setResult] = useState<Retrieval | null>(null);
  return (
    <>
      <label htmlFor="rag-query">Ask the knowledge base</label>
      <div className="demo-input-row">
        <input id="rag-query" value={query} onChange={(e) => { setQuery(e.target.value); setResult(null); }} onKeyDown={(e) => e.key === "Enter" && setResult(retrieve(query))} />
        <button onClick={() => setResult(retrieve(query))}>Retrieve ↗</button>
      </div>
      <p className="hint">Try: &ldquo;How many days can I work remotely?&rdquo; or &ldquo;What is the stock vesting schedule?&rdquo; (should abstain)</p>
      {result && (
        <div className="demo-result" aria-live="polite">
          <strong>{result.abstained ? "Abstained: insufficient evidence" : "Grounded response"}</strong>
          <p>{result.answer}</p>
          {result.hits.length > 0 && (
            <ul className="evidence">
              {result.hits.map((h) => (
                <li key={h.passage.id}><b>{h.passage.doc} / {h.passage.section}</b> <span>match score {h.score}</span></li>
              ))}
            </ul>
          )}
          <small>EXTRACTIVE ANSWER · SYNTHETIC CORPUS · TOP-{result.hits.length || 0} PASSAGES SHOWN</small>
        </div>
      )}
    </>
  );
}

export function SupportDemo() {
  const [request, setRequest] = useState<string>(requests[0]);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  return (
    <>
      <label htmlFor="support-issue">Customer request</label>
      <select id="support-issue" value={request} onChange={(e) => { setRequest(e.target.value); setOutcome(null); }}>
        {requests.map((r) => <option key={r}>{r}</option>)}
      </select>
      <button className="run-button" onClick={() => setOutcome(runSupport(request))}>Run support workflow ↗</button>
      {outcome && (
        <div className="demo-result" aria-live="polite">
          <strong>{outcome.title}</strong>
          <p>{outcome.summary}</p>
          <ol className="trace">
            {outcome.steps.map((s, i) => (
              <li key={i} className={s.kind === "human" ? "trace-human" : ""}><b>{s.name}</b> <span>{s.detail}</span></li>
            ))}
          </ol>
          <small>RULE-BASED WORKFLOW · SYNTHETIC ORDERS</small>
        </div>
      )}
    </>
  );
}

export function EvalDemo() {
  const [run, setRun] = useState<ReturnType<typeof runGolden> | null>(null);
  return (
    <>
      <label>Golden set {GOLDEN_VERSION} · system under test: project 01 retriever</label>
      <button className="run-button" onClick={() => setRun(runGolden())}>Run evaluation ↗</button>
      {run && (
        <div className="demo-result" aria-live="polite">
          <strong>{run.passed} of {run.total} cases passed</strong>
          <ul className="evidence">
            {run.results.map((r) => (
              <li key={r.id}>
                <b className={r.passed ? "ok" : "bad"}>{r.passed ? "PASS" : "FAIL"}</b> {r.question}
                <span>{r.checks.map((c) => `${c.ok ? "✓" : "✗"} ${c.name}`).join(" · ")}</span>
              </li>
            ))}
          </ul>
          <small>COMPUTED LIVE FROM THE DEMO DATASET · NOT A MODEL BENCHMARK</small>
        </div>
      )}
    </>
  );
}

export function GatewayDemo() {
  const [scope, setScope] = useState<"read" | "write" | "admin">("read");
  const [tool, setTool] = useState<"get_order" | "add_order_note" | "update_order_status">("add_order_note");
  const [checked, setChecked] = useState<{ allowed: boolean; reason: string } | null>(null);

  function check() {
    const allowedMap = {
      read: ["get_order"],
      write: ["get_order", "add_order_note"],
      admin: ["get_order", "add_order_note", "update_order_status"],
    };
    const ok = allowedMap[scope].includes(tool);
    setChecked({
      allowed: ok,
      reason: ok
        ? `200 OK — ${scope} token permits ${tool}. Logged to audit trail.`
        : `-32003 DENIED — ${scope} token lacks required scope for ${tool}.`,
    });
  }

  return (
    <>
      <label htmlFor="gw-scope">Caller token scope</label>
      <select id="gw-scope" value={scope} onChange={(e) => { setScope(e.target.value as "read" | "write" | "admin"); setChecked(null); }}>
        <option value="read">demo-read-token (orders:read)</option>
        <option value="write">demo-write-token (orders:read, orders:write)</option>
        <option value="admin">demo-admin-token (orders:read, orders:write, orders:admin)</option>
      </select>
      <label htmlFor="gw-tool" style={{ marginTop: 10 }}>Tool call</label>
      <select id="gw-tool" value={tool} onChange={(e) => { setTool(e.target.value as "get_order" | "add_order_note" | "update_order_status"); setChecked(null); }}>
        <option value="get_order">get_order (orders:read)</option>
        <option value="add_order_note">add_order_note (orders:write)</option>
        <option value="update_order_status">update_order_status (orders:admin)</option>
      </select>
      <button className="run-button" onClick={check}>Test scope gate ↗</button>
      {checked && (
        <div className="demo-result" aria-live="polite">
          <strong className={checked.allowed ? "ok" : "bad"}>{checked.allowed ? "Authorized" : "Denied by gateway"}</strong>
          <p>{checked.reason}</p>
        </div>
      )}
    </>
  );
}

const WF_STATES = ["planning", "executing", "verifying", "awaiting_approval", "approved"] as const;
export function WorkflowDemo() {
  const [step, setStep] = useState(0);
  return (
    <>
      <label>State machine preview ({WF_STATES[step]})</label>
      <div className="demo-result">
        <strong>State: {WF_STATES[step].replace("_", " ")}</strong>
        <p>
          {step === 0 && "Planner proposes bounded steps (max 4)."}
          {step === 1 && "Worker executes step 1 grounded strictly in provided context."}
          {step === 2 && "Independent verifier checks output before advancing or retrying."}
          {step === 3 && "Execution pauses at human approval gate."}
          {step === 4 && "Approved by human operator. Output finalized."}
        </p>
      </div>
      <button className="run-button" onClick={() => setStep((s) => (s + 1) % WF_STATES.length)}>
        {step < WF_STATES.length - 1 ? "Advance state →" : "Reset preview ↺"}
      </button>
    </>
  );
}

export function DeliveryDemo() {
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function ping() {
    setBusy(true);
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      const data = await res.json();
      setStatus(`${data.status.toUpperCase()} · ${data.model} · Node ${data.node}`);
    } catch {
      setStatus("Unreachable");
    }
    setBusy(false);
  }

  return (
    <>
      <label>Live deployment probe (/api/health)</label>
      <button className="run-button" onClick={ping} disabled={busy}>{busy ? "Checking…" : "Check health endpoint ↗"}</button>
      {status && (
        <div className="demo-result" aria-live="polite">
          <strong>Runtime status</strong>
          <p>{status}</p>
        </div>
      )}
    </>
  );
}

export function IngestionDemo() {
  const [sample, setSample] = useState("ama.mensah@ghana.co · +233 24 555 0192 · sk_live_9981abc");
  const [redacted, setRedacted] = useState<string | null>(null);

  function scrub() {
    const out = sample
      .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, (m) => `${m[0]}***@${m.split("@")[1]}`)
      .replace(/(?:\+?\d[\d\s\-()]{7,15}\d)/g, (m) => `***-***-${m.replace(/\D/g, "").slice(-2)}`)
      .replace(/\b(?:sk|pk|tok|key)_[A-Za-z0-9_-]{6,}\b/gi, "[REDACTED_KEY]");
    setRedacted(out);
  }

  return (
    <>
      <label htmlFor="ing-prev">Test boundary PII scrubber</label>
      <div className="demo-input-row">
        <input id="ing-prev" value={sample} onChange={(e) => { setSample(e.target.value); setRedacted(null); }} />
        <button onClick={scrub}>Scrub ↗</button>
      </div>
      {redacted && (
        <div className="demo-result" aria-live="polite">
          <strong>Redacted output</strong>
          <p>{redacted}</p>
        </div>
      )}
    </>
  );
}

export function PilotDemo() {
  const [tickets, setTickets] = useState(5000);
  const currentCost = Math.round((tickets * 8) / 60 * 25);
  const aiCost = Math.round(tickets * 0.65 * 0.012 + 120);
  const netSavings = Math.round(currentCost * 0.65 - aiCost);

  return (
    <>
      <label htmlFor="pilot-prev">Monthly tickets: {tickets.toLocaleString()} (8 min @ $25/hr)</label>
      <input
        id="pilot-prev"
        type="range"
        min={1000}
        max={25000}
        step={1000}
        value={tickets}
        onChange={(e) => setTickets(Number(e.target.value))}
      />
      <div className="demo-result">
        <strong>Projected 65% routine automation</strong>
        <p>Current spend: ${currentCost.toLocaleString()}/mo · AI + infra: ${aiCost.toLocaleString()}/mo · Net savings: ${netSavings.toLocaleString()}/mo</p>
      </div>
    </>
  );
}
