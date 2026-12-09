import { json } from "../../lib/http";
import { resetMetrics, snapshot } from "../../lib/metrics";

export const dynamic = "force-dynamic";

export async function GET() {
  return json(snapshot());
}

export async function DELETE() {
  resetMetrics();
  return json(snapshot());
}
