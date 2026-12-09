import { fail, guard, json, readJson, str, ValidationError } from "../../lib/http";
import { commitBatch, dryRunIngestion, getIngestionState, replayDlqRow, resetIngestionState } from "../../lib/ingestion";

export async function GET() {
  return json(getIngestionState());
}

export async function DELETE() {
  return json(resetIngestionState());
}

export async function POST(req: Request) {
  const limited = guard(req);
  if (limited) return limited;
  try {
    const body = await readJson(req);
    const action = body.action;

    if (action === "commit") {
      const batchId = str(body.batchId, "batchId", 40);
      try {
        return json(commitBatch(batchId));
      } catch (e) {
        throw new ValidationError(e instanceof Error ? e.message : "Could not commit batch.");
      }
    }

    if (action === "replay") {
      const dlqId = str(body.dlqId, "dlqId", 40);
      const piiMode = body.piiMode === "hash" ? "hash" : "mask";
      const patched = (body.patched ?? {}) as Record<string, string>;
      try {
        return json(replayDlqRow(dlqId, patched, piiMode));
      } catch (e) {
        throw new ValidationError(e instanceof Error ? e.message : "Could not replay DLQ row.");
      }
    }

    const payload = str(body.payload, "payload", 35_000);
    const piiMode = body.piiMode === "hash" ? "hash" : "mask";
    const useAiMapping = body.useAiMapping === true;
    try {
      return json(await dryRunIngestion(payload, { piiMode, useAiMapping }));
    } catch (e) {
      throw new ValidationError(e instanceof Error ? e.message : "Failed to parse payload.");
    }
  } catch (e) {
    return fail(e);
  }
}
