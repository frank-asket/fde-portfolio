import { json } from "../../lib/http";
import { MODEL } from "../../lib/claude";

export const dynamic = "force-dynamic";

export async function GET() {
  const keyConfigured = !!process.env.ANTHROPIC_API_KEY;
  return json({
    status: keyConfigured ? "ok" : "degraded",
    checks: {
      server: true,
      anthropicKeyConfigured: keyConfigured,
      costTrackingConfigured: !!(Number(process.env.COST_IN_PER_MTOK) && Number(process.env.COST_OUT_PER_MTOK)),
    },
    model: MODEL,
    rateLimitPer10Min: Number(process.env.RATE_LIMIT_PER_10MIN) || 30,
    node: process.version,
    time: new Date().toISOString(),
  }, 200);
}
