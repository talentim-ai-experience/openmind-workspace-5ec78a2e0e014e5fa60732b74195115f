import {
  resolveRuntimeSecret,
  resolveVerifiedTlsOptions,
} from './runtime-security';
import { serviceUrl } from './service-url';
import { databaseOptions, localDatabaseSyncEnabled } from './database';
afterEach(() => vi.unstubAllEnvs());
describe('production fails closed', () => {
  it('rejects local or absent runtime secrets', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('TEST_SECRET', 'local-default');
    expect(() =>
      resolveRuntimeSecret({
        envNames: ['TEST_SECRET'],
        localDefault: 'local-default',
      }),
    ).toThrow();
    vi.stubEnv('TEST_SECRET', 'short');
    expect(() => resolveRuntimeSecret({ envNames: ['TEST_SECRET'] })).toThrow();
  });
  it('rejects schema synchronization in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('MAIN_API_DB_SYNC', 'true');
    expect(() => localDatabaseSyncEnabled('MAIN_API_DB_SYNC')).toThrow();
  });
  it('requires configured HTTPS for internal clients', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('TEST_SERVICE_URL', 'http://internal.local');
    expect(() => serviceUrl('TEST_SERVICE_URL', 'http://localhost')).toThrow();
  });
  it('requires explicit database identity, a managed password and TLS', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('DB_HOST', 'db.example.test');
    vi.stubEnv('DB_USER', 'app');
    vi.stubEnv('DB_NAME', 'openmind');
    vi.stubEnv('DB_PASSWORD', 'openmind-local-only');
    vi.stubEnv('DB_SSL', 'true');
    expect(() => databaseOptions()).toThrow();
    expect(resolveVerifiedTlsOptions({ enabled: true })).toEqual({
      rejectUnauthorized: true,
    });
  });
});
