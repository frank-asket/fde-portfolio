import { fail, guard, json, readJson, str } from "../../lib/http";
import { runSupportAgent } from "../../lib/support-agent";

export async function POST(req: Request) {
  const limited = guard(req, 2);
  if (limited) return limited;
  try {
    const body = await readJson(req);
    return json(await runSupportAgent(str(body.message, "message", 500)));
  } catch (e) {
    return fail(e);
  }
}
