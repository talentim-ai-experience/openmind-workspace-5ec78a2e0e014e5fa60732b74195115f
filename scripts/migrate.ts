import { configureApplicationRoles } from './database-roles';
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { databaseOptions } from '../shared/src/lib/database';
import { MIGRATIONS as MAIN } from '../main-api/src/migrations';
import { MIGRATIONS as AUTH } from '../auth-service/src/migrations';
import { MIGRATIONS as BFF } from '../bff-service/src/migrations';
export async function migrate() {
  const options = databaseOptions();
  const dataSource = new DataSource({
    ...options,
    type: 'postgres',
    entities: [],
    migrations: [...MAIN, ...AUTH, ...BFF],
    migrationsTableName: 'openmind_migrations',
    logging: false,
  });
  await dataSource.initialize();
  try {
    await dataSource.runMigrations({ transaction: 'all' });
    if (process.env['NODE_ENV'] === 'production')
      await configureApplicationRoles(dataSource);
    console.log('OpenMind migrations completed.');
  } finally {
    await dataSource.destroy();
  }
}
