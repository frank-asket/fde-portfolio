import { fail, json, readJson, str, ValidationError } from "../../../lib/http";
import { listFeedback, recordFeedback } from "../../../lib/pipeline";

const RATINGS = new Set(["accurate", "missing_context", "citation_issue"]);

export async function GET() {
  return json({ entries: listFeedback() });
}

export async function POST(req: Request) {
  try {
    const body = await readJson(req);
    const question = str(body.question, "question", 300);
    const rating = typeof body.rating === "string" ? body.rating : "";
    if (!RATINGS.has(rating)) throw new ValidationError("rating must be accurate, missing_context, or citation_issue.");
    const note = typeof body.note === "string" ? body.note.trim().slice(0, 240) : "";
    const citations = Array.isArray(body.citations) ? body.citations.filter((c): c is string => typeof c === "string").slice(0, 8) : [];
    const tenant = typeof body.tenant === "string" ? body.tenant.slice(0, 40) : "all";
    const entry = recordFeedback({
      question,
      rating: rating as "accurate" | "missing_context" | "citation_issue",
      note,
      citations,
      tenant,
    });
    return json({ entry, entries: listFeedback() });
  } catch (e) {
    return fail(e);
  }
}
