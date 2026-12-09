import { fail, guard, json, ValidationError } from "../../lib/http";
import {
  clearEvalHistory,
  getEvalHistory,
  golden,
  GOLDEN_VERSION,
  heldOutGolden,
  saveEvalRun,
  type CaseResult,
  type GoldenCase,
} from "../../lib/evals";
import { answerQuestion } from "../../lib/pipeline";

export async function GET() {
  return json({
    version: GOLDEN_VERSION,
    devCases: golden,
    heldOutCases: heldOutGolden,
    history: getEvalHistory(),
  });
}

export async function DELETE() {
  clearEvalHistory();
  return json({ history: [] });
}

export async function POST(req: Request) {
  let body: Record<string, unknown> = {};
  const text = await req.text();
  if (text.trim()) {
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) body = parsed as Record<string, unknown>;
    } catch {
      return json({ error: "Request body must be JSON.", code: "invalid_request" }, 400);
    }
  }

  const split = body.split === "held-out" || body.split === "all" || body.split === "custom" ? body.split : "dev";
  const promptVariant = body.promptVariant === "detailed" ? "detailed" : "strict";
  const useHybrid = body.useHybrid === true;
  const topK = typeof body.topK === "number" && body.topK >= 1 && body.topK <= 8 ? Math.floor(body.topK) : 4;

  let customCases: GoldenCase[] = [];
  if (Array.isArray(body.customCases)) {
    if (body.customCases.length > 8) {
      return fail(new ValidationError("At most 8 custom cases allowed per run."));
    }
    customCases = body.customCases
      .filter((c): c is Record<string, unknown> => !!c && typeof c === "object")
      .map((c, idx) => ({
        id: typeof c.id === "string" && c.id.trim() ? c.id.trim().slice(0, 20) : `c${idx + 1}`,
        question: typeof c.question === "string" ? c.question.trim().slice(0, 300) : "",
        expectedSource: typeof c.expectedSource === "string" && c.expectedSource.trim() ? c.expectedSource.trim().slice(0, 40) : null,
        split: "custom" as const,
      }))
      .filter((c) => c.question.length > 0);
  }

  let suite: GoldenCase[];
  if (split === "held-out") suite = [...heldOutGolden, ...customCases];
  else if (split === "all") suite = [...golden, ...heldOutGolden, ...customCases];
  else if (split === "custom") suite = customCases.length ? customCases : golden;
  else suite = [...golden, ...customCases];

  const limited = guard(req, suite.length);
  if (limited) return limited;

  try {
    const results = await Promise.all(
      suite.map(async (c): Promise<CaseResult & { answer: string }> => {
        const a = await answerQuestion("eval", c.question, undefined, { promptVariant, useHybrid, topK });
        const checks =
          c.expectedSource === null
            ? [
                { name: "Abstains when no evidence", ok: a.abstained },
                { name: "No invalid citations", ok: a.invalidCitations.length === 0 },
              ]
            : [
                { name: "Answers", ok: !a.abstained },
                { name: "Cites expected source", ok: a.citations.includes(c.expectedSource) },
                { name: "No invalid citations", ok: a.invalidCitations.length === 0 },
              ];
        return {
          id: c.id,
          question: c.question,
          expectedSource: c.expectedSource,
          citations: a.citations,
          latencyMs: a.latencyMs,
          answer: a.answer,
          passed: checks.every((x) => x.ok),
          checks,
        };
      }),
    );

    const passed = results.filter((r) => r.passed).length;
    const avgMs = results.length ? Math.round(results.reduce((s, r) => s + (r.latencyMs ?? 0), 0) / results.length) : 0;
    const record = saveEvalRun({
      version: GOLDEN_VERSION,
      split,
      promptVariant,
      useHybrid,
      topK,
      passed,
      total: results.length,
      avgMs,
      results,
    });

    return json({
      runId: record.id,
      version: GOLDEN_VERSION,
      split,
      promptVariant,
      useHybrid,
      topK,
      passed,
      total: results.length,
      avgMs,
      results,
      history: getEvalHistory(),
    });
  } catch (e) {
    return fail(e);
  }
}
