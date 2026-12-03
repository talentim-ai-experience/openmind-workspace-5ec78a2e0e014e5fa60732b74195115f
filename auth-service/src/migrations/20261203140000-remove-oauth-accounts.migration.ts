import type { MigrationInterface, QueryRunner } from 'typeorm';

export class RemoveOAuthAccounts20261203140000 implements MigrationInterface {
  name = 'RemoveOAuthAccounts20261203140000';

  async up(queryRunner: QueryRunner) {
    await queryRunner.query('DROP TABLE IF EXISTS auth_oauth_accounts');
  }

  async down(): Promise<void> {
    throw new Error('Forward-only migration; restore from a reviewed backup.');
  }
}
