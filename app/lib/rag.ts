import { corpus, type Passage, type Tenant } from "../data/corpus";

const STOP = new Set("a an the is are was were be to of in on for and or if do does can i we you my our where what when how which who it that this with at by from as about should".split(" "));
const stem = (w: string) => w.replace(/(ing|ed|es|s)$/, "");
export const tokens = (s: string) => s.toLowerCase().match(/[a-z0-9]+/g)?.filter((w) => !STOP.has(w)).map(stem) ?? [];

export const EVIDENCE_THRESHOLD = 2;

export type RetrievalHit = { passage: Passage; score: number };

export type Retrieval = {
  hits: RetrievalHit[];
  abstained: boolean;
  answer: string;
  filteredOutCount: number;
  accessibleCount: number;
};

/** Apply tenant access control and section deduplication BEFORE scoring. */
export function filterByTenant(source: Passage[], tenant: Tenant | "all" = "all"): { accessible: Passage[]; filteredOutCount: number } {
  const seen = new Set<string>();
  const deduped: Passage[] = [];
  for (const p of source) {
    const key = `${p.doc.trim().toLowerCase()}::${p.section.trim().toLowerCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(p);
    }
  }
  if (tenant === "all") return { accessible: deduped, filteredOutCount: 0 };
  const accessible = deduped.filter((p) => !p.tenant || p.tenant === "public" || p.tenant === "custom" || p.tenant === tenant);
  return { accessible, filteredOutCount: deduped.length - accessible.length };
}

export function retrieve(
  query: string,
  k = 2,
  source: Passage[] = corpus,
  minScore = EVIDENCE_THRESHOLD,
  tenant: Tenant | "all" = "all",
): Retrieval {
  const { accessible, filteredOutCount } = filterByTenant(source, tenant);
  const q = new Set(tokens(query));
  const scored = accessible
    .map((passage) => {
      const words = new Set(tokens(`${passage.section} ${passage.text}`));
      let score = 0;
      q.forEach((t) => { if (words.has(t)) score += 1; });
      return { passage, score };
    })
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);

  if (!q.size || !scored.length || scored[0].score < Math.min(minScore, q.size)) {
    return {
      hits: scored,
      abstained: true,
      answer: "Not enough evidence in the sample knowledge base to answer this. A person should review the question.",
      filteredOutCount,
      accessibleCount: accessible.length,
    };
  }
  // Extractive answer: only text that exists in the top passage.
  return {
    hits: scored,
    abstained: false,
    answer: scored[0].passage.text,
    filteredOutCount,
    accessibleCount: accessible.length,
  };
}

/** Split user documents into paragraph-level passages with stable ids. */
export function chunkDocs(docs: { name: string; text: string }[]): Passage[] {
  const out: Passage[] = [];
  const today = new Date().toISOString().slice(0, 10);
  docs.forEach((d, i) => {
    d.text.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean).forEach((t, j) => {
      if (out.length < 200) {
        out.push({
          id: `d${i + 1}-p${j + 1}`,
          doc: d.name,
          section: `¶${j + 1}`,
          tenant: "custom",
          updatedAt: today,
          text: t.slice(0, 700),
        });
      }
    });
  });
  return out;
}
