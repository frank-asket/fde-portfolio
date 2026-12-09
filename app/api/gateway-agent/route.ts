import { fail, guard, json, readJson, str, ValidationError } from "../../lib/http";
import { gatewaySnapshot, runGatewayAgent, TOKENS } from "../../lib/gateway";

export async function POST(req: Request) {
  const limited = guard(req, 2);
  if (limited) return limited;
  try {
    const body = await readJson(req);
    const token = str(body.token, "token", 50);
    if (!TOKENS[token]) throw new ValidationError("Unknown demo token.");
    const requireWriteApproval = body.requireWriteApproval === true;
    const result = await runGatewayAgent(str(body.task, "task", 300), token, { requireWriteApproval });
    const snap = gatewaySnapshot();
    return json({ ...result, audit: snap.entries, orders: snap.orders, approvals: snap.approvals, callerStats: snap.callerStats });
  } catch (e) {
    return fail(e);
  }
}
