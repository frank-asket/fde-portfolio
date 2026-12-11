# Forward Deployed Engineer Portfolio

A production-minded portfolio by Franck Asket, focused on applied AI systems, enterprise integrations, and reliable product delivery.

## Featured work

- **Enterprise RAG Assistant** — grounded document Q&A with source references and tenant-aware retrieval.
- **AI Support Operations** — tool-using support workflow with explicit human escalation.
- **LLM Evaluation Lab** — repeatable evaluation against a small, versioned golden dataset.
- **MCP Integration Gateway** — a safe integration surface for tools and enterprise systems.
- **Multi-Agent Workflow** — observable orchestration with retries and approval gates.
- **Production AI Delivery** — containerized services, health checks, and CI/CD practices.

## Live apps (real Claude calls)

Each project has a working app at `/apps/<name>`: `rag`, `support`, `eval`, `gateway`, `workflow`, `delivery`.

1. Add `ANTHROPIC_API_KEY` in Vercel → Project → Settings → Environment Variables (see `.env.example`), then redeploy.
2. The key is only read on the server. Without it, the apps show a clear "not configured" message and `/api/health` reports `degraded`.
3. Every API route has per-IP rate limiting (`RATE_LIMIT_PER_10MIN`, default 30), input size caps, and bounded model loops, because this is a public demo spending your key.

| App | What is real |
| --- | --- |
| 01 RAG | Retrieval over your text or a sample pack; Claude answers with citations; invalid citations are discarded |
| 02 Support | Claude tool-use loop; policy enforced in code (tool restriction, shipped-order rule) |
| 03 Eval | Golden set run through the live pipeline, graded deterministically |
| 04 Gateway | MCP-style JSON-RPC at `/api/mcp`: scoped tokens, schema validation, audit log |
| 05 Workflow | Planner, worker and verifier as a state machine with retry and call budgets and a human approval gate |
| 06 Delivery | `/api/health`, `/api/metrics`, Dockerfile, compose file, CI |

Demo state (orders, audit log, metrics, rate limits) is in memory, so it resets on restart and is per server instance. Cost figures only appear if you set your own `COST_IN_PER_MTOK` / `COST_OUT_PER_MTOK`.

```bash
npm test                      # 40 tests against a mocked Anthropic API, no key needed
docker compose up --build     # needs ANTHROPIC_API_KEY in your shell
```

## Continuous integration

GitHub Actions runs on every pull request to `main` and every push to `main`. The quality gate installs from `pnpm-lock.yaml`, then runs ESLint, TypeScript type checking, the test suite, and a production build. No Anthropic API key is required for these checks.

## What's inside

- **Working demos** (synthetic data, runs in the browser)
  - RAG: lexical retrieval over a small policy corpus, extractive answers, and abstention below an evidence threshold.
  - Support: rule-based workflow with an allow-listed tool trace; money and account requests always escalate.
  - Evaluation: a versioned golden set run against the RAG retriever, with per-check results computed live.
- **Case studies** at `/projects/[slug]` for all six projects: problem, flow, design decisions, failure modes, next steps.
- **CI** (`.github/workflows/ci.yml`): lint, type check, build.

Project content lives in `app/data/`, demo logic in `app/lib/`, UI in `app/components/`.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Notes

The golden set was written alongside the retriever, so a full pass demonstrates the harness, not retrieval quality. Treat it as a regression check, not a benchmark.

The interactive examples use clearly labeled synthetic data. They demonstrate workflow design and interface behavior; they do not claim real customer deployments, benchmark results, or production metrics.

## Stack

Next.js · React · TypeScript · CSS · Vercel
