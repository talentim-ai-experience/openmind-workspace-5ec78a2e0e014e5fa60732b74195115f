import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
const runs = JSON.parse(
  execFileSync(
    'gh',
    [
      'run',
      'list',
      '--repo',
      process.env['GITHUB_REPOSITORY'],
      '--workflow',
      'application.yml',
      '--commit',
      process.env['GITHUB_SHA'],
      '--json',
      'conclusion,headSha',
      '--limit',
      '10',
    ],
    { encoding: 'utf8' },
  ),
);
assert(
  runs.some(
    (run) =>
      run.headSha === process.env['GITHUB_SHA'] && run.conclusion === 'success',
  ),
  'Application checks must pass for this exact commit before release.',
);
