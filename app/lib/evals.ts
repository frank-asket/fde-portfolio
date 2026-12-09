import { retrieve } from "./rag";
import { corpus } from "../data/corpus";

export type GoldenCase = {
  id: string;
  question: string;
  expectedSource: string | null;
  split?: "dev" | "held-out" | "custom";
};

// Versioned golden set. null means the system should abstain.
export const GOLDEN_VERSION = "v1";
export const golden: GoldenCase[] = [
  { id: "g1", question: "How do I request annual leave?", expectedSource: "hb-2.1", split: "dev" },
  { id: "g2", question: "Do I need to give notice for sick leave?", expectedSource: "hb-2.3", split: "dev" },
  { id: "g3", question: "How many days can I work remotely?", expectedSource: "hb-4.2", split: "dev" },
  { id: "g4", question: "How long do I have to submit expense receipts?", expectedSource: "ex-1.1", split: "dev" },
  { id: "g5", question: "How long must my password be?", expectedSource: "sec-3.1", split: "dev" },
  { id: "g6", question: "What is the company stock vesting schedule?", expectedSource: null, split: "dev" },
];

export const heldOutGolden: GoldenCase[] = [
  { id: "h1", question: "Can I book flights outside the travel portal?", expectedSource: "ex-1.4", split: "held-out" },
  { id: "h2", question: "How fast must a Sev-1 production incident be acknowledged?", expectedSource: "eng-1.2", split: "held-out" },
  { id: "h3", question: "Are production deploys allowed on Friday evening?", expectedSource: "eng-2.1", split: "held-out" },
  { id: "h4", question: "What is the executive bonus multiplier for Q4?", expectedSource: null, split: "held-out" },
];

export type CaseResult = {
  id: string;
  question: string;
  expectedSource?: string | null;
  citations?: string[];
  latencyMs?: number;
  passed: boolean;
  checks: { name: string; ok: boolean }[];
};

export type EvalRunRecord = {
  id: string;
  at: string;
  version: string;
  split: string;
  promptVariant: "strict" | "detailed";
  useHybrid: boolean;
  topK: number;
  passed: number;
  total: number;
  avgMs: number;
  results: (CaseResult & { answer: string })[];
};

const g = globalThis as unknown as { __evalHistory?: EvalRunRecord[]; __evalSeq?: number };
const history = (g.__evalHistory ??= []);
g.__evalSeq ??= 0;

export function saveEvalRun(run: Omit<EvalRunRecord, "id" | "at">): EvalRunRecord {
  const rec: EvalRunRecord = {
    id: `run-${++g.__evalSeq!}`,
    at: new Date().toISOString(),
    ...run,
  };
  history.unshift(rec);
  if (history.length > 20) history.pop();
  return rec;
}

export const getEvalHistory = () => [...history];
export function clearEvalHistory() {
  history.length = 0;
}

export function runGolden(): { results: CaseResult[]; passed: number; total: number } {
  const results = golden.map((c) => {
    const r = retrieve(c.question);
    const top = r.hits[0]?.passage.id ?? null;
    const grounded = r.abstained || corpus.some((p) => p.text === r.answer);
    const checks =
      c.expectedSource === null
        ? [
            { name: "Abstains when no evidence", ok: r.abstained },
            { name: "No unsupported claims", ok: grounded },
          ]
        : [
            { name: "Answers", ok: !r.abstained },
            { name: "Cites expected source", ok: top === c.expectedSource },
            { name: "No unsupported claims", ok: grounded },
          ];
    return { id: c.id, question: c.question, passed: checks.every((x) => x.ok), checks };
  });
  return { results, passed: results.filter((r) => r.passed).length, total: results.length };
}
