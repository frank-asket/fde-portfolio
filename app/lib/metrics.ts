type Counter = { calls: number; errors: number; ms: number; inTokens: number; outTokens: number };
type Rec = { app: string; ok: boolean; ms: number; inTokens: number; outTokens: number };

const g = globalThis as unknown as { __metrics?: Map<string, Counter>; __started?: number };
const store = (g.__metrics ??= new Map<string, Counter>());
g.__started ??= Date.now();

export function record(r: Rec) {
  const c = store.get(r.app) ?? { calls: 0, errors: 0, ms: 0, inTokens: 0, outTokens: 0 };
  c.calls += 1;
  if (!r.ok) c.errors += 1;
  c.ms += r.ms;
  c.inTokens += r.inTokens;
  c.outTokens += r.outTokens;
  store.set(r.app, c);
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
    avgMs: c.calls ? Math.round(c.ms / c.calls) : 0,
    inTokens: c.inTokens,
    outTokens: c.outTokens,
    estCostUsd: priced ? +((c.inTokens * pin + c.outTokens * pout) / 1e6).toFixed(4) : null,
  }));
  return { uptimeSec: Math.round((Date.now() - (g.__started ?? Date.now())) / 1000), apps, costTracked: priced };
}
