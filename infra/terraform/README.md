# Production infrastructure and releases

This configuration defines an independent AWS deployment: VPC with public/private subnets and a small NAT instance, private Fargate tasks, ECR, Cloud Map, HTTPS load balancers, private encrypted RDS, Secrets Manager, CloudWatch alerts, budget notifications, private S3 and CloudFront. The frontend and API share one domain. Only BFF accepts browser requests; internal HTTPS routing and credentials protect auth/main/agent. AWS resource names and state must be exclusive to OpenMind.

No infrastructure has to exist for validation:

```sh
terraform fmt -check -recursive infra/terraform
terraform -chdir=infra/terraform/environments/production init -backend=false
terraform -chdir=infra/terraform/environments/production validate
```

## First deployment

An account owner must explicitly approve provisioning and estimated costs. Use a dedicated account or an isolated account boundary, your own public DNS zone, a versioned/encrypted state bucket with public access blocked and locking enabled, and an independently managed state encryption policy. Never reuse another application's state. Copy the example backend and variable files into ignored local files and replace every example value. The AWS provider refuses an account ID mismatch.

Bootstrap ECR repositories first using a reviewed targeted plan for `aws_ecr_repository.workload`, build/publish the four backend images, and supply their real immutable digests. Targeted bootstrap is a one-time dependency step, not a substitute for a complete reviewed infrastructure plan. Then apply the complete approved plan with `enable_services=false`; this creates services with zero running tasks. Terraform owns secret containers but never their values. Populate secrets before starting tasks:

| Secret        | JSON keys                                                                  |
| ------------- | -------------------------------------------------------------------------- |
| shared        | AUTH_JWT_SECRET, AUTH_SERVICE_INTERNAL_TOKEN, AGENT_SERVICE_INTERNAL_TOKEN |
| auth-service  | DB_PASSWORD, DB_SSL_CA, INTERNAL_SERVICE_TOKEN                             |
| bff-service   | DB_PASSWORD, DB_SSL_CA, BFF_SESSION_ENCRYPTION_KEY                         |
| main-api      | DB_PASSWORD, DB_SSL_CA                                                     |
| agent-service | INTERNAL_SERVICE_TOKEN and the selected OPENAI_API_KEY or GEMINI_API_KEY   |

Use independent random secrets of at least 32 characters. Auth's INTERNAL_SERVICE_TOKEN must equal shared AUTH_SERVICE_INTERNAL_TOKEN; agent's token must equal shared AGENT_SERVICE_INTERNAL_TOKEN. DB_SSL_CA must contain the trusted RDS CA PEM. Three separate database application roles (`auth_service`, `bff_service`, `main_api`) are created/granted by the privileged one-off migration task, which receives the managed RDS master password only for migration. Normal API task roles cannot fetch it. Auth may read/insert users and manage its credential tables; main-api may read users; BFF may manage only its own sessions.

Extra secret references support full Secrets Manager ARNs and ECS JSON-key selectors; IAM permissions are scoped to the underlying secret ARN.

Run the one-off migration task described by Terraform outputs; wait for STOPPED and exit code zero. Then start services using the guarded release process. Persist `enable_services=true` in operator configuration after the initial release so later full infrastructure applies preserve running counts. Validate health, private denial paths, signup/login/logout, real-provider chat, spend controls and backup restore before announcing the deployment.

## CI and release configuration

Pull requests run format, lint, typecheck, privacy boundaries, mocked unit tests, PostgreSQL integration tests, desktop/mobile browser tests, application/Storybook builds and backend container builds. Terraform validation runs independently without cloud credentials on every PR so it can be a required merge check. Push validation runs when Terraform configuration, variable examples, backend examples, or provider lockfiles change. See the [CI merge-protection policy](../../docs/MERGE_PROTECTION.md) for required checks and owner-only bypass controls.

Production release is manual, main-branch-only and requires a protected GitHub `production` environment with required reviewers. Configure environment variables AWS_REGION, AWS_ACCOUNT_ID, AWS_DEPLOY_ROLE_ARN and TF_PRODUCTION_VARIABLES (the JSON production variables), plus secrets TF_BACKEND_CONFIG and ORIGIN_VERIFY_SECRET. GitHub OIDC trust is restricted to the exact repository and production environment. There are no long-lived AWS access keys.

The release script verifies a successful application workflow for the exact commit, builds ARM64 immutable images, registers task revisions through a saved Terraform plan, runs migrations, rolls all four services, waits for stability, publishes static files and invalidates CloudFront. Services preserve the prior task ARN in Terraform until the approved rollout. A failed rollout attempts restoration of prior task definitions; forward-only database migrations are not automatically reversed. RDS deletion protection and final snapshots remain enabled.

The release role is scoped to application artifacts, task revisions and its state prefix. It cannot provision networking, RDS or IAM. Infrastructure changes require a separate account-owner reviewed plan/application. If the state bucket uses a customer-managed KMS key, grant the release role only the required encrypt/decrypt permissions for that key before use.

## Operations

Confirm the alert email subscription. The budget is an alert, not a hard spending cap; set provider-side spend limits separately. RDS backups retain seven days; CloudWatch operational logs retain 30 days. Do not enable request-body logs, session replay or content tracing. The NAT instance is a single availability-zone egress dependency; recovery and larger availability requirements must be reviewed operationally.

Run retention cleanup at least daily, using a privileged maintenance connection: delete expired `bff_sessions`, and expired `auth_refresh_tokens`. Retain revoked refresh-token hashes until their original expiration so reuse detection remains effective. Inactive account deletion should cascade from `users`, and restored backups must reapply deletion requests. Exercise backup restoration into an isolated database before first public launch and periodically thereafter. Rotate managed secrets and task revisions together. For a rollback, select the previous immutable task definitions and redeploy the previous versioned static assets; never automatically roll back forward-only schema changes.

The configuration has local schema validation coverage. Public rollout, real provider credentials, production IAM/plan review and backup/restore exercises are operator responsibilities and require explicit approval.
