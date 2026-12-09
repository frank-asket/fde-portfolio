"use client";

import { useEffect, useState } from "react";
import { api } from "../../lib/client";
import { ErrorBox, Page } from "../../components/AppUI";

type CaseResult = {
  id: string;
  question: string;
  expectedSource?: string | null;
  citations?: string[];
  latencyMs?: number;
  answer: string;
  passed: boolean;
  checks: { name: string; ok: boolean }[];
};

type EvalRun = {
  id: string;
  at: string;
  version: string;
  split: string;
  promptVariant: "strict" | "detailed";
  useHybrid: boolean;
  topK: number;
  passed: number;
  total: number;
  avgMs: number;
  results: CaseResult[];
};

type CustomCase = { id: string; question: string; expectedSource: string | null };

const SOURCE_OPTIONS = [
  { id: "", label: "Should abstain (no evidence)" },
  { id: "hb-2.1", label: "[hb-2.1] Leave Policy 2.1" },
  { id: "hb-2.3", label: "[hb-2.3] Leave Policy 2.3" },
  { id: "hb-4.2", label: "[hb-4.2] Remote Work 4.2" },
  { id: "ex-1.1", label: "[ex-1.1] Reimbursement 1.1" },
  { id: "ex-1.4", label: "[ex-1.4] Travel 1.4" },
  { id: "sec-3.1", label: "[sec-3.1] Passwords 3.1" },
  { id: "eng-1.2", label: "[eng-1.2] Incident Response 1.2" },
  { id: "eng-2.1", label: "[eng-2.1] Deployment Windows 2.1" },
  { id: "fin-3.2", label: "[fin-3.2] Vendor Onboarding 3.2" },
  { id: "pub-1.1", label: "[pub-1.1] IT Helpdesk 1.1" },
];

export default function EvalApp() {
  const [split, setSplit] = useState<"dev" | "held-out" | "all">("dev");
  const [promptVariant, setPromptVariant] = useState<"strict" | "detailed">("strict");
  const [useHybrid, setUseHybrid] = useState(false);
  const [topK, setTopK] = useState(4);
  const [customCases, setCustomCases] = useState<CustomCase[]>([]);
  const [newQ, setNewQ] = useState("");
  const [newExpected, setNewExpected] = useState("fin-3.2");

  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<EvalRun[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [baselineId, setBaselineId] = useState<string>("");
  const [err, setErr] = useState<{ error?: string; code?: string }>({});

  useEffect(() => {
    api<{ history: EvalRun[] }>("/api/eval").then((r) => {
      if (r.data?.history?.length) {
        setHistory(r.data.history);
        setSelectedId(r.data.history[0].id);
        if (r.data.history[1]) setBaselineId(r.data.history[1].id);
      }
    });
  }, []);

  async function run() {
    setBusy(true);
    setErr({});
    const r = await api<{ runId: string; history: EvalRun[] }>("/api/eval", {
      split,
      promptVariant,
      useHybrid,
      topK,
      customCases,
    });
    if (r.error) setErr(r);
    else if (r.data) {
      setHistory(r.data.history);
      if (selectedId) setBaselineId(selectedId);
      setSelectedId(r.data.runId);
    }
    setBusy(false);
  }

  function addCustomCase() {
    if (!newQ.trim() || customCases.length >= 8) return;
    setCustomCases((prev) => [
      ...prev,
      { id: `c${prev.length + 1}`, question: newQ.trim(), expectedSource: newExpected || null },
    ]);
    setNewQ("");
  }

  const current = history.find((h) => h.id === selectedId) ?? history[0] ?? null;
  const baseline = history.find((h) => h.id === baselineId) ?? null;
  const was = (id: string) => baseline?.results.find((r) => r.id === id)?.passed;

  return (
    <Page
      number="03"
      title="LLM Evaluation Lab"
      intro="Runs versioned dev and held-out golden datasets through the live RAG pipeline from app 01. Grade deterministically on citations and abstention, tune retrieval/prompt configs, and diff runs for regressions."
    >
      <div className="app-card">
        <div className="grid-two">
          <div>
            <label htmlFor="split">Dataset split</label>
            <select id="split" className="app-select" value={split} onChange={(e) => setSplit(e.target.value as "dev" | "held-out" | "all")}>
              <option value="dev">Dev Golden Set (6 cases)</option>
              <option value="held-out">Held-Out Split (4 cases)</option>
              <option value="all">Full Suite (10 cases)</option>
            </select>
          </div>
          <div>
            <label htmlFor="pv">Prompt variant</label>
            <select id="pv" className="app-select" value={promptVariant} onChange={(e) => setPromptVariant(e.target.value as "strict" | "detailed")}>
              <option value="strict">Strict grounding (&lt;80 words)</option>
              <option value="detailed">Detailed policy citation (&lt;140 words)</option>
            </select>
          </div>
          <div>
            <label htmlFor="ret">Retrieval mode</label>
            <select id="ret" className="app-select" value={useHybrid ? "hybrid" : "lexical"} onChange={(e) => setUseHybrid(e.target.value === "hybrid")}>
              <option value="lexical">Lexical term matching</option>
              <option value="hybrid">Hybrid (Lexical + Gemini Embeddings)</option>
            </select>
          </div>
          <div>
            <label htmlFor="topk">Top-K passages</label>
            <select id="topk" className="app-select" value={String(topK)} onChange={(e) => setTopK(Number(e.target.value))}>
              <option value="2">Top 2</option>
              <option value="4">Top 4</option>
              <option value="6">Top 6</option>
            </select>
          </div>
        </div>

        <h3>Add custom regression case ({customCases.length}/8)</h3>
        <div className="grid-two">
          <input
            placeholder="e.g. When do software vendors need legal sign-off?"
            maxLength={300}
            value={newQ}
            onChange={(e) => setNewQ(e.target.value)}
          />
          <div className="demo-input-row">
            <select className="app-select" value={newExpected} onChange={(e) => setNewExpected(e.target.value)}>
              {SOURCE_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
            <button type="button" onClick={addCustomCase} disabled={!newQ.trim() || customCases.length >= 8}>Add</button>
          </div>
        </div>
        {customCases.length > 0 && (
          <ul className="evidence">
            {customCases.map((c) => (
              <li key={c.id} className="row-between">
                <span><b>[{c.id}]</b> {c.question} → {c.expectedSource ?? "abstain"}</span>
                <button type="button" className="link-btn" onClick={() => setCustomCases((prev) => prev.filter((x) => x.id !== c.id))}>remove</button>
              </li>
            ))}
          </ul>
        )}

        <button className="run-button" onClick={run} disabled={busy}>
          {busy ? "Running evaluation…" : current ? "Run new evaluation ↗" : "Run evaluation ↗"}
        </button>
      </div>

      <ErrorBox {...err} />

      {history.length > 0 && current && (
        <div className="app-card" aria-live="polite">
          <div className="row-between">
            <strong>
              {current.id}: {current.passed}/{current.total} passed ({Math.round((current.passed / current.total) * 100)}%)
            </strong>
            <span className="hint">
              split: {current.split} · {current.promptVariant} · {current.useHybrid ? "hybrid" : "lexical"} · top-{current.topK} · avg {current.avgMs} ms
            </span>
          </div>

          {history.length > 1 && (
            <div className="grid-two" style={{ marginTop: 12 }}>
              <div>
                <label htmlFor="cur-run">Inspect run</label>
                <select id="cur-run" className="app-select" value={current.id} onChange={(e) => setSelectedId(e.target.value)}>
                  {history.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.id} — {h.passed}/{h.total} ({h.split}, {h.promptVariant}, {h.useHybrid ? "hybrid" : "lexical"})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="base-run">Compare against baseline</label>
                <select id="base-run" className="app-select" value={baseline?.id ?? ""} onChange={(e) => setBaselineId(e.target.value)}>
                  <option value="">None</option>
                  {history.filter((h) => h.id !== current.id).map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.id} — {h.passed}/{h.total} ({h.split}, {h.promptVariant})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {baseline && (
            <p className="hint" style={{ marginTop: 10 }}>
              Diff vs {baseline.id}: pass rate{" "}
              <b>
                {current.passed - baseline.passed >= 0 ? "+" : ""}
                {current.passed - baseline.passed} cases
              </b>{" "}
              · avg latency {current.avgMs - baseline.avgMs >= 0 ? "+" : ""}
              {current.avgMs - baseline.avgMs} ms
            </p>
          )}

          <ul className="evidence">
            {current.results.map((r) => {
              const prevPass = was(r.id);
              const delta = prevPass === undefined ? null : prevPass === r.passed ? null : r.passed ? "FIXED" : "REGRESSION";
              return (
                <li key={r.id}>
                  <b className={r.passed ? "ok" : "bad"}>{r.passed ? "PASS" : "FAIL"}</b> [{r.id}] {r.question}
                  {delta === "FIXED" && <em className="ok">fixed vs baseline</em>}
                  {delta === "REGRESSION" && <em className="bad">regression vs baseline</em>}
                  <span>{r.answer}</span>
                  <span>
                    {r.checks.map((c) => `${c.ok ? "✓" : "✗"} ${c.name}`).join(" · ")}
                    {r.latencyMs !== undefined ? ` · ${r.latencyMs} ms` : ""}
                  </span>
                </li>
              );
            })}
          </ul>
          <small className="hint">Persisted in server memory across runs. Use the held-out split and custom cases to test changes without overfitting.</small>
        </div>
      )}
    </Page>
  );
}
