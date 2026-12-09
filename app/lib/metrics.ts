type Counter = { calls: number; errors: number; ms: number; latencies: number[]; inTokens: number; outTokens: number };
export type CallLog = { id: number; at: string; app: string; ok: boolean; ms: number; inTokens: number; outTokens: number; model: string; detail?: string };
type Rec = { app: string; ok: boolean; ms: number; inTokens: number; outTokens: number; model?: string; detail?: string };

const g = globalThis as unknown as {
  __metrics?: Map<string, Counter>;
  __metricsLogs?: CallLog[];
  __metricsSeq?: number;
  __started?: number;
};
const store = (g.__metrics ??= new Map<string, Counter>());
const logs = (g.__metricsLogs ??= []);
g.__started ??= Date.now();
g.__metricsSeq ??= 0;

export function record(r: Rec) {
  const c = store.get(r.app) ?? { calls: 0, errors: 0, ms: 0, latencies: [], inTokens: 0, outTokens: 0 };
  c.calls += 1;
  if (!r.ok) c.errors += 1;
  c.ms += r.ms;
  c.latencies.push(r.ms);
  if (c.latencies.length > 200) c.latencies.shift();
  c.inTokens += r.inTokens;
  c.outTokens += r.outTokens;
  store.set(r.app, c);

  logs.unshift({
    id: ++g.__metricsSeq!,
    at: new Date().toISOString(),
    app: r.app,
    ok: r.ok,
    ms: r.ms,
    inTokens: r.inTokens,
    outTokens: r.outTokens,
    model: r.model ?? "unknown",
    detail: r.detail,
  });
  if (logs.length > 40) logs.pop();
}

function p95(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
}

export function resetMetrics() {
  store.clear();
  logs.length = 0;
}

export function snapshot() {
  // Cost is only estimated when you provide your own per-million-token prices.
  const pin = Number(process.env.COST_IN_PER_MTOK);
  const pout = Number(process.env.COST_OUT_PER_MTOK);
  const priced = Number.isFinite(pin) && Number.isFinite(pout) && pin > 0 && pout > 0;
  const apps = [...store.entries()].map(([app, c]) => ({
    app,
    calls: c.calls,
    errors: c.errors,
    errorRate: c.calls ? +((c.errors / c.calls) * 100).toFixed(1) : 0,
    avgMs: c.calls ? Math.round(c.ms / c.calls) : 0,
    p95Ms: p95(c.latencies),
    inTokens: c.inTokens,
    outTokens: c.outTokens,
    estCostUsd: priced ? +((c.inTokens * pin + c.outTokens * pout) / 1e6).toFixed(4) : null,
  }));
  return {
    uptimeSec: Math.round((Date.now() - (g.__started ?? Date.now())) / 1000),
    apps,
    logs: [...logs],
    costTracked: priced,
  };
}
