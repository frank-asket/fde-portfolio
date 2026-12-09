import { fail, guard, json, readJson, str, ValidationError } from "../../lib/http";
import { advance, decide, newRun, sanitizeRun } from "../../lib/workflow";

export async function POST(req: Request) {
  const limited = guard(req);
  if (limited) return limited;
  try {
    const body = await readJson(req);
    const action = body.action;
    if (action === "start") {
      const goal = str(body.goal, "goal", 400);
      const context = typeof body.context === "string" ? body.context.trim().slice(0, 1500) : "";
      return json(newRun(goal, context));
    }
    const run = sanitizeRun(body.run);
    if (action === "advance") return json(await advance(run));
    if (action === "decide") return json(decide(run, body.approve === true));
    throw new ValidationError("action must be start, advance or decide.");
  } catch (e) {
    return fail(e);
  }
}
