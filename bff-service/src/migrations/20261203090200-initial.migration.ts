import type { MigrationInterface, QueryRunner } from 'typeorm';
export class InitialOpenMind20261203090200 implements MigrationInterface {
  name = 'InitialOpenMind20261203090200';
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS bff_sessions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),session_token_hash varchar(255) NOT NULL UNIQUE,
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,user_snapshot jsonb NOT NULL,
 access_token_encrypted text NOT NULL,refresh_token_encrypted text NOT NULL,
 access_token_expires_at timestamptz NOT NULL,refresh_token_expires_at timestamptz NOT NULL,
 user_agent varchar(512),ip_address varchar(128),last_used_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS request_limits (key varchar(64) PRIMARY KEY,count integer NOT NULL,expires_at timestamptz NOT NULL);
CREATE INDEX IF NOT EXISTS idx_request_limit_expiry ON request_limits(expires_at);`);
  }
  async down(): Promise<void> {
    throw new Error('Forward-only migration; restore from a reviewed backup.');
  }
}
