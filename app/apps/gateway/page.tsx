"use client";

import { useEffect, useState } from "react";
import { api } from "../../lib/client";
import { ErrorBox, Page, Trace } from "../../components/AppUI";

type Audit = { at: string; caller: string; tool: string; args: string; outcome: string };
type Result = { trace: { kind: string; text: string }[]; final: string; tools: string[]; audit: Audit[] };
type Tools = { result?: { tools: { name: string; description: string }[] } };
const TASKS = ["What is the status of order A-1042?", "Which orders are in transit?", "Add a note to A-2077 saying the customer called about delivery"];

export default function GatewayApp() {
  const [token, setToken] = useState("demo-read-token");
  const [task, setTask] = useState(TASKS[2]);
  const [tools, setTools] = useState<{ name: string; description: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Result | null>(null);
  const [err, setErr] = useState<{ error?: string; code?: string }>({});

  useEffect(() => {
    api<Tools>("/api/mcp", { jsonrpc: "2.0", id: 1, method: "tools/list" }, { authorization: `Bearer ${token}` }).then((r) => setTools(r.data?.result?.tools ?? []));
  }, [token]);

  async function run() {
    setBusy(true); setErr({}); setRes(null);
    const r = await api<Result>("/api/gateway-agent", { token, task });
    if (r.error) setErr(r); else setRes(r.data!);
    setBusy(false);
  }

  return (
    <Page number="04" title="MCP Integration Gateway" intro="A small MCP-style JSON-RPC gateway with scoped tokens, schema validation and an audit log. Claude is given only the tools its token allows. Try the same write task with each token.">
      <div className="app-card">
        <div className="seg" role="group" aria-label="Token">
          <button aria-pressed={token === "demo-read-token"} onClick={() => setToken("demo-read-token")}>Read-only token</button>
          <button aria-pressed={token === "demo-write-token"} onClick={() => setToken("demo-write-token")}>Read + write token</button>
        </div>
        <p className="hint">Tools visible to this token ({tools.length}): {tools.map((t) => t.name).join(", ") || "…"}</p>
        <label htmlFor="t">Task for the agent</label>
        <textarea id="t" rows={2} maxLength={300} value={task} onChange={(e) => setTask(e.target.value)} />
        <div className="chips">{TASKS.map((t) => <button key={t} onClick={() => setTask(t)}>{t}</button>)}</div>
        <button className="run-button" onClick={run} disabled={busy || !task.trim()}>{busy ? "Running…" : "Run through gateway ↗"}</button>
        <p className="hint">Call it directly: <code>POST /api/mcp</code> with <code>Authorization: Bearer {token}</code> and a JSON-RPC body (<code>tools/list</code>, <code>tools/call</code>). These demo tokens are public by design. State resets when the server restarts.</p>
      </div>
      <ErrorBox {...err} />
      {res && (
        <div className="app-card" aria-live="polite">
          <strong>Agent result</strong>
          <p className="answer">{res.final}</p>
          <h3>Trace</h3><Trace items={res.trace} />
          <h3>Audit log (all callers, latest first)</h3>
          <table className="case-table"><thead><tr><th>Caller</th><th>Tool</th><th>Arguments</th><th>Outcome</th></tr></thead>
            <tbody>{res.audit.slice(0, 10).map((a, i) => <tr key={i}><td>{a.caller}</td><td>{a.tool}</td><td><code>{a.args}</code></td><td>{a.outcome}</td></tr>)}</tbody></table>
        </div>
      )}
    </Page>
  );
}
