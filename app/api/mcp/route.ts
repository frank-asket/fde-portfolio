import { guard, json } from "../../lib/http";
import { handleRpc } from "../../lib/gateway";

export async function POST(req: Request) {
  const limited = guard(req, 1);
  if (limited) return limited;
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400); }
  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  const r = handleRpc(bearer, body);
  return json(r.body, r.status);
}
