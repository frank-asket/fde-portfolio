import { fail, guard, json, readJson, str, ValidationError } from "../../lib/http";
import { answerQuestion } from "../../lib/pipeline";
import { chunkDocs } from "../../lib/rag";

export async function POST(req: Request) {
  const limited = guard(req);
  if (limited) return limited;
  try {
    const body = await readJson(req);
    const question = str(body.question, "question", 300);
    let corpus;
    if (body.docs !== undefined) {
      if (!Array.isArray(body.docs) || body.docs.length > 5) throw new ValidationError("docs must be an array of at most 5 documents.");
      const docs = body.docs.map((d: unknown, i) => {
        const o = (d ?? {}) as Record<string, unknown>;
        return { name: str(o.name ?? `Document ${i + 1}`, "name", 80), text: str(o.text, "text", 20_000) };
      });
      corpus = chunkDocs(docs);
      if (!corpus.length) throw new ValidationError("No readable text in the documents.");
    }
    return json(await answerQuestion("rag", question, corpus));
  } catch (e) {
    return fail(e);
  }
}
