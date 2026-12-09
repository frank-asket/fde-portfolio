"use client";

import { useEffect, useState } from "react";
import { api } from "../../lib/client";
import { ErrorBox, Page } from "../../components/AppUI";

type SourceHit = {
  id: string;
  label: string;
  text: string;
  score: number;
  lexicalScore: number;
  semanticScore: number | null;
  tenant: string;
  updatedAt: string;
};

type Answer = {
  answer: string;
  abstained: boolean;
  modelCalled: boolean;
  citations: string[];
  invalidCitations: string[];
  sources: SourceHit[];
  tenant: string;
  filteredOutCount: number;
  accessibleCount: number;
  retrievalMode: "hybrid" | "lexical";
  latencyMs: number;
};

type FeedbackEntry = {
  id: string;
  at: string;
  question: string;
  rating: "accurate" | "missing_context" | "citation_issue";
  note: string;
  citations: string[];
  tenant: string;
};

const SAMPLE_QS = [
  "How do I request annual leave?",
  "What is the incident response SLA for Sev-1?",
  "Can we deploy on Friday afternoons?",
  "How long must my password be?",
  "What is the stock vesting schedule?",
];

const TENANTS = [
  { id: "all", label: "All tenants (Admin)" },
  { id: "hr", label: "HR + Public" },
  { id: "engineering", label: "Engineering + Public" },
  { id: "finance", label: "Finance + Public" },
  { id: "public", label: "Public only" },
];

export default function RagApp() {
  const [mode, setMode] = useState<"sample" | "custom">("sample");
  const [tenant, setTenant] = useState("all");
  const [useHybrid, setUseHybrid] = useState(true);
  const [text, setText] = useState("");
  const [question, setQuestion] = useState(SAMPLE_QS[0]);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Answer | null>(null);
  const [err, setErr] = useState<{ error?: string; code?: string }>({});
  const [feedbackLog, setFeedbackLog] = useState<FeedbackEntry[]>([]);
  const [feedbackNote, setFeedbackNote] = useState("");
  const [feedbackSent, setFeedbackSent] = useState<string | null>(null);

  useEffect(() => {
    api<{ entries: FeedbackEntry[] }>("/api/rag/feedback").then((r) => {
      if (r.data?.entries) setFeedbackLog(r.data.entries);
    });
  }, []);

  async function ask() {
    setBusy(true);
    setErr({});
    setRes(null);
    setFeedbackSent(null);
    const body =
      mode === "custom"
        ? { question, docs: [{ name: "My documents", text }], useHybrid }
        : { question, tenant, useHybrid };
    const r = await api<Answer>("/api/rag", body);
    if (r.error) setErr(r);
    else setRes(r.data!);
    setBusy(false);
  }

  async function submitFeedback(rating: FeedbackEntry["rating"]) {
    if (!res) return;
    const r = await api<{ entry: FeedbackEntry; entries: FeedbackEntry[] }>("/api/rag/feedback", {
      question,
      rating,
      note: feedbackNote,
      citations: res.citations,
      tenant: res.tenant,
    });
    if (r.data) {
      setFeedbackLog(r.data.entries);
      setFeedbackSent(rating);
      setFeedbackNote("");
    }
  }

  async function loadFile(f: File | undefined) {
    if (!f) return;
    if (f.size > 100_000) return setErr({ error: "File too large. Keep it under 100 KB of plain text." });
    const incoming = (await f.text()).slice(0, 20_000);
    setText((t) => `${t}${t ? "\n\n" : ""}${incoming}`.slice(0, 20_000));
  }

  return (
    <Page
      number="01"
      title="Enterprise RAG Assistant"
      intro="Tenant-aware retrieval over enterprise documents. Access control filters passages before ranking, hybrid retrieval blends lexical matching with semantic embeddings, and every citation is verified against retrieved sources."
    >
      <div className="app-card">
        <div className="seg" role="group" aria-label="Knowledge base">
          <button aria-pressed={mode === "sample"} onClick={() => setMode("sample")}>Enterprise policy pack</button>
          <button aria-pressed={mode === "custom"} onClick={() => setMode("custom")}>Paste / upload my own</button>
        </div>

        {mode === "sample" ? (
          <div className="grid-two">
            <div>
              <label htmlFor="tenant">Caller tenant role (pre-retrieval ACL)</label>
              <select id="tenant" className="app-select" value={tenant} onChange={(e) => setTenant(e.target.value)}>
                {TENANTS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="retrieval-mode">Retrieval strategy</label>
              <select id="retrieval-mode" className="app-select" value={useHybrid ? "hybrid" : "lexical"} onChange={(e) => setUseHybrid(e.target.value === "hybrid")}>
                <option value="hybrid">Hybrid (Lexical + Gemini Embeddings)</option>
                <option value="lexical">Lexical term overlap only</option>
              </select>
            </div>
          </div>
        ) : (
          <>
            <label htmlFor="kb">Your documents (separate paragraphs with a blank line)</label>
            <textarea id="kb" rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste policies, FAQs or runbooks. Up to 20,000 characters." />
            <div className="row-between" style={{ marginTop: 10 }}>
              <input type="file" accept=".txt,.md" aria-label="Upload a text file" onChange={(e) => loadFile(e.target.files?.[0])} />
              <label className="inline-check">
                <input type="checkbox" checked={useHybrid} onChange={(e) => setUseHybrid(e.target.checked)} /> Hybrid embeddings
              </label>
            </div>
            <p className="hint">Text is sent for this request only and is not persisted permanently.</p>
          </>
        )}

        <label htmlFor="q">Question</label>
        <div className="demo-input-row">
          <input id="q" value={question} maxLength={300} onChange={(e) => setQuestion(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !busy && ask()} />
          <button onClick={ask} disabled={busy || !question.trim() || (mode === "custom" && !text.trim())}>{busy ? "Thinking…" : "Ask ↗"}</button>
        </div>
        {mode === "sample" && <div className="chips">{SAMPLE_QS.map((q) => <button key={q} onClick={() => setQuestion(q)}>{q}</button>)}</div>}
      </div>

      <ErrorBox {...err} />

      {res && (
        <div className="app-card" aria-live="polite">
          <div className="row-between">
            <strong>{res.abstained ? "Abstained (insufficient accessible evidence)" : "Grounded answer"}</strong>
            <span className="hint">
              {res.retrievalMode} · {res.accessibleCount} accessible / {res.filteredOutCount} blocked by ACL · {res.latencyMs} ms
            </span>
          </div>
          <p className="answer">{res.answer}</p>
          {res.invalidCitations.length > 0 && (
            <p className="warn">Model cited sources that were not retrieved: {res.invalidCitations.join(", ")}. Those citations were discarded.</p>
          )}

          <h3>Retrieved sources</h3>
          <ul className="evidence">
            {res.sources.map((s) => (
              <li key={s.id} className={res.citations.includes(s.id) ? "cited" : ""}>
                <b>[{s.id}] {s.label}</b>
                {res.citations.includes(s.id) && <em className="ok">cited</em>}
                <span>
                  tenant: {s.tenant} · updated: {s.updatedAt} · lexical: {s.lexicalScore}
                  {s.semanticScore !== null ? ` · semantic: ${s.semanticScore}` : ""} · combined: {s.score}
                </span>
                <span>{s.text}</span>
              </li>
            ))}
            {!res.sources.length && (
              <li>No accessible passage matched the query threshold (ACL blocked {res.filteredOutCount} restricted passages), so the model was not called.</li>
            )}
          </ul>

          <h3>Operator feedback capture</h3>
          <div className="feedback-bar">
            <input
              placeholder="Optional note on grounding or missing docs…"
              maxLength={240}
              value={feedbackNote}
              onChange={(e) => setFeedbackNote(e.target.value)}
            />
            <div className="chips" style={{ marginTop: 8 }}>
              <button onClick={() => submitFeedback("accurate")} disabled={!!feedbackSent}>✓ Accurate</button>
              <button onClick={() => submitFeedback("missing_context")} disabled={!!feedbackSent}>? Missing context</button>
              <button onClick={() => submitFeedback("citation_issue")} disabled={!!feedbackSent}>! Citation issue</button>
              {feedbackSent && <span className="hint" style={{ alignSelf: "center" }}>Saved feedback ({feedbackSent.replace("_", " ")})</span>}
            </div>
          </div>
        </div>
      )}

      {feedbackLog.length > 0 && (
        <div className="app-card">
          <strong>Recorded answer feedback ({feedbackLog.length})</strong>
          <ul className="evidence">
            {feedbackLog.slice(0, 6).map((f) => (
              <li key={f.id}>
                <b className={f.rating === "accurate" ? "ok" : "bad"}>{f.rating.replace("_", " ").toUpperCase()}</b> {f.question}
                <span>tenant: {f.tenant} · citations: {f.citations.join(", ") || "none"}{f.note ? ` · "${f.note}"` : ""}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Page>
  );
}
