import { json } from "../../lib/http";
import { snapshot } from "../../lib/metrics";

export const dynamic = "force-dynamic";

export async function GET() {
  return json(snapshot());
}
