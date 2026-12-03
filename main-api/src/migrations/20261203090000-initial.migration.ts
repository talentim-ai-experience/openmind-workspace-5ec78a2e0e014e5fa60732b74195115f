import type { MigrationInterface, QueryRunner } from 'typeorm';
export class InitialOpenMind20261203090000 implements MigrationInterface {
  name = 'InitialOpenMind20261203090000';
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email varchar(254) NOT NULL UNIQUE,
 full_name varchar(255), is_active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);`);
  }
  async down(): Promise<void> {
    throw new Error('Forward-only migration; restore from a reviewed backup.');
  }
}
