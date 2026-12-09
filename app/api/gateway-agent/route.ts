import { fail, guard, json, readJson, str, ValidationError } from "../../lib/http";
import { auditLog, runGatewayAgent, TOKENS } from "../../lib/gateway";

export async function POST(req: Request) {
  const limited = guard(req, 2);
  if (limited) return limited;
  try {
    const body = await readJson(req);
    const token = str(body.token, "token", 50);
    if (!TOKENS[token]) throw new ValidationError("Unknown demo token.");
    const result = await runGatewayAgent(str(body.task, "task", 300), token);
    return json({ ...result, audit: auditLog() });
  } catch (e) {
    return fail(e);
  }
}
