import type { MigrationInterface, QueryRunner } from 'typeorm';

export class RemoveRequestLimits20261203090300 implements MigrationInterface {
  name = 'RemoveRequestLimits20261203090300';

  async up(queryRunner: QueryRunner) {
    await queryRunner.query('DROP TABLE IF EXISTS request_limits');
  }

  async down(): Promise<void> {
    throw new Error('Forward-only migration; restore from a reviewed backup.');
  }
}
