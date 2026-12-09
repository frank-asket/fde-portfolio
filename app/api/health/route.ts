import { json } from "../../lib/http";
import { activeModel, activeProvider } from "../../lib/claude";

export const dynamic = "force-dynamic";

export async function GET() {
  const provider = activeProvider();
  const keyConfigured = provider !== "none";
  return json({
    status: keyConfigured ? "ok" : "degraded",
    provider,
    checks: {
      server: true,
      modelConfigured: keyConfigured,
      rateLimiterActive: true,
      costTrackingConfigured: !!(Number(process.env.COST_IN_PER_MTOK) && Number(process.env.COST_OUT_PER_MTOK)),
    },
    model: activeModel(),
    rateLimitPer10Min: Number(process.env.RATE_LIMIT_PER_10MIN) || 30,
    node: process.version,
    time: new Date().toISOString(),
  }, 200);
}
