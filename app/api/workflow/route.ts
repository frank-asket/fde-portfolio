import { fail, guard, json, readJson, str, ValidationError } from "../../lib/http";
import { advance, clearWorkflowRuns, decide, listWorkflowRuns, newRun, sanitizeRun, saveWorkflowRun } from "../../lib/workflow";

export async function GET() {
  return json({ runs: listWorkflowRuns() });
}

export async function DELETE() {
  clearWorkflowRuns();
  return json({ runs: [] });
}

export async function POST(req: Request) {
  const limited = guard(req);
  if (limited) return limited;
  try {
    const body = await readJson(req);
    const action = body.action;
    if (action === "start") {
      const goal = str(body.goal, "goal", 400);
      const context = typeof body.context === "string" ? body.context.trim().slice(0, 1500) : "";
      const created = saveWorkflowRun(newRun(goal, context));
      return json(created);
    }
    const run = sanitizeRun(body.run);
    if (action === "advance") {
      const next = await advance(run);
      return json(saveWorkflowRun(next));
    }
    if (action === "decide") {
      const done = decide(run, body.approve === true);
      return json(saveWorkflowRun(done));
    }
    throw new ValidationError("action must be start, advance or decide.");
  } catch (e) {
    return fail(e);
  }
}
