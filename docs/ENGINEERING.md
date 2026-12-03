# Engineering and operational evidence

The repository applies strict TypeScript, ESLint, Prettier, unit/component tests, PostgreSQL integration tests, desktop/mobile browser tests, Nx application builds, container build checks, Storybook and Terraform validation. CI also checks dependency vulnerabilities and generates a dependency inventory. None of these checks requires paid LLM calls.

The integration suite exercises registration, duplicate email handling, password login, opaque cookies, active identity validation, protected endpoints, same-origin writes, forged identity rejection, internal service authentication, context forwarding, LLM failures, refresh rotation/replay, logout, database absence of chat content and migration reruns. Browser tests verify temporary context, refresh with retained authentication, retry without duplication, untrusted output rendering and narrow layouts.

Security-sensitive changes must document the altered trust boundary, least-privilege assumptions, data purpose/retention and automated verification. The deployment operator owns real-provider smoke tests, provider processing/retention agreements, IAM review, secret rotation, incident handling, backup restoration exercises and infrastructure cost acceptance. Do not claim operational evidence that has not been collected.

There is no chat persistence or provider selection UI. Scope expansion must update the architecture and threat model before adding new storage, services or external execution.

## External code review control

The CodeRabbit integration introduces an external processor for committed source, linked GitHub Issue requirements, PR descriptions, and review discussions. Its purpose is advisory engineering review; application chat and identity data must never be supplied. Knowledge Base issue, PR, and learning scopes are restricted to this repository, automatic repository linking is disabled, and no external Jira, Linear, or MCP knowledge sources are enabled. Review caching and provider-side retention are governed by CodeRabbit's settings and processing terms; these settings do not establish zero retention.

Before activation, the repository owner must review the app's permissions, processing/retention and deletion terms, and applicable processor agreement. Restrict installation to OpenMind, keep billing and code-changing/merge automations disabled, and preserve human approval and existing CI. [CodeRabbit setup](CODERABBIT.md) defines the manual controls and verification evidence, including fork isolation, warning-mode issue checks, incremental review, and merge protection. Retain administrator review records and test PR/CI links; configuration alone does not prove installation, enforcement, SOC 2 compliance, or GDPR compliance.
