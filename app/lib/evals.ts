import { retrieve } from "./rag";
import { corpus } from "../data/corpus";

export type GoldenCase = { id: string; question: string; expectedSource: string | null };

// Versioned golden set. null means the system should abstain.
export const GOLDEN_VERSION = "v1";
export const golden: GoldenCase[] = [
  { id: "g1", question: "How do I request annual leave?", expectedSource: "hb-2.1" },
  { id: "g2", question: "Do I need to give notice for sick leave?", expectedSource: "hb-2.3" },
  { id: "g3", question: "How many days can I work remotely?", expectedSource: "hb-4.2" },
  { id: "g4", question: "How long do I have to submit expense receipts?", expectedSource: "ex-1.1" },
  { id: "g5", question: "How long must my password be?", expectedSource: "sec-3.1" },
  { id: "g6", question: "What is the company stock vesting schedule?", expectedSource: null },
];

export type CaseResult = {
  id: string;
  question: string;
  passed: boolean;
  checks: { name: string; ok: boolean }[];
};

export function runGolden(): { results: CaseResult[]; passed: number; total: number } {
  const results = golden.map((c) => {
    const r = retrieve(c.question);
    const top = r.hits[0]?.passage.id ?? null;
    const grounded = r.abstained || corpus.some((p) => p.text === r.answer);
    const checks = c.expectedSource === null
      ? [{ name: "Abstains when no evidence", ok: r.abstained }, { name: "No unsupported claims", ok: grounded }]
      : [{ name: "Answers", ok: !r.abstained }, { name: "Cites expected source", ok: top === c.expectedSource }, { name: "No unsupported claims", ok: grounded }];
    return { id: c.id, question: c.question, passed: checks.every((x) => x.ok), checks };
  });
  return { results, passed: results.filter((r) => r.passed).length, total: results.length };
}
