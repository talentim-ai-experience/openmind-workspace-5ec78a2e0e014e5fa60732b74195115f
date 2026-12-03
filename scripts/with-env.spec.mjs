import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { afterAll, describe, expect, it } from 'vitest';

const DIRECTORY = mkdtempSync(join(tmpdir(), 'openmind-env-test-'));
const ENV_FILE = join(DIRECTORY, 'local.env');
writeFileSync(ENV_FILE, "OPENMIND_ENV_TEST_VALUE='value with spaces'\n");
afterAll(() => rmSync(DIRECTORY, { recursive: true, force: true }));

describe('environment loader for Nx CLI', () => {
  it('exports quoted values to the command', () => {
    const result = spawnSync(
      'sh',
      [
        'scripts/with-env.sh',
        ENV_FILE,
        process.execPath,
        '-e',
        'process.stdout.write(process.env.OPENMIND_ENV_TEST_VALUE)',
      ],
      { encoding: 'utf8' },
    );
    expect(result.status).toBe(0);
    expect(result.stdout).toBe('value with spaces');
  });
  it('preserves a failed command’s exit code', () => {
    const result = spawnSync('sh', [
      'scripts/with-env.sh',
      ENV_FILE,
      process.execPath,
      '-e',
      'process.exit(17)',
    ]);
    expect(result.status).toBe(17);
  });
  it('rejects the retired local migration option before connecting', () => {
    const result = spawnSync(
      process.execPath,
      ['--import', 'tsx', 'scripts/migrate-cli.ts', '--local'],
      { encoding: 'utf8' },
    );
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      'The --local migration option is no longer supported.',
    );
  });
});
