# Architecture

```mermaid
flowchart TD
 Web[React frontend] --> BFF[BFF]
 BFF --> Auth[Authentication service]
 BFF --> Main[Main API]
 BFF --> Agent[Agent service]
 Agent --> SDK[Internal LLM provider library]
 SDK --> OpenAI[OpenAI]
 SDK --> Gemini[Gemini]
 BFF --> DB[(PostgreSQL)]
 Auth --> DB
 Main --> DB
```

## Service boundaries

| Component        | Responsibility                                                                       | Local port |
| ---------------- | ------------------------------------------------------------------------------------ | ---------- |
| web              | Authentication UI, ephemeral chat, accessible system components                      | 4300       |
| bff-service      | Same-origin browser API, encrypted opaque sessions, forwarding                       | 3103       |
| auth-service     | Passwords, JWT issuance/verification, refresh rotation/revocation                    | 3101       |
| main-api         | User profile and ownership of the users schema                                       | 3100       |
| agent-service    | Bounded text response using one configured provider/model                            | 3113       |
| orchestrator-sdk | In-process OpenAI/Gemini adapters, retry/backoff, response parsing and usage mapping | library    |

Services use NestJS and shared TypeScript contracts. The monorepo uses Nx; production Node bundles use webpack. The frontend uses React, Vite, Tailwind, React Query and React Hook Form. UI primitives live in `components/ui`; app-facing controls live in `components/system`; features own their components, hooks, API calls, copy, utilities and types.

## Authentication

The browser receives only an HttpOnly, SameSite=Strict opaque cookie (Secure in production). BFF stores its SHA-256 hash and AES-256-GCM encrypted access/refresh tokens. It serializes refresh through a PostgreSQL row lock. Refresh tokens rotate atomically; replay revokes that user's refresh tokens. Passwords use Argon2id. JWT signatures are restricted to HS256, the OpenMind issuer and audience, and expiration. Shared JWT verification lives in `shared`; active user status is checked server-side. Authentication-service calls and agent requests require separate internal credentials. Browser identity fields never authorize a request.

BFF's nullable session endpoint clears invalid cookies and returns a signed-out state. Logout revokes the current refresh token and deletes the BFF session. Other already-issued access tokens expire within the configured lifetime. There is no browser token storage.

## Chat data lifecycle

The chat consists of an isolated conversation hook, a composer with focus restoration, a shared safe Markdown message renderer and a thinking indicator. The frontend keeps committed messages, the pending turn and request state only in memory. Mutation state has zero retention after unmount; pagehide clears chat and aborts the browser request. Requests contain alternating user/assistant context with no conversation identifier. The agent responds with text; no streaming, files, tools or external execution occurs. A single configured LLM API key selects its provider automatically; if both keys exist, backend configuration must select the provider. The configured model must match that provider.

BFF validates and authenticates each request, then sends verified user ID and transient context to the agent service. The agent has no database connection or content store. LLM adapters preserve an internal JSON response contract and return only the `answer` to the browser. Token usage is available in the provider result but no content or identity is emitted to telemetry. OpenAI requests set `store:false`; provider-side retention remains governed by each operator's provider agreement.

Input is limited to 24 messages, 8,000 characters per message and 16,000 UTF-8 bytes of serialized context, conservatively bounding token input including non-Latin scripts. Output is limited to 2,048 tokens and 8,000 characters. Provider calls allow one retry with bounded backoff and a 20-second timeout per attempt; the agent admits at most eight concurrent calls per process.

## Database and deployment

Main API owns users; auth owns credential and refresh-token tables; BFF owns browser sessions. The compact identity snapshot is the only JSONB field: it contains identity, never conversation data. Forward-only versioned TypeORM migrations run in order from `scripts/migrate.ts`; local `npm start` calls Nx CLI directly. Database-backed services synchronize their own entity schemas on startup when their local-only `*_DB_SYNC` settings are enabled. A PostgreSQL advisory lock serializes schema synchronization across services. Local startup does not run versioned migrations. Production executes migrations in its dedicated release task, before API rollout, without synchronization.

Local services bind loopback. Production runs private Fargate tasks with ECR digest-pinned images, Cloud Map, HTTPS load balancers, RDS, Secrets Manager and CloudWatch. CloudFront serves the private S3 frontend and forwards uncached API requests to BFF. Operational details and approval requirements are in the production runbook.
