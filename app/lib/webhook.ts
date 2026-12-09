import crypto from "node:crypto";

export type WebhookFailureMode = "none" | "transient_429" | "permanent_500" | "invalid_signature";

export type WebhookAttempt = {
  attempt: number;
  status: number;
  backoffMs: number;
  note: string;
};

export type WebhookDelivery = {
  id: string;
  at: string;
  eventType: string;
  idempotencyKey: string;
  signatureValid: boolean;
  deduplicated: boolean;
  status: "delivered" | "dlq" | "rejected";
  attempts: WebhookAttempt[];
  payload: Record<string, unknown>;
};

type WebhookState = {
  processed: Record<string, WebhookDelivery>;
  deliveries: WebhookDelivery[];
  dlq: WebhookDelivery[];
  seq: number;
};

const DEMO_SECRET = "fde-webhook-signing-secret";
const g = globalThis as unknown as { __wh?: WebhookState };
const state: WebhookState = (g.__wh ??= {
  processed: {},
  deliveries: [],
  dlq: [],
  seq: 0,
});

export function signPayload(rawBody: string, secret = DEMO_SECRET): string {
  return crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
}

export function getWebhookState() {
  return {
    deliveries: [...state.deliveries],
    dlq: [...state.dlq],
    processedKeys: Object.keys(state.processed),
  };
}

export function resetWebhookState() {
  state.processed = {};
  state.deliveries = [];
  state.dlq = [];
  state.seq = 0;
  return getWebhookState();
}

export function dispatchWebhook(opts: {
  eventType: string;
  idempotencyKey: string;
  payload: Record<string, unknown>;
  failureMode?: WebhookFailureMode;
  providedSignature?: string;
}): WebhookDelivery {
  const raw = JSON.stringify(opts.payload);
  const expectedSig = signPayload(raw);
  const sig = opts.failureMode === "invalid_signature" ? "deadbeef_tampered_sig" : (opts.providedSignature || expectedSig);
  const signatureValid =
    sig.length === expectedSig.length &&
    crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig));

  if (!signatureValid) {
    const rejected: WebhookDelivery = {
      id: `WH-${++state.seq}`,
      at: new Date().toISOString(),
      eventType: opts.eventType,
      idempotencyKey: opts.idempotencyKey,
      signatureValid: false,
      deduplicated: false,
      status: "rejected",
      attempts: [{ attempt: 1, status: 401, backoffMs: 0, note: "HMAC-SHA256 signature mismatch" }],
      payload: opts.payload,
    };
    state.deliveries.unshift(rejected);
    if (state.deliveries.length > 30) state.deliveries.pop();
    return rejected;
  }

  // Idempotency check
  const existing = state.processed[opts.idempotencyKey];
  if (existing) {
    const dup: WebhookDelivery = {
      ...existing,
      id: `WH-${++state.seq}`,
      at: new Date().toISOString(),
      deduplicated: true,
      attempts: [{ attempt: 0, status: 200, backoffMs: 0, note: `Idempotency hit (${opts.idempotencyKey}): skipped duplicate execution` }],
    };
    state.deliveries.unshift(dup);
    if (state.deliveries.length > 30) state.deliveries.pop();
    return dup;
  }

  const mode = opts.failureMode ?? "none";
  const attempts: WebhookAttempt[] = [];
  let delivered = false;

  for (let i = 1; i <= 3; i++) {
    const backoffMs = i === 1 ? 0 : Math.pow(2, i - 1) * 250;
    if (mode === "permanent_500") {
      attempts.push({ attempt: i, status: 500, backoffMs, note: "Downstream ERP returned 500 Internal Server Error" });
    } else if (mode === "transient_429" && i < 3) {
      attempts.push({
        attempt: i,
        status: i === 1 ? 429 : 503,
        backoffMs,
        note: i === 1 ? "Rate limited (429); backing off" : "Upstream busy (503); retrying",
      });
    } else {
      attempts.push({ attempt: i, status: 200, backoffMs, note: "Synced to target system" });
      delivered = true;
      break;
    }
  }

  const rec: WebhookDelivery = {
    id: `WH-${++state.seq}`,
    at: new Date().toISOString(),
    eventType: opts.eventType,
    idempotencyKey: opts.idempotencyKey,
    signatureValid: true,
    deduplicated: false,
    status: delivered ? "delivered" : "dlq",
    attempts,
    payload: opts.payload,
  };

  if (delivered) {
    state.processed[opts.idempotencyKey] = rec;
  } else {
    state.dlq.unshift(rec);
    if (state.dlq.length > 20) state.dlq.pop();
  }
  state.deliveries.unshift(rec);
  if (state.deliveries.length > 30) state.deliveries.pop();
  return rec;
}

export function replayWebhookDlq(id: string): { replayed: WebhookDelivery; state: ReturnType<typeof getWebhookState> } {
  const idx = state.dlq.findIndex((d) => d.id === id);
  if (idx < 0) throw new Error("Webhook DLQ entry not found.");
  const item = state.dlq[idx];
  state.dlq.splice(idx, 1);
  const replayed = dispatchWebhook({
    eventType: item.eventType,
    idempotencyKey: item.idempotencyKey,
    payload: item.payload,
    failureMode: "none",
  });
  return { replayed, state: getWebhookState() };
}
