import { ConfigError, UpstreamError } from "./claude";

export class ValidationError extends Error {}

const g = globalThis as unknown as { __hits?: Map<string, number[]> };
const hits = (g.__hits ??= new Map<string, number[]>());

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

/** Per-IP sliding window. In-memory, so it is per server instance: a cost guard, not a security boundary. */
export function guard(req: Request, weight = 1): Response | null {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const now = Date.now();
  const windowMs = 10 * 60_000;
  const limit = Number(process.env.RATE_LIMIT_PER_10MIN) || 30;
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  if (recent.length + weight > limit) {
    return json({ error: "Rate limit reached for this demo. Try again in a few minutes.", code: "rate_limited" }, 429);
  }
  for (let i = 0; i < weight; i++) recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return null;
}

export async function readJson(req: Request, maxChars = 60_000): Promise<Record<string, unknown>> {
  const raw = await req.text();
  if (raw.length > maxChars) throw new ValidationError("Request body is too large.");
  try {
    const v = JSON.parse(raw);
    if (v && typeof v === "object" && !Array.isArray(v)) return v as Record<string, unknown>;
  } catch {}
  throw new ValidationError("Request body must be a JSON object.");
}

export function str(v: unknown, name: string, max: number, min = 1): string {
  if (typeof v !== "string") throw new ValidationError(`${name} must be a string.`);
  const s = v.trim();
  if (s.length < min) throw new ValidationError(`${name} is required.`);
  if (s.length > max) throw new ValidationError(`${name} must be at most ${max} characters.`);
  return s;
}

export function fail(e: unknown): Response {
  if (e instanceof ValidationError) return json({ error: e.message, code: "invalid_request" }, 400);
  if (e instanceof ConfigError) return json({ error: e.message, code: "not_configured" }, 503);
  if (e instanceof UpstreamError) return json({ error: e.message, code: "upstream_error" }, e.status);
  console.error(e);
  return json({ error: "Unexpected server error.", code: "internal" }, 500);
}
