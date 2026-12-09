import { json } from "../../../lib/http";
import { auditLog } from "../../../lib/gateway";

export async function GET() {
  return json({ entries: auditLog() });
}
