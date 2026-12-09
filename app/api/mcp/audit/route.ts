import { fail, json, readJson, str, ValidationError } from "../../../lib/http";
import { decideGatewayApproval, gatewaySnapshot, resetGateway } from "../../../lib/gateway";

export async function GET() {
  return json(gatewaySnapshot());
}

export async function DELETE() {
  return json(resetGateway());
}

export async function POST(req: Request) {
  try {
    const body = await readJson(req);
    const id = str(body.id, "id", 30);
    const approve = body.approve === true;
    const out = decideGatewayApproval(id, approve);
    if (!out.approval) throw new ValidationError("Pending approval not found.");
    return json({ ...out, ...gatewaySnapshot() });
  } catch (e) {
    return fail(e);
  }
}
