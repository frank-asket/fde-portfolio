import crypto from "node:crypto";
import { activeProvider, callClaude, parseJson, textOf } from "./claude";

export type CanonicalOrder = {
  order_id: string;
  customer_name: string;
  email: string;
  amount_usd: number;
  status: "Processing" | "In transit" | "Delivered" | "Pending";
  notes: string;
  updated_at: string;
};

export type PiiMode = "mask" | "hash";
export type PiiStats = { emails: number; phones: number; tokens: number; nationalIds: number };

export type DryRunRow = {
  action: "INSERT" | "UPDATE";
  rowIndex: number;
  record: CanonicalOrder;
  changes?: string[];
};

export type DlqRow = {
  id: string;
  rowIndex: number;
  raw: Record<string, string>;
  errors: string[];
  at: string;
  replayed?: boolean;
};

export type IngestionResult = {
  batchId: string;
  format: "csv" | "json";
  mappingMode: "deterministic" | "ai_assisted";
  headerMap: Record<string, string>;
  totalRows: number;
  validRows: DryRunRow[];
  dlqRows: DlqRow[];
  piiStats: PiiStats;
};

type IngestionState = {
  warehouse: Record<string, CanonicalOrder>;
  dlq: DlqRow[];
  batches: Record<string, DryRunRow[]>;
  seq: number;
};

const g = globalThis as unknown as { __ingestion?: IngestionState };
const seedWarehouse = (): Record<string, CanonicalOrder> => ({
  "A-1042": {
    order_id: "A-1042",
    customer_name: "Ama Mensah",
    email: "a***@example.com",
    amount_usd: 145,
    status: "In transit",
    notes: "Initial seed record",
    updated_at: "2026-11-28T09:00:00Z",
  },
  "A-2077": {
    order_id: "A-2077",
    customer_name: "Ama Mensah",
    email: "a***@example.com",
    amount_usd: 89.5,
    status: "Processing",
    notes: "",
    updated_at: "2026-11-29T11:30:00Z",
  },
});

const state: IngestionState = (g.__ingestion ??= {
  warehouse: seedWarehouse(),
  dlq: [],
  batches: {},
  seq: 0,
});

export function getIngestionState() {
  return {
    warehouse: Object.values(state.warehouse),
    dlq: [...state.dlq],
  };
}

export function resetIngestionState() {
  state.warehouse = seedWarehouse();
  state.dlq = [];
  state.batches = {};
  state.seq = 0;
  return getIngestionState();
}

const CANONICAL_FIELDS = ["order_id", "customer_name", "email", "amount_usd", "status", "notes"] as const;

const HEADER_ALIASES: Record<string, (typeof CANONICAL_FIELDS)[number]> = {
  order_id: "order_id",
  orderid: "order_id",
  id: "order_id",
  "order #": "order_id",
  ref: "order_id",
  customer_name: "customer_name",
  customer: "customer_name",
  client: "customer_name",
  full_name: "customer_name",
  name: "customer_name",
  email: "email",
  cust_email: "email",
  "email address": "email",
  contact_email: "email",
  amount_usd: "amount_usd",
  amount: "amount_usd",
  total: "amount_usd",
  price: "amount_usd",
  order_total: "amount_usd",
  status: "status",
  order_status: "status",
  state: "status",
  notes: "notes",
  note: "notes",
  memo: "notes",
  comments: "notes",
};

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function parseRawPayload(raw: string): { format: "csv" | "json"; rows: Record<string, string>[] } {
  const trimmed = raw.trim();
  if (!trimmed) throw new Error("Input payload is empty.");
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error("Malformed JSON payload.");
    }
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    if (arr.length > 100) throw new Error("Maximum 100 rows per batch.");
    const rows = arr
      .filter((r): r is Record<string, unknown> => !!r && typeof r === "object" && !Array.isArray(r))
      .map((r) => {
        const out: Record<string, string> = {};
        for (const [k, v] of Object.entries(r)) out[k] = v == null ? "" : String(v).trim();
        return out;
      });
    if (!rows.length) throw new Error("No valid object rows found in JSON.");
    return { format: "json", rows };
  }

  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) throw new Error("CSV must include a header row and at least one data row.");
  if (lines.length > 101) throw new Error("Maximum 100 rows per batch.");
  const headers = splitCsvLine(lines[0]);
  const rows = lines.slice(1).map((line) => {
    const vals = splitCsvLine(line);
    const rec: Record<string, string> = {};
    headers.forEach((h, idx) => {
      if (h) rec[h] = vals[idx] ?? "";
    });
    return rec;
  });
  return { format: "csv", rows };
}

function hashVal(v: string): string {
  return `h_${crypto.createHash("sha256").update(v).digest("hex").slice(0, 10)}`;
}

function redactEmail(email: string, mode: PiiMode, stats: PiiStats): string {
  if (!email) return "";
  stats.emails += 1;
  if (mode === "hash") return hashVal(email.toLowerCase());
  const [local, domain] = email.split("@");
  if (!domain) return "***";
  return `${local.slice(0, 1)}***@${domain}`;
}

export function redactTextPii(text: string, mode: PiiMode, stats: PiiStats): string {
  let out = text;
  out = out.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, (m) => {
    stats.emails += 1;
    if (mode === "hash") return `[EMAIL:${hashVal(m)}]`;
    const [l, d] = m.split("@");
    return `${l[0]}***@${d}`;
  });
  out = out.replace(/(?:\+?\d[\d\s\-()]{7,15}\d)/g, (m) => {
    stats.phones += 1;
    return mode === "hash" ? `[PHONE:${hashVal(m)}]` : `***-***-${m.replace(/\D/g, "").slice(-2)}`;
  });
  out = out.replace(/\b(?:sk|pk|tok|key)_[A-Za-z0-9_-]{6,}\b/gi, (m) => {
    stats.tokens += 1;
    return mode === "hash" ? `[TOKEN:${hashVal(m)}]` : "[REDACTED_KEY]";
  });
  out = out.replace(/\b\d{3}-\d{2}-\d{4}\b|\bGHA-\d{9}-\d\b/gi, (m) => {
    stats.nationalIds += 1;
    return mode === "hash" ? `[ID:${hashVal(m)}]` : "[REDACTED_ID]";
  });
  return out;
}

const VALID_STATUS: Record<string, CanonicalOrder["status"]> = {
  processing: "Processing",
  "in transit": "In transit",
  in_transit: "In transit",
  shipped: "In transit",
  delivered: "Delivered",
  pending: "Pending",
};

async function resolveHeaderMap(headers: string[], useAiMapping: boolean): Promise<{ map: Record<string, string>; aiUsed: boolean }> {
  const map: Record<string, string> = {};
  const unknown: string[] = [];
  for (const h of headers) {
    const norm = h.trim().toLowerCase();
    if (HEADER_ALIASES[norm]) map[h] = HEADER_ALIASES[norm];
    else unknown.push(h);
  }
  if (!useAiMapping || !unknown.length || activeProvider() === "none") {
    return { map, aiUsed: false };
  }
  try {
    const res = await callClaude({
      app: "ingestion",
      system: `Map messy CSV/JSON column headers to canonical fields: ${CANONICAL_FIELDS.join(", ")}. Respond with JSON only: {"mapping":{"source_header":"canonical_field_or_null"}}`,
      messages: [{ role: "user", content: `Unknown headers: ${JSON.stringify(unknown)}` }],
      maxTokens: 200,
    });
    const parsed = parseJson<{ mapping?: Record<string, string | null> }>(textOf(res.content));
    if (parsed?.mapping) {
      for (const [k, v] of Object.entries(parsed.mapping)) {
        if (v && (CANONICAL_FIELDS as readonly string[]).includes(v) && !Object.values(map).includes(v)) {
          map[k] = v;
        }
      }
      return { map, aiUsed: true };
    }
  } catch {
    // Graceful deterministic fallback
  }
  return { map, aiUsed: false };
}

function validateAndNormalize(
  raw: Record<string, string>,
  headerMap: Record<string, string>,
  piiMode: PiiMode,
  piiStats: PiiStats,
  seenIds: Set<string>,
): { record?: CanonicalOrder; errors: string[] } {
  const mapped: Record<string, string> = {};
  for (const [src, val] of Object.entries(raw)) {
    const target = headerMap[src];
    if (target) mapped[target] = val;
  }

  const errors: string[] = [];
  const orderId = (mapped.order_id ?? "").toUpperCase();
  if (!/^[A-Z]{1,4}-\d{3,6}$/.test(orderId)) errors.push("order_id must match format like A-1042");
  if (orderId && seenIds.has(orderId)) errors.push(`duplicate order_id ${orderId} in batch`);

  const customerName = (mapped.customer_name ?? "").trim();
  if (customerName.length < 2) errors.push("customer_name is required");

  const rawEmail = (mapped.email ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) errors.push("email is missing or invalid");

  const amtStr = (mapped.amount_usd ?? "").replace(/[$,\s]/g, "");
  const amount = Number(amtStr);
  if (!amtStr || !Number.isFinite(amount) || amount <= 0) errors.push("amount_usd must be a positive number");

  const statusKey = (mapped.status ?? "").trim().toLowerCase();
  const status = VALID_STATUS[statusKey];
  if (!status) errors.push("status must be Processing, In transit, Delivered, or Pending");

  if (errors.length) return { errors };

  seenIds.add(orderId);
  const redactedEmail = redactEmail(rawEmail, piiMode, piiStats);
  const redactedNotes = redactTextPii(mapped.notes ?? "", piiMode, piiStats);
  return {
    errors: [],
    record: {
      order_id: orderId,
      customer_name: customerName.slice(0, 80),
      email: redactedEmail,
      amount_usd: +amount.toFixed(2),
      status,
      notes: redactedNotes.slice(0, 240),
      updated_at: new Date().toISOString(),
    },
  };
}

export async function dryRunIngestion(
  rawPayload: string,
  options: { piiMode?: PiiMode; useAiMapping?: boolean } = {},
): Promise<IngestionResult> {
  const piiMode = options.piiMode === "hash" ? "hash" : "mask";
  const { format, rows } = parseRawPayload(rawPayload);
  const headers = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const { map: headerMap, aiUsed } = await resolveHeaderMap(headers, options.useAiMapping === true);

  const piiStats: PiiStats = { emails: 0, phones: 0, tokens: 0, nationalIds: 0 };
  const validRows: DryRunRow[] = [];
  const dlqRows: DlqRow[] = [];
  const seenIds = new Set<string>();

  rows.forEach((raw, idx) => {
    const res = validateAndNormalize(raw, headerMap, piiMode, piiStats, seenIds);
    if (res.record) {
      const existing = state.warehouse[res.record.order_id];
      const changes: string[] = [];
      if (existing) {
        if (existing.status !== res.record.status) changes.push(`status: ${existing.status} → ${res.record.status}`);
        if (existing.amount_usd !== res.record.amount_usd) changes.push(`amount: $${existing.amount_usd} → $${res.record.amount_usd}`);
        if (existing.notes !== res.record.notes && res.record.notes) changes.push("notes updated");
      }
      validRows.push({
        action: existing ? "UPDATE" : "INSERT",
        rowIndex: idx + 1,
        record: res.record,
        changes: existing ? (changes.length ? changes : ["timestamp refresh"]) : undefined,
      });
    } else {
      const dlq: DlqRow = {
        id: `DLQ-${++state.seq}`,
        rowIndex: idx + 1,
        raw,
        errors: res.errors,
        at: new Date().toISOString(),
      };
      dlqRows.push(dlq);
      state.dlq.unshift(dlq);
      if (state.dlq.length > 40) state.dlq.pop();
    }
  });

  const batchId = `BATCH-${++state.seq}`;
  state.batches[batchId] = validRows;

  return {
    batchId,
    format,
    mappingMode: aiUsed ? "ai_assisted" : "deterministic",
    headerMap,
    totalRows: rows.length,
    validRows,
    dlqRows,
    piiStats,
  };
}

export function commitBatch(batchId: string): { committed: number; warehouse: CanonicalOrder[] } {
  const rows = state.batches[batchId];
  if (!rows) throw new Error("Batch not found or already committed.");
  for (const r of rows) {
    state.warehouse[r.record.order_id] = r.record;
  }
  delete state.batches[batchId];
  return { committed: rows.length, warehouse: Object.values(state.warehouse) };
}

export function replayDlqRow(
  dlqId: string,
  patched: Partial<Record<(typeof CANONICAL_FIELDS)[number], string>>,
  piiMode: PiiMode = "mask",
): { ok: boolean; record?: CanonicalOrder; errors?: string[]; dlq: DlqRow[]; warehouse: CanonicalOrder[] } {
  const idx = state.dlq.findIndex((d) => d.id === dlqId);
  if (idx < 0) throw new Error("DLQ entry not found.");
  const entry = state.dlq[idx];

  const merged: Record<string, string> = {};
  for (const [k, v] of Object.entries(entry.raw)) {
    const canon = HEADER_ALIASES[k.trim().toLowerCase()];
    if (canon) merged[canon] = v;
  }
  for (const k of CANONICAL_FIELDS) {
    if (typeof patched[k] === "string") merged[k] = patched[k]!;
  }

  const identityMap: Record<string, string> = {};
  for (const k of CANONICAL_FIELDS) identityMap[k] = k;

  const stats: PiiStats = { emails: 0, phones: 0, tokens: 0, nationalIds: 0 };
  const res = validateAndNormalize(merged, identityMap, piiMode, stats, new Set());
  if (!res.record) {
    entry.errors = res.errors;
    return { ok: false, errors: res.errors, dlq: [...state.dlq], warehouse: Object.values(state.warehouse) };
  }

  state.warehouse[res.record.order_id] = res.record;
  state.dlq.splice(idx, 1);
  return { ok: true, record: res.record, dlq: [...state.dlq], warehouse: Object.values(state.warehouse) };
}
