"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "../../lib/client";
import { Page } from "../../components/AppUI";

type Health = {
  status: string;
  provider?: string;
  checks: Record<string, boolean>;
  model: string;
  rateLimitPer10Min: number;
  node: string;
  time: string;
};

type CallLog = {
  id: number;
  at: string;
  app: string;
  ok: boolean;
  ms: number;
  inTokens: number;
  outTokens: number;
  model: string;
  detail?: string;
};

type Metrics = {
  uptimeSec: number;
  costTracked: boolean;
  apps: {
    app: string;
    calls: number;
    errors: number;
    errorRate: number;
    avgMs: number;
    p95Ms: number;
    inTokens: number;
    outTokens: number;
    estCostUsd: number | null;
  }[];
  logs: CallLog[];
};

type SmokeCheck = { name: string; ok: boolean; ms: number; detail: string };

const LABELS: Record<string, string> = {
  server: "Server responding",
  modelConfigured: "AI provider configured on server",
  rateLimiterActive: "Per-IP rate limiter active",
  costTrackingConfigured: "Cost tracking prices configured (optional)",
};

export default function DeliveryApp() {
  const [health, setHealth] = useState<Health | null>(null);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [smoke, setSmoke] = useState<SmokeCheck[] | null>(null);
  const [smoking, setSmoking] = useState(false);

  const load = useCallback(async () => {
    const [h, m] = await Promise.all([api<Health>("/api/health"), api<Metrics>("/api/metrics")]);
    setHealth(h.data ?? null);
    setMetrics(m.data ?? null);
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);

  async function runSmokeTest() {
    setSmoking(true);
    const checks: SmokeCheck[] = [];

    const t0 = performance.now();
    const h = await api<Health>("/api/health");
    checks.push({
      name: "GET /api/health",
      ok: !!h.data && h.data.status === "ok",
      ms: Math.round(performance.now() - t0),
      detail: h.data ? `status=${h.data.status}, model=${h.data.model}` : h.error ?? "failed",
    });

    const t1 = performance.now();
    const rag = await api<{ abstained: boolean }>("/api/rag", { question: "What is the stock vesting schedule?" });
    checks.push({
      name: "POST /api/rag (abstention guard)",
      ok: !!rag.data?.abstained,
      ms: Math.round(performance.now() - t1),
      detail: rag.data ? `abstained=${rag.data.abstained}` : rag.error ?? "failed",
    });

    const t2 = performance.now();
    const mcp = await api<{ result?: { tools: unknown[] } }>(
      "/api/mcp",
      { jsonrpc: "2.0", id: 1, method: "tools/list" },
      { authorization: "Bearer demo-read-token" },
    );
    checks.push({
      name: "POST /api/mcp (scoped tools/list)",
      ok: (mcp.data?.result?.tools?.length ?? 0) === 2,
      ms: Math.round(performance.now() - t2),
      detail: `${mcp.data?.result?.tools?.length ?? 0} read tools exposed`,
    });

    setSmoke(checks);
    setSmoking(false);
    load();
  }

  async function resetMetrics() {
    const res = await fetch("/api/metrics", { method: "DELETE" });
    setMetrics(await res.json());
  }

  return (
    <Page
      number="06"
      title="Production AI Delivery"
      intro="Live observability and deployment verification for this runtime: health checks, smoke tests, per-app latency percentiles, token telemetry, recent request logs, and container/CI configuration."
    >
      <div className="app-card" aria-live="polite">
        <div className="row-between">
          <strong>Health: {health ? health.status.toUpperCase() : "…"}</strong>
          <button type="button" className="run-button" style={{ marginTop: 0 }} onClick={runSmokeTest} disabled={smoking}>
            {smoking ? "Running smoke tests…" : "Run live smoke test ↗"}
          </button>
        </div>
        <ul className="evidence">
          {health &&
            Object.entries(health.checks).map(([k, v]) => (
              <li key={k}>
                <b className={v ? "ok" : "bad"}>{v ? "PASS" : "MISSING"}</b> {LABELS[k] ?? k}
              </li>
            ))}
        </ul>
        {health && (
          <p className="hint">
            Provider: {health.provider ?? "auto"} · Model: {health.model} · Rate limit: {health.rateLimitPer10Min} req / 10 min / IP · Node {health.node}
            {metrics ? ` · Uptime ${metrics.uptimeSec}s` : ""}
          </p>
        )}
        {smoke && (
          <>
            <h3>Smoke test results</h3>
            <ul className="evidence">
              {smoke.map((s) => (
                <li key={s.name}>
                  <b className={s.ok ? "ok" : "bad"}>{s.ok ? "PASS" : "FAIL"}</b> {s.name} ({s.ms} ms) — {s.detail}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <div className="app-card">
        <div className="row-between">
          <strong>Usage &amp; latency telemetry</strong>
          <div className="demo-input-row">
            <button type="button" className="secondary-btn" onClick={load}>Refresh</button>
            <button type="button" className="secondary-btn" onClick={resetMetrics}>Reset</button>
          </div>
        </div>
        {metrics && metrics.apps.length > 0 ? (
          <table className="case-table">
            <thead>
              <tr><th>App</th><th>Calls</th><th>Errors</th><th>Avg / P95</th><th>Tokens in/out</th><th>Est. cost</th></tr>
            </thead>
            <tbody>
              {metrics.apps.map((a) => (
                <tr key={a.app}>
                  <td>{a.app}</td>
                  <td>{a.calls}</td>
                  <td>{a.errors} ({a.errorRate}%)</td>
                  <td>{a.avgMs} / {a.p95Ms} ms</td>
                  <td>{a.inTokens} / {a.outTokens}</td>
                  <td>{a.estCostUsd === null ? "n/a" : `$${a.estCostUsd}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="hint">No model calls recorded yet. Run any of apps 01–05, then check back here.</p>
        )}

        {metrics && metrics.logs.length > 0 && (
          <>
            <h3>Recent model call logs</h3>
            <ul className="evidence">
              {metrics.logs.slice(0, 10).map((l) => (
                <li key={l.id}>
                  <b className={l.ok ? "ok" : "bad"}>{l.ok ? "OK" : "ERR"}</b> [{l.app}] {l.model} · {l.ms} ms · {l.inTokens}→{l.outTokens} tok
                  <span>{l.at.slice(11, 19)} UTC{l.detail ? ` · ${l.detail}` : ""}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <div className="app-card">
        <strong>Container &amp; CI pipeline</strong>
        <pre className="code">{`# Multi-stage production container (Dockerfile)
docker compose up --build
curl localhost:3000/api/health

# Automated verification pipeline
npm ci && npm run lint && npx tsc --noEmit && npm test && npm run build`}</pre>
        <ul className="evidence">
          <li><b>Multi-stage Dockerfile</b><span>Standalone Next.js output, non-root user, HEALTHCHECK on /api/health.</span></li>
          <li><b>Server-side AI boundary</b><span>Model SDK and credentials remain strictly inside server route handlers.</span></li>
          <li><b>Deterministic test suite</b><span>30+ unit tests verify policy boundaries, schema validation, state machine transitions, and rate limits.</span></li>
        </ul>
      </div>
    </Page>
  );
}
