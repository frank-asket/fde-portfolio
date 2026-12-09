import { fail, guard, json, readJson, str, ValidationError } from "../../lib/http";
import { decideEscalation, getSupportState, resetSupportState, runSupportAgent } from "../../lib/support-agent";

export async function GET() {
  return json(getSupportState());
}

export async function DELETE() {
  return json(resetSupportState());
}

export async function POST(req: Request) {
  const limited = guard(req, 2);
  if (limited) return limited;
  try {
    const body = await readJson(req);
    if (body.action === "decide_escalation") {
      const id = str(body.id, "id", 30);
      const decision = body.decision === "approved" || body.decision === "dismissed" ? body.decision : null;
      if (!decision) throw new ValidationError("decision must be approved or dismissed.");
      const note = typeof body.note === "string" ? body.note.trim().slice(0, 240) : "";
      const updated = decideEscalation(id, decision, note);
      if (!updated) throw new ValidationError("Pending escalation not found.");
      return json({ updated, ...getSupportState() });
    }
    return json(await runSupportAgent(str(body.message, "message", 500)));
  } catch (e) {
    return fail(e);
  }
}
