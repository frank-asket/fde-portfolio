export type Project = {
  slug: string;
  number: string;
  title: string;
  category: string;
  description: string;
  stack: string[];
  status: "Live app";
  appSlug: string;
  detail: string;
  problem: string;
  flow: { step: string; note: string }[];
  decisions: { title: string; body: string }[];
  failureModes: { risk: string; mitigation: string }[];
  nextSteps: string[];
};

export const projects: Project[] = [
  {
    slug: "enterprise-rag-assistant",
    appSlug: "rag",
    number: "01",
    title: "Enterprise RAG Assistant",
    category: "Knowledge systems",
    description: "A grounded document assistant that retrieves evidence, cites its sources, and keeps access boundaries explicit.",
    stack: ["RAG", "Retrieval", "Document AI"],
    status: "Live app",
    detail: "Ask a question against a synthetic policy pack and inspect the exact passages behind the answer. If the evidence is too weak, the assistant abstains.",
    problem: "Teams lose time hunting through policy documents, and ungrounded chat answers create risk when people act on them. The assistant has to be useful and honest about what it does not know.",
    flow: [
      { step: "Ingest", note: "Split documents into sections that keep document, section, and tenant metadata." },
      { step: "Retrieve", note: "Score passages against the question, filtered by the caller's tenant before ranking." },
      { step: "Decide", note: "If the best score is under a threshold, abstain instead of answering." },
      { step: "Answer", note: "Compose the response only from retrieved passages and attach source references." },
    ],
    decisions: [
      { title: "Filter by tenant before ranking", body: "Access control is applied to the candidate set, not to the final answer, so restricted text never reaches the model or the UI." },
      { title: "Abstain by design", body: "A visible 'not enough evidence' state is a feature. It is cheaper to ask a person than to correct a confident wrong answer." },
      { title: "Section-level citations", body: "Citing a section, not just a file, lets a reviewer verify an answer in seconds." },
    ],
    failureModes: [
      { risk: "Stale documents produce outdated answers", mitigation: "Store ingest timestamps and surface them next to every source." },
      { risk: "Near-duplicate passages split the ranking", mitigation: "Deduplicate by section before scoring and show the canonical source." },
      { risk: "Question is out of scope", mitigation: "Abstain below the evidence threshold and offer a handoff." },
    ],
    nextSteps: ["Swap lexical scoring for hybrid lexical plus embedding retrieval", "Add per-answer feedback capture", "Track retrieval hit rate against a golden set (see the Evaluation Lab)"],
  },
  {
    slug: "ai-support-operations",
    appSlug: "support",
    number: "02",
    title: "AI Support Operations",
    category: "Agentic workflows",
    description: "A support agent that can look up an order, open a ticket, and hand off sensitive cases to a human.",
    stack: ["Tool calling", "Workflows", "Human review"],
    status: "Live app",
    detail: "Pick a customer request and watch the workflow classify it, check policy, call an allowed tool, and record each step. Money movement always goes to a person.",
    problem: "Support agents are most useful on routine requests and most dangerous on consequential ones. The system needs a clear line between what it may do alone and what needs a human.",
    flow: [
      { step: "Classify", note: "Map the request to a known intent or mark it unknown." },
      { step: "Policy check", note: "Look up whether the intent is allowed to run automatically." },
      { step: "Act", note: "Call one allow-listed tool with validated inputs." },
      { step: "Record", note: "Write every step to a trace so an operator can replay the decision." },
    ],
    decisions: [
      { title: "Allow-list tools, not intents", body: "The agent can only call tools that were explicitly registered. New capability requires a code change and review." },
      { title: "Escalate on policy, not on vibes", body: "Refunds, disputes, and account changes always route to a human regardless of model confidence." },
      { title: "Trace as a product surface", body: "The trace is shown to operators, not hidden in logs. It is the main debugging and trust tool." },
    ],
    failureModes: [
      { risk: "Misclassified intent triggers the wrong tool", mitigation: "Unknown intents escalate; tools validate their own inputs." },
      { risk: "Tool timeout leaves a half-finished action", mitigation: "Idempotent tool calls with a recorded state and a safe retry path." },
      { risk: "Prompt injection in a customer message", mitigation: "Customer text is data, never instructions; tools take structured arguments only." },
    ],
    nextSteps: ["Replace rule-based classification with a model plus a fallback to rules", "Add per-intent success and escalation rates", "Add an operator approval queue UI"],
  },
  {
    slug: "llm-evaluation-lab",
    appSlug: "eval",
    number: "03",
    title: "LLM Evaluation Lab",
    category: "Evaluation & reliability",
    description: "A repeatable evaluation harness for comparing model outputs against a versioned golden dataset.",
    stack: ["Eval design", "Regression tests", "Observability"],
    status: "Live app",
    detail: "Run the golden set against the assistant from project 01 and see per-case results. Scores are computed in your browser from the synthetic dataset, so they describe this demo only.",
    problem: "Without a fixed set of cases and pass criteria, every prompt or model change is a guess. Teams need a regression signal they can run on every change.",
    flow: [
      { step: "Define", note: "Write cases with an expected source or an expected abstention." },
      { step: "Run", note: "Execute the system under test for every case, deterministically where possible." },
      { step: "Grade", note: "Apply explicit pass criteria per case: grounding, attribution, abstention." },
      { step: "Compare", note: "Diff results against the last version to catch regressions." },
    ],
    decisions: [
      { title: "Small, versioned golden set", body: "A dozen carefully chosen cases that people understand beat a thousand nobody reviews." },
      { title: "Explicit criteria", body: "Each case reports why it failed, not only that it failed." },
      { title: "No invented benchmarks", body: "Numbers shown here come from the demo's own run. They are not claims about any production model." },
    ],
    failureModes: [
      { risk: "Golden set drifts from real usage", mitigation: "Add a failing production example as a new case whenever one is found." },
      { risk: "Graders are as unreliable as the system", mitigation: "Prefer deterministic checks; review any model-graded cases by hand." },
      { risk: "Overfitting to the test set", mitigation: "Keep a held-out slice that is never used while tuning." },
    ],
    nextSteps: ["Persist runs and diff them between versions", "Add a held-out split", "Run the suite in CI on every pull request"],
  },
  {
    slug: "mcp-integration-gateway",
    appSlug: "gateway",
    number: "04",
    title: "MCP Integration Gateway",
    category: "Enterprise integration",
    description: "A permission-aware tool gateway that exposes a small, auditable set of business actions.",
    stack: ["MCP", "Permissions", "Audit logs"],
    status: "Live app",
    detail: "A narrow tool surface, explicit input validation, scoped permissions, and traceable execution make integrations safer to operate.",
    problem: "Connecting an AI system directly to enterprise systems gives it far more reach than any single task needs. A gateway keeps the surface small and observable.",
    flow: [
      { step: "Authenticate", note: "Identify the caller and the end user on whose behalf it acts." },
      { step: "Authorize", note: "Check the requested tool against scoped permissions." },
      { step: "Validate", note: "Reject any input that does not match the tool's schema." },
      { step: "Execute and log", note: "Run the action against the backend and write an audit record." },
    ],
    decisions: [
      { title: "Few tools, narrow scopes", body: "Each tool does one business action. Broad 'run anything' tools are excluded on purpose." },
      { title: "Read and write are separate", body: "Write tools require a stronger scope and can require human approval." },
      { title: "Audit by default", body: "Every call records caller, user, tool, arguments, and outcome." },
    ],
    failureModes: [
      { risk: "Over-broad token", mitigation: "Short-lived, per-tool scoped credentials." },
      { risk: "Malformed or hostile arguments", mitigation: "Schema validation before any backend call." },
      { risk: "Backend outage", mitigation: "Timeouts, bounded retries, and a clear error returned to the caller." },
    ],
    nextSteps: ["Publish a reference tool schema", "Add rate limits per caller", "Add an approval hook for write tools"],
  },
  {
    slug: "multi-agent-workflow",
    appSlug: "workflow",
    number: "05",
    title: "Multi-Agent Workflow",
    category: "Orchestration",
    description: "A stateful workflow with bounded agents, retries, and human approval at consequential steps.",
    stack: ["Orchestration", "State machines", "Retries"],
    status: "Live app",
    detail: "Separate planning, execution, verification, and approval. Every transition is explicit and observable.",
    problem: "Free-form agent loops are hard to test and hard to stop. Long tasks need explicit states, limits, and checkpoints.",
    flow: [
      { step: "Plan", note: "A planner proposes steps with a hard cap on count and cost." },
      { step: "Execute", note: "A worker runs one step at a time with a retry budget." },
      { step: "Verify", note: "A separate check validates the result before the next step." },
      { step: "Approve", note: "Consequential steps pause for a human decision." },
    ],
    decisions: [
      { title: "State machine over open loop", body: "Allowed transitions are listed in code, so impossible states are unreachable." },
      { title: "Bounded budgets", body: "Retries, steps, and spend all have ceilings that stop the run when reached." },
      { title: "Verifier is separate from the worker", body: "The component that produces a result is not the one that approves it." },
    ],
    failureModes: [
      { risk: "Infinite or runaway loops", mitigation: "Step, retry, and cost ceilings with a clean failure state." },
      { risk: "Worker confidently produces a wrong result", mitigation: "Independent verification and a human gate on irreversible actions." },
      { risk: "Crash mid-run", mitigation: "Persist state after every transition so runs can resume." },
    ],
    nextSteps: ["Add a persisted run store", "Expose a run timeline in the UI", "Add replay for debugging"],
  },
  {
    slug: "production-ai-delivery",
    appSlug: "delivery",
    number: "06",
    title: "Production AI Delivery",
    category: "Platform engineering",
    description: "A deployment blueprint for containerized AI services with health checks and continuous integration.",
    stack: ["Docker", "CI/CD", "Monitoring"],
    status: "Live app",
    detail: "A practical delivery checklist covering reproducible builds, health endpoints, secrets, logs, and rollback readiness.",
    problem: "A prototype that works on a laptop is not a service. Teams need repeatable builds, visible health, and a safe way to roll back.",
    flow: [
      { step: "Build", note: "Pinned dependencies and a reproducible container image." },
      { step: "Test", note: "Lint, type check, unit tests, and the evaluation suite in CI." },
      { step: "Deploy", note: "Ship behind a health check with secrets from the platform, not the repo." },
      { step: "Observe", note: "Structured logs, error tracking, and cost visibility per request." },
    ],
    decisions: [
      { title: "CI is the gate", body: "Nothing deploys unless lint, types, build, and evaluations pass." },
      { title: "Secrets stay out of code", body: "Configuration is injected at runtime and rotated without a redeploy of source." },
      { title: "Rollback is rehearsed", body: "Every release keeps the previous version one command away." },
    ],
    failureModes: [
      { risk: "Silent quality regression after a model change", mitigation: "Run the golden set in CI and alert on a drop." },
      { risk: "Cost spikes", mitigation: "Per-request cost logging and budget alerts." },
      { risk: "Bad release", mitigation: "Health-checked deploys and a fast rollback path." },
    ],
    nextSteps: ["Add a Dockerfile and compose example", "Add a /api/health route", "Publish the CI workflow as a reusable template"],
  },
  {
    slug: "customer-data-ingestion",
    appSlug: "ingestion",
    number: "07",
    title: "Customer Data Ingestion & PII",
    category: "Data engineering",
    description: "An onboarding pipeline that cleans messy CSV/JSON exports, redacts PII, previews diffs, and isolates bad rows in a replayable DLQ.",
    stack: ["Schema mapping", "PII redaction", "DLQ replay"],
    status: "Live app",
    detail: "Upload or paste dirty customer data, inspect masked PII and dry-run INSERT/UPDATE diffs, then fix and replay failed rows from the dead-letter queue.",
    problem: "Enterprise pilots stall when customer exports have mismatched columns, raw emails/tokens in notes, and malformed rows that crash naive batch scripts.",
    flow: [
      { step: "Parse & map", note: "Normalize CSV/JSON headers to canonical fields using deterministic aliases plus AI mapping for unknown columns." },
      { step: "Redact PII", note: "Mask or deterministically hash emails, phone numbers, national IDs, and leaked tokens before storage." },
      { step: "Dry-run diff", note: "Preview exact INSERT and UPDATE changes against the target warehouse before committing." },
      { step: "DLQ replay", note: "Route malformed or duplicate rows to a dead-letter queue where operators can patch and replay them." },
    ],
    decisions: [
      { title: "Dry-run before commit", body: "Operators see every diff and redaction count before a single warehouse row changes." },
      { title: "PII stripped at the boundary", body: "Sensitive fields never reach downstream model prompts or logs in raw form." },
      { title: "Row-level isolation", body: "One broken record never aborts an entire customer onboarding batch." },
    ],
    failureModes: [
      { risk: "Ambiguous vendor column names", mitigation: "Deterministic aliases first, AI-assisted mapping only for unknown headers." },
      { risk: "Duplicate primary keys inside one export", mitigation: "Detect duplicates during dry-run and route repeats to the DLQ." },
      { risk: "Accidental PII leakage in free-text memos", mitigation: "Regex + hash scrubbing across both structured fields and unstructured notes." },
    ],
    nextSteps: ["Stream large multi-megabyte files via chunked upload", "Export clean batches as Parquet", "Add automated schema drift alerts"],
  },
  {
    slug: "fde-pilot-scoping",
    appSlug: "pilot",
    number: "08",
    title: "FDE Pilot Scoping & ROI Studio",
    category: "Customer delivery",
    description: "Converts messy discovery notes into a bounded 2-week pilot specification with explicit exclusions, exit criteria, and unit economics.",
    stack: ["Pilot design", "Unit economics", "Risk scoping"],
    status: "Live app",
    detail: "Paste discovery notes and operational volumes to generate a structured 2-week delivery plan, architecture boundary, and monthly ROI projection.",
    problem: "Unscoped AI pilots drift into months of custom work without clear exit criteria or cost visibility. FDEs need crisp 2-week boundaries from day one.",
    flow: [
      { step: "Extract bottleneck", note: "Distill raw customer discovery notes into a single operational problem statement." },
      { step: "Bound scope", note: "Define 3 concrete deliverables and 2 explicit exclusions to prevent scope creep." },
      { step: "Model economics", note: "Calculate current human spend, projected token/infra cost, net savings, and payback weeks." },
      { step: "Set exit gates", note: "Attach measurable week-2 acceptance criteria and deployment risk mitigations." },
    ],
    decisions: [
      { title: "Out-of-scope is mandatory", body: "Writing down what will NOT be built in week 1 protects the pilot timeline." },
      { title: "Conservative automation math", body: "Economics assume 65% routine automation rather than unrealistic 100% deflection." },
      { title: "Spec tied to evals", body: "Every pilot exit gate maps directly to deterministic checks in the Evaluation Lab." },
    ],
    failureModes: [
      { risk: "Stakeholders expect full automation on day one", mitigation: "Define human approval gates and target share upfront." },
      { risk: "Hidden token costs at production scale", mitigation: "Model monthly AI + infra spend alongside human handling savings." },
      { risk: "Unclear sign-off criteria", mitigation: "Require quantitative latency, accuracy, and policy metrics before week 1 starts." },
    ],
    nextSteps: ["Export pilot specs to Markdown/PDF", "Link exit criteria directly to live eval suites", "Track actual vs. projected pilot ROI"],
  },
];

export const getProject = (slug: string) => projects.find((p) => p.slug === slug);
