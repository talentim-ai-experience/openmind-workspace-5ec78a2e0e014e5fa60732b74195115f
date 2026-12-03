import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import type { INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { MIGRATIONS as MAIN } from '../../main-api/src/migrations';
import { MIGRATIONS as AUTH } from '../../auth-service/src/migrations';
import { MIGRATIONS as BFF } from '../../bff-service/src/migrations';
import { databaseOptions } from '../../shared/src/lib/database';
const APPS: INestApplication[] = [];
let bff: string;
let auth: string;
let main: string;
let agent: string;
let db: DataSource;
let cookie: string;
const EMAIL = `user-${Date.now()}@example.test`;
const PASSWORD = 'testpass';
const INTERNAL = 'openmind-local-internal-token-change-me';
const llm = {
  complete: vi
    .fn()
    .mockResolvedValue({ output: { answer: 'Mocked assistant reply' } }),
};
async function start(module: unknown, agent = false) {
  const builder = Test.createTestingModule({ imports: [module as never] });
  if (agent) builder.overrideProvider('LLM_CLIENT').useValue(llm);
  const compiled = await builder.compile();
  const app = compiled.createNestApplication({ logger: false });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.listen(0, '127.0.0.1');
  APPS.push(app);
  return (await app.getUrl()) + '/api';
}
async function post(
  base: string,
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
) {
  return fetch(base + path, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'http://localhost:4300',
      ...headers,
    },
    body: JSON.stringify(body),
  });
}
beforeAll(async () => {
  if (
    !['127.0.0.1', 'localhost', 'postgres'].includes(
      process.env['DB_HOST'] ?? '127.0.0.1',
    )
  )
    throw new Error('Integration tests require a local PostgreSQL server.');
  process.env['DB_NAME'] = 'openmind_test';
  process.env['INTERNAL_SERVICE_TOKEN'] = INTERNAL;
  const admin = new DataSource({ ...databaseOptions(), database: 'postgres' });
  await admin.initialize();
  if (
    !(
      await admin.query(
        "SELECT 1 FROM pg_database WHERE datname='openmind_test'",
      )
    ).length
  )
    await admin.query('CREATE DATABASE openmind_test');
  await admin.destroy();
  db = new DataSource({
    ...databaseOptions(),
    migrations: [...MAIN, ...AUTH, ...BFF],
    migrationsTableName: 'openmind_migrations',
  });
  await db.initialize();
  await db.runMigrations();
  await db.query('TRUNCATE users CASCADE');
  expect(await db.runMigrations()).toEqual([]);
  auth = await start(
    (await import('../../auth-service/src/app/app.module')).AppModule,
  );
  process.env['BFF_AUTH_SERVICE_BASE_URL'] = auth;
  main = await start(
    (await import('../../main-api/src/app/app.module')).AppModule,
  );
  process.env['BFF_MAIN_API_BASE_URL'] = main;
  agent = await start(
    (await import('../../agent-service/src/app/app.module')).AppModule,
    true,
  );
  process.env['BFF_AGENT_BASE_URL'] = agent;
  bff = await start(
    (await import('../../bff-service/src/app/app.module')).AppModule,
  );
});
afterAll(async () => {
  for (const app of APPS.reverse()) await app.close();
  await db?.destroy();
});
it('rejects anonymous chat, internal calls and forged actor fields', async () => {
  expect(
    (
      await post(bff, '/chat/messages', {
        messages: [{ role: 'user', content: 'Hello' }],
      })
    ).status,
  ).toBe(401);
  expect(
    (await post(auth, '/auth/login', { email: EMAIL, password: PASSWORD }))
      .status,
  ).toBe(401);
  expect(
    (
      await post(agent, '/chat/messages', {
        userId: '7aa47f64-c345-40d6-8620-46d33d73b501',
        messages: [{ role: 'user', content: 'Hello' }],
      })
    ).status,
  ).toBe(401);
  expect((await fetch(main + '/me')).status).toBe(401);
});
it('does not expose third-party sign-in endpoints', async () => {
  expect((await fetch(bff + '/auth/oauth/google/config')).status).toBe(404);
  expect(
    (
      await post(
        auth,
        '/auth/oauth/google/exchange',
        { code: 'test' },
        {
          'x-internal-service-token': INTERNAL,
        },
      )
    ).status,
  ).toBe(404);
});
it('signs up, issues only an opaque browser cookie and rejects duplicate signup', async () => {
  for (const base of [bff, auth]) {
    const invalid = await post(
      base,
      '/auth/signup',
      { email: EMAIL, password: '1234567' },
      { 'x-internal-service-token': INTERNAL },
    );
    expect(invalid.status).toBe(400);
  }
  const response = await post(bff, '/auth/signup', {
    email: EMAIL,
    password: PASSWORD,
    fullName: '  Test Reader  ',
  });
  expect(response.status).toBe(201);
  cookie = response.headers.get('set-cookie')!.split(';')[0];
  expect(response.headers.get('set-cookie')).toContain('HttpOnly');
  const data = await response.json();
  expect(data.user.email).toBe(EMAIL);
  expect(data.user.fullName).toBe('Test Reader');
  expect(data.accessToken).toBeUndefined();
  expect(
    (await post(bff, '/auth/signup', { email: EMAIL, password: PASSWORD }))
      .status,
  ).toBe(409);
});
it('restores authentication, protects profile and rejects cross-origin state changes', async () => {
  const session = await (
    await fetch(bff + '/auth/session', { headers: { cookie } })
  ).json();
  expect(session.user.fullName).toBe('Test Reader');
  const profile = await (
    await fetch(bff + '/me', { headers: { cookie } })
  ).json();
  expect(profile.fullName).toBe('Test Reader');
  expect(session.user.email).toBe(EMAIL);
  expect(profile.email).toBe(EMAIL);
  expect(
    (
      await post(
        bff,
        '/auth/logout',
        {},
        { cookie, origin: 'https://other.example' },
      )
    ).status,
  ).toBe(403);
  expect(
    (
      await post(
        bff,
        '/chat/messages',
        { userId: 'forged', messages: [{ role: 'user', content: 'Hello' }] },
        { cookie },
      )
    ).status,
  ).toBe(400);
});
it('serializes concurrent browser-session refreshes', async () => {
  await db.query(
    "UPDATE bff_sessions SET access_token_expires_at=NOW()-INTERVAL '1 minute'",
  );
  const responses = await Promise.all([
    fetch(bff + '/auth/session', { headers: { cookie } }),
    fetch(bff + '/auth/session', { headers: { cookie } }),
  ]);
  for (const response of responses) {
    expect(response.status).toBe(200);
    expect((await response.json()).user.email).toBe(EMAIL);
  }
});
it('forwards context and leaves no message content in database columns', async () => {
  const marker = 'private-chat-content-should-never-be-stored';
  const messages = [
    { role: 'user', content: marker },
    { role: 'assistant', content: 'Earlier answer' },
    { role: 'user', content: 'Follow-up' },
  ];
  const response = await post(bff, '/chat/messages', { messages }, { cookie });
  expect(response.status).toBe(201);
  expect(await response.json()).toEqual({ answer: 'Mocked assistant reply' });
  expect(llm.complete).toHaveBeenCalledWith(
    expect.objectContaining({ input: { messages } }),
  );
  const tables = await db.query(
    "SELECT tablename FROM pg_tables WHERE schemaname='public'",
  );
  for (const { tablename } of tables) {
    const rows = await db.query(
      `SELECT row_to_json(t)::text AS payload FROM "${tablename}" t`,
    );
    expect(JSON.stringify(rows)).not.toContain(marker);
  }
  expect(
    tables.some((row: { tablename: string }) =>
      /conversation|message/.test(row.tablename),
    ),
  ).toBe(false);
});
it('sanitizes LLM failures', async () => {
  llm.complete.mockRejectedValueOnce(new Error('private provider failure'));
  const response = await post(
    bff,
    '/chat/messages',
    { messages: [{ role: 'user', content: 'Failure test' }] },
    { cookie },
  );
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain('private provider');
});
it('rotates refresh tokens, rejects replay and validates login/logout', async () => {
  const headers = { 'x-internal-service-token': INTERNAL };
  const response = await post(
    auth,
    '/auth/login',
    { email: EMAIL, password: PASSWORD },
    headers,
  );
  const first = await response.json();
  expect(response.status).toBe(201);
  const rotated = await post(
    auth,
    '/auth/refresh',
    { refreshToken: first.refreshToken },
    headers,
  );
  expect(rotated.status).toBe(201);
  const second = await rotated.json();
  expect(second.refreshToken).not.toBe(first.refreshToken);
  expect(
    (
      await post(
        auth,
        '/auth/refresh',
        { refreshToken: first.refreshToken },
        headers,
      )
    ).status,
  ).toBe(401);
  expect(
    (
      await post(
        auth,
        '/auth/refresh',
        { refreshToken: second.refreshToken },
        headers,
      )
    ).status,
  ).toBe(401);
  expect(
    (await post(bff, '/auth/login', { email: EMAIL, password: 'wrong' }))
      .status,
  ).toBe(401);
  expect((await post(bff, '/auth/logout', {}, { cookie })).status).toBe(201);
  expect(
    (await (await fetch(bff + '/auth/session', { headers: { cookie } })).json())
      .user,
  ).toBeNull();
});
