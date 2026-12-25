# EWAP Agentic AI Interview Guide

EWAP is an engineering workflow platform with an AI incident investigator. Use one incident throughout the interview. A release worker times out, and the operator needs to find the relevant logs, find the current runbook, and decide what to check next.

## Project story and ROI

### 1. What problem did you solve?

**Sample answer.** I built EWAP to help engineers investigate failed workflows. When a release stops after a worker times out, the engineer has to connect three pieces of evidence: the run status, the execution logs, and the current operational guidance. EWAP brings those together in a report with exact log quotes and versioned runbook citations. If evidence is missing or guidance conflicts, the report can ask the operator for clarification.

**Follow-up. Why is this a meaningful engineering problem?** Runbooks and execution records change independently, every organization needs isolated access, and incorrect guidance can waste triage time. A useful report needs current sources, clear provenance, and an explicit uncertainty state.

### 2. What ROI did you achieve?

**Sample answer.** The goal is to reduce time to first useful diagnosis. I verified the workflow locally with synthetic incidents. Production ROI is unmeasured. I would compare how long engineers take to produce an actionable, evidence-backed report with and without EWAP. I would also compare citation accuracy, abstention quality, and cost per incident.

**Follow-up. Can you quantify potential savings?** Monthly hours saved equal incidents per month multiplied by minutes saved per incident, divided by 60. As an illustration, 20 incidents per month and 15 minutes saved per incident would yield five engineering hours per month. A financial estimate would multiply those hours by the loaded engineering rate and subtract model, hosting, and maintenance costs.

### 3. Walk me through the end-to-end approach.

**Sample answer.** Next.js sends the request to NestJS with the user's token. NestJS authorizes the run, retrieves runbook passages in the same organization, and supplies bounded evidence to the Gemini specialists. The workflow investigator and runbook researcher select quotes in parallel. NestJS validates their selections, the synthesis agent pairs them, and the API verifies the final citations before displaying the report. The asynchronous workflow worker separately captures execution status and logs.

**Follow-up. How do you explain your own contribution?** Pick a feature you can trace from its entry point to its tests. For example, walk through the three specialist prompts, the validation gate between selection and synthesis, and one test that discards a fabricated citation.

## Agent architecture and tool boundaries

### 4. Why use multiple agents?

**Sample answer.** I split evidence selection into two roles. The investigator sees workflow logs and the researcher sees runbook passages. Synthesis receives their validated selections and combines them. All three use the same Gemini model configuration and key. The separation makes the inputs and failure modes of each stage easier to test.

**Follow-up. Would a single model call be enough?** It might be. This approach can make up to three calls, increasing potential cost and latency. I would compare it against a single-call baseline using identical evidence, measuring correct citations, appropriate abstention, p95 latency, and tokens per incident. The quality advantage of multiple agents remains unmeasured.

### 5. Where do LangGraph, tool calling, and MCP fit?

**Sample answer.** The original TypeScript LangGraph diagnostic flow has a workflow lookup step. The Python diagnostics service also has a LangGraph model path. The Gemini incident flow orchestrates three roles in NestJS, with server-controlled data lookups. The local MCP adapter exposes two read-only tools to external clients so they can fetch a run and search runbooks using their existing EWAP access token.

**Follow-up. Can the incident agent execute a rollback?** The current flow delivers evidence and guidance for human review. A future execution flow would need its own authorization, explicit operator approval, audit records, and idempotent actions. [Grounded diagnostics](grounded-diagnostics.md) · [MCP tools](mcp.md)

### 6. Why FastAPI and Pydantic as well as NestJS?

**Sample answer.** NestJS owns authentication, authorization, and database access. FastAPI is a separate Python diagnostic service that accepts authorized evidence over an authenticated HTTP boundary. Pydantic validates requests, responses, and structured model output. Exact-quote checks verify the relationship between the response and the original evidence. The Gemini incident flow calls Gemini directly from NestJS. The original path can use Python in deterministic mode and fall back to TypeScript when Python is unavailable.

**Follow-up. What does schema validation prove?** It establishes that an output conforms to structure and field constraints. Quote checks establish provenance. Semantic relevance and causal accuracy require their own evaluation. [Python service](../ai-service/README.md)

## RAG, chunking, and data quality

### 7. What RAG approach did you choose and why?

**Sample answer.** EWAP supports PostgreSQL full-text search, pgvector cosine search, and hybrid retrieval. The Gemini incident demo uses keyword retrieval because operational terms such as “connection timeout” often appear verbatim in logs and runbooks. Retrieval is scoped to current runbook passages in the caller's organization. Hybrid retrieval combines the keyword and vector rankings using reciprocal-rank fusion.

**Follow-up. When would vector search help?** A question like “the worker couldn't reach the broker” may use different wording from the relevant runbook. That is a candidate for vector or hybrid retrieval. I would compare recall, rank, latency, and embedding cost on the same labeled synonym cases. [Retrieval design](runbook-retrieval.md)

### 8. What chunk size, overlap, and stride did you choose?

**Sample answer.** I used fixed windows of up to **1,000 Unicode code points**, with **150 code points of overlap** and an **850-code-point stride**. The overlap preserves some context near a boundary. Stable chunk positions and SHA-256 hashes make versioning and indexing repeatable. I chose these values as an engineering baseline and would tune them using labeled queries.

**Follow-up. Why did you use a recursive character splitter?** EWAP uses fixed windows. A recursive or heading-aware splitter would be a good alternative for procedural runbooks because it can preserve headings and sections. I would compare boundary misses, duplicate retrieval, Recall@k, and citation usefulness while holding the embedding model and evaluation queries constant. [Chunking implementation](../api/src/runbook/chunking.ts)

### 9. What is the difference between chunk size and embedding dimensions?

**Sample answer.** Chunk size controls how much text forms one passage. Embedding dimensions are the number of values in the vector representation of that passage. EWAP requests **768-dimensional embeddings** and stores them in the KnowledgeChunk embedding column. The vector path checks the recorded model and content provenance before ranking a chunk.

**Follow-up. Why might the vector column be empty?** Ingestion creates text chunks. The admin indexing action generates embeddings. An unindexed runbook or a replacement revision can still be found by keyword search. [Embedding indexing](runbook-retrieval.md)

### 10. What external data did you use and what quality issues did you face?

**Sample answer.** The two data sources are workflow execution logs and organization-owned, versioned plain-text runbooks. The demo uses synthetic incidents with missing error logs, stale revisions, contradictory guidance, and similar documents in another tenant. Current-version retrieval addresses stale guidance. Validation catches fabricated references. Abstention gives the operator a way to request additional evidence.

**Follow-up. What would change on production data?** I would evaluate an approved corpus with noisy logs, inconsistent vocabulary, stale procedures, and incomplete incident records. I would redact sensitive fields before model use and measure which data problems most often lead to bad retrieval or unhelpful answers. [Runbook ingestion](runbook-ingestion.md)

## Evaluation, security, and operations

### 11. How did you measure accuracy?

**Sample answer.** I separated retrieval quality, citation correctness, and system behavior. The synthetic retrieval evaluation measured **Recall@3** and **MRR@3**. The offline grounding evaluation passed **12 contract cases**. The local incident scorecard passed five checks covering current revisions, tenant isolation, conflicting passage retrieval, missing-evidence abstention, and MCP handoff. The recorded live Gemini demo returned HTTP 503. Live answer quality and latency remain unmeasured.

**Follow-up. What would you measure next?** Label relevant passages and acceptable outcomes for each incident. Measure citation exactness, semantic relevance, correct abstention, conflict detection, end-to-end latency, and token usage. Use a held-out split to judge prompt and model changes. [Grounding evaluation](grounded-diagnostics.md) · [Incident scorecard](incident-demo.md)

### 12. How did you contain hallucinations and prompt injection?

**Sample answer.** NestJS authorizes data access before retrieval or model calls. Prompts tell Gemini to treat logs and runbooks as data. The API validates quote text and source identity, and synthesis can publish only quotes selected and validated in the earlier stages. The backend controls tool access. Semantic relevance and resistance to adversarial content need separate evaluation.

**Follow-up. Does a correct citation establish root cause?** It establishes the provenance of a statement. A timeout log shows that a timeout was recorded. It can justify checking connectivity. Confirming a broker outage requires additional evidence.

### 13. How do you control latency and cost?

**Sample answer.** The Gemini flow makes up to three calls under a shared **35-second deadline**. The specialists run in parallel. Empty evidence can bypass model work, and synthesis is skipped if either specialist finds no valid quote. Redis enforces request quotas. Provider code bounds concurrency and output, and the scorecard records elapsed time and reported token usage when available.

**Follow-up. Do request quotas cap spend?** They bound request frequency. Enforcing a spending cap requires metered usage attribution, budgets, and an enforcement policy. Per-tenant spending limits and production cost alerts remain open. [Rate limits](rate-limiting.md)

### 14. How would you monitor and debug this in production?

**Sample answer.** I would instrument authorization, retrieval, each model call, and final validation. I would watch p95 latency, provider errors, abstention rates, citation rejection rates, and token usage. The local FastAPI service emits structured diagnostic outcomes. Cloud dashboards and alerts remain open.

**Follow-up. How would you debug repeated 503s?** Identify which stage failed and check its deadline and upstream status. Separate provider failures from insufficient evidence in the metrics. Bound retries to avoid adding cost and load during an outage.

## Scenario questions

| Interview scenario | Answer to practice |
| --- | --- |
| A release worker reports a connection timeout. What does the AI say? | Show the timestamped log and the current runbook guidance to check connectivity. Keep the cause undetermined until there is corroborating evidence. |
| The run failed and has no warning or error logs. What happens? | The Gemini flow abstains without a model call and asks for a warning or error log with its timestamp. |
| Two runbooks disagree on rollback policy. What happens? | If synthesis identifies a conflict, the API verifies and displays both excerpts from distinct runbooks. Ask which policy governs the environment and release window. |
| Someone updates a runbook while the model is working. Which revision appears? | Citations retain the version and chunk snapshot retrieved for that request. Later requests can use the new revision. |
| An operator asks about another tenant's workflow. What happens? | The workflow lookup rejects access before runbook retrieval or model work. MCP uses the same authorized API. |
| The model returns a real quote with a fabricated source ID. Is it accepted? | Validation rejects it. The report can use other supported pairs or abstain. |
| The user searches with synonyms and keyword search gets nothing. What next? | Evaluate vector and hybrid retrieval on labeled synonym cases, including quality, latency, and embedding cost. |
| A retrieved runbook contains instructions addressed to the model. What do you do? | Treat it as untrusted text, enforce the tool and tenant boundaries, and validate citations. Include it in adversarial tests. |
| One Gemini specialist fails. What does the operator see? | The flow cancels outstanding specialist work and returns grounded diagnostics as unavailable. The UI reports failure. |
| The three-agent flow costs twice as much as a single call. What would you change? | Use a per-stage usage breakdown and compare quality against a single-call baseline. Test whether narrower evidence or a smaller model maintains quality. |
| The model returns a well-supported log quote but irrelevant runbook guidance. What catches it? | Exact provenance checks can pass that pair. Semantic relevance belongs in the labeled evaluation and operator review. |
| An MCP client loses access when a session expires. What do you do? | Refresh the EWAP access token in the local client configuration. The existing API still enforces tenant authorization for each call. |

## Additional backend questions

- **Why RabbitMQ and a transactional outbox?** Workflow execution is asynchronous. Persisting the run and dispatch intent together lets the relay recover publishing failures. Idempotency keys and leases address duplicate delivery and execution recovery. [Workflow architecture](architecture-hardening.md)
- **Why Redis and WebSockets?** Redis shares quotas across API instances. Authenticated WebSockets deliver workflow updates to tenant-scoped subscribers, and HTTP lets clients refresh state. [Workflow status security](workflow-status-security.md)
- **How can someone reproduce the project?** Docker Compose runs the platform locally, including the API, web app, worker, PostgreSQL/pgvector, RabbitMQ, Redis, and FastAPI. The standalone incident demo seeds a repeatable case and prints a scorecard. [Local stack](local-stack.md) · [Incident demo](incident-demo.md)
- **What would you improve first?** Measure how often each strategy finishes within the deadline. Then compare the three-agent flow against a single call on held-out incidents and use those results to prioritize retrieval, cost, and reliability work.

When asked “why,” explain the constraint, your decision, its trade-off, and the experiment that would change your mind.

## Single-agent versus multi-agent benchmark

**Follow-up. How did you compare the architectures?** I built a single-call
Gemini baseline and a replay harness that gives both strategies identical
evidence snapshots. The offline cases verify the expected outcomes, citation
filtering, call counts, and provider failure handling. The live runner records
latency and reported token usage when the provider responds. Both strategies
passed a live timeout smoke. The single call took 22.6 seconds versus 33.0
seconds for the three-agent flow. On a development rerun, the three-agent
request was unavailable at the 35-second deadline. A later repeat returned HTTP 503 for the three-agent request. The available
results are too limited to rank overall quality. [Benchmark](agent-benchmark.md)

**Résumé bullet.** Built a regression benchmark comparing single-call and
three-agent incident diagnostics on labeled evidence snapshots, with checks
for citation validity, abstention, conflict handling, and provider failures.
