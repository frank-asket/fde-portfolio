"use client";

import { useState } from "react";
import { api } from "../../lib/client";
import { ErrorBox, Page } from "../../components/AppUI";

type Answer = { answer: string; abstained: boolean; modelCalled: boolean; citations: string[]; invalidCitations: string[]; sources: { id: string; label: string; text: string; score: number }[] };

const SAMPLE_QS = ["How do I request annual leave?", "How many days can I work remotely?", "How long must my password be?", "What is the stock vesting schedule?"];

export default function RagApp() {
  const [mode, setMode] = useState<"sample" | "custom">("sample");
  const [text, setText] = useState("");
  const [question, setQuestion] = useState(SAMPLE_QS[0]);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Answer | null>(null);
  const [err, setErr] = useState<{ error?: string; code?: string }>({});

  async function ask() {
    setBusy(true); setErr({}); setRes(null);
    const body = mode === "custom" ? { question, docs: [{ name: "My documents", text }] } : { question };
    const r = await api<Answer>("/api/rag", body);
    if (r.error) setErr(r); else setRes(r.data!);
    setBusy(false);
  }

  async function loadFile(f: File | undefined) {
    if (!f) return;
    if (f.size > 100_000) return setErr({ error: "File too large. Keep it under 100 KB of plain text." });
    const incoming = (await f.text()).slice(0, 20_000);
    setText((t) => `${t}${t ? "\n\n" : ""}${incoming}`.slice(0, 20_000));
  }

  return (
    <Page number="01" title="Enterprise RAG Assistant" intro="Retrieves passages from a knowledge base, asks Claude to answer only from them with citations, and checks every citation against what was actually retrieved.">
      <div className="app-card">
        <div className="seg" role="group" aria-label="Knowledge base">
          <button aria-pressed={mode === "sample"} onClick={() => setMode("sample")}>Sample policy pack</button>
          <button aria-pressed={mode === "custom"} onClick={() => setMode("custom")}>Paste my own text</button>
        </div>
        {mode === "custom" && (
          <>
            <label htmlFor="kb">Your documents (separate paragraphs with a blank line)</label>
            <textarea id="kb" rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste policies, FAQs or notes. Up to 20,000 characters." />
            <input type="file" accept=".txt,.md" aria-label="Upload a text file" onChange={(e) => loadFile(e.target.files?.[0])} />
            <p className="hint">Text is sent to the model for this request only and is not stored. Don&apos;t paste anything confidential.</p>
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
          <strong>{res.abstained ? "Abstained" : "Answer"}</strong>
          <p className="answer">{res.answer}</p>
          {res.invalidCitations.length > 0 && <p className="warn">Model cited sources that were not retrieved: {res.invalidCitations.join(", ")}. Those citations were discarded.</p>}
          <h3>Retrieved sources</h3>
          <ul className="evidence">
            {res.sources.map((s) => (
              <li key={s.id} className={res.citations.includes(s.id) ? "cited" : ""}>
                <b>[{s.id}] {s.label}</b> {res.citations.includes(s.id) && <em>cited</em>}
                <span>{s.text}</span>
              </li>
            ))}
            {!res.sources.length && <li>No passage shared a term with the question, so the model was not called.</li>}
          </ul>
        </div>
      )}
    </Page>
  );
}
