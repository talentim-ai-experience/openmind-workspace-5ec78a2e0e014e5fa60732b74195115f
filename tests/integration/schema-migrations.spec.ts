import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { databaseOptions } from '../../shared/src/lib/database';
import { MIGRATIONS as MAIN } from '../../main-api/src/migrations';
import { MIGRATIONS as AUTH } from '../../auth-service/src/migrations';
import { MIGRATIONS as BFF } from '../../bff-service/src/migrations';

it('creates the full-name schema from an empty database and supports reruns', async () => {
  const options = databaseOptions();
  if (!['127.0.0.1', 'localhost', 'postgres'].includes(options.host ?? ''))
    throw new Error('Migration tests require a local PostgreSQL server.');
  const db = new DataSource({ ...options, database: 'postgres' });
  await db.initialize();
  const runner = db.createQueryRunner();
  await runner.startTransaction();
  try {
    const schema = `schema_test_${randomUUID().replaceAll('-', '')}`;
    await runner.query(`CREATE SCHEMA "${schema}"`);
    await runner.query(`SET LOCAL search_path TO "${schema}"`);
    for (let attempt = 0; attempt < 2; attempt++) {
      for (const migration of [...MAIN, ...AUTH, ...BFF])
        await new migration().up(runner);
      expect(await runner.hasColumn(`${schema}.users`, 'full_name')).toBe(true);
      expect(await runner.hasColumn(`${schema}.users`, 'first_name')).toBe(
        false,
      );
      expect(await runner.hasColumn(`${schema}.users`, 'last_name')).toBe(
        false,
      );
      expect(await runner.hasTable(`${schema}.bff_sessions`)).toBe(true);
      expect(await runner.hasTable(`${schema}.request_limits`)).toBe(false);
      expect(await runner.hasTable(`${schema}.auth_oauth_accounts`)).toBe(
        false,
      );
    }
  } finally {
    await runner.rollbackTransaction();
    await runner.release();
    await db.destroy();
  }
});
