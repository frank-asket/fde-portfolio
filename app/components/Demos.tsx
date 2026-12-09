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
