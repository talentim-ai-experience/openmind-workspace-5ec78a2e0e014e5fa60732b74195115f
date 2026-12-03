# Contributing

Help make collective intelligence accessible to everyone. OpenMind's [vision and mission](README.md) guide contributions toward personalized teams of AI experts and collaborative conversations that help people explore perspectives, challenge assumptions and make better decisions. Discuss substantial feature proposals with maintainers and agree on scope before implementation.

Start with the README, architecture and AGENTS.md. Keep changes focused, use the existing frameworks and add dependencies only for a concrete need. OpenMind's public source, documentation and configuration must remain independent and free of customer information, internal project references, credentials and operational identifiers.

Create a branch, describe the user-visible problem and expected behavior, and keep the implementation within the documented product scope. Feature components consume focused hooks; hooks call feature-owned API clients. Put reusable types in dedicated files, utilities outside components, and shared controls in the system layer with Storybook stories. Split React components before they approach 150 lines.

Changes to authentication, authorization, provider adapters, quota enforcement, privacy or persistence need behavioral regression coverage. Tests must mock paid provider calls. Schema changes require a new idempotent, forward-only TypeORM migration registered in the owning service; verify a fresh database and a no-pending rerun. Never rewrite a shipped migration.

Before opening a pull request, run the documented format, lint, typecheck, unit, integration, browser, build and privacy checks. Explain behavior, validation and material limits in the PR description. Do not add conversation persistence, analytics capturing content, speculative entities or placeholder features.

Never submit `.env.local`, state files, plan files, caches, credentials, paid-provider transcripts or generated build output. Report security issues privately according to SECURITY.md. Follow CODE_OF_CONDUCT.md and retain applicable third-party notices.
