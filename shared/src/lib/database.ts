import 'pg';
import { DataSource } from 'typeorm';
import type { DataSourceOptions } from 'typeorm';
import {
  resolveRuntimeSecret,
  resolveVerifiedTlsOptions,
} from './runtime-security';
export function databaseOptions(): Extract<
  DataSourceOptions,
  { type: 'postgres' }
> {
  const production = process.env['NODE_ENV'] === 'production';
  if (
    production &&
    (!process.env['DB_HOST'] ||
      !process.env['DB_PASSWORD'] ||
      !process.env['DB_USER'] ||
      !process.env['DB_NAME'] ||
      process.env['DB_SSL'] !== 'true')
  ) {
    throw new Error(
      'Production requires explicit database credentials and verified TLS.',
    );
  }
  return {
    type: 'postgres',
    host: process.env['DB_HOST'] ?? '127.0.0.1',
    port: Number(process.env['DB_PORT'] ?? 55432),
    username: process.env['DB_USER'] ?? 'openmind',
    password: resolveRuntimeSecret({
      envNames: ['DB_PASSWORD'],
      localDefault: 'openmind-local-only',
    }),
    database: process.env['DB_NAME'] ?? 'openmind',
    synchronize: false,
    logging: false,
    ssl: resolveVerifiedTlsOptions({
      enabled: process.env['DB_SSL'] === 'true',
      caEnvNames: ['DB_SSL_CA'],
    }),
  };
}

export function localDatabaseSyncEnabled(envName: string): boolean {
  if (process.env[envName] !== 'true') return false;
  if (
    process.env['NODE_ENV'] === 'production' ||
    !['127.0.0.1', 'localhost', '::1'].includes(
      process.env['DB_HOST'] ?? '127.0.0.1',
    )
  ) {
    throw new Error(
      'Schema synchronization requires a local development database.',
    );
  }
  return true;
}

export async function createDatabaseDataSource(
  options: DataSourceOptions,
  synchronize: boolean,
): Promise<DataSource> {
  const dataSource = new DataSource({ ...options, synchronize: false });
  await dataSource.initialize();
  if (!synchronize) return dataSource;

  const runner = dataSource.createQueryRunner();
  try {
    await runner.connect();
    await runner.query("SET lock_timeout = '30s'");
    await runner.query(
      "SELECT pg_advisory_lock(hashtext('openmind_local_schema_sync'))",
    );
    try {
      await dataSource.synchronize();
    } finally {
      await runner.query(
        "SELECT pg_advisory_unlock(hashtext('openmind_local_schema_sync'))",
      );
    }
    await runner.query('RESET lock_timeout');
    return dataSource;
  } catch (error) {
    await runner.release();
    await dataSource.destroy();
    throw error;
  } finally {
    if (!runner.isReleased) await runner.release();
  }
}
