"use client";

import { useState } from "react";
import { api } from "../../lib/client";
import { ErrorBox, Page } from "../../components/AppUI";

type Res = { version: string; passed: number; total: number; results: { id: string; question: string; answer: string; passed: boolean; checks: { name: string; ok: boolean }[] }[] };

export default function EvalApp() {
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Res | null>(null);
  const [prev, setPrev] = useState<Res | null>(null);
  const [err, setErr] = useState<{ error?: string; code?: string }>({});

  async function run() {
    setBusy(true); setErr({});
    const r = await api<Res>("/api/eval", {});
    if (r.error) setErr(r); else { setPrev(res); setRes(r.data!); }
    setBusy(false);
  }
  const was = (id: string) => prev?.results.find((r) => r.id === id)?.passed;

  return (
    <Page number="03" title="LLM Evaluation Lab" intro="Runs a versioned golden set through the live RAG pipeline from app 01. Grading is deterministic (citations, abstention), not model-judged. Run it twice to see regressions between runs.">
      <div className="app-card">
        <p className="hint">6 cases, 5 of which call the model. Model output varies between runs, which is exactly why you test it.</p>
        <button className="run-button" onClick={run} disabled={busy}>{busy ? "Running…" : res ? "Run again ↗" : "Run evaluation ↗"}</button>
      </div>
      <ErrorBox {...err} />
      {res && (
        <div className="app-card" aria-live="polite">
          <strong>{res.passed} of {res.total} cases passed · golden set {res.version}</strong>
          <ul className="evidence">
            {res.results.map((r) => (
              <li key={r.id}>
                <b className={r.passed ? "ok" : "bad"}>{r.passed ? "PASS" : "FAIL"}</b> {r.question}
                {was(r.id) !== undefined && was(r.id) !== r.passed && <em className="bad"> changed since last run</em>}
                <span>{r.answer}</span>
                <span>{r.checks.map((c) => `${c.ok ? "✓" : "✗"} ${c.name}`).join(" · ")}</span>
              </li>
            ))}
          </ul>
          <small className="hint">This measures the demo pipeline on 6 hand-written cases. It is a regression check, not a benchmark.</small>
        </div>
      )}
    </Page>
  );
}
