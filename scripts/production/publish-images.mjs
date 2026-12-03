import { execFileSync, spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
function run(cmd, args) {
  return execFileSync(cmd, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  }).trim();
}
const directory = 'infra/terraform/environments/production';
const repositories = JSON.parse(
  run('terraform', [`-chdir=${directory}`, 'output', '-json', 'repositories']),
);
const expected = process.env['OPENMIND_AWS_ACCOUNT_ID'];
const identity = JSON.parse(
  run('aws', ['sts', 'get-caller-identity', '--output', 'json']),
);
assert.equal(identity.Account, expected);
const registry = Object.values(repositories)[0].split('/')[0];
const password = run('aws', ['ecr', 'get-login-password']);
const login = spawnSync(
  'docker',
  ['login', '--username', 'AWS', '--password-stdin', registry],
  { input: password, stdio: ['pipe', 'inherit', 'inherit'] },
);
assert.equal(login.status, 0);
const digests = {};
const tag = `${run('git', ['rev-parse', 'HEAD']).slice(0, 12)}-${process.env['GITHUB_RUN_ID']}`;
for (const [service, repository] of Object.entries(repositories)) {
  run('npx', ['nx', 'run', `${service}:prune`]);
  run('docker', [
    'build',
    '--platform',
    'linux/arm64',
    '-f',
    'infra/docker/node-service.Dockerfile',
    '--build-arg',
    `SERVICE_NAME=${service}`,
    '-t',
    `${repository}:${tag}`,
    '.',
  ]);
  run('docker', ['push', `${repository}:${tag}`]);
  const details = JSON.parse(
    run('aws', [
      'ecr',
      'describe-images',
      '--repository-name',
      repository.split('/').slice(1).join('/'),
      '--image-ids',
      `imageTag=${tag}`,
      '--output',
      'json',
    ]),
  );
  digests[service] = details.imageDetails[0].imageDigest;
}
writeFileSync(
  `${directory}/images.auto.tfvars.json`,
  JSON.stringify({ service_image_digests: digests }),
);
