import { fail, guard, json, readJson, str, ValidationError } from "../../../lib/http";
import { dispatchWebhook, getWebhookState, replayWebhookDlq, resetWebhookState, type WebhookFailureMode } from "../../../lib/webhook";

const MODES = new Set(["none", "transient_429", "permanent_500", "invalid_signature"]);

export async function GET() {
  return json(getWebhookState());
}

export async function DELETE() {
  return json(resetWebhookState());
}

export async function POST(req: Request) {
  const limited = guard(req);
  if (limited) return limited;
  try {
    const body = await readJson(req);
    if (body.action === "replay") {
      const id = str(body.id, "id", 40);
      try {
        return json(replayWebhookDlq(id));
      } catch (e) {
        throw new ValidationError(e instanceof Error ? e.message : "Could not replay webhook.");
      }
    }
    const eventType = str(body.eventType ?? "order.updated", "eventType", 60);
    const idempotencyKey = str(body.idempotencyKey, "idempotencyKey", 80);
    const failureMode = typeof body.failureMode === "string" && MODES.has(body.failureMode) ? (body.failureMode as WebhookFailureMode) : "none";
    const payload = body.payload && typeof body.payload === "object" && !Array.isArray(body.payload)
      ? (body.payload as Record<string, unknown>)
      : { order_id: "A-2077", status: "In transit" };
    const delivery = dispatchWebhook({ eventType, idempotencyKey, payload, failureMode });
    return json({ delivery, ...getWebhookState() });
  } catch (e) {
    return fail(e);
  }
}
