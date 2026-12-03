import type { MigrationInterface, QueryRunner } from 'typeorm';
export class InitialOpenMind20261203090100 implements MigrationInterface {
  name = 'InitialOpenMind20261203090100';
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS auth_credentials (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
 password_hash varchar(255) NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS auth_refresh_tokens (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 token_hash varchar(255) NOT NULL UNIQUE,expires_at timestamptz NOT NULL,revoked_at timestamptz,
 user_agent varchar(512),ip_address varchar(128),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_refresh_user ON auth_refresh_tokens(user_id);
CREATE TABLE IF NOT EXISTS auth_oauth_accounts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 provider varchar(40) NOT NULL,provider_user_id varchar(255) NOT NULL,email varchar(255),
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT uq_auth_oauth_provider_user UNIQUE(provider,provider_user_id)
);`);
  }
  async down(): Promise<void> {
    throw new Error('Forward-only migration; restore from a reviewed backup.');
  }
}
