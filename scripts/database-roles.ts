import type { DataSource } from 'typeorm';
export async function configureApplicationRoles(db: DataSource) {
  const roles = [
    ['auth_service', 'DB_AUTH_PASSWORD'],
    ['bff_service', 'DB_BFF_PASSWORD'],
    ['main_api', 'DB_MAIN_PASSWORD'],
  ] as const;
  for (const [role, key] of roles) {
    const password = process.env[key];
    if (!password || password.length < 32)
      throw new Error(`${key} must contain a unique managed password.`);
    const exists = await db.query('SELECT 1 FROM pg_roles WHERE rolname=$1', [
      role,
    ]);
    if (!exists.length) await db.query(`CREATE ROLE ${role} LOGIN`);
    const [statement] = await db.query(
      "SELECT format('ALTER ROLE %I PASSWORD %L', $1::text, $2::text) AS sql",
      [role, password],
    );
    await db.query(statement.sql);
    await db.query(`GRANT CONNECT ON DATABASE openmind TO ${role}`);
    await db.query(`GRANT USAGE ON SCHEMA public TO ${role}`);
  }
  await db.query('REVOKE CREATE ON SCHEMA public FROM PUBLIC');
  await db.query('REVOKE CONNECT ON DATABASE openmind FROM PUBLIC');
  await db.query('GRANT SELECT, INSERT ON users TO auth_service');
  await db.query(
    'GRANT SELECT, INSERT, UPDATE, DELETE ON auth_credentials, auth_refresh_tokens TO auth_service',
  );
  await db.query('GRANT SELECT ON users TO main_api');
  await db.query(
    'GRANT SELECT, INSERT, UPDATE, DELETE ON bff_sessions TO bff_service',
  );
}
