# EWAP Engineering Roadmap — November 2026

This document distinguishes verified implementation from planned work. Update
it after each phase; do not infer completion from a feature name alone.

## Baseline

- Existing Next.js frontend, NestJS API, Prisma/PostgreSQL models, worker,
  Gemini/OpenAI abstraction, TypeScript LangGraph diagnostics, and tenant-scoped
  integration-event retrieval were inspected.
- Redis foundation: startup connection and typed workflow-run cache reads exist
  in commit `7edd291b`. Unit/build verification is recorded below; this does not
  establish live production Redis availability or cache correctness under every race.
- Existing TypeScript diagnostics remain available as fallback; the agent
  diagnostic route supports opt-in Python analysis without changing database ownership.

## Execution order

The architecture hardening queue below takes priority over the next pending
feature task, following the approved review. Work remains one item at a time.

| Priority | Item | Status |
| --- | --- | --- |
| P0 / H1 | Atomic organization/owner registration; protect tenant membership and user/organization reads | Complete locally; verified, not deployed |
| P1 / H2 | Authenticate worker status ingress and isolate WebSocket events by tenant | Complete locally; verified, not deployed |
| P1 / H3 | Fix environment-only API container startup and configuration validation | Complete locally; verified, not deployed |
| P1 / H4 | Atomic run dispatch/outbox, recoverable execution claims, independent status-event delivery | Complete locally; verified, not deployed |
| P1 / H5 | Confirm retry/DLQ publication before ACK; reconnect and apply backpressure | Complete locally; verified, not deployed |
| P2 / H6 | Bind chat conversations and writes to the authorized user/tenant/run | Complete locally; verified, not deployed |
| P2 / H7 | Model streaming terminal states, propagate cancellation, and bound provider work | Complete locally; verified, not deployed |
| P2 / H8 | Improve cache invalidation and diagnostic evidence/version freshness | Complete locally; verified, not deployed |
| P2 / H9 | Consolidate schema ownership, validate database TLS, readiness, and cross-replica socket fan-out | Complete locally; verified, not deployed |

After P0/P1 access and execution fixes, resume Task 3 rate limiting alongside
the remaining P2 work according to product impact. Task IDs 1–8 below retain
their original meaning; completed feature work is not being relabeled.

| Task | Status | Scope / completion evidence |
| --- | --- | --- |
| 1.1 FastAPI foundation | Complete | Independent `ai-service/`, health, validated evidence contract, deterministic rules; 34 Python tests and package build pass |
| 1.2 Secure NestJS integration | Complete | Service authentication, authorized evidence mapping, deadline, validation, TypeScript fallback; 45 Python and 60 targeted API tests pass |
| 1.3 Docker and local verification | Complete | Python 3.12 Docker image healthy; 5 live NestJS-to-Python checks pass, plus regression tests |
| 2 Advanced PostgreSQL | Complete | Four JWT/tenant-scoped endpoints, CTEs/LATERAL/window SQL, additive indexes, PostgreSQL correctness tests and measured EXPLAIN evidence |
| 3 Redis rate limiting | Complete locally; verified, not deployed | Atomic Redis quotas for registration/login/demo and AI; tenant/user isolation, 429/Retry-After, fail-closed 503; real Redis concurrency and HTTP tests |
| 4 Python LangGraph / LLM diagnostics and RAG | Phases 1–4 complete locally; phase 5 offline gates pass, live acceptance pending (provider HTTP 429) | Grounded extraction and evaluation runners implemented; real-model quality/latency/cost acceptance remains open |
| 5 Complete Compose / Azure deployment | Local Compose phase complete; Azure/public deployment pending | Verified full stack, internal TLS, persistent volumes, secrets, smoke and logical restore checks; cloud provisioning/CI/CD remain pending |
| 6 Claude provider | Implemented locally; live acceptance pending | Opt-in NestJS generation, streaming, one scoped workflow evidence tool, cancellation, sanitized errors, and mocked transport tests |
| 7 Monorepo tooling | Assessment complete; migration deferred | Keep Yarn for now. Prototype shared TypeScript contracts and benchmark a workspace when CI or contract duplication warrants it. |
| 8 Snowflake learning component | Optional; outside project completion criteria | [The Snowflake lab](../snowflake/README.md) contains synthetic ingestion, a daily view, a CTE/window query, a Dynamic Table, and a Cortex Analyst semantic view. Snowflake verification is optional. |

Existing SQL indexes, Docker files, or TypeScript LangGraph do not imply that
the corresponding expanded roadmap task is complete.

### Task 4 implementation phases

1. **Complete locally, not deployed:** Python model calls and LangGraph diagnostic
   orchestration with Pydantic structured hypotheses, timeouts, bounded retries,
   cancellation, and checked citation membership. Real provider quality is unverified.
2. **Complete locally, not deployed:** tenant-owned runbooks, source/version/access
   metadata, hashes, chunking, atomic replacement/deletion, and retry-safe chunk
   persistence. No embeddings or retrieval yet.
3. **Complete locally, not deployed:** authorized PostgreSQL/pgvector retrieval,
   opt-in embedding indexing, and keyword/vector/hybrid comparison on synthetic
   labeled development cases. Real model retrieval quality remains unverified;
   no reranker is justified by current evidence.
4. **Complete locally, not deployed:** authorized runbook/workflow snapshots,
   exact extractive claim support and citation checks, preserved versions, and
   explicit insufficient-evidence outcomes. No causal confirmation is inferred.
5. **Implemented; acceptance incomplete:** development/held-out fixtures, real
   database/HTTP isolation tests, offline grounded gates, and bounded live runners
   with latency/usage/cost reporting. Live development smoke returned HTTP 429;
   real-model quality/held-out acceptance remains pending.

Existing knowledge/vector schema fields are groundwork, not a verified RAG
pipeline. The deterministic Python service remains the default while these phases
are introduced. NestJS retains authorized database access; Python receives scoped
run/retrieval evidence through explicit API/tool contracts. No new database, MCP,
or multi-agent requirement is implied.

## Cross-cutting work planned

- Phase 1 contracts: validated evidence and explicit deterministic analysis mode.
- Service integration: correlation IDs, safe structured errors, timeout/fallback
  metrics, service authentication, request-size limits, cancellation behavior.
- Real LLM stage: groundedness and unsupported-claim evaluations, model latency,
  token/cost attribution, bounded input/output/retries, tenant usage controls,
  prompt-injection and sensitive-data tests. No real LLM analysis claim before
  model calls are implemented.
- Deployment: traces/logs/metrics, operational dashboards, alerts, cost budgets,
  HTTPS, secrets, backups, and verification of the complete end-to-end flow.
- Protocol plan: REST/JSON between API and Python; SSE when model streaming is
  implemented; preserve workflow WebSockets. No GraphQL or gRPC addition planned.
- Gemini multi-agent diagnostics: implemented locally with a workflow
  investigator, runbook researcher, and synthesis agent sharing the existing
  Gemini API key. Live model evaluation remains separate.
  [Gemini diagnostic workflow](grounded-diagnostics.md)
- Optional MCP integration exposes read-only workflow and runbook tools to
  local clients through the existing EWAP API. [MCP setup](mcp.md)

## Phase 1 verification

Verified November 12, 2026:

- Python 3.14.7: `.venv/bin/python -m pytest` — 34 passed.
- `.venv/bin/python -m build` — source distribution and wheel built successfully.
- `.venv/bin/python -m pip check` — no broken requirements.
- API Redis, workflow-run service, and integration diagnostic service specs —
  14 passed across 3 files, including Redis startup/failure/recovery regression tests.
- API `yarn build` with installed Node 24.20.0 — passed.
- Full API suite was not rerun in this phase; earlier work identified 15 existing
  test-scaffold dependency failures. These targeted passes do not imply a green full suite.
- One dependency warning: installed Starlette deprecates the HTTPX test-client
  adapter; tests currently pass. Revisit test transport compatibility on dependency updates.
- Tested runtime packages: FastAPI 0.162.5, Pydantic 2.14.3, Uvicorn 0.54.0.
  Python 3.12 is the declared minimum, but only installed Python 3.14 was tested.

Files added: package configuration, source contracts/rules/routes/app factory,
HTTP tests, local ignore rules, distribution manifest, service README, and this
roadmap. Root README links to the service. No existing application logic changed.

At the end of Phase 1, a stateless evidence snapshot preserved NestJS database
ownership, but service authentication and raw-body limits were still pending.
Phase 2 adds these controls. Keep local development on loopback.

## Phase 2 verification

Verified November 13, 2026. The implementation adds a fail-closed Python service-key check and
1 MiB raw-body limit. NestJS's existing JWT-protected agent endpoint first loads
tenant-scoped evidence, projects a bounded snapshot, then optionally calls Python
with a deadline and strict response checks. The existing TypeScript graph is the
fallback; it may call the configured LLM and incur existing provider costs.

The Python deadline does not bound the subsequent fallback provider request.
Shared-key authentication trusts NestJS for tenant authorization. No retries,
Docker changes, cloud deployment, or paid resources are part of this phase.
Metrics dashboards, distributed tracing, user-disconnect cancellation, key
rotation automation, and rate limiting remain later work. Generating an outgoing
request ID and logging a sanitized fallback reason do not complete observability.

Files changed:

- Python `security.py`, `body_limit.py`, app wiring, environment example, and
  security tests; existing endpoint tests now supply a test service credential.
- NestJS `PythonDiagnosticsClient`, `WorkflowDiagnosticsService`, controller/module
  wiring, configuration validation, and client/orchestration/controller tests.
- Root/service READMEs and this roadmap document the opt-in setup and limits.

Validation:

- Python `.venv/bin/python -m pytest`: 45 passed (existing Starlette test-client
  deprecation warning remains).
- API targeted Vitest run: 60 passed across 6 files. Covers authenticated-tenant
  forwarding, real tenant-scoped service lookup, response validation, deadline
  including body reads, HTTP/network failure, and the real TypeScript graph with
  a mocked model provider. HTTP transport to Python is mocked in these API tests.
- API `yarn lint`: passed; `yarn build` under Node 24.20.0: passed.
- Python `.venv/bin/python -m build`: source distribution and wheel passed.
- Full API suite was not rerun; unrelated legacy scaffold failures recorded in
  Phase 1 are not claimed resolved. The modified AI controller scaffold now passes.
- Live cross-process/Docker integration verification remains Phase 3. Tests made
  no real model calls and did not modify database data or provision cloud resources.

Phase 2 next step was Task 1, Phase 3; its verified results follow.

## Phase 3 verification

Verified November 13, 2026. New files: Python Dockerfile, Docker ignore rules, runtime dependency
pins, `compose.ai-local.yml`, and a dedicated API live test/config/script entry.
Service instructions document setup, scope, security limits, and cleanup.

The Compose project is intentionally AI-only with NestJS running on the host.
Its port is bound to loopback; the image is non-root and Compose applies a
read-only filesystem, temporary `/tmp`, capability restrictions, and resource
limits. Runtime secrets are excluded from the image build context.

Live verification uses actual NestJS/Python HTTP with fixture database reads and
a stubbed model. It does not claim real PostgreSQL coverage, actual LLM analysis,
full-stack Docker deployment, or production readiness. Task 5 owns the complete
Compose/Azure stack. No production database or cloud infrastructure is involved.

Validation results:

- `docker compose --env-file ai-service/.env.local -f compose.ai-local.yml up
  --build --wait`: image built and container became healthy.
- Runtime check: Python 3.12.16 and UID 10001; `pip check` found no broken dependencies.
- Container inspection: read-only root filesystem, 256 MiB memory limit, published
  only on `127.0.0.1:18001`.
- Dedicated `test:ai:live` config under Node 24.20.0: 5 passed, with actual Python
  container HTTP and an ephemeral JWT-protected NestJS HTTP server. Verified
  success, invalid JWT, tenant denial, missing/wrong service keys, and real
  TypeScript graph fallback using a stubbed model.
- Existing targeted API tests: 60 passed across 6 files; lint and Node 24 build passed.
- Host Python unit/HTTP tests: 45 passed on Python 3.14.7. The existing Starlette
  test-client deprecation warning remains. Python 3.12 was exercised through the
  live container checks; the full Python unit suite was not run in that image.
- Full API suite was not rerun; unrelated legacy scaffold failures remain outside
  this phase. These results do not claim all repository tests are green.
- Verification container/network stopped using Compose `down` without volume
  deletion. The locally generated credential remains in ignored `.env.local`,
  outside Git and the Docker build context. Docker Desktop was started locally;
  the built image/cache remains available for reuse.

Task 1 is complete for the scoped deterministic service. Real Python LLM analysis
is Task 4, and cloud deployment remains Task 5. Next in execution order: Task 2,
Advanced PostgreSQL analytics. No commit or push was made during this phase.

## Task 2 verification

Verified November 13, 2026. Added a NestJS Analytics module and four read-only
endpoints for top failing workflows, workflow outcome rates, latest windowed
runs, and integration error frequency. All SQL is parameterized and scoped to
the JWT organization. Validated UTC windows are half-open, at most 366 days, and
response lists are limited to 200 rows. Rates exclude active/cancelled runs from
the SUCCESS + FAILED denominator and are null when no such outcomes exist.

The queries use CTEs, joins, lateral aggregates, ROW_NUMBER, filtered aggregates,
and numeric rounding. An additive migration adds tenant/project lookup indexes
and `(workflowId, createdAt DESC, id DESC)` on WorkflowRun. Historical migrations
are unchanged. The existing IntegrationEvent indexes are reused.

Files changed include `api/src/analytics/`, schema/new migration, AppModule,
unit/safety/PostgreSQL HTTP tests, guarded local runner/config/package commands,
isolated PostgreSQL Compose, [analytics documentation](analytics.md), root README,
and [the EXPLAIN measurement artifact](analytics-explain-results.json).

Validation:

- 15 real PostgreSQL/NestJS HTTP tests passed on PostgreSQL 16.16. They verify
  rate denominators, zero-run/null results, inclusive/exclusive boundaries,
  deterministic latest-run ties, failed-event grouping, safe tenant parameters,
  cross-tenant isolation, JWT rejection, query validation, and result limits.
- EXPLAIN comparison passed using 100,000 newly seeded runs and 100,000 newly
  seeded events per run. The recorded database contains 200,030 runs and 200,026
  events after two benchmark iterations and fixture tests; no data was removed.
- Final workflow-query medians changed from 36.5–39.8 ms without the new indexes
  to 1.0–1.2 ms with them. The existing event index already served the error query;
  no improvement is claimed there. Cached selective-tenant fixture results are
  not production performance guarantees.
- Targeted unit/regression and database-safety tests: 81 passed across 8 files.
- Prisma schema validation, API lint, and Node 24 build passed.
- All 14 migrations were applied only to the fresh isolated `ewap_analytics_test`
  database. Production/application migrations were not run. The runner rejects
  non-loopback hosts, other database/user names, and connection-option overrides.
- Baseline comparison temporarily removes only the three new indexes inside a
  deliberately rolled-back test transaction, then measures them restored. No
  tables/rows are reset, truncated, or deleted. Named-volume fixture data remains.
- Full API suite was not rerun; legacy scaffold failures remain outside this task.

The isolated database container/network is stopped after verification with its
named volume preserved. No cloud deployment or paid infrastructure was created.
This task intentionally leaves the frontend unchanged. Next: Task 3, Redis-backed
login/AI rate limiting, tenant-aware quotas, 429/Retry-After, and failure/concurrency tests.

## H1 membership authorization verification

Implemented November 13, 2026, following approval to prioritize the architecture
findings. Public registration now atomically creates a new organization and its
first ADMIN. Existing-tenant membership creation and directory access require a
current same-tenant ADMIN; new managed accounts are always MEMBER. Members can
read their own profile and organization. Public organization/user enumeration and
the orphan-organization creation route have been removed.

JWT identity claims are validated before tenant lookups. Privileged user operations
revalidate the current role in PostgreSQL, including inside a serializable write
transaction. Public demo access cannot issue ADMIN credentials. New passwords
are bounded by bcrypt's UTF-8 byte limit. Existing users, organizations, and
password hashes are unchanged; there are no schema/migration changes.

Changed files cover Auth/User/Organization controllers, services, DTOs/module
wiring, JWT guard, public-user projection, password helper, unit tests, and a
real PostgreSQL HTTP/concurrency test plus guarded runner command/config. The
[API contract and rollout notes](membership-authorization.md) describe the removed
legacy bootstrap flow and current permissions.

Validation: 109 targeted unit/regression tests passed across 16 files, 19 real
PostgreSQL membership HTTP tests passed (including concurrent duplicate signup),
and the existing 15 analytics PostgreSQL/HTTP tests passed with the stricter JWT
guard. API lint and the Node 24 build passed. No production deployment or schema
migration was performed. The full API suite was not rerun; remaining unrelated
legacy scaffold failures are not claimed resolved. The touched Auth/User/Organization
and JWT scaffolds were replaced with meaningful tests.

Only synthetic fixtures are added to the existing isolated test database; no application data is
modified or reset. Its test container/network was stopped with the named volume
preserved. Email invitations, verification, session revocation, and
password-reset flows remain separate work. Public registration rate protection
joins the planned Task 3 scope. Next implementation item: H2, authenticated worker
status callbacks and tenant-scoped WebSocket delivery.

## H2 workflow status boundary verification

Implemented November 13, 2026. Worker notifications require a separate server key;
the callback derives tenant and status from PostgreSQL, invalidates exact cache
keys before emitting, and rechecks persisted state. Socket.IO validates JWT and
current membership, assigns the tenant room server-side, and disconnects expired
sessions. The frontend supplies fresh access credentials on connection/reconnect.

The worker validates callback configuration at startup and uses an authenticated,
bounded, no-redirect HTTP client. Callback delivery failure no longer overwrites a
successful execution or throws into initial RUNNING notification handling. This
addresses the notification-error coupling observed in H4, but durable delivery,
outbox, leases/attempt recovery, and broker confirms remain pending H4/H5 work.

Changed files: API worker guard/status controller/service/module and gateway,
worker status client/execution wiring, frontend update hook, unit/live tests,
guarded test command/config, and [status protocol documentation](workflow-status-security.md).
RAG is now an explicit set of pending Task 4 phases; no RAG implementation was
started in this hardening item.

Validation:

- 126 targeted API unit/regression tests passed across 19 files, plus the existing
  4 integration-diagnostics tests (130 tests across 20 files in total).
- 18 targeted worker tests passed, including callback timeout/error handling and
  preserving SUCCESS when notification delivery fails.
- 12 live PostgreSQL/HTTP/Socket.IO tests passed: credentials, current membership,
  token expiry, tenant isolation, room spoofing, stale states, input validation,
  and cache-invalidation failure. Redis operations were stubbed; sockets and
  database lookups were real. No RabbitMQ execution or LLM calls were made.
- API and worker Node 24 builds passed. API/worker lint passed; worker lint retains
  two pre-existing unused-variable warnings in unrelated files. Frontend hook lint passed.
- Frontend production build and TypeScript checks passed using `yarn build --webpack`.
  Default Turbopack build failed on a local compiler subprocess port restriction,
  including a retry with sandbox escalation. No compiler/config change was made.
- Full API/worker suites and global frontend lint were not rerun; unrelated legacy
  scaffold failures are not claimed resolved. No schema or migration changed.

The isolated test database contains only additional synthetic fixtures. Its
container/network is stopped afterward without deleting the named volume. No
application database, production deployment, or paid infrastructure was modified.
Single-process socket delivery and cache fill/recovery races remain documented
limits. Next priority: H3, environment-only API startup/configuration validation.

## H3 implementation and verification

Implemented November 14, 2026. API startup now loads a local `.env` optionally,
ignores only ENOENT, preserves injected values, and imports application modules
after loading. Nest validates the resulting environment once. Production uses
required DB_HOST/DB_NAME/DB_USER/DB_PASSWORD and optional defaulted DB_PORT;
development requires DATABASE_URL. JWT_SECRET and FRONTEND_URL are required;
ports and enabled messaging dependencies are validated before service creation.

[API configuration](api-configuration.md) documents the request-independent
startup flow, environment contract, Node versions, and repeatable checks.
The production TLS policy remains unchanged and is tracked by H9. No schema,
migration, application database, deployment, or real model call is involved.

Validation: 21 targeted tests across configuration, Prisma, and Redis passed;
Node 24 API build and lint passed. The actual Node 22 Alpine Docker image built
and became healthy in production mode against an isolated TLS-enabled PostgreSQL
fixture using only injected DB fields, with no `.env` or DATABASE_URL. The HTTP
health assertion passed. Containers/network were stopped and removed; the named
synthetic database volume was retained. Existing package engine/peer warnings
appeared during Docker dependency installation but did not prevent build/startup.
Next priority: H4, atomic run dispatch and recoverable execution claims.
The full API suite was not rerun; existing scaffold failures are not claimed fixed.

## H4–H9 implementation and verification

Implemented November 14, 2026. [Architecture hardening](architecture-hardening.md)
documents the implemented flows, trust boundaries, trade-offs, rollout contract,
commands, and remaining operational limits. All six branch hardening items are
complete locally; the broader feature Tasks 3–8 remain separate pending work.

- H4: atomic run/outbox creation, scoped request idempotency, confirmed dispatch
  relay, recoverable fenced execution leases/heartbeat, and independent durable
  status delivery. Initial dispatch state is visible in run details.
- H5: confirm/mandatory retry and DLQ publication before ACK, bounded pending
  publication/prefetch, socket-drain handling, reconnect and topology recreation.
- H6: current user/tenant/run authorization before conversation writes, history,
  or provider calls; same-owner cross-run conversation reuse is rejected.
- H7: persisted STREAMING/COMPLETED/FAILED/CANCELLED states, SSE terminal events,
  frontend completion validation, disconnect propagation through the proxy,
  provider input/output/concurrency/deadline bounds, and zero SDK retries.
- H8: authoritative PostgreSQL workflow reads, bounded SCAN invalidation, and
  diagnostic keys tied to the exact evidence/question/prompt/model versions.
- H9: canonical API schema/TLS helper with checked worker generation, verified
  database TLS, schema/dependency readiness, and tenant-isolated PostgreSQL status
  fan-out across replicas with subscriber reconnect/resynchronization.

Validation on Node 24.20.0:

- Full standard API Vitest suite: 177 passed across 36 files. Full standard worker
  suite: 30 passed across 6 files. Previously broken scaffold tests now exercise
  relevant tenant delegation/authorization and readiness with explicit fixtures.
  This does not claim every optional e2e/live configuration was run.
- Hardening PostgreSQL/live HTTP: 14 passed, including concurrent idempotency,
  atomic rollback, disabled dispatch, broker-outage outbox retention, duplicate
  claims, expired-lease recovery/fencing, independent status delivery, chat
  isolation, stream completion/failure, client disconnect, and no writes on denial.
- Real PostgreSQL/HTTP/Socket.IO: 14 passed across two independent NestJS API
  instances, including tenant isolation, cross-replica delivery, readiness during
  subscriber loss, and socket resynchronization after subscriber reconnect.
- Real isolated RabbitMQ: 3 passed for persistent retry headers, mandatory
  unroutable rejection, and reconnect/topology recreation/DLQ confirmation.
  Unit tests separately exercise pending confirmations, publication failures,
  retry/DLQ NACK behavior, and bounded pending work.
- Analytics and membership PostgreSQL/HTTP regressions: 15 and 19 passed, respectively.
- Real PostgreSQL TLS: 3 passed (trusted CA accepted; untrusted CA and hostname
  mismatch rejected). The compiled production API became ready with injected
  DB_* and its CA, no DATABASE_URL or `.env`, bound to loopback in a fresh directory.
- Frontend fragmented-SSE/Unicode/terminal-state tests: 2 passed. Frontend
  production webpack build and TypeScript checks passed. Targeted frontend lint
  passed with the existing TanStack Table React Compiler compatibility warning.
- API/worker builds and lint passed; canonical schema/helper drift check passed.
- The two new additive migrations were applied only to isolated fixtures. No
  historical migration changed; no application/production data was deleted.

The first database/socket/broker checks ran against Docker PostgreSQL 16.16 and
RabbitMQ. A later API image rebuild failed when Docker's VM storage became
read-only, with the host reporting low available disk space. No images, user
containers, or database volumes were pruned. Only the frontend compiler cache
created during this task was removed. Remaining database/HTTP/TLS checks used a
fresh loopback PostgreSQL 17.11/pgvector host fixture on port 15433. Production
startup was verified on the host, not in a newly rebuilt Node 22 image. Docker
image re-verification remains an environment follow-up, not a passing result.

All test credentials/evidence are synthetic. No real model requests, paid
resources, cloud deployment, or application migrations occurred. The isolated host PostgreSQL fixture was stopped, with data retained at
`/private/tmp/ewap-hardening-pg-2xnk4ryk`. Docker fixture cleanup was attempted
without volume deletion but could not complete because Docker Desktop could not
start; its fixture containers/volumes remain for later cleanup. The real executor contract,
provider usage/cost attribution, durable notification replay, and cross-tenant
rate/spend controls are not implied complete by these hardening changes.

Next product task: Task 3, Redis rate limiting. Deployment requires the additive
migrations, trusted database CA configuration, and coordinated API/worker/frontend
release; existing pending runs are not retroactively dispatched.

## Engineering acceptance criteria

Apply these criteria within the existing task order. Planned evaluations and
experiments remain pending until implemented and verified.

- For each implemented phase, document the request flow, trust boundaries,
  architectural trade-offs, reproducible checks, and remaining limitations.
- Task 3: connect rate/concurrency controls to resource exhaustion and provider
  cost protection. A request quota alone is not a spending cap or concurrency limit.
- Task 4: separate observed facts, hypotheses, and insufficient evidence. Validate
  structured outputs and allowed evidence references; citation membership alone
  does not prove that a claim is supported. Version prompts/model configurations.
- Evaluation: plan a 30-case development baseline (8 answerable, 5 absent
  answers, 5 paraphrase/exact-ID, 4 stale/conflicting, 4 cross-tenant, 4 injection/tool
  misuse), with a separate held-out set and a human-reviewed scoring rubric. These
  cases are proposed, not implemented, and are not proof of production reliability.
- If retrieval is added or extended, first inspect its actual implementation.
  Preserve source/version/access provenance and document lifecycle; compare exact,
  vector, and hybrid retrieval only where useful. Keep live run state in authorized
  database/API reads. Retrieval quality and grounded-answer quality are separate
  measurements. Scope retrieval experiments separately before implementation.
- Streaming/provider work: distinguish provisional output from validated final
  answers; design completed/failed/cancelled persistence and cancellation propagation.
  Do not claim provider work or billing stopped solely because a client disconnected.
- Operations: measure stage latency, p50/p95, tokens, retries, failures/cancellations,
  and cost per successful request with explicit denominators. Record only measured
  values; retain reproducible synthetic failure traces and known limitations.
- Tools/MCP/agents: prefer narrow read-only tools and a bounded code-defined flow.
  Model-proposed actions still need server authorization. MCP, multi-agent work,
  fine-tuning, and additional frameworks require a demonstrated need and measured
  benefit before adoption.

The current Python service is deterministic; its unit tests are not LLM quality
evaluations. PostgreSQL EXPLAIN measurements are database experiments, not AI
quality or end-to-end production latency measurements. The hardening queue now
determines the immediate next implementation item.

## Working rules

The [architecture review](architecture-review.md) records pending access-control,
workflow delivery/state, container startup, chat, streaming, and cache findings.
Completed feature tasks do not imply these broader architecture gaps are fixed.
The approved priority is to address membership and status-channel trust boundaries
before expanding functionality. The review itself made no application fixes;
hardening implementation and verification are tracked separately in the queue.

Implement one phase at a time. Preserve tenant isolation and existing changes.
Never delete database data or rewrite historical Prisma migrations. Explain
trade-offs and record actual test results. Commit, push, deploy, and paid cloud
actions require explicit user approval.


## Task 3 verification

Verified November 17, 2026. Redis Lua counters implement shared fixed windows
for registration/login/demo, account login, and tenant/user AI quotas. All AI
model entry points, including integration diagnosis and streaming, are guarded
before controller work. JWT authorization precedes AI quota identity selection.
Redis outages fail closed with 503; explicit local opt-out is documented in
[rate limiting](rate-limiting.md). No production deployment was performed.

- API build and lint passed.
- Targeted Redis, rate-limit, auth-controller, and AI-controller tests: 15 passed
  across six files, including real HTTP/JWT enforcement and real Redis 7.
- 100 concurrent requests across two RedisService instances admitted exactly 10
  requests for a quota of 10; expiry, independent keys, and disconnected-store
  failure passed. HTTP tests confirmed rejection before registration/provider work.
- Existing unrelated database/Python fixtures explicitly disable quotas to keep
  their original scope; those database/live-Python suites were not rerun here.
- The isolated Redis container was stopped after verification. No real model
  requests, production database changes, or cloud resources were involved.

Next pending feature: Task 4, phase 1 Python model/LangGraph orchestration.


## Task 4 phase 1 verification

Verified November 17, 2026. Python now offers an opt-in, stateless LangGraph
analyze/validate pipeline calling OpenAI Chat Completions with strict JSON schema.
Deterministic mode remains the default. NestJS validates model-mode reports and
labels them `python-llm`; authorized evidence lookup remains its responsibility.

The model produces unverified hypotheses with exact log quotes. Python and
NestJS check citation membership; this does not establish causal support or
complete the grounded-answer evaluation phase. Status and root-cause assessment
remain rule controlled. The service has no retrieval, database access, tools,
checkpoint persistence, or graph tracing.

Bounds: latest 20 supplied logs, five findings, 1,600 completion tokens per attempt,
64 KiB provider envelope, four per-process active graphs, one total deadline
including queue time, at most two attempts for selected transient HTTP responses.
Disconnect/deadline cancellation closes HTTP work. Usage reports the successful
call only. The existing TypeScript fallback can add latency and cost; see
[service configuration](../ai-service/README.md#task-4-phase-1-opt-in-model-diagnostics).

Validation:

- Host Python 3.14: 70 tests passed, including real graph execution with HTTPX
  mock transport, HTTP authentication/sanitized errors, ASGI disconnect,
  deadline/retry/concurrency bounds, citation rejection, and tenant isolation.
- Targeted API tests: 48 passed across three files; Node 24 build and lint passed.
- Python 3.12 Docker suite: all 70 tests passed against the pinned image runtime
  and final mounted source. Updated image built and became healthy.
- Python source distribution and wheel built successfully; pip check passed.
- Existing live NestJS-to-Python HTTP/JWT/fallback checks: five passed against
  the updated deterministic-mode container; container/network stopped afterward.
- No paid provider requests, production deployment, database changes, or cloud
  resources. Model-answer quality, semantic support, prompt-injection resistance,
  and billing accuracy remain unverified. LangSmith emits a Python 3.14 deprecation
  warning in tests; no test failures result.

Next: Task 4 phase 2, tenant-owned runbook ingestion and version/access metadata.
Task 4 as a whole remains incomplete until its remaining phases are verified.


## Task 4 phase 2 verification

Verified November 17, 2026. Added the JWT-protected `/runbooks` API with current
membership checks, admin-only writes/deletion, tenant-owned source keys,
immutable revisions, content/chunk hashes, and transactional chunk replacement.
Optimistic versions plus serializable retries handle concurrent writes. Content
removal retains a content-free version tombstone to protect recreated keys from
stale writes/deletes. See [runbook ingestion](runbook-ingestion.md) for contracts
and limits. This completes ingestion/chunk persistence, not vector indexing or RAG.

An additive canonical migration preserves/backfills legacy content and revisions
and enforces composite document/tenant ownership for chunks/revisions. Worker
schema was regenerated. Real module tests also found and fixed the rate-limit
module's missing Redis dependency export; existing auth module tests now boot.

Validation:

- Nine real PostgreSQL/HTTP runbook tests passed, covering tenant separation,
  roles/current membership, concurrent idempotency, stale versions, rollback,
  deletion/recreation, pagination, composite ownership, and legacy migration.
- Two deterministic Unicode chunking/hash tests passed; migrated test database
  matched the canonical schema with no drift.
- Nineteen membership HTTP/PostgreSQL regression tests passed after the module fix.
- Final targeted runbook/rate-limit/Redis/controller run: 16 passed; the optional
  real-Redis test skipped because no Redis test URL was supplied in this phase.
- Node 24 API build, lint, and canonical/worker schema consistency check passed.
- Verification database was stopped afterward without deleting its volume.
- Migration applied only to the guarded local test database. No production
  database changes, deployment, external URL fetches, model calls, or embeddings.

Next: Task 4 phase 3, authorized PostgreSQL/pgvector retrieval and measured
keyword/vector/hybrid candidate comparisons. Task 4 remains incomplete overall.


## Task 4 phase 3 verification

Verified November 17, 2026. Added authenticated `/runbooks/search` and admin-only
`/runbooks/:sourceKey/index`. Keyword search is the default; vector/hybrid search
and indexing require an explicit embedding credential. Current membership,
tenant, access scope, source/version, and vector model/hash checks constrain
retrieval. Returned passages preserve provenance/version/hashes for phase 4.
Vector installation uses a document CAS and atomic chunk updates; replacement,
deletion, stale-generation and partial-write cases were exercised. Shared AI
rate limits also guard these two routes.

The migration adds nullable embedding provenance and a PostgreSQL GIN full-text
index. Exact pgvector cosine search is the initial baseline. Five synthetic
labeled development cases produced keyword Recall@3/MRR@3 0.6/0.6 and vector/hybrid
1.0/1.0 using manually assigned vectors. This verifies ranking behavior, not real
embedding quality or production performance. No reranker or default change was
justified. Details and reproducible comparison artifact are in
[retrieval](runbook-retrieval.md).

Concurrent database suites exposed Prisma's raw DriverAdapterError serialization
conflict form. Ingestion now handles that form within its existing three-attempt
retry bound with short backoff; a regression test covers recovery/exhaustion.

Validation and limits:

- Sixteen real PostgreSQL/pgvector/HTTP tests passed, covering tenant isolation, authorization,
  metadata, ranking, stale vectors, replacement/deletion, whitespace chunks, and
  transactional vector rollback, alongside prior ingestion regressions.
- Eighteen unit tests passed, covering fixed embedding endpoint/model/dimensions, response
  indexes, malformed/oversized payloads, missing credentials, errors, deadlines,
  and cancellation. The canonical worker schema remains synchronized.
- Migration applied only to the guarded local test database; schema diff reported
  no drift. API Node 24 build, lint, and worker schema sync checks passed. The
  verification database was stopped afterward without deleting its volume.
- No paid provider calls, production deployment, or production database changes.
  Python prompts do not consume retrieved passages yet. Real provider quality,
  semantic support, held-out evaluation, cost attribution, and larger-corpus
  latency/recall tuning remain pending.

Next: Task 4 phase 4, combine authorized runbook passages with live workflow
evidence and validate source citations/claim support. Task 4 remains incomplete.


## Task 4 phases 4–5 implementation and acceptance

Verified November 17, 2026. The opt-in `retrievalMode` diagnostic path authorizes
the workflow before retrieval/model work, projects up to five tenant-owned
versioned passages, and invokes Python over the authenticated service boundary.
The model selects extractive observations; Python and NestJS validate exact log
quotes and source membership/version/hash. Accepted claims equal their log quote;
references do not establish causality or verified fixes. Empty/missing evidence
abstains without provider work. Grounded failures never downgrade to ungrounded
TypeScript answers. Original diagnostics remain compatible when retrievalMode is
omitted. Browser cancellation reaches provider work and source snapshots remain
explicitly versioned. See [grounding](grounded-diagnostics.md).

Evaluation infrastructure is implemented: six development and six frozen held-out
grounded cases, three additional held-out synthetic retrieval cases, offline and
opt-in real-provider runners, sanitized metrics, latency percentiles, successful
usage, and optional supplied-price cost estimates. The offline contract suite
passes all 12 grounded cases. It is not a substitute for model-quality evaluation.

A bounded live smoke attempt using the existing configured credential and repo
model was rejected with **HTTP 429**. No production evidence was sent; only a
synthetic development case was used. The sanitized result is checked in. Further
provider attempts were stopped. Failed-call billing is unknown; successful-call
usage totals do not establish zero spend. Phase 5 acceptance and Task 4 overall
remain open until the provider accepts requests and development/held-out live
quality, latency, cost and real-corpus relevance gates are evaluated.

Validation:

- Host Python 3.14: 76 tests passed, including grounded schema/hash/support and
  frozen-split offline evaluation tests.
- Targeted API diagnostics/controller/module tests: 54 passed, including forged quotes,
  source versions/hashes, authorization ordering, and refusal to downgrade.
- Real PostgreSQL/HTTP ingestion/retrieval tests: 16 passed, with development and
  held-out synthetic comparisons. Four additional PostgreSQL → NestJS HTTP →
  Python HTTP/LangGraph tests passed with an explicitly mocked model transport.
- Python 3.12 Docker suite: all 76 tests passed. Source distribution and wheel
  built; pip check passed. Node 24 build, lint, and schema consistency passed.
- The verification database was stopped afterward without deleting its volume.
- No new schema migration, cloud deployment, or production data mutation in this
  phase. Existing deprecation warnings remain nonfatal.

Next required acceptance work: resolve the provider's 429 response and run the
frozen live evaluations. Task 5 deployment is not started by this work.

A November 20, 2026 recheck sent one bounded request for the synthetic
`dev-observed` case and again received HTTP 429. The full development and
held-out live suites remain pending. The Python endpoint now emits structured
diagnostic outcome logs with elapsed time, sanitized failure reason, grounding
status and successful-call token usage when present. Cloud collection and alerts
remain pending.


## Task 5 local Compose phase

Verified November 19, 2026. Added the isolated `compose.local.yml` stack with
frontend, API, PostgreSQL/pgvector, RabbitMQ, Redis, worker, deterministic Python,
and loopback HTTP/HTTPS gateway. Node images use Node 24; application runtimes
run as non-root. The API owns the migration job, and the worker build checks the
canonical schema. A generated local CA preserves the existing database and
service-client TLS verification policies. PostgreSQL network access is TLS-only.
No production TLS exceptions or public cloud resources were introduced.

The helper initializes ignored local secrets without rotating existing values,
serializes builds to bound peak disk/memory, creates an optional local admin
through normal registration, and supports safe stop/down, logical backup, and
restore verification into a separate temporary database. Source, environment,
and backup exclusions keep local data out of Git/build contexts. Details and
commands are in [the local stack guide](local-stack.md).

Validation:

- All five application/build images built: API, migration tooling, worker,
  frontend standalone output, and Python. Compose dependencies/health checks passed.
- Live full-stack smoke passed: frontend HTTP and verified HTTPS gateway,
  verified DB TLS and rejection of plaintext TCP, JWT registration/login,
  idempotent run creation, RabbitMQ/worker completion, authenticated status socket,
  deterministic Python over internal HTTPS, keyword runbooks, grounded abstention,
  and cross-tenant run denial. No paid model calls were made.
- API, worker, and web containers report UID 1000. Python retains its existing
  non-root image user. Local init preserved secrets and mode 0600 on repeat.
- A protected custom-format dump restored successfully into `ewap_restore_check`;
  the restored database contained the completed run and all 18 migrations.
  The temporary verification database was removed, leaving application data intact.
- Syntax, formatting/diff, and canonical schema checks passed. Runtime persistence
  was checked across a complete stop/start with retained volumes and certificates.
- Initial verification hit host disk exhaustion. Only rebuildable caches and
  generated web output were removed; Docker was recovered and the final images
  were rebuilt. Database volumes and project source were preserved.

This completes only Task 5's local phase. Azure/public HTTPS, CI/CD deployment,
managed secret delivery/rotation, off-site/PITR backups, resource sizing, and
production operations remain pending. Task 4 real-provider acceptance is still
separately pending its documented HTTP 429 blocker.

## Task 7 monorepo tooling assessment

The API and worker declare 28 shared dependencies, with matching ranges for 27.
The web app shares three declared dependencies with the API and two with the
worker. The API already owns the Prisma schema, and the worker build checks its
generated copy. A shared TypeScript contract package would be most useful for
the worker status callback and WebSocket event payloads. NestJS should continue
validating data at the HTTP boundary, and Python should retain its own package
and runtime validation.

Keep the current Yarn installs and per-service Docker builds for the Azure
rollout. A pnpm workspace could consolidate dependency resolution and link a
future contract package. Turborepo could coordinate builds and prune Docker
contexts, but a prototype would need to preserve Prisma generation, the web
build's `NEXT_PUBLIC_WEBSOCKET_URL` input, and independent image builds.
Measure clean and warm CI builds before deciding to migrate.
[pnpm workspaces](https://pnpm.io/workspaces/) · [Turborepo Docker guide](https://turborepo.dev/docs/guides/tools/docker)

## December 25 release verification

The Lightsail demo recovered from memory exhaustion. Host monitoring runs
every five minutes. The [release instructions](ci-cd.md) cover the separate
GitHub checks, restart policies and disposable restore drill. Recurring
descriptor growth remains a risk. The drill passed on PostgreSQL 16 and 17
with synthetic data. Off-site and point-in-time production backups remain
outside the current demo scope.

The local Compose smoke passed all 12 checks using cached images. The
offline Python grounding suite passed all 12 fixtures. See the
[benchmark record](agent-benchmark.md) for the separate Gemini live results.
Real-provider acceptance remains open.

## December 27 release safeguards

Release publication now rejects images whose registry-attached SPDX SBOM or
SLSA provenance cannot be read and structurally validated. Lightsail rollout
also fails closed before migration unless it can create a private, checksummed
PostgreSQL archive with a readable restore catalog. Unit tests cover independent
attestation failures, backup validation failure cleanup, file permissions,
checksums, and three-archive retention. Actual registry verification and the
first host backup remain pending an approved merge and rollout. Same-host
retention does not complete the off-site/PITR roadmap item.

## December 28 bounded live evaluation and secret preflight

Paid-provider evaluation now requires an explicit positive `--max-cases` value
after split selection. The output records the number of available cases and the
selected limit, so a smoke run cannot be mistaken for full split coverage. This
does not resolve provider availability or constitute a live acceptance result.

Lightsail deployment now validates the runtime environment before reading the
registry token or invoking Docker. It rejects symlinks, group/other access,
missing or duplicate required keys, short secrets, and unsafe public origins
without logging secret values. Unit tests cover successful and independent
failure paths. The first host preflight remains pending an approved rollout.

Scheduled Lightsail health now reuses the authenticated public release verifier,
so readiness alone cannot mask a broken demo login or empty demo dataset. The
backup helper re-reads its checksum sidecar before migration and rejects a
tampered archive. Both safeguards are locally tested; the scheduled host job
remains unexecuted here because production access is intentionally out of scope.

The live-evaluation bound is now enforced inside `evaluate()` as well as the
command-line parser, preventing programmatic callers from accidentally starting
an unbounded paid run. The scheduled health workflow has explicit read-only
checkout permission and a concurrency group to avoid overlapping probes.

Lightsail release composition now requires the manifest to record both verified
SBOM and SLSA provenance types before accepting digest-pinned images. Regression
tests reject missing or unexpected attestation sets, preventing stale manifests
from bypassing the publication verification gate.

The Lightsail backup helper now fails before `pg_dump` when the backup
filesystem has less than 256 MiB available. This protects the migration gate
from the previously observed host disk-exhaustion failure; the threshold is
unit-tested without reading a real host filesystem.

Live evaluation also supports an optional token-price `--max-estimated-usd`
guard. It records `budgetExceeded` and stops before the next case after the
running estimate crosses the configured amount. This is an estimate, not a
provider billing guarantee.
