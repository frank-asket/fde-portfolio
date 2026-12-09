"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "../../lib/client";
import { ErrorBox, Page, Trace } from "../../components/AppUI";

type Audit = { at: string; caller: string; tool: string; args: string; outcome: string };
type GwOrder = { id: string; status: string; customer: string; notes: string[] };
type PendingApproval = { id: string; at: string; caller: string; tool: string; args: Record<string, string>; status: string };
type CallerStats = Record<string, { calls: number; denied: number; writes: number }>;
type Snapshot = { entries: Audit[]; orders: GwOrder[]; approvals: PendingApproval[]; callerStats: CallerStats };
type AgentResult = { trace: { kind: string; text: string }[]; final: string; tools: string[] };
type Tools = { result?: { tools: { name: string; description: string; scope?: string; mutates?: boolean }[] } };

type WebhookAttempt = { attempt: number; status: number; backoffMs: number; note: string };
type WebhookDelivery = {
  id: string;
  at: string;
  eventType: string;
  idempotencyKey: string;
  signatureValid: boolean;
  deduplicated: boolean;
  status: "delivered" | "dlq" | "rejected";
  attempts: WebhookAttempt[];
  payload: Record<string, unknown>;
};
type WebhookState = { deliveries: WebhookDelivery[]; dlq: WebhookDelivery[]; processedKeys: string[] };

const TASKS = [
  "What is the status of order A-1042?",
  "Which orders are in transit?",
  "Add a note to A-2077 saying the customer called about delivery",
  "Mark order A-2077 as In transit",
];

export default function GatewayApp() {
  const [surface, setSurface] = useState<"agent" | "rpc" | "webhook">("agent");
  const [token, setToken] = useState("demo-read-token");
  const [requireWriteApproval, setRequireWriteApproval] = useState(true);
  const [task, setTask] = useState(TASKS[2]);
  const [tools, setTools] = useState<{ name: string; description: string; scope?: string; mutates?: boolean }[]>([]);
  const [busy, setBusy] = useState(false);
  const [agentRes, setAgentRes] = useState<AgentResult | null>(null);
  const [snap, setSnap] = useState<Snapshot>({ entries: [], orders: [], approvals: [], callerStats: {} });
  const [err, setErr] = useState<{ error?: string; code?: string }>({});

  // Direct JSON-RPC console state
  const [rpcMethod, setRpcMethod] = useState<"initialize" | "tools/list" | "tools/call">("tools/call");
  const [rpcParams, setRpcParams] = useState('{\n  "name": "add_order_note",\n  "arguments": { "order_id": "A-2077", "note": "Verified via JSON-RPC" }\n}');
  const [rpcOut, setRpcOut] = useState<string>("");

  // Webhook simulator state
  const [whEvent, setWhEvent] = useState("order.status_changed");
  const [whKey, setWhKey] = useState("evt_a2077_001");
  const [whFailure, setWhFailure] = useState<"none" | "transient_429" | "permanent_500" | "invalid_signature">("transient_429");
  const [whState, setWhState] = useState<WebhookState>({ deliveries: [], dlq: [], processedKeys: [] });

  const refreshSnap = useCallback(async () => {
    const [r, w] = await Promise.all([api<Snapshot>("/api/mcp/audit"), api<WebhookState>("/api/mcp/webhook")]);
    if (r.data) setSnap(r.data);
    if (w.data) setWhState(w.data);
  }, []);

  useEffect(() => {
    api<Tools>("/api/mcp", { jsonrpc: "2.0", id: 1, method: "tools/list" }, { authorization: `Bearer ${token}` }).then((r) =>
      setTools(r.data?.result?.tools ?? []),
    );
    refreshSnap();
  }, [token, refreshSnap]);

  async function runAgent() {
    setBusy(true);
    setErr({});
    setAgentRes(null);
    const r = await api<AgentResult & { audit: Audit[]; orders: GwOrder[]; approvals: PendingApproval[]; callerStats: CallerStats }>(
      "/api/gateway-agent",
      { token, task, requireWriteApproval },
    );
    if (r.error) setErr(r);
    else if (r.data) {
      setAgentRes({ trace: r.data.trace, final: r.data.final, tools: r.data.tools });
      setSnap({
        entries: r.data.audit,
        orders: r.data.orders,
        approvals: r.data.approvals,
        callerStats: r.data.callerStats,
      });
    }
    setBusy(false);
  }

  async function sendRpc() {
    setErr({});
    let params: unknown = undefined;
    if (rpcMethod === "tools/call") {
      try {
        params = JSON.parse(rpcParams);
      } catch {
        setErr({ error: "Params must be valid JSON." });
        return;
      }
    }
    const r = await api<unknown>("/api/mcp", { jsonrpc: "2.0", id: Date.now(), method: rpcMethod, params }, { authorization: `Bearer ${token}` });
    setRpcOut(JSON.stringify(r.data ?? r, null, 2));
    refreshSnap();
  }

  async function sendWebhook() {
    setErr({});
    const r = await api<WebhookState & { delivery: WebhookDelivery }>("/api/mcp/webhook", {
      eventType: whEvent,
      idempotencyKey: whKey,
      failureMode: whFailure,
      payload: { order_id: "A-2077", status: "In transit", source: "erp-sync" },
    });
    if (r.error) setErr(r);
    else if (r.data) setWhState({ deliveries: r.data.deliveries, dlq: r.data.dlq, processedKeys: r.data.processedKeys });
  }

  async function replayWebhook(id: string) {
    const r = await api<{ state: WebhookState }>("/api/mcp/webhook", { action: "replay", id });
    if (r.data?.state) setWhState(r.data.state);
  }

  async function decideApproval(id: string, approve: boolean) {
    const r = await api<Snapshot>("/api/mcp/audit", { id, approve });
    if (r.data) setSnap(r.data);
  }

  async function reset() {
    const [res, wRes] = await Promise.all([fetch("/api/mcp/audit", { method: "DELETE" }), fetch("/api/mcp/webhook", { method: "DELETE" })]);
    setSnap(await res.json());
    setWhState(await wRes.json());
    setAgentRes(null);
    setRpcOut("");
  }

  const pendingApprovals = snap.approvals.filter((a) => a.status === "pending");

  return (
    <Page
      number="04"
      title="MCP Integration Gateway"
      intro="A permission-aware MCP JSON-RPC gateway with scoped bearer tokens, schema validation, write-tool human approval hooks, an audit log, and resilient webhook delivery with HMAC verification and idempotency."
    >
      <div className="app-card">
        <div className="row-between">
          <div className="seg" role="group" aria-label="Surface">
            <button aria-pressed={surface === "agent"} onClick={() => setSurface("agent")}>Agent + Gateway</button>
            <button aria-pressed={surface === "rpc"} onClick={() => setSurface("rpc")}>JSON-RPC Console</button>
            <button aria-pressed={surface === "webhook"} onClick={() => setSurface("webhook")}>Webhook &amp; Retry Sim</button>
          </div>
          <button type="button" className="link-btn" onClick={reset}>Reset gateway</button>
        </div>

        {surface !== "webhook" ? (
          <>
            <label>Caller bearer token</label>
            <div className="seg" role="group" aria-label="Token">
              <button aria-pressed={token === "demo-read-token"} onClick={() => setToken("demo-read-token")}>Read-only</button>
              <button aria-pressed={token === "demo-write-token"} onClick={() => setToken("demo-write-token")}>Read + write</button>
              <button aria-pressed={token === "demo-admin-token"} onClick={() => setToken("demo-admin-token")}>Admin</button>
            </div>

            <p className="hint">
              Tools visible to <code>{token}</code> ({tools.length}): {tools.map((t) => `${t.name} [${t.scope}]`).join(", ") || "…"}
            </p>
          </>
        ) : null}

        {surface === "agent" && (
          <>
            <label htmlFor="t">Task for the agent</label>
            <textarea id="t" rows={2} maxLength={300} value={task} onChange={(e) => setTask(e.target.value)} />
            <div className="chips">{TASKS.map((t) => <button key={t} onClick={() => setTask(t)}>{t}</button>)}</div>
            <div className="row-between" style={{ marginTop: 12 }}>
              <label className="inline-check">
                <input type="checkbox" checked={requireWriteApproval} onChange={(e) => setRequireWriteApproval(e.target.checked)} />
                Require human approval hook for write/admin tools
              </label>
              <button className="run-button" style={{ marginTop: 0 }} onClick={runAgent} disabled={busy || !task.trim()}>
                {busy ? "Running…" : "Run through gateway ↗"}
              </button>
            </div>
          </>
        )}

        {surface === "rpc" && (
          <>
            <label htmlFor="rpc-m">JSON-RPC Method</label>
            <select id="rpc-m" className="app-select" value={rpcMethod} onChange={(e) => setRpcMethod(e.target.value as "initialize" | "tools/list" | "tools/call")}>
              <option value="initialize">initialize</option>
              <option value="tools/list">tools/list</option>
              <option value="tools/call">tools/call</option>
            </select>
            {rpcMethod === "tools/call" && (
              <>
                <label htmlFor="rpc-p">params (JSON)</label>
                <textarea id="rpc-p" rows={4} value={rpcParams} onChange={(e) => setRpcParams(e.target.value)} style={{ fontFamily: "DM Mono, monospace", fontSize: 12 }} />
              </>
            )}
            <button className="run-button" onClick={sendRpc}>Send JSON-RPC to POST /api/mcp ↗</button>
            {rpcOut && <pre className="code" style={{ marginTop: 12 }}>{rpcOut}</pre>}
          </>
        )}

        {surface === "webhook" && (
          <>
            <div className="grid-two">
              <div>
                <label htmlFor="wh-ev">Event type</label>
                <input id="wh-ev" value={whEvent} maxLength={60} onChange={(e) => setWhEvent(e.target.value)} />
              </div>
              <div>
                <label htmlFor="wh-key">Idempotency key (send twice to test deduplication)</label>
                <div className="demo-input-row">
                  <input id="wh-key" value={whKey} maxLength={80} onChange={(e) => setWhKey(e.target.value)} />
                  <button type="button" onClick={() => setWhKey(`evt_${Math.random().toString(36).slice(2, 8)}`)}>New key</button>
                </div>
              </div>
            </div>
            <label htmlFor="wh-mode">Downstream simulation mode</label>
            <select id="wh-mode" className="app-select" value={whFailure} onChange={(e) => setWhFailure(e.target.value as typeof whFailure)}>
              <option value="none">Healthy downstream (200 OK on attempt 1)</option>
              <option value="transient_429">Transient 429 + 503 → Exponential backoff → 200 OK</option>
              <option value="permanent_500">Permanent 500 → Exhaust retries → Route to DLQ</option>
              <option value="invalid_signature">Tampered HMAC-SHA256 signature → 401 Reject</option>
            </select>
            <button className="run-button" onClick={sendWebhook}>Dispatch signed webhook ↗</button>
          </>
        )}
      </div>

      <ErrorBox {...err} />

      {surface === "webhook" && (
        <>
          {whState.dlq.length > 0 && (
            <div className="app-card">
              <strong>Webhook Dead-Letter Queue ({whState.dlq.length})</strong>
              <ul className="evidence">
                {whState.dlq.map((d) => (
                  <li key={d.id} className="row-between">
                    <span>
                      <b className="bad">{d.id}</b> {d.eventType} (<code>{d.idempotencyKey}</code>) — failed after {d.attempts.length} attempts
                    </span>
                    <button type="button" onClick={() => replayWebhook(d.id)}>Replay now</button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="app-card">
            <strong>Webhook delivery trace ({whState.deliveries.length})</strong>
            {whState.deliveries.length === 0 ? (
              <p className="hint">No webhook events dispatched yet. Try sending the same idempotency key twice, or simulate a transient 429 retry.</p>
            ) : (
              <ul className="evidence">
                {whState.deliveries.map((d) => (
                  <li key={d.id}>
                    <b className={d.status === "delivered" ? "ok" : "bad"}>{d.status.toUpperCase()}</b>{" "}
                    <b>{d.id}</b> {d.eventType} · key <code>{d.idempotencyKey}</code>
                    {d.deduplicated && <em className="ok">deduplicated</em>}
                    {!d.signatureValid && <em className="bad">bad hmac</em>}
                    <span>
                      {d.attempts.map((a) => `#${a.attempt} → HTTP ${a.status} (${a.backoffMs}ms backoff): ${a.note}`).join(" | ")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      {agentRes && surface === "agent" && (
        <div className="app-card" aria-live="polite">
          <strong>Agent result</strong>
          <p className="answer">{agentRes.final}</p>
          <h3>Trace</h3>
          <Trace items={agentRes.trace} />
        </div>
      )}

      {snap.approvals.length > 0 && surface !== "webhook" && (
        <div className="app-card">
          <strong>Write-tool approval hook ({pendingApprovals.length} pending)</strong>
          <ul className="evidence">
            {snap.approvals.map((a) => (
              <li key={a.id}>
                <div className="row-between">
                  <span>
                    <b className={a.status === "pending" ? "bad" : a.status === "approved" ? "ok" : ""}>{a.status.toUpperCase()}</b>{" "}
                    <b>{a.id}</b> {a.tool} <code>{JSON.stringify(a.args)}</code>
                  </span>
                  {a.status === "pending" && (
                    <span className="demo-input-row">
                      <button type="button" onClick={() => decideApproval(a.id, true)}>Approve &amp; Execute</button>
                      <button type="button" className="secondary-btn" onClick={() => decideApproval(a.id, false)}>Reject</button>
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {surface !== "webhook" && (
        <div className="app-card">
          <strong>Gateway state &amp; audit log</strong>
          {Object.keys(snap.callerStats).length > 0 && (
            <div className="tags" style={{ marginTop: 10 }}>
              {Object.entries(snap.callerStats).map(([caller, st]) => (
                <span key={caller}>{caller}: {st.calls} calls · {st.writes} writes · {st.denied} denied</span>
              ))}
            </div>
          )}
          <table className="case-table">
            <thead><tr><th>Order</th><th>Status</th><th>Customer</th><th>Notes</th></tr></thead>
            <tbody>
              {snap.orders.map((o) => (
                <tr key={o.id}><td>{o.id}</td><td>{o.status}</td><td>{o.customer}</td><td>{o.notes.length ? o.notes.join(" | ") : "—"}</td></tr>
              ))}
            </tbody>
          </table>
          <h3>Audit log (latest first)</h3>
          {snap.entries.length === 0 ? (
            <p className="hint">No tool calls recorded yet.</p>
          ) : (
            <table className="case-table">
              <thead><tr><th>Caller</th><th>Tool</th><th>Arguments</th><th>Outcome</th></tr></thead>
              <tbody>
                {snap.entries.slice(0, 12).map((a, i) => (
                  <tr key={i}><td>{a.caller}</td><td>{a.tool}</td><td><code>{a.args}</code></td><td>{a.outcome}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </Page>
  );
}
