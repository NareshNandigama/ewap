# EWAP — Engineering Workflow Automation Platform

EWAP is a full-stack platform for creating, executing, and monitoring
engineering workflows.

It organizes automation around a simple hierarchy:

Organization → Project → Workflow → Workflow Run

Projects group related engineering workflows, while each workflow can have
multiple execution runs with independent status and history.

EWAP also includes an AI assistant that can use workflow-run data to help
analyze execution status and failures.

## Features

- Organization-based project management
- Workflow creation and management
- Workflow execution history
- Workflow run status tracking
- Shared Redis rate limits for authentication and tenant/user AI requests
- JWT authentication
- Role-based authorization with ADMIN and MEMBER roles
- Guest access for the public demo
- Real-time workflow status architecture using WebSockets
- Authenticated worker status callbacks and tenant-scoped WebSocket subscriptions
- Transactional workflow dispatch outbox, recoverable worker leases, and confirmed RabbitMQ retry/DLQ handoff
- Optional Redis diagnostic caching keyed by evidence and model/prompt versions
- SSE AI responses with persisted completion, failure, and cancellation states
- Tenant-owned runbook ingestion with revision history and atomic chunk replacement
- Workflow-run-aware AI diagnostics
- AI conversation persistence
- Dockerized backend
- Cloud deployment using AWS and Vercel

## Architecture

EWAP is split into a Next.js frontend, NestJS backend, PostgreSQL database,
messaging layer, real-time communication layer, and AI integration.

                        ┌─────────────────────┐
                        │      Next.js        │
                        │   React Frontend    │
                        └─────────┬───────────┘
                                  │
                              REST / HTTP
                                  │
                        ┌─────────▼───────────┐
                        │      NestJS         │
                        │        API          │
                        └─────────┬───────────┘
                                  │
                 ┌────────────────┼────────────────┐
                 │                │                │
                 ▼                ▼                ▼
          ┌────────────┐   ┌────────────┐   ┌────────────┐
          │ PostgreSQL │   │  RabbitMQ  │   │ AI Service │
          │   Prisma   │   │ Messaging  │   │ LLM        │
          └────────────┘   └──────┬─────┘   └────────────┘
                                  │
                                  ▼
                           ┌─────────────┐
                           │  Workflow   │
                           │   Worker    │
                           └──────┬──────┘
                                  │
                                  ▼
                           WebSocket Events
                                  │
                                  ▼
                            React Frontend


## Core Domain Model

Organization
    │
    ├── Users
    │
    └── Projects
          │
          └── Workflows
                │
                └── Workflow Runs


### Project

A project represents an engineering system or automation domain.

Example:

Release Automation Platform


### Workflow

A workflow represents a repeatable engineering operation.

Examples:

- Build & Test Pipeline
- Security & Dependency Scan
- Database Migration Pipeline
- Production Deployment Pipeline
- Post-Deployment Health Check
- Rollback Deployment


### Workflow Run

Every workflow execution creates a separate Workflow Run.

A run can move through statuses such as:

PENDING → RUNNING → SUCCESS

or

PENDING → RUNNING → FAILED

This allows EWAP to maintain execution history independently from the
workflow definition.


## Workflow Execution

EWAP is designed around asynchronous workflow execution.

Client
  │
  │ POST /workflows/:id/runs
  ▼
NestJS API
  │
  ├── Create WorkflowRun (PENDING)
  │
  ▼
RabbitMQ
  │
  ▼
Workflow Worker
  │
  ├── RUNNING
  │
  ├── Execute workflow
  │
  └── SUCCESS / FAILED
  │
  ▼
WebSocket Event
  │
  ▼
Frontend receives status update


The public production demo currently runs with messaging disabled, so newly
created workflow runs are persisted as PENDING rather than dispatched to a
background worker.

Worker callback credentials and socket authentication are documented in
[workflow status security](docs/workflow-status-security.md). Durable dispatch,
execution recovery, streaming, database TLS/readiness, and cross-replica status
fan-out are documented in [architecture hardening](docs/architecture-hardening.md).


## AI Assistant

EWAP includes an AI assistant for workflow diagnostics.

The assistant can receive workflow-run context from the backend before
generating a response.

User Question
      │
      ▼
AI API
      │
      ├── Load WorkflowRun
      │
      ├── Build grounded context
      │
      ▼
LLM Provider
      │
      ▼
Streaming Response
      │
      ▼
Frontend


AI conversations and messages are persisted so conversations can be
continued across requests.

EWAP uses an LLM provider abstraction so application logic is not directly
coupled to a single AI provider.

> EWAP v1 uses application-data grounding. It does not currently use a
> vector database or RAG pipeline.


## Authentication & Authorization

EWAP uses JWT-based authentication.

After login, the backend generates an access token containing the user's
identity, organization, and role.

Protected API requests include the token using:

Authorization: Bearer <token>

Two roles are currently supported:

- ADMIN
- MEMBER

Authorization is enforced by the backend.

New organizations and their first administrator are created atomically through
`POST /auth/register`. Adding users to an existing organization requires its
administrator; organization and user reads are authenticated and scoped.
See [membership authorization](docs/membership-authorization.md) for the API
contract and the replacement for the previous public bootstrap flow.

The public demo also provides Guest access using a dedicated MEMBER account
and a normal JWT.


## Tech Stack

### Cache

- Redis 7 for optional response caching and short-lived workflow metadata
- Diagnostic caching is tenant-scoped and optional; workflow reads use PostgreSQL directly

### Frontend

- Next.js
- React
- TypeScript
- Tailwind CSS
- Socket.IO Client

### Backend

- NestJS
- TypeScript
- Prisma ORM
- PostgreSQL
- RabbitMQ
- Socket.IO
- JWT
- bcrypt

### AI

- LLM provider abstraction
- Gemini provider
- OpenAI provider
- Streaming responses
- Workflow-run grounding
- Conversation persistence

### Infrastructure

- Docker
- AWS ECS / Fargate
- AWS ECR
- AWS RDS PostgreSQL
- Vercel


## Production Architecture

                    Internet
                       │
                       ▼
                 ┌───────────┐
                 │  Vercel   │
                 │  Next.js  │
                 └─────┬─────┘
                       │
                       ▼
                ┌─────────────┐
                │ AWS ECS     │
                │ NestJS API  │
                └──────┬──────┘
                       │
                       ▼
                ┌─────────────┐
                │ AWS RDS     │
                │ PostgreSQL  │
                └─────────────┘


The frontend is hosted on Vercel.

The NestJS API runs as a Docker container on AWS ECS/Fargate. Docker images
are stored in AWS ECR, and application data is stored in PostgreSQL on AWS
RDS.


## Repository Structure

ewap/
├── api/        # NestJS backend
├── web/        # Next.js frontend
├── ai-service/ # Independent Python FastAPI diagnostics service
└── README.md


## Running Locally

The Python diagnostics service has independent setup and test instructions
in [ai-service/README.md](ai-service/README.md). It provides rule-based reports
with optional authenticated NestJS integration and TypeScript fallback. Python
defaults to deterministic analysis and now supports opt-in LangGraph/OpenAI
structured hypotheses; see the service README for limits and configuration.
Tenant-scoped runbook ingestion is documented in
[runbook ingestion](docs/runbook-ingestion.md). Authorized keyword/vector/hybrid
[runbook retrieval](docs/runbook-retrieval.md) is available; combining passages
with diagnostic answers is available through the opt-in
[grounded diagnostic path](docs/grounded-diagnostics.md). Offline evaluation passes;
live model acceptance remains pending after an HTTP 429 provider response.
Implementation status and the
next phases are tracked in [the engineering roadmap](docs/engineering-roadmap.md).
[GitHub Actions CI and deployment images](docs/ci-cd.md) describes how to
verify changes and publish a release candidate for AWS or Azure.
An isolated Python Docker setup and live NestJS-to-Python verification command
are documented in the service README. The complete isolated local stack is
available through [full-stack Compose](docs/local-stack.md).

For a walkthrough, follow the [incident demo](docs/incident-demo.md) and
[interview guide](docs/agentic-ai-interview-guide.md). The
[agent benchmark](docs/agent-benchmark.md) records which comparisons ran
against live models and which used scripted responses.

### Complete local stack

```sh
node scripts/local-stack.mjs init
node scripts/local-stack.mjs up
node scripts/local-stack.mjs account
node scripts/local-stack.mjs smoke
```

Open `http://localhost:18080/login`; local login credentials are stored in the
ignored `.env.stack-local`. See [local stack](docs/local-stack.md) for ports,
TLS, persistence, backup/restore checks, and stopping the stack.

### Prerequisites

- Node.js
- Yarn
- PostgreSQL
- RabbitMQ
- Docker

Clone the repository and install the frontend and backend dependencies.

Environment-specific configuration such as database credentials, JWT
configuration, messaging configuration, frontend URL, and AI provider
credentials should be supplied through environment variables.

Quota defaults, Redis outage behavior, and local verification are documented in
[rate limiting](docs/rate-limiting.md).

API environment requirements and the isolated Docker startup check are documented
in [API configuration](docs/api-configuration.md).


## Current Scope

Tenant-scoped PostgreSQL analytics endpoints and their isolated database tests
are documented in [docs/analytics.md](docs/analytics.md), with reproducible
EXPLAIN ANALYZE measurements and an additive index migration.

EWAP currently focuses on:

- Projects
- Workflows
- Workflow Runs
- Authentication and authorization
- Asynchronous workflow architecture
- Real-time status updates
- AI-assisted workflow diagnostics
- Conversation persistence
- Production deployment

Future iterations can extend the platform with real workflow steps, rate and cost
controls, observability, RAG, AI evaluation, and more granular authorization.


## Author

Naresh Nandigama
