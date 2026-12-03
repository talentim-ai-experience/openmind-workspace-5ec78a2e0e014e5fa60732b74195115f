# Engineering and operational evidence

The repository applies strict TypeScript, ESLint, Prettier, unit/component tests, PostgreSQL integration tests, desktop/mobile browser tests, Nx application builds, container build checks, Storybook and Terraform validation. CI also checks dependency vulnerabilities and generates a dependency inventory. None of these checks requires paid LLM calls.

The integration suite exercises registration, duplicate email handling, password login, opaque cookies, active identity validation, protected endpoints, same-origin writes, forged identity rejection, internal service authentication, context forwarding, LLM failures, refresh rotation/replay, logout, database absence of chat content and migration reruns. Browser tests verify temporary context, refresh with retained authentication, retry without duplication, untrusted output rendering and narrow layouts.

Security-sensitive changes must document the altered trust boundary, least-privilege assumptions, data purpose/retention and automated verification. The deployment operator owns real-provider smoke tests, provider processing/retention agreements, IAM review, secret rotation, incident handling, backup restoration exercises and infrastructure cost acceptance. Do not claim operational evidence that has not been collected.

There is no chat persistence or provider selection UI. Scope expansion must update the architecture and threat model before adding new storage, services or external execution.
