"use client";

import { useEffect, useState } from "react";
import { api } from "../../lib/client";
import { ErrorBox, Page } from "../../components/AppUI";

type CanonicalOrder = {
  order_id: string;
  customer_name: string;
  email: string;
  amount_usd: number;
  status: string;
  notes: string;
  updated_at: string;
};

type DryRunRow = { action: "INSERT" | "UPDATE"; rowIndex: number; record: CanonicalOrder; changes?: string[] };
type DlqRow = { id: string; rowIndex: number; raw: Record<string, string>; errors: string[]; at: string };
type PiiStats = { emails: number; phones: number; tokens: number; nationalIds: number };
type IngestionRes = {
  batchId: string;
  format: string;
  mappingMode: string;
  headerMap: Record<string, string>;
  totalRows: number;
  validRows: DryRunRow[];
  dlqRows: DlqRow[];
  piiStats: PiiStats;
};

const SAMPLES = [
  {
    name: "Dirty E-commerce CSV",
    payload: `Order #,Client,Email Address,Order_Total,Order_Status,Memo
A-1042,Ama Mensah,ama.mensah@ghana.co,$145.00,Delivered,Call +233 24 555 0192 at gate
A-4011,Kwame Nkrumah,kwame@accra.io,230.50,Processing,API key sk_live_9981abc leaked in ticket
bad-id,No Email User,not-an-email,-15,UnknownStatus,Missing valid fields
A-4011,Duplicate Row,dup@accra.io,99.00,Pending,Duplicate order id check`,
  },
  {
    name: "Malformed ERP JSON",
    payload: JSON.stringify(
      [
        { ref: "A-5020", full_name: "Esi Owusu", contact_email: "esi@enterprise.org", total: "480", state: "in_transit", comments: "ID GHA-123456789-0 verified" },
        { ref: "A-2077", full_name: "Ama Mensah", contact_email: "ama@example.com", total: "120", state: "shipped", comments: "Dispatched from hub" },
        { ref: "999", full_name: "", contact_email: "bad", total: "abc", state: "lost", comments: "Broken row" },
      ],
      null,
      2,
    ),
  },
];

export default function IngestionApp() {
  const [payload, setPayload] = useState(SAMPLES[0].payload);
  const [piiMode, setPiiMode] = useState<"mask" | "hash">("mask");
  const [useAiMapping, setUseAiMapping] = useState(true);
  const [busy, setBusy] = useState(false);
  const [dryRun, setDryRun] = useState<IngestionRes | null>(null);
  const [committedId, setCommittedId] = useState<string | null>(null);
  const [warehouse, setWarehouse] = useState<CanonicalOrder[]>([]);
  const [dlq, setDlq] = useState<DlqRow[]>([]);
  const [editing, setEditing] = useState<Record<string, { order_id: string; customer_name: string; email: string; amount_usd: string; status: string }>>({});
  const [err, setErr] = useState<{ error?: string; code?: string }>({});

  async function refreshState() {
    const r = await api<{ warehouse: CanonicalOrder[]; dlq: DlqRow[] }>("/api/ingestion");
    if (r.data) {
      setWarehouse(r.data.warehouse);
      setDlq(r.data.dlq);
    }
  }

  useEffect(() => {
    refreshState();
  }, []);

  async function runDryRun() {
    setBusy(true);
    setErr({});
    setCommittedId(null);
    const r = await api<IngestionRes>("/api/ingestion", { payload, piiMode, useAiMapping });
    if (r.error) setErr(r);
    else if (r.data) {
      setDryRun(r.data);
      await refreshState();
    }
    setBusy(false);
  }

  async function commit() {
    if (!dryRun) return;
    setErr({});
    const r = await api<{ committed: number; warehouse: CanonicalOrder[] }>("/api/ingestion", {
      action: "commit",
      batchId: dryRun.batchId,
    });
    if (r.error) setErr(r);
    else if (r.data) {
      setWarehouse(r.data.warehouse);
      setCommittedId(dryRun.batchId);
    }
  }

  async function replay(row: DlqRow) {
    setErr({});
    const patch = editing[row.id] ?? {
      order_id: row.raw.order_id || row.raw["Order #"] || row.raw.ref || "A-9001",
      customer_name: row.raw.customer_name || row.raw.Client || row.raw.full_name || "Fixed Customer",
      email: row.raw.email || row.raw["Email Address"] || row.raw.contact_email || "fixed@example.com",
      amount_usd: "100",
      status: "Processing",
    };
    const r = await api<{ ok: boolean; errors?: string[]; dlq: DlqRow[]; warehouse: CanonicalOrder[] }>("/api/ingestion", {
      action: "replay",
      dlqId: row.id,
      piiMode,
      patched: patch,
    });
    if (r.error) setErr(r);
    else if (r.data) {
      setDlq(r.data.dlq);
      setWarehouse(r.data.warehouse);
      if (!r.data.ok && r.data.errors) {
        setErr({ error: `Replay still invalid: ${r.data.errors.join("; ")}` });
      }
    }
  }

  async function loadFile(f: File | undefined) {
    if (!f) return;
    if (f.size > 50_000) return setErr({ error: "Keep sample upload under 50 KB." });
    setPayload((await f.text()).slice(0, 35_000));
  }

  async function reset() {
    const res = await fetch("/api/ingestion", { method: "DELETE" });
    const d = await res.json();
    setWarehouse(d.warehouse);
    setDlq(d.dlq);
    setDryRun(null);
    setCommittedId(null);
  }

  return (
    <Page
      number="07"
      title="Customer Data Ingestion & PII Pipeline"
      intro="Turns messy customer CSV and JSON exports into validated warehouse records. Infers column mappings, masks or hashes PII before storage, computes dry-run diffs, and routes invalid rows to a replayable dead-letter queue."
    >
      <div className="app-card">
        <div className="row-between">
          <label>Sample customer exports</label>
          <button type="button" className="link-btn" onClick={reset}>Reset warehouse &amp; DLQ</button>
        </div>
        <div className="chips" style={{ marginTop: 4, marginBottom: 10 }}>
          {SAMPLES.map((s) => (
            <button key={s.name} onClick={() => setPayload(s.payload)}>{s.name}</button>
          ))}
        </div>
        <label htmlFor="ing-raw">Raw CSV or JSON payload</label>
        <textarea
          id="ing-raw"
          rows={7}
          value={payload}
          onChange={(e) => setPayload(e.target.value)}
          style={{ fontFamily: "DM Mono, monospace", fontSize: 12 }}
        />
        <div className="grid-two" style={{ marginTop: 12 }}>
          <div>
            <label htmlFor="pii-mode">PII redaction policy</label>
            <select id="pii-mode" className="app-select" value={piiMode} onChange={(e) => setPiiMode(e.target.value as "mask" | "hash")}>
              <option value="mask">Mask PII (a***@domain.com, ***-**-92)</option>
              <option value="hash">Deterministic SHA-256 hash</option>
            </select>
          </div>
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "flex-end", gap: 8 }}>
            <input type="file" accept=".csv,.json,.txt" aria-label="Upload CSV or JSON" onChange={(e) => loadFile(e.target.files?.[0])} />
            <label className="inline-check">
              <input type="checkbox" checked={useAiMapping} onChange={(e) => setUseAiMapping(e.target.checked)} />
              Gemini-assisted mapping for unknown headers
            </label>
          </div>
        </div>
        <button className="run-button" onClick={runDryRun} disabled={busy || !payload.trim()}>
          {busy ? "Validating & redacting…" : "Run ingestion dry-run ↗"}
        </button>
      </div>

      <ErrorBox {...err} />

      {dryRun && (
        <div className="app-card" aria-live="polite">
          <div className="row-between">
            <strong>
              Dry-run {dryRun.batchId}: {dryRun.validRows.length} valid / {dryRun.dlqRows.length} routed to DLQ
            </strong>
            <span className="hint">format: {dryRun.format.toUpperCase()} · mapper: {dryRun.mappingMode}</span>
          </div>

          <div className="tags" style={{ marginTop: 12 }}>
            <span>Emails redacted: {dryRun.piiStats.emails}</span>
            <span>Phones redacted: {dryRun.piiStats.phones}</span>
            <span>API keys stripped: {dryRun.piiStats.tokens}</span>
            <span>National IDs stripped: {dryRun.piiStats.nationalIds}</span>
          </div>

          <h3>Schema mapping</h3>
          <p className="hint">
            {Object.entries(dryRun.headerMap)
              .map(([src, dst]) => `${src} → ${dst}`)
              .join(" · ") || "No recognized headers"}
          </p>

          {dryRun.validRows.length > 0 && (
            <>
              <div className="row-between" style={{ marginTop: 14 }}>
                <h3>Dry-run diff preview</h3>
                {committedId === dryRun.batchId ? (
                  <span className="ok"><b>Committed to warehouse</b></span>
                ) : (
                  <button type="button" className="run-button" style={{ marginTop: 0 }} onClick={commit}>
                    Commit {dryRun.validRows.length} rows to warehouse ↗
                  </button>
                )}
              </div>
              <table className="case-table">
                <thead><tr><th>Diff</th><th>Order</th><th>Customer</th><th>Redacted Email</th><th>Amount</th><th>Status</th><th>Notes</th></tr></thead>
                <tbody>
                  {dryRun.validRows.map((r) => (
                    <tr key={r.rowIndex}>
                      <td><b className={r.action === "INSERT" ? "ok" : ""}>{r.action}</b>{r.changes ? ` (${r.changes.join(", ")})` : ""}</td>
                      <td>{r.record.order_id}</td>
                      <td>{r.record.customer_name}</td>
                      <td><code>{r.record.email}</code></td>
                      <td>${r.record.amount_usd}</td>
                      <td>{r.record.status}</td>
                      <td>{r.record.notes || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      )}

      {dlq.length > 0 && (
        <div className="app-card">
          <strong>Dead-Letter Queue ({dlq.length} failed rows)</strong>
          <ul className="evidence">
            {dlq.map((d) => {
              const form = editing[d.id] ?? {
                order_id: d.raw.order_id || d.raw["Order #"] || d.raw.ref || "A-9001",
                customer_name: d.raw.customer_name || d.raw.Client || d.raw.full_name || "Fixed Customer",
                email: d.raw.email || d.raw["Email Address"] || d.raw.contact_email || "fixed@example.com",
                amount_usd: "100",
                status: "Processing",
              };
              return (
                <li key={d.id}>
                  <b className="bad">{d.id}</b> (row #{d.rowIndex}) — {d.errors.join(" · ")}
                  <span>Raw: <code>{JSON.stringify(d.raw)}</code></span>
                  <div className="grid-two" style={{ marginTop: 8 }}>
                    <input
                      aria-label="Fix order id"
                      value={form.order_id}
                      onChange={(e) => setEditing((prev) => ({ ...prev, [d.id]: { ...form, order_id: e.target.value } }))}
                      placeholder="Order ID (A-1234)"
                    />
                    <input
                      aria-label="Fix email"
                      value={form.email}
                      onChange={(e) => setEditing((prev) => ({ ...prev, [d.id]: { ...form, email: e.target.value } }))}
                      placeholder="Email"
                    />
                    <input
                      aria-label="Fix customer name"
                      value={form.customer_name}
                      onChange={(e) => setEditing((prev) => ({ ...prev, [d.id]: { ...form, customer_name: e.target.value } }))}
                      placeholder="Customer name"
                    />
                    <div className="demo-input-row">
                      <input
                        aria-label="Fix amount"
                        value={form.amount_usd}
                        onChange={(e) => setEditing((prev) => ({ ...prev, [d.id]: { ...form, amount_usd: e.target.value } }))}
                        placeholder="Amount"
                      />
                      <button type="button" onClick={() => replay(d)}>Replay row</button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="app-card">
        <strong>Target warehouse records ({warehouse.length})</strong>
        <table className="case-table">
          <thead><tr><th>Order</th><th>Customer</th><th>Email</th><th>Amount</th><th>Status</th><th>Notes</th></tr></thead>
          <tbody>
            {warehouse.map((w) => (
              <tr key={w.order_id}>
                <td>{w.order_id}</td>
                <td>{w.customer_name}</td>
                <td><code>{w.email}</code></td>
                <td>${w.amount_usd}</td>
                <td>{w.status}</td>
                <td>{w.notes || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Page>
  );
}
