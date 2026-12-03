import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import {
  createDatabaseDataSource,
  databaseOptions,
  localDatabaseSyncEnabled,
} from '../../shared/src/lib/database';
import { UserEntity } from '../../main-api/src/app/users/user.entity';
import { CredentialEntity } from '../../auth-service/src/app/auth/entities/credential.entity';
import { RefreshTokenEntity } from '../../auth-service/src/app/auth/entities/refresh-token.entity';
import { BffSessionEntity } from '../../bff-service/src/app/session/entities/bff-session.entity';

it('rejects synchronization of a non-local database before connecting', async () => {
  vi.stubEnv('MAIN_API_DB_SYNC', 'true');
  vi.stubEnv('DB_HOST', 'remote.example.test');
  try {
    expect(() => localDatabaseSyncEnabled('MAIN_API_DB_SYNC')).toThrow(
      'Schema synchronization requires a local development database.',
    );
  } finally {
    vi.unstubAllEnvs();
  }
});

it('synchronizes local entity changes and retains cascading identity relationships', async () => {
  const options = databaseOptions();
  if (!['127.0.0.1', 'localhost', 'postgres'].includes(options.host ?? ''))
    throw new Error('Integration tests require a local PostgreSQL server.');
  const schema = `sync_test_${randomUUID().replaceAll('-', '')}`;
  const db = new DataSource({
    ...options,
    database: 'postgres',
    schema,
    entities: [
      UserEntity,
      CredentialEntity,
      RefreshTokenEntity,
      BffSessionEntity,
    ],
  });
  await db.initialize();
  try {
    await db.query(`CREATE SCHEMA "${schema}"`);
    await db.synchronize();
    await db.query(`ALTER TABLE "${schema}".users ADD COLUMN obsolete text`);
    await db.synchronize();
    const runner = db.createQueryRunner();
    expect(await runner.hasColumn(`${schema}.users`, 'obsolete')).toBe(false);
    expect(await runner.hasColumn(`${schema}.users`, 'full_name')).toBe(true);
    const relationships = await db.query(
      `SELECT count(*)::int AS count FROM pg_constraint c
       JOIN pg_namespace n ON n.oid = c.connamespace
       WHERE n.nspname = $1 AND c.contype = 'f' AND c.confdeltype = 'c'`,
      [schema],
    );
    expect(relationships[0].count).toBe(3);
    await runner.release();
  } finally {
    await db.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await db.destroy();
  }
});

it('serializes service synchronization on a fresh schema', async () => {
  const options = databaseOptions();
  const schema = `sync_test_${randomUUID().replaceAll('-', '')}`;
  const admin = new DataSource({ ...options, database: 'postgres' });
  await admin.initialize();
  try {
    await admin.query(`CREATE SCHEMA "${schema}"`);
    const entitySets = [
      [UserEntity],
      [UserEntity, CredentialEntity, RefreshTokenEntity],
      [UserEntity, BffSessionEntity],
    ];
    for (let attempt = 0; attempt < 2; attempt++) {
      const sources = await Promise.all(
        entitySets.map((entities) =>
          createDatabaseDataSource(
            { ...options, database: 'postgres', schema, entities },
            true,
          ),
        ),
      );
      await Promise.all(sources.map((source) => source.destroy()));
    }
    const tables = await admin.query(
      'SELECT table_name FROM information_schema.tables WHERE table_schema = $1',
      [schema],
    );
    expect(
      tables.map((row: { table_name: string }) => row.table_name).sort(),
    ).toEqual([
      'auth_credentials',
      'auth_refresh_tokens',
      'bff_sessions',
      'users',
    ]);
  } finally {
    await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await admin.destroy();
  }
});
