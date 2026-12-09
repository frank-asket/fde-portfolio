"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "../../lib/client";
import { Page } from "../../components/AppUI";

type Health = { status: string; checks: Record<string, boolean>; model: string; rateLimitPer10Min: number; node: string; time: string };
type Metrics = { uptimeSec: number; costTracked: boolean; apps: { app: string; calls: number; errors: number; avgMs: number; inTokens: number; outTokens: number; estCostUsd: number | null }[] };
const LABELS: Record<string, string> = { server: "Server responding", anthropicKeyConfigured: "ANTHROPIC_API_KEY configured", costTrackingConfigured: "Cost tracking prices configured (optional)" };

export default function DeliveryApp() {
  const [health, setHealth] = useState<Health | null>(null);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const load = useCallback(async () => {
    const [h, m] = await Promise.all([api<Health>("/api/health"), api<Metrics>("/api/metrics")]);
    setHealth(h.data ?? null); setMetrics(m.data ?? null);
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 5000); return () => clearInterval(t); }, [load]);

  return (
    <Page number="06" title="Production AI Delivery" intro="A live view of this deployment: health checks, per-app call counts, latency and token usage, plus the container and CI setup in this repo. Metrics are in-memory, so they reset on restart and are per server instance.">
      <div className="app-card" aria-live="polite">
        <strong>Health: {health ? health.status : "…"}</strong>
        <ul className="evidence">
          {health && Object.entries(health.checks).map(([k, v]) => <li key={k}><b className={v ? "ok" : "bad"}>{v ? "PASS" : "MISSING"}</b> {LABELS[k] ?? k}</li>)}
        </ul>
        {health && <p className="hint">Model: {health.model} · rate limit: {health.rateLimitPer10Min} requests / 10 min / IP · Node {health.node} · {metrics ? `uptime ${metrics.uptimeSec}s` : ""}</p>}
      </div>
      <div className="app-card">
        <strong>Usage since last restart</strong>
        {metrics && metrics.apps.length > 0 ? (
          <table className="case-table"><thead><tr><th>App</th><th>Calls</th><th>Errors</th><th>Avg latency</th><th>Tokens in/out</th><th>Est. cost</th></tr></thead>
            <tbody>{metrics.apps.map((a) => <tr key={a.app}><td>{a.app}</td><td>{a.calls}</td><td>{a.errors}</td><td>{a.avgMs} ms</td><td>{a.inTokens} / {a.outTokens}</td><td>{a.estCostUsd === null ? "n/a" : `$${a.estCostUsd}`}</td></tr>)}</tbody></table>
        ) : <p className="hint">No model calls yet. Use another app, then come back.</p>}
        {metrics && !metrics.costTracked && <p className="hint">Set COST_IN_PER_MTOK and COST_OUT_PER_MTOK to your model&apos;s prices to see estimated cost. Prices are not hard-coded because they change.</p>}
      </div>
      <div className="app-card">
        <strong>Ship it</strong>
        <pre className="code">{`# local container
docker compose up --build        # needs ANTHROPIC_API_KEY in your shell
curl localhost:3000/api/health

# CI (.github/workflows/ci.yml) runs on every push:
npm ci && npm run lint && npx tsc --noEmit && npm test && npm run build`}</pre>
        <ul className="evidence">
          <li><b>Multi-stage Dockerfile</b><span>Standalone Next output, non-root user, HEALTHCHECK on /api/health.</span></li>
          <li><b>Secrets at runtime</b><span>The key is read from the environment on the server only and never sent to the browser.</span></li>
          <li><b>Tests with a mocked model API</b><span>Policy, validation, state machine and rate limits are tested without a key or network.</span></li>
        </ul>
      </div>
    </Page>
  );
}
