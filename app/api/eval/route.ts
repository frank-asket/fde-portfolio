import { fail, guard, json } from "../../lib/http";
import { golden, GOLDEN_VERSION, type CaseResult } from "../../lib/evals";
import { answerQuestion } from "../../lib/pipeline";

export async function POST(req: Request) {
  const limited = guard(req, golden.length);
  if (limited) return limited;
  try {
    const results = await Promise.all(
      golden.map(async (c): Promise<CaseResult & { answer: string }> => {
        const a = await answerQuestion("eval", c.question);
        const checks =
          c.expectedSource === null
            ? [{ name: "Abstains when no evidence", ok: a.abstained }, { name: "No invalid citations", ok: a.invalidCitations.length === 0 }]
            : [
                { name: "Answers", ok: !a.abstained },
                { name: "Cites expected source", ok: a.citations.includes(c.expectedSource) },
                { name: "No invalid citations", ok: a.invalidCitations.length === 0 },
              ];
        return { id: c.id, question: c.question, answer: a.answer, passed: checks.every((x) => x.ok), checks };
      }),
    );
    return json({ version: GOLDEN_VERSION, passed: results.filter((r) => r.passed).length, total: results.length, results });
  } catch (e) {
    return fail(e);
  }
}
